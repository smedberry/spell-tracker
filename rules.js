// Pathfinder 1e spellcasting rules. Pure functions: no DOM, no storage.
export const DB = { spells: [], by: {}, slots: {}, grants: {} };
export function loadDB(spells, tables) {
  DB.spells = spells; DB.slots = tables.slots; DB.grants = tables.grants; DB.elements = tables.elements; DB.by = {};
  for (const s of spells) DB.by[s.i] = s;
}
// ab: casting stat, t: slot table, whole: knows the entire class list, c0: gets every cantrip, off: caster level offset
const C = (n, ab, t, o = {}) => ({ n, ab, t, ...o });
export const CLASSES = {
  adept: C('Adept', 'wis', 'npc-med', { whole: 1, div: 1 }),
  alchemist: C('Alchemist', 'int', 'prepared-med', { no0: 1 }),
  antipaladin: C('Antipaladin', 'cha', 'prepared-low', { whole: 1, off: -3, no0: 1 }),
  arcanist: C('Arcanist', 'int', 'hybrid-high', { c0: 1 }),
  bard: C('Bard', 'cha', 'spontaneous-med'),
  bloodrager: C('Bloodrager', 'cha', 'spontaneous-low', { off: -3, no0: 1 }),
  cleric: C('Cleric', 'wis', 'prepared-high', { whole: 1, div: 1, domains: 2, swap: ['Cure ', 'Inflict '] }),
  druid: C('Druid', 'wis', 'prepared-high', { whole: 1, domains: 1, swap: ["Summon Nature's Ally "] }),
  hunter: C('Hunter', 'wis', 'spontaneous-med'),
  inquisitor: C('Inquisitor', 'wis', 'spontaneous-med', { div: 1 }),
  investigator: C('Investigator', 'int', 'prepared-med', { no0: 1 }),
  magus: C('Magus', 'int', 'prepared-med', { c0: 1 }),
  medium: C('Medium', 'cha', 'spontaneous-low'),
  mesmerist: C('Mesmerist', 'cha', 'spontaneous-med'),
  occultist: C('Occultist', 'int', 'spontaneous-med'),
  oracle: C('Oracle', 'cha', 'spontaneous-high', { mystery: 1 }),
  paladin: C('Paladin', 'cha', 'prepared-low', { whole: 1, off: -3, no0: 1 }),
  psychic: C('Psychic', 'int', 'spontaneous-high'),
  ranger: C('Ranger', 'wis', 'prepared-low', { whole: 1, off: -3, no0: 1 }),
  shaman: C('Shaman', 'wis', 'prepared-high', { whole: 1, spirit: 1 }),
  skald: C('Skald', 'cha', 'spontaneous-med'),
  sorcerer: C('Sorcerer', 'cha', 'spontaneous-high', { bloodline: 1 }),
  spiritualist: C('Spiritualist', 'wis', 'spontaneous-med'),
  summoner: C('Summoner', 'cha', 'spontaneous-med'),
  summonerUnchained: C('Summoner (Unchained)', 'cha', 'spontaneous-med'),
  // Vigilante archetypes cast like another class. list: whose spell list they use (levels 0-6 only)
  vigilanteAvengingBeast: C('Vigilante (Avenging Beast)', 'wis', 'spontaneous-med', { list: ['hunter'], patronList: 1 }),
  vigilanteCabalist: C('Vigilante (Cabalist)', 'int', 'prepared-med', { c0: 1, list: ['witch'] }),
  vigilanteMagicalChild: C('Vigilante (Magical Child)', 'cha', 'spontaneous-med', { list: ['summonerUnchained'] }),
  vigilanteWarlock: C('Vigilante (Warlock)', 'int', 'prepared-med', { c0: 1, list: ['wizard', 'sorcerer'] }),
  vigilanteZealot: C('Vigilante (Zealot)', 'wis', 'spontaneous-med', { div: 1, list: ['inquisitor'] }),
  warpriest: C('Warpriest', 'wis', 'prepared-med', { whole: 1, div: 1, swap: ['Cure ', 'Inflict '] }),
  witch: C('Witch', 'int', 'prepared-high', { c0: 1, patron: 1 }),
  wizard: C('Wizard', 'int', 'prepared-high', { c0: 1, schools: 1 }),
};
export const mode = c => CLASSES[c].t.split('-')[0] === 'npc' ? 'prepared' : CLASSES[c].t.split('-')[0];
// Prestige class levels that do NOT advance spellcasting; editable per character.
export const PRESTIGE = { 'Arcane Archer': [1, 5, 9], 'Arcane Trickster': [], 'Dragon Disciple': [1, 5, 9], 'Eldritch Knight': [1], 'Evangelist': [1], 'Holy Vindicator': [1, 5, 9], 'Loremaster': [], 'Master Chymist': [1, 5, 9], 'Mystic Theurge': [], 'Other prestige class': [] };
export const prestigeGain = (n, l) => l - (PRESTIGE[n] || []).filter(x => x <= l).length;
/** Split typed text into spell levels ("level 5", "lvl 3-4", "5th level") and other words. */
export function parseFilter(text) {
  const lv = new Set(), raw = text.toLowerCase().split(/\s+/).filter(Boolean);
  const rest = text.toLowerCase().replace(/\b(?:levels?|lvl|lv)\.?\s*(\d)(?:\s*-\s*(\d))?(?!\d)|\b(\d)(?:st|nd|rd|th)[\s-]*(?:levels?|lvl)\b/g, (_, a, b, c) => { a = +(a ?? c); for (let l = a; l <= +(b ?? a); l++) lv.add(l); return ' '; });
  return { lv, raw, words: rest.replace(/\b(?:levels?|lvl|lv)\s*$/, '').split(/\s+/).filter(Boolean) };
}
/** Does an entry pass? x: { n: name, t: searchable text, lv: [levels], sc: school }; chips: { lv: Set, sc: Set }. */
export function passes(q, x, chips) {
  if (chips?.lv.size && !x.lv?.some(l => chips.lv.has(l))) return false;
  if (chips?.sc.size && !chips.sc.has(x.sc)) return false;
  const t = (x.n + ' ' + (x.t || '')).toLowerCase();
  if (!x.lv) return q.raw.every(w => t.includes(w));
  if (q.lv.size && !x.lv.some(l => q.lv.has(l))) return false;
  return q.words.every(w => SCHOOLS.some(s => s.toLowerCase() === w) ? x.sc?.toLowerCase() === w || x.n.toLowerCase().includes(w) : t.includes(w));
}
export const SCHOOLS = ['Abjuration', 'Conjuration', 'Divination', 'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation'];
/** Elemental schools and the elements that can oppose each (first is the usual one; the others belong to the five-element variant). */
export const ELEM = { Air: ['Earth'], Earth: ['Air', 'Wood'], Fire: ['Water'], Water: ['Fire', 'Earth'], Metal: ['Fire'], Wood: ['Metal'], Void: ['Air', 'Earth', 'Fire', 'Water'], Aether: ['Air', 'Earth', 'Fire', 'Water'] };
/** Thassilonian schools: the sin, and the two prohibited schools. */
export const SINS = { Abjuration: ['Envy', 'Evocation', 'Necromancy'], Conjuration: ['Sloth', 'Evocation', 'Illusion'], Enchantment: ['Lust', 'Necromancy', 'Transmutation'], Evocation: ['Wrath', 'Abjuration', 'Conjuration'], Illusion: ['Pride', 'Conjuration', 'Transmutation'], Necromancy: ['Gluttony', 'Abjuration', 'Enchantment'], Transmutation: ['Greed', 'Enchantment', 'Illusion'] };
/** Archetypes that change favored or opposition schools. none: no favored school; only: allowed schools; must: school is required;
 * opp: fixed number of opposition schools; plus: additional ones; not: schools that cannot be opposed; cant: cantrips replaced; thas: Thassilonian. */
