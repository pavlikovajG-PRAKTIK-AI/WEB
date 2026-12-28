/* ============================================================================
   js/spider.js — The tame amethyst spider as a guide: what it shows (something you do not have yet) and the violet thread there
   ============================================================================ */
window.PS = window.PS || {};

PS.spider = (function () {
  /* ---------- What you still lack ---------- */
  /** Tools in the order they help most, with the words for "you need it for …". */
  const TOOLS = [['axe', 'the Basalt Axe'], ['pot', 'a clay pot'], ['hoe', 'the Chalcedony Hoe'], ['canteen', 'a bamboo canteen'], ['spear', 'the Bamboo Spear'], ['tongs', 'bamboo tongs'],
    ['grater', 'the Spiny Root Grater'], ['hooks', 'thorn hooks'], ['bow', 'the Peach Palm Bow'], ['machete', 'the Obsidian Chopper'], ['flintSpear', 'the Obsidian-Tipped Spear']];
  const LABEL = { basalt: 'black basalt', rattan: 'rattan', thorns: 'rattan with hooked thorns', resin: 'an Elemi tree with resin', clay: 'stream clay', flint: 'chalcedony', obsidian: 'volcanic glass (obsidian)',
    chonta: 'a Peach Palm with springy wood', spiny_root: 'a Walking Palm with spiny roots', bamboo: 'giant bamboo' };
  const NODE = { thorns: 'rattan' };   // the thorns are stripped off the rattan cane

  /** In the Backpack, in storage and in the piles on the ground; for bamboo also what can stand in for it. */
  function have(id) {
    const s = PS.state.get(), ids = [id, ...((PS.DATA.SUBSTITUTES || {})[id] || [])];
    return ids.reduce((n, i) => n + PS.state.countItem(i, 'all') + (s.piles || []).reduce((m, p) => m + p.items.reduce((k, x) => k + (x.id === i ? x.qty : 0), 0), 0), 0);
  }
  /** The raw material still missing for one ingredient of a tool: { id, qty }, or null. */
  function missing(id, qty) {
    if (have(id) >= qty) return null;
    if (id === 'glue') return missing('resin', 2);
    if (id === 'dry_pot') return have('raw_pot') ? null : missing('clay', 2);
    if (id === 'bamboo' && PS.state.getBotanyStage('bamboo') < 1) return null;   // an unknown plant is not given away: the plant hints lead to it
    return LABEL[id] ? { id, qty } : null;
  }
  function owned(tool) { return PS.state.ownsTool(tool) || (tool === 'axe' && PS.state.ownsTool('adze')); }

  /** Everything worth showing on this island, one entry for each kind of thing: { key, cls, order, label, spots }. */
  function candidates() {
    const s = PS.state.get(), W = PS.world, here = W.isOnIsland2(s.player.x, s.player.z), out = [], byId = {};
    const res = W.getEntriesOfKind('resource'), plants = W.getEntriesOfKind('plant').filter(w => !W.getFelledState(w.nodeId));
    const spotsOf = list => list.map(w => w.basePos).filter(p => W.isOnIsland2(p.x, p.z) === here);
    TOOLS.forEach(([tool, name]) => {
      const r = PS.DATA.TOOL_RECIPES.find(x => x.tool === tool);
      if (!r || owned(tool) || (r.needGear && !owned(r.needGear))) return;
      Object.entries(r.cost).forEach(([id, qty]) => {
        const m = missing(id, qty); if (!m || byId[m.id]) return;
        const node = NODE[m.id] || m.id, spots = spotsOf((node === 'bamboo' ? plants : res).filter(w => w.id === node && !W.getFelledState(w.nodeId) && !PS.state.isNodeDepleted(w.nodeId)));
        if (!spots.length) return;
        byId[m.id] = true; out.push({ key: 'm_' + m.id, cls: 'material', order: out.length, label: LABEL[m.id], why: `you need it for ${name}`, need: m, spots });
      });
    });
    const unknown = {};
    plants.forEach(w => { if (PS.state.getBotanyStage(w.id) === 0) (unknown[w.id] = unknown[w.id] || []).push(w); });
    Object.keys(unknown).forEach(id => { const spots = spotsOf(unknown[id]); if (spots.length) out.push({ key: 'p_' + id, cls: 'plant', order: 0, label: 'a plant you have not studied yet', why: '', plant: id, spots }); });
    const cp = PS.story && PS.story.cratePos && PS.story.cratePos(), basics = owned('axe') && owned('pot');
    const places = [];
    if (cp && W.isOnIsland2(cp.x, cp.z) === here) places.push({ key: 'crate', cls: 'place', order: 0, label: 'an old crate', why: 'somebody was here long before you', spots: [cp] });
    W.getOverhangs().forEach((o, i) => { if (W.exploredAt(o.x, o.z) < 0.5 && !(s.spiderFound || []).includes('ov' + i) && W.isOnIsland2(o.x, o.z) === here) places.push({ key: 'ov' + i, cls: 'place', order: 1, label: 'a rock overhang', why: 'a fire under it stays dry', spots: [o] }); });
    return basics || !out.length ? out.concat(places) : out;   // the crate and the overhangs come once you have the basic tools
  }

  /** The nearest spot, unexplored ground first: what lies on explored ground you may well have seen. */
  function bestSpot(c) {
    const p = PS.state.get().player;
    return c.spots.map(q => ({ x: q.x, z: q.z, d: Math.hypot(q.x - p.x, q.z - p.z) + (PS.world.exploredAt(q.x, q.z) > 0.5 ? 60 : 0) })).sort((a, b) => a.d - b.d)[0];
  }
  /** Choose the next thing: materials, plants and places take turns; within one kind the least often shown comes first. */
  function guide() {
    const s = PS.state.get(), list = candidates(); if (!list.length) return null;
    const TURN = ['material', 'plant', 'place'], n = s.spiderOffers = s.spiderOffers || {}, from = TURN.indexOf(s.spiderTurn);
    const cls = [1, 2, 3].map(k => TURN[(from + k) % 3]).find(c => list.some(o => o.cls === c));
    const o = list.filter(c => c.cls === cls).map(c => Object.assign(c, { at: bestSpot(c) }))
      .sort((a, b) => (n[a.key] || 0) - (n[b.key] || 0) || a.order - b.order || a.at.d - b.at.d)[0];
    n[o.key] = (n[o.key] || 0) + 1; s.spiderTurn = cls; delete s.spiderShown;   // spiderShown: older saves crossed a place off as soon as it was named
    let home = null, bd = Infinity;
    s.built.forEach(b => { const d = b.type === 'shelter' && b.spider ? Math.hypot(b.x - s.player.x, b.z - s.player.z) : Infinity; if (d < bd) { bd = d; home = b; } });
    s.spiderGuide = { key: o.key, x: o.at.x, z: o.at.z, label: o.label, need: o.need || null, plant: o.plant || null, until: PS.state.getCurrentTotalDays() + 1,
      home: home ? { x: home.x, y: home.y || 0, z: home.z, rotY: home.rotY || 0, tier: home.tier || 1 } : null };
    return { label: o.label, why: o.why, dist: Math.round(Math.hypot(o.at.x - s.player.x, o.at.z - s.player.z)) };
  }

  /* ---------- The thread ---------- */
  let shown = null, group = null, path = [], mats = null, glints = null, beam = null, halo = null, dayLook = null;
  function dotTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  }
  /** Out of the web, under the edge of the roof (the hut: through the door), then from hold to hold above the ground to the place. */
  function threadPath(g) {
    const H = PS.terrain.getTerrainHeight, b = g.home, V = (x, y, z) => new THREE.Vector3(x, y, z), holds = [];
    const c = Math.cos(b.rotY), sn = Math.sin(b.rotY), at = (x, y, z) => V(b.x + x * c + z * sn, b.y + y, b.z - x * sn + z * c);
    (b.tier >= 2 ? [[-0.95, 2.85, -1.45], [0, 1.75, 1.9], [0, 1.85, 3.2]] : [[-0.95, 1.42, 0.55], [-0.5, 1.55, 1.3], [0, 1.9, 3]]).forEach(p => holds.push(at(...p)));
    const dx = g.x - b.x, dz = g.z - b.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c;
    if (lz < 0) holds.push(at(lx < 0 ? -4 : 4, 2.1, 0.5));   // the place lies behind the shelter: round the corner
    const a = holds[holds.length - 1], len = Math.hypot(g.x - a.x, g.z - a.z), n = Math.max(1, Math.round(len / 11));
    for (let i = 1; i <= n; i++) {
      const k = i / n, w = i < n ? Math.sin(i * 2.4) * 0.8 : 0, x = a.x + (g.x - a.x) * k - (g.z - a.z) / (len || 1) * w, z = a.z + (g.z - a.z) * k + (g.x - a.x) / (len || 1) * w;
      holds.push(V(x, Math.max(0, H(x, z)) + (i < n ? 2.3 + Math.sin(i * 1.7) * 0.25 : 0.5), z));
    }
    const pts = [holds[0]];
    for (let i = 1; i < holds.length; i++) {
      const p = holds[i - 1], q = holds[i], d = p.distanceTo(q), m = Math.max(3, Math.round(d / 0.9)), sag = Math.min(0.5, d * 0.045);
      for (let j = 1; j <= m; j++) {
        const u = j / m, v = p.clone().lerp(q, u); v.y -= sag * 4 * u * (1 - u);
        if (i > 3) v.y = Math.max(v.y, H(v.x, v.z) + (u === 1 ? 0 : 0.45)); pts.push(v);
      }
    }
    return pts;
  }
  function clear() {
    if (group) { group.parent.remove(group); group.traverse(o => { if (o.geometry && !o.isSprite) o.geometry.dispose(); }); Object.values(mats).forEach(m => m.dispose()); }
    shown = group = glints = beam = halo = dayLook = null; path = [];
  }
  let dot = null;
  function build(scene, g) {
    clear(); shown = g; dot = dot || dotTexture(); group = new THREE.Group();
    const M = (T, o) => new T(Object.assign({ transparent: true, depthWrite: false, fog: false }, o));
    mats = { silk: M(THREE.MeshBasicMaterial, {}), line: M(THREE.LineBasicMaterial, {}), dew: M(THREE.PointsMaterial, { map: dot, size: 0.14 }), glint: M(THREE.PointsMaterial, { map: dot, size: 0.4 }), beam: M(THREE.MeshBasicMaterial, { side: THREE.DoubleSide }), halo: M(THREE.SpriteMaterial, { map: dot }) };
    const free = o => { o.frustumCulled = false; group.add(o); return o; };
    if (g.home) {
      path = threadPath(g);
      free(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), path.length * 2, 0.013, 5, false), mats.silk));
      free(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path), mats.line));   // never thinner than a pixel, however far
      free(new THREE.Points(new THREE.BufferGeometry().setFromPoints(path), mats.dew));
      glints = free(new THREE.Points(new THREE.BufferGeometry().setFromPoints(Array.from({ length: Math.max(1, Math.ceil(path.length / 28)) }, () => new THREE.Vector3())), mats.glint));
    }
    const y = Math.max(0, PS.terrain.getTerrainHeight(g.x, g.z));
    beam = free(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 30, 10, 1, true), mats.beam)); beam.position.set(g.x, y + 15, g.z);
    halo = free(new THREE.Sprite(mats.halo)); halo.position.set(g.x, y + 0.9, g.z);
    scene.add(group);
  }
  /** Violet light at night; by day a darker violet drawn plainly, since added light is lost against a bright sky. */
  function look(night) {
    if (dayLook === !night) return; dayLook = !night;
    Object.values(mats).forEach(m => { m.blending = night ? THREE.AdditiveBlending : THREE.NormalBlending; m.color.setHex(night ? 0xb070ff : 0x7a2fd0); m.needsUpdate = true; });
    mats.glint.color.setHex(night ? 0xe6ccff : 0xa050ff);
  }
  function update(scene, s, t, night) {
    let g = s.spiderGuide;
    if (g) {
      const near = Math.hypot(g.x - s.player.x, g.z - s.player.z) < 3, late = PS.state.getCurrentTotalDays() > g.until;
      const got = g.need ? have(g.need.id) >= g.need.qty : g.plant ? PS.state.getBotanyStage(g.plant) > 0 : false;   // you came by it on the way
      if (near && !late && PS.ui) PS.ui.showToast(`🕷️ The violet thread ends here: ${g.label}.`, 'fauna_amethyst_spider');
      if (near && /^ov/.test(g.key)) (s.spiderFound = s.spiderFound || []).push(g.key);
      if (near || late || got) g = s.spiderGuide = null;
    }
    if (!g) { if (group) clear(); return; }
    if (g !== shown) build(scene, g);
    look(night);
    const breath = Math.sin(t * 2), d = Math.hypot(g.x - s.player.x, g.z - s.player.z), k = Math.max(1, d / 14);
    mats.silk.opacity = 0.8 + breath * 0.12; mats.line.opacity = night ? 0.5 : 0.7; mats.dew.opacity = night ? 0.75 : 0.6; mats.glint.opacity = 0.95;
    mats.beam.opacity = 0.6 + breath * 0.15; beam.scale.set(k, 1, k);   // about as wide on the screen from anywhere
    mats.halo.opacity = 0.55 + breath * 0.15; halo.scale.setScalar(1.5 * Math.max(1, d / 25));
    if (glints) {   // sparks run along the thread and show which way to go
      const a = glints.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { const u = (i * 28 + t * 5) % (path.length - 1), j = Math.floor(u), p = path[j], q = path[j + 1], f = u - j; a.setXYZ(i, p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.z + (q.z - p.z) * f); }
      a.needsUpdate = true;
    }
  }
  return { guide, candidates, update };
})();
