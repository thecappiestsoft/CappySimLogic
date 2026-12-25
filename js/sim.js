/* CappySimLogic · symulacja zdarzeniowa.
   Zmiany rozchodzą się „falami” (jak w prawdziwym układzie: wszystkie elementy liczą równocześnie, potem zmieniają wyjścia),
   dzięki czemu przerzutniki taktowane wspólnym zegarem działają poprawnie. Gdy układ nie uspokaja się (wyścig, np. zatrzask
   z dwóch bramek NOR), wynik rozstrzyga ocena po kolei; jeśli i to nie pomaga – układ oscyluje i jest to zgłaszane. */
'use strict';
(function () {
const S = KL.sim = { out: {}, mem: {}, inSrc: {}, fan: {}, osc: false, race: false, hist: [], running: false, t: 0 };
const MAXW = 300, MAXE = 20000;

S.rebuild = () => {
  const P = KL.P; const ids = new Set(P.comps.map(c => c.id));
  for (const k of Object.keys(S.out)) if (!ids.has(k)) { delete S.out[k]; delete S.mem[k]; }
  S.inSrc = {}; S.fan = {};
  for (const c of P.comps) { const pins = KL.pins(c); S.inSrc[c.id] = pins.ins.map(() => null); S.fan[c.id] = new Set(); if (!S.out[c.id] || S.out[c.id].length !== pins.outs.length) S.out[c.id] = pins.outs.map(() => 0); if (!S.mem[c.id]) S.mem[c.id] = {}; }
  for (const w of P.wires) { if (!S.inSrc[w.to.c] || !S.fan[w.from.c]) continue; S.inSrc[w.to.c][w.to.i] = { c: w.from.c, o: w.from.o }; S.fan[w.from.c].add(w.to.c); }
  // po zmianie układu (i przy włączeniu) zbocza nie przełączają przerzutników – jak po włączeniu zasilania
  S.quiet = true; try { S.settle(P.comps.map(c => c.id)); } finally { S.quiet = false; }
};
S.ins = id => (S.inSrc[id] || []).map(k => (k ? (S.out[k.c] || [])[k.o] | 0 : 0));
S.wireVal = w => (S.out[w.from.c] || [])[w.from.o] | 0;
const evalC = id => { const c = KL.comp(id); if (!c) return []; try { return KL.def(c).eval(c, S.ins(id), S.mem[id]).map(v => (v ? 1 : 0)); } catch (e) { console.error(e); return S.out[id]; } };

/** rozprowadź zmiany od podanych elementów */
S.settle = (start) => {
  let Q = new Set(start); let waves = 0; S.osc = false; S.race = false;
  while (Q.size && waves++ < MAXW) {
    const changes = [];
    for (const id of Q) { const nv = evalC(id); const ov = S.out[id] || []; if (nv.length !== ov.length || nv.some((v, i) => v !== ov[i])) changes.push([id, nv]); }
    const next = new Set();
    for (const [id, nv] of changes) { S.out[id] = nv; for (const f of S.fan[id] || []) next.add(f); }
    Q = next;
  }
  if (Q.size) {
    // wyścig: rozstrzygnij, licząc elementy po kolei
    S.race = true; const L = [...Q]; let n = 0;
    while (L.length && n++ < MAXE) { const id = L.shift(); const nv = evalC(id); const ov = S.out[id] || []; if (nv.some((v, i) => v !== ov[i])) { S.out[id] = nv; for (const f of S.fan[id] || []) if (!L.includes(f)) L.push(f); } }
    if (L.length) { S.osc = true; S.oscComps = new Set(L); } else S.oscComps = null;
  } else S.oscComps = null;
};

/* ---------- działania użytkownika i zegar ---------- */
S.toggle = id => { const c = KL.comp(id); if (!c) return; c.p.on = c.p.on ? 0 : 1; S.settle([id]); S.record(); KL.render(); KL.dirty(); };
S.press = (id, down) => { const m = S.mem[id]; if (!m) return; m.down = down ? 1 : 0; S.settle([id]); S.record(); KL.render(); };
S.setNum = (id, v) => { const c = KL.comp(id); if (!c) return; const max = (1 << c.p.bits) - 1; c.p.val = ((v % (max + 1)) + max + 1) % (max + 1); S.settle([id]); S.record(); KL.render(); KL.dirty(); };
S.tick = () => {
  const ch = []; for (const c of KL.P.comps) if (c.type === 'clock') { const m = S.mem[c.id]; m.n = (m.n | 0) + 1; if (m.n >= (c.p.div || 1)) { m.n = 0; m.v = m.v ? 0 : 1; ch.push(c.id); } }
  S.t++; if (ch.length) S.settle(ch); S.record(); KL.render();
};
S.hasClock = () => KL.P.comps.some(c => c.type === 'clock');
S.start = () => { S.stop(); S.running = true; const hz = KL.P.speed || 2; S.timer = setInterval(S.tick, 1000 / (2 * hz)); KL.ui && KL.ui.simBar(); };
S.stop = () => { clearInterval(S.timer); S.running = false; KL.ui && KL.ui.simBar(); };
/** stan początkowy: wyzerowane przerzutniki i zegary */
S.reset = () => { for (const k of Object.keys(S.mem)) S.mem[k] = {}; for (const k of Object.keys(S.out)) S.out[k] = S.out[k].map(() => 0); S.hist = []; S.t = 0; S.rebuild(); S.record(); KL.render(); };

/* ---------- przebiegi czasowe ---------- */
S.signals = () => {
  const L = []; const name = c => c.p.label || KL.def(c).name();
  for (const c of KL.P.comps) {
    if (['switch', 'button', 'clock'].includes(c.type)) L.push({ k: c.id, name: name(c), kind: 'in', bus: false });
    else if (c.type === 'numin') L.push({ k: c.id, name: name(c), kind: 'in', bus: true });
  }
  for (const c of KL.P.comps) if (['sr', 'dlatch', 'dff', 'jk', 'tff', 'cnt4'].includes(c.type)) L.push({ k: c.id, name: c.p.label || KL.def(c).title + ' ' + (KL.P.comps.filter(x => x.type === c.type).indexOf(c) + 1), kind: 'mem', bus: c.type === 'cnt4' });
  for (const c of KL.P.comps) { if (c.type === 'led') L.push({ k: c.id, name: name(c), kind: 'out', bus: false }); else if (['numout', 'hexdisp'].includes(c.type)) L.push({ k: c.id, name: name(c), kind: 'out', bus: true }); }
  return L;
};
S.valueOf = (sig) => {
  const c = KL.comp(sig.k); if (!c) return 0;
  if (c.type === 'numin') return c.p.val | 0;
  if (sig.kind === 'out') { const v = S.ins(c.id); return sig.bus ? v.reduce((a, x, i) => a | (x << i), 0) : v[0] | 0; }
  if (c.type === 'cnt4') return S.out[c.id].reduce((a, x, i) => a | (x << i), 0);
  return (S.out[c.id] || [0])[0] | 0;
};
S.record = () => { const sig = S.signals(); const v = {}; for (const s of sig) v[s.k] = S.valueOf(s); const last = S.hist[S.hist.length - 1]; if (last && !S.running && JSON.stringify(last.v) === JSON.stringify(v)) return; S.hist.push({ t: S.t, v }); if (S.hist.length > 160) S.hist.shift(); };

/* ---------- obliczenia „na sucho” (tabela prawdy): kopia stanu, wejścia ustawione, wynik ---------- */
S.evaluate = (assign) => {
  const keep = { out: S.out, mem: S.mem, osc: S.osc, race: S.race, oc: S.oscComps }; const P = KL.P; const saved = P.comps.map(c => [c, c.p.on, c.p.val]);
  S.out = {}; S.mem = {}; for (const c of P.comps) { S.out[c.id] = KL.pins(c).outs.map(() => 0); S.mem[c.id] = {}; }
  for (const c of P.comps) if (c.id in assign) { if (c.type === 'numin') c.p.val = assign[c.id]; else if (c.type === 'button') S.mem[c.id].down = assign[c.id]; else if (c.type === 'clock') S.mem[c.id].v = assign[c.id]; else c.p.on = assign[c.id]; }
  S.quiet = true; try { S.settle(P.comps.map(c => c.id)); } finally { S.quiet = false; } const res = { out: S.out, osc: S.osc, race: S.race };
  const outs = {}; for (const c of P.comps) outs[c.id] = S.ins(c.id); res.ins = outs;
  saved.forEach(([c, on, val]) => { c.p.on = on; c.p.val = val; }); S.out = keep.out; S.mem = keep.mem; S.osc = keep.osc; S.race = keep.race; S.oscComps = keep.oc; return res;
};
})();
