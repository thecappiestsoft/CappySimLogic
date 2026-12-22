/* KapiSimLogic · eksporty (obrazy, PDF, Word, PowerPoint, CSV, Excel, Markdown, HTML, Verilog, VHDL), importy i druk */
'use strict';
(function () {
const { t, esc, xesc, F, download, safeName, readFileAs } = KL;
const IO = KL.io = {}; const O = () => KL.office; const A = () => KL.an;

/* ============ tabela prawdy i przebiegi jako SVG ============ */
IO.tableSVG = (tb, o = {}) => {
  const mono = o.mono; const cw = 44, rh = 24, n = tb.vars.length; const cols = [...tb.vars.map(v => ({ n: v.name, w: Math.max(cw, KL.measure(v.name, 13, true) + 16), in: true })), ...tb.outs.map(x => ({ n: x.name, w: Math.max(cw + 6, KL.measure(x.name, 13, true) + 16), in: false }))];
  const W = cols.reduce((a, c) => a + c.w, 0) + 4, H = (tb.rows.length + 1) * rh + 4; let x = 2;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${esc(KL.FONT)}"><rect width="${W}" height="${H}" fill="#fff"/>`;
  cols.forEach((c, i) => { s += `<rect x="${x}" y="2" width="${c.w}" height="${rh}" fill="${mono ? '#fff' : c.in ? '#ede9fe' : '#dcfce7'}" stroke="#334155"/><text x="${x + c.w / 2}" y="${2 + rh / 2 + 5}" font-size="13" font-weight="700" text-anchor="middle" fill="#1e293b">${esc(c.n)}</text>`; c.x = x; x += c.w; });
  tb.rows.forEach((r, ri) => { const y = 2 + (ri + 1) * rh; const vals = [...r.bits, ...r.out]; cols.forEach((c, i) => { const v = vals[i]; const one = v === 1; s += `<rect x="${c.x}" y="${y}" width="${c.w}" height="${rh}" fill="${!mono && !c.in && one ? '#f0fdf4' : ri % 2 && !mono ? '#f8fafc' : '#fff'}" stroke="#cbd5e1"/><text x="${c.x + c.w / 2}" y="${y + rh / 2 + 5}" font-size="13" text-anchor="middle" font-family="${esc(KL.MONO)}" font-weight="${!c.in && one ? 800 : 400}" fill="${mono ? '#000' : !c.in && one ? '#15803d' : '#334155'}">${esc(String(v))}</text>`; }); });
  const sep = cols[n] ? cols[n].x : 0; if (sep) s += `<line x1="${sep}" y1="2" x2="${sep}" y2="${H - 2}" stroke="#1e293b" stroke-width="2.4"/>`;
  return s + '</svg>';
};
IO.timingSVG = (o = {}) => {
  const H = KL.sim.hist; const sig = KL.sim.signals(); const lw = 110, step = o.step || 22, rh = 34; const N = Math.max(H.length, 1); const W = lw + N * step + 20, Ht = sig.length * rh + 30; const mono = o.mono;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Ht}" viewBox="0 0 ${W} ${Ht}" font-family="${esc(KL.FONT)}"><rect width="${W}" height="${Ht}" fill="#fff"/>`;
  for (let i = 0; i <= N; i++) if (i % 2 === 0) s += `<line x1="${lw + i * step}" y1="4" x2="${lw + i * step}" y2="${Ht - 18}" stroke="#e2e8f0"/>`;
  sig.forEach((g, k) => { const y0 = 10 + k * rh, hi = y0 + 4, lo = y0 + rh - 10; const col = mono ? '#000' : g.kind === 'in' ? '#7c3aed' : g.kind === 'mem' ? '#d97706' : '#16a34a';
    s += `<text x="${lw - 10}" y="${(hi + lo) / 2 + 4}" font-size="12" font-weight="700" text-anchor="end" fill="#334155">${esc(g.name)}</text>`;
    if (g.bus) { H.forEach((h, i) => { const v = h.v[g.k]; const x = lw + i * step; const ch = !i || H[i - 1].v[g.k] !== v; s += `<path d="M${x} ${hi}H${x + step}M${x} ${lo}H${x + step}" stroke="${col}" stroke-width="1.6"/>${ch ? `<path d="M${x} ${hi}L${x + 3} ${(hi + lo) / 2}L${x} ${lo}" stroke="${col}" fill="none"/><text x="${x + 5}" y="${(hi + lo) / 2 + 4}" font-size="10.5" font-family="${esc(KL.MONO)}" fill="#1e293b">${v}</text>` : ''}`; }); }
    else { let d = ''; H.forEach((h, i) => { const v = h.v[g.k] ? hi : lo; const x = lw + i * step; d += (i ? `L${x} ${v}` : `M${x} ${v}`) + `H${x + step}`; }); s += `<path d="${d}" stroke="${col}" stroke-width="2" fill="none"/>`; }
  });
  s += `<text x="${lw}" y="${Ht - 4}" font-size="10" fill="#94a3b8">${t('czas → (kroki symulacji)', 'time → (simulation steps)')}</text>`;
  return s + '</svg>';
};

/* ============ CSV, Excel ============ */
const tableRows = tb => [[...tb.vars.map(v => v.name), ...tb.outs.map(o => o.name)], ...tb.rows.map(r => [...r.bits, ...r.out])];
IO.toCSV = () => '\ufeff' + tableRows(A().table()).map(r => r.map(one).join(';')).join('\r\n') + '\r\n';
IO.toXLSX = () => {
  const tb = A().table(); const rows = tableRows(tb); const nIn = tb.vars.length;
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const cell = (v, r, c) => { const ref = col(c) + (r + 1); const st = r === 0 ? (c < nIn ? 1 : 2) : c >= nIn && v === 1 ? 3 : 4; return typeof v === 'number' ? `<c r="${ref}" s="${st}"><v>${v}</v></c>` : `<c r="${ref}" s="${st}" t="inlineStr"><is><t>${xesc(v)}</t></is></c>`; };
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="${rows[0].length}" width="9" customWidth="1"/></cols><sheetData>${rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => cell(v, ri, ci)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDE9FE"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0FDF4"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf fontId="1" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf fontId="1" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf></cellXfs></styleSheet>`;
  const files = [
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xesc(t('Tabela prawdy', 'Truth table'))}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/worksheets/sheet1.xml', data: sheet }, { name: 'xl/styles.xml', data: styles }];
  return KL.makeZip(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
};

const one = s => String(s).replace(/[\r\n]+/g, ' '); // tytuł w komentarzu albo nagłówku: zawsze jeden wiersz
/** tekst w Markdown: bez znaczników HTML i bez rozbijania tabeli */
const md = s => one(s).replace(/&(?=#|\w)/g, '&amp;').replace(/</g, '&lt;').replace(/\]\(/g, ']\\(').replace(/\|/g, '\\|');

/* ============ wyrażenia dla raportów ============ */
IO.exprs = (note = 'alg') => {
  const tb = A().table(8); const out = [];
  tb.outs.forEach((o, i) => { if (o.type !== 'led') return; const e = { name: o.name, struct: A().fmt(A().exprOf(o.c), note) }; if (!tb.tooMany && !tb.seq) { const m = A().minimize(tb, i); e.min = A().fmt(m.ast, note); e.imps = m.imps; e.idx = i; } out.push(e); });
  return { tb, list: out };
};

/* ============ Verilog i VHDL (opis strukturalny z równań) ============ */
IO.netlist = () => {
  const P = KL.P; const used = new Set(); const id = s => { let x = String(s || 'n').replace(/'/g, 'n').replace(/[^A-Za-z0-9_]/g, '_'); if (!/^[A-Za-z]/.test(x)) x = 's_' + x; let y = x, k = 2; while (used.has(y.toLowerCase())) y = x + '_' + k++; used.add(y.toLowerCase()); return y; };
  ['module', 'input', 'output', 'wire', 'reg', 'assign', 'always', 'begin', 'end', 'signal', 'entity', 'architecture', 'is', 'port', 'process', 'in', 'out', 'and', 'or', 'not', 'xor', 'nand', 'nor', 'xnor', 'if', 'then', 'else'].forEach(k => used.add(k));
  const ports = { in: [], out: [] }; const net = {}; const eq = []; const regs = [];
  for (const c of P.comps) if (['switch', 'button', 'clock'].includes(c.type)) { const n = id(c.p.label || c.type); ports.in.push({ n, w: 1 }); net[c.id + ':0'] = { op: 'var', n }; }
  else if (c.type === 'numin') { const n = id(c.p.label || 'N'); ports.in.push({ n, w: c.p.bits }); for (let b = 0; b < c.p.bits; b++) net[c.id + ':' + b] = { op: 'var', n: n + '(' + b + ')', bit: [n, b] }; }
  else if (c.type === 'const') net[c.id + ':0'] = { op: 'const', v: c.p.v ? 1 : 0 };
  let k = 0; for (const c of P.comps) { const d = KL.def(c); if (['gate', 'blk', 'mem'].includes(d.cat)) KL.pins(c).outs.forEach((p, o) => { net[c.id + ':' + o] = { op: 'var', n: id('n' + (++k) + '_' + (p.name || c.type)) }; }); }
  const inp = (c, i) => { const s = KL.sim.inSrc[c.id][i]; return s ? net[s.c + ':' + s.o] || { op: 'const', v: 0 } : { op: 'const', v: 0 }; };
  const V = x => x, NOT = x => ({ op: 'not', a: x }), AND = (...a) => ({ op: 'and', args: a }), OR = (...a) => ({ op: 'or', args: a }), XOR = (...a) => ({ op: 'xor', args: a });
  const set = (c, o, e) => eq.push({ n: net[c.id + ':' + o].n, e });
  for (const c of P.comps) {
    const d = KL.def(c); const I = KL.pins(c).ins.map((_, i) => inp(c, i));
    if (d.cat === 'gate') { set(c, 0, c.type === 'not' ? NOT(I[0]) : c.type === 'buf' ? V(I[0]) : { op: c.type, args: I }); continue; }
    switch (c.type) {
      case 'ha': set(c, 0, XOR(I[0], I[1])); set(c, 1, AND(I[0], I[1])); break;
      case 'fa': set(c, 0, XOR(I[0], I[1], I[2])); set(c, 1, OR(AND(I[0], I[1]), AND(I[2], XOR(I[0], I[1])))); break;
      case 'add4': { let cy = I[8]; for (let b = 0; b < 4; b++) { set(c, b, XOR(I[b], I[4 + b], cy)); const cn = { op: 'var', n: id('c' + (++k)) }; eq.push({ n: cn.n, e: OR(AND(I[b], I[4 + b]), AND(cy, XOR(I[b], I[4 + b]))), internal: true }); cy = cn; } set(c, 4, cy); break; }
      case 'mux2': set(c, 0, OR(AND(I[0], NOT(I[2])), AND(I[1], I[2]))); break;
      case 'mux4': set(c, 0, OR(AND(I[0], NOT(I[4]), NOT(I[5])), AND(I[1], I[4], NOT(I[5])), AND(I[2], NOT(I[4]), I[5]), AND(I[3], I[4], I[5]))); break;
      case 'dec24': [0, 1, 2, 3].forEach(q => set(c, q, AND(q & 1 ? I[0] : NOT(I[0]), q & 2 ? I[1] : NOT(I[1])))); break;
      case 'cmp1': set(c, 0, AND(I[0], NOT(I[1]))); set(c, 1, NOT(XOR(I[0], I[1]))); set(c, 2, AND(NOT(I[0]), I[1])); break;
      case 'bcd7': 'abcdefg'.split('').forEach((sg, q) => { const ones = []; for (let v = 0; v < 16; v++) if (KL.HEXSEG[v].includes(sg)) ones.push(((v & 8) >> 3) | ((v & 4) >> 1) | ((v & 2) << 1) | ((v & 1) << 3)); const imps = A().qm(4, ones); const ast = A().implToAst(4, ['§0', '§1', '§2', '§3'], imps); const sub = x => (x.op === 'var' && x.n.startsWith('§') ? I[+x.n.slice(1)] : x.op === 'not' ? NOT(sub(x.a)) : x.args ? { op: x.op, args: x.args.map(sub) } : x); set(c, q, sub(ast)); }); break;
      default: if (d.cat === 'mem') { const q = id('q' + (++k)); regs.push({ c, q, I, w: c.type === 'cnt4' ? 4 : 1 }); if (c.type === 'cnt4') [0, 1, 2, 3].forEach(b => set(c, b, { op: 'var', n: q + '(' + b + ')', bit: [q, b] })); else { set(c, 0, { op: 'var', n: q }); set(c, 1, NOT({ op: 'var', n: q })); } }
    }
  }
  for (const c of P.comps) { if (c.type === 'led') ports.out.push({ n: id(c.p.label || 'Y'), w: 1, src: [inp(c, 0)] }); else if (['numout', 'hexdisp', 'seg7'].includes(c.type)) { const n = KL.pins(c).ins.length; ports.out.push({ n: id(c.p.label || c.type), w: n, src: KL.pins(c).ins.map((_, i) => inp(c, i)) }); } }
  return { name: id(safeName(KL.P.title).replace(/[^A-Za-z0-9_]/g, '_') || 'uklad'), ports, eq, regs };
};
const pr = (e, L) => { // wyrażenie w składni Verilog ('v') albo VHDL ('h')
  const v = L === 'v'; const nm = x => (x.bit ? (v ? `${x.bit[0]}[${x.bit[1]}]` : `${x.bit[0]}(${x.bit[1]})`) : x.n);
  const R = x => { switch (x.op) { case 'var': return nm(x); case 'const': return v ? `1'b${x.v}` : `'${x.v}'`; case 'not': return v ? `~${P(x.a)}` : `not ${P(x.a)}`; case 'and': case 'or': case 'xor': return x.args.map(P).join(v ? { and: ' & ', or: ' | ', xor: ' ^ ' }[x.op] : ` ${x.op} `); case 'nand': case 'nor': case 'xnor': return v ? `~(${x.args.map(P).join({ nand: ' & ', nor: ' | ', xnor: ' ^ ' }[x.op])})` : `not (${x.args.map(P).join(` ${x.op.slice(1)} `)})`; } return '0'; };
  const P = x => (['var', 'const'].includes(x.op) ? R(x) : '(' + R(x) + ')'); return R(e);
};
IO.toVerilog = () => {
  const N = IO.netlist(); const w = p => (p.w > 1 ? `[${p.w - 1}:0] ` : '');
  let s = `// ${one(KL.P.title)} – KapiSimLogic (© 2026 CappySoft.pl)\nmodule ${N.name} (\n${[...N.ports.in.map(p => `  input  wire ${w(p)}${p.n}`), ...N.ports.out.map(p => `  output wire ${w(p)}${p.n}`)].join(',\n')}\n);\n`;
  const decl = N.eq.map(x => x.n); if (decl.length) s += `  wire ${decl.join(', ')};\n`; N.regs.forEach(r => { s += `  reg ${r.w > 1 ? `[${r.w - 1}:0] ` : ''}${r.q} = 0;\n`; });
  s += '\n' + N.eq.map(x => `  assign ${x.n} = ${pr(x.e, 'v')};`).join('\n') + '\n';
  N.regs.forEach(({ c, q, I }) => { const p = x => pr(x, 'v'); s += '\n';
    if (c.type === 'dff') s += `  always @(posedge ${p(I[1])}) ${q} <= ${p(I[0])};\n`;
    if (c.type === 'tff') s += `  always @(posedge ${p(I[1])}) if (${p(I[0])}) ${q} <= ~${q};\n`;
    if (c.type === 'jk') s += `  always @(posedge ${p(I[1])}) ${q} <= (${p(I[0])} & ~${q}) | (~${p(I[2])} & ${q});\n`;
    if (c.type === 'dlatch') s += `  always @* if (${p(I[1])}) ${q} = ${p(I[0])};\n`;
    if (c.type === 'sr') s += `  always @* if (${p(I[0])} & ~${p(I[1])}) ${q} = 1'b1; else if (${p(I[1])} & ~${p(I[0])}) ${q} = 1'b0;\n`;
    if (c.type === 'cnt4') s += `  always @(posedge ${p(I[0])} or posedge ${p(I[1])}) if (${p(I[1])}) ${q} <= 4'd0; else ${q} <= ${q} + 4'd1;\n`; });
  s += '\n' + N.ports.out.map(o => (o.w > 1 ? `  assign ${o.n} = {${o.src.slice().reverse().map(x => pr(x, 'v')).join(', ')}};` : `  assign ${o.n} = ${pr(o.src[0], 'v')};`)).join('\n') + '\nendmodule\n';
  return s;
};
IO.toVHDL = () => {
  const N = IO.netlist(); const ty = p => (p.w > 1 ? `std_logic_vector(${p.w - 1} downto 0)` : 'std_logic');
  let s = `-- ${one(KL.P.title)} – KapiSimLogic (© 2026 CappySoft.pl)\nlibrary ieee;\nuse ieee.std_logic_1164.all;\nuse ieee.numeric_std.all;\n\nentity ${N.name} is\n  port (\n${[...N.ports.in.map(p => `    ${p.n} : in  ${ty(p)}`), ...N.ports.out.map(p => `    ${p.n} : out ${ty(p)}`)].join(';\n')}\n  );\nend entity;\n\narchitecture rtl of ${N.name} is\n`;
  N.eq.forEach(x => { s += `  signal ${x.n} : std_logic;\n`; }); N.regs.forEach(r => { s += `  signal ${r.q} : ${r.w > 1 ? `unsigned(${r.w - 1} downto 0)` : 'std_logic'} := ${r.w > 1 ? '(others => \'0\')' : "'0'"};\n`; });
  s += 'begin\n' + N.eq.map(x => `  ${x.n} <= ${pr(x.e, 'h')};`).join('\n') + '\n';
  N.regs.forEach(({ c, q, I }) => { const p = x => pr(x, 'h'); const clk = c.type === 'cnt4' ? p(I[0]) : p(I[1]);
    if (['dff', 'tff', 'jk'].includes(c.type)) s += `\n  process (${clk}) begin\n    if rising_edge(${clk}) then\n      ${c.type === 'dff' ? `${q} <= ${p(I[0])};` : c.type === 'tff' ? `if ${p(I[0])} = '1' then ${q} <= not ${q}; end if;` : `${q} <= (${p(I[0])} and not ${q}) or (not ${p(I[2])} and ${q});`}\n    end if;\n  end process;\n`;
    if (c.type === 'dlatch') s += `\n  process (all) begin\n    if ${p(I[1])} = '1' then ${q} <= ${p(I[0])}; end if;\n  end process;\n`;
    if (c.type === 'sr') s += `\n  process (all) begin\n    if (${p(I[0])} and not ${p(I[1])}) = '1' then ${q} <= '1';\n    elsif (${p(I[1])} and not ${p(I[0])}) = '1' then ${q} <= '0'; end if;\n  end process;\n`;
    if (c.type === 'cnt4') s += `\n  process (${clk}, ${p(I[1])}) begin\n    if ${p(I[1])} = '1' then ${q} <= (others => '0');\n    elsif rising_edge(${clk}) then ${q} <= ${q} + 1; end if;\n  end process;\n`; });
  s += '\n' + N.ports.out.map(o => (o.w > 1 ? o.src.map((x, i) => `  ${o.n}(${i}) <= ${pr(x, 'h')};`).join('\n') : `  ${o.n} <= ${pr(o.src[0], 'h')};`)).join('\n') + '\nend architecture;\n';
  return s.replace(/q(\d+)\((\d)\)/g, 'q$1($2)');
};

/* ============ raporty ============ */
IO.toMarkdown = () => {
  const { tb, list } = IO.exprs(); let s = `# ${md(KL.P.title)}\n\n`;
  s += `${t('Elementy', 'Elements')}: ${KL.P.comps.length}, ${t('bramki', 'gates')}: ${KL.P.comps.filter(c => KL.def(c).cat === 'gate').length}, ${t('przewody', 'wires')}: ${KL.P.wires.length}\n\n`;
  if (!tb.tooMany && tb.vars.length) { s += `## ${t('Tabela prawdy', 'Truth table')}\n\n| ${[...tb.vars.map(v => md(v.name)), ...tb.outs.map(o => '**' + md(o.name) + '**')].join(' | ')} |\n|${[...tb.vars, ...tb.outs].map(() => ':-:').join('|')}|\n` + tb.rows.map(r => `| ${[...r.bits, ...r.out].join(' | ')} |`).join('\n') + '\n\n'; }
  if (list.length) { s += `## ${t('Wyrażenia', 'Expressions')}\n\n`; list.forEach(e => { s += `- **${md(e.name)}** = ${md(e.struct)}${e.min && e.min !== e.struct ? `  \n  ${t('po uproszczeniu', 'simplified')}: **${md(e.name)}** = ${md(e.min)}` : ''}\n`; }); }
  if (tb.seq) s += `\n> ${t('Układ ma pamięć (przerzutniki lub sprzężenie zwrotne) – tabela pokazuje stan po włączeniu.', 'The circuit has memory (flip-flops or feedback) – the table shows the power-on state.')}\n`;
  return s + `\n---\nKapiSimLogic · © 2026 CappySoft.pl\n`;
};
IO.toHtml = () => { const { tb, list } = IO.exprs(); return `<!DOCTYPE html><html lang="${esc(KL.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(KL.P.title)}</title><style>body{font-family:"Segoe UI",Arial,sans-serif;max-width:1000px;margin:24px auto;padding:0 16px;color:#1e293b}h1{color:#6d28d9}.fig{overflow:auto;border:1px solid #e2e8f0;border-radius:12px;padding:8px}code{background:#f5f3ff;padding:2px 6px;border-radius:6px}footer{color:#64748b;font-size:13px;margin-top:30px}</style></head><body><h1>${esc(KL.P.title)}</h1><div class="fig">${KL.svg({})}</div>${!tb.tooMany && tb.vars.length ? `<h2>${t('Tabela prawdy', 'Truth table')}</h2><div class="fig">${IO.tableSVG(tb)}</div>` : ''}${list.length ? `<h2>${t('Wyrażenia', 'Expressions')}</h2><ul>${list.map(e => `<li><b>${esc(e.name)}</b> = <code>${esc(e.struct)}</code>${e.min && e.min !== e.struct ? `<br>${t('po uproszczeniu', 'simplified')}: <code>${esc(e.min)}</code>` : ''}</li>`).join('')}</ul>` : ''}<footer>KapiSimLogic · © 2026 CappySoft.pl</footer></body></html>`; };
const png = async (svg, scale = 2) => { const c = await O().svgToCanvas(svg, scale); return { png: await O().pngBytes(c), w: c.width / scale, h: c.height / scale, c }; };
IO.toDocx = async (o = {}) => {
  const { tb, list } = IO.exprs(); const B = [{ k: 'h1', text: KL.P.title }, { k: 'p', text: `KapiSimLogic · ${new Date().toLocaleDateString(KL.lang === 'en' ? 'en-GB' : 'pl-PL')}` }, { k: 'h2', text: t('Schemat układu', 'Circuit diagram') }];
  const im = await png(KL.svg({ mono: o.mono })); B.push({ k: 'img', png: im.png, w: im.w, h: im.h });
  if (!tb.tooMany && tb.vars.length) { B.push({ k: 'h2', text: t('Tabela prawdy', 'Truth table') }); const rows = tableRows(tb).map(r => r.map(String)); B.push({ k: 'table', rows, head: true }); if (tb.seq) B.push({ k: 'note', text: t('Układ ma pamięć – tabela pokazuje stan po włączeniu.', 'The circuit has memory – the table shows the power-on state.') }); }
  if (list.length) { B.push({ k: 'h2', text: t('Wyrażenia logiczne', 'Boolean expressions') }); list.forEach(e => { B.push({ k: 'li', text: `${e.name} = ${e.struct}` }); if (e.min && e.min !== e.struct) B.push({ k: 'li', lvl: 1, text: `${t('po uproszczeniu', 'simplified')}: ${e.name} = ${e.min}` }); }); }
  for (const e of list) { if (e.idx == null || tb.vars.length < 2 || tb.vars.length > 4) continue; B.push({ k: 'h3', text: t('Mapa Karnaugha', 'Karnaugh map') + ' – ' + e.name }); const k = await png(A().kmapSVG(tb, e.idx, { mono: o.mono, imps: e.imps })); B.push({ k: 'img', png: k.png, w: k.w, h: k.h }); }
  return O().docx(KL.P.title, B);
};
IO.toPptx = async (o = {}) => {
  const { tb, list } = IO.exprs(); const S = []; const im = await png(KL.svg({ mono: o.mono }));
  S.push({ title: KL.P.title, color: '#7c3aed', image: { png: im.png, w: im.w, h: im.h } });
  if (!tb.tooMany && tb.vars.length && tb.rows.length <= 32) { const ti = await png(IO.tableSVG(tb, o)); S.push({ title: t('Tabela prawdy', 'Truth table'), color: '#16a34a', image: { png: ti.png, w: ti.w, h: ti.h }, bullets: list.map(e => `${e.name} = ${e.min || e.struct}`) }); }
  else if (list.length) S.push({ title: t('Wyrażenia', 'Expressions'), color: '#16a34a', bullets: list.map(e => `${e.name} = ${e.struct}`) });
  for (const e of list) { if (e.idx == null || tb.vars.length < 2 || tb.vars.length > 4) continue; const k = await png(A().kmapSVG(tb, e.idx, { mono: o.mono, imps: e.imps })); S.push({ title: t('Mapa Karnaugha', 'Karnaugh map') + ' – ' + e.name, color: '#d97706', image: { png: k.png, w: k.w, h: k.h }, bullets: [`${e.name} = ${e.min}`] }); }
  return O().pptx(KL.P.title, S);
};

/* ============ lista formatów ============ */
IO.groups = () => ({ proj: t('Projekt', 'Project'), img: t('Obrazy', 'Images'), doc: t('Dokumenty', 'Documents'), data: t('Tabela prawdy', 'Truth table'), hdl: t('Języki opisu sprzętu', 'Hardware description') });
IO.formats = () => {
  const nm = safeName(KL.P.title); const svgO = o => ({ mono: o.mono, title: o.title ? KL.P.title : '' });
  const img = (ext, type, q) => async o => { const c = await O().svgToCanvas(KL.svg(svgO(o)), o.scale || 2); const blob = type === 'bmp' ? O().bmp(c) : await O().blob(c, type, q ? o.quality : undefined); download(`${nm}.${ext}`, blob); };
  return [
    { id: 'kls', grp: 'proj', icon: '🦫', name: t('Projekt KapiSimLogic', 'KapiSimLogic project'), ext: KL.EXT, run: () => KL.app.save() },
    { id: 'png', grp: 'img', icon: '🖼️', name: 'PNG', ext: '.png', opts: ['scale', 'title', 'mono'], run: img('png', 'image/png') },
    { id: 'jpg', grp: 'img', icon: '📷', name: 'JPG', ext: '.jpg', opts: ['scale', 'title', 'mono', 'quality'], run: img('jpg', 'image/jpeg', true) },
    { id: 'svg', grp: 'img', icon: '✒️', name: t('SVG (wektor)', 'SVG (vector)'), ext: '.svg', opts: ['title', 'mono'], run: o => download(`${nm}.svg`, KL.svg(svgO(o)), 'image/svg+xml') },
    { id: 'timing', grp: 'img', icon: '📈', name: t('Przebiegi czasowe (SVG)', 'Timing diagram (SVG)'), ext: '.svg', opts: ['mono'], run: o => download(`${nm}-${t('przebiegi', 'timing')}.svg`, IO.timingSVG(o), 'image/svg+xml') },
    { id: 'pdf', grp: 'doc', icon: '📕', name: 'PDF', ext: '.pdf', opts: ['title', 'mono'], run: async o => { const cs = [await O().svgToCanvas(KL.svg(svgO(o)), 2)]; const tb = A().table(); if (!tb.tooMany && tb.vars.length) cs.push(await O().svgToCanvas(IO.tableSVG(tb, o), 2)); download(`${nm}.pdf`, await O().pdf(cs, { title: KL.P.title })); } },
    { id: 'docx', grp: 'doc', icon: '📘', name: t('Word – sprawozdanie', 'Word – report'), ext: '.docx', opts: ['mono'], run: async o => download(`${nm}.docx`, await IO.toDocx(o)) },
    { id: 'pptx', grp: 'doc', icon: '📙', name: 'PowerPoint', ext: '.pptx', opts: ['mono'], run: async o => download(`${nm}.pptx`, await IO.toPptx(o)) },
    { id: 'html', grp: 'doc', icon: '🌍', name: t('Strona HTML', 'HTML page'), ext: '.html', run: () => download(`${nm}.html`, IO.toHtml(), 'text/html') },
    { id: 'md', grp: 'doc', icon: '📝', name: 'Markdown', ext: '.md', text: IO.toMarkdown, run: () => download(`${nm}.md`, IO.toMarkdown(), 'text/markdown') },
    { id: 'csv', grp: 'data', icon: '🧾', name: 'CSV', ext: '.csv', text: IO.toCSV, run: () => download(`${nm}.csv`, IO.toCSV(), 'text/csv') },
    { id: 'xlsx', grp: 'data', icon: '📗', name: 'Excel', ext: '.xlsx', run: () => download(`${nm}.xlsx`, IO.toXLSX()) },
    { id: 'v', grp: 'hdl', icon: '🔧', name: 'Verilog', ext: '.v', text: IO.toVerilog, run: () => download(`${nm}.v`, IO.toVerilog(), 'text/plain') },
    { id: 'vhd', grp: 'hdl', icon: '⚙️', name: 'VHDL', ext: '.vhd', text: IO.toVHDL, run: () => download(`${nm}.vhd`, IO.toVHDL(), 'text/plain') },
  ];
};

/* ============ otwieranie i import ============ */
IO.accept = [KL.EXT, '.kapisimlogic', '.json', '.csv', '.txt'].join(',');
IO.fromCSV = txt => {
  const L = txt.replace(/^\ufeff/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean); if (L.length < 2) throw new Error(t('Za mało wierszy.', 'Not enough rows.'));
  const sep = L[0].includes(';') ? ';' : L[0].includes('\t') ? '\t' : ','; const head = L[0].split(sep).map(s => s.trim()); const data = L.slice(1).map(l => l.split(sep).map(s => s.trim()));
  // wejścia: kolumny, w których występują wszystkie kombinacje; ostatnie kolumny to wyjścia (domyślnie: ile wierszy = 2^n)
  const n = Math.round(Math.log2(data.length)); if (2 ** n !== data.length || n < 1 || n >= head.length) throw new Error(t('Tabela powinna mieć 2ⁿ wierszy i co najmniej jedno wyjście.', 'The table needs 2ⁿ rows and at least one output.'));
  const names = head.slice(0, n); const outs = head.slice(n);
  const tb = { vars: names.map(x => ({ name: x })), outs: outs.map(x => ({ name: x, type: 'led' })), rows: Array.from({ length: 2 ** n }, () => ({ bits: [], out: outs.map(() => 0) })) };
  for (const r of data) { let i = 0; for (let j = 0; j < n; j++) i = i * 2 + (+r[j] ? 1 : 0); tb.rows[i].out = outs.map((_, k) => (+r[n + k] ? 1 : 0)); }
  return A().build(outs.map((o, k) => ({ name: o, ast: A().minimize(tb, k).ast })), { title: t('Układ z tabeli prawdy', 'Circuit from truth table') });
};
IO.openFile = async file => {
  const n = (file.name || '').toLowerCase();
  try {
    const txt = await readFileAs(file, 'text');
    if (/\.csv$/.test(n)) { KL.app.loadProject(IO.fromCSV(txt)); KL.ui.toast('📥 ' + t('Zbudowano układ z tabeli prawdy', 'Circuit built from the truth table')); return; }
    if (/\.txt$/.test(n)) { KL.ui.exprDlg(txt); return; }
    const J = JSON.parse(txt); KL.app.loadProject(J, file.name);
  } catch (e) { console.error(e); KL.ui.toast('⛔ ' + (e.message || e), 'err'); }
};

/* ============ druk ============ */
IO.print = (o = {}) => {
  const svgs = [KL.svg({ mono: o.mono })]; const titles = [KL.P.title];
  const tb = A().table(8);
  if (o.table && !tb.tooMany && tb.vars.length) { svgs.push(IO.tableSVG(tb, o)); titles.push(t('Tabela prawdy', 'Truth table')); }
  if (o.kmap && !tb.tooMany && !tb.seq && tb.vars.length >= 2 && tb.vars.length <= 4) tb.outs.forEach((x, i) => { if (x.type === 'led') { svgs.push(A().kmapSVG(tb, i, { mono: o.mono })); titles.push(t('Mapa Karnaugha', 'Karnaugh map') + ' – ' + x.name); } });
  if (o.timing && KL.sim.hist.length > 1) { svgs.push(IO.timingSVG(o)); titles.push(t('Przebiegi czasowe', 'Timing diagram')); }
  O().print(KL.P.title, svgs, { paper: o.paper, orient: o.orient, title: o.title, titles });
};
})();
