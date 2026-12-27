/* ============================================================================
   js/world3d.js — Hybrid 3D Island, Shadows, Clutter, Waves, Wildlife & Ghost Build
   ============================================================================ */
window.PS = window.PS || {};

PS.world = (function () {
  let scene, camera, renderer, raycaster;
  let sunLight, hemiLight, fireLight;
  let surfRing2 = null;
  const waterWx = { rain: 0, wind: 0.18 };
  let waterMesh, waterBaseY, surfRing, streamMesh, rainSystem;
  const basaltSpots = [];   // loose-basalt heaps on the lava field
  let jungleGiants = [];   // rainforest trees {x, z, y, h, s}: one in three has low dead branches, one in three low leafy branches

  const worldEntries = [];
  const rayTargets = [];
  const builtMeshes = [];
  const staticColliders = [];
  const structColliders = [];
  const pileMeshes = [], pileBadges = [];
  const badgeTex = {}, siteBadges = [];
  /** Floating round badge (piles, building sites): an SVG icon drawn onto a canvas texture (loads once, async). */
  function getBadgeTexture(icon) {
    if (badgeTex[icon]) return badgeTex[icon];
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const tex = badgeTex[icon] = new THREE.CanvasTexture(c);
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,248,225,0.92)'; g.strokeStyle = 'rgba(42,33,24,0.9)'; g.lineWidth = 5;
    g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill(); g.stroke();
    tex.needsUpdate = true;
    if (PS.icons) {
      const svg = PS.icons.html(icon, 96).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
      const img = new Image();
      img.onload = () => { g.drawImage(img, 16, 14, 96, 96); tex.needsUpdate = true; };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    return tex;
  }
  const getPileBadgeTexture = () => getBadgeTexture('pile');
  /* Fibre plants carry a floating rope badge so the first cordage is easy to find. */
  const fibreBadges = []; let fibreBadgeTex = null;
  function getFibreBadgeTexture() {
    if (fibreBadgeTex) return fibreBadgeTex;
    const c = document.createElement('canvas'); c.width = c.height = 128; fibreBadgeTex = new THREE.CanvasTexture(c);
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,243,214,0.95)'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
    g.setLineDash([10, 7]); g.lineWidth = 7; g.strokeStyle = '#c47a0a'; g.stroke(); g.setLineDash([]);
    fibreBadgeTex.needsUpdate = true;
    if (PS.icons) {
      const svg = PS.icons.html('cordage', 84).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
      const img = new Image();
      img.onload = () => { g.drawImage(img, 22, 20, 84, 84); fibreBadgeTex.needsUpdate = true; };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    return fibreBadgeTex;
  }

  let petTortoiseEntry = null, targetOverride = null;
  const geckoPool = [], ratPool = [], batPool = [], spiderPool = [];   // batPool: the flying-fox colony   // pooled fauna: geckos under shelter roofs, rats at ground piles
  let lyingAt = null;                   // index of the shelter the player lies in, or null
  /** Underside of a shelter roof in the shelter's own frame: lean-to roof slopes from the ridge (y 1.9, z 1.0) to the ground (z -1.4);
      the hut's pyramid roof face toward -z rises from (y 2.35, z -2.3) to the apex (y 4.05, z 0). */
  /** Lie down in a shelter (index into built) or get up (null). Lying lowers the eye to 45 cm and lets you look straight up. */
  function setLying(idx) {
    const was = lyingAt; lyingAt = idx;
    if (idx == null && was != null && PS.ui) PS.ui.setMiniLog('You get up.');
  }
  /* ---- Explored ground for the map: 8 m cells, kept in the save as "ix,iz" keys ---- */
  const EXP_CELL = 8;
  let expLast = '';
  function markExplored(x, z, r) {
    const s = PS.state.get(); if (!s.explored) s.explored = {};
    const ix0 = Math.floor((x - r) / EXP_CELL), ix1 = Math.floor((x + r) / EXP_CELL), iz0 = Math.floor((z - r) / EXP_CELL), iz1 = Math.floor((z + r) / EXP_CELL);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      if (Math.hypot((ix + 0.5) * EXP_CELL - x, (iz + 0.5) * EXP_CELL - z) <= r) s.explored[ix + ',' + iz] = 1;
    }
  }
  /** How far you see from here: 30 m in the forest, more from open or high ground. */
  function sightRadius(x, z) {
    const b = getBiomeAt(x, z), h = getTerrainHeight(x, z);
    return Math.min(90, (b === 'forest' ? 30 : 42) + Math.max(0, h) * 1.6);
  }
  function updateExplored() {
    const s = PS.state.get(); if (!s) return;
    if (!s.explored) {   // a save from before the map filled in: what you have built and dropped was clearly visited
      s.explored = {};
      s.built.forEach(b => markExplored(b.x, b.z, 30)); (s.piles || []).forEach(p => markExplored(p.x, p.z, 20));
    }
    const key = Math.floor(s.player.x / 4) + ',' + Math.floor(s.player.z / 4);
    if (key === expLast) return; expLast = key;
    markExplored(s.player.x, s.player.z, sightRadius(s.player.x, s.player.z));
  }
  /** 0..1: how explored a point is, blended between cell centres so the map edge is soft. */
  function exploredAt(x, z) {
    const e = PS.state.get().explored; if (!e) return 1;
    const fx = x / EXP_CELL - 0.5, fz = z / EXP_CELL - 0.5, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    const v = (a, b) => e[a + ',' + b] ? 1 : 0;
    return (v(ix, iz) * (1 - tx) + v(ix + 1, iz) * tx) * (1 - tz) + (v(ix, iz + 1) * (1 - tx) + v(ix + 1, iz + 1) * tx) * tz;
  }
  /** A wall spot for the gecko in the shelter's own frame, belly toward +x: the inner face of the hut's right-hand wall
      (behind the bed side, clear of the window), or the inner side of the lean-to's right-hand forked post. */
  function wallSpot(b, u) {
    if ((b.tier || 1) >= 2) return { x: 1.38, y: 1.25 + u * 0.6, z: -0.95 + u * 0.4 };
    return { x: 1.25, y: 0.85 + u * 0.6, z: 1.0 };
  }
  function roofSpot(b, u) {   // u in 0..1 moves the gecko a little along the roof
    if ((b.tier || 1) >= 2) { const z = -1.0 + u * 0.6; return { x: 0.35 - u * 0.5, y: 2.35 + 1.7 * (1 + z / 2.3) - 0.07, z, slope: Math.atan2(1.7, 2.3) }; }
    const z = 0.05 + u * 0.45; return { x: 0.3 - u * 0.45, y: 1.9 * (1 - (1.0 - z) / 2.4) - 0.06, z, slope: Math.atan2(1.9, 2.4) };
  }
  /** Tamed animals (rats, geckos) live at the camp; their node ids are kept in the save. */
  const isPet = e => { const st = PS.state.get(); return !!(st && st.pets && st.pets.tamed.some(t => t.nodeId === e.nodeId)); };
  let slopeFactor = 1, lastGrade = 0, steepWarnAt = 0, torchLight = null;
  /* Dense lawn that follows the player: tufts on a fixed 1.1 m grid (jittered), refilled within 30 m when the player has moved 8 m. */
  /** Broad patches in the grass: some places lusher and darker, others drier and yellower. */
  function grassPatch(c, x, z) {
    const a = Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2.3) * Math.sin(z * 0.13 + Math.sin(x * 0.05) * 1.7);
    if (a > 0) { c.r *= 1 + a * 0.22; c.g *= 1 - a * 0.02; c.b *= 1 - a * 0.1; } else { c.r *= 1 + a * 0.2; c.g *= 1 + a * 0.12; c.b *= 1 + a * 0.04; }
    return c;
  }
  const NEAR_GRASS_MAX = 7000; let nearGrass = null, nearGrassAt = null;
  function refreshNearGrass(px, pz) {
    if (!nearGrass) return;
    const dummy = new THREE.Object3D(), tint = new THREE.Color(), cell = 1.1, R = 30; let n = 0;
    const st = PS.state.get(), clear = st ? st.built.filter(b => Math.hypot(b.x - px, b.z - pz) < R + 4).map(b => ({ x: b.x, z: b.z, r: b.type === 'shelter' ? (b.tier >= 2 ? 2.6 : 2.2) : b.type === 'campfire' ? 1.9 : 1.4 })) : [];
    const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let gx = Math.floor((px - R) / cell); gx <= Math.ceil((px + R) / cell) && n < NEAR_GRASS_MAX; gx++) {
      for (let gz = Math.floor((pz - R) / cell); gz <= Math.ceil((pz + R) / cell) && n < NEAR_GRASS_MAX; gz++) {
        const x = (gx + h(gx, gz)) * cell, z = (gz + h(gz, gx)) * cell;
        if ((x - px) * (x - px) + (z - pz) * (z - pz) > R * R) continue;
        const b = getBiomeAt(x, z); if (b !== 'clearing' && b !== 'forest' && b !== 'stream') continue;
        const y = getTerrainHeight(x, z); if (y < 0.65 || y > 9 || isInStreamChannel(x, z) || isJungle(x, z)) continue;
        if (clear.some(c => Math.hypot(x - c.x, z - c.z) < c.r)) continue;   // no grass inside the fire ring or the hut
        const r = h(gx * 3.1, gz * 1.7), sc = 0.7 + r * 0.8;
        dummy.position.set(x, y - 0.02, z); dummy.rotation.set(0, r * 6.28, 0); dummy.scale.set(sc, sc * (0.8 + h(gz, gx * 2) * 0.5), sc); dummy.updateMatrix();
        nearGrass.setMatrixAt(n, dummy.matrix); tint.setRGB(0.85 + r * 0.25, 0.9 + h(gx, gz * 5) * 0.2, 0.75 + r * 0.2); grassPatch(tint, dummy.position.x, dummy.position.z); nearGrass.setColorAt(n, tint); n++;
      }
    }
    nearGrass.count = n; nearGrass.instanceMatrix.needsUpdate = true; if (nearGrass.instanceColor) nearGrass.instanceColor.needsUpdate = true;
    nearGrassAt = { x: px, z: pz };
  }
  const ventFx = [];

  /* ---------- Scattered things (grass, rainforest, stones, corals) in squares, each drawn only when in view ---------- */
  const patches = [];   // { mesh, x, z, r, full, far, lite, liteAt }
  /** Split one big instanced mesh into squares of the given size and add them to the scene. Three.js never hides an instanced mesh
      by itself: undivided, the whole island was drawn every frame, and once more into the shadow map.
      opt: far = not drawn beyond this distance (m); lite + liteAt = a simpler shape used beyond liteAt. */
  function scatter(mesh, cell, opt = {}) {
    const g = mesh.geometry, M = new THREE.Matrix4(), cells = new Map(), c = new THREE.Vector3(), sc = new THREE.Vector3(), A = mesh.instanceMatrix.array, C = mesh.instanceColor && mesh.instanceColor.array;
    if (!g.boundingSphere) g.computeBoundingSphere();
    for (let i = 0; i < mesh.count; i++) { const k = Math.floor(A[i * 16 + 12] / cell) + ',' + Math.floor(A[i * 16 + 14] / cell); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
    const part = (geo, ids, mtx, col, sphere) => {   // the shape's buffers are shared, only the bounds are the square's own
      const q = new THREE.BufferGeometry(); Object.keys(geo.attributes).forEach(k => q.setAttribute(k, geo.attributes[k])); if (geo.index) q.setIndex(geo.index); q.boundingSphere = sphere;
      const m = new THREE.InstancedMesh(q, mesh.material, ids.length); m.instanceMatrix = mtx; if (col) m.instanceColor = col;
      m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; if (mesh.customDepthMaterial) m.customDepthMaterial = mesh.customDepthMaterial;
      m.frustumCulled = true; m.matrixAutoUpdate = false; scene.add(m); return m;
    };
    cells.forEach(ids => {
      const a = new Float32Array(ids.length * 16), col = C && new Float32Array(ids.length * 3), box = new THREE.Box3();
      ids.forEach((id, n) => {
        a.set(A.subarray(id * 16, id * 16 + 16), n * 16); if (col) col.set(C.subarray(id * 3, id * 3 + 3), n * 3);
        M.fromArray(A, id * 16); const r = g.boundingSphere.radius * M.getMaxScaleOnAxis() + 0.4; c.copy(g.boundingSphere.center).applyMatrix4(M); sc.set(r, r, r);
        box.expandByPoint(c.clone().add(sc)); box.expandByPoint(c.sub(sc));
      });
      const sp = box.getBoundingSphere(new THREE.Sphere()), mtx = new THREE.InstancedBufferAttribute(a, 16), ca = col && new THREE.InstancedBufferAttribute(col, 3);
      const m = part(g, ids, mtx, ca, sp), p = { mesh: m, x: sp.center.x, z: sp.center.z, r: sp.radius, far: opt.far || Infinity, liteAt: opt.liteAt || 0 };
      if (opt.lite) { p.lite = part(opt.lite, ids, mtx, ca, sp); p.lite.visible = false; }
      patches.push(p);
    });
  }
  /* What is too small to see at a distance is left out: by layer, because .visible belongs to the rules (picked, felled, asleep). */
  const DETAIL = { fruit: 95, herb: 170, small: 140, fauna: 90, flowers: 150 };   // metres at quality High
  let detailAt = null, detailK = 1, shadowTick = false;
  function listDetail(e) {   // [ [meshes, distance], ... ] of one object
    const out = [], take = (o, far, skip) => { const l = []; o.traverse(q => { if (q.isMesh && !(skip && skip.has(q))) l.push(q); }); if (l.length) out.push([l, far]); return l; };
    if (e.kind === 'plant') {
      const seen = new Set(); (e.fruitMeshes || []).forEach(f => take(f, DETAIL.fruit).forEach(q => seen.add(q)));
      if (e.visual.userData.flowers) take(e.visual.userData.flowers, DETAIL.flowers).forEach(q => seen.add(q));
      if (e.isHerb3D) take(e.visual, DETAIL.herb, seen);
    } else if (e.kind === 'fauna') take(e.visual, DETAIL.fauna);
    else if (e.kind === 'resource' && !PS.DATA.FELL_INFO[e.id] && e.id !== 'rattan') take(e.visual, DETAIL.small);
    return out;
  }
  function updateDetail(px, pz) {
    if (detailAt && Math.abs(detailAt.x - px) < 3 && Math.abs(detailAt.z - pz) < 3 && detailAt.k === detailK && performance.now() - detailAt.t < 1500) return;
    detailAt = { x: px, z: pz, k: detailK, t: performance.now() };
    patches.forEach(p => {
      const d = Math.max(0, Math.hypot(p.x - px, p.z - pz) - p.r), on = d < p.far * detailK, lite = !!p.lite && d > p.liteAt * detailK;
      p.mesh.visible = on && !lite; if (p.lite) p.lite.visible = on && lite;
    });
    worldEntries.forEach(e => {
      if (!e.detail) e.detail = listDetail(e);
      const fauna = e.kind === 'fauna', d = Math.hypot((fauna ? e.curX : e.basePos.x) - px, (fauna ? e.curZ : e.basePos.z) - pz);
      e.detail.forEach(q => { const near = d < q[1] * detailK; if (q[2] !== near) { q[2] = near; q[0].forEach(m => m.layers.set(near ? 0 : 1)); } });
    });
  }
  /** Boulders and walls never move: those in one 60 m square become one mesh per kind of stone. */
  const stones = [];
  function bakeStones() {
    const cells = {}; stones.forEach(m => { const k = Math.floor(m.position.x / 60) + ',' + Math.floor(m.position.z / 60); (cells[k] = cells[k] || new THREE.Group()).add(m); });
    Object.values(cells).forEach(g => { bake(g); scene.add(g); }); stones.length = 0;
  }
  let currentTarget = null;
  let currentTargetDist = 0;

  let ghostType = null, ghostGroup = null, ghostRotY = 0, ghostValid = false, ghostReason = '';
  let ghostPos = { x: 0, y: 0, z: 0 };

  // Split into modules (loaded before this file): terrain, models, structures3d, sky
  const { WS, STREAM_Z0, STREAM_Z1, VOLC, VENTS, BROOK, sstep, brookMeander, brookCenter, brookWidth, brookDepth, brookG, brookBn, brookBed, brookPoolCenter, brookLocal, brookCarve, isInBrookPool, isInBrook, brookSurfaceY, STREAM_ZEND, FORDS, SP, streamT, fordAt, streamProfile, streamSurface, streamCarve, streamDepthAt, isNearSea, streamHasWater, getFords, TIDE_PERIOD, SPRING_PERIOD, TIDE_T0, HIGH_WATER, tideCache, tideAt, gameMinutes, getTideInfo, getSeaLevel, nHash, vnoise, fbm, I2, island2Height, RUIN, crateSpots, isOnIsland2, isInSpring, isInGarden2, landingPoint, coastRadiusAt, getStreamCenterU, streamPoint, streamAt, streamMouth, volcPoint, toWorld, PLAN, volcanoConeHeight, getVolcanoHeight, lavaFactor, isLavaField, OBSIDIAN, isObsidianFlow, isJungle, isOnVolcano, getTerrainHeight, getSmoothHeight, getNaturalHeight, getLayoutHeight, getTerrainSlope, getBiomeAt, isInStreamChannel } = PS.terrain;
  const { rockGeoCache, rockGeo, rockMesh, blobGeoCache, blobGeo, mergeGeos, bake, grassFarGeo, crownGeos, leafShadow, frondGeo, fernGeoCache, fernGeo, grassTuftGeo, windUniform, addWind, fruitMatCache, fMat, stalkMat, hangStalk, makeFruit, herbMatCache, herbMat, createHerb3D, createFauna3D, createHybridTree3D } = PS.models;
  const { HUT_SITE_OFFSET, pileGeo, pileMats, fireFlames, getPileGeo, getPileMat, pileTokenKind, createStructureMeshGroup } = PS.structures3d;
  // Fish live only where there is visible water: the shallow reef or inside the stream's water surface.
  const brookFx = { falls: [], foam: [], water: [], sheets: [], spray: [] };
  let WATER_CLEAR, WATER_MUD, WATER_POOL;   // created on first use (THREE loads after this file)
  /** Raise or lower the water and tint it brown in a flood; thin the waterfalls in a dry spell. */
  function applyStreamLevel(lv) {
    if (!WATER_CLEAR) { WATER_CLEAR = new THREE.Color(0x38b6dc); WATER_MUD = new THREE.Color(0x9a7f55); WATER_POOL = new THREE.Color(0x2f9fc8); }
    const wy = lv > 0 ? lv * 0.5 : lv * 0.45, mud = Math.max(0, lv) * 0.85;   // low water: the sandy lower stream runs dry
    if (streamMesh) { streamMesh.position.y = wy; streamMesh.material.color.copy(WATER_CLEAR).lerp(WATER_MUD, mud); }
    brookFx.water.forEach((m, i) => { m.position.y = m.userData.y0 + wy * 0.8; m.material.color.copy(i ? WATER_POOL : WATER_CLEAR).lerp(WATER_MUD, mud); });
    brookFx.sheets.forEach(m => { m.scale.x = Math.max(0.35, 1 + lv * 0.6); m.material.opacity = lv < 0 ? 0.92 + lv * 0.4 : 0.92; m.material.color.setRGB(1, 1, 1).lerp(WATER_MUD, mud * 0.6); });
    brookFx.foam.forEach(m => { m.visible = lv > -0.6; }); brookFx.sprayK = lv > -0.6 ? Math.min(1.4, 1 + lv * 0.4) : 0;
  }
  /** Piles close enough to the stream or the brook to be swept away in a flood. */
  function isNearStream(x, z, margin) {
    const q = streamAt(x, z);
    return (q.v > STREAM_Z0 - 2 && q.v < STREAM_ZEND && Math.abs(q.lat) < getStreamHalfWidth(q.v) + margin) || isInBrook(x, z, margin);
  }
  /** A storm throws one standing tree (preferably within 70 m of the player); its windfall fruit goes to a pile beside it. */
  function uprootRandomTree() {
    const s = PS.state.get();
    const cands = worldEntries.filter(e => PS.DATA.FELL_INFO[e.id] && ((e.kind === 'plant' && e.isTree3D && !e.isHerb3D) || (e.kind === 'resource' && ['resin', 'chonta', 'spiny_root'].includes(e.id))) && !getFelledState(e.nodeId));
    if (!cands.length) return null;
    const near = cands.filter(e => Math.hypot(e.basePos.x - s.player.x, e.basePos.z - s.player.z) < 70), pool = near.length ? near : cands;
    const e = pool[Math.floor(Math.random() * pool.length)], fi = PS.DATA.FELL_INFO[e.id];
    if (!s.felled) s.felled = {}; if (!s.uprooted) s.uprooted = {};
    const hadFruit = e.kind === 'plant' && !PS.state.isNodeDepleted(e.nodeId);
    s.felled[e.nodeId] = 'down'; s.uprooted[e.nodeId] = true;
    PS.state.depleteNode(e.nodeId, 1e6);   // torn out with its roots: it never grows back nor sprouts
    let fruit = 0;
    if (hadFruit) { fruit = 2 + Math.floor(Math.random() * 2); PS.state.addToPileAt(e.basePos.x + 2.2, e.basePos.z + 1.2, e.id, fruit); }
    refreshNodeStates();
    return { id: e.id, x: e.basePos.x, z: e.basePos.z, fruit, name: e.kind === 'plant' ? PS.state.getDisplayName(e.id) : e.name };
  }
  let brookFallTex = null;
  function getFallTexture() {
    if (brookFallTex) return brookFallTex;
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    // falling water: thin translucent sheet, white streaks of air-filled water, edges that fray into spray
    g.fillStyle = 'rgba(200,225,235,0.28)'; g.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * 64, w = 0.8 + Math.random() * 2.2, y = Math.random() * 128, h = 10 + Math.random() * 46;
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${0.35 + Math.random() * 0.55})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x, y, w, h); if (y + h > 128) g.fillRect(x, y - 128, w, h);
    }
    const edge = g.createLinearGradient(0, 0, 64, 0); edge.addColorStop(0, 'rgba(0,0,0,1)'); edge.addColorStop(0.18, 'rgba(0,0,0,0)'); edge.addColorStop(0.82, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = edge; g.fillRect(0, 0, 64, 128); g.globalCompositeOperation = 'source-over';
    brookFallTex = new THREE.CanvasTexture(c); brookFallTex.wrapS = brookFallTex.wrapT = THREE.RepeatWrapping; return brookFallTex;
  }
  /** Water ribbon of the brook (its vertical steps are the waterfalls), white falling sheets with foam, the round plunge pool and rocks. */
  function buildBrook() {
    const B = BROOK; brookG(0);
    const ss = []; for (let s = -2; s <= B.len; s += 0.5) ss.push(s);
    [B.W1 - B.T, B.W1, B.W2 - B.T, B.W2].forEach(w => ss.push(w - 0.03, w + 0.03)); ss.sort((a, b) => a - b);
    const v = [], idx = [], pc = brookPoolCenter(), inPool = (x, z) => Math.hypot(x - pc.x, z - pc.z) < B.PR - 0.25;
    ss.forEach((s, i) => {
      const sc = Math.max(0, s), c = brookCenter(sc), hw = brookWidth(sc) * 0.85 * (s < 0 ? 1 + s / 2.6 : 1), y = brookBed(sc) + 0.4;
      const cx = c.x + B.ux * Math.min(0, s), cz = c.z + B.uz * Math.min(0, s);
      v.push(cx - B.nx * hw, y, cz - B.nz * hw, cx + B.nx * hw, y, cz + B.nz * hw);
      if (i > 0 && !inPool(cx, cz)) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }   // no second sheet of water over the pool
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    // where each waterfall lands: rings, churning foam and spray spread from there
    const impacts = [B.W1, B.W2].map(w => { const c = brookCenter(w); return new THREE.Vector3(c.x + B.ux * 1.1, c.z + B.uz * 1.1, Math.max(0.8, brookWidth(w) * 0.75)); });
    const flowDir = new THREE.Vector2(B.ux, B.uz).normalize().multiplyScalar(0.9);
    const waterMat = PS.water.makeMaterial({ mode: 'flow', flow: flowDir, impacts, alpha: 0.82, phong: { color: 0x38b6dc } });
    const ribbon = new THREE.Mesh(geo, waterMat); scene.add(ribbon); ribbon.userData.y0 = 0; brookFx.water.push(ribbon);
    const poolGeo = new THREE.CircleGeometry(B.PR + 0.3, 72), pp = poolGeo.attributes.position;
    for (let i = 1; i < pp.count; i++) { const a = Math.atan2(pp.getY(i), pp.getX(i)), k = 1 + 0.07 * Math.sin(3 * a + 1) + 0.045 * Math.sin(7 * a) + 0.025 * Math.sin(13 * a + 2); pp.setXY(i, pp.getX(i) * k, pp.getY(i) * k); }   // an uneven shore
    const pool = new THREE.Mesh(poolGeo, PS.water.makeMaterial({ mode: 'pool', flow: flowDir.clone().multiplyScalar(0.3), impacts, alpha: 0.86, phong: { color: 0x2f9fc8 } }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(pc.x, B.P + 0.01, pc.z); scene.add(pool); pool.userData.y0 = B.P + 0.01; brookFx.water.push(pool);
    const rockM = new THREE.MeshLambertMaterial({ color: 0x55555a }), foamM = new THREE.MeshLambertMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.8 });
    [B.W1, B.W2].forEach((w, k) => {
      const c = brookCenter(w), top = brookBed(w - 0.05) + 0.4, bot = brookBed(w + 0.05) + 0.4, hgt = top - bot, wd = brookWidth(w) * 1.5;
      const tex = getFallTexture().clone(); tex.needsUpdate = true; tex.repeat.set(1, Math.max(1, hgt / 3)); tex.wrapS = THREE.ClampToEdgeWrapping;
      const fallGeo = new THREE.PlaneGeometry(wd, hgt, 14, 20), fp = fallGeo.attributes.position;
      for (let i = 0; i < fp.count; i++) {   // the water arcs out over the lip, spreads as it falls and has ragged sides
        const u = fp.getX(i) / wd * 2, t = fp.getY(i) / hgt + 0.5;
        fp.setXYZ(i, fp.getX(i) * (1.02 - 0.3 * t + 0.05 * Math.sin(t * 17 + u * 2) * u * u), fp.getY(i), (1 - t * t) * 0.55 + (1 - u * u) * 0.18 + 0.04 * Math.sin(u * 9 + t * 6));
      }
      fallGeo.computeVertexNormals();
      const sheet = new THREE.Mesh(fallGeo, new THREE.MeshLambertMaterial({ map: tex, emissive: 0x6a8a96, emissiveMap: tex, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }));
      sheet.position.set(c.x + B.ux * 0.12, bot + hgt / 2, c.z + B.uz * 0.12); sheet.rotation.y = Math.atan2(B.ux, B.uz); scene.add(sheet);
      brookFx.falls.push(tex); brookFx.sheets.push(sheet);
      brookFx.spray.push(PS.water.makeSpray(scene, c.x + B.ux * 1.0, bot + 0.1, c.z + B.uz * 1.0, wd));   // mist where the water lands; foam and rings are in the water shader
      for (let r = 0; r < 4; r++) {   // boulders on both sides of the lip
        const sd = r < 2 ? -1 : 1, rk = rockMesh(rockM, 0.7 + (r % 2) * 0.4, r + k * 3);
        const off = brookWidth(w) * 0.9 + 0.5 + (r % 2) * 0.9, along = -0.6 - (r % 2) * 1.2;
        const rx = c.x + B.nx * sd * off + B.ux * along, rz = c.z + B.nz * sd * off + B.uz * along; let ry = 999;
        for (let i = 0; i < 9; i++) ry = Math.min(ry, getTerrainHeight(rx + (i % 3 - 1) * 1.3, rz + (Math.floor(i / 3) - 1) * 1.3));   // on the cliff it rests at the lowest ground under it, not in the air
        rk.position.set(rx, ry + 0.3, rz);
        rk.castShadow = true; scene.add(rk);
      }
    });
    {   // wet stones along both banks and round the pool, so the water has no ruled edge (own generator: the world's stays untouched)
      let sd = 8191; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647, spots = [];
      for (let s = 0; s <= B.len; s += 0.55) [-1, 1].forEach(side => {
        const c = brookCenter(s), off = brookWidth(s) * 0.85 + (R() - 0.35) * 0.35, x = c.x + B.nx * side * off + B.ux * (R() - 0.5) * 0.4, z = c.z + B.nz * side * off + B.uz * (R() - 0.5) * 0.4;
        if (!inPool(x, z) && Math.abs(s - B.W1) > 0.7 && Math.abs(s - B.W2) > 0.7 && R() < 0.8) spots.push([x, z, 0.12 + R() * R() * 0.34, brookBed(s) + 0.4]);
      });
      for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2 + R() * 0.05, d = B.PR + 0.22 + R() * 0.3; const dx = Math.cos(a) * d, dz = Math.sin(a) * d, outflow = dx * B.ux + dz * B.uz > 0 && Math.abs(dx * B.nx + dz * B.nz) < 1.3;   // leave the way out open
        if (!outflow && R() < 0.85) spots.push([pc.x + Math.cos(a) * d, pc.z + Math.sin(a) * d, 0.14 + R() * R() * 0.42, B.P]); }
      const stones = new THREE.InstancedMesh(rockGeo(3, true), rockM, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      spots.forEach(([x, z, r, water], i) => { q.setFromEuler(e.set((R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5)); m.compose(new THREE.Vector3(x, Math.max(getTerrainHeight(x, z), water - r * 0.1) + r * 0.08, z), q, new THREE.Vector3(r * (0.8 + R() * 0.5), r * 0.6, r)); stones.setMatrixAt(i, m); });
      stones.receiveShadow = true; scene.add(stones);
    }
    for (let r = 0; r < 5; r++) {   // rocks around the spring
      const a = r * 1.3 + 0.4, x = B.x0 - B.ux * 1.5 + Math.cos(a) * 2.4, z = B.z0 - B.uz * 1.5 + Math.sin(a) * 2.4;
      const rk = rockMesh(rockM, 0.5 + (r % 3) * 0.25, r + 7); rk.position.set(x, getTerrainHeight(x, z) + 0.15, z); rk.castShadow = true; scene.add(rk);
    }
  }
  function getBrookPath() { const out = []; for (let s = 0; s <= BROOK.len; s += 4) out.push(brookCenter(s)); return out; }
  function getBrookFalls() { const a = brookCenter(BROOK.W1), b = brookCenter(BROOK.W2), p = brookPoolCenter(); return [{ x: a.x, z: a.z }, { x: b.x, z: b.z }, { x: p.x, z: p.z, pool: true }]; }

  /** Shade where you stand: open sun, one tree, a grove, a roof, or the rainforest; plus whether water is near. */
  let climCache = null;
  function getMicroclimate(x, z) {
    const now = performance.now();
    if (climCache && Math.abs(climCache.x - x) < 0.8 && Math.abs(climCache.z - z) < 0.8 && now - climCache.t < 3000) return climCache.v;
    let zone = 'open';
    if (isJungle(x, z)) zone = 'rainforest';
    else {
      let n = 0;
      worldEntries.forEach(e => {
        const tree = (e.kind === 'plant' && e.isTree3D && !e.isHerb3D) || (e.kind === 'resource' && (e.id === 'resin' || e.id === 'chonta' || e.id === 'spiny_root'));
        if (!tree || getFelledState(e.nodeId)) return;
        const d = Math.hypot(e.basePos.x - x, e.basePos.z - z);
        if (d < 3.5) n += 1; else if (d < 7) n += 0.5;
      });
      const st = PS.state.get();
      if (st) st.built.forEach(b => {   // a tree or palm grown in a planting pit shades like a wild one
        const p = b.type === 'garden' && b.pit && b.plantId && PS.DATA.PLANTS[b.plantId];
        if (!p || !p.tree3D || !(b.established || b.ready)) return;
        const d = Math.hypot(b.x - x, b.z - z);
        if (d < 3.5) n += 1; else if (d < 7) n += 0.5;
      });
      const sh = st && st.built.find(b => b.type === 'shelter' && Math.hypot(b.x - x, b.z - z) < (b.tier >= 2 ? 2.4 : 2.0));
      zone = sh ? (sh.tier >= 2 ? (sh.plastered ? 'hutClay' : 'hut') : 'leanto') : n >= 2 ? 'grove' : n >= 1 ? 'tree' : 'open';
    }
    const v = { zone, nearWater: getBiomeAt(x, z) === 'stream' };
    climCache = { x, z, t: now, v }; return v;
  }

  function getStreamHalfWidth(v) { return streamProfile(v).hw; }
  function isInMainStreamWater(x, z) {
    const q = streamAt(x, z); if (q.v < STREAM_Z0 || q.v > STREAM_ZEND) return false;
    const P = streamProfile(q.v); return Math.abs(q.lat) < P.hw * 0.92 && P.S > getSeaLevel() - 0.05;
  }
  function isInStreamWater(x, z) { return isInMainStreamWater(x, z) || isInBrook(x, z) || isInSpring(x, z); }
  /** How deep the water is where you stand (sea, stream, brook or its pool), in metres; 0 on dry ground. */
  function waterDepthAt(x, z) {
    let d = Math.max(0, getSeaLevel() - getTerrainHeight(x, z));
    if (isInMainStreamWater(x, z)) d = Math.max(d, streamDepthAt(x, z) + Math.max(0, (PS.state.get().streamLevel || 0) * 0.5));
    else if (isInBrookPool(x, z)) d = Math.max(d, 0.6);
    else if (isInBrook(x, z) || isInSpring(x, z)) d = Math.max(d, 0.2);
    return d;
  }
  /** Wading is slow: ankle-deep water about three quarters of your pace, knee-deep about half, thigh-deep about a third. */
  function wadeFactor(depth) { return depth < 0.03 ? 1 : Math.max(0.33, 0.8 - depth * 0.58); }
  function isFishWater(x, z) {
    if (isInMainStreamWater(x, z) || isInBrookPool(x, z, 0.8)) return true;   // in the mountain brook fish live only in the pool under the waterfall
    const h = getTerrainHeight(x, z);
    return h < getSeaLevel() - 0.1 && h > -1.2 && !isInStreamChannel(x, z);
  }
  function isLandForFauna(x, z) { const h = getTerrainHeight(x, z); return h > 0.42 && h < 9.0 && !isInStreamChannel(x, z); }
  function getFishSurfaceY(x, z) {
    if (isInBrookPool(x, z, 1)) return BROOK.P;
    if (isInMainStreamWater(x, z)) return Math.max(getSeaLevel(), streamSurface(streamAt(x, z).v) + (streamMesh ? streamMesh.position.y : 0));
    return getSeaLevel();
  }

  /** Ground: sandy grain or leaf litter by the `veg` attribute; a second, much larger reading of the grain hides the tiling. */
  let groundMat = null;
  function groundMaterial() {
    if (groundMat) return groundMat;
    const litter = PS.tex.getLitterTexture();
    groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: PS.tex.getTerrainTexture() });
    groundMat.onBeforeCompile = sh => {
      sh.uniforms.litterMap = { value: litter };
      sh.vertexShader = 'attribute float veg;\nvarying float vVeg;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vVeg = veg;');
      sh.fragmentShader = 'uniform sampler2D litterMap;\nvarying float vVeg;\n' + sh.fragmentShader.replace('#include <map_fragment>', [
        'vec3 sandT = texture2D(map, vUv).rgb;',
        'vec3 leafT = texture2D(litterMap, vUv * 1.9).rgb * 1.05;',
        'float wide = texture2D(map, vUv * 0.137 + 0.31).r;',
        'diffuseColor.rgb *= mix(sandT, leafT, vVeg) * (0.45 + 0.66 * wide);'].join('\n'));
    };
    return groundMat;
  }

  /** A woody climber one unit tall: two stems twisted round each other, sagging out and back. Stretched per tree. */
  function lianaGeometry() {
    const strand = (ph, r) => {
      const pts = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, hang = Math.sin(t * Math.PI), a = t * 19 + ph; pts.push(new THREE.Vector3(Math.cos(a) * 0.07 * hang + hang * 0.45 + Math.sin(t * 9) * 0.08, t, Math.sin(a) * 0.07 * hang + Math.sin(t * 6.28) * 0.18)); }
      return [PS.models.lateTools.taper(pts, r * 1.3, r, 18, 4), new THREE.Matrix4()];
    };
    return PS.models.mergeGeos([strand(0, 0.035), strand(3.14, 0.022)]);
  }

  /** Terrain mesh for a square of the world (vertex colours from biome, height, slope and noise). */
  function buildTerrain(cx, cz, size, segs) {
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2); geo.translate(cx, 0, cz);
    const pos = geo.attributes.position, colors = [];
    for (let i = 0; i < pos.count; i++) pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal, C = h => new THREE.Color(h);
    const PAL = {
      seabed: C(0x7d7a5e), wetSand: C(0xb3a273), seagrass: C(0x67703f), rubble: C(0xbdb59c), sand: C(0xe8d7a6), drySand: C(0xf0e2b6),
      grass: C(0x6fa84c), grassLight: C(0x93c05c), grassDry: C(0xb2ab62), soil: C(0x8a6a46),
      forest: C(0x4f7a3a), litter: C(0x7a6040), moss: C(0x5f8c3c), humus: C(0x3f5a2e),
      jungle: C(0x3f6230), jLitter: C(0x6a5034), jMoss: C(0x4f7a35), jDark: C(0x2f4627),
      gravel: C(0x9a9482), mud: C(0x7a6648), bankRock: C(0x8a7c64), streamSand: C(0xd2bf8c), blackSand: C(0x5a5049)
    };
    const veg = new Float32Array(pos.count);   // 1 where leaf litter shows, 0 on sand and bare rock
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i), ny = nrm.getY(i);
      const b = getBiomeAt(x, z), col = new THREE.Color();
      let wetK = 0;   // how much this spot is stream bed
      const vd = Math.hypot(x - VOLC.x, z - VOLC.z), n1 = fbm(x * 0.045, z * 0.045), n2 = fbm(x * 0.16 + 40, z * 0.16 - 20), n3 = fbm(x * 0.5 - 7, z * 0.5 + 11);
      if (y < -0.45) col.copy(PAL.seabed);
      else if (y < 0.3) {   // between low and high water: wet sand, seagrass and coral rubble that dry out at low tide
        col.copy(PAL.wetSand).lerp(PAL.seagrass, Math.max(0, n2 - 0.55) * 2.2).lerp(PAL.rubble, Math.max(0, n3 - 0.62) * 2.4);
        col.lerp(PAL.seabed, Math.max(0, Math.min(1, (0.05 - y) / 0.5)) * 0.5);
      }
      else if (y < 0.62) col.copy(PAL.sand).lerp(PAL.wetSand, Math.max(0, (0.5 - y) / 0.2) * 0.5);
      else if (vd < VOLC.rim + 2 && y > 40) col.setHex(0x6b4a3a);           // crater: reddish scoria
      else if (isObsidianFlow(x, z)) col.setHex(n3 > 0.55 ? 0x2a2a32 : 0x141418);   // glassy black obsidian flow
      else if (lavaFactor(x, z) > 0.35) col.setHex(Math.sin(x * 0.3) * Math.cos(z * 0.27) > 0.55 ? 0x3d2f29 : 0x262423);   // black lava, rusty patches
      else if (isJungle(x, z)) {   // rainforest floor: brown leaf litter, mossy patches, dark humus under the densest canopy
        col.copy(PAL.jungle).lerp(PAL.jLitter, sstep((n2 - 0.35) * 2.2) * 0.75).lerp(PAL.jMoss, Math.max(0, n1 - 0.55) * 1.6).lerp(PAL.jDark, Math.max(0, n3 - 0.7) * 1.8);
      }
      else if (vd < VOLC.R && y > 22) col.setHex(0x4e4945);                // bare basalt cone
      else if (vd < VOLC.R && y > 10) col.setHex(0x5a5d52).lerp(PAL.grassDry, n2 * 0.25);   // sparse scrub on the lower flanks
      else if (isOnIsland2(x, z) && y > 12) col.setHex(n2 > 0.5 ? 0xa49488 : 0x8e8078).lerp(PAL.moss, Math.max(0, n1 - 0.6) * 1.2);   // pink-grey granite domes
      else if (y > 7.8) col.setHex(0x5c605c).lerp(PAL.grassDry, Math.max(0, n2 - 0.4) * 0.6);
      else if (b === 'beach') col.copy(PAL.sand).lerp(PAL.drySand, n3 * 0.5).lerp(PAL.grassDry, Math.max(0, n2 - 0.6) * 1.2);
      else if (b === 'clearing') col.copy(PAL.grass).lerp(PAL.grassLight, n2 * 0.6).lerp(PAL.grassDry, Math.max(0, n1 - 0.55) * 1.7).lerp(PAL.soil, Math.max(0, n3 - 0.72) * 2);
      else col.copy(PAL.forest).lerp(PAL.litter, sstep((n2 - 0.4) * 2) * 0.6).lerp(PAL.moss, Math.max(0, n1 - 0.5) * 1.4).lerp(PAL.humus, Math.max(0, n3 - 0.68) * 1.6);
      // the stream: sandy bars downstream, grey gravel upstream, raw earth and rock on steep banks
      const sa = streamAt(x, z);
      if (sa.v > STREAM_Z0 - 4 && sa.v < STREAM_ZEND && y >= 0.3) {
        const P = streamProfile(sa.v), lat = Math.abs(sa.lat);
        if (lat < P.hw + P.bankW + P.fpW * 0.6) {
          const bed = P.t > 0.55 ? PAL.streamSand : PAL.gravel;
          const k = lat < P.hw + 0.4 ? 1 : 1 - sstep((lat - P.hw - 0.4) / (P.bankW + P.fpW * 0.6));
          col.lerp(bed.clone().lerp(PAL.mud, n3 * 0.3), k * (P.t > 0.55 ? 0.85 : 0.7));
          wetK = k;
        }
      }
      { const bs = y > -0.45 && y < 2.2 ? PS.terrain.backShore(x, z) : 0; if (bs) col.lerp(PAL.blackSand, bs * (0.55 + n2 * 0.4) * Math.min(1, (2.2 - y) / 0.6)); }   // lava ground to dark sand by the surf
      if (ny < 0.72 && y > 0.4) col.lerp(ny < 0.5 ? PAL.bankRock : PAL.mud, Math.min(1, (0.72 - ny) * 3) * 0.8);   // steep ground: bare earth and rock
      if (y >= 0.62 && b !== 'beach' && y < 2.1 && lavaFactor(x, z) < 0.35) col.lerp(PAL.sand, Math.max(0, Math.min(1, (2.1 - y) / 0.45)) * 0.75);
      col.multiplyScalar(0.9 + 0.2 * n3);
      veg[i] = y > 0.62 && b !== 'beach' && lavaFactor(x, z) < 0.3 && ny > 0.6 ? Math.min(1, Math.max(0, (y - 1.4) / 0.9)) * (b === 'clearing' && !isJungle(x, z) ? 0.4 : 1) * Math.max(0, 1 - wetK * 2) * (b === 'stream' ? 0 : 1) : 0;
      colors.push(col.r, col.g, col.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('veg', new THREE.BufferAttribute(veg, 1));
    const terrainMesh = new THREE.Mesh(geo, groundMaterial());
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);
    return terrainMesh;
  }


  /* ---------- Graphics quality: low / medium / high, or auto (steps down while the frame rate stays low) ---------- */
  const GFX = {
    low: { label: 'Low', detail: 0.5, pr: 0.75, shadows: false, map: 1024, water: 0, far: 450, spray: false },
    medium: { label: 'Medium', detail: 0.75, pr: 1, shadows: true, map: 1024, water: 1, far: 900, spray: true },
    high: { label: 'High', detail: 1, pr: 2, shadows: true, map: 2048, water: 2, far: 1500, spray: true }
  };
  let gfxLevel = 'high', gfxAuto = true, fpsAcc = { t: 0, n: 0, fps: 60, settle: 5 };
  function loadGfxPref() { try { const v = localStorage.getItem('ps_gfx'); return v && (v === 'auto' || GFX[v]) ? v : 'auto'; } catch (e) { return 'auto'; } }
  function applyGraphics(level) {
    const G = GFX[level]; if (!G || !renderer) return; gfxLevel = level;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, G.pr));
    renderer.setSize(window.innerWidth, window.innerHeight);
    const shadowsChanged = renderer.shadowMap.enabled !== G.shadows;
    renderer.shadowMap.enabled = G.shadows; sunLight.castShadow = G.shadows;
    if (sunLight.shadow.mapSize.width !== G.map) { sunLight.shadow.mapSize.set(G.map, G.map); if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; } }
    if (shadowsChanged) scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
    camera.far = G.far; camera.updateProjectionMatrix(); detailK = G.detail;
    if (PS.water) PS.water.setQuality(G.water);
    brookFx.spray.forEach(p => { p.userData.off = !G.spray; });
    fpsAcc = { t: 0, n: 0, fps: fpsAcc.fps, settle: 4, last: 0 };
  }
  /** level: 'auto' | 'low' | 'medium' | 'high' (remembered in this browser). */
  function setGraphics(level) {
    try { localStorage.setItem('ps_gfx', level); } catch (e) { /* storage off */ }
    gfxAuto = level === 'auto'; applyGraphics(gfxAuto ? 'high' : level);
  }
  function trackFps() {   // real time between frames (the game's dt is clamped, so it cannot show a slow machine)
    const now = performance.now(); if (fpsAcc.last) fpsAcc.t += (now - fpsAcc.last) / 1000; fpsAcc.last = now; fpsAcc.n++;
    if (fpsAcc.t < 3) return;
    fpsAcc.fps = fpsAcc.n / fpsAcc.t; fpsAcc.t = 0; fpsAcc.n = 0;
    if (fpsAcc.settle > 0) { fpsAcc.settle -= 3; return; }   // give the scene a moment after loading or a change
    if (gfxAuto && fpsAcc.fps < 28 && gfxLevel !== 'low' && !document.hidden) {
      const next = gfxLevel === 'high' ? 'medium' : 'low'; applyGraphics(next);
      if (PS.ui) PS.ui.showToast(`🖥️ The game ran at ${Math.round(fpsAcc.fps)} frames per second: graphics set to ${GFX[next].label} (Auto). Change it in Settings.`);
    }
  }

  function init() {
    raycaster = new THREE.Raycaster();
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7ec8e6);
    scene.fog = new THREE.FogExp2(0x8bcbe0, 0.0031);

    camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1500);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.localClippingEnabled = true;   // building sites cut the rising structure at the share of materials delivered
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Soft shoulder: colours below the knee stay as they are, brighter ones are rolled off towards white instead of clipping,
    // so sunlit grass and sand keep their texture. The sky, clouds and sun have their own shaders and are not touched.
    THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
      'vec3 CustomToneMapping( vec3 color ) { return color; }',
      `vec3 CustomToneMapping( vec3 color ) {
        color *= toneMappingExposure;
        vec3 over = max( color - 0.6, 0.0 );
        return min( color, vec3( 0.6 ) ) + 0.4 * ( 1.0 - exp( -over / 0.4 ) );
      }`);
    renderer.toneMapping = THREE.CustomToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;   // see update()

    const vp = document.getElementById('viewport');
    vp.innerHTML = '';
    vp.appendChild(renderer.domElement);

    hemiLight = new THREE.HemisphereLight(0xd8f3ff, 0x3b5c38, 0.85);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff4d4, 1.25);
    sunLight.position.set(50, 75, 35);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 165;
    const sc = 46;
    sunLight.shadow.camera.left = -sc; sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc; sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.bias = -0.0006;
    scene.add(sunLight); scene.add(sunLight.target);

    fireLight = new THREE.PointLight(0xff8e36, 0, 28);
    scene.add(fireLight);

    PS.sky.create({ scene, camera, sunLight, hemiLight });

    buildTerrain(0, 0, 640, 320);
    buildTerrain(I2.x, I2.z, 280, 140);   // the neighbouring island

    const sVerts = [], sIdx = [], segs = 260;
    for (let i = 0; i <= segs; i++) {   // the water surface follows the stream's falling profile; across it the bank hides the edges
      const v = STREAM_Z0 + (i / segs) * (STREAM_ZEND - STREAM_Z0), P = streamProfile(v), w = (P.hw * 1.04 + 0.15) * (PLAN.mirror ? -1 : 1), p = streamPoint(v, -w), q = streamPoint(v, w);   // mirrored plan: sides swapped, so the surface still faces up
      sVerts.push(p.x, P.S, p.z, q.x, P.S, q.z);
      if (i < segs) { const a = i * 2; sIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sVerts, 3));
    sGeo.setIndex(sIdx); sGeo.computeVertexNormals();
    streamMesh = new THREE.Mesh(sGeo, PS.water.makeMaterial({ mode: 'flow', flow: (d => new THREE.Vector2(d.x, d.z))(toWorld(0, 0.7)), alpha: 0.72, phong: { color: 0x38b6dc } }));
    scene.add(streamMesh);
    buildBrook();
    { // stepping stones across the fords
      const ford = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture('granite') });
      getFords().forEach((f, k) => {
        const P = streamProfile(f.v);
        for (let i = -3; i <= 3; i++) {
          const o = toWorld(i * P.hw / 3.2 + Math.sin(i * 2.3 + k) * 0.3, Math.cos(i * 1.7 + k) * 0.6), x = f.x + o.x, z = f.z + o.z, y = getTerrainHeight(x, z);
          const st = rockMesh(ford, 0.42 + (i + 3) % 3 * 0.08, i + k * 7, 1.2, 0.55, 1); st.position.set(x, Math.max(y + 0.12, P.S - 0.04), z); st.castShadow = true; scene.add(st);
        }
      });
    }

    const waterGeo = new THREE.PlaneGeometry(1600, 1600, 64, 64);
    waterGeo.rotateX(-Math.PI / 2);
    waterBaseY = new Float32Array(waterGeo.attributes.position.count);
    // depth under the sea, baked once per island: the shader colours shallows, deep water and the surf from it
    const h1 = PS.water.bakeHeights(0, 0, 640, 512, getSmoothHeight), h2 = PS.water.bakeHeights(I2.x, I2.z, 280, 256, getSmoothHeight);
    waterMesh = new THREE.Mesh(waterGeo, PS.water.makeMaterial({ mode: 'sea', h1, h2, alpha: 0.9, phong: { side: THREE.FrontSide } }));
    waterMesh.renderOrder = 1;
    waterMesh.position.y = getSeaLevel();
    scene.add(waterMesh);
    buildReef();

    surfRing = new THREE.Line(new THREE.BufferGeometry().setFromPoints(shorelinePoints(getSeaLevel())), new THREE.LineBasicMaterial({ color: 0xe6f9ff, transparent: true, opacity: 0.62 }));
    surfRing.userData.level = getSeaLevel(); surfRing.visible = false; scene.add(surfRing);   // the shader draws the surf now
    surfRing2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints(shorelinePoints(getSeaLevel(), 2)), surfRing.material); surfRing2.visible = false; scene.add(surfRing2);
    { // fresh spring pool on the neighbouring island
      const pool = new THREE.Mesh(new THREE.CircleGeometry(I2.spring.r + 0.4, 24), PS.water.makeMaterial({ mode: 'pool', flow: new THREE.Vector2(0.05, 0.08), alpha: 0.8, phong: { color: 0x2f9fc8 } }));
      const px = I2.x + I2.spring.dx, pz = I2.z + I2.spring.dz; pool.rotation.x = -Math.PI / 2; pool.position.set(px, island2Height(px + I2.spring.r + 2.5, pz) - 0.35, pz); scene.add(pool);
    }

    const rGeo = new THREE.BufferGeometry(), rPos = [];
    for (let i = 0; i < 900; i++) { const x = (Math.random() - 0.5) * 46, y = Math.random() * 24, z = (Math.random() - 0.5) * 46; rPos.push(x, y, z, x + 0.03, y + 0.55, z + 0.02); }   // drops as short slanted streaks, not square flakes
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rainSystem = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0xc8dce6, transparent: true, opacity: 0.55 }));
    rainSystem.visible = false;
    scene.add(rainSystem);

    populateGroundClutter();
    populateWorldEntities();
    rebuildBuiltStructures();
    refreshNodeStates();
    syncFromState();
    { const pref = loadGfxPref(); gfxAuto = pref === 'auto'; applyGraphics(gfxAuto ? 'high' : pref); }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  /** The water's edge at a given sea level: walk in from the open sea along each ray until the ground rises above the water. */
  function shorelinePoints(level, island = 1) {
    const pts = [], cx = island === 2 ? I2.x : 0, cz = island === 2 ? I2.z : 0, n = island === 2 ? 160 : 240;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), R0 = island === 2 ? I2.R : coastRadiusAt(a);
      let r = R0 * 1.35;
      while (r > R0 * 0.5 && getTerrainHeight(cx + ca * r, cz + sa * r) < level) r -= 1.5;
      let lo = r, hi = r + 1.5;
      for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (getTerrainHeight(cx + ca * m, cz + sa * m) >= level) lo = m; else hi = m; }
      pts.push(new THREE.Vector3(cx + ca * hi, level + 0.06, cz + sa * hi));
    }
    return pts;
  }

  function populateGroundClutter() {
    let seed = 4111;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    const tuftMat = addWind(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.7);
    const grassCount = 9000, grassInst = new THREE.InstancedMesh(grassTuftGeo(), tuftMat, grassCount);
    const bloomCount = 900, bloomInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 7, 5), new THREE.MeshLambertMaterial(), bloomCount);
    const bloomCols = [0xffffff, 0xffe066, 0xff9ec4, 0xc9a0ff, 0xffa64d].map(h => new THREE.Color(h)), tint = new THREE.Color();
    const dummy = new THREE.Object3D();
    let gi = 0, bi = 0, tries = 0;
    while (gi < grassCount && tries < 50000) {
      tries++;
      const x = (rand() - 0.5) * 102 * WS, z = (rand() - 0.5) * 102 * WS;
      const b = getBiomeAt(x, z), y = getTerrainHeight(x, z);
      if ((b === 'clearing' || b === 'forest' || b === 'stream') && y > 0.65 && y < 7.6 && !isInStreamChannel(x, z)) {
        dummy.position.set(x, y - 0.02, z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        const s = 0.8 + rand() * 0.9; dummy.scale.set(s, s * (0.8 + rand() * 0.5), s); dummy.updateMatrix();
        grassInst.setMatrixAt(gi, dummy.matrix);
        tint.setRGB(0.85 + rand() * 0.25, 0.9 + rand() * 0.2, 0.75 + rand() * 0.2); grassPatch(tint, x, z); grassInst.setColorAt(gi, tint); gi++;
        if (bi < bloomCount && b === 'clearing' && rand() < 0.25) {
          dummy.position.set(x + (rand() - 0.5) * 0.3, y + 0.3 + rand() * 0.2, z + (rand() - 0.5) * 0.3); dummy.scale.set(1, 0.6, 1); dummy.updateMatrix();
          bloomInst.setMatrixAt(bi, dummy.matrix); bloomInst.setColorAt(bi, bloomCols[Math.floor(rand() * bloomCols.length)]); bi++;
        }
      }
    }
    grassInst.count = gi; grassInst.receiveShadow = true; scatter(grassInst, 40, { lite: grassFarGeo(), liteAt: 28, far: 330 });
    nearGrass = new THREE.InstancedMesh(grassTuftGeo(), tuftMat, NEAR_GRASS_MAX); const wc = new THREE.Color(1, 1, 1); for (let i = 0; i < NEAR_GRASS_MAX; i++) nearGrass.setColorAt(i, wc);
    nearGrass.count = 0; nearGrass.receiveShadow = true; nearGrass.frustumCulled = false; scene.add(nearGrass);
    bloomInst.count = bi; scatter(bloomInst, 60, { far: 90 });

    const pebGeo = rockGeo(2);
    const pebMat = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture() });
    const pebCount = 1100, pebInst = new THREE.InstancedMesh(pebGeo, pebMat, pebCount);
    let pi = 0; tries = 0;
    while (pi < pebCount && tries < 14000) {
      tries++;
      const x = (rand() - 0.5) * 150 * WS, z = (rand() - 0.5) * 150 * WS;
      const b = getBiomeAt(x, z), y = getTerrainHeight(x, z);
      if ((b === 'beach' || b === 'ridge') && y > 0.35 && lavaFactor(x, z) === 0) {
        dummy.position.set(x, y + 0.08, z);
        dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        const s = (0.5 + rand() * 1.1) * 0.18; dummy.rotation.set(0, rand() * 6, 0); dummy.scale.set(s * 1.3, s * 0.8, s); dummy.updateMatrix();
        pebInst.setMatrixAt(pi++, dummy.matrix);
      }
    }
    pebInst.count = pi; scatter(pebInst, 40, { far: 110, lite: rockGeo(2, true), liteAt: 15 });
  }

  /** Instanced rainforest giants with buttressed trunks, two canopy layers and dense undergrowth;
   *  loose lava blocks scattered over the lava field. */
  function buildJungleAndLava(rand, basaltMat) {
    const dummy = new THREE.Object3D(), sp = [];
    for (let t = 0; t < 9000 && sp.length < 520; t++) {
      const { x, z } = volcPoint((rand() - 0.5) * 300, 40 + rand() * 115);
      if (!isJungle(x, z) || sp.some(p => Math.abs(p.x - x) < 3.2 && Math.abs(p.z - z) < 3.2)) continue;
      sp.push({ x, z, y: getTerrainHeight(x, z), h: 13 + rand() * 13, s: 0.8 + rand() * 0.6 });
    }
    jungleGiants = sp;
    {   // a third of the giants keep low dead limbs within reach (T: dry wood and a few leaves): grey, bare, angled up from the trunk
      const lowGeo = new THREE.CylinderGeometry(0.035, 0.08, 1, 6); lowGeo.translate(0, 0.5, 0);
      const lows = sp.filter((p, i) => i % 3 === 0), lm = new THREE.InstancedMesh(lowGeo, new THREE.MeshLambertMaterial({ color: 0x7d7468 }), lows.length * 3), d3 = new THREE.Object3D();
      let k = 0;
      lows.forEach((p, j) => { for (let b = 0; b < 3; b++) {
        const a = j * 2.39 + b * 2.1, r0 = 0.3 * p.s * 1.5 * 0.6, y = p.y + 1.9 + b * 0.55;
        d3.position.set(p.x + Math.cos(a) * r0, y, p.z + Math.sin(a) * r0); d3.rotation.set(0, 0, 0);
        d3.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0.55, Math.sin(a)).normalize());
        d3.scale.set(1.5, 1.9 + (b % 2) * 0.6, 1.5); d3.updateMatrix(); lm.setMatrixAt(k++, d3.matrix);
      } });
      lm.castShadow = true; scatter(lm, 60);
      // another third carries low leafy branches (T: big leaves): a green limb ending in a flat spray of leaves
      const leafy = sp.filter((p, i) => i % 3 === 1), n2 = leafy.length * 3;
      const lb = new THREE.InstancedMesh(lowGeo, new THREE.MeshLambertMaterial({ color: 0x5e5a3a }), n2), spray = new THREE.InstancedMesh(PS.models.leafBall(26, 1), new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture('#3c7a2e') }), n2);
      k = 0;
      leafy.forEach((p, j) => { for (let b = 0; b < 3; b++) {
        const a = j * 2.07 + b * 2.1, r0 = 0.3 * p.s * 1.5 * 0.6, y = p.y + 2.0 + b * 0.5, dir = new THREE.Vector3(Math.cos(a), 0.35, Math.sin(a)).normalize(), L = 1.8 + (b % 2) * 0.5;
        d3.position.set(p.x + Math.cos(a) * r0, y, p.z + Math.sin(a) * r0); d3.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        d3.scale.set(1.2, L, 1.2); d3.updateMatrix(); lb.setMatrixAt(k, d3.matrix);
        d3.position.add(dir.clone().multiplyScalar(L)); d3.quaternion.identity(); d3.rotation.set(0, a, 0); d3.scale.set(1.05, 0.3, 0.85); d3.updateMatrix(); spray.setMatrixAt(k++, d3.matrix);
      } });
      lb.castShadow = true; spray.castShadow = true; scatter(lb, 60); scatter(spray, 60);
    }
    // trunk with flaring buttress roots at the foot (5 fins), slightly irregular
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.36, 1, 18, 8); trunkGeo.translate(0, 0.5, 0);
    { const tp = trunkGeo.attributes.position;
      const tuv = trunkGeo.attributes.uv;
      for (let i = 0; i < tp.count; i++) {
        const x = tp.getX(i), z = tp.getZ(i), y = Math.pow(Math.max(0, tp.getY(i)), 1.8); tp.setY(i, y);   // rings crowded at the foot
        const th = Math.atan2(z, x), low = Math.max(0, 1 - y / 0.16);
        const fin = Math.pow(Math.max(0, Math.cos(th * 5)), 6) * low * low * 4.2 + low * 0.5, k = 1 + fin + Math.sin(th * 3 + y * 9) * 0.04;
        tp.setX(i, x * k); tp.setZ(i, z * k); tuv.setX(i, tuv.getX(i) + Math.hypot(x, z) * (k - 1) * 0.45);   // bark keeps its scale out along the roots
      }
      trunkGeo.computeVertexNormals(); }
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ map: PS.tex.getJungleBarkTexture() }), sp.length);
    const lianaGeo = lianaGeometry();
    const lianas = new THREE.InstancedMesh(lianaGeo, new THREE.MeshLambertMaterial({ color: 0x5a5a3a }), sp.length);
    let li = 0;
    // giant crowns: three branched variants (limbs, foliage cores, leaf sprays), each instanced on its share of the trees
    const JW = 0.006, barkM = addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getJungleBarkTexture() }), JW), coreM = addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture('#24561f') }), JW);
    const jTex = PS.tex.getCanopyCardTexture({ id: 'jungle_canopy', color: '#2f6b2c', noFruit: true });
    const cardM = addWind(new THREE.MeshLambertMaterial({ map: jTex, alphaTest: 0.35, transparent: true, side: THREE.DoubleSide }), JW, 0.06);
    const variants = [0, 1, 2].map(v => {
      const g = crownGeos(v === 1 ? 'dome' : 'spread', 4.2, 4.6 + v * 0.4, 6 + v, rand, { forkY: 0, trunk: false, clusterScale: 1.55, limbR: 0.24, core: [10, 7], lite: [6, 4], slim: true });
      const n = Math.ceil(sp.length / 3);
      return [new THREE.InstancedMesh(g.wood, barkM, n), new THREE.InstancedMesh(g.cores, coreM, n), leafShadow(new THREE.InstancedMesh(g.cards, cardM, n), jTex, JW, 0.06)].map((im, k) => {
        // the colour buffer must be made while count is still n: made later at count 0 it was empty, every crown read black
        if (k) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
        im.count = 0; if (k === 1) im.userData.lite = g.lite; return im; });
    });
    // understorey shrubs: a small leafy core wrapped in leaf sprays (no smooth balls)
    const bush = crownGeos('dome', 1.1, 0.55, 3, rand, { forkY: 0, trunk: false, clusterScale: 0.62, limbR: 0.03, core: [8, 6], lite: [5, 4], slim: true });
    const underCore = new THREE.InstancedMesh(bush.cores, new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture('#3f7a35') }), sp.length * 3);
    const under = new THREE.InstancedMesh(bush.cards, new THREE.MeshLambertMaterial({ map: PS.tex.getCanopyCardTexture({ id: 'jungle_under', color: '#3f7a35', noFruit: true }), alphaTest: 0.35, transparent: true, side: THREE.DoubleSide }), sp.length * 3);
    const ferns = new THREE.InstancedMesh(fernGeo(), addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getFernTexture(), alphaTest: 0.45, side: THREE.DoubleSide }), 0.12), sp.length * 2);
    const ctint = new THREE.Color();
    let ci = 0, ui = 0, fi = 0;
    sp.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.3, p.z); dummy.rotation.set(0, rand() * 6, 0); dummy.scale.set(p.s * 1.5, p.h, p.s * 1.5); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
      {   // the crown sits on the trunk top, turned and sized at random
        const set = variants[i % 3], cs = p.s * (0.85 + rand() * 0.3);
        dummy.position.set(p.x, p.y + p.h * 0.84 - 0.3, p.z); dummy.rotation.set((rand() - 0.5) * 0.12, rand() * 6.28, (rand() - 0.5) * 0.12); dummy.scale.set(cs, cs * (0.9 + rand() * 0.25), cs); dummy.updateMatrix();
        ctint.setRGB(0.8 + rand() * 0.3, 0.85 + rand() * 0.25, 0.75 + rand() * 0.25);
        set.forEach((im, k) => { im.setMatrixAt(im.count, dummy.matrix); if (k) im.setColorAt(im.count, ctint); im.count++; });
      }
      for (let k = 0; k < 3; k++) {
        const ux = p.x + (rand() - 0.5) * 7, uz = p.z + (rand() - 0.5) * 7, s = 0.7 + rand() * 1.1;
        dummy.position.set(ux, getTerrainHeight(ux, uz) - 0.1, uz); dummy.rotation.set(0, rand() * 6, 0); dummy.scale.set(s, s * 0.8, s); dummy.updateMatrix(); underCore.setMatrixAt(ui, dummy.matrix); under.setMatrixAt(ui++, dummy.matrix);
      }
      for (let k = 0; k < 2; k++) {
        const fx = p.x + (rand() - 0.5) * 6, fz = p.z + (rand() - 0.5) * 6;
        dummy.position.set(fx, getTerrainHeight(fx, fz) - 0.05, fz); dummy.rotation.set(0, rand() * 6, 0); const fs = 0.8 + rand() * 0.7; dummy.scale.set(fs, fs, fs); dummy.updateMatrix(); ferns.setMatrixAt(fi++, dummy.matrix);
      }
      if (i % 2 === 0) {   // a liana hanging from the crown down to the forest floor
        const a = rand() * 6.28, d = 1.2 + rand() * 1.5, top = new THREE.Vector3(p.x + Math.cos(a) * 0.5, p.y + p.h * 0.9, p.z + Math.sin(a) * 0.5);
        const bx = p.x + Math.cos(a) * d, bz = p.z + Math.sin(a) * d, bot = new THREE.Vector3(bx, getTerrainHeight(bx, bz), bz), dir = top.clone().sub(bot);
        dummy.position.copy(bot); dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()); dummy.scale.set(1, dir.length(), 1); dummy.updateMatrix();
        lianas.setMatrixAt(li++, dummy.matrix); dummy.quaternion.identity();
      }
      staticColliders.push({ x: p.x, z: p.z, r: 0.5 * p.s });
    });
    [trunks, ...variants.flat()].forEach(m => { m.castShadow = true; m.receiveShadow = true; scatter(m, 60, m.userData.lite ? { lite: m.userData.lite, liteAt: 32 } : {}); });
    lianas.count = li; scatter(lianas, 60, { far: 160 });
    under.receiveShadow = true; underCore.receiveShadow = true; scatter(underCore, 40, { far: 230, lite: bush.lite, liteAt: 25 }); scatter(under, 50, { far: 230 }); scatter(ferns, 50, { far: 150 });

    const lavaGeo = rockGeo(4), lp = [];
    for (let t = 0; t < 12000 && lp.length < 900; t++) {
      const { x, z } = volcPoint((rand() - 0.5) * 290, -20 - rand() * 125);
      if (isLavaField(x, z) && getTerrainHeight(x, z) > 0.4) lp.push([x, z]);
    }
    const blocks = new THREE.InstancedMesh(lavaGeo, basaltMat, lp.length);
    lp.forEach(([x, z], i) => {
      let s = 0.4 + rand() * 1.6;
      const near = basaltSpots.reduce((m, [bx, bz]) => Math.min(m, Math.hypot(bx - x, bz - z)), 99);
      if (near < 3.2) s = Math.min(s, 0.15 + near * 0.12);   // a loose-basalt heap stays in sight (same random numbers drawn)
      dummy.position.set(x, getTerrainHeight(x, z) + s * 0.15, z); dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(0.6 * s * (1 + rand()), 0.6 * s * 0.6, 0.6 * s); dummy.updateMatrix(); blocks.setMatrixAt(i, dummy.matrix);
    });
    blocks.castShadow = true; blocks.receiveShadow = true; scatter(blocks, 50, { lite: rockGeo(4, true), liteAt: 40 });
  }

  /** Rainforest-only useful plants: Elemi resin tree, rattan (spiny climbing palm), Peach Palm (spiny trunk, hard wood), Walking Palm (spiny stilt roots). */
  function buildJungleUtilityPlants(rand) {
    const barkMat = new THREE.MeshLambertMaterial({ map: PS.tex.getJungleBarkTexture() });
    const trunkTex = PS.tex.getTrunkTexture('palm').clone(); trunkTex.needsUpdate = true; trunkTex.repeat.set(1, 2);
    const palmTrunkMat = new THREE.MeshLambertMaterial({ map: trunkTex, color: 0xd8d0c0 });
    const leafyMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const { taper } = PS.models.lateTools;
    const spineMat = new THREE.MeshLambertMaterial({ color: 0x141210 });
    const resinMat = new THREE.MeshPhongMaterial({ color: 0xe8c45a, shininess: 80, emissive: 0x3a2a00 });
    const rattanMat = new THREE.MeshLambertMaterial({ color: 0x8a8a4a });
    const spineGeo = new THREE.ConeGeometry(0.022, 0.22, 4);
    const addSpines = (parent, y0, y1, r, n, at) => {   // at(k, y): the point on the stem that spine k grows from   // merged black spines around a trunk section
      const parts = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let k = 0; k < n; k++) {
        const a = rand() * 6.28, y = y0 + rand() * (y1 - y0);
        e.set(0, 0, 0); e.z = -Math.PI / 2 + (rand() - 0.5) * 0.6; q.setFromEuler(e); const q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
        const o = at ? at(k, y) : new THREE.Vector3(0, y, 0); m.compose(o.add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)), q2.multiply(q), new THREE.Vector3(1, 1, 1)); parts.push([spineGeo, m.clone()]);
      }
      parent.add(new THREE.Mesh(mergeGeos(parts), spineMat));
    };
    const crown = (parent, y, n, len) => {
      for (let k = 0; k < n; k++) {
        const f = new THREE.Mesh(PS.models.pinnateGeo(len, 0.6), leafyMat);
        f.rotation.order = 'YXZ'; f.rotation.y = k * (6.28 / n) + rand() * 0.3; f.rotation.x = -0.9 - rand() * 0.3; f.position.y = y; parent.add(f);
      }
    };
    const kinds = [
      { id: 'resin', name: 'Elemi Tree', n: 10 },
      { id: 'rattan', name: 'Rattan', n: 12 },
      { id: 'chonta', name: 'Peach Palm', n: 9 },
      { id: 'spiny_root', name: 'Walking Palm', n: 9 }
    ];
    kinds.forEach(kd => {
      for (let t = 0, n = 0; t < 4000 && n < kd.n; t++) {
        const { x, z } = volcPoint((rand() - 0.5) * 290, 45 + rand() * 110);
        if (!isJungle(x, z) || staticColliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r * 2 + 1.4)) continue;
        const y = getTerrainHeight(x, z), g = new THREE.Group();
        if (kd.id === 'resin') {   // tall smooth tree; amber resin beads on slashed bark
          const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 9, 12), barkMat); tr.position.y = 4.5; tr.castShadow = true; g.add(tr);
          const cg = crownGeos('dome', 3.0, 2.4, 5, rand, { forkY: 0, trunk: false, clusterScale: 1.1, limbR: 0.12 });
          [[cg.wood, barkMat], [cg.cores, new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture('#3a7030') })], [cg.cards, new THREE.MeshLambertMaterial({ map: PS.tex.getCanopyCardTexture({ id: 'elemi', color: '#3a7030', noFruit: true }), alphaTest: 0.35, transparent: true, side: THREE.DoubleSide })]]
            .forEach(([geo, mat]) => { const cm = new THREE.Mesh(geo, mat); cm.position.y = 8.2; cm.castShadow = true; g.add(cm); });
          for (let k = 0; k < 3; k++) {   // pale slashes in the bark with amber resin drips
            const a = k * 0.5, cut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.03), new THREE.MeshLambertMaterial({ color: 0xc9b48a }));
            cut.position.set(Math.cos(a) * 0.4, 1.1 + k * 0.35, Math.sin(a) * 0.4); cut.rotation.y = -a + Math.PI / 2; g.add(cut);
            const bd = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), resinMat); bd.scale.y = 1.8; bd.position.set(Math.cos(a) * 0.43, 0.93 + k * 0.35, Math.sin(a) * 0.43); g.add(bd);
          }
          staticColliders.push({ x, z, r: 0.45 });
        } else if (kd.id === 'rattan') {   // cluster of thin spiny canes climbing up, with a few feathery leaves
          const stems = [];
          for (let k = 0; k < 4; k++) {
            const a = k * 1.6, len = 3 + rand() * 3, base = new THREE.Vector3(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25);
            const top = new THREE.Vector3(Math.cos(a) * 0.25 + Math.sin(a) * 0.25 * len / 2, len * 0.95, Math.sin(a) * 0.25 + Math.cos(a) * 0.25 * len / 2);
            const mid = base.clone().lerp(top, 0.5).add(new THREE.Vector3(Math.sin(k * 2.3) * 0.22, 0, Math.cos(k * 1.7) * 0.22));
            const curve = new THREE.CatmullRomCurve3([base, mid, top]); stems.push({ curve, h: top.y });
            const cane = new THREE.Mesh(taper([base, mid, top], 0.042, 0.028, 16, 8), rattanMat); cane.castShadow = true; g.add(cane);
            [1, 0.72, 0.48].forEach((u, n) => {   // feathery leaves along the upper cane
              const f = new THREE.Mesh(PS.models.pinnateGeo(1.4, 0.45), leafyMat); f.rotation.order = 'YXZ'; f.rotation.y = a + n * 2.1; f.rotation.x = -1.0 - n * 0.15; f.position.copy(curve.getPoint(u)); g.add(f);
            });
          }
          addSpines(g, 0.2, 2.4, 0.06, 40, (k, y) => stems[k % 4].curve.getPoint(Math.min(1, y / stems[k % 4].h)).setY(y));
        } else if (kd.id === 'chonta') {   // slim palm, trunk ringed with black spines
          const h = 6 + rand() * 3, tr = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, h, 10), palmTrunkMat); tr.position.y = h / 2; tr.castShadow = true; g.add(tr);
          addSpines(g, 0.3, h - 0.3, 0.13, 120); crown(g, h, 9, 2.6);
          staticColliders.push({ x, z, r: 0.25 });
        } else {   // walking palm: trunk standing on a cone of spiny stilt roots
          const h = 7 + rand() * 3, tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, h - 1.4, 10), palmTrunkMat); tr.position.y = 1.4 + (h - 1.4) / 2; tr.castShadow = true; g.add(tr);
          const roots = [];
          for (let k = 0; k < 7; k++) {
            const a = k * 0.9 + rand() * 0.3, at = (rr, y) => new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
            const pts = [at(0.05, 1.65), at(0.45, 1.05), at(0.75, 0.5), at(0.92, -0.05)]; roots.push(new THREE.CatmullRomCurve3(pts));
            const root = new THREE.Mesh(taper(pts, 0.05, 0.038, 14, 8), palmTrunkMat); root.castShadow = true; g.add(root);
          }
          addSpines(g, 0.1, 1.5, 0.07, 60, (k, y) => roots[k % 7].getPoint(Math.max(0, Math.min(1, (1.65 - y) / 1.7)))); crown(g, h, 8, 2.8);
          staticColliders.push({ x, z, r: 0.5 });
        }
        g.position.set(x, y, z); g.rotation.y = rand() * 6.28;
        registerWorldEntity(g, 0.9, 2.2, 1.0, { nodeId: `res_${kd.id}_${n}`, kind: 'resource', id: kd.id, name: kd.name, basePos: g.position.clone() }); n++;
      }
    });
  }

  /** Low stone wall from (x0, z0) to (x1, z1). */
  function stoneWall(mat, x0, z0, x1, z1, hgt) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / 0.9));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, h = hgt * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + x)));
      const st = rockMesh(mat, 0.5, i, 1.1, h / 0.5 * 0.55, 0.8); st.position.set(x, getTerrainHeight(x, z) + h * 0.25, z); st.rotation.y = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2; st.castShadow = true; stones.push(st);
      staticColliders.push({ x, z, r: 0.45 });
    }
  }
  /** The plantation ruin, the crates of the settlers, and the neighbouring island's garden, boulders, plants and animals. */
  function buildIsland2AndRuins(rand, rockMat) {
    const R = RUIN, wallMat = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture('granite'), color: 0xbab2a6 });
    stoneWall(wallMat, R.x - 4, R.z - 3, R.x + 4, R.z - 3, 1.1); stoneWall(wallMat, R.x + 4, R.z - 3, R.x + 4, R.z + 1, 0.8); stoneWall(wallMat, R.x - 4, R.z - 3, R.x - 4, R.z + 3, 1.3); stoneWall(wallMat, R.x - 4, R.z + 3, R.x + 0.5, R.z + 3, 0.7);
    // crates (only the chosen one shows)
    crateSpots().forEach((c, k) => {
      const g = new THREE.Group();
      if (k === 2) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 7, 10), new THREE.MeshLambertMaterial({ map: PS.tex.getJungleBarkTexture() })); tr.rotation.z = Math.PI / 2; tr.position.set(0.4, 0.55, -0.2); tr.rotation.y = 0.3; g.add(tr); }
      const y = getTerrainHeight(c.x, c.z); g.position.set(c.x, y + 0.08, c.z); g.rotation.set(0.12, k * 1.3, -0.08);
      registerWorldEntity(g, 0.9, 1.2, 0.3, { nodeId: `crate_${k}`, kind: 'crate', id: 'crate', name: 'Old Settlers\' Crate', basePos: g.position.clone(), crateIdx: k, fill: () => g.add(PS.crate.make()) });
    });
    // island 2: granite boulders, the walled garden, coconuts and screw pines on the beach, firewood
    const granite = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture('granite'), color: 0xd0b8b0 });
    for (let i = 0, n = 0; i < 300 && n < 22; i++) {
      const a = rand() * 6.28, r = Math.sqrt(rand()) * I2.R, x = I2.x + Math.cos(a) * r, z = I2.z + Math.sin(a) * r, y = getTerrainHeight(x, z);
      if (y < 0.5 || isInGarden2(x, z) || isInSpring(x, z)) continue;
      const sz = 1.2 + rand() * 2.6, b = rockMesh(granite, sz, n + 20, 1.2, 0.8, 1); b.position.set(x, y + sz * 0.3, z); b.rotation.y = rand() * 6; b.castShadow = true; stones.push(b); staticColliders.push({ x, z, r: sz * 0.9 }); n++;
    }
    const G = { x: I2.x + I2.garden.dx, z: I2.z + I2.garden.dz, r: I2.garden.r };
    for (let k = 0; k < 10; k++) { if (k === 4) continue; const a0 = k / 10 * 6.28, a1 = (k + 1) / 10 * 6.28; stoneWall(wallMat, G.x + Math.cos(a0) * G.r, G.z + Math.sin(a0) * G.r, G.x + Math.cos(a1) * G.r, G.z + Math.sin(a1) * G.r, 0.9); }
    [['coconut', 5], ['pandanus', 3], ['banana', 2], ['tropical_almond', 2]].forEach(([id, cnt]) => {
      const p = PS.DATA.PLANTS[id];
      for (let i = 0, n = 0; i < 200 && n < cnt; i++) {
        const a = rand() * 6.28, r = I2.R * (0.55 + rand() * 0.4), x = I2.x + Math.cos(a) * r, z = I2.z + Math.sin(a) * r, y = getTerrainHeight(x, z);
        if (y < 0.6 || y > 5 || isInGarden2(x, z)) continue;
        const t = createHybridTree3D(p, rand); t.group.position.set(x, y, z); t.group.rotation.y = rand() * 6.28;
        registerWorldEntity(t.group, 1.35, 5.4, 2.5, { nodeId: `plant_${id}_i2_${n}`, kind: 'plant', id, isTree3D: true, fruitMeshes: t.fruitMeshes, canopyMats: t.canopyMats, basePos: t.group.position.clone(), phase: rand() * 6.28 });
        staticColliders.push({ x, z, r: 0.42 }); n++;
      }
    });
    const woodMat = new THREE.MeshLambertMaterial({ map: PS.tex.getTrunkTexture('drift') });
    for (let i = 0, n = 0; i < 200 && n < 8; i++) {
      const a = rand() * 6.28, r = I2.R * (0.8 + rand() * 0.25), x = I2.x + Math.cos(a) * r, z = I2.z + Math.sin(a) * r, y = getTerrainHeight(x, z);
      if (y < 0.4 || y > 2.5) continue;
      const wood = n % 2 === 0, mesh = wood ? new THREE.Mesh(PS.models.driftGeo(0.12, 0.17, 1.65), woodMat) : rockMesh(granite, 0.42, n);
      if (wood) { mesh.rotation.z = Math.PI / 2; mesh.rotation.y = rand() * 3; }
      mesh.position.set(x, y + 0.22, z); mesh.castShadow = true;
      registerWorldEntity(mesh, 0.95, 1.2, 0, { nodeId: `res_i2_${wood ? 'firewood' : 'stones'}_${n}`, kind: 'resource', id: wood ? 'firewood' : 'stones', name: wood ? 'Dry Driftwood' : 'Granite Stones', basePos: mesh.position.clone() }); n++;
    }
  }
  function registerWorldEntity(visual, hitRadius, hitHeight, hitOffsetY, meta) {
    if (meta.kind === 'resource' && visual.isGroup) bake(visual);
    scene.add(visual);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(hitRadius, hitRadius, hitHeight, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(visual.position.x, visual.position.y + hitOffsetY, visual.position.z);
    hit.userData = Object.assign({ visual }, meta);
    scene.add(hit);
    rayTargets.push(hit);
    const entry = Object.assign({ visual, hit }, meta);
    worldEntries.push(entry);
    return entry;
  }

  const OLD_SEED = 8423; let builtSeed = 0, builtPlan = 0;
  function populateWorldEntities() {
    // Every game has its own number (worldSeed), from which plants, stones and animals get their places. Games from before the numbers use 8423.
    builtPlan = PS.state.get().islandPlan || 1;
    const S0 = builtSeed = PS.state.get().worldSeed || OLD_SEED, own = k => S0 === OLD_SEED ? k : (k * 31 + S0) % 2147483645 + 1;
    let seed = S0;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    const rockMat = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture('granite') });
    const basaltMat = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture('basalt') });
    const flintMat = new THREE.MeshPhongMaterial({ color: 0xd8cce0, map: PS.tex.getStoneTexture('flint'), shininess: 90, specular: 0xffffff, transparent: true, opacity: 0.92 });   // translucent milky chalcedony
    for (let i = 0; i < 90; i++) {
      const vol = i >= 50, a = rand() * Math.PI * 2, rr = 20 + rand() * 80;
      const u = vol ? 0 : (PLAN.ridge.u - 13 + rand() * 32) * WS, v = vol ? 0 : (PLAN.ridge.v - 15 + rand() * 32) * WS;
      const { x, z } = vol ? { x: VOLC.x + Math.cos(a) * rr, z: VOLC.z + Math.sin(a) * rr } : toWorld(u, v), y = getTerrainHeight(x, z);
      if (y > 4.4 && VENTS.every(v => Math.hypot(x - v.x, z - v.z) > 9)) {
        const r = 1.1 + rand() * 1.3;
        const b = rockMesh(vol ? basaltMat : rockMat, r, i, 1, 1, 0.9); b.rotation.y = rand() * 6;
        b.position.set(x, y + r * 0.4, z); b.castShadow = true; b.receiveShadow = true; stones.push(b);
        staticColliders.push({ x, z, r: r * 0.88 });
      }
    }

    Object.values(PS.DATA.PLANTS).forEach(p => {
      if (p.habitat === 'mangrove') {   // a mangrove stand in the tidal mud around the stream mouth
        const { x: mx, z: mz } = streamMouth();
        let n = 0;
        for (let t = 0; t < 6000 && n < 14; t++) {
          const o = toWorld((rand() - 0.5) * 80, -30 + rand() * 38), x = mx + o.x, z = mz + o.z, y = getTerrainHeight(x, z);
          if (y < -0.55 || y > 0.45 || isInStreamChannel(x, z) || staticColliders.some(c => Math.hypot(c.x - x, c.z - z) < 3.2)) continue;
          const t3 = createHybridTree3D(p, rand); t3.group.position.set(x, Math.max(y, -0.3), z); t3.group.rotation.y = rand() * 6.28;
          registerWorldEntity(t3.group, 1.35, 5.4, 2.5, { nodeId: `plant_${p.id}_${n}`, kind: 'plant', id: p.id, isTree3D: true, fruitMeshes: t3.fruitMeshes, canopyMats: t3.canopyMats, basePos: t3.group.position.clone(), phase: rand() * 6.28 });
          staticColliders.push({ x, z, r: 1.2 }); n++;
        }
        return;
      }
      if (p.habitat === 'backshore') return;   // see populateBackShore
      let placed = 0, tries = 0, targetCount = p.cat === 'Core' ? 10 : 8;
      while (placed < targetCount && tries < 1200) {
        tries++;
        const isl2 = p.island === 2;
        const x = isl2 ? I2.x + (rand() - 0.5) * 2 * I2.R : (rand() - 0.5) * 106 * WS, z = isl2 ? I2.z + (rand() - 0.5) * 2 * I2.R : (rand() - 0.5) * 106 * WS;
        const b = getBiomeAt(x, z), y = getTerrainHeight(x, z);
        const okBiome = isl2 ? (b === p.biome || (p.biome === 'stream' && b === 'forest') || (tries > 300 && (b === 'clearing' || b === 'forest'))) && !isInSpring(x, z) : ((b === p.biome) || (tries > 800 && y > 0.5 && y < 8.4));
        if (okBiome && y > 0.42 && y < 9.2 && Math.hypot(x - PLAN.start.x, z - PLAN.start.z) > 4.5 && !isLavaField(x, z) && !isInStreamChannel(x, z)) {
          const nodeId = `plant_${p.id}_${placed}`;
          if (p.tree3D) {
            const built3D = createHybridTree3D(p, rand);
            built3D.group.position.set(x, y, z); built3D.group.rotation.y = rand() * Math.PI * 2;
            registerWorldEntity(built3D.group, 1.35, 5.4, 2.5, {
              nodeId, kind: 'plant', id: p.id, isTree3D: true,
              fruitMeshes: built3D.fruitMeshes, canopyMats: built3D.canopyMats,
              basePos: built3D.group.position.clone(), phase: rand() * 6.28
            });
            staticColliders.push({ x, z, r: 0.42 });
          } else {
            const h = createHerb3D(p, rand);
            h.group.position.set(x, y - 0.03, z); h.group.rotation.y = rand() * 6.28;
            registerWorldEntity(h.group, 0.85, 1.6, 0.7, {
              nodeId, kind: 'plant', id: p.id, isTree3D: true, isHerb3D: true, herbBody: h.body,
              fruitMeshes: h.fruitMeshes, canopyMats: null, basePos: h.group.position.clone(), phase: rand() * 6.28
            });
          }
          placed++;
        }
      }
    });

    worldEntries.forEach(e => {   // rope badges over the fibre plants
      if (e.kind !== 'plant' || !PS.guide || !PS.guide.isFibre(e.id)) return;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: getFibreBadgeTexture(), transparent: true, depthWrite: false }));
      const big = e.id === 'sisal', sc = big ? 1.0 : 0.7; sp.scale.set(sc, sc, sc);
      sp.position.set(e.basePos.x, e.basePos.y + (big ? 2.35 : 2.6), e.basePos.z); sp.userData = { entry: e, y0: sp.position.y, phase: e.phase || 0 };
      scene.add(sp); fibreBadges.push(sp);
    });
    buildIsland2AndRuins(rand, rockMat); bakeStones();
    const woodMat = new THREE.MeshLambertMaterial({ map: PS.tex.getTrunkTexture('drift') });
    const palmFrondMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });   // dead fronds: straw and brown
    for (let i = 0; i < 120; i++) {
      const a = rand() * Math.PI * 2, r = (34 + rand() * 19) * WS * (PLAN.seed === OLD_SEED ? 1 : coastRadiusAt(a) / (56 * WS));   // the drift line follows the bays
      const x = Math.cos(a) * r, z = Math.sin(a) * r, y = getTerrainHeight(x, z);
      if (y > 0.38 && y < 3.4) {
        const mod = i % 3;
        let mesh, resId, resName;
        if (mod === 0 && i % 2 === 0) {   // a whole trunk washed ashore: one heavy log for building
          mesh = new THREE.Mesh(PS.models.driftGeo(0.23, 0.3, 3.4), woodMat);
          mesh.rotation.z = Math.PI / 2; mesh.rotation.y = rand() * 3.14;
          resId = 'log'; resName = 'Driftwood Log';
        } else if (mod === 0) {
          mesh = new THREE.Mesh(PS.models.driftGeo(0.12, 0.17, 1.65), woodMat);
          mesh.rotation.z = Math.PI / 2; mesh.rotation.y = rand() * 3.14;
          resId = 'firewood'; resName = 'Dry Driftwood';
        } else if (mod === 1) {
          const bas = i % 2 === 0;   // volcanic island: black basalt pebbles lie beside grey granite
          mesh = rockMesh(bas ? basaltMat : rockMat, 0.42, i);
          resId = bas ? 'basalt' : 'stones'; resName = bas ? 'Black Basalt' : 'Granite Stones';
        } else {
          mesh = new THREE.Group();   // two fallen fronds lying on the sand
          for (let k = 0; k < 2; k++) {
            const f = new THREE.Mesh(PS.models.pinnateGeo(2.4, 0.2, true), palmFrondMat);
            f.rotation.order = 'YXZ'; f.rotation.y = rand() * 6.28; f.rotation.x = -Math.PI / 2 + 0.06; f.position.set((rand() - 0.5) * 0.4, -0.16 + k * 0.03, (rand() - 0.5) * 0.4);
            f.castShadow = true; mesh.add(f);
          }
          resId = 'palm_fronds'; resName = 'Fallen Palm Fronds';
        }
        mesh.position.set(x, y + 0.22, z); mesh.castShadow = true;
        registerWorldEntity(mesh, 0.95, 1.2, 0, { nodeId: `res_${resId}_${i}`, kind: 'resource', id: resId, name: resName, basePos: mesh.position.clone() });
      }
    }

    // Thatch grass (Imperata) in the open clearings: tall pale tussocks with silvery plumes
    { const G = PS.DATA.BIOME.THATCH && PS.DATA.BIOME.THATCH.grass;
      if (G) {
        const gMat = addWind(new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xe6d8a0 }), 0.35), plumeMat = new THREE.MeshLambertMaterial({ color: 0xf2efe6, emissive: 0x5a564c }), plumeGeo = PS.models.bumpy(0.035, 0.8, 5, 70, 0.35);
        for (let i = 0, n = 0; i < 3000 && n < G.patches; i++) {
          const x = (rand() - 0.5) * 100 * WS, z = (rand() - 0.5) * 100 * WS, y = getTerrainHeight(x, z);
          if (getBiomeAt(x, z) !== 'clearing' || y < 0.8 || y > 9 || isInStreamChannel(x, z) || staticColliders.some(c => Math.hypot(c.x - x, c.z - z) < 3)) continue;
          const g = new THREE.Group();
          for (let k = 0; k < 6; k++) {
            const t = new THREE.Mesh(grassTuftGeo(), gMat); t.position.set((rand() - 0.5) * 0.9, 0, (rand() - 0.5) * 0.9); t.rotation.y = rand() * 6.28; t.scale.set(2.2, 3.4 + rand() * 1.2, 2.2); g.add(t);
            if (k % 2 === 0) { const pl = new THREE.Mesh(plumeGeo, plumeMat); pl.position.set(t.position.x, 1.45 + rand() * 0.3, t.position.z); g.add(pl); }
          }
          g.position.set(x, y - 0.02, z);
          registerWorldEntity(g, 0.9, 1.4, 0.4, { nodeId: `res_straw_${n}`, kind: 'resource', id: G.id, name: G.name, basePos: g.position.clone() }); n++;
        }
      }
    }
    // Black basalt on the lava field: heaps of loose, hand-sized stones; the big lava blocks keep clear of them (basaltSpots)
    let bsd = own(777001); const bh = () => (bsd = bsd * 16807 % 2147483647) / 2147483647;
    const looseMat = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture('basalt'), color: 0xb0a89e });
    const basaltHeap = (x, y, z, n) => {
      const mesh = new THREE.Group();
      for (let k = 0; k < 6; k++) { const st = rockMesh(looseMat, 0.13 + bh() * 0.07, n * 9 + k + 300); st.position.set((bh() - 0.5) * 0.6, (k > 3 ? 0.12 : 0), (bh() - 0.5) * 0.6); st.scale.y *= 0.75; st.castShadow = true; mesh.add(st); }
      mesh.position.set(x, y + 0.08, z); basaltSpots.push([x, z]);
      registerWorldEntity(mesh, 0.75, 0.7, 0, { nodeId: `res_basalt_lava_${n}`, kind: 'resource', id: 'basalt', name: 'Loose Black Basalt (lava field)', basePos: mesh.position.clone() });
    };
    for (let i = 0, n = 0; i < 400 && n < 18; i++) {
      const a = -Math.PI / 2 + (rand() - 0.5) * 1.5, r = 40 + rand() * 90, { x, z } = volcPoint(Math.cos(a) * r, Math.sin(a) * r), y = getTerrainHeight(x, z);
      if (!isLavaField(x, z) || y < 0.6 || y > 30) continue;
      basaltHeap(x, y, z, n); n++;
    }
    for (let i = 0, n = 18; i < 600 && n < 30; i++) {   // more heaps, from their own generator: the world's sequence stays as it was
      const a = -Math.PI / 2 + (bh() - 0.5) * 1.6, r = 35 + bh() * 95, { x, z } = volcPoint(Math.cos(a) * r, Math.sin(a) * r), y = getTerrainHeight(x, z);
      if (!isLavaField(x, z) || y < 0.6 || y > 30) continue;
      basaltHeap(x, y, z, n); n++;
    }
    if (S0 === OLD_SEED) seed = 1215784103;   // the lava field is shorter now: go on where the old sequence was, so nothing moves in older games
    // Common grey granite: scattered over the lowland, the ridge and the stream banks
    for (let i = 0, n = 0; i < 900 && n < 24; i++) {
      const x = (rand() - 0.5) * 110 * WS, z = (rand() - 0.5) * 110 * WS, y = getTerrainHeight(x, z);
      if (y < 0.6 || y > 12 || isLavaField(x, z) || isOnVolcano(x, z) || isInStreamChannel(x, z)) continue;
      const mesh = rockMesh(rockMat, 0.42, n + 1); mesh.rotation.set(0, rand() * 6, 0);
      mesh.position.set(x, y + 0.22, z); mesh.castShadow = true;
      registerWorldEntity(mesh, 0.95, 1.2, 0, { nodeId: `res_granite_${n}`, kind: 'resource', id: 'stones', name: 'Granite Stones', basePos: mesh.position.clone() }); n++;
    }
    // Purple flint nodules: weathered out on the ridge and washed into the stream gravel
    for (let i = 0, n = 0; i < 600 && n < 18; i++) {
      let q;
      if (n < 10) { const a = rand() * Math.PI * 2, r = rand() * 18 * WS; q = toWorld(PLAN.ridge.u * WS + Math.cos(a) * r, PLAN.ridge.v * WS + Math.sin(a) * r); }
      else { const v = STREAM_Z0 + 10 + rand() * (STREAM_Z1 - STREAM_Z0 - 20); q = streamPoint(v, (rand() < 0.5 ? -1 : 1) * (getStreamHalfWidth(v) + 0.6 + rand() * 1.5)); }
      const { x, z } = q, y = getTerrainHeight(x, z);
      if (y < 0.4 || y > 30 || isOnVolcano(x, z)) continue;
      const mesh = rockMesh(flintMat, 0.24, n + 2, 1.3, 0.8, 1); mesh.rotation.set(0, rand() * 6, 0);
      mesh.position.set(x, y + 0.14, z); mesh.castShadow = true;
      registerWorldEntity(mesh, 0.8, 1.0, 0, { nodeId: `res_flint_${n}`, kind: 'resource', id: 'flint', name: 'Chalcedony Nodule', basePos: mesh.position.clone() }); n++;
    }
    // Obsidian: a short flow of black volcanic glass on one flank of the volcano
    const obsMat = new THREE.MeshPhongMaterial({ color: 0x121218, shininess: 160, specular: 0xb8c8ff });
    for (let i = 0, n = 0; i < 300 && n < 12; i++) {
      const a = rand() * 6.28, r = Math.sqrt(rand()) * OBSIDIAN.r * 0.85, x = OBSIDIAN.x + Math.cos(a) * r, z = OBSIDIAN.z + Math.sin(a) * r, y = getTerrainHeight(x, z);
      const mesh = rockMesh(obsMat, 0.3 + rand() * 0.15, n + 11, 1.3, 0.7, 1); mesh.rotation.set(rand() * 0.5, rand() * 6, rand() * 0.5);
      mesh.position.set(x, y + 0.15, z); mesh.castShadow = true;
      registerWorldEntity(mesh, 0.8, 1.0, 0, { nodeId: `res_obsidian_${n}`, kind: 'resource', id: 'obsidian', name: 'Obsidian (volcanic glass)', basePos: mesh.position.clone() }); n++;
    }
    buildJungleAndLava(rand, basaltMat);
    if (S0 === OLD_SEED) seed = 1572625797;
    buildOverhangs(basaltMat);
    buildJungleUtilityPlants(rand);

    const clayMat = new THREE.MeshLambertMaterial({ color: 0xa9643c }), clayAt = [];
    for (let i = 0; i < 34; i++) {
      const v = STREAM_Z0 + 10 + rand() * (STREAM_Z1 - STREAM_Z0 - 20), side = rand() < 0.5 ? -1 : 1;
      const { x, z } = streamPoint(v, side * (getStreamHalfWidth(v) + 1.2 + rand() * 2.5)), y = getTerrainHeight(x, z);
      if (y < 0.3) continue;
      const mesh = rockMesh(clayMat, 0.5, i, 1.5, 0.5, 1.1); mesh.rotation.y = rand() * 3; mesh.position.set(x, y + 0.08, z); mesh.receiveShadow = true;
      clayAt.push(mesh.position); registerWorldEntity(mesh, 0.95, 1.0, 0, { nodeId: `res_clay_${i}`, kind: 'resource', id: 'clay', name: 'Clay Bank', basePos: mesh.position.clone() });
    }
    // Granite pebbles on the stream banks: fist-sized, rounded by the water, the stones for boiling water in a coconut shell
    const pebbleMat = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture('granite'), color: 0x8f8a84 });
    let psd = own(424242); const pr = () => (psd = psd * 16807 % 2147483647) / 2147483647;   // own generator: the world's sequence stays as it was
    for (let i = 0, n = 0; i < 400 && n < 16; i++) {
      const v = STREAM_Z0 + 6 + pr() * (STREAM_Z1 - STREAM_Z0 - 12), side = pr() < 0.5 ? -1 : 1, { x, z } = streamPoint(v, side * (getStreamHalfWidth(v) + 0.5 + pr() * 0.9)), y = getTerrainHeight(x, z);
      if (y < getSeaLevel() + 0.3 || isInStreamWater(x, z)) continue;
      if (clayAt.some(c => Math.hypot(c.x - x, c.z - z) < 2.2)) continue;
      const mesh = new THREE.Group();
      for (let k = 0; k < 5; k++) { const r = rockMesh(pebbleMat, 0.13 + pr() * 0.06, n * 7 + k + 40); r.position.set((pr() - 0.5) * 0.55, 0, (pr() - 0.5) * 0.55); r.scale.y *= 0.7; r.castShadow = true; mesh.add(r); }
      mesh.position.set(x, y + 0.07, z);
      registerWorldEntity(mesh, 0.6, 0.6, 0, { nodeId: `res_pebbles_${n}`, kind: 'resource', id: 'stones', name: 'Granite Pebbles (stream bank)', basePos: mesh.position.clone() }); n++;
    }

    populateBackShore(own(31337), woodMat, basaltMat);

    const ventRock = new THREE.MeshLambertMaterial({ color: 0x3e3733 });
    const ventGlow = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
    const steamMat = new THREE.MeshBasicMaterial({ color: 0xf2efe8, transparent: true, opacity: 0.4, depthWrite: false });
    VENTS.forEach(v => {
      const y = getTerrainHeight(v.x, v.z), g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.42, 7, 12), ventRock); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; g.add(ring);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 14), ventGlow); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.32; g.add(glow);
      const puffs = [];
      for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), steamMat.clone()); p.userData.t = i / 7; g.add(p); puffs.push(p); }
      const light = new THREE.PointLight(0xff6a20, 1.1, 9); light.position.y = 1; g.add(light);
      g.position.set(v.x, y, v.z);
      registerWorldEntity(g, 1.3, 2.2, 0.8, { nodeId: 'vent_' + v.id, kind: 'vent', id: v.id, name: v.name, basePos: g.position.clone() });
      ventFx.push({ puffs, glow, light });
    });

    Object.values(PS.DATA.FAUNA).forEach(f => {
      if (f.web) {   // one spider per shelter, in a web in a corner under the roof
        for (let k = 0; k < 4; k++) {
          const a3 = createFauna3D(f.id); a3.group.position.set(0, -60, 0); a3.group.rotation.order = 'YXZ'; a3.group.scale.setScalar(2.6);
          const web = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: getWebTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.85 }));
          web.rotation.x = -Math.PI / 2; web.position.set(0, -0.012, 0); web.scale.setScalar(1 / 2.6 * 1.3); a3.group.add(web);
          const e = registerWorldEntity(a3.group, 0.35, 0.6, 0, { nodeId: `fauna_${f.id}_${k}`, kind: 'fauna', id: f.id, isFauna3D: true, faunaBody: a3.body, basePos: a3.group.position.clone(), curX: 0, curZ: 0, phase: rand() * 6.28, homeKind: 'web', slot: k, glow: a3.group.userData.glow });
          e.visual.visible = false; e.hit.userData.inactive = true; spiderPool.push(e);
        }
        return;
      }
      if (f.reef) {   // cone snails on the reef flat
        reefSpots.slice(0, 14).forEach(([x, z], k) => {
          const a3 = createFauna3D(f.id); a3.group.position.set(x, getTerrainHeight(x, z) + 0.02, z); a3.group.rotation.y = rand() * 6.28;
          registerWorldEntity(a3.group, 0.5, 0.8, 0.2, { nodeId: `fauna_${f.id}_${k}`, kind: 'fauna', id: f.id, isFauna3D: true, faunaBody: a3.body, basePos: a3.group.position.clone(), curX: x, curZ: z, phase: rand() * 6.28 });
        });
        return;
      }
      if (f.hidden) return;   // never seen until it is too late (stonefish)
      if (f.roost) {   // a colony of fruit bats: hangs in its roost tree by day, flies out to the fruit trees at night
        for (let k = 0; k < 9; k++) {
          const a3 = createFauna3D(f.id); a3.group.position.set(0, -60, 0); a3.group.rotation.order = 'YXZ'; a3.group.scale.setScalar(1.3);
          const e = registerWorldEntity(a3.group, 0.6, 0.9, 0, { nodeId: `fauna_${f.id}_${k}`, kind: 'fauna', id: f.id, isFauna3D: true, faunaBody: a3.body,
            basePos: a3.group.position.clone(), curX: 0, curZ: 0, phase: rand() * 6.28, homeKind: 'roost', slot: k, wings: a3.group.userData.wings || [] });
          batPool.push(e);
        }
        return;
      }
      if (f.id === 'gecko' || f.id === 'rodent') {   // geckos live on shelter walls, rats sniff at ground piles: a pool placed each frame
        // The pool keeps every id the earlier wild animals had (10 per kind + 3 on the neighbouring island), so a pet tamed in an older game still shows.
        const ids = [...Array(10).keys()].map(k => `fauna_${f.id}_${k}`).concat([0, 1, 2].map(k => `fauna_${f.id}_i2_${k}`));
        ids.forEach(nodeId => {
          const a3 = createFauna3D(f.id); a3.group.position.set(0, -60, 0);
          const e = registerWorldEntity(a3.group, 0.95, 1.45, 0.3, {
            nodeId, kind: 'fauna', id: f.id, isFauna3D: true, faunaBody: a3.body, collar: a3.group.userData.collar,
            basePos: a3.group.position.clone(), curX: 0, curZ: 0, phase: rand() * 6.28, homeKind: f.id === 'gecko' ? 'shelter' : 'pile'
          });
          if (f.id === 'gecko') { e.hit.scale.set(0.4, 0.6, 0.4); e.visual.rotation.order = 'YXZ'; geckoPool.push(e); }
          else { e.hit.scale.set(0.32, 0.26, 0.32); e.hitLift = 0.14; ratPool.push(e); }
          e.hit.userData.tight = true;   // a tight box round the rat: the crosshair must be on it
          e.visual.visible = false; e.hit.userData.inactive = true;
        });
        return;
      }
      let placed = 0, tries = 0, count = f.id === 'tortoise' ? 5 : 10;
      while (placed < count && tries < 900) {
        tries++;
        const x = (rand() - 0.5) * 106 * WS, z = (rand() - 0.5) * 106 * WS;
        const b = getBiomeAt(x, z), y = getTerrainHeight(x, z);
        const valid = f.id === 'fish' ? isFishWater(x, z) : (b === f.biome && isLandForFauna(x, z));
        if (valid) {
          const a3 = createFauna3D(f.id);
          a3.group.position.set(x, f.id === 'fish' ? getFishSurfaceY(x, z) - 0.08 : Math.max(0.32, y), z);
          const entry = registerWorldEntity(a3.group, 0.95, 1.45, 0.3, {
            nodeId: `fauna_${f.id}_${placed}`, kind: 'fauna', id: f.id, isFauna3D: true, faunaBody: a3.body, collar: a3.group.userData.collar,
            basePos: a3.group.position.clone(), curX: x, curZ: z, phase: rand() * 6.28
          });
          if (f.id === 'tortoise' && !petTortoiseEntry) petTortoiseEntry = entry;
          placed++;
        }
      }
      const n2 = { crab: 4, fish: 5 }[f.id] || 0;   // a few on the neighbouring island too
      for (let k = 0, tries2 = 0; k < n2 && tries2 < 400; tries2++) {
        const a = Math.random() * 6.28, r = I2.R * (f.id === 'fish' ? 0.95 + Math.random() * 0.3 : Math.random() * 0.9), x = I2.x + Math.cos(a) * r, z = I2.z + Math.sin(a) * r;
        const ok = f.id === 'fish' ? isFishWater(x, z) : isLandForFauna(x, z) && (f.id !== 'crab' || getBiomeAt(x, z) === 'beach');
        if (!ok) continue;
        const a3 = createFauna3D(f.id); a3.group.position.set(x, f.id === 'fish' ? getFishSurfaceY(x, z) - 0.08 : getTerrainHeight(x, z), z);
        registerWorldEntity(a3.group, 0.95, 1.45, 0.3, { nodeId: `fauna_${f.id}_i2_${k}`, kind: 'fauna', id: f.id, isFauna3D: true, faunaBody: a3.body, collar: a3.group.userData.collar, basePos: a3.group.position.clone(), curX: x, curZ: z, phase: Math.random() * 6.28 }); k++;
      }
      if (f.id === 'fish') for (let k = 0; k < 4; k++) {   // fish in the plunge pool under the lower waterfall
        const pc = brookPoolCenter(), a = rand() * 6.28, r = rand() * BROOK.PR * 0.55, x = pc.x + Math.cos(a) * r, z = pc.z + Math.sin(a) * r;
        const a3 = createFauna3D('fish'); a3.group.position.set(x, BROOK.P - 0.08, z);
        registerWorldEntity(a3.group, 0.95, 1.45, 0.3, { nodeId: `fauna_fish_pool_${k}`, kind: 'fauna', id: 'fish', isFauna3D: true, faunaBody: a3.body, basePos: a3.group.position.clone(), curX: x, curZ: z, phase: rand() * 6.28 });
      }
    });
    populateSurfFish(own(5501));
  }

  /** The far shore behind the volcano: plants that grow only there, common beach plants, and what the sea throws up. Its own generator: the rest of the island stays as it was. */
  function populateBackShore(sd, woodMat, basaltMat) {
    const rand = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
    const spot = (lo, hi, gap) => {
      for (let t = 0; t < 900; t++) {
        const a = (rand() - 0.5) * 2, d = 100 + rand() * 60, { x, z } = volcPoint(Math.sin(a) * d, -Math.cos(a) * d), y = getTerrainHeight(x, z);
        if (y < lo || y > hi || PS.terrain.backShore(x, z) < 0.35 || lavaFactor(x, z) > 0.2 || taken.some(q => Math.hypot(q[0] - x, q[1] - z) < gap)) continue;
        taken.push([x, z]); return { x, y, z };
      }
      return null;
    };
    const taken = [], P = PS.DATA.PLANTS, list = PS.DATA.BIOME.BACK_SHORE || [];
    list.forEach(([id, count, lo, hi]) => {
      const p = P[id]; if (!p) return;
      for (let n = 0; n < count; n++) {
        const q = spot(lo, hi, p.tree3D ? 5 : 3); if (!q) break;
        const b = p.tree3D ? createHybridTree3D(p, rand) : createHerb3D(p, rand); b.group.position.set(q.x, p.tree3D ? q.y : q.y - 0.03, q.z); b.group.rotation.y = rand() * 6.28;
        const meta = { nodeId: `plant_${id}_back_${n}`, kind: 'plant', id, isTree3D: true, fruitMeshes: b.fruitMeshes, canopyMats: b.canopyMats || null, basePos: b.group.position.clone(), phase: rand() * 6.28 };
        if (p.tree3D) { registerWorldEntity(b.group, 1.35, 5.4, 2.5, meta); staticColliders.push({ x: q.x, z: q.z, r: 0.42 }); }
        else registerWorldEntity(b.group, 0.85, 1.6, 0.7, Object.assign(meta, { isHerb3D: true, herbBody: b.body }));
      }
    });
    for (let n = 0; n < 14; n++) {   // the current brings driftwood round to this side; pebbles of lava lie among it
      const q = spot(0.4, 1.5, 4); if (!q) break;
      const kind = n % 4 === 0 ? 'log' : n % 4 === 3 ? 'basalt' : 'firewood';
      const mesh = kind === 'basalt' ? rockMesh(basaltMat, 0.42, n + 50) : new THREE.Mesh(kind === 'log' ? PS.models.driftGeo(0.23, 0.3, 3.4) : PS.models.driftGeo(0.12, 0.17, 1.65), woodMat);
      if (kind !== 'basalt') mesh.rotation.z = Math.PI / 2; mesh.rotation.y = rand() * 3.14; mesh.position.set(q.x, q.y + 0.22, q.z); mesh.castShadow = true;
      registerWorldEntity(mesh, 0.95, 1.2, 0, { nodeId: `res_${kind}_back_${n}`, kind: 'resource', id: kind, name: { log: 'Driftwood Log', firewood: 'Dry Driftwood', basalt: 'Black Basalt' }[kind], basePos: mesh.position.clone() });
    }
  }
  /** Small fish feeding where the waves break: along every beach, close enough to wade to. */
  function populateSurfFish(sd) {
    const rand = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }, at = [];
    for (let t = 0; t < 1500 && at.length < 18; t++) {
      const a = rand() * 6.28, ca = Math.cos(a), sa = Math.sin(a); let r = 330;
      while (r > 60 && getTerrainHeight(ca * r, sa * r) < -0.44 - rand() * 0.14) r -= 0.5;
      const x = ca * r, z = sa * r, h = getTerrainHeight(x, z);
      if (h > -0.15 || getTerrainHeight(ca * (r - 9), sa * (r - 9)) < 0.15 || isInStreamChannel(x, z) || at.some(q => Math.hypot(q[0] - x, q[1] - z) < 25)) continue;
      at.push([x, z]);
      const a3 = createFauna3D('fish'); a3.group.position.set(x, getSeaLevel() - 0.08, z);
      registerWorldEntity(a3.group, 0.95, 1.45, 0.3, { nodeId: `fauna_fish_surf_${at.length - 1}`, kind: 'fauna', id: 'fish', isFauna3D: true, faunaBody: a3.body, basePos: a3.group.position.clone(), curX: x, curZ: z, phase: rand() * 6.28 });
    }
  }

  /** 'down' (felled, leaves and branches on), 'noleaves' (leaves stripped), 'nobranches' (branches cut, leaves lie beside),
      'stump' (trunk taken away) or null (standing). */
  function getFelledState(nodeId) {
    const s = PS.state.get(), f = s && s.felled && s.felled[nodeId];
    return f || null;   // a felled plant never grows back
  }
  /** Leafy shoots on a stump: null if this stump never sprouts (single-stemmed palm, uprooted tree), else { leafy, days left }. */
  function getStumpSprout(nodeId, id) {
    const fi = PS.DATA.FELL_INFO[id], s = PS.state.get();
    if (!fi || !fi.sprout || !s || (s.uprooted && s.uprooted[nodeId])) return null;
    if (!s.sproutFrom) s.sproutFrom = {};
    if (s.sproutFrom[nodeId] == null) s.sproutFrom[nodeId] = PS.state.getCurrentTotalDays();   // stumps from older saves start now
    const left = s.sproutFrom[nodeId] + fi.sprout - PS.state.getCurrentTotalDays();
    return { leafy: left <= 0, days: Math.max(0, left) };
  }
  function stumpFateText(id) {
    const fi = PS.DATA.FELL_INFO[id];
    if (!fi.sprout && fi.type !== 'palm' && fi.sproutNote) return fi.sproutNote;
    if (!fi.sprout) return 'This palm grows from a single bud at the top: felled, it dies and does not sprout again.';
    return `${fi.sproutNote ? fi.sproutNote + ' ' : ''}Leafy shoots will come up from the stump in about ${fi.sprout} days, but no new fruiting plant grows from it.`;
  }
  function stumpStatusText(nodeId, id) {
    const s = PS.state.get(), sp = getStumpSprout(nodeId, id);
    if (s.uprooted && s.uprooted[nodeId]) return 'Only the hole of the uprooted tree is left; nothing grows back here.';
    if (!sp) return 'Only a dead stump is left: this palm does not sprout again.';
    if (sp.leafy) return '🌿 Leafy shoots grow on the stump: E cuts them for leaves. It will never fruit again.';
    return `Only a stump is left. Leafy shoots come up in ~${sp.days.toFixed(1)}d; it will never fruit again.`;
  }
  /** Visual key of a felled plant: its state, plus '+' once the stump has leafy shoots. */
  function fallenKey(e) {
    const fs = getFelledState(e.nodeId); if (!fs) return null;
    const sp = fs === 'stump' && getStumpSprout(e.nodeId, e.id);
    if (sp && sp.leafy) return 'stump+';
    const cut = fs !== 'stump' && (PS.state.get().trunkCut || {})[e.nodeId];
    return cut ? `${fs}#${cut}` : fs;   // the trunk gets shorter as it is chopped up
  }
  /** True when a stump has put out shoots since the world was last drawn (checked as time passes). */
  function sproutsDue() {
    return worldEntries.some(e => e.fallenState === 'stump' && fallenKey(e) === 'stump+');
  }
  const fellMats = {};
  function buildFallenTree(e, state) {
    const chopped = +(state.split('#')[1] || 0); state = state.split('#')[0];
    if (!fellMats.bark) { fellMats.bark = new THREE.MeshLambertMaterial({ map: PS.tex.getBarkTexture() }); fellMats.cut = new THREE.MeshLambertMaterial({ color: 0xd9b98a }); fellMats.frond = new THREE.MeshLambertMaterial({ map: PS.tex.getPalmFrondTexture(), alphaTest: 0.4, side: THREE.DoubleSide }); }
    const fi = PS.DATA.FELL_INFO[e.id], g = new THREE.Group(), palm = fi.type === 'palm', bp = e.basePos;
    const sc = fi.type === 'shrub' ? 0.35 : (e.id === 'papaya' ? 0.7 : 1), sH = fi.type === 'shrub' ? 0.18 : 0.45;
    const st0 = PS.state.get(), uprooted = !!(st0.uprooted && st0.uprooted[e.nodeId]);
    if (uprooted) {   // torn out by the storm: a hole in the ground and, while the trunk lies there, its upturned root plate
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.95 * sc + 0.2, 16), new THREE.MeshLambertMaterial({ color: 0x4a3524 })); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.03; g.add(hole);
      if (state !== 'stump') {
        const R = 1.0 * sc + 0.15, cy = R * 0.85;
        const plate = new THREE.Mesh(blobGeo(), new THREE.MeshLambertMaterial({ color: 0x6b4a30 }));   // lumpy clod of earth held by the roots
        plate.scale.set(0.42, R * 0.95, R); plate.position.set(0.1, cy, 0); plate.castShadow = true; g.add(plate);
        for (let k = 0; k < 9; k++) {   // root ends sticking out of the rim of the clod
          const a = k * 0.7 + (k % 2) * 0.3, len = (0.5 + (k % 3) * 0.25) * (0.6 + sc * 0.4), r = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.05, len, 5), fellMats.bark);
          r.rotation.x = a; r.position.set(-0.05 - (k % 2) * 0.15, cy + Math.cos(a) * (R * 0.85 + len * 0.4), Math.sin(a) * (R * 0.85 + len * 0.4)); g.add(r);
        }
      }
    } else {
      const stump = new THREE.Mesh(new THREE.CylinderGeometry((palm ? 0.2 : 0.26) * sc, (palm ? 0.24 : 0.34) * sc, sH, 12), fellMats.bark); stump.position.y = sH / 2; stump.castShadow = true; g.add(stump);
      const top = new THREE.Mesh(new THREE.CircleGeometry((palm ? 0.2 : 0.26) * sc, 12), fellMats.cut); top.rotation.x = -Math.PI / 2; top.position.y = sH + 0.001; g.add(top);
    }
    if (state === 'stump+') {   // leafy shoots around the cut stump (suckers with small fronds on a clumping palm)
      const top = uprooted ? 0.05 : sH, rr = (palm ? 0.2 : 0.26) * sc;
      if (palm) for (let k = 0; k < 5; k++) {
        const f = new THREE.Mesh(frondGeo(0.25, 0.9, 0.3, 0.1), fellMats.frond); f.rotation.order = 'YXZ'; f.rotation.y = k * 1.26; f.rotation.x = -0.75;
        f.position.set(Math.cos(k * 1.26) * (rr + 0.15), 0.05, Math.sin(k * 1.26) * (rr + 0.15)); g.add(f);
      } else {
        const pc = PS.DATA.PLANTS[e.id] && PS.DATA.PLANTS[e.id].color, lm = new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(/^#[0-9a-f]{6}$/i.test(pc || '') ? pc : '#4f8f3a') });
        for (let k = 0; k < 5; k++) {
          const a = k * 1.26, h = (0.35 + (k % 2) * 0.2) * (fi.type === 'shrub' ? 0.7 : 1);
          const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, h, 4), new THREE.MeshLambertMaterial({ color: 0x5f7a32 }));
          sh.position.set(Math.cos(a) * rr * 0.8, top + h / 2, Math.sin(a) * rr * 0.8); sh.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); g.add(sh);
          const lf = new THREE.Mesh(blobGeo(), lm); lf.scale.set(0.14, 0.1, 0.14); lf.position.set(Math.cos(a) * (rr * 0.8 + 0.1), top + h, Math.sin(a) * (rr * 0.8 + 0.1)); lf.castShadow = true; g.add(lf);
        }
      }
    }
    if (state === 'stump' || state === 'stump+') { g.position.set(bp.x, getTerrainHeight(bp.x, bp.z), bp.z); g.rotation.y = e.visual.rotation.y; scene.add(g); return g; }
    const rooted = g.children.length, L = (palm ? 7.5 : 5.5) * (fi.type === 'shrub' ? 0.3 : sc), R = (palm ? 0.15 : 0.18) * sc, y0 = Math.max(0.08, 0.25 * sc);
    const gone = fi.logs ? Math.min(1, chopped / fi.logs) : 0, R1 = (palm ? 0.2 : 0.26) * sc, Rc = R1 + (R - R1) * gone, Lt = L * (1 - gone), x0 = 0.5 * sc + L * gone;
    if (Lt > 0.01) {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(R, Rc, Lt, 10), fellMats.bark);
      tr.rotation.z = Math.PI / 2; tr.position.set(x0 + Lt / 2, y0, 0); tr.castShadow = true; g.add(tr);
      if (gone) { const face = new THREE.Mesh(new THREE.CircleGeometry(Rc, 14), fellMats.cut); face.rotation.y = -Math.PI / 2; face.position.set(x0 - 0.002, y0, 0); g.add(face); }
    }
    const leaves = state === 'down' || state === 'nobranches', branches = fi.fw > 0 && (state === 'down' || state === 'noleaves');
    const pc = PS.DATA.PLANTS[e.id] && PS.DATA.PLANTS[e.id].color, cm = new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(/^#[0-9a-f]{6}$/i.test(pc || '') ? pc : '#3f7a35') });
    const end = L + 0.5 * sc;
    if (branches) for (let k = 0; k < 5; k++) {   // side branches spreading from the upper trunk
      const len = (1.6 + (k % 2) * 0.6) * (fi.type === 'shrub' ? 0.45 : 1), sg = k % 2 ? 1 : -1, b = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * sc + 0.01, 0.07 * sc + 0.01, len, 6), fellMats.bark);
      b.rotation.order = 'YXZ'; b.rotation.x = sg * 1.15; b.rotation.y = -0.5 * sg;
      b.position.set(end - (0.25 + k * 0.16) * L * 0.55, y0 + 0.1, sg * len * 0.42); b.castShadow = true; g.add(b);
    }
    if (leaves && palm) for (let k = 0; k < 7; k++) {
      const f = new THREE.Mesh(frondGeo(0.8 * sc, 2.6 * sc, 0.3, 0.1), fellMats.frond); f.rotation.order = 'YXZ'; f.rotation.y = -Math.PI / 2 + (k - 3) * 0.35; f.rotation.x = -1.35; f.position.set(end, y0, 0); g.add(f);
    } else if (leaves && branches) {   // the crown still on its branches
      const cs = fi.type === 'shrub' ? 0.45 : 1;
      for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(blobGeo(), cm); c.scale.set(1.6 * cs, 1.0 * cs, 1.4 * cs); c.position.set(end - 0.4 * cs + k * 0.7 * cs, 0.8 * cs, (k - 1) * 0.9 * cs); c.castShadow = true; g.add(c); }
    } else if (leaves) {   // branches cut away: the leafy twigs lie in a low heap beside the trunk
      const cs = fi.type === 'shrub' ? 0.45 : 1;
      for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(blobGeo(), cm); c.scale.set(1.1 * cs, 0.35 * cs, 0.9 * cs); c.position.set(L * 0.35 + k * 0.9 * cs, 0.2 * cs, 1.6 * cs); g.add(c); }
    }
    {   // the trunk lies along the slope: neither buried in the hill nor hanging in the air
      const ry = e.visual.rotation.y, h = t => getTerrainHeight(bp.x + Math.cos(ry) * t, bp.z - Math.sin(ry) * t), h0 = h(0), lie = new THREE.Group();
      let tilt = Math.atan2(h(L) - h0, L); for (let t = 0.5; t < L; t += 0.5) tilt = Math.max(tilt, Math.atan2(h(t) - h0 - 0.1, t));   // resting on the highest bump
      lie.rotation.z = Math.max(-0.7, Math.min(0.7, tilt)); g.children.slice(rooted).forEach(c => lie.add(c)); g.add(lie);
    }
    g.position.set(bp.x, getTerrainHeight(bp.x, bp.z), bp.z); g.rotation.y = e.visual.rotation.y;
    scene.add(g); return g;
  }

  /** The whole lying tree can be aimed at, not only the place where it stood: an invisible box along its trunk and crown. */
  function fallenPickBox(e) {
    const g = e.fallen; if (e.fallenState === 'stump' || !g || /^stump/.test(fallenKey(e) || '')) return null;
    const ry = g.rotation.y, at = g.position.clone(); g.rotation.y = 0; g.position.set(0, 0, 0); g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g), len = b.max.x - b.min.x;
    g.rotation.y = ry; g.position.copy(at); g.updateMatrixWorld(true);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(len, Math.max(0.9, b.max.y), Math.max(1.2, b.max.z - b.min.z)), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set((b.min.x + b.max.x) / 2, Math.max(0.9, b.max.y) / 2, (b.min.z + b.max.z) / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(at); hit.rotation.y = ry;
    hit.userData = e.hit.userData; scene.add(hit); hit.updateMatrixWorld(true); rayTargets.push(hit); return hit;
  }
  /** Felled trees lying within reach of the player, nearest first (for the action menu, when something else is in the way). */
  function getFelledInReach(max = 3.5) {
    const p = PS.state.get().player, out = [];
    worldEntries.forEach(e => {
      if (!e.fallenHit) return; const G = e.fallenHit.geometry.parameters, q = e.fallenHit.worldToLocal(new THREE.Vector3(p.x, e.fallenHit.position.y, p.z));
      const d = Math.hypot(Math.max(0, Math.abs(q.x) - G.width / 2), Math.max(0, Math.abs(q.z) - G.depth / 2)); if (d <= max) out.push({ target: e.hit, dist: d });
    });
    return out.sort((a, b) => a.dist - b.dist);
  }

  function refreshNodeStates() {
    const L2 = PS.state.get() && PS.state.get().level2;
    worldEntries.forEach(e => {
      if (e.kind === 'crate') { const show = !!L2 && L2.spot === e.crateIdx && !L2.crateOpened; if (show && e.fill) { e.fill(); e.fill = null; } e.visual.visible = show; e.hit.userData.depleted = !show; return; }
      const depleted = PS.state.isNodeDepleted(e.nodeId);
      const fs = PS.DATA.FELL_INFO[e.id] && (e.kind === 'plant' || e.kind === 'resource') ? getFelledState(e.nodeId) : null;
      const fk = fs ? fallenKey(e) : null;
      if (PS.DATA.FELL_INFO[e.id] && (e.kind === 'plant' || e.kind === 'resource')) {
        if ((e.fallenState || null) !== fk) {
          if (e.fallen) { scene.remove(e.fallen); e.fallen = null; }
          if (e.fallenHit) { scene.remove(e.fallenHit); rayTargets.splice(rayTargets.indexOf(e.fallenHit), 1); e.fallenHit = null; }
          if (fk) { e.fallen = buildFallenTree(e, fk); e.fallenHit = fallenPickBox(e); }
          e.hit.userData.fallen = e.fallen;   // the crosshair is tested against what lies there, not against the tree that stood
          e.fallenState = fk; e.visual.visible = !fs;
        }
      }
      if (e.kind === 'plant') {
        const p = PS.DATA.PLANTS[e.id], offSeason = p.fruitSeason && PS.sim && (p.fruitSeason === 'wet') !== PS.sim.getSeason().wet;
        if (e.isTree3D) {
          if (e.fruitMeshes) e.fruitMeshes.forEach(m => { m.visible = !depleted && !offSeason; });
          if (e.visual && e.visual.userData.flowers) e.visual.userData.flowers.visible = PS.DATA.isFlowering(p) && !getFelledState(e.nodeId);
          if (e.canopyMats) {
            const cTex = PS.tex.getCanopyCardTexture(p, depleted);
            e.canopyMats.forEach(mat => { mat.map = cTex; mat.needsUpdate = true; });
          }
        } else if (e.visual.material) {
          e.visual.material.map = PS.tex.getBotanicalTexture(p, depleted);
          e.visual.material.opacity = depleted ? 0.72 : 1.0;
          e.visual.material.needsUpdate = true;
        }
      } else if (e.kind === 'resource' || e.kind === 'fauna') {
        e.visual.visible = !depleted;
        e.hit.visible = false;
        e.hit.userData.depleted = depleted && !(fs && (fs !== 'stump' || fk === 'stump+'));   // a felled jungle tree stays targetable until only a bare stump is left
      }
    });
  }

  function applyCustomTexture(id, tex) {
    worldEntries.forEach(e => {
      if (e.id === id && e.isHerb3D) {   // a photo/sprite of the user's own replaces the 3D model; the procedural texture restores it
        const p = PS.DATA.PLANTS[id], isDefault = p && tex === PS.tex.getBotanicalTexture(p, false);
        if (!e.customSprite) { e.customSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true })); e.customSprite.scale.set(2.45, 2.45, 1); e.customSprite.position.y = 1.1; e.visual.add(e.customSprite); }
        e.customSprite.material.map = tex; e.customSprite.material.needsUpdate = true;
        e.customSprite.visible = !isDefault; e.herbBody.visible = isDefault;
        e.fruitMeshes.forEach(m => { m.visible = isDefault && !PS.state.isNodeDepleted(e.nodeId); });
        return;
      }
      if (e.id === id && e.isFauna3D) {
        const f = PS.DATA.FAUNA[id], isDefault = f && tex === PS.tex.getFaunaTexture(f);
        if (!e.customSprite) { e.customSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true })); e.customSprite.scale.set(1.2, 1.2, 1); e.customSprite.position.y = 0.5; e.visual.add(e.customSprite); }
        e.customSprite.material.map = tex; e.customSprite.material.needsUpdate = true;
        e.customSprite.visible = !isDefault; e.faunaBody.visible = isDefault;
        return;
      }
      if (e.id === id && !e.isTree3D && e.visual && e.visual.material) {
        e.visual.material.map = tex; e.visual.material.needsUpdate = true;
      }
    });
  }


  function rebuildBuiltStructures() {
    builtMeshes.forEach(m => { scene.remove(m); m.traverse(o => { if (o.geometry && o.geometry.userData.own) o.geometry.dispose(); }); }); builtMeshes.length = 0; siteBadges.length = 0; structColliders.length = 0; fireFlames.length = 0; nearGrassAt = null;
    for (let i = rayTargets.length - 1; i >= 0; i--) {
      if (rayTargets[i].userData && rayTargets[i].userData.kind === 'structure') { scene.remove(rayTargets[i]); rayTargets.splice(i, 1); }
    }
    const s = PS.state.get(); if (!s) return;
    s.built.forEach((b, bIdx) => {
      const group = createStructureMeshGroup(b.type, b);
      group.position.set(b.x, b.y, b.z); group.rotation.y = b.rotY || 0;
      scene.add(group); builtMeshes.push(group);
      if (group.userData.clipPlane) group.userData.clipPlane.constant = b.y + group.userData.clipLocalY;
      if (b.type === 'site') {   // a round badge above every building site, seen from afar like a ground pile's
        const top = new THREE.Box3().setFromObject(group).max.y, sy = Math.max(b.y + 2.4, top + 0.7);
        const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: getBadgeTexture('struct_site'), transparent: true, depthWrite: false }));
        badge.scale.set(0.6, 0.6, 1); badge.position.set(b.x, sy, b.z); badge.userData = { phase: bIdx * 1.3, y0: sy, x: b.x, z: b.z };
        scene.add(badge); builtMeshes.push(badge); siteBadges.push(badge);
      }
      const spec = PS.DATA.STRUCTURES.find(st => st.type === b.type);
      if (b.pit) { if (b.plantId && (b.growth >= 45 || b.established)) structColliders.push({ x: b.x, z: b.z, r: 0.3 }); }
      else if (spec && spec.colliderRadius && b.type !== 'pest_border' && b.type !== 'rodent_snare' && b.type !== 'fish_trap') {
        structColliders.push({ x: b.x, z: b.z, r: spec.colliderRadius });
      }
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(b.pit ? 0.8 : 1.5, b.pit ? 0.8 : 1.5, 2.5, 8), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(b.x, b.y + 1.2, b.z); hit.userData = { kind: 'structure', builtIdx: bIdx, type: b.type, visual: group };
      scene.add(hit); rayTargets.push(hit);
    });
  }

  /* ---------- Ground piles: loose heaps of dropped items ---------- */

  function rebuildPiles() {
    if (!scene) return;
    pileMeshes.forEach(m => scene.remove(m)); pileMeshes.length = 0; pileBadges.length = 0;
    for (let i = rayTargets.length - 1; i >= 0; i--) {
      if (rayTargets[i].userData && rayTargets[i].userData.kind === 'pile') { scene.remove(rayTargets[i]); rayTargets.splice(i, 1); }
    }
    const s = PS.state.get(); if (!s || !s.piles) return;
    s.piles.forEach(pile => {
      const group = new THREE.Group(), y = Math.max(0.3, getTerrainHeight(pile.x, pile.z));
      group.position.set(pile.x, y - 0.04, pile.z);
      const mound = new THREE.Mesh(getPileGeo('mound'), getPileMat('#86704f'));
      mound.scale.set(1, 0.3, 1); mound.receiveShadow = true; group.add(mound);

      const tokens = [];
      pile.items.forEach(slot => { for (let n = 0; n < Math.min(slot.qty, 4); n++) tokens.push(slot.id); });
      const shown = tokens.slice(0, 22);
      let seed = pile.id * 977 + 13;
      const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      shown.forEach((id, k) => {
        const kind = pileTokenKind(id), r = 0.16 * Math.sqrt(k + 0.6), a = k * 2.39996;
        const mesh = new THREE.Mesh(getPileGeo(kind), getPileMat(PS.icons ? PS.icons.color(id) : '#c9a66b'));
        const lift = Math.max(0.06, 0.26 - r * 0.32) + (k / shown.length) * 0.05;
        mesh.position.set(Math.cos(a) * r, lift, Math.sin(a) * r);
        mesh.rotation.y = rand() * Math.PI * 2;
        if (kind === 'log' || kind === 'cane' || kind === 'frond' || kind === 'timber') { mesh.rotation.z = Math.PI / 2; mesh.rotation.x = (rand() - 0.5) * 0.4; }
        else if (kind === 'coil') mesh.rotation.x = Math.PI / 2;
        else if (kind === 'fruit') {
          const pd = PS.DATA.PLANTS[id], rad = 0.08 + Math.min(0.08, (pd.weight || 0.4) * 0.05);
          mesh.scale.set(rad, rad * (pd.shape === 'bamboo' ? 1 : 0.9), rad);
        }
        mesh.castShadow = true; group.add(mesh);
      });
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: getPileBadgeTexture(), transparent: true, depthWrite: false }));
      badge.scale.set(0.5, 0.5, 1); badge.position.set(0, 1.25, 0); badge.userData.phase = pile.id * 1.7; badge.userData.pile = pile;
      group.add(badge); pileBadges.push(badge);
      scene.add(group); pileMeshes.push(group);

      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.3, 8), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(pile.x, y + 0.5, pile.z); hit.userData = { kind: 'pile', pileId: pile.id, visual: group };
      scene.add(hit); rayTargets.push(hit);
    });
  }

  function startGhostBuild(type) {
    cancelGhostBuild();
    const spec = PS.DATA.STRUCTURES.find(st => st.type === type); if (!spec) return;
    ghostType = type; ghostRotY = PS.state.get().player.yaw;
    ghostGroup = createStructureMeshGroup(type, { isGhost: true });
    ghostGroup.traverse(obj => { if (obj.isMesh) obj.material = new THREE.MeshBasicMaterial({ color: 0x55e67f, transparent: true, opacity: 0.55, depthWrite: false }); });
    scene.add(ghostGroup);
    const banner = document.getElementById('buildBanner');
    document.getElementById('bbTitle').textContent = `Placing: ${spec.name}`;
    banner.classList.add('open');
  }

  function cancelGhostBuild() {
    if (ghostGroup) { scene.remove(ghostGroup); ghostGroup = null; }
    ghostType = null;
    const banner = document.getElementById('buildBanner');
    if (banner) { banner.classList.remove('open'); banner.classList.remove('invalid'); }
  }

  function rotateGhost() { if (ghostType) { ghostRotY += Math.PI / 8; if (PS.audio) PS.audio.play('click'); } }

  function evaluateGhostPlacement(x, z) {
    const spec = PS.DATA.STRUCTURES.find(st => st.type === ghostType), s = PS.state.get();
    const h = getTerrainHeight(x, z), slope = getTerrainSlope(x, z);
    const inWater = h < 0.36 || isInStreamChannel(x, z);

    if (spec.placementRule === 'overfire') {   // the rain cover goes right over a campfire
      const fire = s.built.find(b => b.type === 'campfire' && Math.hypot(b.x - x, b.z - z) < 1.3);
      if (!fire) return { valid: false, y: Math.max(0.25, h), reason: 'Aim right at your campfire: the cover is built over the fire place.' };
      if (s.built.some(b => b.type === 'fire_cover' && Math.hypot(b.x - fire.x, b.z - fire.z) < 1.6)) return { valid: false, y: h, reason: 'This fire already has a cover.' };
      return { valid: true, y: h, reason: 'Over the fire — Left-Click to build.' };
    }
    const minFootprint = (spec.footprint || 2.0) * 0.65;
    for (const b of s.built) {
      if (spec.type === 'campfire' && b.type === 'fire_cover') continue;   // a fire place may be laid under an existing cover
      if (Math.hypot(b.x - x, b.z - z) < minFootprint + 0.85) return { valid: false, y: Math.max(0.25, h), reason: 'Too close to another homestead structure.' };
    }
    for (const c of staticColliders) {
      if (Math.hypot(c.x - x, c.z - z) < c.r + 0.9) return { valid: false, y: Math.max(0.25, h), reason: 'Blocked by rock or tree trunk.' };
    }
    if (spec.placementRule === 'water') {
      if (!inWater || h < -1.1) return { valid: false, y: 0.25, reason: 'Fish Trap MUST be placed in shallow reef or Freshwater Stream.' };
      return { valid: true, y: Math.max(0.18, h), reason: 'Valid shallow water spot for Fish Trap.' };
    }
    if (h < 0.38) return { valid: false, y: 0.35, reason: 'Cannot build land structure in water.' };
    if (spec.type === 'well') {
      if (h > 6) return { valid: false, y: h, reason: 'Too high above the groundwater: dig lower down.' };
      if (slope > 0.4) return { valid: false, y: h, reason: 'Too steep for a well.' };
      return isNearSea(x, z, 25) ? { valid: true, y: h, reason: '⚠️ Under 25 m from the sea: the water will be brackish (salty). Better further inland.' } : { valid: true, y: h, reason: 'Good: far enough from the sea for fresh groundwater. Left-Click to mark out.' };
    }
    if (spec.placementRule === 'shore') {   // boats are built on the beach, close to the sea
      const near = [0, 1, 2, 3, 4, 5, 6, 7].some(k => { const a = k * Math.PI / 4; return [6, 12, 18].some(d => getTerrainHeight(x + Math.cos(a) * d, z + Math.sin(a) * d) < HIGH_WATER); });
      if (!near || h > 2.4) return { valid: false, y: h, reason: 'Build boats on the beach, close to the sea.' };
      if (slope > 0.3) return { valid: false, y: h, reason: 'The beach is too steep here.' };
      return { valid: true, y: h, reason: 'Good spot on the beach — Left-Click to build.' };
    }
    if (spec.placementRule === 'flat' && slope > 0.38) return { valid: false, y: h, reason: 'Slope too steep for Shelter — move to flatter ground.' };
    if (slope > 0.55) return { valid: false, y: h, reason: 'Terrain too steep.' };
    return { valid: true, y: h, reason: 'Clear ground — Left-Click to build.' };
  }

  /** Can a planting pit be dug at (x, z)? Land only, not too steep, clear of rocks, trunks and structures. */
  function checkPitSite(x, z) {
    const h = getTerrainHeight(x, z), s = PS.state.get();
    if (h < 0.4 || isInStreamChannel(x, z)) return { valid: false, y: h, reason: 'Too wet here: dig on dry land.' };
    if (getTerrainSlope(x, z) > 0.5) return { valid: false, y: h, reason: 'Too steep to dig a pit here.' };
    if (isLavaField(x, z)) return { valid: false, y: h, reason: 'Solid lava rock: nothing to dig.' };
    for (const b of s.built) if (Math.hypot(b.x - x, b.z - z) < (b.pit ? 1.6 : 2.4)) return { valid: false, y: h, reason: 'Too close to another pit or structure.' };
    for (const c of staticColliders) if (Math.hypot(c.x - x, c.z - z) < c.r + 0.7) return { valid: false, y: h, reason: 'Roots or rock in the way.' };
    return { valid: true, y: h };
  }

  function updateGhostPreview() {
    if (!ghostType || !ghostGroup) return;
    const s = PS.state.get(), dist = 4.6;
    const gx = s.player.x - Math.sin(s.player.yaw) * dist, gz = s.player.z - Math.cos(s.player.yaw) * dist;
    const check = evaluateGhostPlacement(gx, gz);
    ghostValid = check.valid; ghostReason = check.reason; ghostPos = { x: gx, y: check.y, z: gz };
    ghostGroup.position.set(gx, check.y, gz); ghostGroup.rotation.y = ghostRotY;
    const tint = ghostValid ? 0x55e67f : 0xf05d4d;
    ghostGroup.traverse(obj => { if (obj.isMesh && obj.material) obj.material.color.setHex(tint); });
    const banner = document.getElementById('buildBanner');
    banner.classList.toggle('invalid', !ghostValid);
    document.getElementById('bbStatus').textContent = ghostReason;
  }

  function confirmGhostBuild() {
    if (!ghostType) return false;
    const spec = PS.DATA.STRUCTURES.find(st => st.type === ghostType), phys = PS.sim.getPhysiologyMods();
    if (!phys.canDoHeavyWork) { PS.ui.showToast(`⚠️ ${phys.heavyWorkReason}`); if (PS.audio) PS.audio.play('warn'); return false; }
    if (!ghostValid) { PS.ui.showToast(`⚠️ ${ghostReason}`); if (PS.audio) PS.audio.play('warn'); return false; }
    // Mark out a construction site: materials can be brought later, a little at a time
    const st = PS.state.get();
    st.built.push(Object.assign({ id: Date.now(), type: 'site', siteType: spec.type, delivered: {}, tier: 1, x: ghostPos.x, y: ghostPos.y, z: ghostPos.z, rotY: ghostRotY }, spec.stages ? { hutStage: 0 } : {}));
    PS.sim.advanceMinutes(5, { exertion: 0.1 });
    cancelGhostBuild(); rebuildBuiltStructures(); PS.state.saveGame();
    if (PS.audio) PS.audio.play('build');
    PS.ui.updateHUD(); PS.ui.openStructurePanel(st.built.length - 1);
    return true;
  }

  // Walking pace on the screen, m/s on level ground, unloaded: a real 1.4 m/s, sped up like the clock while you walk (WALK_CLOCK)
  const WALK_CLOCK = 2.5, WALK_PACE = 1.4 * WALK_CLOCK;
  function movePlayer(dt, keys, physMods) {
    const s = PS.state.get();
    let fwd = (keys['w'] || keys['ArrowUp'] ? 1 : 0) - (keys['s'] || keys['z'] || keys['ArrowDown'] ? 1 : 0);
    let strafe = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0);
    const tm = PS.input && PS.input.getTouchMove ? PS.input.getTouchMove() : null;   // virtual joystick (analog)
    if (tm && (tm.x || tm.y)) { fwd = Math.max(-1, Math.min(1, fwd - tm.y)); strafe = Math.max(-1, Math.min(1, strafe + tm.x)); }
    let moved = false;
    if ((fwd !== 0 || strafe !== 0) && lyingAt != null) { setLying(null); return false; }   // a step gets you up
    if (fwd !== 0 || strafe !== 0) {
      const len = Math.hypot(fwd, strafe) || 1, mag = Math.min(1, len);
      // Load and condition come in via walkSpeedMult, the slope via Tobler's hiking rule.
      const sy = Math.sin(s.player.yaw), cy = Math.cos(s.player.yaw);
      const dirX = -sy * (fwd / len) + cy * (strafe / len), dirZ = -cy * (fwd / len) - sy * (strafe / len);
      const h0 = getTerrainHeight(s.player.x, s.player.z), grade = (getTerrainHeight(s.player.x + dirX * 0.8, s.player.z + dirZ * 0.8) - h0) / 0.8;
      const tobler = g => Math.exp(-3.5 * Math.abs(g + 0.05));
      const swim = getSeaLevel() - h0 > 1.45;   // out of your depth (only possible when swimming out to the ship): the sea floor no longer matters, a steady crawl of about 0.8 m/s
      slopeFactor = swim ? 0.45 : Math.max(0.22, Math.min(1.12, tobler(grade) / tobler(0))) * wadeFactor(waterDepthAt(s.player.x, s.player.z));
      lastGrade = swim ? 0 : grade;
      if (!swim && (grade > 1.35 || grade < -1.7)) {   // too steep to climb straight up, or a drop too steep to climb down
        if (performance.now() - steepWarnAt > 4000) { steepWarnAt = performance.now(); if (PS.ui) PS.ui.setMiniLog(grade > 0 ? '⛰️ Too steep to climb here. Go round and climb at an angle.' : '⛰️ A steep drop: you cannot climb down here. Look for a gentler slope.'); }
        return false;
      }
      const sandals = s.gear && s.gear.sandals ? (waterDepthAt(s.player.x, s.player.z) > 0.05 ? 1.1 : isOnVolcano(s.player.x, s.player.z) || isLavaField(s.player.x, s.player.z) ? 1.2 : 1.3) : 1;   // coir sandals: +30% on the ground, +20% on the volcano, +10% in water
      const speed = (swim ? 1.82 : WALK_PACE) * (physMods ? (swim ? Math.min(1.3, physMods.walkSpeedMult) : physMods.walkSpeedMult) : 1.0) * (swim ? 1 : sandals) * slopeFactor * dt * mag;   // a sprint in the water is only a little faster
      let nx = s.player.x + dirX * speed;
      let nz = s.player.z + dirZ * speed;
      const allCol = staticColliders.concat(structColliders);
      for (const c of allCol) {
        const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), minR = c.r + 0.55;
        if (d < minR && d > 0.001) { nx = c.x + (dx / d) * minR; nz = c.z + (dz / d) * minR; }
      }
      const dNew = streamDepthAt(nx, nz) + Math.max(0, s.streamLevel || 0) * 0.5;
      if (dNew > 1.05 && dNew > streamDepthAt(s.player.x, s.player.z) + Math.max(0, s.streamLevel || 0) * 0.5 + 0.01) {   // deep, fast water: no wading on
        if (performance.now() - steepWarnAt > 4000) { steepWarnAt = performance.now(); if (PS.ui) PS.ui.setMiniLog(`🌊 The stream is ${dNew.toFixed(1)} m deep and fast here: you cannot cross. Find a ford (shallow riffle with stepping stones) or go downstream, where it spreads wide and sandy.`); }
        return false;
      }
      // deep water only to swim out to the waiting ship
      if (getTerrainHeight(nx, nz) > -0.55 || (PS.ship && PS.ship.swimAllowed())) { const d = Math.hypot(nx - s.player.x, nz - s.player.z); s.player.x = nx; s.player.z = nz; moved = true; reefStep(nx, nz, d); }
    }
    return moved;
  }

  /* ---------- Rock overhangs at the foot of the volcano: a fire laid under one stays dry ---------- */
  const overhangs = [];
  function buildOverhangs(basaltMat) {
    let seed = 7717; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let t = 0; t < 4000 && overhangs.length < 3; t++) {
      const a = rand() * 6.28, r = VOLC.R * (0.55 + rand() * 0.35), x = VOLC.x + Math.cos(a) * r, z = VOLC.z + Math.sin(a) * r, y = getTerrainHeight(x, z);
      if (y < 3 || y > 22 || getTerrainSlope(x, z) > 0.35 || isLavaField(x, z) || isJungle(x, z) || overhangs.some(o => Math.hypot(o.x - x, o.z - z) < 40)) continue;
      const g = new THREE.Group(), face = Math.atan2(VOLC.z - z, VOLC.x - x);   // the slab leans out from the slope, open away from the volcano
      [-1, 1].forEach(sd => { const rk = rockMesh(basaltMat, 1.1, overhangs.length * 3 + sd + 2, 1, 1.5, 1); rk.position.set(sd * 2.1, 1.1, 0.8); rk.castShadow = true; g.add(rk); });
      const back = rockMesh(basaltMat, 1.6, overhangs.length + 30, 1.8, 1.6, 0.8); back.position.set(0, 1.4, 2.5); back.castShadow = true; g.add(back);
      const slab = rockMesh(basaltMat, 1.0, overhangs.length + 50, 3.0, 0.6, 3.2); slab.position.set(0, 2.45, 0.9); slab.rotation.x = -0.1; slab.castShadow = true; g.add(slab);
      g.position.set(x, y, z); g.rotation.y = Math.PI / 2 - face; scene.add(g); g.updateMatrixWorld();
      [[-2.1, 0.8, 0.8], [2.1, 0.8, 0.8], [0, 2.6, 0.7]].forEach(([lx, lz, r]) => { const w = g.localToWorld(new THREE.Vector3(lx, 0, lz)); staticColliders.push({ x: w.x, z: w.z, r }); });
      const c = g.localToWorld(new THREE.Vector3(0, 0, 0.8));
      overhangs.push({ x: c.x, z: c.z, r: 1.8 });
    }
  }

  /* ---------- Fringing coral reef: corals in the shallows, cone snails on the reef flat, hidden stonefish ---------- */
  const reefCells = new Set(), reefSpots = [];
  const reefKey = (x, z) => `${Math.floor(x / 4)}_${Math.floor(z / 4)}`;
  function isOnReef(x, z) { return reefCells.has(reefKey(x, z)); }
  function buildReef() {
    let seed = 9133; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const mouth = streamMouth(), pts = [];
    for (let t = 0; t < 60000 && pts.length < 900; t++) {
      const a = rand() * 6.28, R = coastRadiusAt(a) * (0.95 + rand() * 0.5), x = Math.cos(a) * R, z = Math.sin(a) * R, y = getSmoothHeight(x, z);
      if (y > -0.25 || y < -1.7) continue;
      if (fbm(x * 0.02 + 3.1, z * 0.02 - 7.3) < 0.47) continue;   // the reef grows in patches, with sandy gaps and channels
      if (Math.hypot(x - mouth.x, z - mouth.z) < 50) continue;   // no coral where fresh water and mud flow out (mangroves grow there)
      pts.push([x, y, z]);
    }
    // coral shapes come from their own generator, so the reef layout above stays the same
    let gs = 4711; const gr = () => { gs = (gs * 16807) % 2147483647; return (gs - 1) / 2147483646; };
    const tint = (g, f) => { const n = g.attributes.position.count, c = []; for (let i = 0; i < n; i++) { const t = f(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); c.push(t, t, t); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
    // brain coral: a lumpy dome with winding ridges and grooves
    const brain = new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2);
    { const P = brain.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), th = Math.atan2(z, x), ph = Math.acos(Math.min(1, y));
        const lump = 1 + 0.07 * Math.sin(th * 3 + 1.3) * Math.sin(ph * 4) + 0.05 * Math.sin(th * 5 - ph * 3);
        const groove = 1 - 0.035 * Math.pow(Math.abs(Math.sin(th * 9 + Math.sin(ph * 7) * 2.2 + ph * 5)), 0.5);
        const k = lump * groove; P.setXYZ(i, x * k, y * k * 0.85, z * k);
      }
      brain.computeVertexNormals();
      tint(brain, (x, y, z) => { const th = Math.atan2(z, x), ph = Math.acos(Math.min(1, Math.max(-1, y / 0.85))); return 0.72 + 0.28 * Math.abs(Math.sin(th * 9 + Math.sin(ph * 7) * 2.2 + ph * 5)); }); }
    // staghorn coral: a thicket of forking branches with pale growing tips
    const branchParts = [];
    const limb = (x0, y0, z0, dx, dy, dz, len, r0, depth) => {
      const dir = new THREE.Vector3(dx, dy, dz).normalize(), r1 = r0 * 0.62;
      const g = new THREE.CylinderGeometry(r1, r0, len, 6); g.translate(0, len / 2, 0);
      tint(g, (x, y) => depth === 2 ? 0.75 + 0.5 * (y / len) : 0.75);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x0, y0, z0), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), new THREE.Vector3(1, 1, 1));
      branchParts.push([g, m]);
      if (depth < 2) {
        const ex = x0 + dir.x * len, ey = y0 + dir.y * len, ez = z0 + dir.z * len;
        const n = depth === 0 ? 2 : 2 + (gr() < 0.5 ? 1 : 0);
        for (let k = 0; k < n; k++) {
          const a = gr() * 6.28, sp = 0.45 + gr() * 0.35;
          limb(ex, ey, ez, dir.x + Math.cos(a) * sp, dir.y + 0.15, dir.z + Math.sin(a) * sp, len * (0.62 + gr() * 0.2), r1, depth + 1);
        }
      }
    };
    for (let k = 0; k < 7; k++) { const a = k * 0.9 + gr() * 0.5, out = 0.35 + gr() * 0.4; limb(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08, Math.cos(a) * out, 1, Math.sin(a) * out, 0.38 + gr() * 0.12, 0.075, 0); }
    const branch = mergeGeos(branchParts);
    // table coral: two or three flat, ragged plates stepped on a short stalk, with a fine radial pattern
    const plate = (R, y, seg) => {
      const g = new THREE.CircleGeometry(R, seg, 0, Math.PI * 2); g.rotateX(-Math.PI / 2);
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), th = Math.atan2(z, x);
        const rag = r > R * 0.95 ? 1 + 0.08 * Math.sin(th * 11) + 0.05 * Math.sin(th * 23 + 1) : 1;
        P.setXYZ(i, x * rag, y + 0.06 * (r / R) * (r / R) - 0.03 * Math.sin(th * 5) * (r / R), z * rag);
      }
      g.computeVertexNormals();
      const under = g.clone(); under.scale(1, -1, 1); under.translate(0, 2 * y - 0.09, 0);
      const rim = new THREE.CylinderGeometry(R * 1.02, R * 0.98, 0.09, seg, 1, true); rim.translate(0, y - 0.04 + 0.03, 0);
      [g, under, rim].forEach(q => tint(q, (x, yy, z) => { const r = Math.hypot(x, z), th = Math.atan2(z, x); return q === under ? 0.55 : q === rim ? 0.95 : 0.7 + 0.3 * Math.abs(Math.sin(th * 30)) * (r / R); }));
      return [[g, new THREE.Matrix4()], [under, new THREE.Matrix4()], [rim, new THREE.Matrix4()]];
    };
    const stalk = new THREE.CylinderGeometry(0.1, 0.2, 0.5, 7); stalk.translate(0, 0.25, 0); tint(stalk, () => 0.7);
    const table = mergeGeos([[stalk, new THREE.Matrix4()], ...plate(0.62, 0.52, 28), ...plate(0.42, 0.36, 22).map(([g]) => [g, new THREE.Matrix4().makeTranslation(0.42, 0, -0.3)]), ...plate(0.36, 0.26, 20).map(([g]) => [g, new THREE.Matrix4().makeTranslation(-0.38, 0, 0.34)])]);
    // natural reef colours: mostly browns, olives and tans, now and then purple, blue or pink
    const cols = ['#9a5a2a', '#7a4f26', '#6f7228', '#b07a2a', '#8a4a3a', '#5f6a34', '#8a3a62', '#5a4a92', '#2f6a8a', '#c0602e'].map(h => new THREE.Color(h));   // strong, darker tones: the water above pales them
    const kinds = [brain, branch, table].map(g => new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), pts.length)), cnt = [0, 0, 0], dummy = new THREE.Object3D();
    pts.forEach(([x, y, z], i) => {
      const k = i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2, top = [0.75, 0.95, 0.56][k];   // keep every coral under the low-tide surface
      const sc = Math.min(k === 0 ? 0.35 + rand() * 0.5 : k === 1 ? 0.5 + rand() * 0.6 : 0.4 + rand() * 0.5, Math.max(0.12, (-y - 0.35) / top));
      dummy.position.set(x, y - 0.05, z); dummy.rotation.set(0, rand() * 6.28, 0); dummy.scale.set(sc, k === 0 ? sc * 0.75 : sc, sc); dummy.updateMatrix();
      kinds[k].setMatrixAt(cnt[k], dummy.matrix); kinds[k].setColorAt(cnt[k], cols[Math.floor(rand() * cols.length)]); cnt[k]++;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) reefCells.add(reefKey(x + dx * 3, z + dz * 3));
      if (y > -0.7 && i % 6 === 0) reefSpots.push([x, z]);
    });
    kinds.forEach((m, k) => { m.count = cnt[k]; m.receiveShadow = true; scatter(m, 60, { far: 200 }); });
  }
  let reefWalk = 0, reefWarned = false;
  /** Wading over the reef flat: now and then a foot comes down on a stonefish hidden among the coral rubble. */
  function reefStep(x, z, dist) {
    const s = PS.state.get(), sea = getSeaLevel(), h = getTerrainHeight(x, z);
    if (!isOnReef(x, z) || h > sea - 0.05) return;
    if (!reefWarned && PS.ui) { reefWarned = true; PS.ui.setMiniLog('🪸 You are wading over the coral reef flat. Corals are living animals: try not to step on them. Stonefish lie hidden here, perfectly camouflaged: shuffle slowly and watch where you put your feet' + (s.gear.sandals ? ' (your coir sandals help).' : '; coir sandals (Craft) protect your feet.') + ' Never pick up cone shells.', 'fauna_stonefish'); }
    reefWalk += dist;
    if (reefWalk < 1) return;
    reefWalk = 0;
    const diff = PS.state.getDiffConfig(), risk = (diff.id === 'easy' ? 0.0015 : diff.id === 'hard' ? 0.003 : 0.005) * (s.gear.sandals ? 0.2 : 1);   // coir soles stop most spines
    if (Math.random() < risk) {
      s.ailments.sting = 100; s.vitals.stamina = Math.max(0, s.vitals.stamina - 30); s.vitals.morale = Math.max(0, s.vitals.morale - 25);
      PS.state.journalSee('fauna', 'stonefish');
      if (PS.audio) PS.audio.play('warn');
      if (PS.ui) PS.ui.showToast('🩸 A stonefish! Its spines went into your foot: burning pain, the foot swells. First aid: soak the foot in water as hot as you can bear (heat water at the fire, then right-click → Soak the foot). The heat breaks down the venom.');
    }
  }

  /* ---------- Amethyst spider: lives in a web under a shelter roof; shows the way to useful things ---------- */
  let webTex = null;
  function getWebTexture() {
    if (webTex) return webTex;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,236,170,0.75)'; g.lineWidth = 1.2;
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124); g.stroke(); }
    g.lineWidth = 0.9; g.beginPath();
    for (let t = 0; t < 16 * 14; t++) { const a = t / 16 * Math.PI * 2, r = 10 + t * 0.5; const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r; t ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); webTex = new THREE.CanvasTexture(c); return webTex;
  }
  function updateSpider(e, s, t, night) {
    const shelters = s.built.map((b, i) => b.type === 'shelter' ? i : -1).filter(i => i >= 0), bi = shelters[e.slot], b = bi != null ? s.built[bi] : null;
    const now = PS.state.getCurrentTotalDays(), here = !!b && (b.spider || lyingAt === bi) && !(b.spiderGone > now);
    e.homeIdx = bi; e.hit.userData.homeIdx = bi; e.visual.visible = here; e.hit.userData.inactive = !here; if (!here) return;
    if (lyingAt === bi && !b.spider) { b.spider = true; b.spiderAt = now; if (PS.ui) PS.ui.setMiniLog(night ? '🕷️ In the corner under the roof a big spider sits in a golden web. Eight tiny eyes glow violet, like amethysts. It is harmless: do not swat it. Moths caught at the firelight might win its trust.' : '🕷️ A big long-legged spider has spun a golden web in the corner under the roof. Harmless to you, deadly to mosquitoes: do not swat it.', 'fauna_amethyst_spider'); }
    // The web lies flat just under the roof, along its slope, in the left-hand corner (not over your face); the spider hangs beneath it.
    const r = (b.tier || 1) >= 2
      ? { x: -0.95, z: -1.45, y: 2.35 + 1.7 * (1 - 1.45 / 2.3) - 0.1, slope: Math.atan2(1.7, 2.3) }
      : { x: -0.95, z: 0.55, y: 1.9 * (1 - 0.45 / 2.4) - 0.1, slope: Math.atan2(1.9, 2.4) };
    const ry = b.rotY || 0, c = Math.cos(ry), sn = Math.sin(ry);
    const wx = b.x + r.x * c + r.z * sn, wz = b.z - r.x * sn + r.z * c, wy = (b.y || 0) + r.y + Math.sin(t * 0.6 + e.phase) * 0.008;
    e.curX = wx; e.curZ = wz; e.visual.position.set(wx, wy, wz); e.hit.position.set(wx, wy - 0.2, wz);
    e.visual.rotation.set(-r.slope, ry + 0.4, Math.PI);   // turned over: the web above it against the roof, the spider underneath
    if (e.glow) { e.glow.material.opacity = night ? 0.75 + Math.sin(t * 2 + e.phase) * 0.2 : 0.25; }
  }
  /** Things worth finding: the crate, rock overhangs, obsidian and chalcedony, an unknown plant, the resin tree, driftwood logs. */
  function spiderTargets() {
    const s = PS.state.get(), out = [], seen = s.spiderShown || [];
    const cp = PS.story && PS.story.cratePos && PS.story.cratePos(); if (cp) out.push({ key: 'crate', x: cp.x, z: cp.z, label: 'the settlers\' crate', pri: 0 });
    overhangs.forEach((o, i) => out.push({ key: 'ov' + i, x: o.x, z: o.z, label: 'a rock overhang that keeps a fire dry', pri: 2 }));
    worldEntries.forEach(w => {
      if (w.kind === 'resource' && !PS.state.isNodeDepleted(w.nodeId) && ['obsidian', 'flint', 'resin', 'log', 'clay'].includes(w.id)) out.push({ key: w.nodeId, x: w.basePos.x, z: w.basePos.z, label: { obsidian: 'volcanic glass (obsidian)', flint: 'chalcedony for striking sparks', resin: 'an Elemi resin tree', log: 'a driftwood log', clay: 'stream clay' }[w.id], pri: 1 });
      if (w.kind === 'plant' && !w.isHerb3D && PS.state.getBotanyStage(w.id) === 0 && !getFelledState(w.nodeId)) out.push({ key: 'sp_' + w.id, x: w.basePos.x, z: w.basePos.z, label: 'a plant you have not studied yet', pri: 1 });
    });
    return out.filter(o => !seen.includes(o.key) && !isOnIsland2(o.x, o.z) === !isOnIsland2(s.player.x, s.player.z));
  }
  let guideBeam = null;
  function spiderGuide() {
    const s = PS.state.get(), list = spiderTargets(); if (!list.length) return null;
    list.forEach(o => { o.d = Math.hypot(o.x - s.player.x, o.z - s.player.z) + o.pri * 60; });
    const o = list.sort((a, c) => a.d - c.d)[0];
    s.spiderGuide = { key: o.key, x: o.x, z: o.z, label: o.label, until: PS.state.getCurrentTotalDays() + 1 };
    (s.spiderShown = s.spiderShown || []).push(o.key);
    return { label: o.label, dist: Math.round(Math.hypot(o.x - s.player.x, o.z - s.player.z)) };
  }
  function updateGuideBeam(s, t) {
    const g = s.spiderGuide, now = PS.state.getCurrentTotalDays();
    if (g && (now > g.until || Math.hypot(g.x - s.player.x, g.z - s.player.z) < 4)) {
      if (now <= g.until && PS.ui) PS.ui.showToast(`🕷️ The violet thread ends here: ${g.label}.`, 'fauna_amethyst_spider');
      s.spiderGuide = null;
    }
    if (!s.spiderGuide) { if (guideBeam) guideBeam.visible = false; return; }
    if (!guideBeam) {   // a thin glowing violet thread rising from the place, seen from afar
      guideBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 30, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xb070ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(guideBeam);
    }
    guideBeam.visible = true; guideBeam.position.set(s.spiderGuide.x, getTerrainHeight(s.spiderGuide.x, s.spiderGuide.z) + 15, s.spiderGuide.z);
    guideBeam.material.opacity = 0.4 + Math.sin(t * 2) * 0.15;
  }

  /* ---------- Flying foxes: the roost tree and the colony ---------- */
  let roostTree = null;
  const ROOST_IDS = ['takamaka', 'tropical_almond', 'breadfruit', 'mango'];
  function getRoost() {
    if (roostTree && !getFelledState(roostTree.nodeId)) return roostTree;
    roostTree = null;
    for (const id of ROOST_IDS) {   // the tallest kind first; it must still stand
      const e = worldEntries.find(w => w.kind === 'plant' && w.id === id && w.isTree3D && !getFelledState(w.nodeId) && !isOnIsland2(w.basePos.x, w.basePos.z));
      if (e) { roostTree = e; break; }
    }
    return roostTree;
  }
  function updateBat(e, t, night) {
    const R = getRoost(); if (!R) { e.visual.visible = false; e.hit.userData.inactive = true; return; }
    const g = R.visual, cl = (g.userData.clusters || [{ c: new THREE.Vector3(0, 5, 0), r: 1.2, fy: 0.7 }]), k = e.slot;
    e.visual.visible = true; e.hit.userData.inactive = false;
    let x, y, z;
    if (!night) {   // hanging head-down under the crown, wings wrapped round, a slow sway and now and then a wing fanned
      const c = cl[k % cl.length], a = k * 2.4 + e.phase, r = c.r * 0.75;
      // under a limb, between the trunk and a leafy cluster, where the crown is open from below
      const lim = c.c.clone().multiplyScalar(0.55 + (k % 3) * 0.08); lim.y = c.c.y * 0.62;
      const cw = g.localToWorld(lim);
      x = cw.x; z = cw.z; y = cw.y - 0.42;
      e.visual.rotation.set(Math.PI / 2 + Math.sin(t * 0.8 + e.phase) * 0.08, e.phase, 0);
      const fan = Math.max(0, Math.sin(t * 0.35 + e.phase * 3)) > 0.93;
      e.wings.forEach(w => { w.hinge.scale.set(fan ? 0.8 : 0.5, 1, 1); w.hinge.rotation.z = -w.sd * (fan ? 0.9 + Math.sin(t * 6) * 0.4 : 2.3); });   // wrapped like a cloak
    } else {   // circling out over the fruit trees, wings beating
      const rr = 9 + (k % 4) * 5, sp = 0.22 + (k % 3) * 0.05, a = t * sp + e.phase, ox = Math.cos(k * 1.7) * 6, oz = Math.sin(k * 1.7) * 6;
      x = R.basePos.x + ox + Math.cos(a) * rr; z = R.basePos.z + oz + Math.sin(a) * rr; y = R.basePos.y + 8 + (k % 3) * 2 + Math.sin(t * 0.7 + k) * 1.2;
      e.visual.rotation.set(0.05, Math.atan2(-Math.sin(a), Math.cos(a)) , Math.sin(t * 0.5 + k) * 0.2);
      e.wings.forEach(w => { w.hinge.scale.set(1, 1, 1); w.hinge.rotation.z = w.sd * Math.sin(t * 8 + e.phase) * 0.7; });
    }
    e.curX = x; e.curZ = z; e.visual.position.set(x, y, z); e.hit.position.set(x, y, z);
  }
  /** Morning after a night: the bats have dropped bitten fruit (with its seeds) under a fruit tree near their roost. */
  function batMorningDrop() {
    const R = getRoost(); if (!R || Math.random() < 0.4) return null;
    const trees = worldEntries.filter(w => w.kind === 'plant' && w.isTree3D && ['mango', 'guava', 'breadfruit', 'papaya', 'tropical_almond', 'banana'].includes(w.id) && !getFelledState(w.nodeId) && Math.hypot(w.basePos.x - R.basePos.x, w.basePos.z - R.basePos.z) < 90);
    if (!trees.length) return null;
    const T = trees[Math.floor(Math.random() * trees.length)], p = PS.DATA.PLANTS[T.id];
    if (p.fruitSeason && (p.fruitSeason === 'wet') !== PS.sim.getSeason().wet) return null;
    PS.state.addToPileAt(T.basePos.x + 1.6, T.basePos.z - 1.2, T.id, 1 + Math.floor(Math.random() * 2));
    if (PS.world.rebuildPiles) rebuildPiles();
    return { id: T.id, x: T.basePos.x, z: T.basePos.z };
  }

  function update(dt, animTime, walkBob) {
    const s = PS.state.get(); if (!s || !scene) return;
    trackFps();
    brookFx.falls.forEach(t => { t.offset.y += dt * (1.6 + Math.max(0, s.streamLevel || 0)); });
    if ((s.streamLevel || 0) !== applyStreamLevel.last) { applyStreamLevel(s.streamLevel || 0); applyStreamLevel.last = s.streamLevel || 0; }
    brookFx.foam.forEach(m => { const k = 1 + Math.sin(animTime * 3 + m.userData.phase) * 0.15; m.scale.set(k, 0.4 * k, k); });
    updateExplored();
    const sea = getSeaLevel(), groundY = Math.max(sea - 0.9, getTerrainHeight(s.player.x, s.player.z));
    const swimming = sea - getTerrainHeight(s.player.x, s.player.z) > 1.45;   // out of your depth: the eyes just above the water
    camera.position.set(s.player.x, swimming ? sea + 0.32 + Math.sin(walkBob) * 0.06 : groundY + (lyingAt != null ? 0.45 : 1.75 + Math.sin(walkBob) * 0.045), s.player.z);
    camera.rotation.order = 'YXZ'; camera.rotation.y = s.player.yaw; camera.rotation.x = s.player.pitch;

    const hr = s.minuteOfDay / 60, sunAngle = ((hr - 6) / 12) * Math.PI, sunElev = Math.sin(sunAngle);
    const sx = Math.cos(sunAngle) * 85, sy = Math.max(-18, sunElev * 92), sz = 42;
    sunLight.position.set(s.player.x + sx * 0.6, Math.max(12, sy * 0.7), s.player.z + sz * 0.6);
    sunLight.target.position.set(s.player.x, groundY, s.player.z); sunLight.target.updateMatrixWorld();
    PS.sky.update(s, dt, sunAngle, sunElev, sx, sy, sz);
    PS.sky.follow();

    ventFx.forEach((v, vi) => {
      v.puffs.forEach(p => {
        p.userData.t = (p.userData.t + dt * 0.16) % 1; const t = p.userData.t;
        p.position.set(Math.sin(t * 5 + vi) * 0.5 * t, 0.4 + t * 5.5, Math.cos(t * 4 + vi) * 0.4 * t);
        const sc = 0.5 + t * 2.2; p.scale.set(sc, sc, sc); p.material.opacity = 0.42 * (1 - t);
      });
      v.light.intensity = 0.9 + Math.sin(animTime * 3 + vi) * 0.25;
    });
    const torchOn = PS.state.getTorchMinutes && PS.state.getTorchMinutes() > 0;
    if (!torchLight) { torchLight = new THREE.PointLight(0xffa04a, 0, 22, 1.6); scene.add(torchLight); }
    if (torchOn) {
      const fx = Math.sin(s.player.yaw), fz = Math.cos(s.player.yaw);
      torchLight.position.set(s.player.x - fx * 0.5 + fz * 0.35, groundY + 1.65, s.player.z - fz * 0.5 - fx * 0.35);
      torchLight.intensity = 1.9 + Math.sin(animTime * 13) * 0.25 + Math.cos(animTime * 7.3) * 0.18;
    } else torchLight.intensity = 0;

    windUniform.value = animTime; updateDetail(s.player.x, s.player.z);
    if (!nearGrassAt || Math.hypot(s.player.x - nearGrassAt.x, s.player.z - nearGrassAt.z) > 8) refreshNearGrass(s.player.x, s.player.z);
    fireFlames.forEach((f, k) => { const fl = 1 + Math.sin(animTime * 11 + k) * 0.12 + Math.sin(animTime * 17.3) * 0.08; f.scale.set(1 + Math.sin(animTime * 7) * 0.06, fl, 1); f.rotation.y = animTime * 0.6; });
    const campFire = s.built.find(b => b.type === 'campfire');
    if (campFire && s.fire.lit) {
      fireLight.position.set(campFire.x, campFire.y + 1.2, campFire.z);
      fireLight.intensity = 2.2 + Math.sin(animTime * 15) * 0.35 + Math.cos(animTime * 9) * 0.2;
    } else fireLight.intensity = 0;

    { const wt = s.weather === 'Tropical Rainstorm' ? [1, 1] : s.weather === 'Breezy' ? [0, 0.5] : [0, 0.18], k = Math.min(1, dt * 0.25);   // eased: the sea builds up and calms down slowly
      waterWx.rain += (wt[0] - waterWx.rain) * Math.min(1, dt * 0.8); waterWx.wind += (wt[1] - waterWx.wind) * k; }
    PS.water.update(animTime, sea, waterWx.rain, waterWx.wind);
    updateGuideBeam(s, animTime);   // waves, surf, ripples and rain rings run in the shaders
    brookFx.spray.forEach(p => PS.water.updateSpray(p, dt, p.userData.off ? 0 : (brookFx.sprayK == null ? 1 : brookFx.sprayK)));
    waterMesh.position.y = sea;
    if (Math.abs(surfRing.userData.level - sea) > 0.025) {
      surfRing.geometry.dispose(); surfRing.geometry = new THREE.BufferGeometry().setFromPoints(shorelinePoints(sea)); surfRing.userData.level = sea;
      if (surfRing2) { surfRing2.geometry.dispose(); surfRing2.geometry = new THREE.BufferGeometry().setFromPoints(shorelinePoints(sea, 2)); }
    }
    surfRing.position.y = Math.sin(animTime * 1.8) * 0.04;

    const isRain = s.weather === 'Tropical Rainstorm'; rainSystem.visible = isRain;
    if (isRain) {
      rainSystem.position.set(camera.position.x, camera.position.y - 9, camera.position.z);   // the rain column moves with the eye, so it falls all round you at any height on the island
      const rp = rainSystem.geometry.attributes.position;
      for (let i = 0; i < rp.count; i += 2) { let ry = rp.getY(i) - dt * 19; if (ry < 0) ry = 23; rp.setY(i, ry); rp.setY(i + 1, ry + 0.55); }
      rp.needsUpdate = true;
    }

    const isDuskOrNight = hr >= 17.5 || hr <= 6.5;
    const campAnchor = s.built.find(b => b.type === 'shelter' || b.type === 'campfire');
    // Each shelter has its gecko (untamed ones, in order); the four piles nearest you each draw a rat.
    const shelters = s.built.map((b, i) => b.type === 'shelter' ? i : -1).filter(i => i >= 0);
    geckoPool.filter(e => !isPet(e)).forEach((e, k) => { e.homeIdx = k < shelters.length ? shelters[k] : -1; });
    if (lyingAt != null && !(s.built[lyingAt] && s.built[lyingAt].type === 'shelter' && Math.hypot(s.built[lyingAt].x - s.player.x, s.built[lyingAt].z - s.player.z) < 2.5)) lyingAt = null;   // a loaded game or a move elsewhere: no longer lying
    // The gecko comes out at dusk and at night, and never together with the spider: you meet it on a later lie-down,
    // at least an hour after the spider was found, so the two never show up (or speak up) at the same moment.
    const nowDays = PS.state.getCurrentTotalDays(), lb = lyingAt != null ? s.built[lyingAt] : null;
    if (lb && !lb.gecko && isDuskOrNight && lb.spider && !(lb.spiderAt > nowDays - 1 / 24)) {
      const g = geckoPool.find(e => !isPet(e) && e.homeIdx === lyingAt);
      if (g) {
        s.built[lyingAt].gecko = true; PS.audio.faunaSound('gecko');
        if (!s.geckoMet) { s.geckoMet = true; if (PS.ui) PS.ui.setMiniLog('🦎 A little gecko has come out on the wall beside you and is chirping. It lives here now: you will find it on this wall every evening and night. Geckos catch the moths and mosquitoes drawn to you. Offer it ripe sweet fruit (right click) and it will trust you.', 'fauna_gecko'); }
        else if (PS.ui) PS.ui.setMiniLog('🦎 A gecko has moved in on this wall too.', 'fauna_gecko');
      }
    }
    const liveRats = ratPool.filter(e => !isPet(e) && !e.hit.userData.depleted);
    const ratPiles = (s.piles || []).filter(p => p.items && p.items.length).map(p => ({ p, d: Math.hypot(p.x - s.player.x, p.z - s.player.z) }))
      .filter(o => o.d < 70).sort((a, c) => a.d - c.d).slice(0, 4).map(o => o.p);
    const ratTaken = new Set();
    liveRats.forEach(e => { if (e.pileId != null && ratPiles.some(p => p.id === e.pileId) && !ratTaken.has(e.pileId)) ratTaken.add(e.pileId); else e.pileId = null; });
    liveRats.forEach(e => {
      if (e.pileId != null) return;
      const p = ratPiles.find(q => !ratTaken.has(q.id)); if (!p) return;
      e.pileId = p.id; ratTaken.add(p.id);
      let bx = p.x, bz = p.z;
      for (let t = 0; t < 12; t++) {   // beside the pile, never inside it or under a building or site
        const a = e.phase + t * 0.52; bx = p.x + Math.cos(a) * 1.25; bz = p.z + Math.sin(a) * 1.25;
        if (!s.built.some(b => Math.hypot(b.x - bx, b.z - bz) < ((PS.DATA.STRUCTURES.find(q => q.type === (b.siteType || b.type)) || {}).footprint || 2) * 0.6 + 0.4)) break;
      }
      e.basePos.set(bx, 0, bz); e.curX = bx; e.curZ = bz; e.visual.position.set(bx, getTerrainHeight(bx, bz), bz);
    });
    ratPool.forEach(e => { if (!liveRats.includes(e)) e.pileId = null; });
    if (isDuskOrNight && !s.ratMet && PS.ui) {
      const r = liveRats.find(e => e.pileId != null && Math.hypot(e.curX - s.player.x, e.curZ - s.player.z) < 12);
      if (r) { s.ratMet = true; PS.audio.faunaSound('rodent'); PS.ui.setMiniLog('🐀 A black-and-white rat is sniffing at your pile. Its kind descends from the laboratory rats of the research station that once stood here. Rats come to loose piles at dusk and at night. Hunt it (left click), or tame it with food (right click).', 'fauna_rodent'); }
    }
    const sp = PS.state.get().player;
    fibreBadges.forEach(b => {
      const e = b.userData.entry, d = Math.hypot(e.basePos.x - sp.x, e.basePos.z - sp.z);
      b.visible = d < 90 && d > 2.5 && !PS.state.isNodeDepleted(e.nodeId) && !getFelledState(e.nodeId);
      if (b.visible) b.position.y = b.userData.y0 + Math.sin(animTime * 1.6 + b.userData.phase) * 0.1;
    });
    siteBadges.forEach(b => {
      b.position.y = b.userData.y0 + Math.sin(animTime * 2 + b.userData.phase) * 0.08;
      b.visible = Math.hypot(b.userData.x - sp.x, b.userData.z - sp.z) > 3;   // hide when standing at the site
    });
    pileBadges.forEach(b => {
      b.position.y = 1.25 + Math.sin(animTime * 2 + b.userData.phase) * 0.08;
      b.visible = Math.hypot(b.userData.pile.x - sp.x, b.userData.pile.z - sp.z) > 3;   // hide when standing at the pile
    });
    worldEntries.forEach(e => {
      if (e.kind === 'plant' && e.isTree3D) {
        e.visual.rotation.z = Math.sin(animTime * 0.9 + e.phase) * 0.025;
      } else if (e.kind === 'fauna' && !e.hit.userData.depleted) {
        const fDef = PS.DATA.FAUNA[e.id];
        const pet = isPet(e) || (e === petTortoiseEntry && s.tortoise.befriended);
        if (e.collar) e.collar.visible = pet;
        if (pet && e.faunaBody) { const br = 1 + Math.sin(animTime * 2.2 + e.phase) * 0.025; e.faunaBody.scale.set(br, 1 / br, br); }
        let active = pet || fDef.diurnal === 'any' || (fDef.diurnal === 'dusk' ? isDuskOrNight : !isDuskOrNight);
        if (!pet && e.homeKind === 'pile') active = active && e.pileId != null;
        if (e.homeKind === 'roost') { updateBat(e, animTime, isDuskOrNight); return; }
        if (e.homeKind === 'web') { updateSpider(e, s, animTime, isDuskOrNight); return; }
        if (!pet && e.homeKind === 'shelter') {   // on a wall of its shelter (the spider has the roof): every evening and night once you have met it
          const b = e.homeIdx >= 0 ? s.built[e.homeIdx] : null;
          active = !!b && !!b.gecko && isDuskOrNight;
          e.visual.visible = active; e.hit.userData.inactive = !active;
          if (!active) return;
          const u = 0.5 + Math.sin(animTime * 0.12 + e.phase) * 0.5, r = wallSpot(b, u), ry = b.rotY || 0, c = Math.cos(ry), sn = Math.sin(ry);
          const wx = b.x + r.x * c + r.z * sn, wz = b.z - r.x * sn + r.z * c, wy = (b.y || 0) + r.y;
          e.curX = wx; e.curZ = wz; e.visual.position.set(wx, wy, wz); e.hit.position.set(wx, wy - 0.25, wz);
          e.visual.rotation.set(-Math.PI / 2, ry + Math.sin(animTime * 0.5 + e.phase) * 0.06, Math.PI / 2 + Math.sin(animTime * 0.4 + e.phase) * 0.3);   // head up, belly to the wall
          return;
        }
        if (fDef.id === 'fish' && active && !isInStreamWater(e.curX, e.curZ) && !isInBrookPool(e.curX, e.curZ, 1) && getTerrainHeight(e.curX, e.curZ) > sea - 0.12) active = false;   // the ebbing tide left this spot dry: the fish swam out
        e.visual.visible = active; e.hit.userData.inactive = !active;
        if (!active) return;

        if (pet && campAnchor) {   // a tame rat or gecko potters about the camp
          const k = e === petTortoiseEntry ? 5 : s.pets.tamed.findIndex(t => t.nodeId === e.nodeId), r = 1.6 + (k % 3) * 0.7, sp = 0.2 + (k % 2) * 0.12;
          const tx = campAnchor.x + Math.cos(animTime * sp + k * 2.1) * r, tz = campAnchor.z + Math.sin(animTime * sp + k * 2.1) * r;
          if (Math.hypot(tx - e.curX, tz - e.curZ) > 25) { e.curX = tx; e.curZ = tz; }   // just tamed far away: it is simply at the camp now
          e.curX += (tx - e.curX) * Math.min(1, dt * 0.8); e.curZ += (tz - e.curZ) * Math.min(1, dt * 0.8);
        } else if (e === petTortoiseEntry && s.tortoise.befriended && campAnchor) {
          const tx = campAnchor.x + Math.cos(animTime * 0.14) * 3.4, tz = campAnchor.z + Math.sin(animTime * 0.14) * 3.4;
          e.curX += (tx - e.curX) * Math.min(1, dt * 0.6); e.curZ += (tz - e.curZ) * Math.min(1, dt * 0.6);
        } else if (fDef.fleeDist > 0) {
          const dx = e.curX - s.player.x, dz = e.curZ - s.player.z, dist = Math.hypot(dx, dz);
          if (dist < (e.pileId != null ? 3 : fDef.fleeDist) && dist > 0.1) {   // a rat busy at a pile lets you come closer
            const nx = e.curX + (dx / dist) * fDef.fleeSpeed * dt, nz = e.curZ + (dz / dist) * fDef.fleeSpeed * dt;
            if (fDef.id === 'fish' ? isFishWater(nx, nz) : isLandForFauna(nx, nz)) { e.curX = nx; e.curZ = nz; }
          } else if (e.pileId != null && Math.sin(animTime * 0.3 + e.phase) > -0.3) {   // sits at the pile, nose to it
            const pl = PS.state.getPileById(e.pileId);
            if (pl) { const want = Math.atan2(pl.x - e.curX, pl.z - e.curZ); let dYaw = want - e.visual.rotation.y; dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw)); e.visual.rotation.y += dYaw * Math.min(1, dt * 4); }
          } else {
            const wr = fDef.id === 'fish' ? 1.6 : e.pileId != null ? 0.45 : 2.4;
            const wx = e.basePos.x + Math.sin(animTime * 0.35 + e.phase) * wr, wz = e.basePos.z + Math.cos(animTime * 0.31 + e.phase) * wr;
            const nx = e.curX + (wx - e.curX) * dt * 0.45, nz = e.curZ + (wz - e.curZ) * dt * 0.45;
            if (fDef.id === 'fish' ? isFishWater(nx, nz) : isLandForFauna(nx, nz)) { e.curX = nx; e.curZ = nz; }
          }
        }
        const fy = fDef.id === 'fish'
          ? getFishSurfaceY(e.curX, e.curZ) - 0.08 + Math.sin(animTime * 1.7 + e.phase) * 0.03
          : Math.max(0.32, getTerrainHeight(e.curX, e.curZ));
        const mdx = e.curX - e.visual.position.x, mdz = e.curZ - e.visual.position.z, moved = Math.hypot(mdx, mdz);
        if (moved > 0.0005) {   // turn smoothly towards the walking direction
          const want = Math.atan2(mdx, mdz); let dYaw = want - e.visual.rotation.y; dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
          e.visual.rotation.y += dYaw * Math.min(1, dt * 6);
        }
        if (e.faunaBody) e.faunaBody.position.y = moved > 0.0005 && fDef.id !== 'fish' ? Math.abs(Math.sin(animTime * 14 + e.phase)) * 0.012 : 0;
        if (e.faunaBody && fDef.id === 'fish') e.faunaBody.rotation.y = Math.sin(animTime * 9 + e.phase) * 0.15;
        if (e.faunaBody && e.pileId != null && moved <= 0.0005) e.faunaBody.rotation.x = Math.max(0, Math.sin(animTime * 7 + e.phase)) * 0.12;   // sniffing at the pile
        else if (e.faunaBody && e.homeKind === 'pile') e.faunaBody.rotation.x = 0;
        e.visual.position.set(e.curX, fy, e.curZ); e.hit.position.set(e.curX, fy + (e.hitLift != null ? e.hitLift : 0.3), e.curZ);
      }
    });

    if (ghostType) { currentTarget = null; updateGhostPreview(); }
    else {
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera); raycaster.far = 11.5;
      const validHit = pickHit(raycaster.intersectObjects(rayTargets, false));
      if (validHit) { currentTarget = validHit.object; currentTargetDist = validHit.distance; }
      else { currentTarget = null; currentTargetDist = 0; }
    }
    if ((shadowTick = !shadowTick)) renderer.shadowMap.needsUpdate = true;   // shadows are redrawn every other frame: leaves sway too slowly for the eye to tell
    renderer.render(scene, camera);
  }

  /** The first usable hit, except that an animal the crosshair is really on (its box is tight) wins over the larger
      volume of a pile, building site or plant it stands in or beside. */
  /** Where the ray really meets the visible shape of a target (not its invisible pick volume), or Infinity. */
  const _exact = [];
  function exactDistance(hitObj) {
    const v = hitObj.userData.fallen || hitObj.userData.visual; if (!v || !v.visible) return Infinity;
    _exact.length = 0; raycaster.intersectObject(v, true, _exact);
    for (const h of _exact) {   // hidden parts (fruit not ripe, flowers out of season) do not count
      if (h.object.isLine || h.object.isPoints) continue;   // strings and specks: a ray "hits" them a metre off
      const cp = h.object.material && h.object.material.clippingPlanes;   // a structure still rising: only what is built so far
      if (cp && cp.some(pl => pl.distanceToPoint(h.point) < 0)) continue;
      let o = h.object, shown = true; while (o && o !== v) { if (!o.visible) { shown = false; break; } o = o.parent; }
      if (shown && o === v) return h.distance;
    }
    return Infinity;
  }
  /** Geckos and spiders are small and never keep still on the walls and under the roof: aiming close to one is enough,
      unless something stands clearly in front of it. */
  function smallAnimalNear(bestD) {
    let got = null, off = 1;
    if (!_p3) { _box = new THREE.Box3(); _c3 = new THREE.Vector3(); _p3 = new THREE.Vector3(); }
    [geckoPool, spiderPool].forEach(pool => pool.forEach(e => {
      if (!e.visual.visible || e.hit.userData.inactive || e.hit.userData.depleted) return;
      const d = raycaster.ray.origin.distanceTo(e.visual.getWorldPosition(_c3)); if (d > raycaster.far || d > bestD + 1.3) return;
      raycaster.ray.closestPointToPoint(_c3, _p3); const o = _p3.distanceTo(_c3) / Math.max(0.32, d * 0.065);   // about 4 degrees round the crosshair
      if (o < off) { off = o; got = { object: e.hit, distance: d }; }
    }));
    return got;
  }
  function pickHit(hits) {
    const ok = hits.filter(h => !h.object.userData.depleted && !h.object.userData.inactive);
    if (!ok.length) return smallAnimalNear(Infinity);
    // Precise first: the target whose visible shape the crosshair is actually on, nearest first. Aiming higher or lower
    // picks the roof over the fire rather than the fire, a fruit above a pile rather than the pile, and so on.
    let best = null, bestD = Infinity; const seen = new Set();
    ok.forEach(h => { if (seen.has(h.object)) return; seen.add(h.object); const d = exactDistance(h.object); if (d < bestD) { bestD = d; best = h; } });
    const small = smallAnimalNear(bestD); if (small) return small;
    if (best) return { object: best.object, distance: bestD };
    // Nothing hit exactly: the old forgiving pick, so small things near the crosshair can still be taken
    const animal = ok.find(h => h.object.userData.tight && h.object.userData.visual && h.object.userData.visual.visible);
    if (animal && animal.distance <= ok[0].distance + 2.2) return animal;
    // otherwise the one whose shape passes closest to the line of sight (aim higher: the roof, lower: the fire under it)
    if (!_box) { _box = new THREE.Box3(); _c3 = new THREE.Vector3(); _p3 = new THREE.Vector3(); }
    let near = ok[0], nearD = Infinity; seen.clear();
    ok.forEach(h => {
      if (seen.has(h.object)) return; seen.add(h.object);
      const v = h.object.userData.fallen || h.object.userData.visual; if (!v) { if (nearD > 1e6) { near = h; nearD = 1e6; } return; }
      _box.setFromObject(v); if (_box.isEmpty()) return;
      raycaster.ray.closestPointToPoint(_box.getCenter(_c3), _p3);
      const d = _box.distanceToPoint(_p3) + h.distance * 0.02;   // a hair's preference for the nearer one
      if (d < nearD) { nearD = d; near = h; }
    });
    return near;
  }
  let _box, _c3, _p3;   // made on first use: THREE is not loaded yet when this file runs

  function syncFromState() {
    const s = PS.state.get(); if (!s || !camera) return;
    if (builtSeed && ((s.worldSeed || OLD_SEED) !== builtSeed || (s.islandPlan || 1) !== builtPlan)) { if (PS.main.rebuildFor(s)) return; s.worldSeed = builtSeed; s.islandPlan = builtPlan; }   // another island: the page builds it anew
    if (s.player.ashore) { delete s.player.ashore; Object.assign(s.player, PLAN.start); }   // a new game: you lie where this island's sea threw you
    lyingAt = null;   // a loaded game starts on your feet (lying down sets it again right after)
    if (PS.input && PS.input.syncCameraTargets) PS.input.syncCameraTargets();
    rebuildBuiltStructures(); rebuildPiles(); refreshNodeStates();
    camera.position.set(s.player.x, Math.max(getSeaLevel() - 0.9, getTerrainHeight(s.player.x, s.player.z)) + 1.75, s.player.z);
  }

  function raycastFromNDC(ndcX, ndcY) {
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera); raycaster.far = 11.5;
    const valid = pickHit(raycaster.intersectObjects(rayTargets, false));
    return valid ? valid.object : null;
  }

  /** Active, visible wildlife within range of the player (for ambient animal sounds). */
  function getNearbyFauna(maxDist) {
    const s = PS.state.get(); if (!s) return [];
    return worldEntries.filter(e => e.kind === 'fauna' && e.visual.visible && !e.hit.userData.depleted && !e.hit.userData.inactive)
      .map(e => ({ id: e.id, dist: Math.hypot(e.curX - s.player.x, e.curZ - s.player.z) })).filter(f => f.dist <= maxDist);
  }
  /** Ground type under the player for footstep sounds. */
  function getSurfaceAt(x, z) {
    const h = getTerrainHeight(x, z);
    if (h < getSeaLevel() + 0.03 || isInStreamWater(x, z)) return 'water';
    const b = getBiomeAt(x, z);
    if (b === 'ridge') return 'rock';
    if (b === 'beach') return 'sand';
    if (b === 'forest') return 'leaves';
    return 'grass';
  }
  /** Nearest fibre plant with something to harvest (Sea Hibiscus first: the better fibre). */
  function getNearestFibre(x, z, maxD) {
    let best = null;
    worldEntries.forEach(e => {
      if (e.kind !== 'plant' || !PS.guide.isFibre(e.id) || PS.state.isNodeDepleted(e.nodeId) || getFelledState(e.nodeId)) return;
      const d = Math.hypot(e.basePos.x - x, e.basePos.z - z) * (e.id === 'sisal' ? 0.6 : 1);
      if (d < maxD && (!best || d < best.score)) best = { x: e.basePos.x, z: e.basePos.z, dist: Math.hypot(e.basePos.x - x, e.basePos.z - z), score: d, id: e.id };
    });
    return best;
  }
  function getWorldPlantDots() { return worldEntries.filter(e => e.kind === 'plant').map(e => ({ id: e.id, x: e.basePos.x, z: e.basePos.z })); }

  return {
    setLying, getLying: () => lyingAt, exploredAt,
    getMoonPhase: () => PS.sky.getMoonPhase(),
    init, update, movePlayer, syncFromState, rebuildBuiltStructures, rebuildPiles, refreshNodeStates, applyCustomTexture,
     getTerrainHeight, getBiomeAt, isInStreamChannel, isInStreamWater, isFishWater, getNearbyFauna, getSurfaceAt, waterDepthAt,
    startGhostBuild, cancelGhostBuild, rotateGhost, confirmGhostBuild,
    isGhostActive: () => !!ghostType, getCurrentTarget: () => (targetOverride ? { target: targetOverride, dist: 2 } : { target: currentTarget, dist: currentTargetDist }),
    /** Run fn as if obj were the object in the crosshair (right-click menu on an object under the free mouse cursor). */
    withTarget: (obj, fn) => { targetOverride = obj || null; try { return fn(); } finally { targetOverride = null; } },
    getEntryByNode: id => worldEntries.find(e => e.nodeId === id),
    makeAnimalModel: id => createFauna3D(id),
    raycastFromNDC, getWorldPlantDots, getScene: () => scene, getCamera: () => camera, streamMouth,
    spiderGuide, getOverhangs: () => overhangs, setGraphics, getGraphics: () => ({ level: gfxLevel, auto: gfxAuto, fps: Math.round(fpsAcc.fps), label: GFX[gfxLevel].label }), isOnReef, batMorningDrop, getRoost: () => { const r = getRoost(); return r ? { id: r.id, x: r.basePos.x, z: r.basePos.z } : null; },
    nearestJungleTree: (x, z, maxR) => { let best = null; jungleGiants.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d <= maxR && (!best || d < best.dist)) best = { i, x: p.x, z: p.z, dist: d, low: i % 3 === 0, leafy: i % 3 === 1 }; }); return best; },
    WS, VOLC, VENTS, OBSIDIAN, streamPoint, streamAt, places: PS.terrain.places, mapFrame: PS.terrain.mapFrame, HUT_SITE_OFFSET, STREAM_Z0, STREAM_Z1, isOnVolcano, isLavaField, isJungle, getStreamHalfWidth,
    getSeaLevel, getTideInfo, getFords, isNearSea, streamHasWater, HIGH_WATER, I2, isOnIsland2, landingPoint, crateSpots, island2Height,
    getFelledInReach, getEntriesOfKind: kind => worldEntries.filter(e => e.kind === kind), streamDepthAt, getNearestFibre, STREAM_ZEND,
    checkPitSite, getFelledState, getStumpSprout, stumpFateText, stumpStatusText, sproutsDue, getMicroclimate, getBrookPath, getBrookFalls, isNearStream, uprootRandomTree,
    getFaunaPositions: id => worldEntries.filter(e => e.kind === 'fauna' && e.id === id).map(e => ({ x: e.curX, z: e.curZ })),
    getResourcePositions: id => worldEntries.filter(e => e.kind === 'resource' && e.id === id).map(e => ({ x: e.visual.position.x, z: e.visual.position.z })),
    WALK_CLOCK, getSlopeFactor: () => slopeFactor, getLastGrade: () => lastGrade,
    getNearestVent: (x, z) => VENTS.map(v => Object.assign({ dist: Math.hypot(x - v.x, z - v.z) }, v)).sort((a, b) => a.dist - b.dist)[0]
  };
})();