export const ARCH = {
  wizard: {
    'Arcanamirium Crafter': { none: 1, d: 'Universalist only' }, 'Arcane Bomber': { none: 1, opp: 4, cant: 1, d: 'No favored school, four opposition schools, no cantrips' },
    'Arcane Physician': { none: 1, d: 'No favored school' }, 'Arcane Warden': { none: 1, d: 'Universalist only' },
    'Egorian Academy Infernal Binder': { only: ['Conjuration'], must: 1, d: 'Conjuration specialist' }, 'Exploiter Wizard': { none: 1, d: 'No favored school' },
    'Familiar Adept': { plus: 1, d: 'One additional opposition school' }, 'First World Caller': { none: 1, d: 'No favored school' },
    'Hallowed Necromancer': { only: ['Necromancy'], must: 1, d: 'Necromancy specialist' }, 'Mage of the Veil': { only: ['Illusion'], must: 1, d: 'Illusion specialist' },
    'Pact Wizard (Familiar Folio)': { plus: 1, not: ['Conjuration'], d: 'One additional opposition school, never conjuration' }, 'Poleiheira Adherent': { none: 1, d: 'No favored school' },
    'Runesage': { thas: 1, d: 'Universalist; works like a Thassilonian specialist in the school of the runic focus' }, 'Scroll Scholar': { only: ['Divination'], less: 1, d: 'Divination or universalist, one fewer 4th-level slot from level 10' },
    'Siege Mage': { none: 1, opp: 3, cant: 1, d: 'No favored school, three opposition schools, no cantrips' }, 'Spell Sage': { none: 1, d: 'No favored school' },
    'Spellslinger': { none: 1, opp: 4, cant: 1, d: 'No favored school, four opposition schools, no cantrips' }, 'Spirit Binder': { not: ['Necromancy'], d: 'Necromancy cannot be opposed' },
    'Spirit Whisperer': { none: 1, d: 'No favored school' }, 'Sword Binder': { none: 1, d: 'No favored school' },
    'Thassilonian Specialist': { thas: 1, must: 1, d: 'Two bonus slots per level, two schools prohibited' }, 'Undead Master': { not: ['Necromancy'], d: 'Necromancy cannot be opposed' },
    'Wind Listener': { not: ['Divination', 'Illusion'], d: 'Divination and illusion cannot be opposed' },
  },
  arcanist: { 'Elemental Master': { only: ['Air', 'Earth', 'Fire', 'Water'], must: 1, master: 1, d: 'One element, its opposite costs double' }, 'School Savant': { only: SCHOOLS, must: 1, d: 'A favored school and two opposition schools' } },
};
export const archOf = (ch, c) => ARCH[c]?.[ch.arch?.[c]] || (c === 'wizard' ? {} : { none: 1 });
/** Favored schools the character may choose in class c. */
export function schoolOptions(ch, c) { const a = archOf(ch, c); return !ARCH[c] || a.none ? [] : a.thas ? Object.keys(SINS) : a.only || [...SCHOOLS, ...Object.keys(ELEM)]; }
export function schoolOf(ch, c) { const o = schoolOptions(ch, c); return o.includes(ch.school) ? ch.school : archOf(ch, c).must && o.length === 1 ? o[0] : ''; }
/** How many ordinary opposition schools to choose. */
export function oppCount(ch, c) { const a = archOf(ch, c), s = schoolOf(ch, c); return a.thas || !ARCH[c] ? 0 : (a.opp ?? (SCHOOLS.includes(s) ? 2 : 0)) + (a.plus || 0); }
export function oppSchools(ch, c) { const a = archOf(ch, c), s = schoolOf(ch, c); return a.thas ? (SINS[s] || []).slice(1) : (ch.opp || []).filter(x => x !== s && !a.not?.includes(x)).slice(0, oppCount(ch, c)); }
export function oppElements(ch, c) { const o = ELEM[schoolOf(ch, c)] || []; return archOf(ch, c).master ? o.slice(0, 1) : o; }
export function oppElement(ch, c) { const o = oppElements(ch, c); return o.includes(ch.oppEl) ? ch.oppEl : o.length < 4 ? o[0] || '' : ''; }
export const ELEMENTS = ['acid', 'cold', 'electricity', 'fire'];
export const ALIGN = ['Lawful Good', 'Neutral Good', 'Chaotic Good', 'Lawful Neutral', 'Neutral', 'Chaotic Neutral', 'Lawful Evil', 'Neutral Evil', 'Chaotic Evil'];
export const META = { 'Bouncing Spell': 1, 'Burning Spell': 2, 'Concussive Spell': 2, 'Dazing Spell': 3, 'Disruptive Spell': 1, 'Echoing Spell': 3, 'Ectoplasmic Spell': 1, 'Elemental Spell': 1, 'Empower Spell': 2, 'Enlarge Spell': 1, 'Extend Spell': 1, 'Flaring Spell': 1, 'Focused Spell': 1, 'Heighten Spell': 0, 'Intensified Spell': 1, 'Lingering Spell': 1, 'Maximize Spell': 3, 'Merciful Spell': 0, 'Persistent Spell': 2, 'Piercing Spell': 1, 'Quicken Spell': 4, 'Reach Spell': 1, 'Rime Spell': 1, 'Selective Spell': 1, 'Sickening Spell': 2, 'Silent Spell': 1, 'Still Spell': 1, 'Thanatopic Spell': 2, 'Threnodic Spell': 2, 'Thundering Spell': 2, 'Toppling Spell': 1, 'Widen Spell': 3 };
export const metaAdj = (ch, n) => META[n] ?? (ch.metaCustom || {})[n] ?? 0;
export const RODS = { Lesser: 3, Normal: 6, Greater: 9 };
export const UNITS = { round: 1, minute: 10, hour: 600, day: 14400 };

