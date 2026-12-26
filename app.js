import * as R from './rules.js';
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg'), dlg2 = $('#dlg2');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = { menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z', back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z', undo: 'M12.5 8c-2.7 0-5.1 1-6.9 2.6L2 7v9h9l-3.6-3.6A8 8 0 0 1 20.1 16l2.4-.8A10.500 10.500 0 0 0 12.500 8z', redo: 'M18.400 10.600A10.500 10.500 0 0 0 1.500 15.200l2.400.8a8 8 0 0 1 12.700-3.600L13 16h9V7z', hist: 'M13 3a9 9 0 0 0-9 9H1l4 4 4-4H6a7 7 0 1 1 2 5l-1.400 1.400A9 9 0 1 0 13 3zm-1 5v5l4.300 2.500.7-1.200-3.500-2.100V8z', filt: 'M10 18h4v-2h-4zM3 6v2h18V6zm3 7h12v-2H6z', more: 'M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm12 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', up: 'M12 8l-6 6 1.400 1.400L12 10.800l4.600 4.600L18 14z', down: 'M7.400 8.600L12 13.200l4.600-4.600L18 10l-6 6-6-6z', plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z', pen: 'M3 17.200V21h3.800L17.800 9.900l-3.700-3.700zM20.700 7a1 1 0 0 0 0-1.400l-2.300-2.300a1 1 0 0 0-1.400 0l-1.800 1.800 3.700 3.700z', timer: 'M15 1H9v2h6zm-4 13h2V8h-2zm8-6.600L20.500 6 19 4.600 17.600 6A9 9 0 1 0 19 7.400zM12 20a7 7 0 1 1 0-14 7 7 0 0 1 0 14z', star: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.200 16L12 15.400 7.800 18l1.100-4.700-3.700-3.200 4.900-.4L12 5l1.900 4.700 4.900.4-3.700 3.200z', book: 'M18 2H6a2 2 0 0 0-2 2v16c0 1.100.9 2 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM6 4h5v8L8.500 10.500 6 12z', x: 'M19 6.400L17.600 5 12 10.600 6.400 5 5 6.400l5.600 5.600L5 17.600 6.400 19l5.600-5.600 5.600 5.600 1.400-1.400-5.600-5.600z' };
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const ic = (n, act, label, o = '') => `<button class="ic" data-act="${act}" aria-label="${label}" title="${label}" ${o}>${svg(n)}</button>`;

// ---- storage ----
// Inside the iPhone app, characters live in a file the app owns; in a browser, in localStorage.
const native = window.webkit?.messageHandlers?.spellbook;
const KEY = 'spellbook-v1';
let st = { chars: [], cur: null, light: false, passTime: true };
let saved = '';
if (native) saved = await (await fetch('state.json')).text(); else try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
try { st = { ...st, ...JSON.parse(saved || '{}') }; } catch { if (native) native.postMessage({ type: 'damaged' }); else /* unreadable data: start clean, keep the old copy */ localStorage.setItem(KEY + '-damaged', localStorage.getItem(KEY)); }
st.chars = st.chars.map(c => ({ ...R.blank(), ...c }));
function save() { if (native) return native.postMessage({ type: 'save', data: JSON.stringify(st) }); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { snack('Could not save: storage is full'); } }
let view = 'list', tab = 'cast', filter = '', draft = null, dirty = false, rulesText = null;
const open = {}, more = {};
const cur = () => st.chars.find(c => c.id === st.cur);

// ---- history ----
function commit(label, fn, quiet) {
  const ch = cur(); if (!ch.hist.length) { ch.hist = [{ t: 'Start', s: R.clone(ch.day) }]; ch.pos = 0; }
  const d = R.clone(ch.day), gone = fn(d) || []; ch.day = d;
  ch.hist = ch.hist.slice(0, ch.pos + 1); ch.hist.push({ t: label, s: R.clone(d) }); if (ch.hist.length > 40) ch.hist.shift();
  ch.pos = ch.hist.length - 1; save(); render(); if (!quiet) snack(label + (gone.length ? `. Ended: ${gone.join(', ')}` : ''), 'UNDO', undo);
}
function go(p) { const ch = cur(); if (!ch.hist[p]) return; ch.pos = p; ch.day = R.clone(ch.hist[p].s); save(); render(); }
const undo = () => { go(cur().pos - 1); hideSnack(); }, redo = () => go(cur().pos + 1);
let snackT, snackFn; function hideSnack() { $('#snack').innerHTML = ''; }
function snack(t, a, fn) { clearTimeout(snackT); snackFn = fn; $('#snack').innerHTML = `<div><span>${esc(t)}</span>${a ? `<button class="btn" data-act="snack">${a}</button>` : ''}</div>`; snackT = setTimeout(hideSnack, a === 'RELOAD' ? 60000 : 5000); }

// ---- dialogs ----
let onDlg = null;
function show(title, body, buttons = [['CLOSE', 'close']], d = dlg) {
  d.innerHTML = `<h2>${esc(title)}</h2><div class="body">${body}</div><div class="foot">${buttons.map(([t, a, c]) => `<button class="btn ${c || ''}" data-act="${a}">${t}</button>`).join('')}</div>`;
  if (!d.open) d.showModal(); d.querySelector('.body').scrollTop = 0; syncBack();
}
const close = () => { (dlg2.open ? dlg2 : dlg).close(); };
for (const d of [dlg, dlg2]) { d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => syncBack()); }

// ---- the phone's Back button ----
// While something can be closed, one extra history entry catches Back; on the main screen Back leaves the app as usual.
const deep = () => dlg.open || dlg2.open || view === 'edit' || (view === 'list' && !!cur());
let backT, leaving = false;
function syncBack() { if (native) return; clearTimeout(backT); backT = setTimeout(() => {
  if (leaving) return; const held = !!history.state?.held;
  if (deep() && !held) history.pushState({ held: 1 }, ''); else if (!deep() && held) { leaving = true; history.back(); } }, 30); }
addEventListener('popstate', () => {
  if (leaving) { leaving = false; syncBack(); return; }
  if (history.state?.held) { syncBack(); return; }
  if (dlg.open || dlg2.open) close(); else if (view === 'edit') A.eBack(); else if (view === 'list' && cur()) { view = 'track'; render(); }
  syncBack(); });
