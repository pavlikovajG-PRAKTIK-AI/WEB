/* ============================================================================
   js/textures.js — Procedural Surface Materials, Hybrid 3D Canopy Cards & 256px Art
   ============================================================================ */
window.PS = window.PS || {};

PS.tex = (function () {
  const cache = {};

  function hash2(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function valueNoise(x, y, period) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const px0 = ((xi % period) + period) % period, py0 = ((yi % period) + period) % period;
    const px1 = (px0 + 1) % period, py1 = (py0 + 1) % period;
    const a = hash2(px0, py0), b = hash2(px1, py0), c = hash2(px0, py1), d = hash2(px1, py1);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  function getTerrainTexture() {
    if (cache.terrain) return cache.terrain;
    const sz = 512, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'), img = ctx.createImageData(sz, sz);
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const n1 = valueNoise(x / 32, y / 32, 16);
        const n2 = valueNoise(x / 12, y / 12, 42) * 0.5;
        const n3 = valueNoise(x / 4, y / 4, 128) * 0.25;
        const pebble = hash2(x, y) > 0.985 ? -26 : 0;
        const val = Math.max(150, Math.min(252, Math.round(176 + (n1 + n2 + n3) * 42 + pebble)));
        const idx = (y * sz + x) * 4;
        img.data[idx] = val; img.data[idx + 1] = val; img.data[idx + 2] = Math.max(142, val - 5); img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(75, 75);   // ~7.5 m per tile on the 560 m terrain
    cache.terrain = tex; return tex;
  }

  function getBarkTexture() {
    if (cache.bark) return cache.bark;
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6c5036'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = 'rgba(42,28,16,0.45)'; ctx.fillRect(0, y, 256, 4);
      ctx.fillStyle = 'rgba(165,134,96,0.28)'; ctx.fillRect(0, y + 4, 256, 3);
    }
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(30,20,10,0.22)' : 'rgba(190,158,118,0.18)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 6, 8 + Math.random() * 18);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
    cache.bark = tex; return tex;
  }

  function getBambooTexture() {
    if (cache.bamboo) return cache.bamboo;
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    for (let x = 0; x < 256; x += 32) {
      const g = ctx.createLinearGradient(x, 0, x + 32, 0);
      g.addColorStop(0, '#4f7332'); g.addColorStop(0.35, '#89b359'); g.addColorStop(0.75, '#6b9440'); g.addColorStop(1, '#3b5922');
      ctx.fillStyle = g; ctx.fillRect(x, 0, 32, 256);
      ctx.fillStyle = 'rgba(20,32,12,0.38)'; ctx.fillRect(x + 30, 0, 2, 256);
    }
    for (let y = 42; y < 256; y += 64) {
      ctx.fillStyle = '#dce8a8'; ctx.fillRect(0, y, 256, 4);
      ctx.fillStyle = 'rgba(30,45,15,0.45)'; ctx.fillRect(0, y + 4, 256, 3);
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    cache.bamboo = tex; return tex;
  }

  function getThatchTexture() {
    if (cache.thatch) return cache.thatch;
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#736538'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 20) { ctx.fillStyle = 'rgba(32,26,12,0.28)'; ctx.fillRect(0, y, 256, 4); }
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 256, y = Math.random() * 256;
      ctx.strokeStyle = i % 3 === 0 ? '#a89658' : (i % 3 === 1 ? '#576b30' : '#4a3d1f');
      ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 6, y + 14 + Math.random() * 14); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    cache.thatch = tex; return tex;
  }

  /** Rock textures: 'granite' light grey with black, white and pink grains; 'basalt' near-black with small
   *  gas bubbles; 'flint' purplish grey with pale curved (conchoidal) fracture rings. */
  function getStoneTexture(kind = 'granite') {
    const key = 'stone_' + kind;
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d'), R = Math.random, dot = (col, r) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(R() * 256, R() * 256, r, 0, Math.PI * 2); ctx.fill(); };
    if (kind === 'basalt') {
      ctx.fillStyle = '#2a2a2c'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 500; i++) { const v = 30 + Math.floor(R() * 26); dot(`rgba(${v},${v},${v + 3},0.5)`, 2 + R() * 7); }
      for (let i = 0; i < 260; i++) dot('rgba(10,10,12,0.8)', 0.8 + R() * 1.6);   // vesicles
    } else if (kind === 'flint') {
      ctx.fillStyle = '#6e5a82'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 120; i++) { const v = R(); dot(`rgba(${110 + v * 60},${90 + v * 40},${140 + v * 50},0.35)`, 4 + R() * 14); }
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 18; i++) {
        const x = R() * 256, y = R() * 256;
        for (let k = 1; k < 5; k++) { ctx.strokeStyle = `rgba(215,200,235,${0.35 - k * 0.06})`; ctx.beginPath(); ctx.arc(x, y, k * 6, R() * 3, R() * 3 + 2.2); ctx.stroke(); }
      }
    } else {
      ctx.fillStyle = '#9a9a94'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 700; i++) { const v = 130 + Math.floor(R() * 50); dot(`rgba(${v},${v},${v - 4},0.4)`, 1.5 + R() * 6); }
      for (let i = 0; i < 700; i++) dot(R() < 0.45 ? 'rgba(60,60,64,0.45)' : (R() < 0.6 ? 'rgba(235,233,226,0.6)' : 'rgba(200,155,145,0.5)'), 0.6 + R() * 1.2);
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    cache[key] = tex; return tex;
  }

  function getWoodTexture() {
    if (cache.wood) return cache.wood;
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#826441'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(46,32,16,0.25)' : 'rgba(176,142,98,0.16)';
      ctx.fillRect(0, y, 256, 2);
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    cache.wood = tex; return tex;
  }

  function getSoilTexture(wet) {
    const key = wet ? 'soil_wet' : 'soil_dry';
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = wet ? '#2f1e11' : '#63482d'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = wet ? 'rgba(18,10,4,0.35)' : 'rgba(130,98,66,0.28)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 5, 3 + Math.random() * 5);
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    cache[key] = tex; return tex;
  }

  /** Banana leaf: long flat paddle, pale midrib, fine parallel side veins, a few wind tears along the edges. */
  /* ---------- Natural foliage textures: many small leaves instead of big flat blobs ---------- */
  function shadeHex(hex, f) {   // f < 1 darker, f > 1 lighter
    const n = parseInt(hex.replace('#', ''), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const k = v => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
    return `rgb(${k(r)},${k(g)},${k(b)})`;
  }
  function drawLeaf(ctx, x, y, len, wid, ang, col, vein) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.42, -wid, len, 0); ctx.quadraticCurveTo(len * 0.42, wid, 0, 0); ctx.fill();
    if (vein) { ctx.strokeStyle = 'rgba(240,250,210,0.22)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(len * 0.88, 0); ctx.stroke(); }
    ctx.restore();
  }
  /** Seamless tile densely covered with leaves, for rounded foliage masses (jungle crowns, bushes). */
  function getFoliageTexture(hex = '#356b30') {
    const key = 'foliage_' + hex; if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const ctx = c.getContext('2d');
    ctx.fillStyle = shadeHex(hex, 0.55); ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 256, y = Math.random() * 256, f = 0.65 + Math.random() * 0.75, len = 12 + Math.random() * 12;
      for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]])   // wrap so the tile repeats without seams
        if (x + dx > -30 && x + dx < 286 && y + dy > -30 && y + dy < 286) drawLeaf(ctx, x + dx, y + dy, len, len * 0.3, Math.random() * 6.28, shadeHex(hex, f), true);
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    cache[key] = tex; return tex;
  }
  /** Coconut palm frond: a long rachis with narrow leaflets on both sides, leaning towards the tip. */
  /** Feather-palm frond; dry = a dead frond fallen to the ground: straw to brown leaflets, some torn off, a grey-brown midrib. */
  function getPalmFrondTexture(dry = false) {
    const key = dry ? 'palmFrondDry' : 'palmFrond';
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const ctx = c.getContext('2d');
    const dryCols = ['#b8955a', '#a67c45', '#c9aa6e', '#8f6a3c', '#bfa060', '#7a5a34'];
    for (let y = 24; y < 500; y += 6) {
      const t = (y - 24) / 476, len = 58 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) + 6;
      [-1, 1].forEach(sd => {
        if (dry && Math.random() < 0.18) return;   // leaflets torn off
        const col = dry ? shadeHex(dryCols[Math.floor(Math.random() * dryCols.length)], 0.85 + Math.random() * 0.3) : shadeHex('#69a84a', 0.85 + Math.random() * 0.4);
        drawLeaf(ctx, 64, y, dry ? len * (0.6 + Math.random() * 0.4) : len, dry ? 3.4 : 4.6, (sd > 0 ? -0.55 : Math.PI + 0.55) + (dry ? (Math.random() - 0.5) * 0.5 : 0), col, true);
      });
    }
    ctx.strokeStyle = dry ? '#8a7356' : '#c9c07a'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(64, 0); ctx.lineTo(64, 512); ctx.stroke();
    const tex = new THREE.CanvasTexture(c); cache[key] = tex; return tex;
  }
  /** Fern frond with small pinnae. */
  function getFernTexture() {
    if (cache.fern) return cache.fern;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const ctx = c.getContext('2d');
    for (let y = 8; y < 250; y += 9) {   // pinnae as solid, slightly lobed strips, so they stay readable at a distance
      const t = (y - 8) / 242, len = 54 * (1 - t) + 8;
      [-1, 1].forEach(sd => {
        const a = sd > 0 ? -0.3 : Math.PI + 0.3;
        drawLeaf(ctx, 64, y, len, 6.5, a, shadeHex('#5d9e45', 0.8 + Math.random() * 0.3), true);
      });
    }
    ctx.strokeStyle = '#3f6b2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(64, 256); ctx.lineTo(64, 4); ctx.stroke();
    const tex = new THREE.CanvasTexture(c); cache.fern = tex; return tex;
  }
  /** Soft flame: white-yellow core fading through orange to transparent. */
  function getFlameTexture() {
    if (cache.flame) return cache.flame;
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 100, 2, 32, 86, 60);
    g.addColorStop(0, 'rgba(255,250,215,1)'); g.addColorStop(0.25, 'rgba(255,205,90,0.95)'); g.addColorStop(0.55, 'rgba(255,120,30,0.6)'); g.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(32, 2); ctx.bezierCurveTo(58, 50, 62, 118, 32, 126); ctx.bezierCurveTo(2, 118, 6, 50, 32, 2); ctx.fill();
    const tex = new THREE.CanvasTexture(c); cache.flame = tex; return tex;
  }

  /** Single leaf textures for herbs and shrubs; the leaf base is at the bottom edge of the image.
   *  kind: 'blade' (grass, rice), 'spiky' (pineapple: toothed edges), 'aloe' (fleshy, pale spots, teeth),
   *  'lance' (pointed oval), 'heart', 'palmate' (cassava), 'trifol' (three rounded leaflets). */
  function getHerbLeafTexture(kind, hex) {
    const key = `herb_${kind}_${hex}`; if (cache[key]) return cache[key];
    const size = { blade: [32, 256], spiky: [48, 256], aloe: [64, 256], lance: [64, 192], heart: [192, 192], palmate: [256, 256], trifol: [128, 128] }[kind];
    const c = document.createElement('canvas'); c.width = size[0]; c.height = size[1];
    const ctx = c.getContext('2d'), W = size[0], H = size[1], R = Math.random;
    const grad = (x0, x1) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, shadeHex(hex, 0.7)); g.addColorStop(0.5, shadeHex(hex, 0.95)); g.addColorStop(1, shadeHex(hex, 0.66)); return g; };
    const vein = (x0, y0, x1, y1, w = 1.2, a = 0.3) => { ctx.strokeStyle = `rgba(235,245,200,${a})`; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
    if (kind === 'blade' || kind === 'spiky' || kind === 'aloe') {
      ctx.fillStyle = grad(0, W); ctx.beginPath(); ctx.moveTo(W * 0.08, H); ctx.quadraticCurveTo(W * 0.02, H * 0.45, W / 2, 0); ctx.quadraticCurveTo(W * 0.98, H * 0.45, W * 0.92, H); ctx.fill();
      if (kind === 'aloe') for (let i = 0; i < 26; i++) { ctx.fillStyle = 'rgba(225,240,220,0.55)'; ctx.beginPath(); ctx.ellipse(W * (0.3 + R() * 0.4), H * (0.25 + R() * 0.7), 2.5, 1.5, 0, 0, 6.3); ctx.fill(); }
      if (kind !== 'blade') {   // small teeth along the edges
        ctx.fillStyle = kind === 'aloe' ? '#e6e0b0' : shadeHex(hex, 0.6);
        for (let y = H * 0.15; y < H * 0.95; y += 12) { const hw = (W / 2) * (0.25 + 0.75 * (y / H)) * 0.92; [-1, 1].forEach(sd => { ctx.beginPath(); ctx.moveTo(W / 2 + sd * hw, y); ctx.lineTo(W / 2 + sd * (hw + 4), y - 5); ctx.lineTo(W / 2 + sd * hw, y - 4); ctx.fill(); }); }
      }
      vein(W / 2, H, W / 2, 6, kind === 'blade' ? 1 : 1.6, 0.35);
    } else if (kind === 'lance') {
      ctx.fillStyle = grad(0, W); ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.bezierCurveTo(W * 1.02, H * 0.7, W * 0.85, H * 0.2, W / 2, 2); ctx.bezierCurveTo(W * 0.15, H * 0.2, -W * 0.02, H * 0.7, W / 2, H); ctx.fill();
      vein(W / 2, H, W / 2, 6, 1.6, 0.4); for (let y = H * 0.85; y > H * 0.15; y -= 16) { vein(W / 2, y, W * 0.15, y - 18, 0.8, 0.22); vein(W / 2, y, W * 0.85, y - 18, 0.8, 0.22); }
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(W * 0.38, H * 0.45, W * 0.1, H * 0.25, 0, 0, 6.3); ctx.fill();   // glossy shine
    } else if (kind === 'heart') {
      ctx.fillStyle = grad(0, W); ctx.beginPath();
      ctx.moveTo(W / 2, H * 0.78); ctx.bezierCurveTo(W * 0.2, H * 1.02, -W * 0.05, H * 0.62, W * 0.12, H * 0.38);
      ctx.bezierCurveTo(W * 0.25, H * 0.12, W * 0.45, H * 0.06, W / 2, 0); ctx.bezierCurveTo(W * 0.55, H * 0.06, W * 0.75, H * 0.12, W * 0.88, H * 0.38);
      ctx.bezierCurveTo(W * 1.05, H * 0.62, W * 0.8, H * 1.02, W / 2, H * 0.78); ctx.fill();
      vein(W / 2, H * 0.78, W / 2, 8, 1.8, 0.4); for (let k = 0; k < 4; k++) { vein(W / 2, H * 0.7, W * (0.15 + k * 0.03), H * (0.6 - k * 0.12), 1, 0.25); vein(W / 2, H * 0.7, W * (0.85 - k * 0.03), H * (0.6 - k * 0.12), 1, 0.25); }
    } else if (kind === 'palmate') {
      for (let k = 0; k < 7; k++) {   // narrow lobes fanning out from the leaf base
        const a = -Math.PI / 2 + (k - 3) * 0.42, L = (k === 3 ? 0.9 : 0.8 - Math.abs(k - 3) * 0.08) * H * 0.9;
        ctx.save(); ctx.translate(W / 2, H * 0.92); ctx.rotate(a + Math.PI / 2); ctx.fillStyle = shadeHex(hex, 0.85 + R() * 0.3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.12, -L * 0.5, 0, -L); ctx.quadraticCurveTo(-L * 0.12, -L * 0.5, 0, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(240,220,200,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -L * 0.95); ctx.stroke(); ctx.restore();
      }
    } else {   // trifol
      [[-0.55, 0.62], [0, 0.42], [0.55, 0.62]].forEach(([dx, cy]) => {
        ctx.fillStyle = shadeHex(hex, 0.9 + R() * 0.25); ctx.beginPath(); ctx.ellipse(W / 2 + dx * W * 0.32, H * cy, W * 0.18, H * 0.26, dx * 0.9, 0, 6.3); ctx.fill();
        vein(W / 2, H * 0.95, W / 2 + dx * W * 0.4, H * (cy - 0.2), 1, 0.3);
      });
    }
    const tex = new THREE.CanvasTexture(c); cache[key] = tex; return tex;
  }

  /** Rainforest bark: grey-brown with vertical fissures and pale lichen and moss patches. */
  function getJungleBarkTexture() {
    if (cache.jbark) return cache.jbark;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const ctx = c.getContext('2d'), R = Math.random;
    ctx.fillStyle = '#6f665a'; ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 70; i++) { const x = R() * 128; ctx.strokeStyle = `rgba(40,34,28,${0.25 + R() * 0.35})`; ctx.lineWidth = 1 + R() * 2.5; ctx.beginPath(); ctx.moveTo(x, 0); for (let y = 0; y <= 256; y += 32) ctx.lineTo(x + Math.sin(y * 0.05 + i) * 3, y); ctx.stroke(); }
    for (let i = 0; i < 40; i++) { ctx.fillStyle = R() < 0.6 ? `rgba(196,200,170,${0.25 + R() * 0.3})` : `rgba(90,130,60,${0.3 + R() * 0.3})`; ctx.beginPath(); ctx.ellipse(R() * 128, R() * 256, 4 + R() * 10, 3 + R() * 7, R() * 3, 0, 6.3); ctx.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 5);
    cache.jbark = tex; return tex;
  }
  /** Tortoise shell: domed scutes with growth rings. */
  function getShellTexture() {
    if (cache.shell) return cache.shell;
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const ctx = c.getContext('2d');
    ctx.fillStyle = '#2a241a'; ctx.fillRect(0, 0, 256, 128);   // leopard tortoise: cream-yellow scutes blotched and speckled with black
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) {
      const cx = k * 43 + (r % 2) * 21 + 10, cy = 22 + r * 40;
      for (let ring = 4; ring >= 1; ring--) { ctx.fillStyle = ring % 2 ? '#d9c27e' : '#c9ae66'; ctx.beginPath(); for (let h = 0; h < 6; h++) ctx.lineTo(cx + Math.cos(h * 1.047) * ring * 5, cy + Math.sin(h * 1.047) * ring * 4.5); ctx.fill(); }
      ctx.fillStyle = '#1e1a14';
      for (let sp = 0; sp < 7; sp++) { const a = sp * 0.9 + k, d = 4 + (sp % 3) * 5; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 1.6 + (sp % 2), 2.6, a, 0, 6.3); ctx.fill(); }
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; cache.shell = tex; return tex;
  }

  function getBananaLeafTexture() {
    if (cache.bananaLeaf) return cache.bananaLeaf;
    const c = document.createElement('canvas'); c.width = 96; c.height = 384;
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 96, 384);
    const g = ctx.createLinearGradient(0, 0, 96, 0); g.addColorStop(0, '#3f8a34'); g.addColorStop(0.5, '#5cab45'); g.addColorStop(1, '#3a8231');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(48, 6); ctx.bezierCurveTo(94, 30, 94, 330, 52, 382); ctx.lineTo(44, 382); ctx.bezierCurveTo(2, 330, 2, 30, 48, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(30,70,25,0.35)'; ctx.lineWidth = 1;
    for (let y = 24; y < 372; y += 7) { ctx.beginPath(); ctx.moveTo(48, y); ctx.lineTo(6, y - 16); ctx.moveTo(48, y); ctx.lineTo(90, y - 16); ctx.stroke(); }
    ctx.fillStyle = '#c9dc8a'; ctx.fillRect(45, 0, 6, 384);
    ctx.globalCompositeOperation = 'destination-out';   // tears between the side veins, typical of banana leaves
    [[0, 90], [1, 150], [0, 210], [1, 262], [0, 300], [1, 330]].forEach(([side, y]) => {
      ctx.beginPath(); const x0 = side ? 96 : 0, x1 = side ? 58 : 38;
      ctx.moveTo(x0, y - 12); ctx.lineTo(x1, y); ctx.lineTo(x0, y - 9); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#000'; ctx.stroke();
    });
    ctx.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    cache.bananaLeaf = tex; return tex;
  }

  function getCanopyCardTexture(plantDef, depleted = false) {
    const key = `canopy_${plantDef.id}_${depleted ? 'dep' : 'full'}`;
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 256, 256);
    const leafCol = plantDef.color || '#3e7f3c', fruitCol = plantDef.fruitColor || plantDef.accent || '#e8ba4c';

    // a loose, round spray of small leaves: darker and denser inside, lit from above
    const base = /^#[0-9a-f]{6}$/i.test(leafCol) ? leafCol : '#3e7f3c';
    for (let i = 0; i < 260; i++) {
      const r = Math.sqrt(Math.random()) * 104, a = Math.random() * Math.PI * 2;
      const lx = 128 + Math.cos(a) * r, ly = 128 + Math.sin(a) * r * 0.9;
      const light = 0.62 + (1 - ly / 256) * 0.45 + (r / 104) * 0.2 + (Math.random() - 0.5) * 0.25;
      const len = 14 + Math.random() * 12;
      const leafHex = plantDef.id === 'tropical_almond' && Math.random() < 0.14 ? '#c8402a' : base;   // a few old leaves turning red
      drawLeaf(ctx, lx, ly, len, len * (plantDef.id === 'cerbera' ? 0.22 : 0.32), a + (Math.random() - 0.5) * 1.6, shadeHex(leafHex, light), true);
    }
    const id = plantDef.id, noCardFruit = ['bamboo', 'sugarcane', 'banana', 'papaya', 'jackfruit', 'moringa', 'coconut'];
    if (!depleted && !plantDef.noFruit && !noCardFruit.includes(id)) {
      const look = {   // [rx, ry, colours] as seen from below the leaves
        mango: [8, 11, ['#e8892f', '#8fb83c', '#d9542f']], avocado: [7, 11, ['#2f4f25']], guava: [8, 9, ['#c9d46a', '#a9c454']],
        breadfruit: [15, 15, ['#8dbb4e']], soursop: [10, 14, ['#5f9a40']], starfruit: [6, 12, ['#e8d23a']], rambutan: [5, 5, ['#d4283a', '#e8653a']],
        tropical_almond: [6, 10, ['#9ab83c', '#c8402a']], takamaka: [7, 7, ['#7aa83a']], cerbera: [8, 11, ['#6f9a3a', '#b8403a', '#4a1f3a']], thespesia: [9, 8, ['#f2d02e', '#e88aa8']], mangrove: [3, 15, ['#5f7a34', '#6f8a3a']]
      }[id] || [9, 11, [fruitCol]];
      [[84,116],[156,104],[126,158],[98,162],[162,148],[118,86]].forEach(([fx, fy], i) => {
        const cols = look[2];
        if (id === 'rambutan') { for (let k = 0; k < 5; k++) { ctx.fillStyle = cols[k % 2]; ctx.beginPath(); ctx.arc(fx + Math.cos(k * 1.3) * 6, fy + Math.sin(k * 1.3) * 6, 5, 0, Math.PI * 2); ctx.fill(); } return; }
        ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.ellipse(fx, fy, look[0], look[1], 0.15, 0, Math.PI * 2); ctx.fill();
        if (id === 'starfruit') { ctx.strokeStyle = 'rgba(120,100,20,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(fx, fy - look[1]); ctx.lineTo(fx, fy + look[1]); ctx.stroke(); }
        if (id === 'soursop') { ctx.fillStyle = '#2f5a24'; for (let k = 0; k < 6; k++) ctx.fillRect(fx - 6 + (k % 3) * 5, fy - 8 + Math.floor(k / 3) * 9, 1.6, 1.6); }
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.arc(fx - look[0] * 0.3, fy - look[1] * 0.3, Math.max(2, look[0] * 0.25), 0, Math.PI * 2); ctx.fill();
      });
    }
    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    cache[key] = tex; return tex;
  }

  /* ---------- Distinct low-plant silhouettes (bushes, vines, taro) ---------- */
  function pLeaf(ctx, x, y, len, wid, ang, col, rib = true) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -len / 2, wid / 2, len / 2, 0, 0, Math.PI * 2); ctx.fill();
    if (rib) { ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len * 0.92); ctx.stroke(); }
    ctx.restore();
  }
  function pHeart(ctx, x, y, sz, ang, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-sz * 0.15, -sz * 0.25, -sz * 0.95, -sz * 0.1, -sz * 0.72, -sz * 0.62);
    ctx.bezierCurveTo(-sz * 0.5, -sz * 0.98, -sz * 0.15, -sz * 1.1, 0, -sz * 1.32);
    ctx.bezierCurveTo(sz * 0.15, -sz * 1.1, sz * 0.5, -sz * 0.98, sz * 0.72, -sz * 0.62);
    ctx.bezierCurveTo(sz * 0.95, -sz * 0.1, sz * 0.15, -sz * 0.25, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -sz * 0.1); ctx.lineTo(0, -sz * 1.2); ctx.stroke();
    ctx.restore();
  }
  function pStem(ctx, pts, col, w) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  function pDot(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, Math.max(1.5, r * 0.3), 0, Math.PI * 2); ctx.fill();
  }
  /** Returns true when this plant has its own drawing. */
  function drawDistinctPlant(ctx, p, dep, leaf, fruit) {
    const dark = '#2f5f2c', k = dep ? 0.7 : 1;
    const flower = (x, y, r, petal, eye, n = 5) => {
      for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n; ctx.fillStyle = petal; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.62, r * 0.42, a, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(x, y, r * 0.36, 0, Math.PI * 2); ctx.fill();
    };
    switch (p.id) {
      case 'cassava': { // tall reddish stems with hand-shaped (palmate) leaves
        [[-34, 78], [0, 52], [34, 84]].forEach(([dx, top]) => {
          const ty = 232 - (232 - top) * k;
          pStem(ctx, [[128 + dx * 0.3, 234], [128 + dx, ty]], '#9c4a3a', 4.5);
          for (let i = 0; i < 7; i++) pLeaf(ctx, 128 + dx, ty, 40 * k, 9, -1.3 + i * 0.43, i % 2 ? leaf : '#5f9e52');
        });
        return true;
      }
      case 'peanuts': { // low sprawling mat of paired oval leaflets with small yellow flowers
        for (let i = 0; i < 9; i++) {
          const x = 70 + i * 14.5, y = 214 - Math.sin(i * 0.9) * 14 - (dep ? 0 : 10);
          pStem(ctx, [[128, 232], [x, y]], '#6e8f3e', 2.5);
          pLeaf(ctx, x, y, 22, 13, -0.6, leaf); pLeaf(ctx, x, y, 22, 13, 0.6, '#79b562');
          if (!dep && i % 2 === 0) flower(x, y - 18, 6, '#f2c430', '#d98b1a', 3);
        }
        return true;
      }
      case 'calamansi': { // dense rounded glossy citrus shrub with many small round fruits
        pStem(ctx, [[128, 236], [128, 190]], '#6b4f33', 7);
        const R = dep ? 46 : 62, cy = dep ? 168 : 148;
        for (let i = 0; i < 34; i++) { const a = i * 2.399, r = R * Math.sqrt(i / 34); pLeaf(ctx, 128 + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8 + 10, 20, 11, a, i % 3 ? '#2f6b34' : '#4f9a48'); }
        if (!dep) for (let i = 0; i < 14; i++) { const a = i * 2.1 + 0.4, r = R * 0.85 * Math.sqrt((i + 1) / 14); pDot(ctx, 128 + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 6.5, i % 3 ? fruit : '#f0a032'); }
        return true;
      }
      case 'chili': { // upright branching herb with narrow leaves and hanging red pods
        pStem(ctx, [[128, 236], [128, 120 + (dep ? 40 : 0)]], '#4e7d35', 5);
        [[-1, 190], [1, 172], [-1, 152], [1, 134]].forEach(([sd, y], i) => {
          if (dep && y < 160) return;
          pStem(ctx, [[128, y + 10], [128 + sd * 46, y - 10]], '#4e7d35', 3);
          pLeaf(ctx, 128 + sd * 46, y - 10, 34, 12, sd * 1.1, leaf); pLeaf(ctx, 128 + sd * 26, y, 28, 10, sd * 0.4 - 0.2, '#5ea24c');
          if (!dep) { ctx.save(); ctx.translate(128 + sd * 34, y - 2); ctx.rotate(sd * 0.25); ctx.fillStyle = i % 2 ? fruit : '#c92a1f'; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(-5, 22, 2, 34); ctx.quadraticCurveTo(6, 18, 4, 0); ctx.fill(); ctx.fillStyle = '#3d6b2a'; ctx.fillRect(-3, -4, 6, 5); ctx.restore(); }
        });
        return true;
      }
      case 'marigold': { // feathery foliage topped by big orange pompom blooms
        for (let i = -6; i <= 6; i++) {
          const x = 128 + i * 10, top = 150 + Math.abs(i) * 4 + (dep ? 30 : 0);
          pStem(ctx, [[128 + i * 3, 234], [x, top]], '#4a7f3a', 3);
          for (let j = 0; j < 4; j++) pLeaf(ctx, x - i * 0.4, top + 14 + j * 16, 18, 6, (j % 2 ? 1 : -1) * 0.9, j % 2 ? leaf : '#5c9a48', false);
        }
        if (!dep) [[96, 138], [128, 122], [160, 140], [112, 160], [146, 158]].forEach(([x, y], i) => {
          for (let r = 17; r > 4; r -= 4) { ctx.fillStyle = r % 8 > 3 ? fruit : '#f7b84a'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = i % 2 ? '#e0761a' : '#f7c34a'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
        });
        return true;
      }
      case 'sisal': { // Sea Hibiscus: woody shrub-tree, big heart-shaped leaves, yellow flowers with dark red eye
        pStem(ctx, [[120, 236], [116, 180], [96, 140]], '#6e5338', 8); pStem(ctx, [[116, 190], [152, 128]], '#6e5338', 6);
        [[80, 150, -0.9], [100, 116, -0.3], [132, 104, 0.2], [166, 122, 0.8], [178, 160, 1.3], [70, 186, -1.4], [150, 160, 0.5], [112, 150, -0.1]].forEach(([x, y, a], i) => {
          if (dep && i % 2) return;
          pHeart(ctx, x, y + 26, 30 * k, a, i % 2 ? leaf : '#3f7a3a');
        });
        if (!dep) [[96, 112], [150, 98], [176, 140], [120, 132]].forEach(([x, y], i) => flower(x, y, 13, i === 2 ? '#f0963a' : fruit, '#8e1f2a'));
        return true;
      }
      case 'sweet_potato': { // ground-trailing vines with heart leaves and a purple tuber peeking out
        for (let i = 0; i < 4; i++) {
          const sd = i % 2 ? 1 : -1, len = (i < 2 ? 92 : 60) * k;
          pStem(ctx, [[128, 228], [128 + sd * len * 0.5, 222 - i * 6], [128 + sd * len, 230 - i * 10]], '#7a5a8a', 3);
          for (let j = 1; j <= 3; j++) pHeart(ctx, 128 + sd * len * j / 3, 226 - i * 8, 18, sd * (0.4 + j * 0.15), j % 2 ? leaf : '#6aaa58');
        }
        if (!dep) { ctx.fillStyle = fruit; ctx.beginPath(); ctx.ellipse(128, 232, 24, 11, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#a2507e'; ctx.beginPath(); ctx.ellipse(122, 229, 9, 4, -0.2, 0, Math.PI * 2); ctx.fill(); }
        return true;
      }
      case 'winged_bean': { // climbing a bamboo pole: three-part leaves and green four-winged pods
        ctx.fillStyle = '#b79a62'; ctx.fillRect(124, 40, 8, 196);
        for (let y = 210; y > (dep ? 140 : 60); y -= 26) {
          const sd = (y / 26) % 2 > 1 ? 1 : -1;
          pStem(ctx, [[128, y], [128 + sd * 26, y - 10]], '#4c8a3e', 3);
          [-0.6, 0, 0.6].forEach(a => pLeaf(ctx, 128 + sd * 26, y - 10, 24, 12, sd * 1.1 + a, a ? leaf : '#62a554'));
          if (!dep && y < 190) { ctx.save(); ctx.translate(128 - sd * 16, y); ctx.fillStyle = fruit; ctx.fillRect(-4, 0, 8, 38); ctx.strokeStyle = '#3f8a3a'; ctx.lineWidth = 1.5; ctx.strokeRect(-5.5, 0, 11, 38); ctx.restore(); }
        }
        return true;
      }
      case 'passionfruit': { // vine over a small trellis: three-lobed leaves, purple round fruits, frilly flower
        ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(70, 236); ctx.lineTo(70, 90); ctx.lineTo(186, 90); ctx.lineTo(186, 236); ctx.stroke();
        pStem(ctx, [[70, 230], [82, 150], [70, 96], [130, 92], [186, 98], [176, 160]], '#4c8a3e', 3);
        [[70, 170], [76, 120], [104, 92], [140, 92], [174, 94], [182, 140], [86, 210]].forEach(([x, y], i) => {
          if (dep && i % 2) return;
          [-0.55, 0, 0.55].forEach(a => pLeaf(ctx, x, y + 14, 24, 13, a + (i % 2 ? 0.3 : -0.3), a ? leaf : '#5c9e4c'));
        });
        if (!dep) {
          [[100, 118], [150, 112], [176, 178]].forEach(([x, y]) => pDot(ctx, x, y, 13, fruit));
          flower(124, 126, 11, '#f2eef7', '#7a3d9e', 10);
        }
        return true;
      }
      case 'taro': { // elephant-ear leaves on long upright stalks
        [[-50, 120, -0.55], [-12, 70, -0.15], [26, 92, 0.25], [56, 140, 0.7]].forEach(([dx, top, a], i) => {
          if (dep && i % 2) return;
          const ty = 236 - (236 - top) * k;
          pStem(ctx, [[128 + dx * 0.2, 236], [128 + dx, ty]], '#6f8f55', 5);
          pHeart(ctx, 128 + dx, ty + 6, 44 * k, Math.PI + a, i % 2 ? leaf : '#2f6a3a');
        });
        if (!dep) { ctx.fillStyle = fruit; ctx.beginPath(); ctx.ellipse(128, 233, 20, 9, 0, 0, Math.PI * 2); ctx.fill(); }
        return true;
      }
    }
    return false;
  }

  function getBotanicalTexture(p, depleted = false) {
    if (!depleted && PS.state.customAssets[p.id]) return PS.state.customAssets[p.id];
    const key = `bot_${p.id}_${depleted ? 'dep' : 'full'}`;
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(128, 238, 54, 13, 0, 0, Math.PI * 2); ctx.fill();
    const leafMain = depleted ? '#4d7345' : (p.color || '#4a8f46'), fruitCol = p.fruitColor || p.accent || '#e6b84c';

    if (p.id === 'dragonfruit') {   // climbing cactus: three-ribbed green stems over a post, magenta fruits with green scales
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(122, 70, 12, 166);
      [[-1, 96], [1, 82], [-1, 140], [1, 128]].forEach(([sd, y], i) => {
        if (depleted && i < 2) return;
        ctx.strokeStyle = i % 2 ? '#5f9a48' : '#4b8a3e'; ctx.lineWidth = 12; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(128, y); ctx.quadraticCurveTo(128 + sd * 50, y - 20, 128 + sd * 70, y + 40); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
      });
      ctx.strokeStyle = '#4b8a3e'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(128, 236); ctx.lineTo(128, 80); ctx.stroke();
      if (!depleted) [[66, 136], [196, 122], [72, 182]].forEach(([x, y]) => {
        ctx.fillStyle = '#e0437a'; ctx.beginPath(); ctx.ellipse(x, y, 15, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8cc43c'; for (let k = 0; k < 6; k++) { const a = k * 1.05; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 14); ctx.lineTo(x + Math.cos(a) * 19, y + Math.sin(a) * 23 - 4); ctx.lineTo(x + Math.cos(a + 0.3) * 12, y + Math.sin(a + 0.3) * 16); ctx.fill(); }
      });
    } else if (p.shape === 'rosette') {
      const scaleY = depleted ? 0.68 : 1.0;
      for (let i = -5; i <= 5; i++) {
        ctx.save(); ctx.translate(128, 226); ctx.rotate(i * 0.25);
        const g = ctx.createLinearGradient(0, 0, 0, -126 * scaleY);
        g.addColorStop(0, '#244e28'); g.addColorStop(1, i % 2 === 0 ? leafMain : '#6dbb75');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(0, -126 * scaleY, 11, 0); ctx.fill();
        ctx.restore();
      }
      if (!depleted && p.id === 'pineapple') {   // one fruit on a short stalk in the middle: diamond pattern, leafy crown
        ctx.fillStyle = '#5e8a3a'; ctx.fillRect(125, 170, 6, 40);
        const g = ctx.createLinearGradient(0, 120, 0, 176); g.addColorStop(0, '#d9b23a'); g.addColorStop(1, '#a8862a');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(128, 148, 20, 28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.ellipse(128, 148, 20, 28, 0, 0, Math.PI * 2); ctx.clip();
        ctx.strokeStyle = 'rgba(90,60,10,0.55)'; ctx.lineWidth = 1.6;
        for (let d = -60; d <= 60; d += 9) { ctx.beginPath(); ctx.moveTo(108 + d, 116); ctx.lineTo(148 + d, 180); ctx.moveTo(148 - d, 116); ctx.lineTo(108 - d, 180); ctx.stroke(); }
        ctx.restore();
        [-0.5, -0.2, 0.1, 0.4].forEach(a => pLeaf(ctx, 128, 122, 30, 7, a, '#4c8a44', false));
      }
    } else if (p.shape === 'grass') {
      const topY = depleted ? 132 : 62;
      for (let i = -8; i <= 8; i++) {
        ctx.strokeStyle = i % 2 === 0 ? leafMain : '#80bd66'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(128 + i * 5.5, 236);
        ctx.quadraticCurveTo(128 + i * 13, 152, 128 + i * 16, topY + Math.abs(i) * 7); ctx.stroke();
        if (!depleted && p.id === 'rice' && Math.abs(i) < 6) {
          ctx.fillStyle = fruitCol; ctx.beginPath(); ctx.ellipse(128 + i * 16, topY + Math.abs(i) * 7, 5, 13, i * 0.1, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (!depleted && p.id === 'ginger') { ctx.fillStyle = fruitCol; ctx.beginPath(); ctx.ellipse(128, 224, 32, 14, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (drawDistinctPlant(ctx, p, depleted, leafMain, fruitCol)) {
      // drawn by drawDistinctPlant
    } else {
      const count = depleted ? 6 : 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2, lx = 128 + Math.cos(a) * (depleted ? 34 : 46), ly = (depleted ? 182 : 160) + Math.sin(a) * 30;
        const g = ctx.createRadialGradient(lx - 10, ly - 10, 4, lx, ly, 38);
        g.addColorStop(0, '#85d173'); g.addColorStop(1, leafMain);
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(lx, ly, 34, 21, a, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(lx - Math.cos(a) * 22, ly - Math.sin(a) * 12); ctx.lineTo(lx + Math.cos(a) * 22, ly + Math.sin(a) * 12); ctx.stroke();
      }
      if (!depleted) {
        [[102,162],[132,148],[156,172],[118,188],[144,184]].forEach(([x, y]) => {
          ctx.fillStyle = fruitCol; ctx.beginPath(); ctx.arc(x, y, p.id === 'marigold' ? 13 : 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.beginPath(); ctx.arc(x - 3, y - 3, 3, 0, Math.PI * 2); ctx.fill();
        });
      }
    }
    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    cache[key] = tex; return tex;
  }

  function getFaunaTexture(f) {
    if (PS.state.customAssets[f.id]) return PS.state.customAssets[f.id];
    const key = `fauna_${f.id}`;
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.beginPath(); ctx.ellipse(128, 224, 54, 14, 0, 0, Math.PI * 2); ctx.fill();

    if (f.id === 'tortoise') {
      const g = ctx.createRadialGradient(116, 166, 10, 124, 192, 54);
      g.addColorStop(0, '#96a862'); g.addColorStop(1, f.color);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(124, 196, 52, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = f.accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(124, 196, 36, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#8fa666'; ctx.beginPath(); ctx.ellipse(184, 182, 19, 13, -0.18, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(88, 196, 16, 22); ctx.fillRect(144, 196, 16, 22);
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(192, 179, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (f.id === 'crab') {
      ctx.fillStyle = f.color; ctx.beginPath(); ctx.ellipse(128, 186, 40, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = f.accent; ctx.lineWidth = 7; ctx.lineCap = 'round';
      [-1, 1].forEach(s => {
        ctx.beginPath(); ctx.moveTo(128 + s * 28, 174); ctx.lineTo(128 + s * 64, 144); ctx.stroke();
        ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(128 + s * 68, 140, 15, 0, Math.PI * 2); ctx.fill();
        for (let l = 0; l < 3; l++) { ctx.beginPath(); ctx.moveTo(128 + s * 32, 188 + l * 6); ctx.lineTo(128 + s * 66, 200 + l * 8); ctx.stroke(); }
      });
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(116, 174, 3.5, 0, Math.PI * 2); ctx.arc(140, 174, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (f.id === 'fish') {
      const g = ctx.createLinearGradient(76, 130, 178, 175); g.addColorStop(0, f.color); g.addColorStop(1, '#267fa3');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(130, 152, 54, 25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(78, 152); ctx.lineTo(44, 122); ctx.lineTo(44, 182); ctx.closePath(); ctx.fill();
      ctx.fillStyle = f.accent; ctx.fillRect(118, 130, 11, 44);
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(162, 146, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = f.color; ctx.beginPath(); ctx.ellipse(126, 188, 48, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = f.color; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(80, 188); ctx.quadraticCurveTo(42, 172, 28, 200); ctx.stroke();
      ctx.fillStyle = f.accent; ctx.beginPath(); ctx.ellipse(176, 180, 19, 13, 0, 0, Math.PI * 2); ctx.fill();
      if (f.id === 'rodent') { ctx.fillStyle = f.accent; ctx.beginPath(); ctx.ellipse(150, 182, 26, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(84, 168, 66, 7); ctx.fillStyle = '#e8b4a6'; ctx.beginPath(); ctx.arc(166, 166, 9, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = f.id === 'rodent' ? '#f6f0e6' : '#111'; ctx.beginPath(); ctx.arc(185, 176, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c); tex.needsUpdate = true;
    cache[key] = tex; return tex;
  }

  function applyCustomDataUrl(id, dataUrl) {
    const img = new Image();
    img.onload = () => {
      const tex = new THREE.Texture(img); tex.needsUpdate = true;
      PS.state.customAssets[id] = tex;
      if (PS.world && PS.world.applyCustomTexture) PS.world.applyCustomTexture(id, tex);
    };
    img.src = dataUrl;
  }

  function resetCustomAsset(id) {
    delete PS.state.customAssets[id];
    PS.state.deleteCustomSprite(id);
    const tex = PS.DATA.PLANTS[id] ? getBotanicalTexture(PS.DATA.PLANTS[id], false) : (PS.DATA.FAUNA[id] ? getFaunaTexture(PS.DATA.FAUNA[id]) : null);
    if (tex && PS.world && PS.world.applyCustomTexture) PS.world.applyCustomTexture(id, tex);
  }

  function probeLocalAssetsFolder() {
    if (location.protocol === 'file:') return;
    const ids = [...Object.keys(PS.DATA.PLANTS), ...Object.keys(PS.DATA.FAUNA)];
    ids.forEach(id => {
      if (PS.state.customAssets[id]) return;
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = () => {
        const tex = new THREE.Texture(img); tex.needsUpdate = true;
        PS.state.customAssets[id] = tex;
        if (PS.world && PS.world.applyCustomTexture) PS.world.applyCustomTexture(id, tex);
      };
      img.onerror = () => {};
      img.src = `./assets/${id}.png`;
    });
  }

  return {
    getTerrainTexture, getBananaLeafTexture, getJungleBarkTexture, getShellTexture, getHerbLeafTexture, getFoliageTexture, getPalmFrondTexture, getFernTexture, getFlameTexture, getBarkTexture, getBambooTexture, getThatchTexture, getStoneTexture, getWoodTexture, getSoilTexture,
    getCanopyCardTexture, getBotanicalTexture, getFaunaTexture, shadeHex,
    applyCustomDataUrl, resetCustomAsset, probeLocalAssetsFolder
  };
})();