export const mod = score => Math.floor((score - 10) / 2);
export const abil = (ch, c) => ch.stats[CLASSES[c].ab];
export const casters = ch => ch.classes.filter(k => CLASSES[k.c]);
const clamp = l => Math.max(0, Math.min(20, l));
export function castLevel(ch, c) { // level used to look up slots
  let l = 0;
  for (const k of ch.classes) { if (k.c === c) l += k.l; else if (k.p && (k.adv || []).includes(c)) l += k.gain; }
  return clamp(l);
}
export function CL(ch, c) { return Math.max(1, castLevel(ch, c) + (CLASSES[c].off || 0) + ((ch.clAdj || {})[c] || 0)); }
export const bonusSpells = (m, s) => s > 0 && m >= s ? Math.floor((m - s) / 4) + 1 : 0;

/** Slots per spell level: [{n: ordinary, x: extra domain/school/spirit slot, inf}] or null where none. */
export function slots(ch, c) {
  const k = CLASSES[c], L = castLevel(ch, c); if (!L) return [];
  const T = DB.slots[k.t], row = T.cast[L - 1], prep = T.prep[L - 1], md = mode(c), m = mod(abil(ch, c)), adj = (ch.adj || {})[c] || {};
  const a = archOf(ch, c), extra = md === 'prepared' && schoolOf(ch, c) ? (a.thas ? 2 : 1) : (k.domains && (ch.domains?.[c] || []).length) || (k.spirit && ch.spirit) ? 1 : 0;
  return row.map((n, s) => {
    if (s === 0) return k.no0 || a.cant ? null : md === 'spontaneous' ? { n: Infinity, x: 0, inf: 1 } : { n: Math.max(0, prep[0] + (adj[0] || 0)), x: 0, inf: 1 };
    const ok = abil(ch, c) >= 10 + s;
    return { n: ok ? Math.max(0, n + bonusSpells(m, s) + (adj[s] || 0) - (a.less && s === 4 && L >= 10 ? 1 : 0)) : 0, x: ok ? extra : 0 };
  });
}
/** Arcanists prepare a separate number of spells from the slots they cast with. */
export function prepSlots(ch, c) {
  const s = slots(ch, c); if (mode(c) !== 'hybrid') return CLASSES[c].spirit ? s.map(x => x && { ...x, x: 0 }) : s;
  const p = DB.slots[CLASSES[c].t].prep[castLevel(ch, c) - 1];
  return s.map((x, l) => x && { n: l ? (abil(ch, c) >= 10 + l ? p[l] : 0) : x.n, x: l && abil(ch, c) >= 10 + l && schoolOf(ch, c) ? 1 : 0 });
}

