/* CappySimLogic · edytor: widok (przesuwanie, powiększanie), zaznaczanie, przesuwanie elementów, rysowanie przewodów od pinu do pinu,
   klikanie przełączników i przycisków, schowek, obracanie, klawiatura */
'use strict';
(function () {
const { t, $, clamp, uid, deep } = KL;
const ED = KL.ed = { sel: new Set(), selW: new Set(), clip: null };
const view = () => { if (!KL.P.view) KL.P.view = { x: 60, y: 40, z: 1 }; return KL.P.view; };
ED.view = view;
const SR = () => $('#stage').getBoundingClientRect();
ED.toWorld = (cx, cy) => { const r = SR(), v = view(); return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z }; };
const applyView = () => { const v = view(); $('#world').setAttribute('transform', `translate(${v.x},${v.y}) scale(${v.z})`); $('#over').setAttribute('transform', `translate(${v.x},${v.y}) scale(${v.z})`); const st = $('#stage'); st.style.backgroundSize = `${20 * v.z}px ${20 * v.z}px`; st.style.backgroundPosition = `${v.x}px ${v.y}px`; $('#zoomLbl').textContent = Math.round(v.z * 100) + '%'; };
ED.applyView = applyView;
ED.zoomAt = (z, cx, cy) => { const r = SR(), v = view(); z = clamp(z, 0.2, 4); if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; } const wx = (cx - r.left - v.x) / v.z, wy = (cy - r.top - v.y) / v.z; v.z = z; v.x = cx - r.left - wx * z; v.y = cy - r.top - wy * z; applyView(); KL.app.saveView(); };
ED.fit = () => { const b = KL.bounds(); const r = SR(); if (!r.width) return; const z = clamp(Math.min((r.width - 80) / Math.max(b.w, 100), (r.height - 80) / Math.max(b.h, 100)), 0.3, 1.6); const v = view(); v.z = z; v.x = r.width / 2 - (b.x + b.w / 2) * z; v.y = r.height / 2 - (b.y + b.h / 2) * z; applyView(); KL.app.saveView(); };

/* ---------- rysowanie ---------- */
KL.render = () => {
  const S = KL.styleOf(); for (const id of [...ED.sel]) if (!KL.comp(id)) ED.sel.delete(id); for (const id of [...ED.selW]) if (!KL.wire(id)) ED.selW.delete(id);
  let s = KL.P.wires.map(w => KL.drawWire(w, S, { ed: true, selW: ED.selW })).join('') + KL.drawDots(S) + KL.P.comps.map(c => KL.drawComp(c, S, { ed: true, sel: ED.sel })).join('');
  // piny: wolne wejścia (puste kółko), wyjścia (kropka) i większe pola do łapania
  const connected = new Set(KL.P.wires.map(w => w.to.c + ':' + w.to.i));
  let pins = '';
  for (const c of KL.P.comps) { const P = KL.pins(c); P.ins.forEach((p, i) => { const free = !connected.has(c.id + ':' + i); pins += `<g class="pin in${free ? ' free' : ''}" data-pin="${KL.esc(c.id)}:i:${i}"><circle cx="${p.x}" cy="${p.y}" r="8" fill="transparent"/>${free ? `<circle class="pd" cx="${p.x}" cy="${p.y}" r="3.2"/>` : ''}<title>${KL.esc(p.name || t('wejście', 'input'))}</title></g>`; }); P.outs.forEach((p, i) => { pins += `<g class="pin out" data-pin="${KL.esc(c.id)}:o:${i}"><circle cx="${p.x}" cy="${p.y}" r="8" fill="transparent"/><circle class="pd" cx="${p.x}" cy="${p.y}" r="3"/><title>${KL.esc(p.name || t('wyjście', 'output'))}</title></g>`; }); }
  // ramka zaznaczenia
  let sel = ''; for (const id of ED.sel) { const c = KL.comp(id); if (!c) continue; const b = KL.box(c); sel += `<rect class="selbox" x="${b.x - 5}" y="${b.y - 5}" width="${b.w + 10}" height="${b.h + 10}" rx="6"/>`; }
  $('#world').innerHTML = sel + s + `<g class="pins">${pins}</g>`; applyView(); KL.ui && KL.ui.afterRender();
};

