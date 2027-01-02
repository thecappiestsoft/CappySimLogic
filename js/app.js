/* CappySimLogic · aplikacja: start, zapis i odczyt .CappySimLogic, autozapis, ostatnie projekty, język, motyw */
'use strict';
(function () {
const { t, $ } = KL;
const APP = KL.app = {};
const Q = new URLSearchParams(location.search.slice(1) + '&' + location.hash.slice(1)); // parametry także po # (osadzanie w kursach)
const AUTO = 'kapisimlogic.autosave', RECENT = 'kapisimlogic.recent';
/* Tytuł karty: stały opis, dopóki widać projekt przykładowy z pierwszego uruchomienia, potem „nazwa projektu – CappySimLogic” */
let wzor; KL.tytul = () => { if (wzor === undefined) wzor = APP.hasAutosave() || Q.get('template') || location.hash ? null : KL.P.title; document.title = KL.P.title === wzor ? t('CappySimLogic – symulator układów logicznych', 'CappySimLogic – logic circuit simulator') : `${KL.P.title} – CappySimLogic`; };
KL.LOGO = (s = 32) => { const id = "lg" + s + Math.random().toString(36).slice(2, 6); return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4c1d95"/><stop offset=".55" stop-color="#7c3aed"/><stop offset="1" stop-color="#22c55e"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="24" fill="url(#${id})"/><path d="M10 24H24M10 40H24" stroke="#bbf7d0" stroke-width="3.5" stroke-linecap="round"/><path d="M24 16H40A16 16 0 0 1 40 48H24Z" fill="#fff"/><path d="M56 32H70V24" stroke="#4ade80" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="76" cy="20" r="7" fill="#4ade80"/><circle cx="76" cy="20" r="11" fill="#4ade80" opacity=".3"/><ellipse cx="60" cy="88" rx="26" ry="4" fill="#000" opacity=".15"/><g transform="translate(44 54) scale(1.1)"><ellipse cx="18" cy="19" rx="16" ry="10" fill="#b98258"/><rect x="6" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="11.5" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><rect x="21" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="26" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><ellipse cx="14" cy="15" rx="10" ry="4" fill="#c8946a" opacity=".55"/><ellipse cx="27" cy="13" rx="9" ry="8" fill="#b98258"/><rect x="28" y="8" width="13" height="13" rx="6" fill="#a3714b"/><ellipse cx="23" cy="6" rx="3.2" ry="2.8" fill="#7a4f31"/><ellipse cx="23" cy="6.4" rx="1.7" ry="1.5" fill="#5d3a22"/><circle cx="29" cy="11.5" r="1.9" fill="#2b1a10"/><circle cx="29.6" cy="10.9" r=".6" fill="#fff"/><ellipse cx="38.6" cy="12.6" rx=".9" ry="1.5" fill="#3b2414"/><circle cx="31.5" cy="16.5" r="2" fill="#ff8fa3" opacity=".5"/><path d="M35 17.5 q2 1.8 4 0" stroke="#5a3a24" stroke-width=".8" fill="none"/></g></svg>`; };

APP.setLang = l => { KL.lang = l; KL.prefs.lang = l; KL.savePrefs(); document.documentElement.lang = l; KL.ui.renderPalette(); KL.render(); };
APP.theme = () => { const d = !document.body.classList.contains('dark'); document.body.classList.toggle('dark', d); KL.prefs.dark = d; KL.savePrefs(); };

APP.newProject = (tpl) => {
  KL.sim.stop();
  let P = tpl ? tpl.make() : KL.newProject();
  KL.P = KL.normalize(P); APP.handle = null; KL.clearHist(); KL.ed.sel.clear(); KL.ed.selW.clear(); KL.sim.out = {}; KL.sim.mem = {}; KL.sim.hist = []; KL.sim.t = 0;
  KL.sim.rebuild(); KL.sim.record(); KL.render(); APP.autosave(); setTimeout(() => KL.ed.fit(), 30);
};
APP.loadProject = (obj, name) => {
  try { obj = KL.normalize(obj); } catch (e) { KL.ui.toast('⛔ ' + e.message, 'err'); return; }
  KL.sim.stop(); const nf = !obj.view; KL.P = obj; KL.clearHist(); KL.ed.sel.clear(); KL.ed.selW.clear(); KL.sim.out = {}; KL.sim.mem = {}; KL.sim.hist = []; KL.sim.t = 0; KL.sim.rebuild(); KL.sim.record(); KL.render(); if (nf) setTimeout(() => KL.ed.fit(), 30);
  APP.autosave(); APP.addRecent(); if (name) KL.ui.toast('📂 ' + t('Otwarto', 'Opened') + ': ' + name);
};
const serialize = () => JSON.stringify(Object.assign({}, KL.P, { format: KL.FORMAT, version: KL.VERSION, app: 'CappySimLogic 1.0 – CappySoft.pl', modified: new Date().toISOString() }));
APP.serialize = serialize;
APP.save = async (asNew) => {
  const data = serialize(); const name = KL.safeName(KL.P.title) + KL.EXT;
  if (window.showSaveFilePicker) { try { if (!APP.handle || asNew) APP.handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'CappySimLogic', accept: { 'application/json': [KL.EXT] } }] }); const w = await APP.handle.createWritable(); await w.write(data); await w.close(); KL.ui.toast('💾 ' + t('Zapisano', 'Saved') + ': ' + APP.handle.name); APP.addRecent(); return; } catch (e) { if (e && e.name === 'AbortError') return; APP.handle = null; } }
  KL.download(name, data, 'application/json'); APP.addRecent(); KL.ui.toast('💾 ' + t('Pobrano plik', 'Downloaded') + ': ' + name);
};
APP.open = async () => {
  if (window.showOpenFilePicker) { try { const [h] = await showOpenFilePicker({ types: [{ description: 'CappySimLogic', accept: { 'application/octet-stream': KL.io.accept.split(',') } }] }); const f = await h.getFile(); if (/\.(?:cappy|kapi)simlogic$/i.test(f.name)) APP.handle = h; await KL.io.openFile(f); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const i = document.createElement('input'); i.type = 'file'; i.accept = KL.io.accept; i.onchange = () => { if (i.files[0]) KL.io.openFile(i.files[0]); }; i.click();
};
let saveT = 0;
APP.autosave = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(AUTO, serialize()); APP.autoAt = new Date(); } catch (e) { APP.autoAt = null; } KL.ui.status(); }, 700); };
APP.saveView = () => APP.autosave();
APP.hasAutosave = () => { try { return !!localStorage.getItem(AUTO); } catch (e) { return false; } };
APP.savedLabel = () => (APP.autoAt ? `✓ ${t('autozapis', 'autosaved')} ${APP.autoAt.toLocaleTimeString(KL.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: '2-digit', minute: '2-digit' })}` : '');
APP.recent = () => { try { const L = JSON.parse(localStorage.getItem(RECENT)); return Array.isArray(L) ? L.filter(r => r && typeof r.title === 'string' && typeof r.data === 'string') : []; } catch (e) { return []; } };
APP.addRecent = () => { try { const data = serialize(); if (data.length > 2500000) return; const L = APP.recent().filter(r => r.title !== KL.P.title); L.unshift({ title: KL.P.title, at: Date.now(), n: KL.P.comps.length, data }); localStorage.setItem(RECENT, JSON.stringify(L.slice(0, 5))); } catch (e) { } };
APP.openRecent = i => { const r = APP.recent()[i]; if (!r) return; let P = null; try { P = JSON.parse(r.data); } catch (e) { /* uszkodzony wpis: komunikat z loadProject */ } APP.loadProject(P); };

