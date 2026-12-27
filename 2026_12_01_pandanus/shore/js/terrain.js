/* ============================================================================
   js/terrain.js — Island layout: height, volcano, brook, stream and fords, tide, neighbouring island, biomes (pure functions, no Three.js)
   ============================================================================ */
window.PS = window.PS || {};

PS.terrain = (function () {
  // The island is laid out in "layout" units of the first version and scaled up by WS (10x the area).
  const WS = Math.sqrt(10);
  const STREAM_Z0 = -31 * WS, STREAM_Z1 = 45 * WS;

  /* ---------- The plan of the island ----------
     Every game has an island number; build(number) at the end of this file draws the plan from it: coastline, volcano, ridge, clearing,
     course of the stream, fords, ruin and hiding places. All shapes are described on a plan (u, v): the stream runs along +v, the
     volcano stands near its head. The plan is then turned by any angle and, for half of the numbers, mirrored; (x, z) is the world, −z north.
     The volcano has its own axes (a, b) on the plan: lava and the dark beach lie on its −b side (the sea), the rainforest on +b.
     Number 8423 is the hand-made first island: angle 0, no mirror, so older games keep their ground to the millimetre. */
  const FIRST = 8423;
  const PLAN = { seed: 0 };
  let C = 1, S = 0, M = 1, VC = 1, VS = 0;   // turn (cos, sin) and mirror of the plan; turn of the volcano's axes on the plan
  const planU = (x, z) => (x * C + z * S) * M, planV = (x, z) => z * C - x * S;
  /** World point of plan point (u, v), both in metres. */
  const toWorld = (u, v) => ({ x: u * M * C - v * S, z: u * M * S + v * C });
  const volcA = (x, z) => { const dx = x - VOLC.x, dz = z - VOLC.z; return planU(dx, dz) * VC + planV(dx, dz) * VS; };
  const volcB = (x, z) => { const dx = x - VOLC.x, dz = z - VOLC.z; return planV(dx, dz) * VC - planU(dx, dz) * VS; };
  /** World point at (a, b) from the crater along the volcano's own axes. */
  const volcPoint = (a, b) => { const q = toWorld(a * VC - b * VS, a * VS + b * VC); return { x: VOLC.x + q.x, z: VOLC.z + q.z }; };

  // Dormant volcano: steep concave cone with a crater; two vents where a branch can be lit.
  const VOLC = { x: 0, z: 0, R: 120, H: 120, rim: 14, crater: 10 };
  const VENTS = [{ id: 'crater', name: 'Crater Vent', x: 0, z: 0 }, { id: 'flank', name: 'Flank Vent', x: 0, z: 0 }];
  /* ---------- Mountain brook: a spring halfway up the volcano, two waterfalls and a plunge pool, then into the lowland stream ---------- */
  const BROOK = {};
  function layBrook() {
    const jv = -31 * WS + 2, j = toWorld(getStreamCenterU(jv), jv), jx = j.x, jz = j.z;
    const dx = jx - VOLC.x, dz = jz - VOLC.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, s0 = 40, len = L - s0;
    Object.assign(BROOK, { x0: VOLC.x + ux * s0, z0: VOLC.z + uz * s0, ux, uz, nx: -uz, nz: ux, len, W1: len * 0.3, W2: len * 0.56, T: 7, PR: 5, g: null, P: 0 });
  }
  const sstep = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  function brookMeander(s) { return Math.sin(s * 0.11) * 3 * Math.sin(Math.PI * Math.max(0, Math.min(1, s / BROOK.len))); }
  function brookCenter(s) { const B = BROOK, m = brookMeander(s); return { x: B.x0 + B.ux * s + B.nx * m, z: B.z0 + B.uz * s + B.nz * m }; }
  function brookWidth(s) { return 1.7 + 1.2 * (s / BROOK.len) + Math.max(0, (s - (BROOK.len - 12)) / 12) * 2.5; }
  function brookDepth(s) { return 0.9 * Math.max(0, Math.min(1, (BROOK.len - s) / 8)); }
  function brookG(s) {
    const B = BROOK;
    if (!B.g) {   // natural ground along the brook, never rising downstream (where it would, the brook cuts a little gorge)
      const n = Math.ceil(B.len / 0.5) + 1; B.g = new Float32Array(n);
      for (let i = 0; i < n; i++) { const c = brookCenter(i * 0.5); B.g[i] = Math.min(getNaturalHeight(c.x, c.z), i ? B.g[i - 1] : 999); }
      B.P = brookG(B.W2 + 2 * B.PR - 1) - brookDepth(B.W2 + 2 * B.PR - 1) + 0.4;   // pool level = water level at its outlet
    }
    return B.g[Math.max(0, Math.min(B.g.length - 1, Math.round(s / 0.5)))];
  }
  function brookBn(s) { return brookG(s) - brookDepth(s); }
  /** Brook bed height at distance s from the spring: terraces above the two waterfalls, a flat stretch through the plunge pool. */
  function brookBed(s) {
    const B = BROOK; brookG(0);
    if (s <= 0) return brookBn(0);
    if (s >= B.W1 - B.T && s < B.W1) return brookBn(B.W1 - B.T);
    if (s >= B.W2 - B.T && s < B.W2) return brookBn(B.W2 - B.T);
    if (s >= B.W2 && s <= B.W2 + 2 * B.PR - 1) return B.P - 0.4;
    return brookBn(s);
  }
  function brookPoolCenter() { return brookCenter(BROOK.W2 + BROOK.PR - 1); }
  /** s (distance from the spring) and lat (distance from the brook's centre line), or null when far away. */
  function brookLocal(x, z) {
    const B = BROOK, rx = x - B.x0, rz = z - B.z0, s = rx * B.ux + rz * B.uz;
    if (s < -9 || s > B.len + 2) return null;
    const off = rx * B.nx + rz * B.nz - brookMeander(Math.max(0, Math.min(B.len, s)));
    return { s, lat: s < 0 ? Math.hypot(off, s) : Math.abs(off) };
  }
  function brookCarve(x, z, h) {
    const bl = brookLocal(x, z); if (!bl || bl.lat > 15) return h;
    const B = BROOK, sc = Math.max(0, Math.min(B.len, bl.s)), lat = bl.lat;
    const W = brookWidth(sc), F = brookBed(sc), raise = 1.2 * Math.max(0, Math.min(1, (B.len - sc) / 8)), Bk = Math.max(h, F + raise);
    let out = h;
    if (lat < W) out = F;
    else if (lat < W + 2.5) out = F + (Bk - F) * sstep((lat - W) / 2.5);
    else if (lat < W + 6) out = Bk + (h - Bk) * sstep((lat - W - 2.5) / 3.5);
    const pc = brookPoolCenter(), dp = Math.hypot(x - pc.x, z - pc.z);
    if (dp < B.PR + 3) { const pf = B.P - 1.4, rim = Math.max(h, B.P + 0.5); out = Math.min(out, dp < B.PR ? pf : pf + (rim - pf) * sstep((dp - B.PR) / 3)); }
    return out;
  }
  function isInBrookPool(x, z, k = 0.85) { const pc = brookPoolCenter(); return Math.hypot(x - pc.x, z - pc.z) < BROOK.PR * k; }
  /** In the brook's water (k = 0.8) or its channel (wider k). */
  function isInBrook(x, z, extra = 0) {
    const bl = brookLocal(x, z); if (!bl) return false;
    return bl.s > -2 && bl.lat < brookWidth(Math.max(0, Math.min(BROOK.len, bl.s))) * 0.8 + extra || isInBrookPool(x, z);
  }
  function brookSurfaceY(x, z) {
    if (isInBrookPool(x, z, 1)) return BROOK.P;
    const bl = brookLocal(x, z); return brookBed(Math.max(0, Math.min(BROOK.len, bl ? bl.s : 0))) + 0.4;
  }

  /* ---------- Lowland stream: deep and steep-banked below the forest, wide, sandy and shallow towards the sea ----------
     t = 0 where the brook joins (upstream), 1 at the old mouth. The water surface S falls smoothly to the sea; the profile across
     the channel is: bed (U-shaped upstream, flat downstream), bank, floodplain, valley side blending into the natural ground. */
  const STREAM_ZEND = 60 * WS;   // the channel runs on until it meets the sea
  const FORDS = [];   // shallow riffles where the stream can be crossed even upstream
  const SP = { s: null, z0: 0, step: 0.5 };
  const streamT = z => Math.max(0, Math.min(1, (z / WS + 31) / 76));
  function fordAt(z) { const t = streamT(z); let f = 0; FORDS.forEach(tf => { const d = (t - tf) * 76 * WS / 7; f = Math.max(f, Math.exp(-d * d)); }); return f; }
  function streamProfile(z) {
    const t = streamT(z), k = sstep(t), f = fordAt(z), wob = Math.sin(z * 0.05) * 0.12 + Math.sin(z * 0.13 + 2) * 0.06;
    let hw = (2.1 + 6.6 * k) * (1 + wob), D = (1.75 - 1.5 * k) * (1 + Math.sin(z * 0.07 + 1) * 0.22);
    hw = hw * (1 + f * 0.8); D = D * (1 - f) + 0.28 * f;   // a ford: wider and shallow
    const ramp = Math.min(1, Math.max(0, (z - STREAM_Z0) / 22));
    const bankH = (2.5 - 2.25 * k) * (1 - 0.7 * f) * ramp, bankW = (1.0 + 6.5 * k) * (1 - f) + 5 * f;
    return { t, f, hw, D, bankH, bankW, fpW: 1 + 13 * k, V: 12 + 18 * k, p: 5 - 3 * k, S: streamSurface(z) };
  }
  /** Water surface along the stream: starts at the brook's outlet level and falls smoothly to the sea (0.3 m). */
  function streamSurface(z) {
    if (!SP.s) {
      brookG(0);
      const top = brookBed(BROOK.len) + 0.3, n = Math.ceil((STREAM_ZEND - STREAM_Z0) / SP.step) + 1; SP.s = new Float32Array(n); SP.z0 = STREAM_Z0;
      for (let i = 0; i < n; i++) {
        const zz = STREAM_Z0 + i * SP.step, t = Math.min(1.12, (zz / WS + 31) / 76);
        SP.s[i] = Math.max(0.3, 0.3 + (top - 0.3) * Math.pow(Math.max(0, 1 - t / 1.12), 1.35));
      }
    }
    const i = (z - SP.z0) / SP.step, i0 = Math.max(0, Math.min(SP.s.length - 1, Math.floor(i))), i1 = Math.min(SP.s.length - 1, i0 + 1), fr = Math.max(0, Math.min(1, i - i0));
    return SP.s[i0] * (1 - fr) + SP.s[i1] * fr;
  }
  function streamCarve(x, z, h) {
    const v = planV(x, z); if (v < STREAM_Z0 - 4 || v > STREAM_ZEND) return h;
    const lat = Math.abs(planU(x, z) - getStreamCenterU(v)); if (lat > 62) return h;
    const P = streamProfile(v), { hw, D, bankH, bankW, fpW, V, S } = P, top = S + bankH;
    let y;
    if (lat < hw) y = S - D * (1 - Math.pow(lat / hw, P.p));
    else if (lat < hw + bankW) y = S + bankH * sstep((lat - hw) / bankW);
    else if (lat < hw + bankW + fpW) y = top;
    else if (lat < hw + bankW + fpW + V) y = h > top ? top + (h - top) * sstep((lat - hw - bankW - fpW) / V) : h;
    else return h;
    const startFade = Math.min(1, Math.max(0, (v - STREAM_Z0 + 4) / 4));   // no cliff at the very head of the channel
    return Math.min(h, h + (y - h) * startFade);
  }
  /** Depth of the stream water at (x, z) (0 outside the channel). */
  function streamDepthAt(x, z) {
    const v = planV(x, z); if (v < STREAM_Z0 || v > STREAM_ZEND) return 0;
    const P = streamProfile(v), lat = Math.abs(planU(x, z) - getStreamCenterU(v)); if (lat >= P.hw) return 0;
    if (P.S <= HIGH_WATER + 0.02) { const c = streamPoint(v); if (getTerrainHeight(c.x, c.z) < HIGH_WATER) return 0; }   // the mouth: this is the sea now
    return Math.max(0, P.S - getTerrainHeight(x, z));
  }
  /** Is (x, z) within dist metres of the sea (at high water)? */
  function isNearSea(x, z, dist) { for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; for (let d = 5; d <= dist; d += 5) if (getTerrainHeight(x + Math.cos(a) * d, z + Math.sin(a) * d) < HIGH_WATER) return true; } return false; }
  /** Is there water in the stream channel level with (x, z)? In a dry spell the sandy lower course runs dry. */
  function streamHasWater(x, z) { const st = PS.state.get(), lv = st ? st.streamLevel || 0 : 0, c = streamPoint(planV(x, z)); return streamDepthAt(c.x, c.z) + (lv < 0 ? lv * 0.45 : 0) > 0.05; }
  function getFords() { return FORDS.map(tf => { const v = (tf * 76 - 31) * WS; return Object.assign(streamPoint(v), { v }); }); }
  /** World point on the stream: v metres along the plan, off metres to the side of the middle. */
  function streamPoint(v, off = 0) { return toWorld(getStreamCenterU(v) + off, v); }
  /** Where (x, z) lies by the stream: v along it (STREAM_Z0 at the head … STREAM_ZEND in the sea), lat to the side of the middle. */
  function streamAt(x, z) { const v = planV(x, z); return { v, lat: planU(x, z) - getStreamCenterU(v) }; }
  /** Where the stream's banks meet the sea. */
  function streamMouth() {
    let v = STREAM_Z0;
    while (v < STREAM_ZEND) { const q = streamPoint(v, streamProfile(v).hw + 3); if (getTerrainHeight(q.x, q.z) <= 0.2) break; v += 1; }
    return Object.assign(streamPoint(v), { v });
  }

  /* ---------- Tide: semi-diurnal (12 h 25 min), spring and neap tides over 14.8 days. High water is the old fixed sea level (0.30 m). ---------- */
  const TIDE_PERIOD = 745, SPRING_PERIOD = 14.77 * 1440, TIDE_T0 = 370, HIGH_WATER = 0.3;
  let tideCache = { T: -1, v: null };
  function tideAt(T) {
    const range = 0.32 + 0.22 * Math.cos(2 * Math.PI * T / SPRING_PERIOD);   // 0.10 m at neaps … 0.54 m at springs
    return HIGH_WATER - range * (1 - Math.cos(2 * Math.PI * (T - TIDE_T0) / TIDE_PERIOD)) / 2;
  }
  function gameMinutes() { const st = PS.state && PS.state.get(); return st ? (st.day - 1) * 1440 + st.minuteOfDay : 480; }
  /** { level, range, rising, high (min to next high water), low (min to next low water), frac (0 low … 1 high) } */
  function getTideInfo() {
    const T = gameMinutes(); if (tideCache.T === T && tideCache.v) return tideCache.v;
    const level = tideAt(T), rising = tideAt(T + 5) > level, ph = (((T - TIDE_T0) % TIDE_PERIOD) + TIDE_PERIOD) % TIDE_PERIOD;
    const range = 0.32 + 0.22 * Math.cos(2 * Math.PI * T / SPRING_PERIOD);
    const v = { cycle: Math.floor((T - TIDE_T0) / TIDE_PERIOD), level, range, rising, high: (TIDE_PERIOD - ph) % TIDE_PERIOD, low: ((TIDE_PERIOD / 2 - ph) + TIDE_PERIOD) % TIDE_PERIOD, frac: Math.max(0, Math.min(1, 1 - (HIGH_WATER - level) / Math.max(0.05, range))) };
    tideCache = { T, v }; return v;
  }
  function getSeaLevel() { return getTideInfo().level; }

  /* ---------- Small value noise for natural colour patches on the ground ---------- */
  const nHash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  function vnoise(x, z) {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
    return (nHash(i, j) * (1 - u) + nHash(i + 1, j) * u) * (1 - w) + (nHash(i, j + 1) * (1 - u) + nHash(i + 1, j + 1) * u) * w;
  }
  const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.1 + 17, z * 2.1 - 9) * 0.3 + vnoise(x * 4.3 - 5, z * 4.3 + 3) * 0.15;

  /* ---------- The neighbouring island (level 2): granite, with the overgrown spice garden of the old colony ---------- */
  const I2 = { x: 440, z: -390, R: 95, garden: { dx: -22, dz: 14, r: 24 }, spring: { dx: 8, dz: 30, r: 3.2 }, hill: { dx: 18, dz: -14 } };
  function island2Height(x, z) {
    const dx = x - I2.x, dz = z - I2.z, r = Math.hypot(dx, dz);
    if (r > I2.R * 1.32) return -99;
    const ang = Math.atan2(dz, dx), Rc = I2.R * (1 + Math.sin(ang * 3 + 1) * 0.07 + Math.cos(ang * 5) * 0.04), n = r / Rc;
    let h = (1 - n * n) * 5.5 + Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.8;
    const hd = Math.hypot(dx - I2.hill.dx, dz - I2.hill.dz); if (hd < 45) { const f = 1 - hd / 45; h += f * f * 30; }   // granite hill
    const gd = Math.hypot(dx - I2.garden.dx, dz - I2.garden.dz); if (gd < I2.garden.r + 8) { const f = sstep((I2.garden.r + 8 - gd) / 8); h = h * (1 - f) + 2.6 * f; }   // terraced garden
    if (n > 0.9) { const b = Math.min(1, (n - 0.9) / 0.42); h = h * (1 - b) - 2.6 * b; }
    const sd = Math.hypot(dx - I2.spring.dx, dz - I2.spring.dz); if (sd < I2.spring.r + 3) h = Math.min(h, h - 1.2 * sstep((I2.spring.r + 3 - sd) / 3));   // spring pool
    return h;
  }
  const RUIN = { x: 0, z: 0 };   // walls of the old plantation house
  /** Where the settlers' crate may lie (one is chosen per game): the ruin's cellar, behind the lower waterfall, under a fallen jungle tree, in the dunes. */
  let crates = null;
  function crateSpots() {
    if (crates) return crates;
    const pool = brookPoolCenter(), lp = landingPoint(1), dir = Math.atan2(-lp.z, -lp.x);
    const bySide = PLAN.poolSpot || { x: pool.x + 6.5, z: pool.z - 1.5 }, inForest = PLAN.forestSpot || { x: 34, z: -60 };
    return crates = [
      { x: RUIN.x + 1.6, z: RUIN.z + 1.2, where: 'in the cellar of the plantation ruin' },
      { x: bySide.x, z: bySide.z, where: 'in a hollow under the rocks beside the lower waterfall' },
      { x: inForest.x, z: inForest.z, where: 'under a fallen giant in the rainforest' },
      { x: lp.x + Math.cos(dir) * 10, z: lp.z + Math.sin(dir) * 10, where: 'half buried in the dunes behind the north-east beach' }
    ];
  }
  const isOnIsland2 = (x, z) => Math.hypot(x - I2.x, z - I2.z) < I2.R * 1.4;
  const isInSpring = (x, z) => Math.hypot(x - I2.x - I2.spring.dx, z - I2.z - I2.spring.dz) < I2.spring.r;
  const isInGarden2 = (x, z) => Math.hypot(x - I2.x - I2.garden.dx, z - I2.z - I2.garden.dz) < I2.garden.r;
  /** Landing beach of either island, on the side facing the other one. */
  function landingPoint(island) {
    const c = island === 2 ? { x: I2.x, z: I2.z } : { x: 0, z: 0 }, o = island === 2 ? { x: 0, z: 0 } : { x: I2.x, z: I2.z };
    const a = Math.atan2(o.z - c.z, o.x - c.x); let r = 10;
    if (island !== 2 && PLAN.seed !== FIRST) {   // from the open sea inwards: the volcano or a loop of the stream may lie on the way out
      r = 330; while (r > 60 && getTerrainHeight(Math.cos(a) * r, Math.sin(a) * r) <= 0.9) r -= 1;
      return { x: Math.cos(a) * (r - 2), z: Math.sin(a) * (r - 2) };
    }
    while (r < 330 && getTerrainHeight(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r) > 0.9) r += 2;
    return { x: c.x + Math.cos(a) * (r - 4), z: c.z + Math.sin(a) * (r - 4) };
  }

  /** Radius of the coast on the plan, in layout units. */
  function planCoast(angle) {
    let r = PLAN.coastR; const k = PLAN.coast;
    for (let i = 0; i < k.length; i++) r += Math.sin(angle * k[i][0] + k[i][2]) * k[i][1];
    return r;
  }
  function coastRadiusAt(angle) { const x = Math.cos(angle), z = Math.sin(angle); return planCoast(Math.atan2(planV(x, z), planU(x, z))) * WS; }
  function getStreamCenterU(v) { const s = PLAN.stream, w = v / WS; return (s.u + Math.sin(w * s.f + s.p) * s.a + Math.sin(w * s.f2 + s.p2) * s.a2) * WS; }
  function volcanoConeHeight(d) {
    const f = Math.max(0, 1 - Math.max(d, VOLC.rim) / VOLC.R);   // the cone stops rising at the crater rim
    let h = VOLC.H * Math.pow(f, 1.6) - 3;
    if (d < VOLC.rim) h -= VOLC.crater * 0.5 * (1 + Math.cos(Math.PI * d / VOLC.rim));   // bowl-shaped crater, walls climbable
    return h;
  }
  function getVolcanoHeight(x, z) {
    const d = Math.hypot(x - VOLC.x, z - VOLC.z);
    if (d >= VOLC.R) return -99;
    let h = volcanoConeHeight(d);
    // small flat ledge around the flank vent so you can stand at it
    const fv = VENTS[1], fd = Math.hypot(x - fv.x, z - fv.z);
    if (fd < 7) { const lh = volcanoConeHeight(Math.hypot(fv.x - VOLC.x, fv.z - VOLC.z)), t = fd < 4 ? 1 : 1 - (fd - 4) / 3; h = h * (1 - t) + lh * t; }
    return h;
  }
  /** Lava field: the seaward flank of the volcano (0 = none, 1 = full). */
  function lavaFactor(x, z) {
    const dx = volcA(x, z), dz = volcB(x, z), d = Math.hypot(dx, dz);
    const end = 113 + 8 * Math.sin(Math.atan2(dx, -dz) * 5 + 1);   // the flow stopped before the shore, in uneven tongues
    if (dz >= 0 || d < 22 || d > end) return 0;
    const ang = Math.abs(Math.atan2(dx, -dz)), edge = 0.8 + Math.sin(d * 0.08) * 0.14 + Math.sin(d * 0.031 + 1) * 0.1;
    if (ang > edge) return 0;
    return Math.min(1, (edge - ang) / 0.15) * Math.min(1, (d - 22) / 10) * Math.min(1, (end - d) / 5);
  }
  function isLavaField(x, z) { return lavaFactor(x, z) > 0.5; }
  /** A small flow of obsidian (silica-rich lava cooled to glass) on one flank. */
  const OBSIDIAN = { x: 0, z: 0, r: 15 };
  const isObsidianFlow = (x, z) => Math.hypot(x - OBSIDIAN.x, z - OBSIDIAN.z) < OBSIDIAN.r;
  /** Dense rainforest on the lower inland slopes of the volcano. */
  function isJungle(x, z) {
    const dx = volcA(x, z), dz = volcB(x, z), d = Math.hypot(dx, dz);
    if (dz <= 0 || d < 48 || d > 150 || Math.abs(dx) > dz * 1.25) return false;
    if (Math.hypot(planU(x, z) - PLAN.clear.u * WS, planV(x, z) - PLAN.clear.v * WS) < 42 || isInStreamChannel(x, z)) return false;
    const h = getTerrainHeight(x, z); return h > 1.7 && h < 38;
  }
  function isOnVolcano(x, z) { return Math.hypot(x - VOLC.x, z - VOLC.z) < VOLC.R * 0.85 && getTerrainHeight(x, z) > 9; }

  function getTerrainHeight(x, z) {
    let h = getSmoothHeight(x, z);
    const lf = h > 0.25 ? lavaFactor(x, z) : 0;
    if (lf > 0) {   // rough, ropy lava crust
      const bump = Math.abs(Math.sin(x * 0.85 + Math.sin(z * 0.37) * 2)) * 0.34 + Math.abs(Math.sin(z * 0.66 + x * 0.21)) * 0.28 - 0.26;
      h += bump * lf;
    }
    return h;
  }
  function getSmoothHeight(x, z) { return streamCarve(x, z, brookCarve(x, z, getNaturalHeight(x, z))); }
  /* ---------- The far shore: a strip of green and a wide dark beach behind the volcano, where the lava stops short of the sea ---------- */
  /** 1 in the sector on the seaward side of the volcano, fading to 0 towards the old coast on both sides. */
  function backShore(x, z) {
    const dz = volcB(x, z); if (dz >= 0) return 0;
    const dx = volcA(x, z);
    const d = Math.hypot(dx, dz); if (d < 98 || d > 190) return 0;
    return sstep((1.12 - Math.abs(Math.atan2(dx, -dz))) / 0.3);
  }
  function backShoreHeight(x, z) {
    const f = backShore(x, z); if (!f) return -99;
    const dx = volcA(x, z), dz = volcB(x, z), d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz);
    const shore = 104 + (42 + 6 * Math.sin(a * 4 + 0.6) + 4 * Math.sin(a * 9)) * f;   // distance of the water's edge from the crater
    const h = d < shore ? 0.3 + 3.6 * Math.pow((shore - d) / (shore - 97), 1.25) + 0.14 * Math.sin(x * 0.17) * Math.cos(z * 0.13) : 0.3 - (d - shore) * 0.11;
    return Math.max(-3.2, h) - 5 * (1 - f) * (1 - f);
  }
  function getNaturalHeight(x, z) { return Math.max(coreHeight(x, z), backShoreHeight(x, z)); }
  function coreHeight(x, z) {
    const base = getLayoutHeight(planU(x, z) / WS, planV(x, z) / WS), v = getVolcanoHeight(x, z);
    const i2 = island2Height(x, z); if (i2 > -98) return Math.max(base, i2);
    if (v <= -98) return base;
    const k = 5, d = v - base;   // smooth maximum, so the cone grows out of the land without a crease
    if (d >= k) return v; if (d <= -k) return base;
    return base + (d + k) * (d + k) / (4 * k);
  }

  function getLayoutHeight(x, z) {
    const r = Math.hypot(x, z), angle = Math.atan2(z, x);
    const coastRadius = planCoast(angle), R = PLAN.ridge, K = PLAN.clear, q = PLAN.hills;
    const normR = r / coastRadius;
    if (normR >= 1.26) return -3.2;

    let h = (1 - normR * normR) * 6.4;
    h += Math.sin(x * 0.09 + q[0]) * Math.cos(z * 0.09 + q[1]) * 1.15;
    h += Math.sin(x * 0.21 + 1.2 + q[1]) * Math.sin(z * 0.19 + q[0]) * 0.38;

    const ridgeDist = Math.hypot(x - R.u, z - R.v);
    if (ridgeDist < 24) { const f = 1 - ridgeDist / 24; h += f * f * R.h; }

    const clearDist = Math.hypot(x - K.u, z - K.v);
    if (clearDist < 19) { const f = 1 - clearDist / 19; h = h * (1 - f * 0.58) + 2.85 * (f * 0.58); }

    if (normR > 0.92) {
      const blend = Math.min(1, (normR - 0.92) / 0.34);
      h = h * (1 - blend) + (-1.8) * blend;
    }
    return h;
  }

  function getTerrainSlope(x, z) {
    const d = 1.2;
    const hx = (getTerrainHeight(x + d, z) - getTerrainHeight(x - d, z)) / (2 * d);
    const hz = (getTerrainHeight(x, z + d) - getTerrainHeight(x, z - d)) / (2 * d);
    return Math.hypot(hx, hz);
  }

  function getBiomeAt(x, z) {
    const h = getTerrainHeight(x, z);
    if (isOnIsland2(x, z)) {
      if (Math.hypot(x - I2.x - I2.spring.dx, z - I2.z - I2.spring.dz) < I2.spring.r + 4) return 'stream';
      if (h < 0.32) return 'reef';
      if (isInGarden2(x, z)) return 'clearing';
      if (h > 12) return 'ridge';
      return h < 1.65 ? 'beach' : 'forest';
    }
    if (h < 0.32) return 'reef';
    if (isInBrook(x, z, 2)) return 'stream';
    if (h > 7.8) return 'ridge';
    const u = planU(x, z), v = planV(x, z);
    if (v > -32 * WS && v < 44 * WS) {
      const sd = Math.abs(u - getStreamCenterU(v));
      if (sd < 7.2 * WS && Math.hypot(x, z) < 49 * WS) return 'stream';
    }
    if (h < 1.65) return 'beach';
    if (u - v * PLAN.clear.lean > 2 * WS && v > -18 * WS) return 'clearing';
    return 'forest';
  }

  function isInStreamChannel(x, z) {
    const v = planV(x, z);
    if (v > STREAM_Z0 && v < STREAM_ZEND) { const P = streamProfile(v); if (Math.abs(planU(x, z) - getStreamCenterU(v)) < P.hw + P.bankW * 0.6 + 0.5 && getTerrainHeight(x, z) < P.S + P.bankH * 0.7 + 0.15) return true; }
    return isInBrook(x, z, 1.2);
  }

  /* ---------- Drawing the plan from the island number ---------- */
  /** Lay the volcano, brook and fords of the current PLAN; what is measured on the ground (ruin, start, hiding places) comes after. */
  function lay() {
    const p = PLAN; C = Math.cos(p.turn); S = Math.sin(p.turn); M = p.mirror ? -1 : 1; VC = Math.cos(p.volcTurn); VS = Math.sin(p.volcTurn);
    if (!p.turn) { C = 1; S = 0; } if (!p.volcTurn) { VC = 1; VS = 0; }
    Object.assign(VOLC, toWorld(p.volc.u * WS, p.volc.v * WS));
    const dl = Math.hypot(VOLC.x, VOLC.z), ux = -VOLC.x / dl, uz = -VOLC.z / dl;
    VENTS[0].x = VOLC.x + 4; VENTS[0].z = VOLC.z - 3; VENTS[1].x = VOLC.x + ux * 52; VENTS[1].z = VOLC.z + uz * 52;
    FORDS.length = 0; FORDS.push(...p.fords);
    SP.s = null; crates = null; p.poolSpot = p.forestSpot = null; layBrook();
    Object.assign(OBSIDIAN, volcPoint(62, -4));
    Object.assign(RUIN, toWorld(-35 * WS, 10 * WS)); p.start = Object.assign(toWorld(4 * WS, 37 * WS), { yaw: 0 });
  }
  const angleBetween = (ax, az, bx, bz) => Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) * 180 / Math.PI;
  /** Room for everything a game needs? Fills in the places that are looked for on the ground. */
  function fits(R) {
    const p = PLAN, B = BROOK, L = B.len + 40;
    let lo = 99, hi = 0; for (let a = 0; a < 6.28; a += 0.05) { const r = planCoast(a); lo = Math.min(lo, r); hi = Math.max(hi, r); }
    if (lo < 44 || hi > 68 || hi - lo < 11) return false;                    // bays and headlands, but no island cut in two
    if (L < 108 || L > 152) return false;                                    // the brook needs length for two waterfalls
    const sea = volcPoint(0, -1), sx = sea.x - VOLC.x, sz = sea.z - VOLC.z;
    if (angleBetween(B.ux, B.uz, sx, sz) < 78) return false;                 // no lava over the brook
    if (angleBetween(B.ux, B.uz, -VOLC.x, -VOLC.z) < 24) return false;       // the flank vent stays dry
    for (let a = -1.1; a <= 1.1; a += 0.1) { const q = volcPoint(Math.sin(a) * 157, -Math.cos(a) * 157); if (Math.max(Math.abs(q.x), Math.abs(q.z)) > 306) return false; }   // the dark beach stays on the terrain mesh
    const m = streamMouth(); if (m.v < 36 * WS || m.v > STREAM_ZEND - 6) return false;
    if (angleBetween(m.x, m.z, I2.x, I2.z) < 55) return false;               // the ship anchors off the mouth, clear of the other island
    const slopeOk = (q, k) => getTerrainSlope(q.x, q.z) < k, dry = q => !isInStreamChannel(q.x, q.z);
    // you are washed ashore on a beach some way from the mouth
    let got = null;
    for (let t = 0; t < 40 && !got; t++) {
      const a = Math.atan2(37, 4) - 0.12 + (R() - 0.5) * 0.7; let r = 240, q = null;
      while (r > 100) { q = toWorld(Math.cos(a) * r, Math.sin(a) * r); if (getTerrainHeight(q.x, q.z) > 1.25) break; r -= 1; }
      const s = streamAt(q.x, q.z);
      if (r > 100 && Math.abs(s.lat) > 28 && Math.abs(s.lat) < 95 && getBiomeAt(q.x, q.z) !== 'stream' && slopeOk(q, 0.4) && dry(q)) got = q;
    }
    if (!got) return false; p.start = { x: got.x, z: got.z, yaw: Math.atan2(got.x, got.z) };
    got = null;
    for (let t = 0; t < 60 && !got; t++) {   // the plantation house: across the stream, on fairly level ground
      const a = 2.1 + R() * 1.5, r = (28 + R() * 14) * WS, q = toWorld(Math.cos(a) * r, Math.sin(a) * r), h = getTerrainHeight(q.x, q.z);
      if (h > 1.8 && h < 7 && Math.abs(streamAt(q.x, q.z).lat) > 26 && slopeOk(q, 0.22) && dry(q)) got = q;
    }
    if (!got) return false; Object.assign(RUIN, got);
    const pc = brookPoolCenter(); got = null;
    for (let t = 0; t < 24 && !got; t++) { const a = t * 2.4, q = { x: pc.x + Math.cos(a) * 7.2, z: pc.z + Math.sin(a) * 7.2 }; const bl = brookLocal(q.x, q.z); if (bl && bl.lat > brookWidth(Math.max(0, bl.s)) + 2.5 && slopeOk(q, 0.75) && dry(q)) got = q; }
    if (!got) return false; p.poolSpot = got; got = null;
    for (let t = 0; t < 400 && !got; t++) { const q = volcPoint((R() - 0.5) * 120, 55 + R() * 80); if (isJungle(q.x, q.z) && slopeOk(q, 0.4)) got = q; }
    if (!got) return false; p.forestSpot = got;
    let wood = 0; for (let a = -140; a <= 140; a += 10) for (let b = 40; b <= 155; b += 10) { const q = volcPoint(a, b); if (isJungle(q.x, q.z)) wood++; }
    if (wood < 45) return false;                                             // enough rainforest for its giants and useful trees
    const lp = landingPoint(1); if (!slopeOk(lp, 0.6) || !dry(lp) || Math.hypot(lp.x, lp.z) > 300) return false;
    return getFords().every(f => getTerrainHeight(f.x, f.z) > HIGH_WATER - 0.6 && f.v < m.v - 25);
  }
  /** Draw the island with this number. The same number always gives the same island. */
  function build(number) {
    const seed = number || FIRST; if (PLAN.seed === seed) return;
    PLAN.seed = seed;
    if (seed === FIRST) {
      Object.assign(PLAN, { turn: 0, mirror: false, volcTurn: 0, volc: { u: 22, v: -38 }, coastR: 56, coast: [[3, 4.6, 0], [2, 3.6, Math.PI / 2 - 0.8]], hills: [0, 0],
        stream: { u: -14, a: 6.5, f: 0.075, p: 0, a2: 0, f2: 0, p2: 0 }, fords: [0.2, 0.44, 0.68], ridge: { u: -25, v: -23, h: 8.6 }, clear: { u: 18, v: 6, lean: 0 } });
      lay(); return;
    }
    let sd = (seed * 48271 + 11) % 2147483647 || 1; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647, rnd = (lo, hi) => lo + R() * (hi - lo);
    for (let i = 0; i < 8; i++) R();
    for (let t = 0; t < 400; t++) {
      const va = -Math.PI / 3 + rnd(-0.32, 0.3), vd = rnd(40.5, 44.5), f = rnd(0.055, 0.105), a = Math.min(rnd(3, 9), 0.5 / f);
      Object.assign(PLAN, {
        turn: rnd(0, 2 * Math.PI), mirror: R() < 0.5, volcTurn: va + Math.PI / 3 + rnd(-0.22, 0.22), volc: { u: Math.cos(va) * vd, v: Math.sin(va) * vd },
        coastR: rnd(54.5, 57.5), coast: [[2, rnd(2, 7), rnd(0, 6.28)], [3, rnd(2, 6.5), rnd(0, 6.28)], [4, rnd(1.5, 5), rnd(0, 6.28)], [5, rnd(1, 4), rnd(0, 6.28)], [7, rnd(0.6, 2.4), rnd(0, 6.28)], [11, rnd(0.3, 1), rnd(0, 6.28)]],
        hills: [rnd(0, 6.28), rnd(0, 6.28)], stream: { u: rnd(-18, -9), a, f, p: rnd(0, 6.28), a2: rnd(0.4, 1.4), f2: f * rnd(2.1, 2.7), p2: rnd(0, 6.28) },
        fords: [rnd(0.13, 0.27), rnd(0.38, 0.5), rnd(0.61, 0.72)], ridge: { u: rnd(-33, -23), v: rnd(-26, 0), h: rnd(7, 11.5) }, clear: { u: rnd(13, 23), v: rnd(0, 15), lean: rnd(-0.4, 0.4) }
      });
      lay(); PLAN.tries = t + 1; if (fits(R)) return;
    }
    PLAN.seed = 0; build(FIRST);   // not seen in trials: better the first island than a broken one
  }
  /** Named places for the map and "Where am I?", in world coordinates. */
  function places() {
    if (PLAN.placesFor === PLAN.seed) return PLAN.places;
    const p = PLAN, first = p.seed === FIRST, at = (u, v) => toWorld(u * WS, v * WS);
    const shore = (a, off) => { let r = 330; for (;;) { const q = toWorld(Math.cos(a) * r, Math.sin(a) * r); if (r < 60 || getTerrainHeight(q.x, q.z) > HIGH_WATER) break; r -= 1; } r += off; return toWorld(Math.cos(a) * r, Math.sin(a) * r); };
    const sa = Math.atan2(planV(p.start.x, p.start.z), planU(p.start.x, p.start.z));
    let ra = 0.63, best = -1; if (!first) for (let a = -0.5; a < 1.3; a += 0.1) { const q = shore(a, 22), h = getTerrainHeight(q.x, q.z), s = -Math.abs(h + 1.2); if (best === -1 || s > best) { best = s; ra = a; } }
    p.placesFor = p.seed;
    return p.places = {
      ridge: at(p.ridge.u, p.ridge.v - (first ? 2 : 0)), forest: first ? at(-38, 6) : { x: RUIN.x, z: RUIN.z - 12 }, forest2: at(-2, -15), clearing: at(p.clear.u + (first ? 2 : 0), p.clear.v),
      beach: first ? at(15, 43) : shore(sa - 0.12, -9), stream: first ? at(-14, 18) : streamPoint(18 * WS), reef: first ? at(46, 34) : shore(ra, 22), blackSand: volcPoint(0, -134)
    };
  }
  /** Middle and size of the square that holds the main island on the map. */
  function mapFrame() {
    if (PLAN.seed === FIRST) return { x: -3, z: -60, span: 474 };
    if (PLAN.frameFor === PLAN.seed) return Object.assign({}, PLAN.frame);
    let a = 999, b = -999, c = 999, d = -999;
    for (let x = -318; x <= 318; x += 6) for (let z = -318; z <= 318; z += 6) if (!isOnIsland2(x, z) && getTerrainHeight(x, z) > 0) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
    PLAN.frameFor = PLAN.seed; PLAN.frame = { x: (a + b) / 2, z: (c + d) / 2, span: Math.max(b - a, d - c) + 44 };
    return Object.assign({}, PLAN.frame);
  }
  build(FIRST);

  return {
    build, PLAN, FIRST, toWorld, planU, planV, volcA, volcB, volcPoint, streamPoint, streamAt, streamMouth, places, mapFrame,
    backShore, WS, STREAM_Z0, STREAM_Z1, VOLC, VENTS, BROOK, sstep, brookMeander, brookCenter, brookWidth, brookDepth, brookG, brookBn, brookBed, brookPoolCenter, brookLocal, brookCarve, isInBrookPool, isInBrook, brookSurfaceY, STREAM_ZEND, FORDS, SP, streamT, fordAt, streamProfile, streamSurface, streamCarve, streamDepthAt, isNearSea, streamHasWater, getFords, TIDE_PERIOD, SPRING_PERIOD, TIDE_T0, HIGH_WATER, tideCache, tideAt, gameMinutes, getTideInfo, getSeaLevel, nHash, vnoise, fbm, I2, island2Height, RUIN, crateSpots, isOnIsland2, isInSpring, isInGarden2, landingPoint, coastRadiusAt, getStreamCenterU, volcanoConeHeight, getVolcanoHeight, lavaFactor, isLavaField, OBSIDIAN, isObsidianFlow, isJungle, isOnVolcano, getTerrainHeight, getSmoothHeight, getNaturalHeight, getLayoutHeight, getTerrainSlope, getBiomeAt, isInStreamChannel
  };
})();