const OPP = { good: 'Evil', evil: 'Good', lawful: 'Chaotic', chaotic: 'Lawful' };
export const sourceOn = (ch, s) => !ch.off?.length || s.src.some(x => !ch.off.includes(x));
const alignOK = (ch, c, s) => !CLASSES[c].div || !(s.ds || []).some(d => OPP[d] && (ch.align || '').includes(OPP[d]));
/** Spell level in class c; some elemental schools add spells to the wizard list. */
export const levelIn = (ch, c, s) => CLASSES[c].list ? listLevel(ch, c, s) : s.L[c] ?? (c === 'wizard' ? DB.elements.add[schoolOf(ch, c)]?.find(x => x[0] === s.i)?.[1] : undefined);
function listLevel(ch, c, s) {
  const k = CLASSES[c], from = k.list.find(x => s.L[x] !== undefined); if (from && s.L[from] <= 6) return s.L[from];
  const p = k.patronList && DB.grants.patron[ch.patron]?.find(x => x[0] === s.i); return p && p[1] <= 12 ? p[1] / 2 : undefined; // patron spells join the list, up to level 6
}
export const banned = (ch, c, s) => !!archOf(ch, c).thas && oppSchools(ch, c).includes(s.s);
export const classList = (ch, c) => DB.spells.filter(s => levelIn(ch, c, s) !== undefined && sourceOn(ch, s) && alignOK(ch, c, s) && !banned(ch, c, s));
/** The opposition schools or element a spell belongs to. A spell on both the favored and opposed element's list is not opposed. */
export function against(ch, c, s) {
  if (!ARCH[c]) return [];
  const out = oppSchools(ch, c).filter(x => x === s.s), el = oppElement(ch, c), own = DB.elements.list[schoolOf(ch, c)];
  if (el && DB.elements.list[el].includes(s.i) && !own.includes(s.i)) out.push(el);
  return out;
}
export const opposed = (ch, c, s) => against(ch, c, s).length > 0;
/** Slots needed to prepare a spell at slot level l. Opposition Research (ch.eased) frees one school. */
export const cost = (ch, c, s, l) => l && against(ch, c, s).some(x => c !== 'wizard' || x !== ch.eased) ? 2 : 1;
const favored = (ch, c, s) => { const f = schoolOf(ch, c); return !ELEM[f] ? s.s === f : archOf(ch, c).master ? (s.ds || []).includes(f.toLowerCase()) : DB.elements.list[f].includes(s.i); };

