/* CappySimLogic · analiza i synteza: tabela prawdy, wyrażenia (z budowy układu i zminimalizowane metodą Quine'a–McCluskeya),
   mapa Karnaugha, parser wyrażeń, budowa układu z wyrażenia lub tabeli, zamiana na same bramki NAND / NOR. */
'use strict';
(function () {
const { t, esc, F } = KL;
const A = KL.an = {};

/* ======================= tabela prawdy ======================= */
const byPos = (a, b) => (a.p.label || '~').localeCompare(b.p.label || '~', 'pl', { numeric: true }) || a.y - b.y || a.x - b.x;
A.vars = () => {
  const L = []; const ins = KL.P.comps.filter(c => ['switch', 'button', 'numin'].includes(c.type)).sort(byPos); let k = 0; const auto = 'ABCDEFGHIJKLMN';
  for (const c of ins) { const nm = c.p.label || auto[k++] || 'X' + k; if (c.type === 'numin') for (let b = c.p.bits - 1; b >= 0; b--) L.push({ c: c.id, bit: b, name: nm + b }); else L.push({ c: c.id, bit: null, name: nm }); }
  return L;
};
A.outs = () => { const L = []; const outs = KL.P.comps.filter(c => KL.isOutput(c)).sort(byPos); let k = 0; for (const c of outs) L.push({ c: c.id, type: c.type, name: c.p.label || (c.type === 'led' ? 'Y' + (++k) : KL.def(c).name()) }); return L; };
/** czy układ ma pamięć: przerzutniki albo sprzężenie zwrotne */
A.sequential = () => {
  if (KL.P.comps.some(c => KL.def(c).cat === 'mem' || c.type === 'clock')) return true;
  const adj = new Map(KL.P.comps.map(c => [c.id, []])); for (const w of KL.P.wires) adj.get(w.from.c).push(w.to.c);
  const st = new Map(); const dfs = u => { st.set(u, 1); for (const v of adj.get(u) || []) { if (st.get(v) === 1) return true; if (!st.has(v) && dfs(v)) return true; } st.set(u, 2); return false; };
  for (const c of KL.P.comps) if (!st.has(c.id) && dfs(c.id)) return true; return false;
};
A.table = (maxVars = 10) => {
  const V = A.vars(), O = A.outs(); if (V.length > maxVars) return { vars: V, outs: O, rows: [], tooMany: true };
  const rows = []; let osc = false;
  for (let i = 0; i < 1 << V.length; i++) {
    const bits = V.map((v, j) => (i >> (V.length - 1 - j)) & 1); const assign = {};
    V.forEach((v, j) => { if (v.bit == null) assign[v.c] = bits[j]; else assign[v.c] = (assign[v.c] | 0) | (bits[j] << v.bit); });
    const r = KL.sim.evaluate(assign); osc = osc || r.osc;
    const out = O.map(o => { const x = r.ins[o.c] || []; if (o.type === 'led') return x[0] | 0; const n = x.reduce((a, b, k) => a | (b << k), 0); if (o.type === 'hexdisp') return n.toString(16).toUpperCase(); if (o.type === 'seg7') return 'abcdefg'.split('').filter((s, k) => x[k]).join('') || '–'; return n; });
    rows.push({ bits, out });
  }
  return { vars: V, outs: O, rows, osc, seq: A.sequential() };
};

/* ======================= wyrażenia (drzewo) ======================= */
const PREC = { or: 1, nor: 1, xor: 2, xnor: 2, and: 3, nand: 3, not: 4, var: 5, const: 5 };
A.NOTE = () => ({
  alg: { and: '·', or: ' + ', xor: ' ⊕ ', not: x => '¬' + x, nand: (L) => '¬(' + L.join('·') + ')', nor: L => '¬(' + L.join(' + ') + ')', xnor: L => '¬(' + L.join(' ⊕ ') + ')', c: v => String(v) },
  logic: { and: ' ∧ ', or: ' ∨ ', xor: ' ⊕ ', not: x => '¬' + x, nand: L => '¬(' + L.join(' ∧ ') + ')', nor: L => '¬(' + L.join(' ∨ ') + ')', xnor: L => '¬(' + L.join(' ⊕ ') + ')', c: v => String(v) },
  words: { and: ' AND ', or: ' OR ', xor: ' XOR ', not: x => 'NOT ' + x, nand: L => 'NOT (' + L.join(' AND ') + ')', nor: L => 'NOT (' + L.join(' OR ') + ')', xnor: L => 'NOT (' + L.join(' XOR ') + ')', c: v => String(v) },
  code: { and: ' && ', or: ' || ', xor: ' ^ ', not: x => '!' + x, nand: L => '!(' + L.join(' && ') + ')', nor: L => '!(' + L.join(' || ') + ')', xnor: L => '!(' + L.join(' ^ ') + ')', c: v => (v ? 'true' : 'false') },
});
A.fmt = (e, note = 'alg', parent = 0) => {
  const N = A.NOTE()[note]; if (!e) return '?';
  if (e.op === 'var') return e.n; if (e.op === 'const') return N.c(e.v);
  if (e.op === 'not') { const a = e.a; const inner = A.fmt(a, note, 4); return N.not(PREC[a.op] < 4 ? '(' + A.fmt(a, note, 0) + ')' : inner); }
  const L = e.args.map(x => A.fmt(x, note, PREC[e.op])); if (['nand', 'nor', 'xnor'].includes(e.op)) return N[e.op](e.args.map(x => A.fmt(x, note, PREC[e.op === 'nand' ? 'and' : e.op === 'nor' ? 'or' : 'xor']))); const s = L.join(N[e.op]); return PREC[e.op] < parent ? '(' + s + ')' : s;
};
/** wyrażenie z budowy układu, idąc od wyjścia do wejść */
A.exprOf = (cid, pin = 0) => {
  const vars = A.vars(); const nm = new Map(vars.map(v => [v.c + ':' + (v.bit ?? ''), v.name])); const seen = new Set();
  const rec = (src, depth) => {
    if (!src) return { op: 'const', v: 0 }; const c = KL.comp(src.c); if (!c || depth > 60) return { op: 'var', n: '?' };
    if (['switch', 'button'].includes(c.type)) return { op: 'var', n: nm.get(c.id + ':') || c.p.label || '?' };
    if (c.type === 'numin') return { op: 'var', n: nm.get(c.id + ':' + src.o) || (c.p.label || 'N') + src.o };
    if (c.type === 'const') return { op: 'const', v: c.p.v ? 1 : 0 };
    if (c.type === 'clock') return { op: 'var', n: c.p.label || 'CLK' };
    const d = KL.def(c); const key = c.id + ':' + src.o;
    if (d.cat !== 'gate' || seen.has(key)) return { op: 'var', n: (c.p.label || d.title || c.type.toUpperCase()) + (d.cat === 'gate' ? '' : '.' + KL.pins(c).outs[src.o].name) };
    seen.add(key); const args = KL.sim.inSrc[c.id].map(s => rec(s, depth + 1)); seen.delete(key);
    if (c.type === 'not') return { op: 'not', a: args[0] }; if (c.type === 'buf') return args[0];
    return { op: c.type, args };
  };
  return rec(KL.sim.inSrc[cid] && KL.sim.inSrc[cid][pin], 0);
};

/* ======================= minimalizacja: Quine–McCluskey ======================= */
const pop = x => { let n = 0; while (x) { n += x & 1; x >>= 1; } return n; };
/** minterms → lista implikantów {val, mask} (mask: bity „dowolne”) */
A.qm = (n, ones, dc = []) => {
  const all = [...new Set([...ones, ...dc])]; if (!ones.length) return [];
  let cur = all.map(m => ({ val: m, mask: 0, ms: [m] })); const primes = [];
  while (cur.length) {
    const used = new Set(); const next = new Map();
    for (let i = 0; i < cur.length; i++) for (let j = i + 1; j < cur.length; j++) { const a = cur[i], b = cur[j]; if (a.mask !== b.mask) continue; const d = a.val ^ b.val; if (pop(d) !== 1) continue; used.add(i); used.add(j); const v = a.val & ~d, mk = a.mask | d; const k = v + ':' + mk; if (!next.has(k)) next.set(k, { val: v, mask: mk, ms: [...new Set([...a.ms, ...b.ms])] }); }
    cur.forEach((x, i) => { if (!used.has(i) && !primes.some(p => p.val === x.val && p.mask === x.mask)) primes.push(x); }); cur = [...next.values()];
  }
  // pokrycie: najpierw implikanty istotne, potem zachłannie
  const left = new Set(ones); const chosen = [];
  for (const m of ones) { const cov = primes.filter(p => p.ms.includes(m)); if (cov.length === 1 && !chosen.includes(cov[0])) chosen.push(cov[0]); }
  chosen.forEach(p => p.ms.forEach(m => left.delete(m)));
  while (left.size) { let best = null, bs = -1; for (const p of primes) { if (chosen.includes(p)) continue; const s = p.ms.filter(m => left.has(m)).length * 100 + pop(p.mask); if (s > bs) { bs = s; best = p; } } if (!best) break; chosen.push(best); best.ms.forEach(m => left.delete(m)); }
  return chosen;
};
A.implToAst = (n, names, imps) => {
  if (!imps.length) return { op: 'const', v: 0 };
  const terms = imps.map(p => { const lits = []; for (let j = 0; j < n; j++) { const bit = 1 << (n - 1 - j); if (p.mask & bit) continue; lits.push(p.val & bit ? { op: 'var', n: names[j] } : { op: 'not', a: { op: 'var', n: names[j] } }); } return lits.length === 0 ? { op: 'const', v: 1 } : lits.length === 1 ? lits[0] : { op: 'and', args: lits }; });
  if (terms.some(x => x.op === 'const' && x.v)) return { op: 'const', v: 1 };
  terms.sort((a, b) => A.fmt(a).replace(/¬/g, '').localeCompare(A.fmt(b).replace(/¬/g, ''), 'pl') || A.fmt(a).length - A.fmt(b).length);
  return terms.length === 1 ? terms[0] : { op: 'or', args: terms };
};
/** zminimalizowane wyrażenie dla kolumny tabeli */
A.minimize = (tb, oi) => { const n = tb.vars.length; const ones = tb.rows.map((r, i) => (r.out[oi] ? i : -1)).filter(i => i >= 0); const imps = A.qm(n, ones); return { ast: A.implToAst(n, tb.vars.map(v => v.name), imps), imps }; };
A.sop = (tb, oi) => { const n = tb.vars.length; const L = tb.rows.map((r, i) => (r.out[oi] ? i : -1)).filter(i => i >= 0); return A.implToAst(n, tb.vars.map(v => v.name), L.map(m => ({ val: m, mask: 0 }))); };

/* ======================= mapa Karnaugha (2–4 zmienne) ======================= */
const GRAY = { 1: [0, 1], 2: [0, 1, 3, 2] };
A.kmapSVG = (tb, oi, o = {}) => {
  const n = tb.vars.length; if (n < 2 || n > 4) return ''; const rb = n >> 1, cb = n - rb; const R = GRAY[rb], Cc = GRAY[cb]; const names = tb.vars.map(v => v.name);
  const cs = 46, ox = 70, oy = 58; const W = ox + Cc.length * cs + 20, H = oy + R.length * cs + 20; const mono = o.mono;
  const COL = ['#ef4444', '#2563eb', '#16a34a', '#d97706', '#9333ea', '#0891b2', '#db2777', '#65a30d'];
  const bin = (v, b) => v.toString(2).padStart(b, '0');
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${esc(KL.FONT)}"><rect width="${W}" height="${H}" fill="#fff"/>`;
  s += `<text x="${ox - 8}" y="${oy - 30}" font-size="13" font-weight="700" text-anchor="end" fill="#334155">${esc(names.slice(0, rb).join(''))}\\${esc(names.slice(rb).join(''))}</text><line x1="${ox - 40}" y1="${oy - 40}" x2="${ox}" y2="${oy}" stroke="#94a3b8"/>`;
  Cc.forEach((g, j) => { s += `<text x="${ox + j * cs + cs / 2}" y="${oy - 10}" font-size="13" text-anchor="middle" font-family="${esc(KL.MONO)}" fill="#334155">${bin(g, cb)}</text>`; });
  R.forEach((g, i) => { s += `<text x="${ox - 10}" y="${oy + i * cs + cs / 2 + 5}" font-size="13" text-anchor="end" font-family="${esc(KL.MONO)}" fill="#334155">${bin(g, rb)}</text>`; });
  R.forEach((rg, i) => Cc.forEach((cg, j) => { const m = (rg << cb) | cg; const v = tb.rows[m].out[oi]; s += `<rect x="${ox + j * cs}" y="${oy + i * cs}" width="${cs}" height="${cs}" fill="${v && !mono ? '#f0fdf4' : '#fff'}" stroke="#334155"/><text x="${ox + j * cs + cs / 2}" y="${oy + i * cs + cs / 2 + 6}" font-size="17" font-weight="${v ? 800 : 400}" text-anchor="middle" fill="${v ? (mono ? '#000' : '#15803d') : '#94a3b8'}">${v}</text><text x="${ox + j * cs + 4}" y="${oy + i * cs + 11}" font-size="8" fill="#94a3b8">${m}</text>`; }));
  // grupy: każdy implikant to iloczyn zbiorów wierszy i kolumn – rysujemy prostokąty (z zawinięciem brzegów)
  const imps = o.imps || A.minimize(tb, oi).imps;
  const segs = (set, len) => { const idx = [...set].sort((a, b) => a - b); if (idx.length === len) return [[0, len]]; const out = []; let st = idx[0], pv = idx[0]; for (const x of idx.slice(1)) { if (x === pv + 1) { pv = x; continue; } out.push([st, pv - st + 1]); st = pv = x; } out.push([st, pv - st + 1]); if (out.length > 1 && out[0][0] === 0 && out[out.length - 1][0] + out[out.length - 1][1] === len) { /* zawinięcie */ } return out; };
  imps.forEach((p, k) => {
    const rows = new Set(), cols = new Set(); R.forEach((rg, i) => Cc.forEach((cg, j) => { const m = (rg << cb) | cg; if ((m & ~p.mask) === (p.val & ~p.mask)) { rows.add(i); cols.add(j); } }));
    const col = mono ? '#000' : COL[k % COL.length]; const inset = 4 + (k % 4) * 3;
    for (const [r0, rl] of segs(rows, R.length)) for (const [c0, cl] of segs(cols, Cc.length)) s += `<rect x="${ox + c0 * cs + inset}" y="${oy + r0 * cs + inset}" width="${cl * cs - inset * 2}" height="${rl * cs - inset * 2}" rx="12" fill="${col}" fill-opacity="${mono ? 0 : 0.1}" stroke="${col}" stroke-width="2.4"${mono && k % 2 ? ' stroke-dasharray="5 3"' : ''}/>`;
  });
  return s + '</svg>';
};

/* ======================= parser wyrażeń ======================= */
const KW = { AND: 'and', ORAZ: 'and', OR: 'or', LUB: 'or', NOT: 'not', NIE: 'not', XOR: 'xor', ALBO: 'xor', NAND: 'nand', NOR: 'nor', XNOR: 'xnor' };
A.parse = src => {
  const toks = []; const s = String(src || ''); let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż_]/.test(ch)) { let j = i; while (j < s.length && /[A-Za-z0-9ĄĆĘŁŃÓŚŹŻąćęłńóśźż_]/.test(s[j])) j++; const w = s.slice(i, j); i = j; const K = KW[w.toUpperCase()];
      if (K) toks.push({ k: 'op', v: K }); else if (/^[A-Z]+$/.test(w) && w.length > 1 && w.length <= 6 && !/[a-z]/.test(w)) w.split('').forEach(x => toks.push({ k: 'var', v: x })); else toks.push({ k: 'var', v: w.length === 1 ? w.toUpperCase() : w }); continue; }
    if (ch === '0' || ch === '1') { toks.push({ k: 'const', v: +ch }); i++; continue; }
    const map = { '(': 'lp', ')': 'rp', '+': 'or', '|': 'or', '∨': 'or', '*': 'and', '·': 'and', '⋅': 'and', '&': 'and', '∧': 'and', '!': 'not', '~': 'not', '¬': 'not', "'": 'post', '’': 'post', '^': 'xor', '⊕': 'xor' };
    if (ch === '&' && s[i + 1] === '&' || ch === '|' && s[i + 1] === '|') { toks.push({ k: 'op', v: ch === '&' ? 'and' : 'or' }); i += 2; continue; }
    const m = map[ch]; if (!m) throw new Error(t(`Nieznany znak „${ch}”`, `Unknown character “${ch}”`));
    toks.push(m === 'lp' || m === 'rp' || m === 'post' ? { k: m } : { k: 'op', v: m }); i++;
  }
  let p = 0; const peek = () => toks[p]; const isOp = (v) => peek() && peek().k === 'op' && peek().v === v;
  const bin = (sub, ops) => { let L = sub(); while (peek() && peek().k === 'op' && ops.includes(peek().v)) { const op = toks[p++].v; const R = sub(); L = L.op === op && ['and', 'or', 'xor'].includes(op) ? { op, args: [...L.args, R] } : { op, args: [L, R] }; } return L; };
  const expr = () => bin(xorE, ['or', 'nor']);
  const xorE = () => bin(andE, ['xor', 'xnor']);
  const andE = () => { let L = un(); for (;;) { const q = peek(); if (q && q.k === 'op' && (q.v === 'and' || q.v === 'nand')) { const op = toks[p++].v; const R = un(); L = L.op === op && op === 'and' ? { op, args: [...L.args, R] } : { op, args: [L, R] }; } else if (q && (q.k === 'var' || q.k === 'const' || q.k === 'lp' || (q.k === 'op' && q.v === 'not'))) { const R = un(); L = L.op === 'and' ? { op: 'and', args: [...L.args, R] } : { op: 'and', args: [L, R] }; } else return L; } };
  const un = () => { if (isOp('not')) { p++; return { op: 'not', a: un() }; } let e = prim(); while (peek() && peek().k === 'post') { p++; e = { op: 'not', a: e }; } return e; };
  const prim = () => { const q = toks[p++]; if (!q) throw new Error(t('Wyrażenie urywa się.', 'The expression ends too early.')); if (q.k === 'var') return { op: 'var', n: q.v }; if (q.k === 'const') return { op: 'const', v: q.v }; if (q.k === 'lp') { const e = expr(); if (!peek() || peek().k !== 'rp') throw new Error(t('Brakuje nawiasu „)”.', 'Missing “)”.')); p++; return e; } throw new Error(t('Nieoczekiwany symbol.', 'Unexpected symbol.')); };
  const e = expr(); if (p < toks.length) throw new Error(t('Nadmiarowe symbole na końcu.', 'Extra symbols at the end.')); return e;
};
A.varsOf = e => { const S = new Set(); const rec = x => { if (x.op === 'var') S.add(x.n); else if (x.op === 'not') rec(x.a); else if (x.args) x.args.forEach(rec); }; rec(e); return [...S].sort((a, b) => a.localeCompare(b, 'pl', { numeric: true })); };
A.evalAst = (e, env) => { switch (e.op) { case 'var': return env[e.n] | 0; case 'const': return e.v; case 'not': return 1 - A.evalAst(e.a, env); case 'and': return e.args.every(x => A.evalAst(x, env)) ? 1 : 0; case 'or': return e.args.some(x => A.evalAst(x, env)) ? 1 : 0; case 'xor': return e.args.reduce((s, x) => s ^ A.evalAst(x, env), 0); case 'nand': return e.args.every(x => A.evalAst(x, env)) ? 0 : 1; case 'nor': return e.args.some(x => A.evalAst(x, env)) ? 0 : 1; case 'xnor': return 1 - e.args.reduce((s, x) => s ^ A.evalAst(x, env), 0); } return 0; };
/** tabela z wyrażeń (do minimalizacji) */
A.tableOf = (outs) => { const names = [...new Set(outs.flatMap(o => A.varsOf(o.ast)))].sort((a, b) => a.localeCompare(b, 'pl', { numeric: true })); const rows = []; for (let i = 0; i < 1 << names.length; i++) { const env = Object.create(null); names.forEach((n, j) => { env[n] = (i >> (names.length - 1 - j)) & 1; }); rows.push({ bits: names.map(n => env[n]), out: outs.map(o => A.evalAst(o.ast, env)) }); } return { vars: names.map(n => ({ name: n })), outs: outs.map(o => ({ name: o.name, type: 'led' })), rows }; };

