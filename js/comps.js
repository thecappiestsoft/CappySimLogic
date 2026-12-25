/* CappySimLogic · elementy: bramki (symbole ANSI i IEC), wejścia, wyjścia, przerzutniki, bloki.
   Każdy element: cat, name(), size(c), pins(c) (lokalnie, przed obrotem), eval(c, ins, mem) → wyjścia, draw(c, S, V) → SVG. */
'use strict';
(function () {
const { t, esc, F, color } = KL;
const C = KL.C = Object.create(null); // bez pól wbudowanych: typ „constructor” z pliku nie jest elementem
const FONT = KL.FONT;
const txt = (x, y, s, o = {}) => `<text x="${F(x)}" y="${F(y)}" font-size="${+o.size || 12}" font-weight="${o.bold ? 700 : 500}" text-anchor="${o.anchor || 'middle'}" fill="${o.fill || 'currentColor'}"${o.italic ? ' font-style="italic"' : ''} font-family="${esc(o.mono ? KL.MONO : FONT)}">${esc(s)}</text>`;
const stub = (x1, y1, x2, y2, S, v) => `<line x1="${F(x1)}" y1="${F(y1)}" x2="${F(x2)}" y2="${F(y2)}" stroke="${S.wire(v)}" stroke-width="${S.mono ? 1.6 : 2.2}" stroke-linecap="round"/>`;
const bubble = (x, y, S) => `<circle cx="${F(x)}" cy="${F(y)}" r="4" fill="${S.fill}" stroke="${S.ink}" stroke-width="1.8"/>`;
const B = (v, n = 1) => (v ? 1 : 0);

/* ======================= BRAMKI ======================= */
const gH = c => Math.max(40, (+c.p.n || 2) * 20);
const gate = (key, nameFn, fn, neg, o = {}) => {
  C[key] = {
    cat: 'gate', name: nameFn, p: { n: o.one ? 1 : 2 }, one: !!o.one, props: o.one ? [] : ['n'],
    size: c => ({ w: o.one ? 60 : 70, h: o.one ? 40 : gH(c) }),
    pins: c => { const n = o.one ? 1 : c.p.n || 2; const h = o.one ? 40 : gH(c); const ins = []; for (let i = 0; i < n; i++) ins.push([0, n === 1 ? 20 : h / 2 + (i - (n - 1) / 2) * 20]); return { ins, outs: [[o.one ? 60 : 70, h / 2]] }; },
    eval: (c, ins) => [B(fn(ins) ^ (neg ? 1 : 0))],
    draw: (c, S, V) => drawGate(key, c, S, V, neg, o),
    sym: o.sym,
  };
};
gate('and', () => t('AND (i)', 'AND'), a => a.every(Boolean), false, { kind: 'and', sym: '&' });
gate('or', () => t('OR (lub)', 'OR'), a => a.some(Boolean), false, { kind: 'or', sym: '≥1' });
gate('not', () => t('NOT (nie)', 'NOT'), a => !!a[0], true, { kind: 'buf', one: true, sym: '1' });
gate('nand', () => 'NAND', a => a.every(Boolean), true, { kind: 'and', sym: '&' });
gate('nor', () => 'NOR', a => a.some(Boolean), true, { kind: 'or', sym: '≥1' });
gate('xor', () => t('XOR (albo)', 'XOR'), a => a.reduce((s, x) => s ^ (x ? 1 : 0), 0), false, { kind: 'xor', sym: '=1' });
gate('xnor', () => 'XNOR', a => a.reduce((s, x) => s ^ (x ? 1 : 0), 0), true, { kind: 'xor', sym: '=1' });
gate('buf', () => t('Bufor', 'Buffer'), a => !!a[0], false, { kind: 'buf', one: true, sym: '1' });

function drawGate(key, c, S, V, neg, o) {
  const one = o.one; const w = one ? 60 : 70, h = one ? 40 : gH(c); const P = C[key].pins(c); let s = '';
  const bodyEnd = one ? 50 : 60; const outX = neg ? bodyEnd + 8 : bodyEnd;
  const iec = S.style === 'iec';
  // przewody wejściowe
  P.ins.forEach(([x, y], i) => { let end = 10; if (!iec && (o.kind === 'or' || o.kind === 'xor')) { const tt = y / h; end = (o.kind === 'xor' ? 8 : 10) + 24 * tt * (1 - tt) + (o.kind === 'xor' ? 7 : 0); } s += stub(0, y, end, y, S, V.ins[i]); });
  s += stub(outX, h / 2, w, h / 2, S, V.outs[0]);
  const st = `fill="${S.fill}" stroke="${S.ink}" stroke-width="2" stroke-linejoin="round"`;
  if (iec) { s += `<rect x="10" y="0" width="${bodyEnd - 10}" height="${h}" rx="2" ${st}/>` + txt((bodyEnd + 10) / 2, 17, o.sym, { size: 14, bold: true, fill: S.ink }); }
  else if (o.kind === 'and') s += `<path d="M10 0H35A25 ${h / 2} 0 0 1 35 ${h}H10Z" ${st}/>`;
  else if (o.kind === 'or') s += `<path d="M10 0Q40 0 60 ${h / 2}Q40 ${h} 10 ${h}Q22 ${h / 2} 10 0Z" ${st}/>`;
  else if (o.kind === 'xor') s += `<path d="M17 0Q44 0 60 ${h / 2}Q44 ${h} 17 ${h}Q29 ${h / 2} 17 0Z" ${st}/><path d="M9 0Q21 ${h / 2} 9 ${h}" fill="none" stroke="${S.ink}" stroke-width="2"/>`;
  else s += `<path d="M10 2L${bodyEnd} ${h / 2}L10 ${h - 2}Z" ${st}/>`;
  if (neg) s += bubble(bodyEnd + 4, h / 2, S);
  return s;
}

/* ======================= WEJŚCIA ======================= */
const label = (c, S, x, y, anchor) => (c.p.label ? txt(x, y, c.p.label, { size: 13, bold: true, anchor: anchor || 'middle', fill: S.ink }) : '');
C.switch = {
  cat: 'in', name: () => t('Przełącznik', 'Switch'), p: { on: 0, label: '' }, props: ['label'], act: 'toggle',
  size: () => ({ w: 60, h: 40 }), pins: () => ({ ins: [], outs: [[60, 20]] }),
  eval: c => [c.p.on ? 1 : 0],
  draw: (c, S, V) => { const on = !!c.p.on; return stub(48, 20, 60, 20, S, on) + `<rect x="4" y="8" width="44" height="24" rx="12" fill="${S.mono ? '#fff' : on ? S.on : '#cbd5e1'}" stroke="${S.ink}" stroke-width="${S.mono ? 1.6 : 1.2}"/><circle cx="${on ? 36 : 16}" cy="20" r="9" fill="#fff" stroke="${S.ink}" stroke-width="1.2"/>` + txt(on ? 16 : 36, 24.5, on ? '1' : '0', { size: 11, bold: true, fill: S.mono ? S.ink : on ? '#fff' : '#475569' }) + label(c, S, 26, 0); },
};
C.button = {
  cat: 'in', name: () => t('Przycisk', 'Push button'), p: { label: '' }, props: ['label'], act: 'press',
  size: () => ({ w: 60, h: 40 }), pins: () => ({ ins: [], outs: [[60, 20]] }),
  eval: (c, ins, m) => [m.down ? 1 : 0],
  draw: (c, S, V) => { const on = !!V.outs[0]; return stub(46, 20, 60, 20, S, on) + `<rect x="6" y="4" width="40" height="32" rx="7" fill="${S.mono ? '#fff' : '#e2e8f0'}" stroke="${S.ink}" stroke-width="1.4"/><circle cx="26" cy="20" r="${on ? 10 : 11}" fill="${S.mono ? '#fff' : on ? S.on : '#ef4444'}" stroke="${S.ink}" stroke-width="1.4"/>` + label(c, S, 26, -4); },
};
C.clock = {
  cat: 'in', name: () => t('Zegar', 'Clock'), p: { div: 1, label: 'CLK' }, props: ['label', 'div'],
  size: () => ({ w: 60, h: 40 }), pins: () => ({ ins: [], outs: [[60, 20]] }),
  eval: (c, ins, m) => [m.v ? 1 : 0],
  draw: (c, S, V) => { const on = !!V.outs[0]; return stub(48, 20, 60, 20, S, on) + `<rect x="4" y="4" width="44" height="32" rx="5" fill="${S.mono ? '#fff' : on ? '#dcfce7' : '#f1f5f9'}" stroke="${S.ink}" stroke-width="1.4"/><path d="M10 27H17V13H26V27H35V13H42" fill="none" stroke="${S.mono ? S.ink : on ? S.on : '#475569'}" stroke-width="2"/>` + label(c, S, 26, -4); },
};
C.const = {
  cat: 'in', name: () => t('Stała 0/1', 'Constant 0/1'), p: { v: 1 }, props: ['v'],
  size: () => ({ w: 40, h: 40 }), pins: () => ({ ins: [], outs: [[40, 20]] }),
  eval: c => [c.p.v ? 1 : 0],
  draw: (c, S) => stub(28, 20, 40, 20, S, c.p.v) + `<rect x="2" y="8" width="26" height="24" rx="4" fill="${S.fill}" stroke="${S.ink}" stroke-width="1.4"/>` + txt(15, 25, c.p.v ? '1' : '0', { size: 14, bold: true, fill: S.mono ? S.ink : c.p.v ? S.on : '#475569', mono: true }),
};
const nH = n => Math.max(60, n * 20 + 20) || 60;
C.numin = {
  cat: 'in', name: () => t('Liczba (wejście)', 'Number input'), p: { bits: 4, val: 0, label: '' }, props: ['label', 'bits'], act: 'number',
  size: c => ({ w: 80, h: nH(c.p.bits) }), pins: c => ({ ins: [], outs: Array.from({ length: c.p.bits }, (_, i) => [80, 20 + i * 20, String(2 ** i)]) }),
  eval: c => Array.from({ length: c.p.bits }, (_, i) => (c.p.val >> i) & 1),
  draw: (c, S, V) => { const h = nH(c.p.bits); let s = `<rect x="4" y="4" width="62" height="${h - 8}" rx="7" fill="${S.fill}" stroke="${S.ink}" stroke-width="1.6"/>`; for (let i = 0; i < c.p.bits; i++) s += stub(66, 20 + i * 20, 80, 20 + i * 20, S, V.outs[i]) + txt(62, 24 + i * 20, String(2 ** i), { size: 9, anchor: 'end', fill: S.mono ? '#000' : '#64748b' }); const cy = h / 2; s += txt(28, cy + 7, String(c.p.val), { size: 20, bold: true, fill: S.ink, mono: true }) + `<g class="num-up"><path d="M20 ${cy - 22}l8 -8l8 8z" fill="${S.mono ? '#fff' : '#94a3b8'}" stroke="${S.ink}" stroke-width="1"/></g><g class="num-dn"><path d="M20 ${cy + 16}l8 8l8 -8z" fill="${S.mono ? '#fff' : '#94a3b8'}" stroke="${S.ink}" stroke-width="1"/></g>` + label(c, S, 34, -4); return s; },
};

/* ======================= WYJŚCIA ======================= */
C.led = {
  cat: 'out', name: () => t('Dioda LED', 'LED'), p: { color: '#ef4444', label: '' }, props: ['label', 'color'],
  size: () => ({ w: 50, h: 40 }), pins: () => ({ ins: [[0, 20]], outs: [] }),
  eval: () => [],
  draw: (c, S, V) => { const on = !!V.ins[0]; const col = color(c.p.color, '#ef4444'); return stub(0, 20, 16, 20, S, on) + (on && !S.mono ? `<circle cx="32" cy="20" r="17" fill="${col}" opacity="0.25"/>` : '') + `<circle cx="32" cy="20" r="13" fill="${S.mono ? (on ? '#000' : '#fff') : on ? col : KL.mix(col, '#ffffff', 0.75)}" stroke="${S.mono ? S.ink : KL.mix(col, '#000000', 0.35)}" stroke-width="2"/>` + (on && !S.mono ? `<circle cx="27" cy="15" r="3.5" fill="#fff" opacity="0.7"/>` : '') + label(c, S, 32, -2); },
};
const SEG = { a: 'M14 6H46', b: 'M48 8V40', c: 'M48 46V78', d: 'M14 80H46', e: 'M12 46V78', f: 'M12 8V40', g: 'M14 43H46' };
const segDraw = (x, y, on, S, col) => Object.entries(SEG).map(([k, d]) => `<path d="${d}" transform="translate(${x},${y})" stroke="${on[k] ? (S.mono ? '#000' : col) : S.mono ? '#e5e7eb' : '#3f1d1d'}" stroke-width="7" stroke-linecap="round"/>`).join('');
C.seg7 = {
  cat: 'out', name: () => t('Wyświetlacz 7-segm.', '7-segment display'), p: { color: '#ef4444', label: '' }, props: ['label', 'color'],
  size: () => ({ w: 110, h: 180 }), pins: () => ({ ins: 'abcdefg'.split('').map((k, i) => [0, 20 + i * 20, k]).concat([[0, 160, 'dp']]), outs: [] }),
  eval: () => [],
  draw: (c, S, V) => { let s = ''; const on = {}; 'abcdefg'.split('').forEach((k, i) => { on[k] = !!V.ins[i]; s += stub(0, 20 + i * 20, 20, 20 + i * 20, S, V.ins[i]) + txt(26, 24 + i * 20, k, { size: 10, fill: S.mono ? '#000' : '#64748b', anchor: 'start' }); }); s += stub(0, 160, 20, 160, S, V.ins[7]) + txt(26, 164, 'dp', { size: 9, fill: S.mono ? '#000' : '#64748b', anchor: 'start' });
    return s + `<rect x="38" y="12" width="68" height="156" rx="8" fill="${S.mono ? '#fff' : '#1c1917'}" stroke="${S.ink}" stroke-width="1.6"/>` + segDraw(42, 40, on, S, color(c.p.color, '#ef4444')) + `<circle cx="98" cy="123" r="4" fill="${V.ins[7] ? (S.mono ? '#000' : color(c.p.color, '#ef4444')) : S.mono ? '#e5e7eb' : '#3f1d1d'}"/>` + label(c, S, 72, -4); },
};
const HEXSEG = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg', 'abcefg', 'cdefg', 'adef', 'bcdeg', 'adefg', 'aefg'];
KL.HEXSEG = HEXSEG;
C.hexdisp = {
  cat: 'out', name: () => t('Wyświetlacz HEX', 'Hex display'), p: { color: '#22c55e', label: '' }, props: ['label', 'color'],
  size: () => ({ w: 100, h: 110 }), pins: () => ({ ins: [0, 1, 2, 3].map(i => [0, 20 + i * 20, String(2 ** i)]), outs: [] }),
  eval: () => [],
  draw: (c, S, V) => { let s = ''; let v = 0; V.ins.forEach((x, i) => { if (x) v |= 1 << i; s += stub(0, 20 + i * 20, 16, 20 + i * 20, S, x) + txt(20, 24 + i * 20, String(2 ** i), { size: 9, fill: S.mono ? '#000' : '#64748b', anchor: 'start' }); });
    const on = {}; for (const k of HEXSEG[v]) on[k] = true; return s + `<rect x="34" y="6" width="62" height="98" rx="8" fill="${S.mono ? '#fff' : '#052e16'}" stroke="${S.ink}" stroke-width="1.6"/>` + `<g transform="translate(36 10) scale(0.95)">${segDraw(0, 0, on, S, color(c.p.color, '#22c55e'))}</g>` + label(c, S, 65, -4); },
};
C.numout = {
  cat: 'out', name: () => t('Liczba (wyjście)', 'Number display'), p: { bits: 4, label: '' }, props: ['label', 'bits'],
  size: c => ({ w: 90, h: nH(c.p.bits) }), pins: c => ({ ins: Array.from({ length: c.p.bits }, (_, i) => [0, 20 + i * 20, String(2 ** i)]), outs: [] }),
  eval: () => [],
  draw: (c, S, V) => { const h = nH(c.p.bits); let v = 0; let s = `<rect x="14" y="4" width="72" height="${h - 8}" rx="7" fill="${S.mono ? '#fff' : '#0f172a'}" stroke="${S.ink}" stroke-width="1.6"/>`; V.ins.forEach((x, i) => { if (x) v |= 1 << i; s += stub(0, 20 + i * 20, 14, 20 + i * 20, S, x) + txt(18, 24 + i * 20, String(2 ** i), { size: 9, anchor: 'start', fill: S.mono ? '#000' : '#94a3b8' }); }); return s + txt(56, h / 2 + 9, String(v), { size: 24, bold: true, fill: S.mono ? '#000' : '#fbbf24', mono: true }) + label(c, S, 50, -4); },
};

/* ======================= BLOKI (przerzutniki, sumatory, multipleksery) ======================= */
const blkH = (ni, no) => Math.max(ni, no) * 20 + 20;
const block = (key, cat, nameFn, title, ins, outs, ev, o = {}) => {
  const h = o.h || blkH(ins.length, outs.length);
  C[key] = {
    cat, name: nameFn, p: o.p || {}, props: o.props || ['label'], title,
    size: () => ({ w: 100, h }),
    pins: () => ({ ins: ins.map((n, i) => [0, 20 + i * 20, n.replace('>', ''), n.startsWith('>')]), outs: outs.map((n, i) => [100, 20 + i * 20, n]) }),
    eval: ev,
    draw: (c, S, V) => { let s = `<rect x="14" y="2" width="72" height="${h - 4}" rx="5" fill="${S.fill}" stroke="${S.ink}" stroke-width="2"/>` + txt(50, h / 2 + 5, typeof title === 'function' ? title(c) : title, { size: 13, bold: true, fill: S.mono ? S.ink : S.acc });
      ins.forEach((n, i) => { const y = 20 + i * 20; const clk = n.startsWith('>'); s += stub(0, y, 14, y, S, V.ins[i]); if (clk) s += `<path d="M14 ${y - 6}L22 ${y}L14 ${y + 6}" fill="none" stroke="${S.ink}" stroke-width="1.6"/>`; else s += txt(18, y + 4, n, { size: 10.5, anchor: 'start', fill: S.ink }); });
      outs.forEach((n, i) => { const y = 20 + i * 20; const ng = n.endsWith("'"); s += stub(ng ? 90 : 86, y, 100, y, S, V.outs[i]) + (ng ? bubble(90, y, S) : '') + txt(82, y + 4, ng ? n.slice(0, -1) : n, { size: 10.5, anchor: 'end', fill: S.ink }) + (ng ? `<line x1="${F(82 - 6.5 * (n.length - 1))}" y1="${y - 7}" x2="82" y2="${y - 7}" stroke="${S.ink}" stroke-width="1"/>` : ''); });
      return s + (c.p.label ? txt(50, -4, c.p.label, { size: 12, bold: true, fill: S.ink }) : ''); },
  };
};
const edge = (m, k, v) => { if (m[k] === undefined || KL.sim.quiet) { m[k] = v; return false; } const r = !m[k] && v; m[k] = v; return r; };
block('sr', 'mem', () => t('Przerzutnik SR', 'SR latch'), 'SR', ['S', 'R'], ['Q', "Q'"], (c, [S, R], m) => { if (S && !R) m.q = 1; if (R && !S) m.q = 0; return S && R ? [0, 0] : [m.q | 0, m.q ? 0 : 1]; });
block('dlatch', 'mem', () => t('Zatrzask D', 'D latch'), 'D', ['D', 'E'], ['Q', "Q'"], (c, [D, E], m) => { if (E) m.q = D ? 1 : 0; return [m.q | 0, m.q ? 0 : 1]; });
block('dff', 'mem', () => t('Przerzutnik D', 'D flip-flop'), 'D', ['D', '>C'], ['Q', "Q'"], (c, [D, Ck], m) => { if (edge(m, 'ck', Ck)) m.q = D ? 1 : 0; return [m.q | 0, m.q ? 0 : 1]; });
block('jk', 'mem', () => t('Przerzutnik JK', 'JK flip-flop'), 'JK', ['J', '>C', 'K'], ['Q', "Q'"], (c, [J, Ck, K], m) => { if (edge(m, 'ck', Ck)) { if (J && K) m.q = m.q ? 0 : 1; else if (J) m.q = 1; else if (K) m.q = 0; } return [m.q | 0, m.q ? 0 : 1]; });
block('tff', 'mem', () => t('Przerzutnik T', 'T flip-flop'), 'T', ['T', '>C'], ['Q', "Q'"], (c, [T, Ck], m) => { if (edge(m, 'ck', Ck) && T) m.q = m.q ? 0 : 1; return [m.q | 0, m.q ? 0 : 1]; });
block('cnt4', 'mem', () => t('Licznik 4-bit', '4-bit counter'), 'CTR', ['>C', 'R'], ['Q0', 'Q1', 'Q2', 'Q3'], (c, [Ck, R], m) => { if (edge(m, 'ck', Ck)) m.n = ((m.n | 0) + 1) & 15; if (R) m.n = 0; return [0, 1, 2, 3].map(i => ((m.n | 0) >> i) & 1); });
block('ha', 'blk', () => t('Półsumator', 'Half adder'), 'HA', ['A', 'B'], ['S', 'C'], (c, [a, b]) => [a ^ b, a & b]);
block('fa', 'blk', () => t('Sumator pełny', 'Full adder'), 'FA', ['A', 'B', 'Ci'], ['S', 'Co'], (c, [a, b, ci]) => [a ^ b ^ ci, (a & b) | (ci & (a ^ b))]);
block('add4', 'blk', () => t('Sumator 4-bit', '4-bit adder'), 'Σ', ['A0', 'A1', 'A2', 'A3', 'B0', 'B1', 'B2', 'B3', 'Ci'], ['S0', 'S1', 'S2', 'S3', 'Co'], (c, x) => { const a = x[0] | x[1] << 1 | x[2] << 2 | x[3] << 3, b = x[4] | x[5] << 1 | x[6] << 2 | x[7] << 3; const s = a + b + x[8]; return [0, 1, 2, 3, 4].map(i => (s >> i) & 1); });
block('mux2', 'blk', () => t('Multiplekser 2:1', '2:1 multiplexer'), 'MUX', ['D0', 'D1', 'S'], ['Y'], (c, [d0, d1, s]) => [s ? d1 : d0]);
block('mux4', 'blk', () => t('Multiplekser 4:1', '4:1 multiplexer'), 'MUX', ['D0', 'D1', 'D2', 'D3', 'S0', 'S1'], ['Y'], (c, x) => [x[(x[4] | x[5] << 1)]]);
block('dec24', 'blk', () => t('Dekoder 2→4', '2→4 decoder'), 'DEC', ['A0', 'A1'], ['Y0', 'Y1', 'Y2', 'Y3'], (c, [a, b]) => { const k = a | b << 1; return [0, 1, 2, 3].map(i => (i === k ? 1 : 0)); });
block('bcd7', 'blk', () => t('Dekoder → 7 segm.', '→ 7-segment decoder'), 'HEX→7', ['1', '2', '4', '8'], ['a', 'b', 'c', 'd', 'e', 'f', 'g'], (c, x) => { const v = x[0] | x[1] << 1 | x[2] << 2 | x[3] << 3; return 'abcdefg'.split('').map(k => (HEXSEG[v].includes(k) ? 1 : 0)); });
block('cmp1', 'blk', () => t('Komparator', 'Comparator'), '=?', ['A', 'B'], ['A>B', 'A=B', 'A<B'], (c, [a, b]) => [a & !b ? 1 : 0, a === b ? 1 : 0, !a & b ? 1 : 0]);

/* ======================= INNE ======================= */
C.label = {
  cat: 'other', name: () => t('Napis', 'Text'), p: { text: t('Opis', 'Note'), size: 14 }, props: ['text', 'size'],
  size: c => { const L = String(c.p.text || ' ').split('\n'); return { w: Math.max(40, Math.ceil((Math.max(...L.map(l => KL.measure(l, c.p.size || 14, false))) + 12) / 10) * 10), h: Math.max(20, Math.ceil(L.length * (c.p.size || 14) * 1.35 / 10) * 10) }; },
  pins: () => ({ ins: [], outs: [] }), eval: () => [],
  draw: (c, S) => String(c.p.text || '').split('\n').map((l, i) => txt(6, (i + 1) * (c.p.size || 14) * 1.3 - 2, l, { size: c.p.size || 14, anchor: 'start', fill: S.mono ? '#000' : S.note })).join(''),
};
C.note = {
  cat: 'other', name: () => t('Karteczka', 'Sticky note'), p: { text: t('Pamiętaj…', 'Remember…') }, props: ['text'],
  size: c => ({ w: 160, h: Math.max(60, Math.ceil((String(c.p.text || '').split('\n').length * 18 + 22) / 10) * 10) }), pins: () => ({ ins: [], outs: [] }), eval: () => [],
  draw: (c, S) => { const h = C.note.size(c).h; return `<rect x="0" y="0" width="160" height="${h}" rx="4" fill="${S.mono ? '#fff' : '#fef08a'}" stroke="${S.mono ? '#000' : '#eab308'}"/>` + String(c.p.text || '').split('\n').map((l, i) => txt(10, 22 + i * 18, l, { size: 13, anchor: 'start', fill: S.mono ? '#000' : '#422006' })).join(''); },
};

KL.CATS = () => [['in', t('Wejścia', 'Inputs'), '🎚'], ['gate', t('Bramki', 'Gates'), '🔣'], ['out', t('Wyjścia', 'Outputs'), '💡'], ['mem', t('Pamięć (przerzutniki)', 'Memory (flip-flops)'), '🧠'], ['blk', t('Bloki', 'Blocks'), '🧩'], ['other', t('Inne', 'Other'), '📝']];
KL.mix = (hex, w, k) => { const p = h => parseInt(String(h).replace('#', '').padEnd(6, '0').slice(0, 6), 16); const a = p(hex), b = p(w); const c = s => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1); };
})();