/** Spells a character has available in class c: Map id -> {i,l,only,q}. only = extra slot only, q = fits the extra slot. */
export function known(ch, c) {
  const k = CLASSES[c], L = castLevel(ch, c), out = new Map(), G = DB.grants;
  const add = (i, l, o = {}) => { if (DB.by[i] && (!out.has(i) || out.get(i).only)) out.set(i, { i, l, ...o }); };
  if (k.whole) for (const s of classList(ch, c)) add(s.i, s.L[c]);
  else {
    const cant = archOf(ch, c).cant; // spellslingers and the like keep only these two, cast as 1st-level spells
    if (cant) for (const i of ['detect-magic', 'read-magic']) add(i, 1);
    else if (k.c0) for (const s of classList(ch, c)) if (levelIn(ch, c, s) === 0 && !opposed(ch, c, s)) add(s.i, 0);
    for (const i of ch.known?.[c] || []) { const s = DB.by[i], l = s && levelIn(ch, c, s); if (l !== undefined && !(cant && l === 0) && !banned(ch, c, s)) add(i, l); }
  }
  for (const e of ch.extra?.[c] || []) add(e.i, e.l);
  if (k.bloodline) for (const [i, l] of G.bloodline[ch.bloodline] || []) if (L >= 2 * l + 1) add(i, l);
  if (k.mystery) for (const [i, l] of G.mystery[ch.mystery] || []) if (L >= l) add(i, l / 2);
  if (k.patron) for (const [i, l] of G.patron[ch.patron] || []) if (L >= l) add(i, l / 2);
  if (schoolOf(ch, c)) for (const e of out.values()) if (e.l > 0 && favored(ch, c, DB.by[e.i])) e.q = 1;
  if (k.domains) for (const d of ch.domains?.[c] || []) for (const [i, l] of G.domain[d] || G.subdomain[d] || []) {
    const e = out.get(i); if (e && e.l === l) e.q = 1; else if (!e) add(i, l, { only: 1, q: 1 });
  }
  return out;
}
/** Spells known allowed per spell level, or null for classes that can learn any number. */
export function knownMax(ch, c) {
  const k = CLASSES[c], L = castLevel(ch, c); if (mode(c) !== 'spontaneous' || k.whole || !L) return null;
  const row = DB.slots[k.t].prep[L - 1], imp = L < 2 ? 2 : 3 + Math.floor((L - 2) / 4); // occultists: one of each level per implement school
  return row.map((n, l) => l === 0 && k.no0 ? null : Math.max(0, (c === 'occultist' ? imp : n) + (ch.knownAdj?.[c]?.[l] || 0)));
}
/** Chosen spells the class gets on top of its limit: a function from spell to true/false. */
export function freeKnown(ch, c, ids = ch.known?.[c] || []) {
  const k = CLASSES[c], L = castLevel(ch, c), G = DB.grants, got = new Set();
  if (k.bloodline) for (const [i, l] of G.bloodline[ch.bloodline] || []) if (L >= 2 * l + 1) got.add(i);
  if (k.mystery) for (const [i, l] of G.mystery[ch.mystery] || []) if (L >= l) got.add(i);
  const n = p => ids.filter(i => DB.by[i]?.n.startsWith(p)).length;
  const pre = c === 'oracle' ? (n('Inflict ') > n('Cure ') ? 'Inflict ' : 'Cure ') : c === 'hunter' || c === 'vigilanteAvengingBeast' ? "Summon Nature's Ally " : '';
  return s => got.has(s.i) || !!pre && s.n.startsWith(pre);
}
/** Chosen spells against the limit: [{l, n, max, free}] per spell level, or null when there is no limit. */
export function tally(ch, c, ids = ch.known?.[c] || []) {
  const M = knownMax(ch, c); if (!M) return null;
  const free = freeKnown(ch, c, ids), out = M.map((max, l) => max === null ? null : { l, n: 0, max, free: 0 });
  for (const i of new Set(ids)) { const s = DB.by[i], l = s && levelIn(ch, c, s); if (l === undefined) continue; const t = out[l] ??= { l, n: 0, max: 0, free: 0 }; free(s) ? t.free++ : t.n++; }
  return out.filter(Boolean);
}
const STAT = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
/** Plain-language reasons why a class cannot use spell levels it should have. */
export function gaps(ch) {
  const out = [], span = a => a.length > 1 ? `levels ${a[0]} to ${a[a.length - 1]}` : `level ${a[0]}`;
  for (const c of new Set(casters(ch).map(k => k.c))) {
    const k = CLASSES[c], S = slots(ch, c), have = abil(ch, c), lv = S.map((s, l) => l).filter(l => l > 0);
    const low = lv.filter(l => have < 10 + l);
    if (low.length) out.push(`${k.n} spells of ${span(low)} need ${STAT[k.ab]} ${10 + low[low.length - 1]} (10 + the spell level). It is ${have} now.`);
    if (k.whole) continue;
    const kn = new Set([...known(ch, c).values()].map(e => e.l)), none = lv.filter(l => !low.includes(l) && !kn.has(l));
    if (none.length) out.push(`No ${k.n} spells of ${span(none)} have been added yet. Add them under Spells known.`);
  }
  return out;
}
export const spiritSpells = ch => (CLASSES.shaman && ch.spirit ? DB.grants.spirit[ch.spirit] || [] : []);