APP.init = () => {
  KL.lang = KL.oneOf(Q.get('lang'), ['pl', 'en'], '') || KL.prefs.lang || ((navigator.language || 'pl').startsWith('pl') ? 'pl' : 'en'); document.documentElement.lang = KL.lang;
  if (Q.get('dark') === '1' || (Q.get('dark') !== '0' && KL.prefs.dark)) document.body.classList.add('dark');
  $('#logo').innerHTML = KL.LOGO(30);
  let P = null; try { P = JSON.parse(localStorage.getItem(AUTO)); if (P) P = KL.normalize(P); } catch (e) { P = null; }
  const EMB = Q.get('embed') === '1'; // osadzony w kursie: nie nadpisuje własnych projektów ucznia
  if (EMB) { document.body.classList.add('embed'); APP.autosave = () => KL.ui.status && KL.ui.status(); APP.addRecent = () => { }; }
  let tp = Q.get('template') && KL.template(Q.get('template')); if (tp) P = KL.normalize(tp.make());
  if (Q.get('expr')) { try { const outs = Q.get('expr').split(';').map((e, i) => { const [n, x] = e.includes('=') ? e.split('=') : [(Q.get('out') || 'Y') + (i ? i + 1 : ''), e]; return { name: n.trim(), ast: KL.an.parse(x) }; }); const B = KL.an.build(outs, { title: Q.get('title') || Q.get('expr') }); if (Q.get('note')) { const r = KL.bounds(B); B.comps.push(KL.newComp('note', r.x + r.w + 40, r.y, { text: Q.get('note') })); } P = KL.normalize(B); tp = tp || true; } catch (e) { console.warn(e); } } // ?expr=Y=A LUB B;Z=…
  if (!P) P = KL.normalize(KL.TEMPLATES[0].make());
  KL.P = P; const fit = !P.view || !!tp;
  KL.ed.init(); KL.ui.init(); KL.sim.rebuild(); KL.sim.record(); KL.render(); if (fit) requestAnimationFrame(() => KL.ed.fit());
  if (Q.get('tab')) KL.ui.bottom(Q.get('tab') === 'none' ? null : Q.get('tab'));
  if (!Q.get('nostart') && !tp && !KL.prefs.seen) KL.ui.start(true);
  if (!EMB) { KL.prefs.seen = true; KL.savePrefs(); }
  if (!EMB) window.addEventListener('beforeunload', () => { try { localStorage.setItem(AUTO, serialize()); } catch (e) { } });
  KL.app.ready = true;
};
document.addEventListener('DOMContentLoaded', APP.init);
})();
