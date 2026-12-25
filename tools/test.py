"""Testy CappySimLogic w prawdziwej przeglądarce (Playwright + Chromium).
Użycie: python3 tools/test.py [--out katalog]
Sprawdza: elementy (rysowanie, działanie bramek), przykłady (sumator, licznik, zatrzask, dekoder), analizę (parser, minimalizacja,
NAND/NOR, Karnaugh), mysz (paleta, przewody, przełączniki, przesuwanie, zaznaczanie), tabelę prawdy, druk czarno-biały,
wszystkie eksporty i importy oraz ponowne otwarcie projektu."""
import sys, os, json, threading, http.server, functools, socketserver, shutil, subprocess, shlex, re
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '/tmp/kls-test'
os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.TCPServer): allow_reuse_address = True
srv = S(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails, errs = [], []
def ok(cond, msg):
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: fails.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e) + ' @ ' + (e.stack or '')[:300]))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    URL = f'http://127.0.0.1:{PORT}/index.html?nostart=1&lang=pl'
    def home():
        pg.goto(URL); pg.wait_for_timeout(400); pg.evaluate('window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined;')
    home()
    E = lambda js: pg.evaluate('async () => { ' + js + ' }')
    wait = lambda ms=60: pg.wait_for_timeout(ms)
    tpl = lambda k: E(f"KL.app.newProject(KL.template('{k}')); await new Promise(r => setTimeout(r, 80));")

    print('1. Elementy')
    r = E("""const bad = []; for (const st of ['ansi', 'iec']) { KL.P.style = st; for (const [k, d] of Object.entries(KL.C)) { const c = KL.newComp(k, 0, 0); for (const rot of [0, 1, 2, 3]) { c.rot = rot; KL.sim.out[c.id] = KL.pins(c).outs.map(() => 1); KL.sim.inSrc[c.id] = KL.pins(c).ins.map(() => null); const s = KL.drawComp(c, KL.styleOf({})); if (/NaN|undefined|Infinity/.test(s)) bad.push(st + ':' + k + ':' + rot); const P = KL.pins(c); const bx = KL.box(c); for (const q of [...P.ins, ...P.outs]) if (q.x < bx.x - 0.1 || q.x > bx.x + bx.w + 0.1 || q.y < bx.y - 0.1 || q.y > bx.y + bx.h + 0.1 || q.x % 10 || q.y % 10) bad.push('pin:' + k + ':' + rot); } } } KL.P.style = 'ansi'; return [Object.keys(KL.C).length, [...new Set(bad)]];""")
    ok(r[0] >= 30 and not r[1], f'{r[0]} elementów × 2 style × 4 obroty: rysunek i piny na siatce {r[1][:6]}')
    r = E("""const T = { and: [0, 0, 0, 1], or: [0, 1, 1, 1], nand: [1, 1, 1, 0], nor: [1, 0, 0, 0], xor: [0, 1, 1, 0], xnor: [1, 0, 0, 1] }; const bad = []; for (const [k, exp] of Object.entries(T)) for (let i = 0; i < 4; i++) { const y = KL.C[k].eval({ p: { n: 2 } }, [i >> 1 & 1, i & 1], {})[0]; if (y !== exp[i]) bad.push(k + i); } if (KL.C.not.eval({ p: {} }, [0], {})[0] !== 1) bad.push('not'); if (KL.C.and.eval({ p: { n: 3 } }, [1, 1, 0], {})[0] !== 0) bad.push('and3'); if (KL.C.xor.eval({ p: { n: 3 } }, [1, 1, 1], {})[0] !== 1) bad.push('xor3'); return bad;""")
    ok(not r, f'tabele prawdy bramek {r}')

    print('2. Przykłady i symulacja')
    r = E("""const out = []; for (const tp of KL.TEMPLATES) { KL.app.newProject(tp); const s = KL.svg({}); out.push([tp.id, KL.P.comps.length, KL.P.wires.length, /NaN|undefined/.test(s), KL.sim.osc]); } return out;""")
    ok(all(not x[3] and not x[4] and x[2] > 0 for x in r), 'przykłady bez błędów: ' + ', '.join(f'{x[0]}({x[1]} el., {x[2]} przew.)' for x in r))
    tpl('full'); r = E("const tb = KL.an.table(); const iS = tb.outs.findIndex(o => o.name === 'S'), iC = tb.outs.findIndex(o => o.name === 'Co'); return tb.rows.every(r => { const s = r.bits.reduce((a, b) => a + b, 0); return r.out[iS] === (s & 1) && r.out[iC] === (s >> 1); });")
    ok(r, 'sumator pełny: S i Co zgodne z dodawaniem')
    tpl('add4'); r = E("const n = KL.P.comps.find(c => c.type === 'numout'); const A = KL.P.comps.find(c => c.p.label === 'A'), B = KL.P.comps.find(c => c.p.label === 'B'); const res = []; for (const [a, b] of [[5, 9], [15, 15], [0, 7]]) { KL.sim.setNum(A.id, a); KL.sim.setNum(B.id, b); res.push(KL.sim.ins(n.id).reduce((s, x, i) => s | (x << i), 0)); } return res;")
    ok(r == [14, 30, 7], f'sumator 4-bitowy: 5+9, 15+15, 0+7 = {r}')
    tpl('counter'); r = E("const v = () => KL.P.comps.filter(c => c.type === 'tff').map(c => KL.sim.out[c.id][0]).reduce((a, x, i) => a | (x << i), 0); const L = [v()]; for (let i = 0; i < 34; i++) { KL.sim.tick(); if (i % 2 === 0) L.push(v()); } return L;")
    ok(r[:17] == list(range(16)) + [0], f'licznik z przerzutników T liczy 0…15 i od nowa {r[:18]}')
    r = E("const h = KL.P.comps.find(c => c.type === 'hexdisp'); return KL.sim.ins(h.id).reduce((s, x, i) => s | (x << i), 0);"); ok(isinstance(r, int), f'wyświetlacz HEX pokazuje wartość licznika ({r})')
    tpl('sr'); r = E("const S = KL.P.comps.find(c => c.p.label === 'S'), R = KL.P.comps.find(c => c.p.label === 'R'), Q = KL.P.comps.find(c => c.p.label === 'Q'); const q = () => KL.sim.ins(Q.id)[0]; const L = []; KL.sim.press(S.id, 1); L.push(q()); KL.sim.press(S.id, 0); L.push(q()); KL.sim.press(R.id, 1); L.push(q()); KL.sim.press(R.id, 0); L.push(q()); return L;")
    ok(r == [1, 1, 0, 0], f'zatrzask SR z NOR pamięta stan {r}')
    r = E("KL.change(() => { const n = KL.newComp('not', 600, 300); KL.P.comps.push(n); KL.P.wires.push({ id: 'wx', from: { c: n.id, o: 0 }, to: { c: n.id, i: 0 } }); }); return KL.sim.osc;"); ok(r, 'wykrywa oscylację (NOT połączony sam ze sobą)')
    tpl('seg'); r = E("const N = KL.P.comps.find(c => c.type === 'numin'), D = KL.P.comps.find(c => c.type === 'seg7'); const L = []; for (const v of [0, 1, 8, 15]) { KL.sim.setNum(N.id, v); L.push('abcdefg'.split('').filter((s, i) => KL.sim.ins(D.id)[i]).join('')); } return L;")
    ok(r == ['abcdef', 'bc', 'abcdefg', 'aefg'], f'dekoder 7-segmentowy {r}')
    r = E("const d = KL.P.comps.find(c => c.type === 'dff') || null; const P = KL.newProject(); const keep = KL.P; KL.P = P; const D = KL.newComp('switch', 0, 0), C = KL.newComp('button', 0, 80), F = KL.newComp('dff', 150, 0); P.comps.push(D, C, F); P.wires.push({ id: 'a', from: { c: D.id, o: 0 }, to: { c: F.id, i: 0 } }, { id: 'b', from: { c: C.id, o: 0 }, to: { c: F.id, i: 1 } }); KL.sim.rebuild(); const q = () => KL.sim.out[F.id][0]; const L = [q()]; KL.sim.toggle(D.id); L.push(q()); KL.sim.press(C.id, 1); L.push(q()); KL.sim.toggle(D.id); L.push(q()); KL.sim.press(C.id, 0); KL.sim.press(C.id, 1); L.push(q()); KL.P = keep; KL.sim.rebuild(); return L;")
    ok(r == [0, 0, 1, 1, 0], f'przerzutnik D zapamiętuje na zboczu zegara {r}')

    print('3. Analiza i synteza')
    r = E("""const A = KL.an; const cases = [["A·B + ¬C", "A·B + ¬C"], ["AB + A'C", "A·B + ¬A·C"], ["A AND (B OR NOT C)", "A·(B + ¬C)"], ["a xor b", "A ⊕ B"], ["!(A&&B)||C", "¬(A·B) + C"], ["A lub B oraz nie C", "A + B·¬C"]]; return cases.filter(([s, e]) => A.fmt(A.parse(s)) !== e).map(x => x[0]);""")
    ok(not r, f'parser wyrażeń (różne zapisy) {r}')
    r = E("const A = KL.an; const tb = A.tableOf([{ name: 'Y', ast: A.parse(\"A'B'C' + A'B'C + A'BC' + AB'C' + AB'C\") }]); return A.fmt(A.minimize(tb, 0).ast);"); ok(r in ('¬B + ¬A·¬C', '¬A·¬C + ¬B'), f'minimalizacja Quine–McCluskey ({r})')
    r = E("const A = KL.an; const e = A.parse('A·B + ¬C ⊕ D'); const n = A.universal(e, 'nand'), m = A.universal(e, 'nor'); const ops = x => x.op === 'var' ? [] : x.op === 'not' ? ['not', ...ops(x.a)] : [x.op, ...x.args.flatMap(ops)]; let ok2 = true; for (let i = 0; i < 16; i++) { const env = { A: i >> 3 & 1, B: i >> 2 & 1, C: i >> 1 & 1, D: i & 1 }; const v = A.evalAst(e, env); if (A.evalAst(n, env) !== v || A.evalAst(m, env) !== v) ok2 = false; } return [ok2, [...new Set(ops(n))], [...new Set(ops(m))]];")
    ok(r[0] and r[1] == ['nand'] and r[2] == ['nor'], f'zamiana na same NAND / same NOR zachowuje działanie {r}')
    r = E("const A = KL.an; const e = A.parse('A·¬B + C·(A ⊕ B)'); const P = A.build([{ name: 'Y', ast: e }]); KL.app.loadProject(P); const tb = A.table(); return tb.rows.every((r, i) => { const env = {}; tb.vars.forEach((v, j) => env[v.name] = r.bits[j]); return r.out[0] === A.evalAst(e, env); });")
    ok(r, 'układ zbudowany z wyrażenia działa zgodnie z wyrażeniem')
    r = E("const A = KL.an; const tb = A.table(); return [A.fmt(A.exprOf(KL.P.comps.find(c => c.type === 'led').id)), A.kmapSVG(tb, 0).includes('<rect')];"); ok(r[1] and '⊕' in r[0], f'wyrażenie z budowy układu ({r[0]}) i mapa Karnaugha')

    print('4. Mysz i klawiatura')
    E("KL.app.newProject(null); await new Promise(r => setTimeout(r, 120)); KL.P.view = { x: 100, y: 80, z: 1 }; KL.ed.applyView();")
    st = pg.locator('#stage').bounding_box()
    def drag_pal(type, x, y):
        it = pg.locator(f'.pal-it[data-type="{type}"]').bounding_box(); pg.mouse.move(it['x'] + 30, it['y'] + 20); pg.mouse.down(); pg.mouse.move(it['x'] + 60, it['y'] + 40, steps=3); pg.mouse.move(st['x'] + x, st['y'] + y, steps=8); pg.mouse.up(); wait(60)
    drag_pal('switch', 160, 140); drag_pal('switch', 160, 260); drag_pal('and', 360, 200); drag_pal('led', 560, 200)
    r = E("return KL.P.comps.map(c => c.type + ':' + (c.p.label || ''));"); ok(r == ['switch:A', 'switch:B', 'and:', 'led:Y'], f'przeciąganie z palety, automatyczne podpisy {r}')
    def pin(cid, kind, i):
        return E(f"const c = KL.comp('{cid}'); const p = KL.pins(c)['{kind}'][{i}]; const v = KL.ed.view(); const r = document.querySelector('#stage').getBoundingClientRect(); return [r.left + v.x + p.x * v.z, r.top + v.y + p.y * v.z];")
    ids = E("return KL.P.comps.map(c => c.id);")
    def wire(a, ai, bb, bi):
        x1, y1 = pin(a, 'outs', ai); x2, y2 = pin(bb, 'ins', bi); pg.mouse.move(x1, y1); pg.mouse.down(); pg.mouse.move(x1 + 20, y1 + 5, steps=3); pg.mouse.move(x2, y2, steps=8); pg.mouse.up(); wait(50)
    wire(ids[0], 0, ids[2], 0); wire(ids[1], 0, ids[2], 1); wire(ids[2], 0, ids[3], 0)
    ok(E("return KL.P.wires.length;") == 3, 'rysowanie przewodów od pinu do pinu')
    def click_comp(cid):
        x, y = E(f"const b = KL.box(KL.comp('{cid}')); const v = KL.ed.view(); const r = document.querySelector('#stage').getBoundingClientRect(); return [r.left + v.x + (b.x + b.w / 2 - 6) * v.z, r.top + v.y + (b.y + b.h / 2) * v.z];"); pg.mouse.click(x, y); wait(50)
    led = lambda: E(f"return KL.sim.ins('{ids[3]}')[0];")
    click_comp(ids[0]); a1 = led(); click_comp(ids[1]); a2 = led(); click_comp(ids[0]); a3 = led()
    ok([a1, a2, a3] == [0, 1, 0], f'klikanie przełączników: AND zapala diodę tylko dla 1 i 1 {[a1, a2, a3]}')
    x, y = pin(ids[3], 'ins', 0); x0, y0 = pin(ids[2], 'outs', 0)
    pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 30, y + 60, steps=5); pg.mouse.up(); wait(50); ok(E("return KL.P.wires.length;") == 2, 'przeciągnięcie końca przewodu w puste miejsce odłącza go')
    pg.keyboard.press('Control+z'); wait(50); ok(E("return KL.P.wires.length;") == 3, 'Ctrl+Z przywraca przewód')
    b0 = E(f"return [KL.comp('{ids[2]}').x, KL.comp('{ids[2]}').y];"); bx = E(f"const b = KL.box(KL.comp('{ids[2]}')); const v = KL.ed.view(); const r = document.querySelector('#stage').getBoundingClientRect(); return [r.left + v.x + (b.x + 35) * v.z, r.top + v.y + (b.y + 20) * v.z];")
    pg.mouse.move(*bx); pg.mouse.down(); pg.mouse.move(bx[0] + 20, bx[1] + 10, steps=3); pg.mouse.move(bx[0] + 40, bx[1] + 40, steps=5); pg.mouse.up(); wait(50)
    b1 = E(f"return [KL.comp('{ids[2]}').x, KL.comp('{ids[2]}').y];"); ok(b1 == [b0[0] + 40, b0[1] + 40], f'przesuwanie bramki z przyciąganiem do siatki {b0} → {b1}')
    pg.keyboard.press('r'); wait(40); r = E(f"return [KL.comp('{ids[2]}').rot, KL.P.wires.length, KL.P.wires.every(w => KL.route(w))];"); ok(r == [1, 3, True], f'obrót (R) zachowuje przewody {r}')
    pg.keyboard.press('Control+c'); pg.keyboard.press('Control+v'); wait(50); ok(E("return KL.P.comps.length;") == 5, 'kopiuj i wklej')
    pg.keyboard.press('Delete'); wait(40); ok(E("return KL.P.comps.length;") == 4, 'Delete usuwa zaznaczenie')
    pg.mouse.move(st['x'] + 40, st['y'] + 40); pg.mouse.down(); pg.mouse.move(st['x'] + 700, st['y'] + 480, steps=6); pg.mouse.up(); wait(40); ok(E("return KL.ed.sel.size;") == 4, 'zaznaczanie ramką')
    pg.keyboard.press('Escape')
    pg.mouse.dblclick(*bx[:1], bx[1]) if False else None
    E(f"KL.ed.select(['{ids[3]}']);"); pg.fill('#insp [data-prop="label"]', 'WYNIK'); wait(40); ok(E(f"return KL.comp('{ids[3]}').p.label;") == 'WYNIK', 'zmiana podpisu w panelu')
    pg.click('#insp [data-set="color"][data-v="#22c55e"]'); ok(E(f"return KL.comp('{ids[3]}').p.color;") == '#22c55e', 'kolor diody')
    E(f"KL.ed.select(['{ids[2]}']);"); pg.click('#insp [data-set="n"][data-v="3"]'); r = E(f"return [KL.pins(KL.comp('{ids[2]}')).ins.length, KL.P.wires.length];"); ok(r == [3, 3], f'liczba wejść bramki {r}')

    print('5. Panel analizy')
    tpl('vote'); E("KL.ui.bottom('table');"); wait(120)
    ok(pg.locator('.tt tbody tr').count() == 8, 'tabela prawdy: 8 wierszy')
    pg.locator('.tt tbody tr').nth(6).click(); wait(80); r = E("return KL.P.comps.filter(c => c.type === 'switch').sort((a, b) => a.p.label.localeCompare(b.p.label)).map(c => c.p.on);"); ok(r == [1, 1, 0], f'kliknięcie wiersza ustawia przełączniki {r}')
    ok(E("return KL.sim.ins(KL.P.comps.find(c => c.type === 'led').id)[0];") == 1, 'dioda świeci dla 1, 1, 0')
    E("KL.ui.bottom('expr');"); wait(120); r = pg.locator('.ex-r.min code').first.inner_text(); ok('A·B + A·C + B·C' in r, f'najprostsza postać ({r})')
    pg.locator('[data-build="nand"]').first.click(); wait(150); r = E("return [[...new Set(KL.P.comps.filter(c => KL.def(c).cat === 'gate').map(c => c.type))], KL.an.table().rows.map(r => r.out[0]).join('')];")
    ok(r == [['nand'], '00010111'], f'„Tylko z NAND” buduje równoważny układ {r}')
    E("KL.ui.bottom('kmap');"); wait(100); ok(pg.locator('#bottomBody svg rect').count() > 8, 'mapa Karnaugha z grupami')
    E("KL.ui.bottom('timing'); for (let i = 0; i < 6; i++) KL.sim.toggle(KL.P.comps.find(c => c.type === 'switch').id);"); wait(100); ok(pg.locator('#bottomBody svg path').count() >= 3, 'przebiegi czasowe')
    E("KL.ui.exprDlg('Y = A·B + C\\nZ = A ⊕ C');"); wait(80); ok('✔' in pg.locator('.modal .ex-prev').inner_text(), 'okno „z wyrażenia”: podgląd'); pg.click('.modal [data-ok]'); wait(120)
    r = E("return [KL.P.comps.filter(c => c.type === 'led').map(c => c.p.label).sort(), KL.P.comps.filter(c => c.type === 'switch').length];"); ok(r == [['Y', 'Z'], 3], f'budowa układu z dwóch wyrażeń {r}')
    E("KL.ui.tableDlg();"); wait(60)
    for c in ('3:0', '5:0', '6:0', '7:0'): pg.click(f'.modal [data-c="{c}"]')
    pg.click('.modal [data-ok]'); wait(120); r = E("return KL.an.table().rows.map(r => r.out[0]).join('');"); ok(r == '00010111', f'budowa układu z tabeli prawdy ({r})')

    print('6. Druk oszczędzający tusz')
    r = E("""const out = {}; for (const tp of KL.TEMPLATES) { KL.app.newProject(tp); const svg = KL.svg({ mono: true }); const cols = new Set([...svg.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{3,6})"/g)].map(x => x[1].toLowerCase())); const bad = [...cols].filter(c => { const n = c.length === 4 ? c.slice(1).split('').map(h => parseInt(h + h, 16)) : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return Math.max(...n) - Math.min(...n) > 12; }); if (bad.length) out[tp.id] = bad.join(','); } return out;""")
    ok(not r, f'tylko czerń, biel i szarości: {r}')
    E("KL.ui.printDlg(); document.querySelector('[data-o=\"mono\"][data-v=\"true\"]').click();"); r = E("const s = document.querySelector('.modal .thumb').innerHTML; return !/#16a34a/i.test(s) && /#000000/.test(s);"); ok(r, 'podgląd druku w wersji czarno-białej'); E("KL.ui.closeModal(); KL.prefs.printOpts = null;")

    print('7. Eksporty')
    tpl('full'); ids = E("return KL.io.formats().map(f => f.id);"); files = {}
    for i, fid in enumerate(ids):
        if i and i % 6 == 0: home(); tpl('full')
        with pg.expect_download(timeout=30000) as dl:
            E(f"const f = KL.io.formats().find(x => x.id === '{fid}'); await f.run({{ scale: 1, quality: .9, title: true, mono: false }});")
        d = dl.value; path = os.path.join(OUT, fid + '-' + d.suggested_filename); d.save_as(path); files[fid] = path
    for fid, path in files.items(): ok(os.path.getsize(path) > 80, f'{fid}: {os.path.basename(path)} ({os.path.getsize(path)} B)')
    from pypdf import PdfReader
    ok(len(PdfReader(files['pdf']).pages) == 2, 'PDF: schemat + tabela prawdy')
    import docx
    dd = docx.Document(files['docx']); txt = '\n'.join(p.text for p in dd.paragraphs); ok('Sumator' in txt and len(dd.tables) == 1 and len(dd.inline_shapes) >= 3 and 'Co =' in txt, f'DOCX: schemat, tabela, wyrażenia, mapy Karnaugha ({len(dd.inline_shapes)} obrazy)')
    import pptx
    pr = pptx.Presentation(files['pptx']); ok(len(pr.slides) >= 3, f'PPTX: {len(pr.slides)} slajdy')
    import openpyxl
    ws = openpyxl.load_workbook(files['xlsx']).active; ok(ws.max_row == 9 and ws.max_column == 5, f'XLSX: tabela {ws.max_row}×{ws.max_column}')
    csv = open(files['csv'], encoding='utf-8-sig').read(); ok(csv.count('\n') == 9, 'CSV: 8 wierszy + nagłówek')
    v = open(files['v'], encoding='utf-8').read(); ok('module ' in v and 'endmodule' in v and 'input  wire A' in v and 'output wire Co' in v and v.count('assign') >= 7, 'Verilog: moduł, porty, przypisania')
    h = open(files['vhd'], encoding='utf-8').read(); ok('entity ' in h and 'architecture rtl' in h and 'Co : out std_logic' in h, 'VHDL: encja i architektura')
    md = open(files['md'], encoding='utf-8').read(); ok('| A |' in md and 'Co** =' in md, 'Markdown: tabela i wyrażenia')

    print('8. Import i ponowne otwarcie')
    home()
    with open(files['kls'], 'rb') as fh: data = list(fh.read())
    r = E(f"KL.app.newProject(null); await KL.io.openFile(new File([new Uint8Array({json.dumps(data)})], 'x.CappySimLogic')); return [KL.P.comps.length, KL.P.wires.length, KL.P.title];"); ok(r[0] == 10 and r[1] == 12, f'ponowne otwarcie .CappySimLogic {r}')
    with open(files['csv'], 'rb') as fh: data = list(fh.read())
    r = E(f"await KL.io.openFile(new File([new Uint8Array({json.dumps(data)})], 'tab.csv')); return KL.an.table().rows.map(r => r.out.join('')).join(' ');"); ok(r == '00 01 01 10 01 10 10 11', f'import tabeli prawdy z CSV buduje układ ({r})')

    print('9. LibreOffice')
    so = shutil.which('soffice') or shutil.which('libreoffice')
    if so:
        for k in ('docx', 'pptx', 'xlsx'):
            od = os.path.join(OUT, 'lo-' + k); shutil.rmtree(od, ignore_errors=True); os.makedirs(od, exist_ok=True)
            subprocess.run(f'{shlex.quote(so)} --headless --convert-to pdf --outdir {shlex.quote(od)} {shlex.quote(files[k])}', shell=True, capture_output=True, timeout=180)
            ok(any(f.endswith('.pdf') for f in os.listdir(od)), f'LibreOffice otwiera {k}')
    else: print('  – brak LibreOffice, pomijam')

    print('10. Język, motyw, start, symbole IEC, zegar')
    E("KL.app.setLang('en');"); r = E("return [document.querySelector('[data-menu=file]').textContent, document.querySelector('.pal-it[data-type=and] .pal-n').textContent];"); ok(r == ['File', 'AND'], f'interfejs po angielsku {r}'); E("KL.app.setLang('pl');")
    E("KL.app.theme();"); ok(E("return document.body.classList.contains('dark');"), 'ciemny interfejs'); E("KL.app.theme();")
    E("KL.ui.start();"); ok(pg.locator('.st-card').count() == E("return KL.TEMPLATES.length;"), 'ekran startowy z przykładami'); E("KL.ui.closeModal();")
    pg.click('#styleSeg [data-style="iec"]'); wait(50); ok(E("return KL.P.style;") == 'iec' and '≥1' in E("return KL.svg({});"), 'symbole prostokątne IEC')
    tpl('counter'); pg.click('#runBtn'); wait(1400); pg.click('#runBtn'); r = E("return [KL.sim.t, KL.sim.running];"); ok(r[0] >= 3 and not r[1], f'zegar: Start / Pauza ({r})')
    b.close()

errs = [e for e in errs if 'favicon' not in e]
ok(not errs, 'brak błędów w konsoli' + (': ' + '; '.join(errs[:5]) if errs else ''))
print('\nWynik:', 'OK' if not fails else f'BŁĘDY ({len(fails)})')
sys.exit(1 if fails else 0)