// ---- the day: everything that changes in play --------------------------------
export const newDay = () => ({ prep: [], used: {}, active: [], items: {}, abil: {} });
let uid = 0;
export const id = () => Date.now().toString(36) + (uid++).toString(36);
export const usedAt = (d, c, l) => d.used[c]?.[l] || 0;
const at = (d, c, l) => d.prep.filter(p => p.c === c && p.l === l);
export function canPrepare(ch, d, c, l, e, cost = 1) {
  const S = prepSlots(ch, c)[l]; if (!S) return false;
  const P = at(d, c, l); if (l === 0 && P.some(p => p.i === e.i)) return false;
  const sum = f => P.filter(f).reduce((a, p) => a + p.k, 0);
  const plain = sum(p => !p.q) + (e.q ? 0 : cost), all = sum(() => true) + cost, only = sum(p => p.only) + (e.only ? cost : 0);
  if (archOf(ch, c).thas && all - S.n > 1) { // both bonus slots must hold the same spell
    const n = {}; for (const p of [...P, { i: e.i, q: e.q }]) if (p.q) n[p.i] = (n[p.i] || 0) + 1; if (Math.max(0, ...Object.values(n)) < all - S.n) return false;
  }
  return plain <= S.n && all <= S.n + S.x && only <= S.x;
}
export function remaining(ch, d, c) { // castable per level
  const S = slots(ch, c), md = mode(c);
  return S.map((s, l) => !s ? null : l === 0 ? Infinity : md === 'prepared'
    ? at(d, c, l).filter(p => !p.used).length + (CLASSES[c].spirit && s.x ? Math.max(0, s.x - usedAt(d, c + '+', l)) : 0)
    : Math.max(0, s.n - usedAt(d, c, l)));
}
export function preparable(ch, d, c) {
  return prepSlots(ch, c).map((s, l) => !s ? null : Math.max(0, s.n + s.x - at(d, c, l).reduce((a, p) => a + p.k, 0)));
}

