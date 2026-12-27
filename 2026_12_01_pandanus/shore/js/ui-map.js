/* ============================================================================
   js/ui-map.js — the island map (M): drawn large, zoomed with the wheel, dragged with the mouse
   Land, water and plants are drawn on the canvas; buildings, piles and landmarks are icons laid over it.
   ============================================================================ */
window.PS = window.PS || {};
PS.map = (function () {
  const N = 460;                         // terrain samples along one side of the view
  const MIN_SPAN = 36;                   // metres across at the closest zoom
  const CATS = {                         // frame colour = what the thing is for
    home: { col: '#c2371f', label: 'Shelter, fire and oven', icon: 'struct_shelter', types: ['shelter', 'hut', 'campfire', 'fire_cover', 'oven'] },
    store: { col: '#7b3fa0', label: 'Storage, drying and traps', icon: 'struct_storage', types: ['storage', 'drying_rack', 'fish_trap', 'rodent_snare'] },
    garden: { col: '#2c7a2f', label: 'Garden beds and compost', icon: 'struct_garden', types: ['garden', 'compost', 'pest_border'] },
    water: { col: '#1b66b5', label: 'Well and rainwater', icon: 'struct_well', types: ['well', 'rain_collector'] },
    boat: { col: '#0d7f7a', label: 'Raft and canoe', icon: 'struct_canoe', types: ['raft', 'raft_log', 'canoe'] }
  };
  const RANK = ['shelter', 'campfire', 'canoe', 'raft', 'storage', 'well', 'oven'];   // whose icon stands for a whole group
  const VENT = '<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><g stroke="#1e2720" stroke-width="1.2" stroke-linejoin="round"><path d="M3 28 Q9 22 12 13 Q16 16 20 13 Q23 22 29 28Z" fill="#6d5f5a"/><path d="M12 13 Q16 16 20 13 Q18 20 21 25 Q16 22 13 26 Q14 18 12 13Z" fill="#ff7a2a"/><path d="M14 9 q-3 -3 0 -6 M18 9 q3 -3 0 -6" fill="none" stroke="#6d5f5a" stroke-width="1.8"/></g></svg>';
  const FALL = '<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><g stroke="#1e2720" stroke-width="1.2" stroke-linejoin="round"><path d="M3 6 Q9 3 13 7 V25 Q8 28 3 25Z" fill="#8a8f86"/><path d="M29 6 Q24 3 20 7 V25 Q25 28 29 25Z" fill="#8a8f86"/><path d="M12 6 Q16 3 21 6 V25 H12Z" fill="#7fd0ee"/><path d="M15 8 V23 M18 8 V22" stroke="#fff" stroke-width="1.4"/><ellipse cx="16" cy="26.5" rx="11" ry="3.4" fill="#c8eefa"/></g></svg>';
  const YOU = '<svg viewBox="-20 -20 40 40" width="46" height="46" aria-hidden="true"><path d="M0 -16 Q5 0 11 12 Q4 8 0 8 Q-4 8 -11 12 Q-5 0 0 -16Z" fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><path d="M0 -16 Q5 0 11 12 Q4 8 0 8 Q-4 8 -11 12 Q-5 0 0 -16Z" fill="#e5007d" stroke="#1e2720" stroke-width="2" stroke-linejoin="round"/></svg>';

  let view = null, whole = null, base = null, timer = 0, wired = false, seenAll = false, hits = [];
  const $ = id => document.getElementById(id);
  const size = () => $('mapCanvas').clientWidth || 600;
  const toMap = (x, z) => { const k = size() / view.span; return [(x - view.x) * k + size() / 2, (z - view.z) * k + size() / 2]; };
  const explored = (x, z) => seenAll ? 1 : Math.min(1, PS.world.exploredAt(x, z) * 1.6);
  const seen = (x, z) => explored(x, z) > 0.5;
  const catOf = b => { const t = b.type === 'site' ? b.siteType : b.type; return Object.keys(CATS).find(k => CATS[k].types.includes(t)) || 'home'; };
  const iconOf = b => { const t = b.type === 'site' ? 'site' : b.type === 'shelter' && b.tier >= 2 ? 'hut' : b.type === 'raft' && b.logs ? 'raft_log' : b.type; return 'struct_' + t; };

  /** Land and sea of the current view, with soft hill shading; unexplored ground stays blank parchment. */
  function renderBase() {
    const W = PS.world, c = document.createElement('canvas'); c.width = c.height = N;
    const ctx = c.getContext('2d'), img = ctx.createImageData(N, N), step = view.span / N, H = new Float32Array((N + 1) * (N + 1));
    const x0 = view.x - view.span / 2, z0 = view.z - view.span / 2;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = W.getTerrainHeight(x0 + i * step, z0 + j * step);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + i * step, z = z0 + j * step, th = H[j * (N + 1) + i], k = (j * N + i) * 4;
      let r, g, b;
      if (th < -0.5) { r = 122; g = 178; b = 206; } else if (th < 0.32) { r = 170; g = 217; b = 228; }
      else {
        const bio = W.getBiomeAt(x + Math.sin(z * 0.21) * 2.2 + Math.sin(z * 0.083) * 3, z);   // a soft edge between forest and clearing
        if (th > 22) { r = 200; g = 188; b = 178; } else if (bio === 'ridge') { r = 206; g = 204; b = 188; } else if (bio === 'beach') { r = 247; g = 232; b = 186; }
        else if (bio === 'stream') { r = 190; g = 218; b = 178; } else if (bio === 'clearing') { r = 217; g = 231; b = 168; } else { r = 165; g = 203; b = 150; }
        const bs = th < 2 ? PS.terrain.backShore(x, z) : 0; if (bs) { r += (196 - r) * bs; g += (184 - g) * bs; b += (170 - b) * bs; }   // dark sand behind the volcano
        const sh = Math.max(-34, Math.min(26, ((H[j * (N + 1) + i + 1] - th) + (H[(j + 1) * (N + 1) + i] - th)) / step * 24));   // light from the north-west
        r += sh; g += sh; b += sh;
      }
      const e = explored(x, z), n = ((i * 7 + j * 13) % 11) - 5;
      img.data[k] = r * e + (238 + n) * (1 - e); img.data[k + 1] = g * e + (230 + n) * (1 - e); img.data[k + 2] = b * e + (209 + n) * (1 - e); img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    base = { c, x: view.x, z: view.z, span: view.span };
  }

  /** Things that would cover one another become one icon with a number. */
  function clusters(list, gap) {
    const out = [];
    list.forEach(it => {
      const g = out.find(o => Math.hypot(o.mx - it.mx, o.my - it.my) < gap);
      if (g) { g.items.push(it); const n = g.items.length; g.mx += (it.mx - g.mx) / n; g.my += (it.my - g.my) / n; } else out.push({ mx: it.mx, my: it.my, items: [it] });
    });
    return out;
  }

  function draw() {
    const s = PS.state.get(), W = PS.world, c = $('mapCanvas'), S = size(), dpr = Math.min(2, window.devicePixelRatio || 1), k = S / view.span;
    if (c.width !== Math.round(S * dpr)) c.width = c.height = Math.round(S * dpr);
    const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#eee6d1'; ctx.fillRect(0, 0, S, S); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const [bx, by] = toMap(base.x - base.span / 2, base.z - base.span / 2); ctx.drawImage(base.c, bx, by, base.span * k, base.span * k);

    // water
    ctx.lineCap = ctx.lineJoin = 'round';
    const river = [];
    for (let v = W.STREAM_Z0; v < W.STREAM_ZEND; v += 4) { const { x, z } = W.streamPoint(v); if (W.getTerrainHeight(x, z) < W.getSeaLevel()) break; river.push({ x, z, w: Math.max(4, W.getStreamHalfWidth(v) * 2 * k) }); }
    const brook = W.getBrookPath().map(p => ({ x: p.x, z: p.z, w: Math.max(3, 2 * k) }));
    [['#2f86b8', 2.5], ['#58bfe8', 0]].forEach(([col, extra]) => [brook, river].forEach(line => {
      ctx.strokeStyle = col;
      for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; if (!seen(b.x, b.z)) continue; ctx.lineWidth = b.w + extra; ctx.beginPath(); ctx.moveTo(...toMap(a.x, a.z)); ctx.lineTo(...toMap(b.x, b.z)); ctx.stroke(); }
    }));

    // plants: colour and shape both tell how well you know them
    const R = Math.min(9, 3.6 + 1.1 * Math.log2(whole.span / view.span + 1)); hits = [];
    W.getWorldPlantDots().forEach(d => {
      const [x, y] = toMap(d.x, d.z); if (x < -9 || y < -9 || x > S + 9 || y > S + 9 || !seen(d.x, d.z)) return;
      plantMark(ctx, x, y, R, PS.state.getBotanyStage(d.id)); hits.push({ x, y, id: d.id });
    });

    // icons
    const marks = [], put = (cls, x, y, inner, text, col, zoom) => { if (x > -20 && y > -20 && x < S + 20 && y < S + 20) marks.push({ cls, x, y, inner, text, col, zoom }); };
    W.getBrookFalls().forEach(f => { if (!f.pool && seen(f.x, f.z)) put('nature', ...toMap(f.x, f.z), FALL, 'Waterfall'); });
    W.VENTS.forEach(v => { if (seen(v.x, v.z)) put('nature', ...toMap(v.x, v.z), VENT, `${v.name}: hot enough to light a branch`); });
    if (seen(W.OBSIDIAN.x, W.OBSIDIAN.z)) put('nature', ...toMap(W.OBSIDIAN.x, W.OBSIDIAN.z), PS.icons.html('obsidian', 22), 'Obsidian field');
    const at = (o, extra) => { const [mx, my] = toMap(o.x, o.z); return Object.assign({ mx, my, o }, extra); };
    clusters((s.piles || []).map(p => at(p)), 26).forEach(g => put('pile', g.mx, g.my, PS.icons.html('pile', 22) + (g.items.length > 1 ? `<b>${g.items.length}</b>` : ''), g.items.length > 1 ? `${g.items.length} ground piles` : pileText(g.items[0].o), null, g));
    clusters(s.built.map(b => at(b)), 30).forEach(g => {
      const bs = g.items.map(i => i.o), cats = [...new Set(bs.map(catOf))], n = bs.length;
      const top = bs.slice().sort((a, b) => (RANK.indexOf(a.type) + 99) % 99 - (RANK.indexOf(b.type) + 99) % 99)[0], count = {};
      bs.forEach(b => { const nm = PS.ui.structName(b); count[nm] = (count[nm] || 0) + 1; });
      put(`built${bs.every(b => b.type === 'site') ? ' site' : ''}${cats.length > 1 ? ' mixed' : ''}`, g.mx, g.my, PS.icons.html(iconOf(top), 24) + (n > 1 ? `<b>${n}</b>` : ''),
        Object.entries(count).map(([nm, q]) => q > 1 ? `${q}× ${nm}` : nm).join(' • '), cats.length > 1 ? '#1e2720' : CATS[cats[0]].col, n > 1 ? g : null);
    });
    const [ux, uy] = toMap(s.player.x, s.player.z);

    // place names: dark for land, blue for water, moved aside when an icon stands there
    const taken = marks.map(m => [m.x - 17, m.y - 17, m.x + 17, m.y + 17]).concat([[ux - 20, uy - 20, ux + 20, uy + 20]]), at0 = W.places(), fs = S < 520 ? 14 : 18;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const label = (t, x, z, col, f) => {
      if (!seen(x, z)) return; const [mx, my] = toMap(x, z); if (mx < 0 || my < 0 || mx > S || my > S) return;
      ctx.font = f; const w = ctx.measureText(t).width / 2 + 4, h = fs * 0.65, cx = Math.max(w, Math.min(S - w, mx));
      const box = d => [cx - w, my + d - h, cx + w, my + d + h], free = d => taken.every(q => { const r = box(d); return r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]; });
      const d = [0, -24, 24, -44, 44, -66, 66, -90, 90].find(free); if (d === undefined) return;
      taken.push(box(d)); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,253,245,0.92)'; ctx.strokeText(t, cx, my + d); ctx.fillStyle = col; ctx.fillText(t, cx, my + d);
    };
    const land = `700 ${fs}px Georgia, serif`, wet = `italic 700 ${fs}px Georgia, serif`;
    [['Sunny Ridge', at0.ridge], ['Tropical Forest', at0.forest], ['Homestead Clearing', at0.clearing], ['Sandy Beach', at0.beach]].forEach(([t, q]) => label(t, q.x, q.z, '#2a2118', land));
    label('Black Sand Shore', at0.blackSand.x, at0.blackSand.z, '#2a2118', land);
    label('Dormant Volcano', W.VOLC.x, W.VOLC.z + 30, '#2a2118', land);
    if (W.I2) label('Spice Garden Island', W.I2.x, W.I2.z + 60, '#2a2118', land);
    label('Freshwater Stream', at0.stream.x, at0.stream.z, '#0b4a7a', wet); label('Coral Reef', at0.reef.x, at0.reef.z, '#0b4a7a', wet);
    W.getFords().forEach(f => {
      if (!seen(f.x, f.z)) return; const [mx, my] = toMap(f.x, f.z);
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(mx + i * 7, my, 3.4, 2.6, 0, 0, 7); ctx.fillStyle = '#e9e2d2'; ctx.strokeStyle = '#1e2720'; ctx.lineWidth = 1.2; ctx.fill(); ctx.stroke(); }
      label('ford', f.x + 24 / k, f.z, '#2a2118', `700 ${fs - 3}px sans-serif`);
    });

    // scale bar and north
    const bar = [5, 10, 20, 50, 100, 200].find(m => m * k > 70) || 200, X = 16, Y = S - 18;
    ctx.font = '700 15px sans-serif'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,253,245,0.9)'; ctx.beginPath(); ctx.rect(X - 8, Y - 27, bar * k + 16, 37); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle = '#1e2720'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X, Y - 5); ctx.lineTo(X, Y); ctx.lineTo(X + bar * k, Y); ctx.lineTo(X + bar * k, Y - 5); ctx.stroke(); ctx.fillText(`${bar} m`, X, Y - 15);

    const box = $('mapMarks'); box.innerHTML = '';
    marks.forEach(m => {
      const e = document.createElement('button'); e.type = 'button'; e.className = 'map-mk ' + m.cls; e.style.left = m.x + 'px'; e.style.top = m.y + 'px'; if (m.col) e.style.borderColor = m.col;
      e.innerHTML = m.inner; e.title = m.text; e.setAttribute('aria-label', m.text);
      e.onmouseenter = e.onfocus = () => info(m.text);
      e.onclick = () => { info(m.text); if (m.zoom && m.zoom.items.length > 1) { const it = m.zoom.items, x = it.reduce((a, i) => a + i.o.x, 0) / it.length, z = it.reduce((a, i) => a + i.o.z, 0) / it.length; go(x, z, view.span / 2.5); } };
      box.appendChild(e);
    });
    const you = document.createElement('div'); you.className = 'map-you'; you.style.left = ux + 'px'; you.style.top = uy + 'px'; you.style.transform = `translate(-50%,-50%) rotate(${-s.player.yaw}rad)`; you.innerHTML = YOU; box.appendChild(you);
  }

  function plantMark(ctx, x, y, r, st) {
    ctx.beginPath(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#1e2720';
    if (st === 2) { ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#12873a'; ctx.strokeStyle = '#ffffff'; }
    else if (st === 1) { const q = r * 1.25; ctx.moveTo(x, y - q); ctx.lineTo(x + q, y); ctx.lineTo(x, y + q); ctx.lineTo(x - q, y); ctx.closePath(); ctx.fillStyle = '#ffc61a'; }
    else { ctx.arc(x, y, r * 0.85, 0, 7); ctx.fillStyle = '#ffffff'; }
    ctx.fill(); ctx.stroke();
  }
  function pileText(p) { const names = (p.items || []).map(i => `${i.qty}× ${PS.state.itemName(i.id)}`); return 'Ground pile: ' + (names.slice(0, 6).join(', ') || 'empty') + (names.length > 6 ? `, and ${names.length - 6} more` : ''); }
  const HELP = 'Mouse wheel: zoom • drag: move the map • click a numbered icon to see what is in it';
  function info(t) { $('mapInfo').textContent = t || HELP; }

  function clamp() {
    view.span = Math.max(MIN_SPAN, Math.min(whole.span, view.span)); const m = (whole.span - view.span) / 2;
    view.x = Math.max(whole.x - m, Math.min(whole.x + m, view.x)); view.z = Math.max(whole.z - m, Math.min(whole.z + m, view.z));
  }
  /** Redraw at once with the stretched old land, then sharpen it when the hand rests. */
  function moved() { clamp(); draw(); clearTimeout(timer); timer = setTimeout(() => { if ($('mapModal').classList.contains('open')) { renderBase(); draw(); } }, 140); }
  function go(x, z, span) { view = { x, z, span }; moved(); }
  function zoom(f, px, py) {
    const S = size(), cx = px === undefined ? S / 2 : px, cy = py === undefined ? S / 2 : py, k = view.span / S, wx = view.x + (cx - S / 2) * k, wz = view.z + (cy - S / 2) * k;
    view.span = Math.max(MIN_SPAN, Math.min(whole.span, view.span * f)); const k2 = view.span / S; view.x = wx - (cx - S / 2) * k2; view.z = wz - (cy - S / 2) * k2; moved();
  }
  function camp() {
    const s = PS.state.get(), b = s.built.filter(q => q.type === 'shelter' || q.type === 'campfire').sort((a, c) => Math.hypot(a.x - s.player.x, a.z - s.player.z) - Math.hypot(c.x - s.player.x, c.z - s.player.z))[0];
    if (b) go(b.x, b.z, 90); else info('You have no camp yet: no shelter or campfire.');
  }

  function wire() {
    wired = true; const f = $('mapFrame'); let p = null;
    f.addEventListener('wheel', e => { e.preventDefault(); const r = f.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    f.addEventListener('pointerdown', e => { if (!e.target.closest('.map-tools')) p = { x: e.clientX, y: e.clientY, vx: view.x, vz: view.z, on: false }; });
    f.addEventListener('pointermove', e => {
      if (p) {
        const dx = e.clientX - p.x, dy = e.clientY - p.y; if (!p.on && Math.hypot(dx, dy) < 5) return;
        if (!p.on) { p.on = true; f.setPointerCapture(e.pointerId); }
        const k = view.span / size(); view.x = p.vx - dx * k; view.z = p.vz - dy * k; moved(); return;
      }
      if (e.target !== $('mapCanvas')) return;
      const r = f.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, h = hits.find(q => Math.hypot(q.x - x, q.y - y) < 9); info(h ? PS.state.getDisplayName(h.id) : '');
    });
    const end = () => { p = null; }; f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
    window.addEventListener('resize', () => { if ($('mapModal').classList.contains('open')) draw(); });
  }

  function legend() {
    const row = (sw, t) => `<div class="map-row"><span class="map-sw">${sw}</span><span>${t}</span></div>`;
    const dot = st => { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.scale(2, 2); plantMark(x, 12, 12, 7, st); return `<img src="${c.toDataURL()}" width="24" height="24" alt="">`; };
    const mk = (cls, inner, col) => `<span class="map-mk ${cls}"${col ? ` style="border-color:${col}"` : ''}>${inner}</span>`;
    $('mapLegend').innerHTML = `<div class="map-you-row">${row(YOU, '<strong>You</strong>, facing the way of the arrow')}</div>
      <h3>Your buildings</h3>${Object.values(CATS).map(c => row(mk('built', PS.icons.html(c.icon, 24), c.col), c.label)).join('')}
      ${row(mk('built mixed', PS.icons.html('struct_shelter', 24) + '<b>5</b>', '#1e2720'), 'Several close together')}
      <h3>On the ground</h3>${row(mk('pile', PS.icons.html('pile', 22)), 'Ground pile')}${row(mk('nature', FALL), 'Waterfall')}${row(mk('nature', VENT), 'Volcano vent')}${row(mk('nature', PS.icons.html('obsidian', 22)), 'Obsidian')}
      <h3>Plants</h3>${row(dot(2), 'Mastered')}${row(dot(1), 'Observed')}${row(dot(0), 'Unknown')}`;
  }

  /** The square that holds both islands. */
  function bothFrame(W) {
    const f = W.mapFrame(), h = f.span / 2, r = W.I2.R * 1.3 + 20, a = Math.min(f.x - h, W.I2.x - r), b = Math.max(f.x + h, W.I2.x + r), c = Math.min(f.z - h, W.I2.z - r), d = Math.max(f.z + h, W.I2.z + r);
    return { x: (a + b) / 2, z: (c + d) / 2, span: Math.max(b - a, d - c) };
  }

  function open() {
    const s = PS.state.get(), W = PS.world, chart = !!(s.level2 && s.level2.map && PS.story.unlocked('island')), both = chart || W.isOnIsland2(s.player.x, s.player.z);   // the settlers' map shows both islands
    seenAll = chart; whole = both ? bothFrame(W) : W.mapFrame(); view = Object.assign({}, whole);
    if (!wired) wire();
    legend(); info('');
    const own = s.islandPlan === 2 || s.worldSeed === 8423, no = $('mapIslandNo'); no.hidden = !own; no.textContent = `Island number ${s.worldSeed}: type it in when you start a new game, and you land on this island again.`;
    requestAnimationFrame(() => { renderBase(); draw(); });   // when the dialog is on the screen and has its size
  }
  return { open, zoom, camp, all: () => go(whole.x, whole.z, whole.span), me: () => { const p = PS.state.get().player; go(p.x, p.z, Math.min(view.span, 110)); }, getView: () => view };
})();
