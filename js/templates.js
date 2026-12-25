/* CappySimLogic · gotowe przykłady */
'use strict';
(function () {
const { t, uid } = KL;
/** prosty konstruktor układów: add(typ, x, y, p) → element; wire(a, wyjście, b, wejście) */
function make(title, fn, o = {}) {
  const keep = KL.P; const P = KL.newProject(); P.title = title; if (o.style) P.style = o.style; KL.P = P;
  const add = (type, x, y, p = {}, rot = 0) => { const c = KL.newComp(type, x, y, p); c.rot = rot; P.comps.push(c); return c; };
  const wire = (a, ao, b, bi, extra = {}) => { P.wires.push(Object.assign({ id: uid('w'), from: { c: a.id, o: ao }, to: { c: b.id, i: bi } }, extra)); };
  fn(add, wire, P); KL.P = keep; return P;
}
const fromExpr = (title, outs, note) => () => { const P = KL.an.build(outs.map(([n, e]) => ({ name: n, ast: KL.an.parse(e) })), { title }); if (note) { const b = KL.bounds(P); const c = KL.newComp('note', b.x + b.w + 40, b.y, { text: note }); P.comps.push(c); } return P; };

KL.TEMPLATES = [
  { id: 'alarm', icon: '🚨', name: () => t('Alarm w domu (pierwszy układ)', 'Home alarm (first circuit)'), make: fromExpr(t('Alarm w domu', 'Home alarm'), [['ALARM', '(D + O)·U']], t('D – drzwi otwarte\nO – okno otwarte\nU – alarm uzbrojony\nALARM = (D lub O) i U', 'D – door open\nO – window open\nU – alarm armed\nALARM = (D or O) and U')) },
  { id: 'vote', icon: '🗳️', name: () => t('Głosowanie większością (2 z 3)', 'Majority vote (2 of 3)'), make: fromExpr(t('Głosowanie 2 z 3', 'Majority vote'), [['TAK', 'A·B + A·C + B·C']], t('Dioda świeci, gdy\nco najmniej 2 osoby\nz 3 głosują „tak”.', 'The LED lights when\nat least 2 of 3\npeople vote “yes”.')) },
  { id: 'safe', icon: '🔐', name: () => t('Zamek szyfrowy (kod 1011)', 'Code lock (1011)'), make: fromExpr(t('Zamek szyfrowy', 'Code lock'), [['OTWARTE', 'A·¬B·C·D']], t('Ustaw przełączniki\nna kod 1 0 1 1,\naby otworzyć sejf.\nZmień układ i ustal\nwłasny kod!', 'Set the switches to\n1 0 1 1 to open\nthe safe. Change the\ncircuit to set your\nown code!')) },
  { id: 'half', icon: '➕', name: () => t('Półsumator', 'Half adder'), make: () => make(t('Półsumator', 'Half adder'), (add, wire) => {
    const A = add('switch', 20, 40, { label: 'A' }), B = add('switch', 20, 140, { label: 'B' });
    const x = add('xor', 170, 40), a = add('and', 170, 140); const S = add('led', 330, 50, { label: 'S', color: '#22c55e' }), Cc = add('led', 330, 150, { label: 'C', color: '#f59e0b' });
    wire(A, 0, x, 0); wire(B, 0, x, 1); wire(A, 0, a, 0); wire(B, 0, a, 1); wire(x, 0, S, 0); wire(a, 0, Cc, 0);
    add('note', 430, 40, { text: t('S – suma (A XOR B)\nC – przeniesienie (A AND B)\n1 + 1 = 10 (dwójkowo)', 'S – sum (A XOR B)\nC – carry (A AND B)\n1 + 1 = 10 (binary)') });
  }) },
  { id: 'full', icon: '🧮', name: () => t('Sumator pełny', 'Full adder'), make: () => make(t('Sumator pełny', 'Full adder'), (add, wire) => {
    const A = add('switch', 20, 40, { label: 'A' }), B = add('switch', 20, 120, { label: 'B' }), Ci = add('switch', 20, 220, { label: 'Ci' });
    const x1 = add('xor', 170, 50), x2 = add('xor', 330, 120), a1 = add('and', 330, 210), a2 = add('and', 330, 290), o = add('or', 480, 240);
    const S = add('led', 480, 130, { label: 'S', color: '#22c55e' }), Co = add('led', 620, 250, { label: 'Co', color: '#f59e0b' });
    wire(A, 0, x1, 0); wire(B, 0, x1, 1); wire(x1, 0, x2, 0); wire(Ci, 0, x2, 1); wire(x1, 0, a1, 0); wire(Ci, 0, a1, 1); wire(A, 0, a2, 0, { mx: 110 }); wire(B, 0, a2, 1, { mx: 130 }); wire(a1, 0, o, 0); wire(a2, 0, o, 1); wire(x2, 0, S, 0); wire(o, 0, Co, 0);
  }) },
  { id: 'add4', icon: '🔢', name: () => t('Sumator liczb 4-bitowych', '4-bit number adder'), make: () => make(t('Sumator 4-bitowy', '4-bit adder'), (add, wire) => {
    const A = add('numin', 20, 20, { label: 'A', bits: 4, val: 5 }), B = add('numin', 20, 140, { label: 'B', bits: 4, val: 9 });
    const s = add('add4', 220, 20); const S = add('numout', 420, 20, { label: 'A+B', bits: 5 });
    for (let i = 0; i < 4; i++) { wire(A, i, s, i); wire(B, i, s, 4 + i); } for (let i = 0; i < 5; i++) wire(s, i, S, i);
    add('note', 420, 170, { text: t('Klikaj strzałki ▲▼,\naby zmieniać liczby.', 'Click the ▲▼ arrows\nto change the numbers.') });
  }) },
  { id: 'sr', icon: '🧠', name: () => t('Pamięć: zatrzask SR z bramek NOR', 'Memory: SR latch from NOR gates'), make: () => make(t('Zatrzask SR (bramki NOR)', 'SR latch (NOR gates)'), (add, wire) => {
    const S = add('button', 20, 40, { label: 'S' }), R = add('button', 20, 200, { label: 'R' });
    const n1 = add('nor', 180, 40), n2 = add('nor', 180, 190); const Q = add('led', 360, 200, { label: 'Q', color: '#22c55e' }), Qn = add('led', 360, 50, { label: "Q'", color: '#94a3b8' });
    wire(S, 0, n1, 0); wire(R, 0, n2, 1); wire(n1, 0, n2, 0, { mx: 280 }); wire(n2, 0, n1, 1, { my: 130 }); wire(n1, 0, Qn, 0); wire(n2, 0, Q, 0);
    add('note', 470, 40, { text: t('Wciśnij S – Q zapala się\ni ZOSTAJE zapalone.\nWciśnij R – Q gaśnie.\nTak działa 1 bit pamięci!', 'Press S – Q turns on\nand STAYS on.\nPress R – Q turns off.\nThat’s 1 bit of memory!') });
  }) },
  { id: 'counter', icon: '⏱️', name: () => t('Licznik z przerzutników T', 'Counter from T flip-flops'), make: () => make(t('Licznik 0–15', 'Counter 0–15'), (add, wire) => {
    const clk = add('clock', 20, 60, { label: 'CLK' }); const one = add('const', 30, 180, { v: 1 }); const ff = [];
    for (let i = 0; i < 4; i++) ff.push(add('tff', 150 + i * 150, 40));
    ff.forEach((f, i) => { wire(one, 0, f, 0, { my: 180 }); wire(i ? ff[i - 1] : clk, i ? 1 : 0, f, 1); });
    const H = add('hexdisp', 760, 220, { label: 'HEX' }); const N = add('numout', 600, 220, { label: t('liczba', 'number'), bits: 4 });
    ff.forEach((f, i) => { wire(f, 0, H, i); wire(f, 0, N, i); });
    ff.forEach((f, i) => { const L = add('led', 190 + i * 150, 140 + 0, { label: 'Q' + i, color: '#3b82f6' }); wire(f, 0, L, 0); });
    add('note', 20, 260, { text: t('Kliknij ▶ (Start) u góry,\naby uruchomić zegar.\nKażdy przerzutnik dzieli\nczęstotliwość przez 2.', 'Click ▶ (Start) at the top\nto run the clock.\nEach flip-flop divides\nthe frequency by 2.') });
  }) },
  { id: 'seg', icon: '8️⃣', name: () => t('Wyświetlacz 7-segmentowy', '7-segment display'), make: () => make(t('Dekoder 7-segmentowy', '7-segment decoder'), (add, wire) => {
    const N = add('numin', 20, 40, { label: 'N', bits: 4, val: 7 }); const d = add('bcd7', 200, 20); const D = add('seg7', 380, 20, { label: '' });
    for (let i = 0; i < 4; i++) wire(N, i, d, i); for (let i = 0; i < 7; i++) wire(d, i, D, i);
    add('note', 20, 200, { text: t('Dekoder zamienia liczbę\n(0–15) na segmenty a–g.', 'The decoder turns a number\n(0–15) into segments a–g.') });
  }) },
];
KL.template = id => KL.TEMPLATES.find(x => x.id === id);
})();