/* ---------- operacje ---------- */
ED.selComps = () => [...ED.sel].map(KL.comp).filter(Boolean);
ED.select = (ids, wires = []) => { ED.sel = new Set(ids); ED.selW = new Set(wires); KL.render(); };
ED.center = () => { const r = SR(); return ED.toWorld(r.left + r.width / 2, r.top + r.height / 2); };
ED.add = (type, at, p = {}) => {
  const d = KL.C[type]; const pt = at || ED.center(); const c = KL.newComp(type, 0, 0, p); const sz = KL.size(c);
  c.x = Math.round((pt.x - sz.w / 2) / 10) * 10; c.y = Math.round((pt.y - sz.h / 2) / 10) * 10;
  if (!at) { while (KL.P.comps.some(o => Math.abs(o.x - c.x) < 20 && Math.abs(o.y - c.y) < 20)) { c.x += 20; c.y += 20; } }
  if (['switch', 'button', 'numin'].includes(type) && !p.label) c.p.label = KL.nextLabel('in');
  if (['led', 'numout', 'hexdisp', 'seg7'].includes(type) && !p.label) c.p.label = KL.nextLabel('out');
  KL.change(() => KL.P.comps.push(c)); ED.select([c.id]); return c;
};
ED.del = () => { if (!ED.sel.size && !ED.selW.size) return; const ids = new Set(ED.sel); KL.change(() => { KL.P.comps = KL.P.comps.filter(c => !ids.has(c.id)); KL.P.wires = KL.P.wires.filter(w => !ids.has(w.from.c) && !ids.has(w.to.c) && !ED.selW.has(w.id)); }); ED.select([]); };
ED.rotate = (dir = 1) => { const L = ED.selComps(); if (!L.length) return; KL.change(() => L.forEach(c => { const b = KL.box(c); const cx = b.x + b.w / 2, cy = b.y + b.h / 2; c.rot = ((c.rot || 0) + dir + 4) % 4; const n = KL.size(c); c.x = Math.round((cx - n.w / 2) / 10) * 10; c.y = Math.round((cy - n.h / 2) / 10) * 10; KL.P.wires.forEach(w => { if (w.from.c === c.id || w.to.c === c.id) { delete w.mx; delete w.my; } }); })); };
ED.copy = (cut) => { const L = ED.selComps(); if (!L.length) return; const ids = new Set(L.map(c => c.id)); ED.clip = { comps: deep(L), wires: deep(KL.P.wires.filter(w => ids.has(w.from.c) && ids.has(w.to.c))) }; try { localStorage.setItem('kapisimlogic.clip', JSON.stringify(ED.clip)); } catch (e) { } if (cut) ED.del(); else KL.ui.toast('📋 ' + t('Skopiowano', 'Copied') + ': ' + L.length); };
ED.paste = (dx = 40) => {
  let clip = ED.clip; try { clip = clip || KL.normalize(Object.assign({}, JSON.parse(localStorage.getItem('kapisimlogic.clip')), { format: KL.FORMAT })); } catch (e) { } if (!clip || !clip.comps.length) return;
  const map = new Map(); const comps = clip.comps.map(c => { const n = deep(c); n.id = uid('c'); n.x += dx; n.y += dx; map.set(c.id, n.id); if (KL.isInput(n) || KL.isOutput(n)) { if (KL.P.comps.some(o => o.p.label === n.p.label)) n.p.label = KL.nextLabel(KL.isInput(n) ? 'in' : 'out'); } return n; });
  const wires = clip.wires.map(w => Object.assign(deep(w), { id: uid('w'), from: { c: map.get(w.from.c), o: w.from.o }, to: { c: map.get(w.to.c), i: w.to.i } }, w.mx != null ? { mx: w.mx + dx } : {}, w.my != null ? { my: w.my + dx } : {}));
  KL.change(() => { KL.P.comps.push(...comps); KL.P.wires.push(...wires); }); ED.clip = { comps: comps.map(deep), wires: wires.map(deep) }; ED.select(comps.map(c => c.id));
};
ED.duplicate = () => { ED.copy(); ED.paste(30); };
ED.connect = (from, to) => { // from: {c, o} wyjście, to: {c, i} wejście
  if (from.c === to.c && KL.def(KL.comp(from.c)).cat === 'gate') { /* pętla na tej samej bramce – dozwolona, ale rzadko celowa */ }
  KL.change(() => { KL.P.wires = KL.P.wires.filter(w => !(w.to.c === to.c && w.to.i === to.i)); KL.P.wires.push({ id: uid('w'), from: { c: from.c, o: from.o }, to: { c: to.c, i: to.i } }); });
};

