"""Build data/spells.json, data/rules.json and data/tables.json from the source files.
usage: python build_data.py <folder with source files> <output folder>"""
import csv, html, json, re, sys, zipfile
from pathlib import Path
src, out = Path(sys.argv[1]), Path(sys.argv[2]); csv.field_size_limit(10**9)
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower().replace("'", '').replace('’', '')).strip('-')
flat = lambda s: slug(s).replace('-', '')
items = json.load(open(src/'foundry.json', encoding='utf8'))
sheet = {flat(r['name']): r for r in csv.DictReader(open(src/'spell_full.tsv', encoding='utf8'), delimiter='\t')}
books = dict(re.findall(r'(\w+): \{\s*name: "([^"]+)"', open(src/'sources.mjs', encoding='utf8').read()))
SCH = dict(abj='Abjuration', con='Conjuration', div='Divination', enc='Enchantment', evo='Evocation', ill='Illusion', nec='Necromancy', trs='Transmutation', uni='Universal')
RNG = dict(close='close (25 ft. + 5 ft./2 levels)', medium='medium (100 ft. + 10 ft./level)', long='long (400 ft. + 40 ft./level)', touch='touch', personal='personal', unlimited='unlimited', seeText='see text', melee='touch', reach='touch')
names = {d['_id']: d['name'] for d in items}
NUM = dict(one=1, two=2, three=3, four=4, five=5, six=6)
num = lambda s: NUM.get(s) or int(s)
U = r'(rounds?|minutes?|min|hours?|hrs?|days?)\.?'
unit = lambda u: {'r': 'round', 'm': 'minute', 'h': 'hour', 'd': 'day'}[u[0]]

def parse_duration(t):
    """Return (expr in cl, unit) for text we can count down, else None."""
    t = t.lower().replace('*', '')
    if re.match(r'(permanent|see text|until)', t) or re.search(r'\d+d\d+', t): return None
    if t.startswith('instantaneous') and not re.search(r'\b(or|and|plus)\b|;', t): return None
    if t.startswith('concentration') and 'up to' not in t and 'maximum' not in t: return None
    m = re.search(r'(\d+|one|two|three|four|five|six) %s\s*(?:/|per )\s*(?:(\d+|two|three|four|five|six) )?(?:caster )?levels?' % U, t)
    if m:
        e = '%d*cl' % num(m[1]) if not m[3] else '%d*floor(cl/%d)' % (num(m[1]), num(m[3]))
        k = re.search(r'(\d+) %s\s*\+\s*%s' % (U, re.escape(m[0])), t)
        if k and unit(k[2]) == unit(m[2]): e = k[1] + '+' + e
        return e, unit(m[2])
    m = re.match(r'(?:up to |concentration,? \(?up to )?(\d+|one|two|three) %s' % U, t)
    return (str(num(m[1])), unit(m[2])) if m else None

def clean(v, text=False):
    v = re.sub(r'@UUID\[[^\]]*?\.(\w+)\]\{([^}]*)\}', r'\2', v)
    v = re.sub(r'@UUID\[[^\]]*?\.(\w+)\]', lambda m: names.get(m[1], 'the related rules'), v)
    v = re.sub(r'@\w+\[([^\]]*)\]\{([^}]*)\}', r'\2', v)
    v = re.sub(r'@\w+\[([^\];|]*)[^\]]*\]', r'\1', v)
    v = re.sub(r'\[\[/?\w*\s*([^\]]*)\]\]\{([^}]*)\}', r'\2', v)
    v = re.sub(r'\[\[(?:/\w+\s+)?([^\]]*)\]\]', r'\1', v)
    def tag(m):
        n = m[2].lower()
        span = re.search(r'colspan="?(\d+)', m[3] or '')
        return '<%s%s%s>' % (m[1], n, ' colspan="%s"' % span[1] if span and not m[1] else '') if n in ALLOW else ''
    return re.sub(r'<(/?)(\w+)([^>]*)>', tag, v)