/* ======================= tylko NAND / tylko NOR ======================= */
A.universal = (e, kind) => {
  const G = kind; const N = x => ({ op: G, args: [x, x] }); const isN = x => x.op === G && x.args.length === 2 && JSON.stringify(x.args[0]) === JSON.stringify(x.args[1]);
  const not = x => (isN(x) ? x.args[0] : N(x));
  const rec = x => {
    if (x.op === 'var' || x.op === 'const') return x; const a = x.op === 'not' ? [rec(x.a)] : x.args.map(rec);
    if (x.op === 'not') return not(a[0]);
    if (G === 'nand') { if (x.op === 'nand') return { op: 'nand', args: a }; if (x.op === 'and') return not({ op: 'nand', args: a }); if (x.op === 'or') return { op: 'nand', args: a.map(not) }; if (x.op === 'nor') return not({ op: 'nand', args: a.map(not) }); }
    else { if (x.op === 'nor') return { op: 'nor', args: a }; if (x.op === 'or') return not({ op: 'nor', args: a }); if (x.op === 'and') return { op: 'nor', args: a.map(not) }; if (x.op === 'nand') return not({ op: 'nor', args: a.map(not) }); }
    // XOR: a⊕b = (a·¬b) + (¬a·b), potem zamiana
    const fold = (L) => L.reduce((p, q) => rec({ op: 'or', args: [{ op: 'and', args: [p, { op: 'not', a: q }] }, { op: 'and', args: [{ op: 'not', a: p }, q] }] }));
    if (x.op === 'xor') return fold(x.args.map(y => y)); if (x.op === 'xnor') return not(fold(x.args));
    return x;
  };
  return rec(e);
};