/* ---------- mysz ---------- */
let D = null; let space = false;
const pinAt = (x, y, kind) => { let best = null, bd = 14; for (const c of KL.P.comps) { const P = KL.pins(c); (kind !== 'out' ? P.ins : []).forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { c: c.id, k: 'i', n: i, p }; } }); (kind !== 'in' ? P.outs : []).forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { c: c.id, k: 'o', n: i, p }; } }); } return best; };
function down(ev) {
  const st = $('#stage'); st.focus({ preventScroll: true }); KL.ui.closeMenus && KL.ui.closeMenus();
  const w = ED.toWorld(ev.clientX, ev.clientY);
  if (ev.button === 1 || space) { D = { k: 'pan', sx: ev.clientX, sy: ev.clientY, vx: view().x, vy: view().y }; ev.preventDefault(); st.setPointerCapture(ev.pointerId); return; }
  if (ev.button !== 0) return;
  const pinEl = ev.target.closest('.pin');
  if (pinEl) { const [, cid, k, n] = /^([^]*):([io]):(\d+)$/.exec(pinEl.dataset.pin); const c = KL.comp(cid); const P = KL.pins(c); let from;
    if (k === 'o') from = { c: cid, o: +n, p: P.outs[+n] };
    else { const ex = KL.wireInto(cid, +n); if (ex) { from = { c: ex.from.c, o: ex.from.o, p: KL.pins(KL.comp(ex.from.c)).outs[ex.from.o], detach: ex.id }; } else from = { c: cid, i: +n, p: P.ins[+n], rev: true }; }
    D = { k: 'wire', from, x: w.x, y: w.y, moved: false }; st.setPointerCapture(ev.pointerId); return; }
  const num = ev.target.closest('.num-up, .num-dn'); const g = ev.target.closest('.kl-c');
  if (num && g) { const c = KL.comp(g.dataset.id); KL.sim.setNum(c.id, (c.p.val | 0) + (num.classList.contains('num-up') ? 1 : -1)); return; }
  if (g) {
    const id = g.dataset.id; const c = KL.comp(id);
    if (ev.shiftKey) { ED.sel.has(id) ? ED.sel.delete(id) : ED.sel.add(id); KL.render(); return; }
    if (!ED.sel.has(id)) { ED.sel = new Set([id]); ED.selW.clear(); }
    if (c.type === 'button') KL.sim.press(id, 1);
    D = { k: 'move', id, sx: w.x, sy: w.y, start: ED.selComps().map(x => [x, x.x, x.y]), moved: false, tog: c.type === 'switch' }; st.setPointerCapture(ev.pointerId); KL.render(); return;
  }
  const wg = ev.target.closest('.kl-w');
  if (wg) { const wr = KL.wire(wg.dataset.w); ED.sel.clear(); ED.selW = ev.shiftKey ? new Set([...ED.selW, wr.id]) : new Set([wr.id]); const R = KL.route(wr); let ax = null; if (R) for (let i = 1; i < R.length - 2; i++) { const [a, b] = [R[i], R[i + 1]]; if (a[0] === b[0] && Math.abs(w.x - a[0]) < 8 && w.y >= Math.min(a[1], b[1]) - 4 && w.y <= Math.max(a[1], b[1]) + 4) ax = 'x'; else if (a[1] === b[1] && Math.abs(w.y - a[1]) < 8 && w.x >= Math.min(a[0], b[0]) - 4 && w.x <= Math.max(a[0], b[0]) + 4 && i > 1 && i < R.length - 3) ax = 'y'; }
    D = { k: 'seg', w: wr, ax, moved: false }; st.setPointerCapture(ev.pointerId); KL.render(); return; }
  // puste pole: ramka zaznaczenia
  if (!ev.shiftKey) { ED.sel.clear(); ED.selW.clear(); }
  D = { k: 'rub', x0: w.x, y0: w.y, keep: new Set(ED.sel) }; st.setPointerCapture(ev.pointerId); KL.render();
}
function move(ev) {
  const w = ED.toWorld(ev.clientX, ev.clientY);
  if (!D) { const pin = ev.target.closest && ev.target.closest('.pin'); $('#stage').classList.toggle('on-pin', !!pin); return; }
  if (D.k === 'pan') { const v = view(); v.x = D.vx + ev.clientX - D.sx; v.y = D.vy + ev.clientY - D.sy; applyView(); return; }
  if (D.k === 'move') {
    const dx = Math.round((w.x - D.sx) / 10) * 10, dy = Math.round((w.y - D.sy) / 10) * 10; if (!D.moved && Math.abs(w.x - D.sx) < 4 && Math.abs(w.y - D.sy) < 4) return;
    if (!D.moved) { D.moved = true; KL.pushHist(); const ids = new Set(D.start.map(s => s[0].id)); D.wires = KL.P.wires.map(x => [x, ids.has(x.from.c), ids.has(x.to.c), x.mx, x.my]); }
    D.start.forEach(([c, x, y]) => { c.x = x + dx; c.y = y + dy; }); D.wires.forEach(([x, a, b, mx, my]) => { if (a && b) { if (mx != null) x.mx = mx + dx; if (my != null) x.my = my + dy; } else if (a || b) { delete x.mx; delete x.my; } });
    KL.render(); return;
  }
  if (D.k === 'seg') { if (!D.ax) return; if (!D.moved) { D.moved = true; KL.pushHist(); } if (D.ax === 'x') D.w.mx = Math.round(w.x / 10) * 10; else D.w.my = Math.round(w.y / 10) * 10; KL.render(); return; }
  if (D.k === 'wire') {
    D.moved = true; const want = D.from.rev ? 'out' : 'in'; const tg = pinAt(w.x, w.y, want);
    const a = D.from.p; const bx = tg ? tg.p.x : w.x, by = tg ? tg.p.y : w.y; const mx = Math.round((a.x + bx) / 20) * 10;
    $('#over').innerHTML = `<path d="M${a.x} ${a.y}H${mx}V${by}H${bx}" class="wprev${tg ? ' ok' : ''}"/>${tg ? `<circle cx="${bx}" cy="${by}" r="7" class="ptarget"/>` : ''}`; return;
  }
  if (D.k === 'rub') { const x = Math.min(D.x0, w.x), y = Math.min(D.y0, w.y), W = Math.abs(w.x - D.x0), H = Math.abs(w.y - D.y0); D.r = { x, y, w: W, h: H }; $('#over').innerHTML = `<rect class="rub" x="${x}" y="${y}" width="${W}" height="${H}"/>`; }
}
function up(ev) {
  const d = D; D = null; $('#over').innerHTML = ''; if (!d) return;
  if (d.k === 'pan') { KL.app.saveView(); return; }
  if (d.k === 'move') { const c = KL.comp(d.id); if (c && c.type === 'button') KL.sim.press(c.id, 0); if (d.moved) { KL.sim.rebuild(); KL.render(); KL.dirty(); } else if (d.tog) KL.sim.toggle(d.id); return; }
  if (d.k === 'seg') { if (d.moved) { KL.render(); KL.dirty(); } return; }
  if (d.k === 'wire') {
    const w = ED.toWorld(ev.clientX, ev.clientY); const tg = pinAt(w.x, w.y, d.from.rev ? 'out' : 'in');
    if (d.from.detach && (!tg || !d.moved)) { if (d.moved) { KL.change(() => { KL.P.wires = KL.P.wires.filter(x => x.id !== d.from.detach); }); KL.ui.toast('✂️ ' + t('Odłączono przewód', 'Wire disconnected')); } return; }
    if (!tg) return;
    if (d.from.rev) ED.connect({ c: tg.c, o: tg.n }, { c: d.from.c, i: d.from.i });
    else { if (d.from.detach) KL.P.wires = KL.P.wires.filter(x => x.id !== d.from.detach); ED.connect({ c: d.from.c, o: d.from.o }, { c: tg.c, i: tg.n }); }
    return;
  }
  if (d.k === 'rub') { if (d.r && (d.r.w > 3 || d.r.h > 3)) { const r = d.r; const S = new Set(d.keep); for (const c of KL.P.comps) { const b = KL.box(c); if (b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h) S.add(c.id); } ED.sel = S; } KL.render(); }
}
function dbl(ev) {
  const g = ev.target.closest('.kl-c'); if (!g) return; const c = KL.comp(g.dataset.id); if (!c) return;
  if (c.type === 'switch') return; // dwuklik przełącznika to dwa przełączenia – nic więcej
  if (c.type === 'label' || c.type === 'note') KL.ui.ask(t('Tekst', 'Text'), c.p.text, v => KL.change(() => { c.p.text = v; }), true);
  else KL.ui.ask(t('Podpis elementu', 'Element label'), c.p.label || '', v => KL.change(() => { c.p.label = v.trim().slice(0, 16); }));
}
function wheel(ev) { ev.preventDefault(); if (ev.ctrlKey || ev.metaKey) { ED.zoomAt(view().z * Math.pow(1.0018, -ev.deltaY), ev.clientX, ev.clientY); return; } const v = view(); v.x -= ev.deltaX; v.y -= ev.deltaY; applyView(); clearTimeout(wheel.t); wheel.t = setTimeout(() => KL.app.saveView(), 300); }

