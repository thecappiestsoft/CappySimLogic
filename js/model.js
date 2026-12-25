/* CappySimLogic · model: projekt, elementy, przewody, geometria pinów, trasy przewodów, historia zmian */
'use strict';
(function () {
const { t, uid, deep, plain, isObj, text, oneOf, safeId, uniqueIds, num, color } = KL;
KL.FORMAT = 'KapiSimLogic'; KL.VERSION = 1; KL.EXT = '.CappySimLogic'; KL.GRID = 10;
KL.newProject = () => ({ format: KL.FORMAT, version: KL.VERSION, title: t('Nowy układ', 'New circuit'), style: 'ansi', comps: [], wires: [], speed: 2, view: null });
KL.comp = id => KL.P.comps.find(c => c.id === id) || null;
KL.wire = id => KL.P.wires.find(w => w.id === id) || null;
KL.newComp = (type, x, y, p = {}) => { const d = KL.C[type]; const c = { id: uid('c'), type, x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10, rot: 0, p: Object.assign({}, deep(d.p || {}), p) }; return c; };
KL.def = c => KL.C[c.type] || KL.C.label;

/* ---------- geometria: rozmiar, obrót, piny ---------- */
KL.size = c => { const s = KL.def(c).size(c); return c.rot % 2 ? { w: s.h, h: s.w } : s; };
KL.box = c => { const s = KL.size(c); return { x: +c.x || 0, y: +c.y || 0, w: s.w, h: s.h }; };
/** punkt lokalny (przed obrotem) → współrzędne na płótnie */
KL.toWorld = (c, x, y) => { const s = KL.def(c).size(c); const r = c.rot || 0; const [X, Y] = r === 1 ? [s.h - y, x] : r === 2 ? [s.w - x, s.h - y] : r === 3 ? [y, s.w - x] : [x, y]; return [(+c.x || 0) + X, (+c.y || 0) + Y]; };
const ROTD = (dx, dy, r) => (r === 1 ? [-dy, dx] : r === 2 ? [-dx, -dy] : r === 3 ? [dy, -dx] : [dx, dy]);
/** piny elementu na płótnie: { ins: [{x, y, dx, dy, name, clk}], outs: [...] } */
KL.pins = c => {
  const d = KL.def(c); const P = d.pins ? d.pins(c) : { ins: [], outs: [] }; const r = c.rot || 0;
  const m = (L, dir) => L.map(([x, y, name, clk]) => { const [X, Y] = KL.toWorld(c, x, y); const [dx, dy] = ROTD(dir, 0, r); return { x: X, y: Y, dx, dy, name: name || '', clk: !!clk }; });
  return { ins: m(P.ins || [], -1), outs: m(P.outs || [], 1) };
};

/* ---------- przewody: trasa prostopadła ---------- */
// przewód łączy wyjście (from: {c, o}) z wejściem (to: {c, i}); mx – położenie pionowego odcinka (opcjonalne, przeciągane)
KL.wireEnds = w => { const a = KL.comp(w.from.c), b = KL.comp(w.to.c); if (!a || !b) return null; const pa = KL.pins(a).outs[w.from.o], pb = KL.pins(b).ins[w.to.i]; return pa && pb ? [pa, pb] : null; };
KL.route = w => {
  const e = KL.wireEnds(w); if (!e) return null; const [a, b] = e; const S = 10;
  const ax = a.x + a.dx * S, ay = a.y + a.dy * S, bx = b.x + b.dx * S, by = b.y + b.dy * S;
  let pts;
  if (a.dx === 1 && b.dx === -1) {
    if (bx >= ax) { const mx = w.mx != null ? Math.max(ax, Math.min(bx, w.mx)) : Math.round((ax + bx) / 20) * 10; pts = [[a.x, a.y], [mx, a.y], [mx, b.y], [b.x, b.y]]; }
    else { const A = KL.box(KL.comp(w.from.c)), B = KL.box(KL.comp(w.to.c)); const my = w.my != null ? w.my : Math.round((Math.max(A.y + A.h, B.y + B.h) + 20) / 10) * 10; pts = [[a.x, a.y], [ax, a.y], [ax, my], [bx, my], [bx, b.y], [b.x, b.y]]; }
  } else {
    // inne kierunki (obrócone elementy): wyjdź z pinu i dojdź łamaną
    if (a.dx !== 0 && b.dy !== 0) pts = [[a.x, a.y], [bx, a.y], [bx, by], [b.x, b.y]];
    else if (a.dy !== 0 && b.dx !== 0) pts = [[a.x, a.y], [a.x, by], [bx, by], [b.x, b.y]];
    else if (a.dy !== 0) { const my = w.my != null ? w.my : Math.round((ay + by) / 20) * 10; pts = [[a.x, a.y], [a.x, my], [b.x, my], [b.x, b.y]]; }
    else { const mx = w.mx != null ? w.mx : Math.round((ax + bx) / 20) * 10; pts = [[a.x, a.y], [ax, a.y], [ax, ay], [mx, ay], [mx, by], [bx, by], [b.x, b.y]]; }
  }
  // usuń powtórzone punkty
  return pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
};
KL.wireInto = (c, i) => KL.P.wires.find(w => w.to.c === c && w.to.i === i) || null;
/** litery dla nowych wejść i wyjść */
KL.nextLabel = kind => {
  const used = new Set(KL.P.comps.map(c => c.p.label).filter(Boolean)); const pool = kind === 'out' ? 'YZXWVUTS'.split('').concat(['Y1', 'Y2', 'Y3', 'Y4']) : 'ABCDEFGHIJKLMN'.split('');
  return pool.find(x => !used.has(x)) || (kind === 'out' ? 'Y' : 'X') + (used.size + 1);
};
KL.isInput = c => ['switch', 'button', 'clock', 'numin'].includes(c.type);
KL.isOutput = c => ['led', 'seg7', 'hexdisp', 'numout'].includes(c.type);

/* ---------- poprawność pliku ---------- */
const int = (v, def, a, b) => Math.round(num(v, def, a, b)), bit = v => (typeof v === 'boolean' || typeof v === 'number' ? v : v ? 1 : 0);
/** pola elementów (p): co wolno w nich zapisać; inne pola zostają, ale niczego nie rysują */
const PROPS = { n: v => int(v, 2, 1, 64), bits: v => int(v, 4, 1, 30), val: v => int(v, 0, 0, 2 ** 30), div: v => num(v, 1, 1, 1000), size: v => num(v, 14, 4, 200), on: bit, v: bit, color: (v, d) => color(v, d), label: v => text(v).replace(/[\r\n]+/g, ' '), text: v => text(v) };
const cleanP = (type, p) => { const D = KL.C[type].p || {}; p = Object.assign({}, deep(D), isObj(p) ? p : {}); for (const k of Object.keys(PROPS)) if (k in p) p[k] = PROPS[k](p[k], D[k]); return p; };
/** projekt z pliku albo pamięci przeglądarki: sprawdzona kopia (typy, wartości z listy, identyfikatory razem z przewodami) */
KL.normalize = P => {
  if (!P || P.format !== KL.FORMAT || !Array.isArray(P.comps)) throw new Error(t('To nie jest plik CappySimLogic.', 'This is not a CappySimLogic file.'));
  P = Object.assign(KL.newProject(), plain(P)); P.title = text(P.title); P.version = num(P.version, KL.VERSION); P.style = oneOf(P.style, ['ansi', 'iec'], 'ansi'); P.speed = num(P.speed, 2, 0.1, 60);
  P.view = isObj(P.view) ? { x: num(P.view.x, 60), y: num(P.view.y, 40), z: num(P.view.z, 1, 0.05, 20) } : null;
  P.comps = uniqueIds(P.comps.filter(c => isObj(c) && typeof c.type === 'string' && KL.C[c.type] && (c.id = safeId(c.id))).map(c => Object.assign({}, c, { x: num(c.x), y: num(c.y), rot: ((int(c.rot, 0) % 4) + 4) % 4, p: cleanP(c.type, c.p) })));
  const ids = new Set(P.comps.map(c => c.id)); const keep = KL.P; KL.P = P; const used = new Set();
  try {
    P.wires = uniqueIds((Array.isArray(P.wires) ? P.wires : []).filter(w => {
      if (!isObj(w) || !isObj(w.from) || !isObj(w.to) || !ids.has(w.from.c = safeId(w.from.c)) || !ids.has(w.to.c = safeId(w.to.c))) return false; w.from.o = int(w.from.o, -1); w.to.i = int(w.to.i, -1);
      const a = KL.comp(w.from.c), b = KL.comp(w.to.c); const k = w.to.c + ':' + w.to.i; if (used.has(k) || !KL.pins(a).outs[w.from.o] || !KL.pins(b).ins[w.to.i]) return false; used.add(k);
      w.id = safeId(w.id) || uid('w'); for (const m of ['mx', 'my']) if (w[m] != null && (w[m] = num(w[m], null)) === null) delete w[m]; return true; }));
  } finally { KL.P = keep; }
  return P;
};

/* ---------- historia ---------- */
KL.hist = { undo: [], redo: [] };
const snap = () => JSON.stringify(Object.assign({}, KL.P, { view: null }));
KL.pushHist = () => { KL.hist.undo.push(snap()); if (KL.hist.undo.length > 150) KL.hist.undo.shift(); KL.hist.redo = []; };
KL.clearHist = () => { KL.hist.undo = []; KL.hist.redo = []; };
const restore = s => { const v = KL.P.view; KL.P = KL.normalize(JSON.parse(s)); KL.P.view = v; };
KL.undo = () => { if (!KL.hist.undo.length) return false; KL.hist.redo.push(snap()); restore(KL.hist.undo.pop()); return true; };
KL.redo = () => { if (!KL.hist.redo.length) return false; KL.hist.undo.push(snap()); restore(KL.hist.redo.pop()); return true; };
let lastKey = '', lastAt = 0;
/** każda zmiana układu: historia, przebudowa symulacji, rysowanie, autozapis */
KL.change = (fn, o = {}) => { const now = Date.now(); if (!(o.merge && o.merge === lastKey && now - lastAt < 1500)) KL.pushHist(); lastKey = o.merge || ''; lastAt = now; fn(); KL.sim.rebuild(); KL.render(); KL.dirty(); };
KL.dirty = () => { KL.app && KL.app.autosave(); };
})();