/* ======================= budowa układu z wyrażeń ======================= */
/** outs: [{ name, ast }] → nowy projekt z przełącznikami, bramkami i diodami */
A.build = (outs, o = {}) => {
  const P = KL.newProject(); P.title = o.title || t('Układ z wyrażenia', 'Circuit from expression'); P.style = KL.P ? KL.P.style : 'ansi'; const keep = KL.P; KL.P = P;
  const names = [...new Set(outs.flatMap(x => A.varsOf(x.ast)))].sort((a, b) => a.localeCompare(b, 'pl', { numeric: true }));
  const srcOf = new Map(); const nodes = new Map(); const COLX = 150;
  names.forEach((n, i) => { const c = KL.newComp('switch', 20, 40 + i * 70, { label: n }); P.comps.push(c); srcOf.set('v:' + n, { c, o: 0, lvl: 0, y: c.y + 20 }); });
  const consts = {};
  const key = e => JSON.stringify(e);
  const node = (e) => {
    if (e.op === 'var') return srcOf.get('v:' + e.n);
    if (e.op === 'const') { if (!consts[e.v]) { const c = KL.newComp('const', 20, 40 + (names.length + Object.keys(consts).length) * 70, { v: e.v }); P.comps.push(c); consts[e.v] = { c, o: 0, lvl: 0, y: c.y + 20 }; } return consts[e.v]; }
    const k = key(e); if (nodes.has(k)) return nodes.get(k);
    let type, args;
    if (e.op === 'not') { type = 'not'; args = [e.a]; } else { type = e.op; args = e.args.slice(0, 8); if (e.args.length > 8) args = [...e.args.slice(0, 7), { op: e.op === 'nand' ? 'and' : e.op === 'nor' ? 'or' : e.op, args: e.args.slice(7) }]; }
    const ch = args.map(node); const lvl = 1 + Math.max(...ch.map(x => x.lvl)); const y = ch.reduce((a, x) => a + x.y, 0) / ch.length;
    const c = KL.newComp(type, 0, 0, type === 'not' ? {} : { n: Math.max(2, ch.length) }); const n = { c, o: 0, lvl, y, ch }; nodes.set(k, n); P.comps.push(c); return n;
  };
  const roots = outs.map(x => node(x.ast));
  // kolumny: rozmieść bramki według poziomu i zadbaj, by się nie nakładały
  const maxL = Math.max(0, ...[...nodes.values()].map(n => n.lvl));
  for (let l = 1; l <= maxL; l++) {
    const col = [...nodes.values()].filter(n => n.lvl === l); col.forEach(n => { n.y = n.ch.reduce((a, x) => a + x.y, 0) / n.ch.length; }); col.sort((a, b) => a.y - b.y); let minY = 20;
    for (const n of col) { const h = KL.size(n.c).h; let y = Math.round((n.y - h / 2) / 10) * 10; if (y < minY) y = minY; n.c.x = 40 + l * COLX; n.c.y = y; n.y = y + h / 2; minY = y + h + 20; }
  }
  const wire = (src, dst, i) => { const w = { id: KL.uid('w'), from: { c: src.c.id, o: src.o }, to: { c: dst.id, i } }; const n = KL.pins(dst).ins.length; const mx = dst.x - 20 - 10 * (n - 1 - i); if (mx > src.c.x + KL.size(src.c).w + 10) w.mx = mx; P.wires.push(w); };
  for (const n of nodes.values()) n.ch.forEach((s, i) => wire(s, n.c, i));
  const outX = 40 + (maxL + 1) * COLX; let minY = 20;
  outs.forEach((x, i) => { const r = roots[i]; let y = Math.round((r.y - 20) / 10) * 10; if (y < minY) y = minY; const led = KL.newComp('led', outX, y, { label: x.name, color: ['#ef4444', '#22c55e', '#3b82f6', '#f59e0b', '#a855f7'][i % 5] }); P.comps.push(led); wire(r, led, 0); minY = y + 60; });
  KL.P = keep; return P;
};
})();