ALLOW = set('p i em b strong table tbody thead tr td th ul ol li br h2 sup caption'.split())
g = lambda r, k: '' if not r or r.get(k) in (None, '', 'NULL') else r[k].strip()
spells, rules, used, unparsed = [], {}, set(), []
for d in items:
    s = d['system']; r = sheet.get(flat(d['name'])); acts = list((s.get('actions') or {}).values())
    a = sorted(acts, key=lambda x: x.get('sort', 0))[0] if acts else {}
    i = slug(d['name']); 
    if i in used: print('duplicate', d['name']); continue
    used.add(i); av = a.get('activation') or {}; t = av.get('type') or 'special'; c = av.get('cost') or 1
    ct = g(r, 'casting_time') or {'standard': '1 standard action', 'immediate': '1 immediate action', 'swift': '1 swift action', 'full': '1 full-round action', 'nonaction': 'see text', 'special': 'see text', 'free': '1 free action', 'attack': 'see text', 'move': '1 move action'}.get(t, '%s %s%s' % (c, t, '' if c == 1 else 's'))
    # seconds of game time used by casting, in rounds (0 for swift/immediate/free)
    m = re.search(r'(\d+) (round|minute|hour|day)', ct)
    rounds = int(m[1]) * dict(round=1, minute=10, hour=600, day=14400)[m[2]] if m else 0 if re.search('swift|immediate|free', ct) else 1
    rg = a.get('range') or {}; ru = rg.get('units')
    rng = g(r, 'range') or RNG.get(ru) or ('%s %s' % (rg.get('value'), {'ft': 'ft.', 'mi': 'miles'}.get(ru, '')) if rg.get('value') else '')
    du = a.get('duration') or {}; dv, dq = du.get('value'), du.get('units')
    dt = g(r, 'duration').replace('minutes/level', 'minutes/level'); f = None
    if dq in ('round', 'minute', 'hour', 'day', 'week', 'month') and dv:
        e = str(dv).replace('@cl', 'cl').replace(' ', '')
        if re.fullmatch(r'(?:cl|floor|min|max|ceil|[\d+*/(),-])+', e):
            f = (e, dq) if dq not in ('week', 'month') else ('(%s)*%d' % (e, 7 if dq == 'week' else 30), 'day')
        if not dt:
            mm = re.fullmatch(r'(?:(\d+)\*)?cl', e)
            dt = '%s %s%s/level' % (mm[1] or 1, dq, 's' if mm[1] else '') if mm else '%s %s%s' % (e, dq, '' if e == '1' else 's') + ''
            if du.get('dismiss'): dt += ' (D)'
    if not dt: dt = dv if dq == 'spec' and dv else {'inst': 'instantaneous', 'perm': 'permanent', 'seeText': 'see text'}.get(dq, dv or 'see text')
    if not f and dq not in ('inst', 'perm'): f = parse_duration(str(dt))
    if not f and dq not in ('inst', 'perm', 'seeText', None): unparsed.append((d['name'], dt))
    sv = g(r, 'saving_throw') or (a.get('save') or {}).get('description') or 'none'
    sr = g(r, 'spell_resistance') or ('no' if s.get('sr') is False else 'yes')
    la = s.get('learnedAt') or {}; co = s.get('components') or {}; mt = s.get('materials') or {}
    comp = g(r, 'components') or ', '.join(x for x in ('V' if co.get('verbal') else '', 'S' if co.get('somatic') else '', 'M' + (' (%s)' % mt['value'] if mt.get('value') else '') if co.get('material') else '', 'F' + (' (%s)' % mt['focus'] if mt.get('focus') else '') if co.get('focus') else '', 'DF' if co.get('divineFocus') else '') if x)
    o = dict(i=i, n=d['name'], s=SCH.get(s['school'], s['school']), ct=ct, r=rounds, rg=rng, du=str(dt), sv=sv, sr=sr, co=comp,
             L=la.get('class') or {}, src=[books.get(x.get('id'), 'Other') for x in s.get('sources') or []] or ['Other'])
    if f: o['df'] = list(f)
    if s.get('subschool'): o['ss'] = s['subschool'] if isinstance(s['subschool'], list) else [s['subschool']]
    if s.get('descriptors'): o['ds'] = [re.sub('([A-Z])', r'-\1', x).lower() if ' ' not in x else x for x in s['descriptors']]
    tg = g(r, 'targets') or (a.get('target') or {}).get('value'); 
    if tg: o['tg'] = tg
    if a.get('area') or g(r, 'area'): o['ar'] = g(r, 'area') or a['area']
    if a.get('effect') or g(r, 'effect'): o['ef'] = g(r, 'effect') or a['effect']
    q = re.sub(r'<[^>]+>', '', clean((s.get('description') or {}).get('summary') or g(r, 'short_description'))); 
    if q: o['d'] = html.unescape(q).strip()
    for k, n in (('domain', 'D'), ('subDomain', 'SD'), ('bloodline', 'B')):
        if la.get(k): o[n] = la[k]
    o['src'] = sorted(set(o['src']), key=o['src'].index)
    spells.append(o); rules[i] = clean(s['description']['value'])
spells.sort(key=lambda o: o['n'].lower())
idx = {flat(o['n']): o['i'] for o in spells}
# --- grants -------------------------------------------------------------
patrons = {}
for r in sheet.values():
    for m in re.finditer(r"([A-Z][A-Za-z' ]+?) \((\d+)\)", g(r, 'patron')):
        if flat(r['name']) in idx: patrons.setdefault(m[1].strip(), []).append([idx[flat(r['name'])], int(m[2])])