let installer = null; // Android and desktop browsers offer this when the app can be installed
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; }); addEventListener('appinstalled', () => { installer = null; snack('Installed. Open it from your apps.'); });
let menuFns = [];
function menu(title, items) { menuFns = items.map(i => i[1]); show(title, items.map((i, n) => `<button class="item" data-act="menu" data-n="${n}"><span>${esc(i[0])}${i[2] ? `<small>${esc(i[2])}</small>` : ''}</span></button>`).join('')); }
function confirmBox(title, text, yes, fn) { onDlg = fn; show(title, `<p>${esc(text)}</p>`, [['CANCEL', 'close'], [yes, 'ok', 'a']]); }
/** Tappable level and school filters. sel: { lv, sc } sets of what is switched on. */
const chips = (lv, sel) => [['lv', 'Level', lv], ['sc', 'School', R.SCHOOLS]].map(([k, t, L]) => `<div class="chips" role="group" aria-label="${t}"><b>${t}</b>${L.map(v => `<button type="button" class="chip" data-chip="${k}" data-v="${v}" aria-pressed="${sel[k].has(v)}" aria-label="${k === 'lv' ? 'Level ' : ''}${v}">${v}</button>`).join('')}</div>`).join('');
const flip = (sel, b) => { const S = sel[b.dataset.chip], v = b.dataset.chip === 'lv' ? +b.dataset.v : b.dataset.v; S.has(v) ? S.delete(v) : S.add(v); };
/** Filterable list. opts: [{v,t,d}] ; multi: checkboxes ; max: selection limit */
function pick(title, opts, sel, fn, { multi = false, max = 0, note = '', count = null } = {}) {
  const S = new Set(sel), F = { lv: new Set(), sc: new Set(), on: false }, levels = [...new Set(opts.flatMap(o => o.lv || []))].sort((a, b) => a - b); let q = '', lim = 80;
  if (count) { const T = count([...S]); F.lv.add((T.find(t => t.n < t.max && levels.includes(t.l)) || { l: levels[0] }).l); } // start at the first level with room
  const list = () => { const w = R.parseFilter(q), m = opts.filter(o => (!F.on || S.has(o.v)) && R.passes(w, { n: o.t, t: o.d, lv: o.lv, sc: o.sc }, F));
    return m.slice(0, lim).map(o => `<label class="item"><input type="${multi ? 'checkbox' : 'radio'}" name="p" value="${esc(o.v)}" ${S.has(o.v) ? 'checked' : ''}><span>${esc(o.t)}${o.d ? `<small>${esc(o.d)}</small>` : ''}</span></label>`).join('') + (m.length > lim ? `<button class="btn a" data-more>SHOW MORE (${m.length - lim})</button>` : '') || '<p class="empty">Nothing matches.</p>'; };
  const redraw = () => { lim = 80; pl.innerHTML = list(); tally(); };
  onDlg = () => fn(multi ? [...S] : [...S][0]);
  show(title, `${note ? `<p class="sub">${esc(note)}</p>` : ''}${opts.length > 10 || count ? `<div class="pf"><input class="in" style="width:100%" type="search" placeholder="Filter" aria-label="Filter">${levels.length ? chips(levels, F) : ''}${count ? '<div class="tally"><span role="status"></span><button type="button" class="chip" data-on aria-pressed="false">Chosen only</button></div>' : ''}</div>` : ''}<div class="pl">${list()}</div>`, [['CANCEL', 'close'], ['DONE', 'ok', 'a']]);
  const b = dlg.querySelector('.body'), pl = b.querySelector('.pl');
  const tally = () => { if (!count) return; const el = b.querySelector('.tally span'), t = F.lv.size && (count([...S]).find(x => F.lv.has(x.l)) || { n: 0, max: 0 }); el.textContent = t ? `Spells Known ${t.n}/${t.max}` : ''; el.classList.toggle('over', !!t && t.n > t.max); };
  tally(); b.querySelector('[data-chip=lv][aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  b.oninput = e => { if (e.target.type === 'search') { q = e.target.value; redraw(); } };
  b.onchange = e => { const v = e.target.value; if (e.target.type === 'radio') { S.clear(); S.add(v); } else if (e.target.type === 'checkbox') {
    if (e.target.checked && max && S.size >= max) { e.target.checked = false; snack(`Choose up to ${max}`); } else e.target.checked ? S.add(v) : S.delete(v); tally(); } };
  b.onclick = e => { const c = e.target.closest('[data-chip]'), on = e.target.closest('[data-on]'); if (on) { F.on = !F.on; on.setAttribute('aria-pressed', F.on); redraw(); } else if (c) {
      if (c.dataset.chip === 'lv') { const v = +c.dataset.v, had = F.lv.has(v); F.lv.clear(); if (!had) F.lv.add(v); // one level at a time
        for (const x of b.querySelectorAll('[data-chip=lv]')) x.setAttribute('aria-pressed', F.lv.has(+x.dataset.v)); }
      else { flip(F, c); c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'); }
      redraw(); } else if (e.target.closest('[data-more]')) { lim += 200; pl.innerHTML = list(); } };
}
/** Small form. fields: [name,label,type,value,options?] */
function form(title, fields, fn, extra = '') {
  onDlg = () => { const o = {}; for (const [n, , t] of fields) { const el = dlg.querySelector(`[name="${n}"]`); o[n] = t === 'number' ? Math.trunc(+el.value) || 0 : t === 'check' ? el.checked : el.value.trim(); } return fn(o); };
  show(title, fields.map(([n, l, t, v, op]) => t === 'check' ? `<label class="item"><input type="checkbox" name="${n}" ${v ? 'checked' : ''}><span>${esc(l)}</span></label>` : `<label class="fld">${esc(l)}${t === 'select' ? `<select name="${n}">${op.map(x => { const [a, b] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`; }).join('')}</select>` : `<input class="in" name="${n}" type="${t}" ${t === 'number' ? 'inputmode="numeric"' : ''} value="${esc(v)}">`}</label>`).join('') + extra, [['CANCEL', 'close'], ['DONE', 'ok', 'a']]);
}

// ---- spell text ----
const cap = t => t[0].toUpperCase() + t.slice(1);
const clsName = c => R.CLASSES[c].n;
function facts(s, ch, c, l) {
  const o = [], a = (k, v) => v && o.push(`<b>${k}</b> ${esc(v)}`);
  if (ch && R.casters(ch).length > 1 && c) a('Class', clsName(c));
  a('Casting time', s.ct); a('Duration', s.du); a('Range', s.rg); a('Targets', s.tg); a('Area', s.ar); a('Effect', s.ef);
  if (s.sv && !/^none/i.test(s.sv)) { a('Saving throw', s.sv); if (ch && c) a('DC', R.DC(ch, c, s, l)); }
  a('Spell resistance', s.sr); a('School', [s.s, ...(s.ds || [])].join(', ')); return o.join(' — ');
}
async function rules(i) {
  const s = R.DB.by[i]; const d = dlg.open ? dlg2 : dlg;
  try { rulesText ??= await (await fetch('data/rules.json')).json(); } catch { snack('Rules text is not available offline yet. Connect once and try again.'); return; }
  const lv = Object.entries(s.L).filter(([c]) => R.CLASSES[c]).map(([c, l]) => `${clsName(c)} ${l}`).join(', ');
  show(s.n, `<div class="rules"><p>${facts(s)}</p><p class="sub">Components: ${esc(s.co)}<br>Level: ${esc(lv)}<br>Source: ${esc(s.src.join(', '))}</p>${rulesText[i]}</div>`, [['ARCHIVES OF NETHYS', 'aon:' + i], ['CLOSE', 'close', 'a']], d);
}
const fl = { lv: new Set(), sc: new Set(), open: false }, filtering = () => !!(filter || fl.lv.size || fl.sc.size);
const match = (s, l) => !filtering() || R.passes(R.parseFilter(filter), { n: s.n, t: [s.d, s.s, ...(s.ds || []), ...(s.ss || [])].filter(Boolean).join(' '), lv: l === undefined ? undefined : [l], sc: s.s }, fl);

// ---- tracker ----
const cols = () => innerWidth >= 1000 ? 3 : innerWidth >= 700 ? 2 : 1;
const preps = ch => R.casters(ch).some(k => R.mode(k.c) !== 'spontaneous');
const uniq = ch => [...new Set(R.casters(ch).map(k => k.c))];
function slotTable(ch) {
  const cs = uniq(ch), top = Math.max(0, ...cs.map(c => R.slots(ch, c).length - 1)); if (!cs.length) return '';
  const row = (t, a, z = 'zero') => `<tr><th scope="row">${esc(t)}</th>${Array.from({ length: top + 1 }, (_, l) => `<td class="${a[l] === 0 ? z : ''}">${a[l] == null ? '' : a[l] === Infinity ? '∞' : a[l]}</td>`).join('')}</tr>`;
  const both = cols() === 3 || tab === 'active', pre = n => cs.length > 1 ? clsName(n) + ' ' : '';
  return `<div class="slots"><table><tr><th scope="row">Spell level</th>${Array.from({ length: top + 1 }, (_, l) => `<td>${l}</td>`).join('')}</tr>${cs.map(c =>
    (both || tab === 'cast' ? row(pre(c) + (both ? 'castable' : 'remaining'), R.remaining(ch, ch.day, c), 'out') : '') + (R.mode(c) !== 'spontaneous' && (both || tab === 'prep') ? row(pre(c) + (both ? 'preparable' : 'remaining'), R.preparable(ch, ch.day, c)) : '')).join('')}</table></div>`;
}
const sec = (k, t, n, def, body) => { const o = filtering() || (open[k] ?? def); return `<button class="sec" data-act="sec" data-k="${esc(k)}" data-def="${def ? 1 : ''}" aria-expanded="${o}"><span>${esc(t)}<small>${n}</small></span>${svg(o ? 'up' : 'down')}</button>${o ? body() : ''}`; };
function limited(k, rows, draw) { const n = more[k] || 40; return rows.slice(0, n).map(draw).join('') + (rows.length > n ? `<div class="act"><button class="btn a" data-act="more" data-k="${esc(k)}">SHOW MORE (${rows.length - n})</button></div>` : ''); }
function activeCol(ch) {
  return `<section class="col" data-col="active"><div class="time"><div><label for="adv">Advance time by</label><input id="adv" class="in num" type="number" inputmode="numeric" min="1" value="1"><select id="advu" aria-label="Unit">${Object.keys(R.UNITS).map(u => `<option>${u}</option>`).join('')}</select></div><div><button class="btn fill" data-act="advance">ADVANCE TIME</button><button class="btn a" data-act="rest">REST 8 HOURS</button></div></div>${ch.day.active.map(a => `<div class="row"><button class="t" data-act="rules" data-i="${a.i}">${esc(a.n)}<small>${a.m?.length ? esc(a.m.join(', ')) + ' — ' : ''}${esc(a.rem == null ? a.t : R.fmt(a.rem))}</small></button>${ic('more', 'actmenu', 'Options for ' + esc(a.n), `data-id="${a.id}"`)}</div>`).join('') || '<p class="empty">No active spells. Spells you cast show up here with their remaining time.</p>'}</section>`;
}
const notes = (ch, btn) => R.gaps(ch).map(g => `<div class="note"><span>${esc(g)}</span>${btn ? '<button class="btn a" data-act="editcur">EDIT</button>' : ''}</div>`).join('');
const charLevels = ch => { const S = new Set(); for (const c of uniq(ch)) R.slots(ch, c).forEach((s, l) => s && S.add(l)); return [...S].sort((a, b) => a - b); };
function castCol(ch) {
  const d = ch.day, L = {}; const put = (l, x) => (L[l] ??= []).push(x);
  for (const c of uniq(ch)) {
    const S = R.slots(ch, c), rem = R.remaining(ch, d, c), md = R.mode(c);
    if (md === 'prepared') { const g = {}; for (const p of d.prep) if (p.c === c && !p.used) { const k = p.l + p.i + p.m + p.sl; g[k] ? g[k].x++ : (g[k] = { x: 1, p, c, e: { i: p.i, l: p.sl }, l: p.l }, put(p.l, g[k])); }
      if (R.CLASSES[c].spirit) for (const [i, l] of R.spiritSpells(ch)) if (S[l]?.x && !R.usedAt(d, c + '+', l)) put(l, { c, e: { i, l }, l, spirit: 1 }); }
    else { const src = md === 'hybrid' ? d.prep.filter(p => p.c === c).map(p => ({ i: p.i, l: p.sl, pl: p.l, m: p.m, id: p.id })) : [...R.known(ch, c).values()].filter(e => S[e.l] && (e.l === 0 || S[e.l].n > 0 || rem.slice(e.l + 1).some(n => n > 0)));
      for (const e of src) put(e.pl ?? e.l, { c, e, l: e.pl ?? e.l, dis: !(rem[e.pl ?? e.l] > 0) }); }
  }
  let h = preps(ch) ? '' : notes(ch, true);
  if (ch.abilities.some(a => match({ n: a.n, s: '' }))) h += sec('ab', 'Abilities', '', true, () => ch.abilities.filter(a => match({ n: a.n, s: '' })).map(a => { const left = a.max - (d.abil[a.id] || 0); return `<div class="row"><div class="t">${esc(a.n)}<small>${left}/${a.max} ${esc(a.u)} left today</small></div>${ic('more', 'abmenu', 'Options for ' + esc(a.n), `data-id="${a.id}"`)}<button class="btn a" data-act="abuse" data-id="${a.id}" ${left ? '' : 'disabled'}>USE</button></div>`; }).join(''));
  if (ch.items.some(a => match({ n: a.n, s: '' }))) h += sec('it', 'Magic items', '', true, () => ch.items.filter(a => match({ n: a.n, s: '' })).map(it => { const left = R.itemLeft(d, it), u = { wand: 'charges', staff: 'charges', rod: 'uses left today', scroll: 'left', potion: 'left' }[it.k]; return `<div class="row"><div class="t">${esc(it.n)}<small>${left}/${it.max || R.itemMax(it)} ${u}${it.cl ? ' — CL ' + it.cl : ''}</small></div>${ic('more', 'itmenu', 'Options for ' + esc(it.n), `data-id="${it.id}"`)}<button class="btn a" data-act="ituse" data-id="${it.id}" ${left ? '' : 'disabled'}>USE</button></div>`; }).join(''));
  const lv = Object.keys(L).map(Number).sort((a, b) => b - a); let any = 0;
  for (const l of lv) { const rows = L[l].filter(x => match(R.DB.by[x.e.i], l)).sort((a, b) => R.DB.by[a.e.i].n.localeCompare(R.DB.by[b.e.i].n)); if (!rows.length) continue; any = 1;
    h += sec('c' + l, 'Level ' + l, rows.length, true, () => limited('c' + l, rows, x => { const s = R.DB.by[x.e.i], m = x.p?.m || x.e.m || [], at = `data-c="${x.c}" data-i="${s.i}" data-l="${x.l}" data-b="${x.e.l}" ${x.p ? `data-p="${x.p.id}"` : ''} ${x.e.id ? `data-h="${x.e.id}"` : ''} ${x.spirit ? 'data-s="1"' : ''}`;
      const k = `k:${x.c}:${l}:${s.i}:${x.e.l}:${m}:${x.e.id || ''}:${x.spirit || ''}`, o = !!open[k], tag = [...m, x.spirit ? 'Spirit magic' : ''].filter(Boolean).join(', ');
      return `<article class="sp mini"><div class="top"><h3><button class="nm" data-act="sec" data-k="${esc(k)}" aria-expanded="${o}"><span>${esc(s.n)}</span>${x.x > 1 ? ` ×${x.x}` : ''} ${tag ? `<small class="a">${esc(tag)}</small>` : ''}</button></h3><button class="btn a" data-act="cast" ${at} ${x.dis ? 'disabled' : ''}>CAST</button></div>${!o ? '' : `<p>${facts(s, ch, x.c, R.effLevel(ch, x.e.l, m, null, x.l))}</p>${s.d ? `<p class="n">${esc(s.d)}</p>` : ''}<div class="act">${ic('more', 'castmenu', 'Options for ' + esc(s.n), at)}<button class="btn" data-act="rules" data-i="${s.i}">VIEW RULES</button></div>`}</article>`; })); }
  if (!any) h += `<p class="empty">${filtering() ? 'No castable spells match the filter.' : !R.casters(ch).length ? 'Add a spellcasting class to this character to begin.' : preps(ch) ? 'Nothing prepared yet. Spells you prepare show up here, ready to cast.' : 'No spells known yet. Choose Edit character from the menu to add them.'}</p>`;
  return `<section class="col" data-col="cast">${cols() === 3 ? '<div class="colh">Cast</div>' : ''}${h}</section>`;
}
function prepCol(ch) {
  const d = ch.day, L = {}; let h = notes(ch, true);
  if (!filtering()) h += sec('lo', 'Spell loadouts', ch.loadouts.length || '', false, () => ch.loadouts.map(o => `<div class="row"><div class="t">${esc(o.n)}<small>${o.p.length} spells</small></div>${ic('more', 'lomenu', 'Options for ' + esc(o.n), `data-id="${o.id}"`)}<button class="btn a" data-act="loprep" data-id="${o.id}">PREPARE</button></div>`).join('') + '<div class="act"><button class="btn a" data-act="losave">SAVE CURRENT SPELLS AS LOADOUT</button></div>');
  if (d.prep.length && !filtering()) h += sec('pr', 'Prepared now', d.prep.length, false, () => d.prep.slice().sort((a, b) => b.l - a.l).map(p => `<div class="row"><div class="t">${esc(R.DB.by[p.i].n)}<small>Level ${p.l}${p.m.length ? ' — ' + esc(p.m.join(', ')) : ''}${p.used ? ' — cast' : ''}</small></div><button class="btn" data-act="unprep" data-p="${p.id}">REMOVE</button></div>`).join('') + '<div class="act"><button class="btn a" data-act="clearprep">CLEAR ALL</button></div>');
  for (const c of uniq(ch)) if (R.mode(c) !== 'spontaneous') { const S = R.prepSlots(ch, c); for (const e of R.known(ch, c).values()) if (S[e.l] && S[e.l].n + S[e.l].x > 0) (L[e.l] ??= []).push({ c, e }); }
  let any = 0; const dom = x => x.e.q && R.CLASSES[x.c].domains ? 1 : 0; // domain spells go first
  for (const l of Object.keys(L).map(Number).sort((a, b) => b - a)) { const rows = L[l].filter(x => match(R.DB.by[x.e.i], l)).sort((a, b) => dom(b) - dom(a) || R.DB.by[a.e.i].n.localeCompare(R.DB.by[b.e.i].n)); if (!rows.length) continue;
    h += sec('p' + l, 'Level ' + l, rows.length, (any++, false), () => limited('p' + l, rows, x => { const s = R.DB.by[x.e.i], opp = R.cost(ch, x.c, s, l) > 1, n = d.prep.filter(p => p.c === x.c && p.i === s.i && !p.used).length, ok = R.canPrepare(ch, d, x.c, l, x.e, opp ? 2 : 1), at = `data-c="${x.c}" data-i="${s.i}" data-l="${l}"`, k = `s:${x.c}:${l}:${s.i}`, o = !!open[k];
      const tags = [n ? `<small class="a">prepared${n > 1 ? ' ×' + n : ''}</small>` : '', !o && opp ? '<small class="warn">2 slots</small>' : '', dom(x) ? '<small>domain</small>' : ''].filter(Boolean).join(' ');
      return `<article class="sp mini"><div class="top"><h3><button class="nm" data-act="sec" data-k="${esc(k)}" aria-expanded="${o}"><span>${esc(s.n)}</span> ${tags}</button></h3>${n ? `<button class="btn" data-act="unone" ${at}>REMOVE</button>` : ''}${n && !ok ? '' : `<button class="btn a" data-act="prep" ${at} ${ok ? '' : 'disabled'}>PREPARE</button>`}</div>${!o ? '' : `${opp ? '<p class="warn">Opposition school: uses two slots</p>' : x.e.only ? '<p class="a">Domain slot only</p>' : ''}<p>${facts(s, ch, x.c, l)}</p>${s.d ? `<p class="n">${esc(s.d)}</p>` : ''}<div class="act">${ic('more', 'prepmenu', 'Options for ' + esc(s.n), at)}<button class="btn" data-act="rules" data-i="${s.i}">VIEW RULES</button></div>`}</article>`; })); }
  if (!any) h += `<p class="empty">${filtering() ? 'No spells match the filter.' : 'No spells to prepare yet. Choose Edit character from the menu to add spells known.'}</p>`;
  return `<section class="col" data-col="prep">${cols() === 3 ? '<div class="colh">Prepare</div>' : ''}${h}</section>`;
}
function tracker(ch) {
  const n = cols(), P = preps(ch); if (!P && tab === 'prep') tab = 'cast'; if (n > 1 && tab === 'active') tab = 'cast';
  const T = [['active', 'timer', 'Active Spells'], ['cast', 'star', 'Cast Spells'], ['prep', 'book', 'Prepare Spells']].filter(t => (t[0] !== 'active' || n === 1) && (t[0] !== 'prep' || P));
  const main = n === 3 && P ? activeCol(ch) + castCol(ch) + prepCol(ch) : n > 1 ? activeCol(ch) + (tab === 'prep' ? prepCol(ch) : castCol(ch)) : { active: activeCol, cast: castCol, prep: prepCol }[tab](ch);
  return `<header><div class="bar">${ic('menu', 'menuT', 'Menu')}<h1>${esc(ch.name || 'Unnamed character')}</h1>${ic('undo', 'undo', 'Undo', ch.pos > 0 ? '' : 'disabled')}${ic('hist', 'hist', 'History')}${ic('redo', 'redo', 'Redo', ch.pos < ch.hist.length - 1 ? '' : 'disabled')}</div>${slotTable(ch)}<div class="filter">${svg('filt')}<input id="filter" type="search" placeholder="Filter spells" aria-label="Filter spells" value="${esc(filter)}" autocomplete="off">${filtering() ? '<button class="btn" data-act="unfilter">CLEAR</button>' : ''}<button class="btn ${fl.lv.size + fl.sc.size ? 'a' : ''}" data-act="filters" aria-expanded="${fl.open}">FILTERS${fl.lv.size + fl.sc.size ? ` (${fl.lv.size + fl.sc.size})` : ''}</button></div>${fl.open ? chips(charLevels(ch), fl) : ''}</header><main>${main}</main>${T.length > 1 && !(n === 3) ? `<nav class="tabs">${T.map(t => `<button data-act="tab" data-t="${t[0]}" class="${tab === t[0] ? 'on' : ''}" ${tab === t[0] ? 'aria-current="page"' : ''}>${svg(t[1])}${t[2]}</button>`).join('')}</nav>` : ''}`;
}
const classText = ch => ch.classes.map(k => `${k.c ? clsName(k.c) : k.p} (${k.l})`).join(', ') || 'No class yet';
function list() {
  return `<header><div class="bar">${ic('menu', 'menuL', 'Menu')}<h1>Character list</h1></div></header><main><section class="col">${st.chars.map(c => `<div class="row"><button class="t" data-act="open" data-id="${c.id}">${esc(c.name || 'Unnamed character')}<small>${esc(classText(c))}</small></button>${ic('more', 'chmenu', 'Options for ' + esc(c.name), `data-id="${c.id}"`)}</div>`).join('') || '<p class="empty">No characters yet. Tap + to create your first one.</p>'}</section></main><button class="fab" data-act="newchar" aria-label="Create character">${svg('plus')}</button>`;
}

// ---- editor ----
function editor() {
  const c = draft, cs = uniq(c), has = f => cs.some(k => R.CLASSES[k][f]), row = (k, v, act, no = 'Not yet chosen (optional)', req) => `<div class="row"><div class="k">${esc(k)}</div><div class="t ${v ? '' : 'none'}">${v || esc(no)}</div>${ic(v ? 'pen' : 'plus', act, 'Edit ' + esc(k).toLowerCase())}</div>`;
  const J = a => a.map(esc).join('<br>'); let h = notes(c) + row('Name', esc(c.name), 'eName', 'Required') + row('Alignment', esc(c.align), 'eAlign');
  h += `<div class="row"><div class="k">Stats</div><div class="t">${Object.entries(c.stats).map(([k, v]) => `<div class="stat"><span>${k.toUpperCase()}</span><button data-act="stat" data-k="${k}" data-d="-1" aria-label="Lower ${k}">−</button><span>${v}</span><button data-act="stat" data-k="${k}" data-d="1" aria-label="Raise ${k}">+</button></div>`).join('')}</div>${ic('pen', 'eStats', 'Edit stats')}</div>`;
  h += row('Classes', J(c.classes.map(k => k.c ? `${clsName(k.c)} (${k.l})` : `${k.p} (${k.l}): +${k.gain} to ${k.adv.map(clsName).join(' and ')}`)), 'eClass', 'Required');
  for (const k of cs) { const K = R.CLASSES[k], pre = cs.length > 1 ? clsName(k) + ' ' : '', kn = R.known(c, k);
    if (K.whole) h += `<div class="row"><div class="k">${esc(cap(pre + 'spells known'))}</div><div class="t">All ${kn.size} on the class list</div></div>`; else if (R.knownMax(c, k)) { const T = R.tally(c, k), A = Object.entries(c.knownAdj?.[k] || {}).filter(x => x[1]);
      h += row(cap(pre + 'spells known'), T.map(t => `<span${t.n > t.max ? ' class="over"' : ''}>Level ${t.l}: ${t.n}/${t.max}</span>`).join('<br>'), 'eKnown:' + k);
      h += row(cap(pre + 'bonus spells known'), J(A.map(([l, v]) => `Level ${l}: ${v > 0 ? '+' : ''}${v}`)), 'eKnownAdj:' + k, 'None'); }
    else h += row(cap(pre + 'spells known'), kn.size ? `${kn.size} spells${K.c0 ? ' (cantrips included)' : ''}` : '', 'eKnown:' + k, 'Not yet chosen');
    h += row('Spells from other classes' + (pre ? ` (${clsName(k)})` : ''), J((c.extra[k] || []).map(e => `${R.DB.by[e.i].n} (${e.l})`)), 'eExtra:' + k);
    if (K.domains) h += row(cap(pre + (k === 'druid' ? 'domain (nature bond)' : 'domains')), J(c.domains[k] || []), 'eDom:' + k); }
  for (const k of cs.filter(x => R.ARCH[x])) {
    const a = R.archOf(c, k), s = R.schoolOf(c, k), n = R.oppCount(c, k), opp = R.oppSchools(c, k), els = R.oppElements(c, k), el = R.oppElement(c, k), fixed = (t, v) => `<div class="row"><div class="k">${t}</div><div class="t">${v}</div></div>`, words = ['', 'one', 'two', 'three', 'four'];
    h += row(clsName(k) + ' archetype', esc(c.arch[k]), 'eArch:' + k, 'None that changes schools');
    if (R.schoolOptions(c, k).length > 1 || !a.must && !a.none) h += row(a.master ? 'Element' : a.thas ? 'Thassilonian school' : 'Favored school', esc(s && a.thas ? `${s} (${R.SINS[s][0]})` : s), 'eSchool:' + k, a.must ? 'Required' : 'None (universalist)'); else if (s) h += fixed('Favored school', s);
    if (a.thas && s) h += fixed('Prohibited schools', J(opp));
    if (els.length > 1) h += row('Opposed element', esc(el), 'eOppEl:' + k, 'Choose one'); else if (el) h += fixed('Opposed element', el);
    if (n) h += row('Opposition schools', J(opp) + (opp.length && opp.length < n ? `<br>Choose ${words[n - opp.length]} more` : ''), 'eOpp:' + k, 'Choose ' + (words[n] || n));
    if (k === 'wizard' && !a.thas && (opp.length || el)) h += row('Opposition Research', esc([...opp, el].includes(c.eased) ? c.eased : ''), 'eEase', 'None (level 9 arcane discovery)');
  }
  if (has('bloodline')) h += row('Bloodline', esc(c.bloodline), 'eBlood'); if (has('mystery')) h += row('Mystery', esc(c.mystery), 'eMyst'); if (has('patron') || has('patronList')) h += row('Patron', esc(c.patron), 'ePat'); if (has('spirit')) h += row('Spirit', esc(c.spirit), 'eSpir');
  h += row('Abilities', J(c.abilities.map(a => `${a.n} (${a.max} ${a.u} per day)`)), 'eAbil') + row('Magic items', J(c.items.map(i => i.n)), 'eItems') + row('Metamagic feats', J(c.meta), 'eMeta');
  h += row('Spell Focus and other DC bonuses', J([...Object.entries(c.focus).filter(x => x[1]).map(([s, v]) => `${s} +${v}`), ...Object.entries(c.elem).filter(x => x[1]).map(([s, v]) => `${s} +${v}`), ...(c.dcBonus ? [`All spells ${c.dcBonus > 0 ? '+' : ''}${c.dcBonus}`] : [])]), 'eFocus');
  const adj = cs.flatMap(k => Object.entries(c.adj[k] || {}).filter(x => x[1]).map(([l, v]) => `${clsName(k)} level ${l}: ${v > 0 ? '+' : ''}${v}`));
  h += row('Adjustment to spells per day', J([...adj, ...cs.filter(k => c.clAdj[k]).map(k => `${clsName(k)} caster level: ${c.clAdj[k] > 0 ? '+' : ''}${c.clAdj[k]}`)]), 'eAdj') + row('Rule sources', c.off.length ? `${c.off.length} books turned off` : 'All books', 'eSrc');
  return `<header><div class="bar">${ic('back', 'eBack', 'Back')}<h1>${st.chars.some(x => x.id === c.id) ? 'Edit' : 'Create'} character</h1></div></header><main><section class="col" data-col="ed"><div class="ed">${h}</div></section></main><nav class="tabs" style="justify-content:flex-end;padding-right:10px"><button class="btn a" style="flex:none;color:var(--acc)" data-act="eSave">SAVE CHANGES</button></nav>`;
}
const spOpt = (s, l) => ({ v: s.i, t: s.n, d: `Level ${l} — ${s.s}${s.d ? ' — ' + s.d : ''}`, lv: [l], sc: s.s });
const clearFilter = () => { filter = ''; fl.lv.clear(); fl.sc.clear(); };
const setD = fn => v => { fn(v); dirty = true; render(); };
const names = o => Object.keys(o).sort().map(n => ({ v: n, t: n }));
const ed = {
  eName: () => form('Name', [['n', 'Character name', 'text', draft.name]], setD(o => draft.name = o.n)),
  eAlign: () => pick('Alignment', R.ALIGN.map(a => ({ v: a, t: a })), [draft.align], setD(v => draft.align = v || '')),
  eStats: () => form('Stats', Object.entries(draft.stats).map(([k, v]) => [k, k.toUpperCase(), 'number', v]), setD(o => { for (const k in o) draft.stats[k] = Math.max(1, Math.min(60, o[k])); })),
  eClass: () => { const ks = draft.classes; menu('Classes', [...ks.map((k, n) => [`${k.c ? clsName(k.c) : k.p} (${k.l})`, () => ed.oneClass(n), 'Change level or remove']), ['Add a class', () => ed.oneClass(-1)], ...(R.casters(draft).length ? [['Add a prestige class', () => ed.prestige(-1)]] : [])]); },
  oneClass: n => { const k = draft.classes[n] || { c: 'wizard', l: 1 }; if (k.p) return ed.prestige(n);
    form(n < 0 ? 'Add a class' : 'Class', [['c', 'Class', 'select', k.c, Object.entries(R.CLASSES).map(([a, b]) => [a, b.n])], ['l', n < 0 ? 'Level' : 'Level (0 removes it)', 'number', k.l]], setD(o => { const l = Math.max(0, Math.min(20, o.l)); const same = draft.classes.findIndex(x => x.c === o.c); if (n < 0 && same >= 0) n = same; if (!l) { if (n >= 0) draft.classes.splice(n, 1); } else n < 0 ? draft.classes.push({ c: o.c, l }) : draft.classes[n] = { c: o.c, l }; draft.classes = draft.classes.filter(x => !x.p || (x.adv = x.adv.filter(a => draft.classes.some(y => y.c === a))).length); })); },
  prestige: n => { const k = draft.classes[n] || { p: 'Arcane Trickster', l: 1, adv: [uniq(draft)[0]] }, cs = uniq(draft);
    form('Prestige class', [['p', 'Prestige class', 'select', k.p, Object.keys(R.PRESTIGE)], ['l', n < 0 ? 'Level' : 'Level (0 removes it)', 'number', k.l], ['g', 'Caster levels granted (leave blank for the usual number)', 'text', k.gain ?? ''], ...cs.map(c => ['a_' + c, 'Advances ' + clsName(c), 'check', k.adv.includes(c)])], o => { const l = Math.max(0, Math.min(20, o.l)), adv = cs.filter(c => o['a_' + c]); if (l && !adv.length) { snack('Choose the class it advances'); return false; }
      const x = { p: o.p, l, gain: o.g === '' || (n >= 0 && +o.g === k.gain && (l !== k.l || o.p !== k.p)) ? R.prestigeGain(o.p, l) : Math.max(0, Math.min(20, +o.g || 0)), adv }; setD(() => { if (!l) { if (n >= 0) draft.classes.splice(n, 1); } else n < 0 ? draft.classes.push(x) : draft.classes[n] = x; })(); }); },
  eKnown: k => { const K = R.CLASSES[k], S = R.slots(draft, k), mine = new Set(draft.known[k] || []), max = R.knownMax(draft, k), t = [...new Set([...R.classList(draft, k), ...[...mine].map(i => R.DB.by[i]).filter(s => s && R.levelIn(draft, k, s) !== undefined && !R.banned(draft, k, s))])].map(s => [s, R.levelIn(draft, k, s)]).filter(([s, l]) => (l < Math.max(S.length, 1) || mine.has(s.i)) && !(l === 0 && K.no0) && !(K.c0 && l === 0 && (R.archOf(draft, k).cant || !R.opposed(draft, k, s)))).sort((a, b) => a[1] - b[1] || a[0].n.localeCompare(b[0].n)); const lost = (draft.known[k] || []).filter(i => !t.some(x => x[0].i === i));
    pick(clsName(k) + ' spells known', t.map(([s, l]) => spOpt(s, l)), draft.known[k] || [], setD(v => draft.known[k] = [...new Set([...v, ...lost])]), { multi: true, note: (k === 'oracle' ? 'Cure or inflict spells do not count toward the limit. ' : k === 'hunter' || k === 'vigilanteAvengingBeast' ? "Summon Nature's Ally spells do not count toward the limit. " : '') + 'Tap levels and schools, or type part of a name.', count: max && (ids => R.tally(draft, k, ids)) }); },
  eKnownAdj: k => form('Bonus spells known', R.knownMax(draft, k).map((m, l) => m === null ? 0 : [String(l), `Level ${l}`, 'number', draft.knownAdj?.[k]?.[l] || 0]).filter(Boolean), setD(o => { (draft.knownAdj ??= {})[k] = Object.fromEntries(Object.entries(o).filter(x => x[1])); }), '<p class="sub">From items, feats, favored class or your GM.</p>'),
  eExtra: k => { const ex = draft.extra[k] ?? [], top = Math.max(1, R.slots(draft, k).length - 1); menu('Spells from other classes', [...ex.map((e, n) => [`${R.DB.by[e.i].n} (level ${e.l})`, setD(() => draft.extra[k] = ex.filter((_, j) => j !== n)), 'Tap to remove']), ['Add a spell', () => pick('Add a spell', R.DB.spells.filter(s => R.sourceOn(draft, s)).map(s => ({ v: s.i, t: s.n, d: Object.entries(s.L).filter(([c]) => R.CLASSES[c]).map(([c, l]) => clsName(c) + ' ' + l).join(', '), lv: [...new Set(Object.entries(s.L).filter(([c]) => R.CLASSES[c]).map(x => x[1]))], sc: s.s })), [], i => { if (!i) return; const s = R.DB.by[i], g = Math.min(top, R.levelIn(draft, k, s) ?? Math.max(0, ...Object.values(s.L)));
      form(s.n, [['l', `Counts as this ${clsName(k)} spell level`, 'number', g]], setD(o => draft.extra[k] = [...ex.filter(e => e.i !== i), { i, l: Math.max(0, Math.min(9, o.l)) }])); return false; })]]); },
  eDom: k => pick('Domains', [...names(R.DB.grants.domain), ...names(R.DB.grants.subdomain).map(o => ({ v: o.v, t: o.t, d: 'Subdomain. Lists only its replacement spells, so add its parent domain as well.' }))], draft.domains[k] || [], setD(v => draft.domains[k] = v), { multi: true, max: 4 }),
  eArch: k => pick(clsName(k) + ' archetype', [{ v: '', t: 'None that changes schools', d: 'Other archetypes need no setting here' }, ...Object.entries(R.ARCH[k]).map(([n, a]) => ({ v: n, t: n, d: a.d }))], [draft.arch[k] || ''], setD(v => { draft.arch[k] = v || ''; })),
  eSchool: k => { const a = R.archOf(draft, k); pick(a.master ? 'Element' : a.thas ? 'Thassilonian school' : 'Favored school', [...(a.must ? [] : [{ v: '', t: 'None (universalist)' }]), ...R.schoolOptions(draft, k).map(s => ({ v: s, t: a.thas ? `${s} (${R.SINS[s][0]})` : s, d: a.thas ? 'Prohibits ' + R.SINS[s].slice(1).join(' and ').toLowerCase() : R.ELEM[s] && !a.master ? 'Elemental school' : '' }))], [R.schoolOf(draft, k)], setD(v => { draft.school = v || ''; draft.opp = draft.opp.filter(o => o !== v); draft.oppEl = ''; draft.eased = ''; })); },
  eOppEl: k => pick('Opposed element', R.oppElements(draft, k).map((s, i, a) => ({ v: s, t: s, d: a.length === 2 && i ? 'Five-element variant' : '' })), [R.oppElement(draft, k)], setD(v => { draft.oppEl = v || ''; draft.eased = ''; })),
  eOpp: k => pick('Opposition schools', R.SCHOOLS.filter(s => s !== R.schoolOf(draft, k) && !R.archOf(draft, k).not?.includes(s)).map(s => ({ v: s, t: s })), R.oppSchools(draft, k), setD(v => { draft.opp = v; if (!v.includes(draft.eased) && R.oppElement(draft, k) !== draft.eased) draft.eased = ''; }), { multi: true, max: R.oppCount(draft, k) }),
  eEase: () => pick('Opposition Research', [{ v: '', t: 'None' }, ...[...R.oppSchools(draft, 'wizard'), R.oppElement(draft, 'wizard')].filter(Boolean).map(s => ({ v: s, t: s, d: 'Costs one slot instead of two' }))], [draft.eased], setD(v => { draft.eased = v || ''; })),
  eMeta: () => pick('Metamagic feats', [...Object.entries(R.META), ...Object.entries(draft.metaCustom)].map(([n, a]) => ({ v: n, t: n, d: n === 'Heighten Spell' ? 'Raises the spell to the slot level you choose' : `+${a} level${a === 1 ? '' : 's'}` })).concat({ v: '+', t: 'Another metamagic feat…', d: 'Enter its name and level increase' }), draft.meta, v => { const add = v.includes('+'); setD(() => draft.meta = v.filter(x => x !== '+'))(); if (add) { form('Another metamagic feat', [['n', 'Name', 'text', ''], ['a', 'Level increase', 'number', 1]], setD(o => { if (o.n) { draft.metaCustom[o.n] = Math.max(0, o.a); draft.meta.push(o.n); } })); return false; } }, { multi: true }),
  eFocus: () => form('Spell DC bonuses', [...R.SCHOOLS.map(s => [s, s + ' (Spell Focus)', 'select', draft.focus[s] || 0, [[0, 'None'], [1, 'Spell Focus +1'], [2, 'Greater Spell Focus +2']]]), ...R.ELEMENTS.map(s => [s, s[0].toUpperCase() + s.slice(1) + ' (Elemental Focus)', 'select', draft.elem[s] || 0, [[0, 'None'], [1, 'Elemental Focus +1'], [2, 'Greater Elemental Focus +2']]]), ['all', 'Bonus to all spell DCs', 'number', draft.dcBonus]], setD(o => { for (const s of R.SCHOOLS) draft.focus[s] = +o[s]; for (const s of R.ELEMENTS) draft.elem[s] = +o[s]; draft.dcBonus = o.all; })),
  eAdj: () => { const f = uniq(draft).flatMap(k => [[k + ':cl', clsName(k) + ' caster level', 'number', draft.clAdj[k] || 0], ...R.slots(draft, k).map((s, l) => s && !(l === 0 && R.mode(k) === 'spontaneous') ? [k + ':' + l, `${clsName(k)} level ${l} slots`, 'number', draft.adj[k]?.[l] || 0] : 0).filter(Boolean)]);
    f.length ? form('Adjustment to spells per day', f, setD(o => { for (const n in o) { const [k, l] = n.split(':'); if (l === 'cl') draft.clAdj[k] = o[n]; else (draft.adj[k] ??= {})[l] = o[n]; } }), '<p class="sub">Use positive or negative numbers for items, traits, archetypes or house rules.</p>') : snack('Add a class first'); },
  eSrc: () => { const n = {}; for (const s of R.DB.spells) for (const b of s.src) n[b] = (n[b] || 0) + 1; const all = Object.keys(n).sort((a, b) => n[b] - n[a]); pick('Rule sources', all.map(b => ({ v: b, t: b, d: n[b] + (n[b] > 1 ? ' spells' : ' spell') })), all.filter(b => !draft.off.includes(b)), setD(v => draft.off = all.filter(b => !v.includes(b))), { multi: true, note: 'Untick books your table does not use.' }); },
  eAbil: () => { const have = draft.abilities, sug = R.suggestions(draft).filter(s => !have.some(a => a.n === s.n)); menu('Abilities', [...have.map((a, n) => [`${a.n} (${a.max} ${a.u})`, () => ed.oneAbil(n), 'Change or remove']), ...sug.map(s => [`Add ${s.n}`, setD(() => have.push({ id: R.id(), ...s })), `Suggested: ${s.max} ${s.u} per day`]), ['Add another ability', () => ed.oneAbil(-1)]]); },
  oneAbil: n => { const a = draft.abilities[n] || { id: R.id(), n: '', max: 3, u: 'uses' }; form('Ability', [['n', n < 0 ? 'Name' : 'Name (clear it to remove)', 'text', a.n], ['max', 'Per day', 'number', a.max], ['u', 'Counted in', 'select', a.u, ['uses', 'rounds', 'minutes', 'hours', 'points']]], setD(o => { if (!o.n) { if (n >= 0) draft.abilities.splice(n, 1); return; } const x = { ...a, ...o, max: Math.max(1, o.max) }; n < 0 ? draft.abilities.push(x) : draft.abilities[n] = x; })); },
  eItems: () => menu('Magic items', [...draft.items.map((it, n) => [it.n, setD(() => draft.items.splice(n, 1)), 'Tap to remove']), ...[['wand', 'wand'], ['scroll', 'scroll'], ['potion', 'potion']].map(([k, t]) => ['Add a ' + t, () => ed.spellItem(k)]), ['Add a metamagic rod', ed.rod], ['Add a staff', () => ed.staff({ id: R.id(), k: 'staff', n: '', max: 10, cl: 8, spells: [] })]]),
  spellItem: k => pick('Choose the spell', R.DB.spells.filter(s => { const l = Object.values(s.L); return l.length && (k === 'scroll' || Math.min(...l) <= (k === 'wand' ? 4 : 3)); }).map(s => ({ v: s.i, t: s.n, d: s.d, lv: [...new Set(Object.values(s.L))], sc: s.s })), [], i => { if (!i) return; const s = R.DB.by[i], l = Math.min(...Object.values(s.L)); form(`${k[0].toUpperCase() + k.slice(1)} of ${s.n}`, [['cl', 'Caster level', 'number', Math.max(1, 2 * l - 1)], ['max', k === 'wand' ? 'Charges' : 'How many', 'number', k === 'wand' ? 50 : 1]], setD(o => draft.items.push({ id: R.id(), k, i, n: `${k[0].toUpperCase() + k.slice(1)} of ${s.n}`, cl: Math.max(1, o.cl), max: Math.max(1, o.max) }))); return false; }),
  rod: () => form('Metamagic rod', [['m', 'Metamagic', 'select', 'Extend Spell', Object.keys(R.META)], ['t', 'Type', 'select', 'Lesser', Object.entries(R.RODS).map(([n, l]) => [n, `${n} (spells up to level ${l})`])]], setD(o => draft.items.push({ id: R.id(), k: 'rod', mm: o.m, tier: o.t, n: `${o.t === 'Normal' ? '' : o.t + ' '}Metamagic Rod (${o.m.replace(' Spell', '')})`, max: 3 }))),
  staff: it => menu(it.n || 'New staff', [['Name and caster level', () => form('Staff', [['n', 'Name', 'text', it.n], ['cl', 'Caster level', 'number', it.cl]], o => { it.n = o.n; it.cl = Math.max(1, o.cl); ed.staff(it); return false; }), `${it.n || 'Not named yet'} — CL ${it.cl}`], ...it.spells.map((s, n) => [R.DB.by[s.i].n, () => { it.spells.splice(n, 1); ed.staff(it); return false; }, `${s.c} charge${s.c > 1 ? 's' : ''}. Tap to remove`]), ['Add a spell', () => { pick('Choose the spell', R.DB.spells.map(s => ({ v: s.i, t: s.n, d: s.d, lv: [...new Set(Object.values(s.L))], sc: s.s })), [], i => { if (!i) return; form(R.DB.by[i].n, [['c', 'Charges per use', 'number', 1]], o => { it.spells.push({ i, c: Math.max(1, Math.min(10, o.c)) }); ed.staff(it); return false; }); return false; }); return false; }], ['Finish and add this staff', () => { if (!it.n || !it.spells.length) { snack('Give the staff a name and at least one spell'); return false; } setD(() => draft.items.push(it))(); }]]),
};
const one = (t, g, f) => () => pick(t, [{ v: '', t: 'None' }, ...names(R.DB.grants[g])], [draft[f]], setD(v => draft[f] = v || ''));
Object.assign(ed, { eBlood: one('Bloodline', 'bloodline', 'bloodline'), eMyst: one('Mystery', 'mystery', 'mystery'), ePat: one('Patron', 'patron', 'patron'), eSpir: one('Spirit', 'spirit', 'spirit') });
function saveDraft() {
  if (!draft.name) return snack('Give the character a name first'); if (!R.casters(draft).length) return snack('Add at least one spellcasting class');
  const n = st.chars.findIndex(c => c.id === draft.id); draft.day.prep = draft.day.prep.filter(p => draft.classes.some(k => k.c === p.c) && R.prepSlots(draft, p.c)[p.l] && !R.banned(draft, p.c, R.DB.by[p.i])); draft.hist = []; draft.pos = -1;
  n < 0 ? st.chars.push(draft) : st.chars[n] = draft; st.cur = draft.id; dirty = false; draft = null; view = 'track'; tab = 'cast'; save(); render(); navigator.storage?.persist?.();
}
const edit = c => { draft = R.clone(c); dirty = false; view = 'edit'; render(); };

// ---- casting and preparing ----
function doCast(o) { // o: c,i,l(slot),b(base level),p(prepared id),s(spirit),m(meta),rod(item),free
  const ch = cur(), s = R.DB.by[o.i], m = o.m || [], cl = R.CL(ch, o.c);
  commit('Cast ' + s.n, d => {
    if (!o.free) { if (o.p) { const p = d.prep.find(x => x.id === o.p); if (p.l > 0) p.used = 1; } else if (o.s) (d.used[o.c + '+'] ??= {})[o.l] = 1; else if (o.l > 0) (d.used[o.c] ??= {})[o.l] = R.usedAt(d, o.c, o.l) + 1; }
    if (o.rod) d.items[o.rod.id] = R.itemLeft(d, o.rod) - 1; return R.begin(d, s, cl, m, st.passTime); });
}
function metaSheet(o, prep) { // choose metamagic, rod and slot
  const ch = cur(), s = R.DB.by[o.i], S = prep ? R.prepSlots(ch, o.c) : R.slots(ch, o.c), base = o.b, fixed = o.p ? ch.day.prep.find(p => p.id === o.p) : o.h ? ch.day.prep.find(p => p.id === o.h) : null;
  const rods = prep ? [] : ch.items.filter(i => i.k === 'rod' && R.itemLeft(ch.day, i) > 0 && base <= R.RODS[i.tier]), pre = fixed?.m || [];
  const need = m => (o.p ? fixed.l : R.slotLevel(ch, base, [...pre, ...m]));
  const read = () => ({ m: [...dlg.querySelectorAll('[name=mm]:checked')].map(x => x.value), rod: rods.find(r => r.id === dlg.querySelector('[name=rod]')?.value) });
  const fill = () => { const { m } = read(), n = need(m), sel = dlg.querySelector('[name=slot]'); if (!sel) return; const was = +sel.value; const rem = prep ? R.preparable(ch, ch.day, o.c) : R.remaining(ch, ch.day, o.c);
    sel.innerHTML = S.map((x, l) => x && l >= n && (l > 0 || base === 0) ? `<option value="${l}" ${l === was ? 'selected' : ''} ${rem[l] > 0 ? '' : 'disabled'}>Level ${l} (${rem[l] === Infinity ? '∞' : rem[l]} left)</option>` : '').join(''); if (!sel.value) { const f = [...sel.options].find(x => !x.disabled); if (f) sel.value = f.value; } };
  onDlg = () => { const { m, rod } = read(), slot = dlg.querySelector('[name=slot]'), l = slot ? +slot.value : o.l; if (slot && !slot.value) { snack('No slot of a high enough level is left'); return false; }
    const all = [...new Set([...pre, ...m, ...(rod ? [rod.mm] : [])])]; if (prep) return doPrep({ ...o, l, m: all }); doCast({ ...o, l, m: all, rod }); };
  show((prep ? 'Prepare ' : 'Cast ') + s.n, `${!o.p && ch.meta.length ? '<b>Metamagic</b>' + ch.meta.filter(x => !pre.includes(x)).map(x => `<label class="item"><input type="checkbox" name="mm" value="${esc(x)}"><span>${esc(x)}<small>${x === 'Heighten Spell' ? 'Choose a higher slot below' : '+' + R.metaAdj(ch, x) + ' level'}</small></span></label>`).join('') : ''}${rods.length ? `<label class="fld">Metamagic rod<select name="rod"><option value="">None</option>${rods.map(r => `<option value="${r.id}">${esc(r.n)} (${R.itemLeft(ch.day, r)} left)</option>`).join('')}</select></label>` : ''}${o.p || o.s ? '' : '<label class="fld">Spell slot<select name="slot"></select></label>'}${!ch.meta.length && !rods.length && o.p ? '<p class="sub">Add metamagic feats or rods in Edit character to use them here.</p>' : ''}`, [['CANCEL', 'close'], [prep ? 'PREPARE' : 'CAST', 'ok', 'a']]);
  fill(); dlg.querySelector('.body').onchange = e => { if (e.target.name === 'mm') fill(); };
}
function doPrep(o) {
  const ch = cur(), s = R.DB.by[o.i], e = R.known(ch, o.c).get(o.i) || { i: o.i, l: o.b }, k = R.cost(ch, o.c, s, o.l);
  if (!R.canPrepare(ch, ch.day, o.c, o.l, e, k)) { snack(`No level ${o.l} slot is free for ${s.n}`); return false; }
  commit('Prepared ' + s.n, d => { d.prep.push({ id: R.id(), i: o.i, c: o.c, l: o.l, sl: e.l, m: o.m || [], k, q: e.q ? 1 : 0, only: e.only ? 1 : 0, used: 0 }); });
}
function useItem(it) {
  const ch = cur(); if (it.k === 'rod') return snack('Use a rod from the ⋯ menu of the spell you are casting');
  const go = (i, c) => { if (R.itemLeft(ch.day, it) < c) { snack('Not enough charges'); return; } commit(`Used ${it.n}`, d => { d.items[it.id] = R.itemLeft(d, it) - c; return R.begin(d, R.DB.by[i], it.cl, [], st.passTime); }); };
  if (it.k === 'staff') return menu(it.n, it.spells.map(s => [R.DB.by[s.i].n, () => go(s.i, s.c), `${s.c} charge${s.c > 1 ? 's' : ''}`])); go(it.i, 1);
}

// ---- backup ----
async function share(chars) {
  const data = JSON.stringify({ app: 'spellbook-tracker', v: 1, chars: chars.map(c => ({ ...c, hist: [], pos: -1 })) }), name = (chars.length === 1 ? chars[0].name.replace(/[^\w -]/g, '') || 'character' : 'all-characters') + '.json', f = new File([data], name, { type: 'application/json' });
  if (native) return native.postMessage({ type: 'export', name, data });
  if (/Android|iPad|iPhone|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function readFile(fn) { const i = document.createElement('input'); i.type = 'file'; i.onchange = async () => i.files[0] && fn(await i.files[0].text()); i.click(); }
export function importText(t) {
  if (/^\s*\{/.test(t)) { let j; try { j = JSON.parse(t); } catch { return snack('That file could not be read'); } if (j.app !== 'spellbook-tracker' || !Array.isArray(j.chars)) return snack('That is not a backup from this app');
    let n = 0; for (const raw of j.chars) { const c = { ...R.blank(), ...raw }; c.classes = c.classes.filter(k => R.CLASSES[k.c] || k.p); c.day = { ...R.newDay(), ...c.day }; c.day.prep = c.day.prep.filter(p => R.DB.by[p.i]); const o = st.chars.findIndex(x => x.id === c.id); if (o >= 0) { c.id = R.id(); c.name += ' (imported)'; } st.chars.push(c); n++; }
    save(); render(); return snack(`Imported ${n} character${n === 1 ? '' : 's'}`); }
  if (!/^(PCGVERSION|CHARACTERNAME|CLASS):/m.test(t)) return snack('That does not look like a PCGen .pcg file');
  const { ch, warn } = R.parsePCG(t); edit(ch); dirty = true;
  show('Imported from PCGen', `<p>Check the details, then save.</p>${warn.length ? `<p>These need your attention:</p><ul>${warn.slice(0, 40).map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}`);
}
let swErr = '';
async function about() {
  if (native) return showAbout('Built in. The app never needs a connection.');
  let off = 'Not ready yet. Stay online for a minute, then look here again.';
  try { for (const k of await caches.keys()) if (k.startsWith('spellbook-') && await (await caches.open(k)).match('data/rules.json')) off = `Ready (${k.slice(10)}). The app works without a connection.`; } catch { off = 'This browser does not allow it.'; }
  if (off[0] === 'N' && swErr) off = 'Could not be saved: ' + swErr;
  showAbout(off);
}
function showAbout(off) {
  show('About', `<p><b>Offline copy:</b> ${esc(off)}</p><p>Spellbook Tracker is a personal, unofficial tool. It is not published, endorsed or approved by Paizo Inc., and it contains no code or artwork from Spell Tracker by Caster Level Limited.</p><p>Spell rules text is Open Game Content under the Open Game License 1.0a. Spell data comes from the Foundry VTT Pathfinder 1e system (GPLv3) and the Pathfinder Community spell sheet.</p><p><button class="btn a" data-act="ogl">READ THE OPEN GAME LICENSE</button></p><p>Your characters are stored only on this device. Export a backup now and then.</p>`);
}

// ---- actions ----
const byId = (a, i) => a.find(x => x.id === i);
const A = {
  snack: () => { hideSnack(); snackFn?.(); }, close, undo, redo,
  ok: () => { const f = onDlg, d = dlg; const mark = d.innerHTML; const r = f?.(); if (r !== false && d.innerHTML === mark) d.close(); },
  menu: e => { const mark = dlg.innerHTML, r = menuFns[e.n]?.(); if (r !== false && dlg.innerHTML === mark) dlg.close(); },
  open: e => { st.cur = e.id; view = 'track'; tab = preps(cur()) && !cur().day.prep.length ? 'prep' : 'cast'; clearFilter(); save(); render(); },
  filters: () => { fl.open = !fl.open; render(); }, unfilter: () => { clearFilter(); render(); },
  tab: e => { tab = e.t; render(); }, sec: e => { open[e.k] = !(open[e.k] ?? !!e.def); render(); }, more: e => { more[e.k] = (more[e.k] || 40) + 100; render(); },
  rules: e => rules(e.i), editcur: () => edit(cur()),
  ogl: async () => show('Open Game License', `<p style="white-space:pre-wrap">${esc(await (await fetch('OGL.txt')).text())}</p>`, undefined, dlg2),
  newchar: () => menu('Create character', [['Enter manually', () => { edit(R.blank()); }], ['Select a PCGen file', () => readFile(importText), 'A .pcg character file'], ['Import a backup', () => readFile(importText), 'A .json file exported from this app']]),
  chmenu: e => { const c = byId(st.chars, e.id); menu(c.name, [['Edit', () => edit(c)], ['Export', () => share([c]), 'Send it to another device or keep a backup'], ['Duplicate', () => { const n = R.clone(c); n.id = R.id(); n.name += ' (copy)'; st.chars.push(n); save(); render(); }], ['Delete', () => confirmBox('Delete ' + c.name + '?', 'This removes the character from this device. Export it first if you may want it back.', 'DELETE', () => { st.chars = st.chars.filter(x => x !== c); if (st.cur === c.id) st.cur = null; save(); render(); })]]); },
  menuL: () => menu('Menu', common()), menuT: () => menu('Menu', [['Character list', () => { view = 'list'; render(); }], ['Edit character', () => edit(cur())], ['Rest 8 hours', A.rest], ...common()]),
  hist: () => { const c = cur(); menu('History', c.hist.map((h, i) => [h.t, () => go(i), i === c.pos ? 'You are here' : '']).reverse().concat(c.hist.length ? [] : [['Nothing has happened yet', () => {}]])); },
  advance: () => { const n = Math.max(1, Math.trunc(+$('#adv').value) || 1), u = $('#advu').value; commit(`Advanced ${n} ${u}${n > 1 ? 's' : ''}`, d => R.advance(d, n * R.UNITS[u])); },
  rest: () => { const c = cur(), f = k => () => { commit('Rested 8 hours', d => R.rest(c, d, k)); }; if (!preps(c)) { confirmBox('Rest 8 hours?', 'Spell slots and daily abilities return, and active spells lose 8 hours.', 'REST', f(true)); return; } menu('Rest 8 hours', [['Prepare the same spells again', f(true), 'Every spell you had prepared is ready to cast'], ['Choose new spells', f(false), 'Clears prepared spells except cantrips']]); return false; },
  actmenu: e => { const a = byId(cur().day.active, e.id); menu(a.n, [['Dismiss', () => commit('Dismissed ' + a.n, d => { d.active = d.active.filter(x => x.id !== a.id); })], ['Set remaining time', () => form('Remaining time', [['n', 'Amount', 'number', 1], ['u', 'Unit', 'select', 'round', Object.keys(R.UNITS)]], o => commit(`Set time on ${a.n}`, d => { byId(d.active, a.id).rem = Math.max(1, o.n) * R.UNITS[o.u]; }))], ['View rules', () => { rules(a.i); }]]); },
  abuse: e => { const a = byId(cur().abilities, e.id); commit('Used ' + a.n, d => { d.abil[a.id] = (d.abil[a.id] || 0) + 1; }); },
  abmenu: e => { const a = byId(cur().abilities, e.id), u = cur().day.abil[a.id] || 0; menu(a.n, [['Use several', () => form('Use ' + a.n, [['n', 'How many ' + a.u, 'number', 1]], o => commit(`Used ${a.n} ×${o.n}`, d => { d.abil[a.id] = Math.max(0, Math.min(a.max, u + o.n)); }))], ['Restore one', () => commit('Restored ' + a.n, d => { d.abil[a.id] = Math.max(0, u - 1); })], ['Restore all', () => commit('Restored ' + a.n, d => { d.abil[a.id] = 0; })]]); },
  ituse: e => useItem(byId(cur().items, e.id)),
  itmenu: e => { const it = byId(cur().items, e.id); menu(it.n, [['Set charges or amount', () => form(it.n, [['n', 'Left', 'number', R.itemLeft(cur().day, it)]], o => commit('Adjusted ' + it.n, d => { d.items[it.id] = Math.max(0, o.n); }))], ...(it.k === 'staff' ? [['Recharge by one', () => commit('Recharged ' + it.n, d => { d.items[it.id] = Math.min(10, R.itemLeft(d, it) + 1); })]] : []), ...(it.i ? [['View rules', () => { rules(it.i); }]] : [])]); },
  cast: e => doCast(spellArgs(e)),
  castmenu: e => { const o = spellArgs(e), ch = cur(), s = R.DB.by[o.i], K = R.CLASSES[o.c], L = [];
    L.push([o.p || o.s ? 'Cast with a metamagic rod' : 'Metamagic or a higher slot', () => metaSheet(o)]);
    if (o.p && o.l > 0) { for (const w of byId(ch.day.prep, o.p).only ? [] : K.swap || []) { const t = R.classList(ch, o.c).filter(x => x.n.startsWith(w) && x.L[o.c] <= o.l && x.L[o.c] > 0).sort((a, b) => b.L[o.c] - a.L[o.c]); if (t.length) L.push([`Convert to ${w.trim()}`, () => menu(`Convert ${s.n}`, t.map(x => [x.n, () => doCast({ ...o, i: x.i, m: [] }), 'Level ' + x.L[o.c]]))]); }
      L.push(['Mark as cast', () => commit('Marked ' + s.n + ' as cast', d => { byId(d.prep, o.p).used = 1; }), 'Uses it up without starting its duration'], ['Remove from prepared', () => commit('Removed ' + s.n, d => { d.prep = d.prep.filter(p => p.id !== o.p); })]); }
    L.push(['Cast without using a slot', () => doCast({ ...o, free: 1 })]);
    if (!o.p && o.l > 0 && R.usedAt(ch.day, o.c, o.l)) L.push([`Restore a level ${o.l} slot`, () => commit(`Restored a level ${o.l} slot`, d => { d.used[o.c][o.l]--; }), 'For a pearl of power or similar']);
    if (R.mode(o.c) === 'prepared') for (const p of ch.day.prep.filter(p => p.used && p.c === o.c && p.l === o.l)) L.push([`Restore ${R.DB.by[p.i].n}`, () => commit('Restored ' + R.DB.by[p.i].n, d => { byId(d.prep, p.id).used = 0; }), 'For a pearl of power or similar']);
    menu(s.n, L); },
  prep: e => doPrep(spellArgs(e)), prepmenu: e => { const o = spellArgs(e), ch = cur(), P = ch.day.prep.filter(p => p.c === o.c && p.i === o.i); menu(R.DB.by[o.i].n, [['Metamagic or a higher slot', () => metaSheet({ ...o, b: o.l }, true)], ...P.map(p => [p.used ? `Restore (level ${p.l}, already cast)` : `Remove (level ${p.l}${p.m.length ? ', ' + p.m.join(', ') : ''})`, () => commit((p.used ? 'Restored ' : 'Removed ') + R.DB.by[p.i].n, d => { if (p.used) byId(d.prep, p.id).used = 0; else d.prep = d.prep.filter(x => x.id !== p.id); })])]); },
  // One kind prepared: remove it. Several (say, with different metamagic): ask which.
  unone: e => { const P = cur().day.prep.filter(p => p.c === e.c && p.i === e.i && !p.used); new Set(P.map(p => p.l + ':' + p.m)).size > 1 ? A.prepmenu(e) : A.unprep({ p: P[P.length - 1].id }); },
  unprep: e => { const p = byId(cur().day.prep, e.p); commit('Removed ' + R.DB.by[p.i].n, d => { d.prep = d.prep.filter(x => x.id !== p.id); }); },
  clearprep: () => commit('Cleared prepared spells', d => { d.prep = []; }),
  losave: () => { const c = cur(); if (!c.day.prep.length) return snack('Prepare some spells first'); form('Save loadout', [['n', 'Name', 'text', '']], o => { if (!o.n) { snack('Give the loadout a name'); return false; } c.loadouts.push({ id: R.id(), n: o.n, p: c.day.prep.map(({ i, c, l, sl, m, k, q, only }) => ({ i, c, l, sl, m, k, q, only })) }); save(); render(); }); },
  loprep: e => { const c = cur(), o = byId(c.loadouts, e.id); let miss = 0; commit('Prepared loadout ' + o.n, d => { d.prep = []; for (const p of o.p) { const kn = R.DB.by[p.i] && R.casters(c).some(k => k.c === p.c) && R.known(c, p.c).get(p.i); const k = kn && R.cost(c, p.c, R.DB.by[p.i], p.l); if (kn && R.canPrepare(c, d, p.c, p.l, kn, k)) d.prep.push({ ...p, k, q: kn.q ? 1 : 0, only: kn.only ? 1 : 0, id: R.id(), used: 0 }); else miss++; } }); if (miss) snack(`Loadout ready, but ${miss} spell${miss > 1 ? 's' : ''} did not fit`, 'UNDO', undo); },
  lomenu: e => { const c = cur(), o = byId(c.loadouts, e.id); menu(o.n, [['Rename', () => form('Rename loadout', [['n', 'Name', 'text', o.n]], v => { if (v.n) o.n = v.n; save(); render(); })], ['Delete loadout', () => { c.loadouts = c.loadouts.filter(x => x !== o); save(); render(); }]]); },
  stat: e => { draft.stats[e.k] = Math.max(1, Math.min(60, draft.stats[e.k] + +e.d)); dirty = true; render(); },
  eSave: saveDraft, eBack: () => { const leave = () => { draft = null; view = cur() && st.cur ? 'track' : 'list'; render(); }; dirty ? confirmBox('Discard changes?', 'You have changes that are not saved.', 'DISCARD', leave) : leave(); },
};
const spellArgs = e => ({ c: e.c, i: e.i, l: +e.l, b: +(e.b ?? e.l), p: e.p, h: e.h, s: !!e.s, m: e.p ? byId(cur().day.prep, e.p).m : e.h ? byId(cur().day.prep, e.h).m : [] });
const common = () => [...(installer ? [['Install app', () => { const p = installer; installer = null; p.prompt(); }, 'Adds Spellbook to your apps. Works offline']] : []), [st.light ? 'Use dark theme' : 'Use light theme', () => { st.light = !st.light; save(); render(); }], [`Casting time passes automatically: ${st.passTime ? 'on' : 'off'}`, () => { st.passTime = !st.passTime; save(); snack('Casting ' + (st.passTime ? 'now' : 'no longer') + ' advances time'); }, 'Shortens other active spells by the casting time'], ['Export all characters', () => st.chars.length ? share(st.chars) : snack('No characters yet')], ['Import a file', () => readFile(importText), 'Backup (.json) or PCGen (.pcg)'], ['About and offline status', () => { about(); return false; }]];
document.addEventListener('click', e => { const p = e.target.closest('header [data-chip]'); if (p) { flip(fl, p); render(); return; }
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const act = b.dataset.act;
  if (act.startsWith('aon:')) return void window.open('https://aonprd.com/SpellDisplay.aspx?ItemName=' + encodeURIComponent(R.DB.by[act.slice(4)].n), '_blank', 'noopener');
  const [a, x] = act.split(':'); (A[a] || ed[a])?.(x ?? b.dataset); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('dialog input:not([type=checkbox]):not([type=radio]):not([type=search])')) { e.preventDefault(); A.ok(); } });
let ft; document.addEventListener('input', e => { if (e.target.id === 'filter') { filter = e.target.value.trim(); clearTimeout(ft); ft = setTimeout(render, 120); } });
let lastCols = cols(); addEventListener('resize', () => { if (cols() !== lastCols) { lastCols = cols(); render(); } });

let lastKey = '', lastWho = '', themeSent = null;
export function render() {
  const ch = cur(); if (view === 'track' && !ch) view = 'list'; document.documentElement.classList.toggle('light', st.light); if (native && themeSent !== st.light) native.postMessage({ type: 'theme', light: themeSent = st.light }); $('meta[name=theme-color]').content = st.light ? '#ffffff' : '#212121';
  const who = view + (view === 'track' ? st.cur : ''); if (who !== lastWho && snackFn === undo) hideSnack(); lastWho = who; // never undo on another character
  const key = view + (view === 'track' ? st.cur + (cols() === 1 ? tab : '') : ''), pos = key === lastKey ? Object.fromEntries([...app.querySelectorAll('[data-col]')].map(c => [c.dataset.col, c.scrollTop])) : {}; lastKey = key;
  const f = document.activeElement?.id === 'filter' ? document.activeElement.selectionStart : null, raw = $('#filter')?.value, adv = $('#adv')?.value, au = $('#advu')?.value;
  const cx = [...app.querySelectorAll('.chips')].map(c => c.scrollLeft);
  app.innerHTML = view === 'edit' ? editor() : view === 'track' ? tracker(ch) : list();
  for (const c of app.querySelectorAll('[data-col]')) if (pos[c.dataset.col]) c.scrollTop = pos[c.dataset.col];
  app.querySelectorAll('.chips').forEach((c, i) => { c.scrollLeft = cx[i] || 0; });
  if (adv && $('#adv')) { $('#adv').value = adv; $('#advu').value = au; }
  if (f !== null && $('#filter')) { const i = $('#filter'); if (raw !== undefined) i.value = raw; i.focus(); i.setSelectionRange(f, f); }
  syncBack();
}
async function start() {
  try { const [s, t] = await Promise.all(['spells', 'tables'].map(async n => { const r = await fetch(`data/${n}.json`); if (!r.ok) throw Error(r.status); return r.json(); })); R.loadDB(s, t); }
  catch { app.innerHTML = '<p class="empty">The spell list could not be loaded. Check your connection and reopen the app.</p>'; return; }
  if (cur()) view = 'track'; render();
  if (!native && 'serviceWorker' in navigator) { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(e => { swErr = e.message; }); navigator.serviceWorker.addEventListener('controllerchange', () => had && snack('A new version is ready', 'RELOAD', () => location.reload())); }
}
start();
