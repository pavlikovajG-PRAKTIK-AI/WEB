/* ============================================================================
   js/terrain.js — Island layout: height, volcano, brook, stream and fords, tide, neighbouring island, biomes (pure functions, no Three.js)
   ============================================================================ */
window.PS = window.PS || {};

PS.terrain = (function () {
  // The island is laid out in "layout" units of the first version and scaled up by WS (10x the area).
  const WS = Math.sqrt(10);
  const STREAM_Z0 = -31 * WS, STREAM_Z1 = 45 * WS;
  // Dormant volcano: steep concave cone with a crater; two vents where a branch can be lit.
  const VOLC = { x: 22 * WS, z: -38 * WS, R: 120, H: 120, rim: 14, crater: 10 };
  const VENTS = (() => {
    const dx = -VOLC.x, dz = -VOLC.z, dl = Math.hypot(dx, dz), ux = dx / dl, uz = dz / dl;
    return [
      { id: 'crater', name: 'Crater Vent', x: VOLC.x + 4, z: VOLC.z - 3 },
      { id: 'flank', name: 'Flank Vent', x: VOLC.x + ux * 52, z: VOLC.z + uz * 52 }
    ];
  })();
  /* ---------- Mountain brook: a spring halfway up the volcano, two waterfalls and a plunge pool, then into the lowland stream ---------- */
  const BROOK = (() => {
    const jz = -31 * WS + 2, jx = (-14 + Math.sin((jz / WS) * 0.075) * 6.5) * WS;
    const dx = jx - VOLC.x, dz = jz - VOLC.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, s0 = 40, len = L - s0;
    return { x0: VOLC.x + ux * s0, z0: VOLC.z + uz * s0, ux, uz, nx: -uz, nz: ux, len, W1: len * 0.3, W2: len * 0.56, T: 7, PR: 5, g: null, P: 0 };
  })();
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
  const FORDS = [0.2, 0.44, 0.68];   // shallow riffles where the stream can be crossed even upstream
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
    if (z < STREAM_Z0 - 4 || z > STREAM_ZEND) return h;
    const lat = Math.abs(x - getStreamCenterX(z)); if (lat > 62) return h;
    const P = streamProfile(z), { hw, D, bankH, bankW, fpW, V, S } = P, top = S + bankH;
    let y;
    if (lat < hw) y = S - D * (1 - Math.pow(lat / hw, P.p));
    else if (lat < hw + bankW) y = S + bankH * sstep((lat - hw) / bankW);
    else if (lat < hw + bankW + fpW) y = top;
    else if (lat < hw + bankW + fpW + V) y = h > top ? top + (h - top) * sstep((lat - hw - bankW - fpW) / V) : h;
    else return h;
    const startFade = Math.min(1, Math.max(0, (z - STREAM_Z0 + 4) / 4));   // no cliff at the very head of the channel
    return Math.min(h, h + (y - h) * startFade);
  }
  /** Depth of the stream water at (x, z) (0 outside the channel). */
  function streamDepthAt(x, z) {
    if (z < STREAM_Z0 || z > STREAM_ZEND) return 0;
    const P = streamProfile(z), cx = getStreamCenterX(z), lat = Math.abs(x - cx); if (lat >= P.hw) return 0;
    if (P.S <= HIGH_WATER + 0.02 && getTerrainHeight(cx, z) < HIGH_WATER) return 0;   // the mouth: this is the sea now
    return Math.max(0, P.S - getTerrainHeight(x, z));
  }
  /** Is (x, z) within dist metres of the sea (at high water)? */
  function isNearSea(x, z, dist) { for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; for (let d = 5; d <= dist; d += 5) if (getTerrainHeight(x + Math.cos(a) * d, z + Math.sin(a) * d) < HIGH_WATER) return true; } return false; }
  /** Is there water in the stream channel level with (x, z)? In a dry spell the sandy lower course runs dry. */
  function streamHasWater(z) { const st = PS.state.get(), lv = st ? st.streamLevel || 0 : 0, cx = getStreamCenterX(z); return streamDepthAt(cx, z) + (lv < 0 ? lv * 0.45 : 0) > 0.05; }
  function getFords() { return FORDS.map(tf => { const z = (tf * 76 - 31) * WS; return { x: getStreamCenterX(z), z }; }); }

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
  const RUIN = { x: -35 * Math.sqrt(10), z: 10 * Math.sqrt(10) };   // walls of the old plantation house
  /** Where the settlers' crate may lie (one is chosen per game): the ruin's cellar, behind the lower waterfall, under a fallen jungle tree, in the dunes. */
  function crateSpots() {
    const pool = brookPoolCenter(), lp = landingPoint(1), dir = Math.atan2(-lp.z, -lp.x);
    return [
      { x: RUIN.x + 1.6, z: RUIN.z + 1.2, where: 'in the cellar of the plantation ruin' },
      { x: pool.x + 6.5, z: pool.z - 1.5, where: 'in a hollow under the rocks beside the lower waterfall' },
      { x: 34, z: -60, where: 'under a fallen giant in the rainforest' },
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
    while (r < 330 && getTerrainHeight(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r) > 0.9) r += 2;
    return { x: c.x + Math.cos(a) * (r - 4), z: c.z + Math.sin(a) * (r - 4) };
  }

  function coastRadiusAt(angle) { return (56 + Math.sin(angle * 3) * 4.6 + Math.cos(angle * 2 - 0.8) * 3.6) * WS; }
  function getStreamCenterX(z) { return (-14 + Math.sin((z / WS) * 0.075) * 6.5) * WS; }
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
  /** Lava field: the north flank of the volcano down to the sea (0 = none, 1 = full). North is −z. */
  function lavaFactor(x, z) {
    const dx = x - VOLC.x, dz = z - VOLC.z, d = Math.hypot(dx, dz);
    if (dz >= 0 || d < 22 || d > 140) return 0;
    const ang = Math.abs(Math.atan2(dx, -dz)), edge = 0.8 + Math.sin(d * 0.08) * 0.14 + Math.sin(d * 0.031 + 1) * 0.1;
    if (ang > edge) return 0;
    return Math.min(1, (edge - ang) / 0.15) * Math.min(1, (d - 22) / 10);
  }
  function isLavaField(x, z) { return lavaFactor(x, z) > 0.5; }
  /** A small flow of obsidian (silica-rich lava cooled to glass) on the east flank. */
  const OBSIDIAN = { x: 22 * Math.sqrt(10) + 62, z: -38 * Math.sqrt(10) - 4, r: 15 };
  const isObsidianFlow = (x, z) => Math.hypot(x - OBSIDIAN.x, z - OBSIDIAN.z) < OBSIDIAN.r;
  /** Dense rainforest on the lower south slopes of the volcano (south is +z). */
  function isJungle(x, z) {
    const dx = x - VOLC.x, dz = z - VOLC.z, d = Math.hypot(dx, dz);
    if (dz <= 0 || d < 48 || d > 150 || Math.abs(dx) > dz * 1.25) return false;
    if (Math.hypot(x - 18 * WS, z - 6 * WS) < 42 || isInStreamChannel(x, z)) return false;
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
  function getNaturalHeight(x, z) {
    const base = getLayoutHeight(x / WS, z / WS), v = getVolcanoHeight(x, z);
    const i2 = island2Height(x, z); if (i2 > -98) return Math.max(base, i2);
    if (v <= -98) return base;
    const k = 5, d = v - base;   // smooth maximum, so the cone grows out of the land without a crease
    if (d >= k) return v; if (d <= -k) return base;
    return base + (d + k) * (d + k) / (4 * k);
  }

  function getLayoutHeight(x, z) {
    const r = Math.hypot(x, z), angle = Math.atan2(z, x);
    const coastRadius = 56 + Math.sin(angle * 3) * 4.6 + Math.cos(angle * 2 - 0.8) * 3.6;
    const normR = r / coastRadius;
    if (normR >= 1.26) return -3.2;

    let h = (1 - normR * normR) * 6.4;
    h += Math.sin(x * 0.09) * Math.cos(z * 0.09) * 1.15;
    h += Math.sin(x * 0.21 + 1.2) * Math.sin(z * 0.19) * 0.38;

    const ridgeDist = Math.hypot(x + 25, z + 23);
    if (ridgeDist < 24) { const f = 1 - ridgeDist / 24; h += f * f * 8.6; }

    const clearDist = Math.hypot(x - 18, z - 6);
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
    if (z > -32 * WS && z < 44 * WS) {
      const sd = Math.abs(x - getStreamCenterX(z));
      if (sd < 7.2 * WS && Math.hypot(x, z) < 49 * WS) return 'stream';
    }
    if (h < 1.65) return 'beach';
    if (x > 2 * WS && z > -18 * WS) return 'clearing';
    return 'forest';
  }

  function isInStreamChannel(x, z) {
    if (z > STREAM_Z0 && z < STREAM_ZEND) { const P = streamProfile(z); if (Math.abs(x - getStreamCenterX(z)) < P.hw + P.bankW * 0.6 + 0.5 && getTerrainHeight(x, z) < P.S + P.bankH * 0.7 + 0.15) return true; }
    return isInBrook(x, z, 1.2);
  }

  return {
    WS, STREAM_Z0, STREAM_Z1, VOLC, VENTS, BROOK, sstep, brookMeander, brookCenter, brookWidth, brookDepth, brookG, brookBn, brookBed, brookPoolCenter, brookLocal, brookCarve, isInBrookPool, isInBrook, brookSurfaceY, STREAM_ZEND, FORDS, SP, streamT, fordAt, streamProfile, streamSurface, streamCarve, streamDepthAt, isNearSea, streamHasWater, getFords, TIDE_PERIOD, SPRING_PERIOD, TIDE_T0, HIGH_WATER, tideCache, tideAt, gameMinutes, getTideInfo, getSeaLevel, nHash, vnoise, fbm, I2, island2Height, RUIN, crateSpots, isOnIsland2, isInSpring, isInGarden2, landingPoint, coastRadiusAt, getStreamCenterX, volcanoConeHeight, getVolcanoHeight, lavaFactor, isLavaField, OBSIDIAN, isObsidianFlow, isJungle, isOnVolcano, getTerrainHeight, getSmoothHeight, getNaturalHeight, getLayoutHeight, getTerrainSlope, getBiomeAt, isInStreamChannel
  };
})();