z = zipfile.ZipFile(src/'sm.xlsx')
ss = [html.unescape(''.join(re.findall(r'<t[^>]*>([^<]*)</t>', x))) for x in re.findall(r'<si>(.*?)</si>', z.read('xl/sharedStrings.xml').decode(), re.S)]
rows = [[ss[int(v)] for v in re.findall(r't="s"[^>]*>.*?<v>(\d+)</v>', x)] for x in re.findall(r'<row[^>]*>(.*?)</row>', z.read('xl/worksheets/sheet1.xml').decode(), re.S)]
ALIAS = {'repel metal and stone': 'repel metal or stone', 'wail of the banshees': 'wail of the banshee', 'horrid withering': 'horrid wilting'}
def find(n):
    n = ALIAS.get(n, n)
    n = re.sub(r'\s*\([^)]*\)', '', n).strip().strip('*. '); c = [n, re.sub(r'(UC|UM|APG|ACG|ARG|OA|UI|HA|ISM|UW)$', '', n)]
    for x in list(c):
        w = x.split()
        if w and w[0].lower() in ('mass', 'greater', 'lesser', 'communal'): c.append(' '.join(w[1:]) + ', ' + w[0]); 
        c += [x.replace(', ', ' ')]
        m = re.match(r'(.*?),? (mass|greater|lesser|communal)$', x, re.I)
        if m: c += [m[2] + ' ' + m[1]]
    for x in c:
        if flat(x) in idx: return idx[flat(x)]
grants = {'spirit': {}, 'mystery': {}}; mode = 'spirit'; missing = []
for row in rows:
    if len(row) < 2:
        if row: mode = 'mystery' if 'myst' in row[0].lower() or 'oracle' in row[0].lower() else 'spirit'
        continue
    lst = []
    for m in re.finditer(r"(?:^[^:]*:\s*|,\s*)?([^():,][^()]*?(?:\s*\([^)\d]*\))?)\s*\((\d+)(?:st|nd|rd|th)\)", re.sub(r'^[^:]*:\s*', '', row[1])):
        n = m[1].strip(' ,'); k = find(n)
        (lst.append([k, int(m[2])]) if k else missing.append((mode, row[0], n)))
    key = re.sub(r'\s*Spirit$', '', row[0]).strip(); grants['mystery' if 'Bonus Spells' in row[1] else 'spirit'][key] = lst
grants['patron'] = {k: sorted(v, key=lambda x: x[1]) for k, v in sorted(patrons.items()) if len(v) > 5}
for key, f in (('domain', 'D'), ('subdomain', 'SD'), ('bloodline', 'B')):
    G = grants[key] = {}
    for o in spells:
        for n, l in (o.get(f) or {}).items(): G.setdefault(n, []).append([o['i'], l])
    grants[key] = {k: sorted(v, key=lambda x: x[1]) for k, v in sorted(G.items())}
for o in spells:
    for f in ('D', 'SD', 'B'): o.pop(f, None)
# --- slot tables ---------------------------------------------------------
cfg = open(src/'pfconfig.mjs', encoding='utf8').read(); blk = cfg[cfg.index('export const casterProgression'):]
def table(section, typ, scale):
    b = blk[blk.index(section + ':'):]; b = b[re.search(r'\b%s: \{' % typ, b).start():]; b = b[re.search(r'\b%s: \[' % scale, b).end():]
    t = [[None if x in ('null', 'Infinity') else int(x) for x in re.findall(r'null|Infinity|\d+', q)] for q in re.findall(r'\[([^\[\]]*)\]', b)[:20]]
    assert len(t) == 20, (section, typ, scale); return t
tables = {'%s-%s' % (t, s): dict(cast=table('castsPerDay', t, s), prep=table('spellsPreparedPerDay', t, s)) for t, s in (('prepared', 'high'), ('prepared', 'med'), ('prepared', 'low'), ('spontaneous', 'high'), ('spontaneous', 'med'), ('spontaneous', 'low'), ('hybrid', 'high'), ('npc', 'med'))}
dump = lambda o, n: (out/n).write_text(json.dumps(o, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
dump(spells, 'spells.json'); dump(rules, 'rules.json'); dump(dict(slots=tables, grants=grants, elements=json.load(open(Path(__file__).with_name('elements.json'), encoding='utf8'))), 'tables.json')
print(len(spells), 'spells;', {k: len(v) for k, v in grants.items()}, 'unmatched grants', len(missing), missing[:40])
print('no countdown', len(unparsed), unparsed[::6][:45]); print({p.name: p.stat().st_size for p in out.glob('*.json')})
print({k: (len(v), v) for k, v in list(grants['mystery'].items())[:2]}); print({k: len(v) for k, v in grants['patron'].items() if len(v) != 9}); print({k: len(v) for m in ('mystery', 'spirit') for k, v in grants[m].items() if len(v) != 9})
print([k for k, v in rules.items() if '@' in v or '[[' in v][:10]); print(tables['npc-med']['prep'][:5], tables['spontaneous-low'])
