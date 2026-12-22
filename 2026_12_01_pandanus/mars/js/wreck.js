/* Mesa Station — the wreck of the cargo lander: a hull torn off its descent stage, lying on its side with the cargo hatch
   ripped out, the descent stage tipped over beside it, a broken heat shield, crates and debris in churned-up ground.
   All of it is geometry and drawn textures, always the same (own random generator). build() returns the crates. */
window.MS = window.MS || {};

MS.wreck = (function () {
  const U = MS.util, PI = Math.PI, TAU = PI * 2;
  const YAW = 0.5, R0 = 2.6, YC = 1.95;                    // hull: heading, radius, height of the axis
  const HATCH = { x0: -1.0, x1: 2.0, a0: 0.80, a1: 1.86, r: 0.42 };   // opening in the side that faces the crates
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const ring2 = (a, k, o) => U.fbm(Math.cos(a) * k + o, Math.sin(a) * k + o * 1.7, 3);        // noise that closes round a circle

  // ---- geometry helpers
  // a surface P(u, v) as a grid; front side towards dP/du × dP/dv, or away from it with flip
  function surf(P, nu, nv, o) {
    o = o || {}; const pos = [], uv = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = P(i / nu, j / nv); pos.push(p[0], p[1], p[2]); uv.push(p.length > 3 ? p[3] : i / nu, p.length > 3 ? p[4] : j / nv); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1;
      if (o.flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    if (o.closed) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const b = nu * (nv + 1) + j, v = V3(n.getX(j) + n.getX(b), n.getY(j) + n.getY(b), n.getZ(j) + n.getZ(b)).normalize(); n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
    return g;
  }
  const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(...p)));
  const pipe = (pts, r, mat, seg, closed) => { const c = curve(pts); c.closed = !!closed; return new THREE.Mesh(new THREE.TubeGeometry(c, seg || Math.max(8, pts.length * 5), r, r > 0.085 ? 16 : r > 0.03 ? 9 : 6, !!closed), mat); };
  const turned = (prof, seg, n) => new THREE.LatheGeometry(new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(n || 20).map(v => new THREE.Vector2(Math.max(1e-4, v.x), v.y)), seg || 48);
  const rbox = (w, h, d, mat, r) => new THREE.Mesh(U.roundedBoxGeo(w, h, d, r == null ? Math.min(0.1, 0.22 * Math.min(w, h, d)) : r, Math.max(w, h, d) > 0.4 ? 3 : 2), mat);
  const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  const ball = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, 32, 22), mat);
  // a ball at the end of a tube, so that no strut ends in a flat cut
  const strut = (g, pts, r, mat) => { g.add(pipe(pts, r, mat)); for (const p of [pts[0], pts[pts.length - 1]]) g.add(at(new THREE.Mesh(new THREE.SphereGeometry(r * 1.25, r > 0.085 ? 16 : 8, r > 0.085 ? 12 : 6), mat), ...p)); };

  // all meshes of a group baked into one per material: a detailed wreck costs only a few draw calls
  function bake(src) {
    src.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(src.matrixWorld).invert(), by = new Map(), out = new THREE.Group();
    src.traverse(m => { if (m.isMesh) { if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(m); } });
    by.forEach((list, mat) => {
      const P = [], N = [], T = [];
      for (const m of list) {
        const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        P.push(g.attributes.position.array); N.push(g.attributes.normal.array); T.push(g.attributes.uv.array);
      }
      const join = l => { const a = new Float32Array(l.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of l) { a.set(x, k); k += x.length; } return a; };
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(join(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(join(N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(join(T), 2));
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = !mat.small; mesh.receiveShadow = true; out.add(mesh);     // cables, labels and linings cast no shadow of their own
    });
    out.position.copy(src.position); out.quaternion.copy(src.quaternion); out.scale.copy(src.scale);
    return out;
  }

  // ---- textures
  const canvas = (w, h, fill) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (fill) { g.fillStyle = fill; g.fillRect(0, 0, w, h); } return g; };
  function texture(g, repeat) { const t = new THREE.CanvasTexture(g.canvas); t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  // soft irregular stains: dust, soot
  function stains(g, R, n, w, h, rgb, a0, r0, r1, where) {
    for (let i = 0; i < n; i++) { const [x, y] = where ? where() : [R() * w, R() * h], r = r0 + R() * (r1 - r0), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a0 * (0.4 + 0.6 * R())})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  }
  // Hull texture: across = along the hull (nose at the left, 30 % of the width), down = round the hull from the top line
  const W = 2048, HH = 4096, NOSE = 0.3, LEN = 6.9;
  const px = x => (NOSE + (1 - NOSE) * (x + 3) / LEN) * W, py = a => a / TAU * HH;
  function hatchPath(g, grow) {
    const x0 = px(HATCH.x0) - grow, x1 = px(HATCH.x1) + grow, y0 = py(HATCH.a0) - grow, y1 = py(HATCH.a1) + grow, r = 90 + grow;
    g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x1, y0, x1, y1, r); g.arcTo(x1, y1, x0, y1, r); g.arcTo(x0, y1, x0, y0, r); g.arcTo(x0, y0, x1, y0, r); g.closePath();
  }
  function hullTextures() {
    const g = canvas(W, HH, '#dedad1'), b = canvas(W, HH, '#808080'), R = U.rng(5521);
    const xs = [0, 0.13 * W, NOSE * W]; for (let x = -3; x < 4; x += 1.15) xs.push(px(x + 1.15));
    const rows = 14, rh = HH / rows;
    // panels: each a slightly different white, a few replaced by grey or by bare metal
    for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < rows; k++) {
      const q = R(), t = q < 0.07 ? [150, 148, 144] : q < 0.13 ? [186, 176, 158] : [216 + R() * 16, 212 + R() * 16, 202 + R() * 16];
      g.fillStyle = `rgb(${t.map(Math.round)})`; g.fillRect(xs[i], k * rh, xs[i + 1] - xs[i], rh);
      const v = 122 + R() * 14; b.fillStyle = `rgb(${v},${v},${v})`; b.fillRect(xs[i], k * rh, xs[i + 1] - xs[i], rh);
    }
    // coloured band round the hull and black insulation next to the break
    g.fillStyle = '#b4462c'; g.fillRect(px(-2.75), 0, 58, HH); g.fillStyle = '#2f3b46'; g.fillRect(px(-2.75) + 66, 0, 16, HH);
    for (let y = 0; y < HH; y += 64) for (let x = px(3.0); x < W; x += 64) { const v = 38 + R() * 22; g.fillStyle = `rgb(${v + 6},${v + 2},${v})`; g.fillRect(x + 2, y + 2, 60, 60); b.fillStyle = '#9a9a9a'; b.fillRect(x + 3, y + 3, 58, 58); b.fillStyle = '#505050'; b.fillRect(x, y, 3, 64); b.fillRect(x, y, 64, 3); }
    // seams, rivets, small access covers
    const line = (x0, y0, x1, y1) => { g.strokeStyle = 'rgba(62,56,50,0.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(255,252,244,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0 + 3, y0 + 3); g.lineTo(x1 + 3, y1 + 3); g.stroke(); b.strokeStyle = '#303030'; b.lineWidth = 5; b.beginPath(); b.moveTo(x0, y0); b.lineTo(x1, y1); b.stroke(); };
    const rivet = (x, y) => { g.fillStyle = 'rgba(70,64,58,0.55)'; g.beginPath(); g.arc(x + 1, y + 1, 3.6, 0, 7); g.fill(); g.fillStyle = 'rgba(238,234,226,0.9)'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); b.fillStyle = '#d8d8d8'; b.beginPath(); b.arc(x, y, 3.4, 0, 7); b.fill(); };
    for (const x of xs) line(x, 0, x, HH);
    for (let k = 0; k < rows; k++) line(0.13 * W, k * rh, px(3.0), k * rh);
    for (const x of xs) if (x > 0 && x < px(3.0)) for (let y = 10; y < HH; y += 24) { rivet(x - 11, y); rivet(x + 12, y); }
    for (let k = 0; k < rows; k++) for (let x = 0.13 * W + 24; x < px(2.9); x += 24) { rivet(x, k * rh - 11); rivet(x, k * rh + 12); }
    for (let i = 0; i < 16; i++) {
      const x = px(-2.2 + R() * 4.8), y = R() * HH, w = 50 + R() * 60, h = 40 + R() * 50;
      g.fillStyle = 'rgba(188,184,176,0.9)'; g.strokeStyle = 'rgba(70,64,58,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 14, y); g.arcTo(x + w, y, x + w, y + h, 14); g.arcTo(x + w, y + h, x, y + h, 14); g.arcTo(x, y + h, x, y, 14); g.arcTo(x, y, x + w, y, 14); g.closePath(); g.fill(); g.stroke();
      b.strokeStyle = '#2c2c2c'; b.lineWidth = 4; b.strokeRect(x, y, w, h); for (const [i1, j1] of [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]]) rivet(x + i1, y + j1);
    }
    // lettering: upright on both sides of the lying hull
    const word = (s, x, a, size, turn, col) => { g.save(); g.translate(px(x), py(a)); if (turn) g.rotate(PI); g.fillStyle = col || '#2b2927'; g.font = `bold ${size}px Segoe UI, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0); g.restore(); };
    word('MERIDIAN CARGO', 0.1, 0.56, 88, false); word('MERIDIAN CARGO', 0.0, TAU - 1.12, 100, true); word('RETURN VEHICLE · PLANT SPARES', 0.0, TAU - 0.92, 38, true, '#5a544c');
    word('CARGO HATCH', 0.5, 2.04, 44, false, '#8f2f1c'); word('▲ LIFT HERE', -1.72, 1.3, 38, false, '#8f2f1c'); word('▲ LIFT HERE', 2.45, TAU - 1.5, 38, true, '#8f2f1c');
    // warning stripes round the hatch
    g.save(); hatchPath(g, 34); g.clip(); g.fillStyle = '#d8a32a'; g.fillRect(px(HATCH.x0) - 40, py(HATCH.a0) - 40, px(HATCH.x1) - px(HATCH.x0) + 80, py(HATCH.a1) - py(HATCH.a0) + 80); g.fillStyle = '#2b2925';
    for (let i = -20; i < 60; i++) { const x = px(HATCH.x0) - 60 + i * 52; g.beginPath(); g.moveTo(x, py(HATCH.a0) - 60); g.lineTo(x + 26, py(HATCH.a0) - 60); g.lineTo(x + 26 - 800, py(HATCH.a0) + 740); g.lineTo(x - 800, py(HATCH.a0) + 740); g.fill(); } g.restore();
    // scratches where the hull slid, soot from the break, red dust from the ground and in a thin veil on top
    for (let i = 0; i < 900; i++) { const x = R() * W, y = R() < 0.6 ? HH * (0.32 + R() * 0.36) : R() * HH, l = 20 + Math.pow(R(), 3) * 420; g.strokeStyle = R() < 0.55 ? `rgba(92,84,76,${0.12 + R() * 0.35})` : `rgba(250,248,242,${0.1 + R() * 0.35})`; g.lineWidth = 0.8 + R() * 2.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (R() - 0.5) * 20, x + l, y + (R() - 0.5) * 34); g.stroke(); }
    const so = g.createLinearGradient(px(1.5), 0, W, 0); so.addColorStop(0, 'rgba(34,27,23,0)'); so.addColorStop(1, 'rgba(34,27,23,0.62)'); g.fillStyle = so; g.fillRect(px(1.5), 0, W, HH);
    for (let i = 0; i < 240; i++) { const y = R() * HH, l = 200 + R() * 800, w = 6 + R() * 46, q = g.createLinearGradient(W, 0, W - l, 0); q.addColorStop(0, `rgba(30,24,21,${0.2 + R() * 0.4})`); q.addColorStop(1, 'rgba(30,24,21,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(W, y - w); g.quadraticCurveTo(W - l * 0.6, y - w * 0.5, W - l, y); g.quadraticCurveTo(W - l * 0.6, y + w * 0.5, W, y + w); g.fill(); }
    stains(g, R, 420, W, HH, '158,92,56', 0.42, 30, 190, () => [R() * W, HH * (0.5 + (R() + R() - 1) * 0.30)]);
    stains(g, R, 160, W, HH, '176,116,80', 0.2, 40, 260, () => { const y = (R() + R() - 1) * 0.13 * HH; return [R() * W, y < 0 ? y + HH : y]; });
    for (const c of [g, b]) { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; hatchPath(c, 0); c.fill(); c.restore(); }
    // inside: quilted insulation, pale grey-gold, sooty towards the break
    const n = canvas(W / 2, HH / 2, '#a89f8c'), nb = canvas(W / 2, HH / 2, '#707070');
    for (let y = 0; y < HH / 2; y += 64) for (let x = 0; x < W / 2; x += 64) {
      const v = 0.86 + R() * 0.22; n.fillStyle = `rgb(${168 * v | 0},${157 * v | 0},${136 * v | 0})`; n.fillRect(x, y, 64, 64);
      const q = nb.createRadialGradient(x + 32, y + 32, 4, x + 32, y + 32, 44); q.addColorStop(0, '#e0e0e0'); q.addColorStop(1, '#383838'); nb.fillStyle = q; nb.fillRect(x, y, 64, 64);
      n.strokeStyle = 'rgba(66,58,48,0.6)'; n.lineWidth = 2; n.strokeRect(x, y, 64, 64); n.fillStyle = 'rgba(48,42,36,0.8)'; n.beginPath(); n.arc(x, y, 4, 0, 7); n.fill();
    }
    const si = n.createLinearGradient(W * 0.28, 0, W / 2, 0); si.addColorStop(0, 'rgba(28,22,19,0)'); si.addColorStop(1, 'rgba(28,22,19,0.7)'); n.fillStyle = si; n.fillRect(0, 0, W / 2, HH / 2);
    stains(n, R, 160, W / 2, HH / 2, '30,24,20', 0.35, 20, 120); stains(n, R, 200, W / 2, HH / 2, '150,88,54', 0.4, 20, 130, () => [R() * W / 2, HH / 2 * (0.5 + (R() + R() - 1) * 0.22)]);
    n.save(); n.globalCompositeOperation = 'destination-out'; n.fillStyle = '#000'; n.scale(0.5, 0.5); hatchPath(n, 0); n.fill(); n.restore();
    return { map: texture(g), bump: texture(b), inner: texture(n), innerBump: texture(nb) };
  }
  function foilTextures(rgb, seed) {                        // crinkled insulation foil: many small facets
    const g = canvas(512, 512, `rgb(${rgb})`), b = canvas(512, 512, '#808080'), R = U.rng(seed);
    for (let i = 0; i < 1500; i++) {
      const x = R() * 512, y = R() * 512, r = 10 + R() * 38, a = R() * TAU, k = 0.62 + R() * 0.62, v = R() * 255 | 0, P = [0, 1, 2].map(j => [Math.cos(a + j * 2.1) * r * (0.5 + R()), Math.sin(a + j * 2.1) * r * (0.5 + R())]);
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { if (x + ox < -80 || x + ox > 592 || y + oy < -80 || y + oy > 592) continue; for (const [c, f] of [[g, `rgba(${rgb.map(q => Math.min(255, q * k | 0))},0.55)`], [b, `rgba(${v},${v},${v},0.5)`]]) { c.fillStyle = f; c.beginPath(); P.forEach(([p, q], j) => c[j ? 'lineTo' : 'moveTo'](x + ox + p, y + oy + q)); c.fill(); } }
    }
    return { map: texture(g, true), bump: texture(b, true) };
  }
  function shieldTexture() {                                // ablative tiles, charred, with streaks from the centre outwards; across = round, down = out
    const g = canvas(4096, 1024, '#4a3527'), b = canvas(4096, 1024, '#2c2c2c'), R = U.rng(909);
    const rows = 11, rh = 1024 / rows;
    for (let k = 0; k < rows; k++) { const n = [6, 12, 18, 24, 32, 40, 48, 54, 60, 66, 72][k], w = 4096 / n, off = k % 2 ? w / 2 : 0; for (let i = -1; i <= n; i++) { const v = 0.72 + R() * 0.5, x = i * w + off; g.fillStyle = `rgb(${92 * v | 0},${64 * v | 0},${45 * v | 0})`; g.fillRect(x + 3 + n * 0.02, (rows - 1 - k) * rh + 3, w - 6, rh - 6); const q = 150 + R() * 60 | 0; b.fillStyle = `rgb(${q},${q},${q})`; b.fillRect(x + 5, (rows - 1 - k) * rh + 5, w - 10, rh - 10); } }
    for (let i = 0; i < 520; i++) { const x = R() * 4096, w = 5 + R() * 34, q = g.createLinearGradient(0, 1024, 0, 0), a = 0.15 + R() * 0.4, c = R() < 0.7 ? '24,17,13' : '172,142,116'; q.addColorStop(0, `rgba(${c},0)`); q.addColorStop(0.3 + R() * 0.3, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},${a * 0.3})`); g.fillStyle = q; g.fillRect(x, 0, w, 1024); }
    for (let i = 0; i < 1500; i++) { const x = R() * 4096, y = R() * 1024, r = 2 + R() * 9; g.fillStyle = 'rgba(20,14,11,0.6)'; g.beginPath(); g.ellipse(x, y, r, r * 1.5, 0, 0, 7); g.fill(); b.fillStyle = 'rgba(20,20,20,0.8)'; b.beginPath(); b.ellipse(x, y, r, r * 1.5, 0, 0, 7); b.fill(); }
    return { map: texture(g), bump: texture(b) };
  }
  function crateTexture(n) {                                // label on a crate
    const g = canvas(512, 256, '#ece7da'); g.strokeStyle = '#2b2925'; g.lineWidth = 8; g.strokeRect(12, 12, 488, 232);
    g.fillStyle = '#b4462c'; g.fillRect(16, 16, 480, 54); g.fillStyle = '#f6f1e6'; g.font = 'bold 40px Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MERIDIAN CARGO', 256, 45);
    g.fillStyle = '#26231f'; g.font = 'bold 104px Segoe UI, Arial'; g.fillText(String(n).padStart(2, '0'), 120, 158); g.font = 'bold 34px Segoe UI, Arial'; g.fillText('HANDLE', 350, 128); g.fillText('WITH CARE', 350, 172); g.font = '24px Segoe UI, Arial'; g.fillText('▲ THIS SIDE UP', 350, 214);
    stains(g, U.rng(n + 70), 26, 512, 256, '150,88,54', 0.45, 20, 90); return texture(g);
  }

  // ---- the hull
  // distance of the torn edge from the nose, and the shape of the skin: dents, buckles, sheets bent at the break
  const tearX = a => 3.86 - 1.15 * ring2(a, 1.6, 7) - 0.62 * Math.pow(Math.abs(Math.sin(a * 5.5 + 2.2 * ring2(a, 1.1, 3))), 0.7) - 0.3 * U.vnoise(Math.cos(a) * 14 + 40, Math.sin(a) * 14 + 40);
  const DENTS = [[0.35, 2.5, 0.42, 0.75], [5.35, 0.9, 0.34, 0.9], [5.9, -1.9, 0.24, 0.7], [2.5, -2.2, 0.3, 0.8], [4.7, 2.7, 0.4, 0.8], [0.15, -3.6, 0.2, 0.7]];
  function skin(a, v, inset) {
    let x, r; const e = tearX(a);
    if (v < NOSE) { const f = v / NOSE * PI / 2; x = -3 - 1.55 * Math.cos(f); r = R0 * Math.pow(Math.sin(f), 0.86); } else { x = U.lerp(-3, e, (v - NOSE) / (1 - NOSE)); r = R0; }
    const near = U.smooth(1.5, 0, e - x), k = v < 0.05 ? 0 : 1;
    r += near * near * (ring2(a, 3.4, 21) - 0.44) * 1.75 + k * near * 0.10 * Math.sin(a * 23 + 4 * ring2(a, 2, 5));        // bent and wrinkled sheet
    r += k * 0.05 * (U.fbm(x * 1.4 + 30, a * 2.6 + (a > PI ? -TAU * 2.6 * U.smooth(5.2, TAU, a) : 0) + 9, 2) - 0.5) * U.smooth(TAU, 5.8, a) * U.smooth(0, 0.4, a);
    for (const [da, dx, dep, s] of DENTS) { let d = Math.abs(a - da); d = Math.min(d, TAU - d) * R0; const q = (d * d + (x - dx) * (x - dx)) / (s * s); if (q < 6) r -= dep * Math.exp(-q) * (1 + 0.18 * Math.cos(Math.sqrt(q) * 7)); }
    r = Math.max(0, r - (inset || 0) * (v < 0.02 ? v / 0.02 : 1));
    return [x + (inset || 0) * (v < NOSE ? 0.8 : 0), r * Math.cos(a), r * Math.sin(a), NOSE < v ? NOSE + (1 - NOSE) * (x + 3) / LEN : v, 1 - a / TAU];
  }
  const onHull = (x, a, inset) => { const e = tearX(a), v = NOSE + (1 - NOSE) * (x + 3) / (e + 3); const p = skin(a, Math.min(1, v), inset); return V3(p[0], p[1], p[2]); };
  const inHatch = (a, m) => a > HATCH.a0 - m && a < HATCH.a1 + m;

  function hull(M) {
    const g = new THREE.Group(), R = U.rng(314);
    g.add(new THREE.Mesh(surf((u, v) => skin(u * TAU, v, 0), 240, 90, { closed: true }), M.hull));
    g.add(new THREE.Mesh(surf((u, v) => skin(u * TAU, v, 0.13), 240, 40, { closed: true, flip: true }), M.inner));
    g.add(new THREE.Mesh(surf((u, v) => skin(u * TAU, 1, v * 0.13), 240, 1, { closed: true, flip: false }), M.edge));        // thickness of the wall at the break
    // hatch frame: rounded rectangle laid on the curved skin
    const fr = [], cx = (HATCH.x0 + HATCH.x1) / 2, ca = (HATCH.a0 + HATCH.a1) / 2, hx = (HATCH.x1 - HATCH.x0) / 2, ha = (HATCH.a1 - HATCH.a0) / 2 * R0;
    for (let i = 0; i < 72; i++) { const t = i / 72 * TAU, c = Math.cos(t), s = Math.sin(t), n = 7, k = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n); fr.push(onHull(cx + c * k * hx, ca + s * k * ha / R0, 0.05)); }
    g.add(pipe(fr, 0.095, M.metal, 288, true));
    for (const x of [-0.35, 1.35]) { const p = onHull(x, HATCH.a0, -0.05); const h = rbox(0.34, 0.12, 0.2, M.dark); h.position.copy(p); h.rotation.x = HATCH.a0 - PI / 2; g.add(h); }                                  // torn hinges
    // ribs and stringers; at the break they stick out, bent
    for (const x of [-2.5, -1.25, 0.5, 2.2]) { const hole = x > HATCH.x0 - 0.1 && x < HATCH.x1 + 0.1, a0 = hole ? HATCH.a1 + 0.06 : 0, a1 = hole ? HATCH.a0 - 0.06 + TAU : TAU, P = []; for (let i = 0; i < (hole ? 61 : 60); i++) P.push(onHull(Math.min(x, tearX((a0 + (a1 - a0) * i / 60) % TAU) - 0.05), (a0 + (a1 - a0) * i / 60) % TAU, 0.23)); g.add(pipe(P, 0.075, M.metal, 110, !hole)); }
    { const P = []; for (let i = 0; i <= 40; i++) { const a = 3.0 + 3.1 * i / 40; const s = 0.35 * Math.sin(i / 40 * PI * 2.2); P.push(V3(3.35 + s, (R0 - 0.3) * Math.cos(a) * (1 - 0.06 * Math.sin(i * 0.5)), (R0 - 0.3) * Math.sin(a))); } strut(g, P.map(p => p.toArray()), 0.075, M.metal); }          // a rib that lost its skin
    for (let i = 0; i < 18; i++) {
      const a = (i + 0.5) / 18 * TAU, e = tearX(a), out = 0.15 + R() * 0.85, b = (R() - 0.35) * 0.9, c = (R() - 0.5) * 0.7, P = [];
      if (inHatch(a, 0.12)) continue;
      for (let x = -2.9; x < e - 0.5; x += 0.7) P.push(onHull(x, a, 0.17).toArray());
      const p = onHull(e - 0.35, a, 0.17); P.push(p.toArray()); P.push([e + out * 0.5, p.y + Math.cos(a) * b * 0.35, p.z + Math.sin(a) * b * 0.35 + c * 0.2], [e + out, p.y + Math.cos(a) * b, p.z + Math.sin(a) * b + c]);
      strut(g, P, 0.034, M.metal);
    }
    // inside: bulkhead with a round door, a deck, a rack with strapped bags, pipes along the ceiling, loose cables
    const bh = new THREE.Mesh(turned([[0.001, 0.16], [0.9, 0.13], [1.8, 0.03], [2.36, -0.14]], 64, 24), M.panel); bh.rotation.z = -PI / 2; bh.position.x = -2.85; g.add(bh);
    { const t = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.075, 14, 56), M.metal); t.rotation.y = PI / 2; at(t, -2.68, 0.15, 0); g.add(t); const w = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 10, 36), M.dark); w.rotation.y = PI / 2; at(w, -2.55, 0.15, 0); g.add(w); for (let i = 0; i < 3; i++) { const s = pipe([[-2.55, 0.15 - 0.24 * Math.cos(i * 1.05), -0.24 * Math.sin(i * 1.05)], [-2.55, 0.15 + 0.24 * Math.cos(i * 1.05), 0.24 * Math.sin(i * 1.05)]], 0.02, M.dark); g.add(s); } }
    g.add(at(rbox(5.2, 0.12, 3.7, M.panel, 0.05), -0.25, -1.45, 0)); for (let i = 0; i < 9; i++) g.add(at(rbox(0.07, 0.05, 3.5, M.metal, 0.02), -2.6 + i * 0.6, -1.37, 0));
    for (const x of [-2.3, -0.7, 0.9]) for (const z of [-1.75, -1.0]) strut(g, [[x, -1.4, z], [x, 0, z], [x, 1.15, z]], 0.035, M.metal);
    for (const y of [-0.65, 0.2, 1.05]) g.add(at(rbox(3.4, 0.05, 0.85, M.metal, 0.02), -0.7, y, -1.38));
    for (const [x, y, w, h, m, t] of [[-1.9, -1.05, 0.75, 0.6, M.cloth, 0.05], [-0.95, -1.08, 0.85, 0.55, M.crate2, 0], [0.1, -1.03, 0.8, 0.62, M.cloth, -0.08], [-1.7, -0.3, 0.9, 0.55, M.crate2, 0.03], [-0.3, -0.32, 1.0, 0.5, M.cloth, 0.12], [-2.0, 0.5, 0.6, 0.48, M.cloth, -0.1], [-0.5, 0.52, 0.8, 0.5, M.crate2, 0.3]]) { const c = rbox(w, h, 0.68, m, 0.13); c.rotation.z = t; g.add(at(c, x, y, -1.36)); const s = rbox(0.07, h + 0.03, 0.71, M.strap, 0.03); s.rotation.z = t; g.add(at(s, x, y, -1.36)); }
    for (const z of [-0.5, -0.32, 0.45]) g.add(pipe([[-2.8, 2.1, z], [-1, 2.12, z], [1.2, 2.08, z], [2.2, 1.95, z * 1.1], [2.9, 1.5 + z * 0.4, z * 1.7]], 0.045, z > 0 ? M.copper : M.metal, 60));
    for (let i = 0; i < 11; i++) { const z = (R() - 0.5) * 2.6, x = 1.6 + R() * 1.3, y = Math.sqrt(5.2 - z * z), l = 0.7 + R() * 1.9, sw = (R() - 0.5) * 0.9; g.add(pipe([[x - 0.9, y - 0.05, z], [x - 0.2, y - 0.25, z], [x + 0.2, y - 0.4 * l, z + sw * 0.3], [x + 0.25 + sw * 0.3, y - l, z + sw]], 0.016 + R() * 0.018, [M.rubber, M.rubber, M.red, M.copper][i % 4], 36)); }
    // outside: lugs, thrusters in a block of four, an antenna dish knocked askew, handrails
    for (const [x, a] of [[-2.2, 0.62], [2.5, 0.62], [-2.2, 5.6]]) { const p = onHull(x, a, -0.05), t = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 12, 28), M.metal); t.position.copy(p); t.rotation.x = -a; g.add(t); }
    for (const [x, a] of [[-2.05, 5.05], [-2.05, 0.2]]) { const q = new THREE.Group(); q.add(rbox(0.5, 0.26, 0.5, M.panel, 0.08)); for (let i = 0; i < 4; i++) { const n = new THREE.Mesh(turned([[0.035, 0], [0.04, 0.06], [0.085, 0.2]], 28, 16), M.bell); n.rotation.z = PI / 2; n.rotation.y = i * PI / 2; n.position.set(Math.cos(i * PI / 2) * -0.23, 0.02, Math.sin(i * PI / 2) * 0.23); q.add(n); } q.position.copy(onHull(x, a, -0.08)); q.rotation.x = a; g.add(q); }
    { const P = []; for (let i = 0; i <= 10; i++) P.push(onHull(-2.3 + i * 0.13, 0.95, -0.14 * Math.min(1, i, 10 - i)).toArray()); strut(g, P, 0.022, M.metal); }
    { const d = new THREE.Group(); d.add(new THREE.Mesh(turned([[0.02, 0], [0.3, 0.05], [0.55, 0.19], [0.62, 0.26]], 48, 24), M.dish)); d.add(at(ball(0.045, M.dark), 0, 0.36, 0)); for (let i = 0; i < 3; i++) d.add(pipe([[0.5 * Math.cos(i * 2.1), 0.17, 0.5 * Math.sin(i * 2.1)], [0, 0.36, 0]], 0.012, M.metal)); const p = onHull(-1.6, 6.05, 0); d.position.set(p.x, p.y + 0.5, p.z - 0.05); d.rotation.set(-0.5, 0.3, 0.75); g.add(d); g.add(pipe([p, [p.x + 0.02, p.y + 0.25, p.z], [p.x, p.y + 0.5, p.z - 0.05]], 0.045, M.metal)); }
    g.rotation.order = 'YXZ'; g.rotation.set(0.05, YAW, 0.075); return bake(g);
  }

  // ---- the descent stage: truss ring, foil-wrapped tanks (one crushed), four engines, legs
  const legFoot = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  function pad(M) { return new THREE.Mesh(turned([[0.001, 0.14], [0.2, 0.13], [0.34, 0.05], [0.44, 0.06], [0.47, 0.0], [0.4, -0.05], [0.001, -0.07]], 36, 22), M.metal); }
  function leg(g, a, M, foot, mid) {
    const T = legFoot(a, 2.35, 1.0), F = foot || legFoot(a, 4.0, -1.75), c = mid || T.map((v, i) => (v + F[i]) / 2);
    strut(g, [T, c, F], 0.105, M.white); g.add(pipe([c, F], 0.075, M.metal)); for (const d of [-0.42, 0.42]) strut(g, [legFoot(a + d, 2.35, 0.05), c.map((v, i) => U.lerp(v, F[i], 0.35))], 0.05, M.metal);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.04, 12, 32), M.dark); collar.position.set(...c); collar.quaternion.setFromUnitVectors(V3(0, 0, 1), V3(F[0] - c[0], F[1] - c[1], F[2] - c[2]).normalize()); g.add(collar);
    const p = pad(M); p.position.set(...F); g.add(p);
  }
  function stage(M) {
    const g = new THREE.Group(), R = U.rng(77), hoop = (r, y, t, m) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 80), m || M.metal); o.rotation.x = PI / 2; o.position.y = y; g.add(o); };
    hoop(2.38, 0, 0.1); hoop(2.38, 1.35, 0.1); hoop(1.1, 0.02, 0.06);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 0.5) / 12 * TAU, c = (i + 1) / 12 * TAU; strut(g, [legFoot(a, 2.38, 0), legFoot(b, 2.38, 1.35)], 0.045, M.metal); strut(g, [legFoot(b, 2.38, 1.35), legFoot(c, 2.38, 0)], 0.045, M.metal); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.2; strut(g, [legFoot(a, 1.1, 0.02), legFoot(a, 2.38, 0)], 0.055, M.metal); }
    // what is left of the hull above the ring: a ragged skirt
    const top = a => 1.75 + 0.75 * ring2(a, 1.7, 13) + 0.45 * Math.pow(Math.abs(Math.sin(a * 6.5)), 0.6) * ring2(a, 3, 2), sk = (a, v, d) => { const y = U.lerp(1.3, top(a), v), r = 2.52 - d + v * v * (ring2(a, 3.2, 31) - 0.5) * 1.3; return [r * Math.cos(a), y, r * Math.sin(a), 0.36 + (y - 1.3) * 0.1, 1 - a / TAU]; };
    g.add(new THREE.Mesh(surf((u, v) => sk(u * TAU, v, 0), 160, 10, { closed: true, flip: true }), M.skin)); g.add(new THREE.Mesh(surf((u, v) => sk(u * TAU, v, 0.07), 160, 10, { closed: true }), M.dark));
    const deck = new THREE.Mesh(turned([[0.001, 1.52], [1.2, 1.5], [2.2, 1.44], [2.44, 1.36]], 72, 24), M.panel2); g.add(deck);
    for (let i = 0; i < 9; i++) { const a = R() * TAU, r = 0.4 + R() * 1.6, b = R() * TAU, l = 0.4 + R() * 0.8; g.add(pipe([legFoot(a, r, 1.48), [Math.cos(a) * r, 1.8 + R() * 0.4, Math.sin(a) * r], [Math.cos(a) * r + Math.cos(b) * l, 1.75 + R() * 0.7, Math.sin(a) * r + Math.sin(b) * l]], 0.022 + R() * 0.02, [M.rubber, M.copper, M.red][i % 3], 30)); }
    // tanks
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + PI / 4, t = new THREE.Mesh(new THREE.SphereGeometry(0.84, 48, 34), i % 2 ? M.foil : M.silver), p = t.geometry.attributes.position, v = V3();
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); let q = 1 + 0.035 * (U.fbm(v.x * 5 + 9, v.y * 5 + v.z * 4 + 20, 2) - 0.5); if (i === 1) { const d = v.x * 0.55 + v.y * -0.25 + v.z * 0.8; if (d > 0.3) q -= (d - 0.3) * 0.95 + 0.05 * Math.sin(v.y * 16 + v.x * 9); } p.setXYZ(k, v.x * q, v.y * q, v.z * q); }
      t.geometry.computeVertexNormals(); t.position.set(Math.cos(a) * 1.3, 0.68, Math.sin(a) * 1.3); g.add(t);
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.028, 10, 72), M.metal); h.rotation.x = PI / 2; h.position.copy(t.position); g.add(h);
      g.add(pipe([[Math.cos(a) * 1.3, -0.12, Math.sin(a) * 1.3], [Math.cos(a) * 1.25, -0.28, Math.sin(a) * 1.25], [Math.cos(a + 0.5) * 0.95, -0.3, Math.sin(a + 0.5) * 0.95], [Math.cos(a + 0.78) * 0.95, -0.36, Math.sin(a + 0.78) * 0.95]], 0.05, M.copper, 40));
    }
    for (let i = 0; i < 4; i++) { const a = i * PI / 2; g.add(at(ball(0.3, M.black), Math.cos(a) * 2.0, 0.72, Math.sin(a) * 2.0)); }
    // engines: chamber, cooling ridges, an open bell with a rim; one knocked sideways
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2, e = new THREE.Group();
      const prof = [[0.17, 0.0], [0.2, -0.12], [0.19, -0.26], [0.115, -0.42], [0.17, -0.58], [0.33, -0.86], [0.46, -1.16], [0.54, -1.5]];
      e.add(new THREE.Mesh(turned(prof, 48, 28), M.bell)); e.add(new THREE.Mesh(turned(prof.map(([r, y]) => [Math.max(0.01, r - 0.025), y]), 48, 28), M.soot));
      for (const [r, y] of [[0.255, -0.7], [0.35, -0.88], [0.43, -1.07], [0.495, -1.27]]) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 6, 48), M.metal); o.rotation.x = PI / 2; o.position.y = y; e.add(o); }
      { const o = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.028, 8, 48), M.metal); o.rotation.x = PI / 2; o.position.y = -1.5; e.add(o); }
      e.add(at(ball(0.2, M.metal), 0, 0.03, 0)); e.add(pipe([[0.2, -0.05, 0], [0.34, -0.2, 0.05], [0.3, -0.5, 0.08], [0.24, -0.66, 0.05]], 0.03, M.copper, 30)); strut(e, [[-0.05, 0.05, 0.16], [-0.15, -0.3, 0.3], [-0.05, -0.62, 0.21]], 0.024, M.metal);
      e.position.set(Math.cos(a) * 0.95, -0.12, Math.sin(a) * 0.95); if (i === 2) e.rotation.set(0.34, 0, 0.3); else e.rotation.set(0.03 * i, i, -0.03 * i); g.add(e);
    }
    leg(g, PI / 2 + 0.2, M); leg(g, -PI / 2 + 0.1, M, [0.4, -1.2, -3.75], [0.5, -0.35, -3.35]); leg(g, PI - 0.1, M);     // the fourth leg snapped off and lies on the ground
    // plates of insulation hanging off the truss
    for (const [a0, w, y0] of [[2.3, 0.75, 1.25], [4.0, 0.6, 1.2], [5.3, 0.5, 1.25]]) g.add(new THREE.Mesh(surf((u, v) => { const a = a0 + u * w, r = 2.52 + 0.25 * v * v * (1 + Math.sin(u * 7)) + 0.07 * U.fbm(u * 9, v * 9 + a0, 2); return [r * Math.cos(a), y0 - v * (1.0 + 0.25 * Math.sin(u * 11 + a0)), r * Math.sin(a), u * 1.5, v]; }, 40, 24), M.foil2));
    g.rotation.order = 'YXZ'; g.rotation.set(0.12, -0.65, -1.18); return bake(g);
  }

  // ---- the heat shield: blunt cone with a bite broken out, tiles in front, ribs behind
  function shield(M) {
    const g = new THREE.Group(), RS = 4.0;
    const rim = a => { const k = U.smooth(0.35, 0.6, a) * U.smooth(1.95, 1.65, a); return U.lerp(RS, 1.7 + 1.5 * ring2(a, 4.5, 17) + 0.5 * Math.abs(Math.sin(a * 9)), k); };
    const P = (a, v, d) => { const r = rim(a) * v, k = r / RS; const y = 1.25 * (Math.sqrt(k * k + 0.05) - 0.2236) + (k > 0.94 ? 0.5 * Math.pow((k - 0.94) / 0.06, 2) * 0.35 : 0) + d; return [r * Math.cos(a), y, r * Math.sin(a), a / TAU, k]; };
    g.add(new THREE.Mesh(surf((u, v) => P(u * TAU, v, 0), 240, 28, { closed: true, flip: true }), M.shield));
    g.add(new THREE.Mesh(surf((u, v) => P(u * TAU, v, 0.11), 240, 20, { closed: true }), M.back));
    g.add(new THREE.Mesh(surf((u, v) => P(u * TAU, 1, v * 0.11), 240, 1, { closed: true }), M.edge));
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + 0.1, Q = [], e = rim(a) - 0.12 + (i > 0 && i < 4 ? 0.45 : 0); for (let k = 0; k <= 8; k++) { const r = 0.45 + (e - 0.45) * k / 8, y = 1.25 * (Math.sqrt(r * r / RS / RS + 0.05) - 0.2236) + 0.17; Q.push([r * Math.cos(a), y, r * Math.sin(a)]); } strut(g, Q, 0.05, M.metal); }
    for (const r of [0.45, 1.5, 2.7, 3.75]) { const full = r < 1.5, Q = [], a0 = full ? 0 : 1.95, a1 = full ? TAU : TAU + 0.35; for (let k = 0; k < (full ? 48 : 61); k++) { const a = a0 + (a1 - a0) * k / (full ? 48 : 60); Q.push([r * Math.cos(a), 1.25 * (Math.sqrt(r * r / RS / RS + 0.05) - 0.2236) + 0.2, r * Math.sin(a)]); } g.add(pipe(Q, 0.055, M.metal, 200, full)); }
    // the front (-y) looks up and towards the base, the back leans on the ground
    g.rotation.order = 'YXZ'; g.rotation.set(0.05, 0.75, -2.62); return bake(g);
  }

  // ---- crates: ribbed transport cases with corner guards, latches, handles, a strap and a label
  function crate(M, i) {
    const g = new THREE.Group(), body = i % 3 === 1 ? M.crate2 : M.crate;
    g.add(rbox(0.94, 0.42, 0.74, body, 0.07)); g.children[0].position.y = -0.115; const lid = rbox(0.96, 0.2, 0.76, body, 0.07); lid.position.y = 0.215; g.add(lid);
    g.add(at(rbox(0.9, 0.05, 0.7, M.rubber, 0.02), 0, 0.105, 0));
    for (const x of [-0.29, 0, 0.29]) for (const z of [-0.372, 0.372]) if (!(x === 0 && z > 0)) g.add(at(rbox(0.09, 0.34, 0.045, body, 0.018), x, -0.125, z));
    for (const x of [-0.45, 0.45]) for (const z of [-0.35, 0.35]) for (const y of [-0.29, 0.275]) g.add(at(rbox(0.13, 0.12, 0.13, M.dark, 0.045), x, y, z));
    for (const x of [-0.3, 0.3]) { g.add(at(rbox(0.1, 0.15, 0.035, M.metal, 0.015), x, 0.12, 0.392)); g.add(at(rbox(0.05, 0.07, 0.03, M.dark, 0.012), x, 0.1, 0.415)); }
    for (const s of [-1, 1]) g.add(pipe([[s * 0.47, 0.0, -0.13], [s * 0.535, 0.03, -0.12], [s * 0.55, 0.035, 0], [s * 0.535, 0.03, 0.12], [s * 0.47, 0.0, 0.13]], 0.018, M.rubber, 28));
    for (const x of [-0.17, 0.17]) { g.add(at(rbox(0.05, 0.655, 0.785, M.strap, 0.02), x, -0.005, 0)); }
    const m = new THREE.MeshPhongMaterial({ map: crateTexture(i + 1), specular: 0x222222, shininess: 12 }); m.small = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.2), m); at(l, 0, -0.12, 0.394); g.add(l); const l2 = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), m); l2.rotation.x = -PI / 2; at(l2, 0, 0.3185, 0); g.add(l2);
    return bake(g);
  }

  // ---- debris
  function shard(R, w, l, bend, mat, crumple) {              // a torn sheet: ragged outline, curved like the hull
    const s = R() * 90, K = 5 + (s % 3 | 0), C = Array.from({ length: K }, (_, i) => [(i + (R() - 0.5) * 0.55) / K * TAU, 0.62 + R() * 0.5]);
    // straight cuts between a few corners, with small teeth along them
    const rim = a => { let i = K - 1; for (let k = 0; k < K; k++) if (a >= C[k][0]) i = k; if (a < C[0][0]) { i = K - 1; a += TAU; } const p = C[i], q = C[(i + 1) % K], b = q[0] + (i === K - 1 ? TAU : 0), A = p[1], B = q[1]; return A * B * Math.sin(b - p[0]) / (A * Math.sin(a - p[0]) + B * Math.sin(b - a)) * (1 + 0.10 * (U.vnoise(a * 9 + s, s) - 0.5) + 0.05 * (U.vnoise(a * 26, s + 7) - 0.5)); };
    const m = new THREE.Mesh(surf((u, v) => { const a = u * TAU, r = rim(a) * v, x = r * Math.cos(a) * w, z = r * Math.sin(a) * l; return [x, -bend * x * x + 0.05 * v * v * Math.sin(a * 3 + s) + (crumple || 0.05) * (U.fbm(x * 4 + s, z * 4 + s, 3) - 0.5), z, 0.415 + x * 0.05, 0.3 + (s % 9) * 0.02 + z * 0.061]; }, 72, 7, { closed: true, flip: true }), mat); return m;
  }
  function door(M) {                                         // the cargo hatch, blown out and lying on its outer side
    const g = new THREE.Group(), w = HATCH.x1 - HATCH.x0 - 0.16, d = (HATCH.a1 - HATCH.a0) * R0 - 0.16, n = 7, P = (a, v, dy) => { const c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n) * v, x = c * k * w / 2, z = s * k * d / 2, q = z + 0.12 * U.smooth(0.8, 1.4, x) ; return [x, 0.19 * q * q + 0.09 * U.smooth(0.5, 1.5, x) * U.smooth(-0.4, 1.2, z) * 2.4 + dy, z, x * 0.33 + 0.5, z * 0.33 + 0.5]; };
    g.add(new THREE.Mesh(surf((u, v) => P(u * TAU, v, 0.12), 96, 14, { closed: true, flip: true }), M.sheet)); g.add(new THREE.Mesh(surf((u, v) => P(u * TAU, v, 0), 96, 14, { closed: true }), M.sheet));
    const E = []; for (let i = 0; i < 96; i++) E.push(P(i / 96 * TAU, 1, 0.06).slice(0, 3)); g.add(pipe(E, 0.075, M.rubber, 240, true));
    for (const x of [-0.85, 0, 0.85]) { const Q = []; for (let i = 0; i <= 10; i++) { const z = (i / 10 - 0.5) * (d - 0.3); Q.push([x, 0.19 * z * z + 0.15 + 0.216 * U.smooth(0.5, 1.5, x) * U.smooth(-0.4, 1.2, z), z]); } strut(g, Q, 0.05, M.metal); }
    for (const z of [-0.6, 0.6]) strut(g, [[-1.2, 0.19 * z * z + 0.16, z], [-0.4, 0.19 * z * z + 0.16, z], [0.4, 0.19 * z * z + 0.16, z]], 0.035, M.metal);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 12, 40), M.red); wheel.rotation.x = PI / 2; at(wheel, -0.42, 0.27, 0); g.add(wheel); g.add(at(new THREE.Mesh(turned([[0.06, 0.1], [0.05, 0.2], [0.045, 0.27], [0.001, 0.29]], 24, 16), M.metal), -0.42, 0, 0)); for (let i = 0; i < 3; i++) { const a = i * PI / 3; g.add(pipe([[-0.42 - 0.2 * Math.cos(a), 0.27, -0.2 * Math.sin(a)], [-0.42 + 0.2 * Math.cos(a), 0.27, 0.2 * Math.sin(a)]], 0.014, M.metal)); }
    return bake(g);
  }

  // ---- the ground: thrown-up soil along the hull and round the heavy parts, a slide track, scorched soil. Same shader as the plain.
  function ground(cx, cz, H, groundColor, spots) {
    const n = 120, S = 40, co = Math.cos(YAW), si = Math.sin(YAW), g = new THREE.PlaneGeometry(S, S, n, n); g.rotateX(-PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), lx = x * co - z * si, lz = x * si + z * co, no = U.fbm(x * 0.55 + 60, z * 0.55 + 60, 3), fine = U.fbm(x * 2.1 + 9, z * 2.1 + 4, 2);
      const d = Math.hypot(lx - U.clamp(lx, -3.6, 3.2), lz - U.clamp(lz, -1.2, 1.2)), track = U.smooth(2.5, 4.5, lx) * U.smooth(15, 9, lx);
      let h = 0.42 * Math.exp(-Math.pow((d - 1.25) / 0.95, 2)) * (0.45 + no * 1.1) + 0.42 * Math.exp(-Math.pow(Math.hypot(lx + 5.0, lz) / 1.3, 2));
      h += track * 0.26 * Math.exp(-Math.pow((Math.abs(lz + (no - 0.5)) - 2.1) / 0.85, 2)) * (0.4 + no);
      let scorch = 0.55 * U.smooth(5, 1.5, d) + track * 0.75 * U.smooth(2.4, 1.2, Math.abs(lz));
      for (const [sx, sz, r, up, dark] of spots) { const q = Math.hypot(x - sx, z - sz); h += up * Math.exp(-Math.pow((q - r) / 1.0, 2)) * (0.4 + no * 1.1); scorch = Math.max(scorch, dark * U.smooth(r + 2.6, r * 0.5, q)); }
      const edge = U.smooth(18.5, 13.0, Math.hypot(x, z) + (no - 0.5) * 7);                                 // sinks under the plain at the rim, along an irregular line
      const y = -0.35 + edge * 0.42 + h * edge + (fine - 0.5) * 0.09 * edge, X = cx + x, Z = cz + z;
      p.setXYZ(i, X, H(X, Z) + y, Z);
      const c = groundColor(X, Z, H(X, Z)), k = 1 - 0.55 * scorch * edge * (0.55 + 0.9 * no); col[i * 3] = c[0] * k; col[i * 3 + 1] = c[1] * k; col[i * 3 + 2] = c[2] * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    { const q = g.attributes.normal; for (let i = 0; i < q.count; i++) { const v = V3(q.getX(i) * 0.8, q.getY(i), q.getZ(i) * 0.8).normalize(); q.setXYZ(i, v.x, v.y, v.z); } }   // loose soil, not the rock strata that the shader puts on steep slopes
    const m = new THREE.Mesh(g, MS.scenery.groundMaterial(false)); m.receiveShadow = true; return m;
  }

  // places of the big parts, from the centre of the wreck (js/solid.js uses the same)
  const STAGE = { x: -7.5, z: -8.5, r: 2.7 }, SHIELD = { x: 3.5, z: -12.5, r: 3.2 };

  function build(scene, H, groundColor) {
    const { x: cx, z: cz } = MS.data.places.find(p => p.id === 'lander'), R = U.rng(1969);
    const hx = hullTextures(), gold = foilTextures([206, 150, 62], 3), silver = foilTextures([186, 184, 180], 4), sh = shieldTexture();
    const ph = (o, spec, shin) => new THREE.MeshPhongMaterial(Object.assign({ specular: spec == null ? 0x2a2826 : spec, shininess: shin || 18 }, o));
    const DS = THREE.DoubleSide, wear = canvas(512, 512, '#ffffff'), WR = U.rng(12);
    stains(wear, WR, 46, 512, 512, '160,104,72', 0.20, 70, 230); stains(wear, WR, 22, 512, 512, '70,60,52', 0.13, 40, 150);
    for (let i = 0; i < 260; i++) { wear.strokeStyle = WR() < 0.5 ? `rgba(60,54,48,${WR() * 0.45})` : `rgba(255,255,255,${WR() * 0.6})`; wear.lineWidth = 0.6 + WR() * 1.6; const x = WR() * 512, y = WR() * 512, a = WR() * 7, l = 10 + WR() * 90; wear.beginPath(); wear.moveTo(x, y); wear.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); wear.stroke(); }
    const worn = texture(wear, true);
    const M = {
      hull: ph({ map: hx.map, bumpMap: hx.bump, bumpScale: 0.02, alphaTest: 0.5 }, 0x34322f, 26), inner: ph({ map: hx.inner, bumpMap: hx.innerBump, bumpScale: 0.03, alphaTest: 0.5 }, 0x3a3428, 30),
      skin: ph({ map: hx.map, bumpMap: hx.bump, bumpScale: 0.02, side: DS }, 0x34322f, 26), edge: ph({ color: 0x8d8880, map: worn, side: DS }, 0x555555, 40), metal: ph({ color: 0xa5a29c, map: worn }, 0x6a6864, 48), dark: ph({ color: 0x45423e, map: worn, side: DS }, 0x333333, 24), black: ph({ color: 0x4a4846, map: worn }, 0x3c3c3c, 30),
      white: ph({ color: 0xdcd8cf, map: worn }), panel: ph({ color: 0xb9b5ab, map: worn, side: DS }), panel2: ph({ color: 0x7d776d, map: worn, side: DS }), sheet: ph({ color: 0xd2cdc2, map: worn, side: DS }, 0x3c3a36, 30), dish: ph({ color: 0xe2ded5, map: worn, side: DS }),
      cloth: ph({ color: 0xc9c2b2, map: worn }, 0x0a0a0a, 4), strap: ph({ color: 0x4a5a3c }, 0x111111, 6), rubber: ph({ color: 0x24221f }, 0x333333, 22), red: ph({ color: 0xa83a26 }), copper: ph({ color: 0xa9683c, map: worn }, 0x8a5a3a, 50),
      foil: ph({ map: gold.map, bumpMap: gold.bump, bumpScale: 0.05 }, 0xc89a50, 60), foil2: ph({ map: gold.map, bumpMap: gold.bump, bumpScale: 0.05, side: DS }, 0xb88a48, 50), silver: ph({ map: silver.map, bumpMap: silver.bump, bumpScale: 0.05, side: DS }, 0xaaaaaa, 60),
      bell: ph({ color: 0x5d5148, map: worn, side: DS }, 0x9a8a7a, 55), soot: ph({ color: 0x1b1816, side: THREE.BackSide }, 0x111111, 8),
      shield: ph({ map: sh.map, bumpMap: sh.bump, bumpScale: 0.06 }, 0x140f0c, 8), back: ph({ color: 0x8f8574, map: worn }, 0x2a2826, 16), crate: ph({ color: 0xc08a34, map: worn }, 0x2c2822, 20), crate2: ph({ color: 0x8f9896, map: worn }, 0x2c2c2c, 20),
    };
    for (const k of ['inner', 'edge', 'soot', 'strap', 'rubber', 'red', 'copper', 'silver', 'foil', 'black', 'cloth']) M[k].small = true;
    const add = (o, x, z, y) => { o.position.set(cx + x, H(cx + x, cz + z) + y, cz + z); scene.add(o); return o; };
    // sink: how deep the lowest point of a tipped part lies in the soil
    const rest = (o, x, z, sink) => { o.position.set(0, 0, 0); o.updateMatrixWorld(true); const b = new THREE.Box3(), v = V3(); o.traverse(m => { if (m.isMesh) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); } }); return add(o, x, z, -b.min.y - sink); };
    scene.add(ground(cx, cz, H, groundColor, [[STAGE.x, STAGE.z, 2.9, 0.3, 0.9], [SHIELD.x, SHIELD.z, 3.3, 0.24, 0.45]]));
    add(hull(M), 0, 0, YC); rest(stage(M), STAGE.x, STAGE.z, 0.45); rest(shield(M), SHIELD.x, SHIELD.z, 0.5);
    { const d = door(M); d.rotation.set(0.04, YAW + 0.35, 0.03); add(d, 0.4, 6.2, -0.04); }
    // small parts, all in one baked group
    const deb = new THREE.Group(), lay = (o, x, z, y) => { o.position.set(x, H(cx + x, cz + z) - H(cx, cz) + 0.08 + (y || 0), z); deb.add(o); };
    for (let i = 0; i < 26; i++) { const a = i * 2.4 + R(), d = 6.5 + Math.pow(R(), 0.8) * 10, k = 0.3 + Math.pow(R(), 2) * 1.0, s = shard(R, k, k * (0.6 + R() * 0.9), 0.18 + R() * 0.4, [M.skin, M.skin, M.panel, M.skin, M.dark][i % 5]); s.rotation.set((R() - 0.5) * 0.35, R() * 6.3, (R() - 0.5) * 0.35); lay(s, Math.cos(a) * d, Math.sin(a) * d, 0.06 + 0.07 * k); }
    for (let i = 0; i < 16; i++) { const a = i * 2.05 + 1, d = 4.5 + R() * 11, k = 0.2 + R() * 0.4, s = shard(R, k, k * (0.7 + R()), 0.1, i % 3 ? M.foil2 : M.silver, 0.55 * k + 0.1); s.rotation.set((R() - 0.5) * 0.9, R() * 6.3, (R() - 0.5) * 0.9); lay(s, Math.cos(a) * d, Math.sin(a) * d, 0.1); }
    for (let i = 0; i < 12; i++) { const a = i * 1.9 + 0.4, d = 5.5 + R() * 9, l = 0.6 + R() * 1.5, b = R() * 6.3, m = new THREE.Group(), y = 0.05; strut(m, [[-l / 2, y, 0], [0, y + 0.1 * R(), (R() - 0.5) * 0.35], [l / 2, y + 0.18 * R(), (R() - 0.5) * 0.3]], 0.028 + R() * 0.035, i % 4 ? M.metal : M.white); m.rotation.y = b; lay(m, Math.cos(a) * d, Math.sin(a) * d); }
    for (let i = 0; i < 6; i++) { const x0 = 3.6 + R() * 1.2, z0 = -3.2 + R() * 2.4, P = []; let x = x0, z = z0, b = -0.5 + R() * 1.2; for (let k = 0; k < 9; k++) { P.push([x, H(cx + x, cz + z) - H(cx, cz) + 0.10 + (k === 0 ? 0.25 : 0), z]); b += (R() - 0.5) * 1.5; x += Math.cos(b) * 0.55; z += Math.sin(b) * 0.55; } deb.add(pipe(P, 0.018 + R() * 0.016, [M.rubber, M.red, M.copper][i % 3], 90)); }
    { const t = new THREE.Group(); t.add(ball(0.36, M.black)); const h = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.02, 10, 56), M.metal); t.add(h); t.add(at(new THREE.Mesh(turned([[0.08, 0.32], [0.05, 0.4], [0.05, 0.46], [0.001, 0.48]], 28, 16), M.metal), 0, 0, 0)); t.rotation.set(0.9, 0.4, 0.5); lay(t, 9.6, -4.2, 0.24); }
    { const l = new THREE.Group(); strut(l, [[-1.3, 0.12, 0], [0, 0.16, 0.05], [1.2, 0.3, 0]], 0.1, M.white); strut(l, [[-0.2, 0.15, 0.05], [-0.7, 0.12, 0.6]], 0.05, M.metal); const p = pad(M); p.rotation.z = 1.2; at(p, 1.3, 0.36, 0); l.add(p); l.rotation.y = 0.9; lay(l, -9.5, 4.5); }
    { const e = new THREE.Mesh(turned([[0.17, 0], [0.115, -0.2], [0.17, -0.36], [0.33, -0.64], [0.46, -0.94], [0.54, -1.28]], 64, 56), M.bell); e.rotation.set(1.42, 0, 0.7); lay(e, -1.8, -10.2, 0.4); }
    deb.position.set(0, 0, 0); const db = bake(deb); db.position.set(cx, H(cx, cz), cz); scene.add(db);
    // crates: places and headings as in js/solid.js
    const crates = [];
    for (let i = 0; i < 10; i++) { const c = crate(M, i), k = U.rng(i + 5); c.rotation.order = 'YXZ'; c.rotation.set((k() - 0.5) * 0.12, i * 0.8, (k() - 0.5) * 0.12); crates.push(add(c, 4 + (i % 4) * 1.4, 5 + Math.floor(i / 4) * 1.2, 0.36)); }
    return crates;
  }
  return { build, STAGE, SHIELD };
})();