/** Evaluate a duration expression such as 10*cl or 2*floor(cl/3). */
export function evalExpr(e, cl) {
  const t = e.match(/\d+(?:\.\d+)?|[a-z]+|[()+*\/,-]/g); let p = 0;
  const F = { floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max };
  const atom = () => { const x = t[p++];
    if (x === '(') { const v = sum(); p++; return v; } if (x === '-') return -atom(); if (x === 'cl') return cl;
    if (F[x]) { p++; const a = [sum()]; while (t[p] === ',') { p++; a.push(sum()); } p++; return F[x](...a); } return +x; };
  const prod = () => { let v = atom(); while (t[p] === '*' || t[p] === '/') v = t[p++] === '*' ? v * atom() : v / atom(); return v; };
  const sum = () => { let v = prod(); while (t[p] === '+' || t[p] === '-') v = t[p++] === '+' ? v + prod() : v - prod(); return v; };
  return sum();
}
/** Rounds the spell lasts, 'inst', or null when it cannot be counted down. */
export function duration(s, cl, meta = []) {
  if (!s.df) return /^instantaneous/i.test(s.du) ? 'inst' : null;
  const r = Math.max(1, Math.floor(evalExpr(s.df[0], cl))) * UNITS[s.df[1]];
  return meta.includes('Extend Spell') ? r * 2 : r;
}
export const castRounds = (s, meta = []) => meta.includes('Quicken Spell') ? 0 : s.r;
export function fmt(r) {
  if (r === 'inst') return 'instantaneous'; const o = [];
  for (const [u, n] of [['day', 14400], ['hour', 600], ['minute', 10], ['round', 1]]) { const q = Math.floor(r / n); r -= q * n; if (q) o.push(q + ' ' + u + (q > 1 ? 's' : '')); }
  return o.join(', ') || '0 rounds';
}
export function DC(ch, c, s, l) {
  let v = 10 + l + mod(abil(ch, c)) + (ch.focus?.[s.s] || 0) + (ch.dcBonus || 0);
  return v + Math.max(0, ...(s.ds || []).map(d => ch.elem?.[d] || 0));
}
/** Level of slot needed. rod metamagic is free. */
export const slotLevel = (ch, base, meta, rod) => base + meta.filter(m => m !== rod).reduce((a, m) => a + metaAdj(ch, m), 0);
export const effLevel = (ch, base, meta, rod, slot) => meta.includes('Heighten Spell') ? Math.max(base, slot - (slotLevel(ch, base, meta, rod) - base)) : base;

export const clone = o => JSON.parse(JSON.stringify(o));
export function advance(d, rounds) {
  const gone = []; if (rounds > 0) d.active = d.active.filter(a => {
    if (a.rem === 'inst') return false; if (a.rem == null) return true;
    a.rem -= rounds; if (a.rem <= 0) { gone.push(a.n); return false; } return true; });
  return gone;
}
export function begin(d, s, cl, meta, passTime) { // casting time passes first, then the spell starts
  const gone = passTime ? advance(d, castRounds(s, meta)) : [];
  d.active.unshift({ id: id(), i: s.i, n: s.n, m: meta, cl, rem: duration(s, cl, meta), t: s.du }); return gone;
}
export function rest(ch, d, keep) {
  advance(d, 8 * UNITS.hour); d.used = {}; d.abil = {};
  for (const it of ch.items || []) if (it.k === 'rod') delete d.items[it.id];
  if (keep) d.prep.forEach(p => p.used = 0); else d.prep = d.prep.filter(p => p.l === 0);
}
export const itemMax = it => it.k === 'rod' ? 3 : it.k === 'staff' ? 10 : it.k === 'wand' ? (it.max || 50) : (it.max || 1);
export const itemLeft = (d, it) => d.items[it.id] ?? it.max ?? itemMax(it);

// ---- suggested abilities ------------------------------------------------------
export function suggestions(ch) {
  const out = [], M = a => mod(ch.stats[a]), h = l => Math.floor(l / 2);
  const add = (n, max, u = 'uses') => out.push({ n, max: Math.max(1, max), u });
  for (const k of ch.classes) { const L = k.l; switch (k.c) {
    case 'alchemist': add('Bombs', L + M('int')); break;
    case 'investigator': add('Inspiration', h(L) + M('int')); break;
    case 'antipaladin': add('Smite Good', Math.ceil(L / 3)); if (L > 1) add('Touch of Corruption', h(L) + M('cha')); break;
    case 'paladin': add('Smite Evil', Math.ceil(L / 3)); if (L > 1) add('Lay on Hands', h(L) + M('cha')); break;
    case 'arcanist': add('Arcane Reservoir', 3 + L, 'points'); if (ch.arch?.arcanist === 'School Savant' && schoolOf(ch, 'arcanist')) add(schoolOf(ch, 'arcanist') + ' school power', 3 + M('int')); break;
    case 'bard': add('Bardic Performance', 4 + M('cha') + 2 * (L - 1), 'rounds'); break;
    case 'skald': add('Raging Song', 3 + M('cha') + 2 * (L - 1), 'rounds'); break;
    case 'bloodrager': add('Bloodrage', 4 + M('con') + 2 * (L - 1), 'rounds'); break;
    case 'cleric': add('Channel Energy', 3 + M('cha')); for (const d of ch.domains?.cleric || []) add(d + ' domain power', 3 + M('wis')); break;
    case 'druid': if (L > 3) add('Wild Shape', h(L) - 1); for (const d of ch.domains?.druid || []) add(d + ' domain power', 3 + M('wis')); break;
    case 'hunter': add('Animal Focus', L, 'minutes'); break;
    case 'inquisitor': add('Judgment', Math.ceil(L / 3)); if (L > 4) add('Bane', L, 'rounds'); break;
    case 'magus': add('Arcane Pool', h(L) + M('int'), 'points'); break;
    case 'mesmerist': add('Mesmerist Tricks', h(L) + M('cha')); if (L > 2) add('Touch Treatment', 3 + M('cha')); break;
    case 'occultist': add('Mental Focus', L + M('int'), 'points'); break;
    case 'psychic': add('Phrenic Pool', h(L) + Math.max(M('wis'), M('cha')), 'points'); break;
    case 'sorcerer': if (ch.bloodline) add(ch.bloodline + ' bloodline power', 3 + M('cha')); break;
    case 'summoner': case 'summonerUnchained': add('Summon Monster', 3 + M('cha')); break;
    case 'warpriest': add('Blessings', 3 + h(L)); if (L > 1) add('Fervor', h(L) + M('wis')); add('Sacred Weapon', L, 'rounds'); break;
    case 'wizard': { const s = schoolOf(ch, 'wizard'), a = archOf(ch, 'wizard'); if (s || !a.none) add(s && ch.arch?.wizard !== 'Runesage' ? s + ' school power' : 'Hand of the Apprentice', 3 + M('int')); break; }
  } }
  return out;
}

