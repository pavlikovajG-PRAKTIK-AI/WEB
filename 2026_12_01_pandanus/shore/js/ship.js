/* ============================================================================
   js/ship.js — The passing ship: an optional way home after day 180.
   About every 10 days a schooner passes far out at sea. If a fire is burning
   or you hold a burning branch while she is in sight, the lookout sees it and
   she comes in and anchors beyond the reef, off the gap the stream keeps open
   (fresh water and silt stop the coral growing in front of a river mouth).
   Leave the backpack on the beach and swim out: the crew takes you to Europe.
   ============================================================================ */
window.PS = window.PS || {};

PS.ship = (function () {
  const FIRST_DAY = 180;       // no ship before this day
  const PASS_HOURS = 6;        // how long she stays in sight on the horizon
  const APPROACH_HOURS = 1.5;  // from the horizon to the anchorage
  const ANCHOR_HOURS = 24;     // how long she waits at anchor
  const HORIZON = 700;         // m from the stream mouth, out to sea
  const ANCHOR = 140;          // m from the stream mouth: beyond the reef, in the gap in front of the stream
  const NEAR_MOUTH = 70;       // m: where the backpack can be left for the swim
  const snd = k => { if (PS.audio) PS.audio.play(k); };
  const rnd = (a, b) => a + Math.random() * (b - a);

  let mouthC = null;
  function geo() {
    if (mouthC) return mouthC;
    const W = PS.world, m = W.streamMouth(), r = Math.hypot(m.x, m.z) || 1, ux = m.x / r, uz = m.z / r;
    mouthC = { mx: m.x, mz: m.z, ux, uz, tx: -uz, tz: ux, ax: m.x + ux * ANCHOR, az: m.z + uz * ANCHOR };
    return mouthC;
  }

  /** Compass direction of the open sea off the stream mouth, where ships pass. */
  const side = () => { const g = geo(); return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((Math.atan2(g.ux, -g.uz) * 180 / Math.PI + 360) % 360) / 45) % 8]; };

  /** The ship's state in the save; created on first use. */
  function S() {
    const s = PS.state.get(); if (!s) return null;
    if (!s.ship || typeof s.ship !== 'object') s.ship = { phase: 'none', next: FIRST_DAY + Math.floor(Math.random() * 5), hour: rnd(0, 24) };
    return s.ship;
  }
  const now = () => PS.state.getCurrentTotalDays();
  const hoursIn = sh => (now() - sh.t0) * 24;
  const nextVisit = sh => { sh.phase = 'none'; sh.swim = false; sh.next = PS.state.get().day + Math.round(rnd(8, 12)); sh.hour = rnd(0, 24); };   // about every ten days, at any hour
  const night = () => { const h = PS.state.get().minuteOfDay / 60; return h < 6 || h >= 18.5; };
  /** Can the lookout see a signal? A lit campfire, or a burning branch held on the main island. */
  function signalling() {
    const s = PS.state.get();
    if (s.fire && s.fire.lit) return true;
    return PS.state.getTorchMinutes() > 0 && !PS.world.isOnIsland2(s.player.x, s.player.z);
  }

  /** Called by the simulation every step (at most 15 game minutes). */
  function tick() {
    const s = PS.state.get(), sh = S(); if (!sh || s.dead || !PS.world || !PS.world.streamMouth) return;
    if (sh.phase === 'none') {
      if (s.day < sh.next || (s.day === sh.next && s.minuteOfDay / 60 < (sh.hour || 0))) return;
      sh.phase = 'passing'; sh.t0 = now(); sh.dir = Math.random() < 0.5 ? 1 : -1;
      PS.ui.showToast(night() ? `🚢 A light far out at sea, low on the horizon to the ${side()}: a ship passing the island. Light a fire (or hold a burning branch) so the lookout sees you!` : `⛵ A sail on the horizon to the ${side()}: a ship passing the island! Light a fire or hold a burning branch so the lookout sees you.`);
      snd('discover');
    } else if (sh.phase === 'passing') {
      if (signalling()) {
        const p = pos(); sh.phase = 'approach'; sh.t0 = now(); sh.from = { x: p.x, z: p.z };
        PS.ui.showToast('⛵ The ship has seen your fire! She alters course for the island and will anchor beyond the reef, off the mouth of the stream.');
        snd('discover');
      } else if (hoursIn(sh) >= PASS_HOURS) {
        nextVisit(sh);
        PS.ui.showToast('⛵ The ship has gone below the horizon. Nobody saw you. Others may pass: keep a fire ready.');
      }
    } else if (sh.phase === 'approach') {
      if (hoursIn(sh) >= APPROACH_HOURS) {
        sh.phase = 'anchored'; sh.t0 = now();
        PS.ui.showToast(`⚓ The ship has anchored beyond the reef, about ${ANCHOR} m off the mouth of the stream. She waits a day. A ship's boat cannot cross the reef: leave your Backpack on the beach (right-click, or Backpack B) and swim out to her.`);
        snd('build');
      }
    } else if (sh.phase === 'anchored') {
      if (hoursIn(sh) >= ANCHOR_HOURS) {
        sh.phase = 'leaving'; sh.t0 = now();
        PS.ui.showToast('⛵ The ship weighs anchor and sails away. Another may pass in about ten days.');
        if (sh.swim) placeOnBeach();
      }
    } else if (sh.phase === 'leaving') {
      if (hoursIn(sh) >= APPROACH_HOURS) nextVisit(sh);
    }
  }

  /** Where the ship is now (x, z), her heading and whether her sails are set. */
  function pos() {
    const g = geo(), sh = S(); if (!sh) return null;
    const hz = (k) => ({ x: g.mx + g.ux * HORIZON + g.tx * k, z: g.mz + g.uz * HORIZON + g.tz * k });
    const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    const smooth = t => t * t * (3 - 2 * t);
    if (sh.phase === 'passing') {
      const t = Math.min(1, hoursIn(sh) / PASS_HOURS), p = hz((t * 2 - 1) * 500 * (sh.dir || 1));
      return { x: p.x, z: p.z, hx: g.tx * (sh.dir || 1), hz: g.tz * (sh.dir || 1), sails: 1 };
    }
    const anchor = { x: g.ax, z: g.az };
    if (sh.phase === 'approach') {
      const t = Math.min(1, hoursIn(sh) / APPROACH_HOURS), from = sh.from || hz(0), p = lerp(from, anchor, smooth(t));
      const dx = anchor.x - from.x, dz = anchor.z - from.z, l = Math.hypot(dx, dz) || 1;
      return { x: p.x, z: p.z, hx: dx / l, hz: dz / l, sails: t < 0.85 ? 1 : (1 - t) / 0.15 };
    }
    if (sh.phase === 'anchored') return { x: anchor.x, z: anchor.z, hx: g.tx, hz: g.tz, sails: 0 };   // lying to her anchor, side on to the beach
    if (sh.phase === 'leaving') {
      const t = Math.min(1, hoursIn(sh) / APPROACH_HOURS), to = hz(-500), p = lerp(anchor, to, smooth(t));
      const dx = to.x - anchor.x, dz = to.z - anchor.z, l = Math.hypot(dx, dz) || 1;
      return { x: p.x, z: p.z, hx: dx / l, hz: dz / l, sails: Math.min(1, t / 0.15) };
    }
    return null;
  }

  /** The nearest dry sand to (x, z): above the tide line and out of the stream. */
  function drySpotNear(x0, z0, maxR = 30) {
    const W = PS.world, dry = (x, z) => W.getTerrainHeight(x, z) >= 0.4 && !W.isInStreamChannel(x, z);
    for (let r = 0; r <= maxR; r += 1.5) for (let a = 0; a < 6.28; a += 0.4) { const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (dry(x, z)) return { x, z }; }
    return null;
  }
  /** The gap in the reef off the stream mouth: every boat leaves and lands here. beach = dry sand beside the mouth, out = just outside the reef. */
  function gap() {
    const g = geo(), side = drySpotNear(g.mx - g.ux * 3 + g.tx * 9, g.mz - g.uz * 3 + g.tz * 9) || { x: g.mx - g.ux * 6, z: g.mz - g.uz * 6 };
    return { mouth: { x: g.mx, z: g.mz }, ux: g.ux, uz: g.uz, beach: side, out: { x: g.mx + g.ux * 80, z: g.mz + g.uz * 80 } };
  }

  /* ---------- Leaving the backpack and swimming ---------- */
  const anchored = () => { const sh = S(); return !!sh && sh.phase === 'anchored'; };
  function nearMouth() { const g = geo(), p = PS.state.get().player; return Math.hypot(p.x - g.mx, p.z - g.mz) <= NEAR_MOUTH; }
  /** Offer "leave the backpack and swim" here? */
  function canLeavePack() { return anchored() && nearMouth() && !(S().swim && PS.state.get().inventory.length === 0); }   // again, if you picked something up after leaving the pack
  /** Deep water is open to you only while the ship waits and you carry nothing. */
  function swimAllowed() { const sh = S(); return !!sh && sh.phase === 'anchored' && !!sh.swim && PS.state.get().inventory.length === 0; }
  function leavePack() {
    const s = PS.state.get(), sh = S();
    if (!anchored()) { snd('deny'); PS.ui.showToast('There is no ship at anchor.'); return; }
    if (!nearMouth()) { snd('deny'); PS.ui.showToast(`Go to the beach at the mouth of the stream first (${Math.round(Math.hypot(s.player.x - geo().mx, s.player.z - geo().mz))} m away): the gap in the reef is there.`); return; }
    const spot = drySpotNear(s.player.x, s.player.z);   // so the sea does not take the pile
    const n = s.inventory.length;
    if (n) {
      if (!spot) { snd('deny'); PS.ui.showToast('No dry sand near enough for your things: step out of the water onto the beach.'); return; }
      if (!s.piles) s.piles = [];
      let pile = s.piles.find(pl => Math.hypot(pl.x - spot.x, pl.z - spot.z) <= 2.4);
      if (!pile) { pile = { id: s.nextPileId || 1, x: spot.x, z: spot.z, items: [] }; s.nextPileId = pile.id + 1; s.piles.push(pile); }
      while (s.inventory.length) if (!PS.state.transferItem('pack', 'pile:' + pile.id, 0, s.inventory[0].qty)) { snd('deny'); PS.ui.showToast('Could not put everything down.'); PS.world.rebuildPiles(); return; }
    }
    PS.state.dropTorch(); PS.state.setHeldSeed(null);
    sh.swim = true; PS.state.saveGame(); PS.world.rebuildPiles(); snd('splash');
    if (PS.ui.closeAllModals) PS.ui.closeAllModals();
    PS.ui.showToast(`🏊 You left everything you carried in a pile on the beach${n ? '' : ' (the Backpack was empty)'}. Now swim out through the gap in the reef to the ship (W). Swimming is tiring: watch your stamina.`);
    PS.ui.updateHUD();
  }

  function placeOnBeach() {
    const s = PS.state.get(), g = geo();
    const b = gap().beach; s.player.x = b.x; s.player.z = b.z;
    if (S()) S().swim = false;
    PS.state.saveGame(); if (PS.world.syncFromState) PS.world.syncFromState();
  }

  /** Every frame: swimming tires you; reach the ship and you are taken aboard. */
  let lastWarn = 0;
  function update(dt) {
    const s = PS.state.get(), sh = s && s.ship; if (!sh || s.dead) { updateModel(dt); return; }
    updateModel(dt);
    if (!sh.swim || document.querySelector('.modal-backdrop.open')) return;
    const depth = PS.world.waterDepthAt(s.player.x, s.player.z);
    if (depth > 1.4) {
      const rate = { easy: 0.12, hard: 0.2, extreme: 0.3 }[s.difficulty] || 0.2;   // stamina per second of swimming
      s.vitals.stamina = Math.max(0, s.vitals.stamina - rate * dt);
      if (s.vitals.stamina < 15 && performance.now() - lastWarn > 6000) { lastWarn = performance.now(); PS.ui.setMiniLog('😮‍💨 Your arms are heavy. Turn back to the beach, or reach the ship quickly.'); }
      if (s.vitals.stamina <= 0) {
        placeOnBeach(); s.vitals.morale = Math.max(0, s.vitals.morale - 15); snd('warn');
        PS.ui.showToast('🌊 Your strength gave out. Gasping, you let the swell carry you back to the beach. Rest, and try again while the ship still waits.');
        return;
      }
    }
    const p = pos(); if (!p || sh.phase !== 'anchored') return;
    // distance to the hull (a line about 26 m long along her heading)
    const dx = s.player.x - p.x, dz = s.player.z - p.z, along = Math.max(-13, Math.min(13, dx * p.hx + dz * p.hz));
    if (Math.hypot(dx - p.hx * along, dz - p.hz * along) < 6) rescue();
  }

  /** Taken aboard; boat = 'raft' | 'canoe' when you came out in your own boat (with your Backpack). */
  function rescue(boat) {
    const s = PS.state.get(), sh = S();
    sh.swim = false; sh.phase = 'leaving'; sh.t0 = now();
    s.rescued = { day: s.day, by: boat ? 'ship_' + boat : 'ship' }; PS.state.saveGame(); snd('discover');
    const craft = boat === 'raft' ? 'raft' : 'canoe';
    const intro = boat ? `You bring the ${craft} alongside. A rope comes down, then hands: they take your Backpack first, then haul you over the rail. ${boat === 'raft' ? 'The raft is cast off and drifts away towards the reef.' : 'The crew hoist your dugout on deck and run their hands over the hollowed-out hull, shaking their heads.'} Someone wraps you in a blanket, someone else holds out a mug of sweet tea.`
      : 'Hands reach down from the side of the ship and haul you over the rail, dripping and shaking. Someone wraps you in a blanket, someone else holds out a mug of sweet tea.';
    const left = boat ? 'What you carried comes with you; everything else you made stays behind on the island.' : 'Everything you made and gathered stays behind on the sand, in a pile at the mouth of the stream.';
    const ids = Object.keys(PS.DATA.PLANTS).filter(id => PS.state.getBotanyStage(id) >= 2).length;
    document.getElementById('awayTitle').textContent = '⛵ Taken aboard';
    document.getElementById('awayBody').innerHTML = `<div class="card"><div class="card-desc" style="color:var(--text);font-size:0.9rem;line-height:1.5;">${intro} The ship is bound for Europe. From her stern you watch the island grow small: the palms, the dark forest, the sleeping volcano, and somewhere on the beach the thin smoke of your last fire.<br><br>
      ${left}<br><br>
      <strong>You survived ${s.day} days.</strong> Species identified: <strong>${ids} / ${Object.keys(PS.DATA.PLANTS).length}</strong> • English words in your notebook: <strong>${PS.notebook.wordCount()}</strong>${PS.story && PS.story.hasDiary() ? ` • Diary pages restored: <strong>${PS.story.pagesDone()} / ${PS.story.PAGES.length}</strong>` : ''}.</div></div>
      <div class="row" style="margin-top:8px;"><button class="btn btn-gold" onclick="PS.ui.closeModal('awayModal');PS.ship.backToIsland()">🏝️ Back to the island (keep playing)</button><button class="btn btn-coral" onclick="PS.ui.closeModal('awayModal');PS.ui.requestNewGame()">✨ New shipwreck</button></div>`;
    PS.ui.openModal('awayModal');
  }
  function backToIsland() { placeOnBeach(); PS.ui.updateHUD(); }

  /* ---------- 3D: a two-masted schooner, about 26 m on deck ---------- */
  let model = null, mats = null, sailGroup = null, furled = null, lantern = null;
  const BASE = {};
  function hullGeometry() {
    // stations from stern (t=0) to bow (t=1): half-beam, sheer (deck height above the waterline), depth below it
    const N = 14, L = 26, pos = [], idx = [];
    const beam = t => 3.1 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.15 + 0.85 * t))), 0.6);   // a square-ish transom aft, a fine bow
    const sheer = t => 1.5 + 0.9 * Math.pow(t, 3) + 0.25 * Math.pow(1 - t, 2);
    const depth = t => 2.4 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) + 0.3;
    const ring = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, z = (t - 0.5) * L, w = Math.max(0.05, beam(t)), h = sheer(t), d = depth(t);
      const sec = [[-w, h], [-w * 0.97, 0.2], [-w * 0.7, -d * 0.6], [0, -d], [w * 0.7, -d * 0.6], [w * 0.97, 0.2], [w, h]];
      ring.push(pos.length / 3); sec.forEach(([x, y]) => pos.push(x, y, z));
    }
    const K = 7;
    for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) {
      const a = ring[i] + k, b = ring[i + 1] + k;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    // transom (stern, i = 0) as a fan
    for (let k = 1; k < K - 1; k++) idx.push(ring[0], ring[0] + k + 1, ring[0] + k);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return { g, sheer, beam, L };
  }
  function sailGeo(pts) {   // flat sail from a list of [x, y] in the mast plane, as a triangle fan
    const pos = []; pts.forEach(([x, y]) => pos.push(0, y, x)); const idx = [];
    for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function buildModel() {
    const scene = PS.world.getScene && PS.world.getScene(); if (!scene) return null;
    const m = (c) => new THREE.MeshLambertMaterial({ color: c, fog: false, side: THREE.DoubleSide });
    // the canvas glows a little in the sun even on its shaded side
    mats = { hull: m(0x2d2a28), deck: m(0x9c7a52), mast: m(0x5b4330), sail: new THREE.MeshLambertMaterial({ color: 0xefe8d8, emissive: 0x3a3730, fog: false, side: THREE.DoubleSide }), stripe: m(0xb9a27a) };
    Object.entries(mats).forEach(([k, v]) => { BASE[k] = v.color.clone(); });
    const g = new THREE.Group(), H = hullGeometry();
    g.add(new THREE.Mesh(H.g, mats.hull));
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 21), mats.deck); deck.rotation.x = -Math.PI / 2; deck.position.set(0, 1.62, 0.5); g.add(deck);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.18, 19), mats.stripe); stripe.position.set(0, 1.25, 0); g.add(stripe);
    const house = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 3.4), mats.deck); house.position.set(0, 2.05, -6); g.add(house);
    const mast = (z, h) => { const ms = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, h, 6), mats.mast); ms.position.set(0, 1.6 + h / 2, z); g.add(ms); };
    mast(4.3, 20); mast(-3.7, 25.2);   // the mainmast carries a topmast for the gaff topsail
    const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7, 6), mats.mast); bowsprit.rotation.x = Math.PI / 2 - 0.2; bowsprit.position.set(0, 2.9, 15.5); g.add(bowsprit);
    // sails set: gaff foresail and mainsail, a topsail, two jibs (in the mast plane x = 0, z along the hull)
    sailGroup = new THREE.Group();
    // [pivot z, swing]: the gaff sails swing out on their booms about their masts (sheeted out on a reach), the jibs stay on their stays
    [[4.3, 0.45, [[4.3, 2.6], [4.3, 18.5], [-2.0, 20.0], [-2.4, 2.8]]], [-3.7, 0.45, [[-3.7, 2.6], [-3.7, 20.5], [-11.0, 22.0], [-12.0, 3.0]]],
     [-3.7, 0.45, [[-3.7, 21.0], [-3.7, 26.5], [-9.6, 22.4]]], [0, 0, [[4.6, 19.5], [18.4, 3.6], [5.0, 3.0]]], [0, 0, [[4.6, 15.0], [13.0, 3.3], [5.2, 3.2]]]]
      .forEach(([zp, swing, pts]) => { const pv = new THREE.Group(); pv.position.z = zp; pv.rotation.y = swing; pv.add(new THREE.Mesh(sailGeo(pts.map(([x, y]) => [x - zp, y])), mats.sail)); sailGroup.add(pv); });
    g.add(sailGroup);
    // sails furled: bundles of canvas on the booms
    furled = new THREE.Group();
    [[4.3, -2.4, 3.0], [-3.7, -12.0, 3.2]].forEach(([z0, z1, y]) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, Math.abs(z0 - z1), 6), mats.sail); f.rotation.x = Math.PI / 2; f.position.set(0, y, (z0 + z1) / 2); furled.add(f); });
    g.add(furled);
    // anchor light: a white lantern in the rigging, seen at night
    lantern = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0c0, fog: false }));
    lantern.position.set(0, 8, 4.5); g.add(lantern);
    g.visible = false; scene.add(g);
    return g;
  }
  let _haze = null;
  const MAXD = 380;   // farther than this the ship is drawn nearer and smaller, so it shows on every graphics level (same size on screen)
  function updateModel(dt) {
    const s = PS.state.get(), p = s && s.ship ? pos() : null;
    if (!model) { if (!p) return; model = buildModel(); if (!model) return; }
    if (!p) { model.visible = false; return; }
    const cam = PS.world.getCamera(), scene = PS.world.getScene(), sea = PS.world.getSeaLevel();
    const t = performance.now() / 1000, dx = p.x - cam.position.x, dz = p.z - cam.position.z, y = sea - 0.15, dy = y - cam.position.y, D = Math.hypot(dx, dy, dz);
    const k = D > MAXD ? MAXD / D : 1;
    model.visible = true;
    model.position.set(cam.position.x + dx * k, cam.position.y + dy * k, cam.position.z + dz * k);
    model.scale.setScalar(k);
    model.rotation.set(Math.sin(t * 0.7) * 0.025, Math.atan2(p.hx, p.hz), Math.sin(t * 0.9 + 1) * 0.035, 'YXZ');
    sailGroup.visible = p.sails > 0.5; furled.visible = !sailGroup.visible;
    // atmospheric haze: the ship fades toward the fog colour with distance, but a far sail never vanishes completely
    const fog = scene.fog, dens = fog && fog.density ? fog.density : 0.0031, hz = Math.min(0.8, 1 - Math.exp(-Math.pow(dens * D, 2)));
    const lit = night() ? 0.25 : 1;
    if (!_haze) _haze = new THREE.Color();
    Object.keys(mats).forEach(n => { _haze.copy(BASE[n]).multiplyScalar(lit); if (fog) _haze.lerp(fog.color, hz); mats[n].color.copy(_haze); });
    mats.sail.emissive.setHex(night() ? 0x000000 : 0x3a3730);
    lantern.visible = night();
    lantern.scale.setScalar(Math.max(1, D / 60));
  }

  /** For tests and the F1 advice. */
  function status() { const sh = S(); return sh ? { phase: sh.phase, next: sh.next, swim: !!sh.swim, pos: pos(), anchor: { x: geo().ax, z: geo().az }, mouth: { x: geo().mx, z: geo().mz } } : null; }

  return { tick, update, pos, status, canLeavePack, leavePack, swimAllowed, backToIsland, rescue, waiting: anchored, gap, drySpotNear, ANCHOR, FIRST_DAY };
})();
