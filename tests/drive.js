// Test helpers: act on the page the way a person does. Load with: await import('/tests/drive.js')
window.errs = []; addEventListener('error', e => errs.push(e.message)); addEventListener('unhandledrejection', e => errs.push(String(e.reason)));
window.D = () => document.querySelector('#dlg');
const label = x => (x.getAttribute('aria-label') || x.innerText).trim();
window.T = (t, root = D().open ? D() : document) => { const b = [...root.querySelectorAll('button')].find(x => x.getClientRects().length && !x.disabled && label(x).startsWith(t)); if (!b) throw Error(`no button "${t}" in: ` + [...root.querySelectorAll('button')].map(label).slice(0, 25).join(' | ')); b.click(); return t; };
window.setf = (n, v) => { const e = D().querySelector(`[name="${n}"]`); if (e.type === 'checkbox') { if (e.checked !== v) e.click(); return; } e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
window.tick = t => { const s = D().querySelector('input[type=search]'); if (s) { s.value = t; s.dispatchEvent(new Event('input', { bubbles: true })); } const l = [...D().querySelectorAll('label.item')].find(x => x.querySelector('span').firstChild.textContent === t); if (!l) throw Error('no option ' + t); l.querySelector('input').click(); };
window.sp = (t, b, col) => { const a = [...document.querySelectorAll(`${col ? `[data-col=${col}] ` : ''}article`)].find(x => (x.querySelector('.nm span') || x.querySelector('h3').firstChild).textContent.replace(/ ×\d+$/, '').trim() === t); if (!a) throw Error('no spell card ' + t); const nm = a.querySelector('.nm[aria-expanded=false]'); if (nm && b !== 'PREPARE') { nm.click(); return sp(t, b, col); } T(b, a); };
window.slotsText = () => [...document.querySelectorAll('.slots tr')].map(r => r.innerText.replace(/\s+/g, ' ')); window.act = () => [...document.querySelectorAll('[data-col=active] .row .t')].map(x => x.innerText.replace('\n', ': '));
window.sn = () => document.querySelector('#snack').innerText.replace(/\s+/g, ' ');