// ---- PCGen .pcg import ----------------------------------------------------------
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export function parsePCG(text) {
  const ch = blank(), names = {}, cls = {}, warn = []; for (const s of DB.spells) names[norm(s.n)] = s.i;
  for (const [k, v] of Object.entries(CLASSES)) cls[norm(v.n)] = k;
  cls.unchainedsummoner = cls.summonerunchained = 'summonerUnchained';
  const dec = s => s.replace(/&colon;/g, ':').replace(/&pipe;/g, '|').replace(/&nl;/g, ' ').replace(/&amp;/g, '&');
  const AL = { LG: 0, NG: 1, CG: 2, LN: 3, TN: 4, N: 4, CN: 5, LE: 6, NE: 7, CE: 8 };
  for (const line of text.split(/\r?\n/)) {
    if (!line || line[0] === '#') continue;
    const f = line.split('|').map(x => { const j = x.indexOf(':'); return [x.slice(0, j), dec(x.slice(j + 1))]; }), [k, v] = f[0], o = Object.fromEntries(f);
    if (k === 'CHARACTERNAME') ch.name = v;
    else if (k === 'STAT' && ch.stats[v.toLowerCase()] !== undefined) ch.stats[v.toLowerCase()] = +o.SCORE;
    else if (k === 'ALIGN') ch.align = ALIGN[AL[v]] || '';
    else if (k === 'CLASS') { const c = cls[norm(v)]; if (c) ch.classes.push({ c, l: +o.LEVEL }); else warn.push(`${v} ${o.LEVEL} is not a spellcasting class I know`); }
    else if (k === 'SPELLNAME') {
      const n = v, w = n.match(/^(.*) \((Greater|Lesser|Mass|Communal)\)$/i), i = names[norm(n)] || (w && names[norm(w[1] + w[2])]), c = cls[norm(o.CLASS || '')];
      if (!i) { warn.push('Spell not found: ' + n); continue; }
      if (c && /known/i.test(o.BOOK || '') && !CLASSES[c].whole) { if (DB.by[i].L[c] !== undefined) (ch.known[c] ??= []).includes(i) || ch.known[c].push(i); }
    } else if (/FEAT/.test(line)) for (const m of Object.keys(META)) if (line.includes(m) && !ch.meta.includes(m)) ch.meta.push(m);
    const D = line.match(/^DOMAIN:([^|]+)/); if (D && (DB.grants.domain[D[1]] || DB.grants.subdomain[D[1]])) ((ch.domains.cleric ??= []).includes(D[1])) || ch.domains.cleric.push(D[1]);
  }
  return { ch, warn: [...new Set(warn)] };
}
export function blank() {
  return { id: id(), name: '', align: '', stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, classes: [], known: {}, knownAdj: {}, extra: {}, arch: {}, school: '', opp: [], oppEl: '', eased: '', domains: {}, bloodline: '', patron: '', mystery: '', spirit: '', meta: [], metaCustom: {}, focus: {}, elem: {}, dcBonus: 0, clAdj: {}, adj: {}, abilities: [], items: [], off: [], loadouts: [], day: newDay(), hist: [], pos: -1 };
}
