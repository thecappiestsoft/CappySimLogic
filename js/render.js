/* CappySimLogic · rysowanie układu: elementy, przewody ze stanem 0/1, kropki rozgałęzień; SVG do eksportu */
'use strict';
(function () {
const { esc, F } = KL;
KL.styleOf = (o = {}) => {
  const mono = !!o.mono; const dark = !mono && !o.export && document.body.classList.contains('dark');
  return { style: KL.P.style || 'ansi', mono, ink: mono ? '#000000' : dark ? '#e2e8f0' : '#1e293b', fill: mono ? '#ffffff' : dark ? '#1e293b' : '#ffffff', on: '#16a34a', acc: '#7c3aed', note: dark ? '#cbd5e1' : '#334155',
    wire: v => (mono ? '#000000' : v ? '#16a34a' : dark ? '#64748b' : '#475569') };
};
/** jeden element (współrzędne na płótnie) */
KL.drawComp = (c, S, o = {}) => {
  const d = KL.def(c); const sz = d.size(c); const V = { ins: KL.sim.ins(c.id), outs: KL.sim.out[c.id] || [] };
  const r = c.rot || 0; const tr = r === 1 ? `translate(${F(c.x + sz.h)},${F(c.y)}) rotate(90)` : r === 2 ? `translate(${F(c.x + sz.w)},${F(c.y + sz.h)}) rotate(180)` : r === 3 ? `translate(${F(c.x)},${F(c.y + sz.w)}) rotate(270)` : `translate(${F(c.x)},${F(c.y)})`;
  let inner = ''; try { inner = d.draw(c, S, V); } catch (e) { console.error(e); }
  const osc = KL.sim.oscComps && KL.sim.oscComps.has(c.id) && !S.mono;
  return `<g class="kl-c${o.sel && o.sel.has(c.id) ? ' sel' : ''}${osc ? ' osc' : ''}" data-id="${esc(c.id)}" color="${S.ink}"><g transform="${tr}">${o.ed ? `<rect class="kl-hit" width="${F(sz.w)}" height="${F(sz.h)}" fill="transparent"/>` : ''}${inner}</g></g>`;
};
KL.drawWire = (w, S, o = {}) => {
  const pts = KL.route(w); if (!pts) return ''; const v = KL.sim.wireVal(w); const d = 'M' + pts.map(p => F(p[0]) + ' ' + F(p[1])).join('L');
  const sel = o.selW && o.selW.has(w.id);
  return `<g class="kl-w${sel ? ' sel' : ''}" data-w="${esc(w.id)}">${o.ed ? `<path d="${d}" stroke="transparent" stroke-width="12" fill="none"/>` : ''}${sel ? `<path d="${d}" stroke="#f59e0b" stroke-width="7" fill="none" stroke-linejoin="round" opacity="0.55"/>` : ''}<path d="${d}" stroke="${S.wire(v)}" stroke-width="${S.mono ? (v ? 2.2 : 1.6) : v ? 2.8 : 2.2}" fill="none" stroke-linejoin="round" stroke-linecap="round"/></g>`;
};
/** kropki w miejscach rozgałęzień (kilka przewodów z jednego wyjścia) */
KL.drawDots = (S) => {
  const by = new Map(); for (const w of KL.P.wires) { const k = w.from.c + ':' + w.from.o; if (!by.has(k)) by.set(k, []); by.get(k).push(w); }
  let s = '';
  for (const L of by.values()) { if (L.length < 2) continue; const routes = L.map(KL.route).filter(Boolean); const seen = new Map();
    for (const R of routes) for (let i = 1; i < R.length - 1; i++) { const k = R[i][0] + ',' + R[i][1]; seen.set(k, (seen.get(k) || 0) + 1); }
    // punkt, w którym trasy się rozchodzą: pierwszy wspólny narożnik, przez który nie przechodzą wszystkie dalej tak samo
    const v = KL.sim.wireVal(L[0]); const done = new Set();
    for (const R of routes) { const k = R[1][0] + ',' + R[1][1]; if (!done.has(k)) { done.add(k); s += `<circle cx="${F(R[1][0])}" cy="${F(R[1][1])}" r="4" fill="${S.wire(v)}"/>`; } }
  }
  return s;
};
/** cały układ jako SVG (eksport, druk, miniatury) */
KL.bounds = (P = KL.P) => {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity; const keep = KL.P; KL.P = P;
  for (const c of P.comps) { const b = KL.box(c); x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y - (c.p.label ? 18 : 0)); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); }
  for (const w of P.wires) { const R = KL.route(w); if (R) for (const [x, y] of R) { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); } }
  KL.P = keep; if (!isFinite(x1)) return { x: 0, y: 0, w: 200, h: 120 }; return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
};
KL.svg = (o = {}) => {
  const S = KL.styleOf({ mono: o.mono, export: true }); const b = KL.bounds(); const pad = o.pad ?? 24; const th = o.title ? 34 : 0;
  const W = Math.ceil(b.w + pad * 2), H = Math.ceil(b.h + pad * 2 + th);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${esc(KL.FONT)}">${o.bg === false ? '' : `<rect width="${W}" height="${H}" fill="#ffffff"/>`}${o.title ? `<text x="${pad}" y="${pad + 4}" font-size="18" font-weight="700" fill="${S.mono ? '#000' : '#1e293b'}">${esc(o.title)}</text>` : ''}<g transform="translate(${F(pad - b.x)},${F(pad - b.y + th)})">${KL.P.wires.map(w => KL.drawWire(w, S)).join('')}${KL.drawDots(S)}${KL.P.comps.map(c => KL.drawComp(c, S)).join('')}</g></svg>`;
};
})();