/* ---------- klawiatura ---------- */
function keys(ev) {
  if (document.querySelector('.modal-wrap')) return; const tag = (ev.target.tagName || '').toLowerCase(); if (/input|textarea|select/.test(tag)) return;
  const k = ev.key, K = k.toLowerCase(), ctrl = ev.ctrlKey || ev.metaKey;
  if (ctrl) {
    if (K === 's') { ev.preventDefault(); KL.app.save(ev.shiftKey); } else if (K === 'o') { ev.preventDefault(); KL.app.open(); } else if (K === 'p') { ev.preventDefault(); KL.ui.printDlg(); } else if (K === 'e') { ev.preventDefault(); KL.ui.exportDlg(); }
    else if (K === 'z') { ev.preventDefault(); ev.shiftKey ? KL.ui.redo() : KL.ui.undo(); } else if (K === 'y') { ev.preventDefault(); KL.ui.redo(); }
    else if (K === 'c') { ev.preventDefault(); ED.copy(); } else if (K === 'x') { ev.preventDefault(); ED.copy(true); } else if (K === 'v') { ev.preventDefault(); ED.paste(); } else if (K === 'd') { ev.preventDefault(); ED.duplicate(); }
    else if (K === 'a') { ev.preventDefault(); ED.select(KL.P.comps.map(c => c.id)); } else if (K === '0') { ev.preventDefault(); ED.fit(); }
    return;
  }
  if (k === ' ' && !ev.repeat) { space = true; $('#stage').classList.add('panning'); ev.preventDefault(); return; }
  if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); ED.del(); }
  else if (K === 'r') ED.rotate(ev.shiftKey ? -1 : 1);
  else if (k === 'Escape') { const idle = !ED.sel.size; ED.select([]); if (idle && document.body.classList.contains('embed') && parent !== window) parent.postMessage({ kapilab: 'close' }, '*'); } // w kursie: Esc bez zaznaczenia zamyka okno laboratorium
  else if (k === 'F1') { ev.preventDefault(); KL.ui.help(); }
  else if (K === 't') KL.sim.tick();
  else if (K === 'p') KL.sim.running ? KL.sim.stop() : KL.sim.start();
  else if (k === '+' || k === '=') ED.zoomAt(view().z * 1.2); else if (k === '-') ED.zoomAt(view().z / 1.2);
  else if (k.startsWith('Arrow') && ED.sel.size) { ev.preventDefault(); const s = ev.shiftKey ? 50 : 10; const dx = k === 'ArrowLeft' ? -s : k === 'ArrowRight' ? s : 0, dy = k === 'ArrowUp' ? -s : k === 'ArrowDown' ? s : 0; KL.change(() => ED.selComps().forEach(c => { c.x += dx; c.y += dy; }), { merge: 'nudge' }); }
  else if (/^[0-9]$/.test(k) && ED.sel.size === 1) { const c = ED.selComps()[0]; if (c.type === 'switch') { const v = +k ? 1 : 0; if ((c.p.on | 0) !== v) KL.sim.toggle(c.id); } }
}

ED.init = () => {
  const st = $('#stage');
  st.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  st.addEventListener('dblclick', dbl); st.addEventListener('wheel', wheel, { passive: false }); st.addEventListener('contextmenu', ev => { ev.preventDefault(); KL.ui.contextMenu(ev); });
  document.addEventListener('keydown', keys); document.addEventListener('keyup', ev => { if (ev.key === ' ') { space = false; $('#stage').classList.remove('panning'); } });
  window.addEventListener('resize', applyView);
};
})();
