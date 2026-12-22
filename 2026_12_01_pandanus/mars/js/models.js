/* Mesa Station — shapes for the interior: the space suit, the furniture and the tools.
   Everything is built from curves (graphics rule of 19 Dec 2026): sweeps along a curved line, turned profiles, rounded and bent
   panels, soft bags. Each function returns a THREE.Group or a mesh that stands at its own origin; js/interior.js puts it in place. */
window.MS = window.MS || {};

MS.models = (function () {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
  // ---- materials: lit per pixel, so that curves look smooth
  let weave = null;
  function weaveTex() {
    if (weave) return weave;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), R = MS.util.rng(77);
    g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) { const v = 105 + ((x + y) / 4 % 2 ? 38 : 0) + R() * 26; g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; g.fillRect(x, y, 3.4, 3.4); }
    weave = new THREE.CanvasTexture(c); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(5, 7); weave.anisotropy = 4;
    return weave;
  }
  const mat = (color, shin, spec, extra) => new THREE.MeshPhongMaterial(Object.assign({ color, shininess: shin, specular: spec }, extra || {}));
  const plastic = (c, e) => mat(c, 30, 0x222222, e), metal = (c, e) => mat(c, 70, 0x6a6a6a, e), rubber = c => mat(c, 6, 0x0c0c0c);
  const fabric = (c, e) => mat(c, 3, 0x060606, Object.assign({ bumpMap: weaveTex(), bumpScale: 0.0035 }, e || {}));
  const glow = c => new THREE.MeshBasicMaterial({ color: c });

  // ---- shapes
  const M = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); return o; };
  // a rounded box; mid > 1 divides the flat parts, so that the panel can be bent
  // (small edges need fewer divisions: the whole room should stay near 200,000 triangles)
  const rb = (w, h, d, r, mid) => MS.util.roundedBoxGeo(w, h, d, r, r < 0.007 ? 1 : r < 0.02 ? 2 : r < 0.04 ? 3 : 4, mid || 1);
  // bend a panel round a vertical axis: its two ends come forward (+z), as if it stood along a round wall of radius R
  function bend(geo, R) {
    const g = geo.clone(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i) / R, q = R - p.getZ(i); p.setX(i, Math.sin(a) * q); p.setZ(i, R - Math.cos(a) * q); }
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  // a tube along a smooth line; rad(t) = radius or [across, other way]; the ends are closed with round caps when cap is true
  function sweep(pts, rad, o) {
    o = o || {}; const curve = new THREE.CatmullRomCurve3(pts, !!o.closed), r0 = [].concat(typeof rad === 'function' ? rad(0.5) : rad), big = Math.max(...r0), lim = o.fine ? 99 : big < 0.006 ? 6 : big < 0.012 ? 8 : big < 0.02 ? 10 : big < 0.035 ? 14 : 24, m = Math.min(o.m || 20, lim), n = Math.max(8, Math.round((o.n || 40) * (o.fine ? 1 : big < 0.035 ? 0.55 : 0.75))), F = curve.computeFrenetFrames(n, !!o.closed), pos = [], uv = [], idx = [];
    const rf = typeof rad === 'function' ? rad : () => rad, L = curve.getLength(), flat = Array.isArray(rf(0.5)), up = o.up || V(0, 1, 0);
    for (let i = 0; i <= n; i++) {
      const t = i / n, c = curve.getPointAt(t); let r = rf(t); if (!Array.isArray(r)) r = [r, r];
      if (o.cap) { const e = Math.min(t, 1 - t) * L, q = Math.min(r[0], r[1]) * (o.capLen || 1); if (e < q) { const k = Math.sqrt(Math.max(0, 1 - (1 - e / q) ** 2)); r = [r[0] * k, r[1] * k]; } }
      let N = F.normals[i], B = F.binormals[i];
      if (flat) { const T = F.tangents[i]; N = up.clone().addScaledVector(T, -up.dot(T)).normalize(); B = new THREE.Vector3().crossVectors(T, N); }   // flat sections: the first radius points along "up"
      for (let j = 0; j <= m; j++) { const a = j / m * PI * 2, x = Math.cos(a) * r[0], y = Math.sin(a) * r[1]; pos.push(c.x + N.x * x + B.x * y, c.y + N.y * x + B.y * y, c.z + N.z * x + B.z * y); uv.push(j / m, t); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    // the seam: the same normal on both sides
    const nn = g.attributes.normal; for (let i = 0; i <= n; i++) { const a = i * (m + 1), b = a + m, x = nn.getX(a) + nn.getX(b), y = nn.getY(a) + nn.getY(b), z = nn.getZ(a) + nn.getZ(b), l = Math.hypot(x, y, z) || 1; nn.setXYZ(a, x / l, y / l, z / l); nn.setXYZ(b, x / l, y / l, z / l); }
    return g;
  }
  // a turned shape from [radius, height] points, smoothed
  function turned(pts, seg, sharp) {
    const v = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
    return new THREE.LatheGeometry(sharp ? v : new THREE.SplineCurve(v).getPoints(pts.length * 4), seg || 32);
  }
  // a soft, filled bag or cushion: between a ball and a box
  function puff(w, h, d, e) {
    const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position, k = e || 0.45, s = (x, q) => Math.sign(x) * Math.pow(Math.abs(x), q);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, s(p.getX(i), k) * w / 2, s(p.getY(i), 0.8) * h / 2, s(p.getZ(i), k) * d / 2);
    g.computeVertexNormals(); return g;
  }
  // a flat outline with rounded edges
  function plate(draw, depth, r) {
    const s = new THREE.Shape(); draw(s);
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 4, curveSegments: 20 });
  }
  const ring = (R, r, m, x, y, z) => { const o = M(new THREE.TorusGeometry(R, r, r < 0.012 ? 8 : 12, R < 0.08 ? 28 : 40), m, x, y, z); o.rotation.x = PI / 2; return o; };
  // a D-shaped handle, standing out by out from the face at z = 0; along x or y
  function handle(len, out, r, m, upright) {
    const a = len / 2, k = out * 0.6, pts = [[-a, 0], [-a + 0.004, k], [-a + k, out], [a - k, out], [a - 0.004, k], [a, 0]].map(([l, z]) => upright ? V(0, l, z) : V(l, 0, z));
    return M(sweep(pts, r, { n: 36, m: 12 }), m);
  }
  function sign(w, h, draw, px) {
    const c = document.createElement('canvas'), k = px || 512; c.width = k; c.height = Math.round(k * h / w); const g = c.getContext('2d'); draw(g, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return M(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t }));
  }
  const text = (g, t, x, y, size, color, align) => { g.font = `bold ${size}px Segoe UI, Arial, sans-serif`; g.fillStyle = color; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };

  // ---- the space suit: hard upper torso, soft limbs with bellows at the joints, bearings, gloves with fingers, lunar-style boots,
  //      helmet with a gold visor, chest controls and the life-support backpack. Origin between the soles, facing +z.
  function suit() {
    const g = new THREE.Group(), W = fabric(0xf0eee8), W2 = fabric(0xdedbd2), hard = plastic(0xf3f2ed), alu = metal(0xa9adb2), dark = rubber(0x4b4e54), red = fabric(0xb5472b);
    const bell = (t, a, b, n, amp) => t > a && t < b ? amp * (0.5 - 0.5 * Math.cos((t - a) / (b - a) * PI * 2 * n)) : 0;                 // folds of a bellows joint
    const crease = t => 0.0022 * Math.sin(t * 47) + 0.0016 * Math.sin(t * 83 + 1.3);
    // hips and torso
    const hips = M(turned([[0.05, 0.75], [0.15, 0.765], [0.205, 0.82], [0.218, 0.88], [0.205, 0.95], [0.212, 1.0]]), W); hips.scale.z = 0.8; g.add(hips);
    const waist = M(turned([[0.205, 0.97], [0.222, 0.985], [0.206, 1.0], [0.224, 1.015], [0.208, 1.03], [0.226, 1.045], [0.212, 1.06]]), W2); waist.scale.z = 0.8; g.add(waist);
    const hut = M(turned([[0.205, 1.055], [0.24, 1.08], [0.268, 1.2], [0.288, 1.34], [0.285, 1.44], [0.25, 1.53], [0.19, 1.575], [0.165, 1.59]]), hard); hut.scale.z = 0.8; g.add(hut);
    const wr = ring(0.225, 0.014, alu, 0, 0.965, 0); wr.scale.y = 0.8; g.add(wr);
    g.add(ring(0.17, 0.02, alu, 0, 1.6, 0)); g.add(ring(0.176, 0.011, metal(0xb5472b), 0, 1.628, 0));
    // legs and boots
    for (const sx of [-1, 1]) {
      g.add(M(sweep([V(sx * 0.1, 0.87, 0), V(sx * 0.118, 0.7, 0.012), V(sx * 0.13, 0.5, 0.028), V(sx * 0.135, 0.3, 0.012), V(sx * 0.137, 0.13, 0)],
        t => { const r = 0.112 - 0.034 * t + crease(t) + bell(t, 0.42, 0.62, 5, 0.013) + bell(t, 0.02, 0.16, 3, 0.01) + bell(t, 0.86, 0.98, 3, 0.009); return [r, r * 1.04]; }, { n: 120, m: 24 }), W));
      for (const [y, x, r] of [[0.715, 0.117, 0.107], [0.685, 0.119, 0.105]]) { const b = ring(r, 0.009, red, sx * x, y, 0.011); g.add(b); }     // red bands: the commander's suit
      const sole = plate(s => { s.moveTo(-0.045, -0.1); s.bezierCurveTo(-0.06, -0.02, -0.05, 0.03, -0.062, 0.1); s.bezierCurveTo(-0.07, 0.2, 0.06, 0.215, 0.066, 0.1); s.bezierCurveTo(0.055, 0.03, 0.058, -0.02, 0.045, -0.1); s.bezierCurveTo(0.03, -0.135, -0.03, -0.135, -0.045, -0.1); }, 0.02, 0.008);
      const so = M(sole, dark, sx * 0.14, 0.036, 0); so.rotation.x = PI / 2; so.rotation.z = sx * -0.12; g.add(so);
      const boot = new THREE.Group(); boot.position.set(sx * 0.14, 0, 0); boot.rotation.y = sx * 0.12; g.add(boot);
      boot.add(M(sweep([V(0, 0.09, -0.115), V(0, 0.098, -0.03), V(0, 0.085, 0.06), V(0, 0.07, 0.17)], t => [0.052 - 0.014 * t, 0.058 + 0.006 * Math.sin(t * PI)], { n: 40, m: 28, cap: true }), W2));
      boot.add(M(turned([[0.076, 0.085], [0.083, 0.12], [0.08, 0.16], [0.084, 0.175]]), W2, 0, 0, -0.012));
      for (const z of [0.02, 0.07]) { const st = M(new THREE.TorusGeometry(0.057, 0.007, 10, 28, PI), dark, 0, 0.082, z); st.scale.y = 0.95; boot.add(st); }
    }
    // arms and gloves
    for (const sx of [-1, 1]) {
      const sh = M(new THREE.TorusGeometry(0.1, 0.017, 14, 40), alu, sx * 0.262, 1.41, 0); sh.rotation.y = PI / 2; sh.rotation.x = sx * 0.0; sh.rotation.z = 0; g.add(sh);
      const pts = [V(sx * 0.235, 1.415, 0), V(sx * 0.33, 1.385, 0.004), V(sx * 0.385, 1.27, 0.012), V(sx * 0.402, 1.12, 0.035), V(sx * 0.392, 0.97, 0.085), V(sx * 0.38, 0.885, 0.118)];
      g.add(M(sweep(pts, t => 0.094 - 0.031 * t + crease(t + sx) + bell(t, 0.1, 0.32, 4, 0.013) + bell(t, 0.5, 0.68, 5, 0.011), { n: 120, m: 24 }), W));
      const dir = V(0, -0.93, 0.36).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), hand = new THREE.Group(); hand.position.set(sx * 0.38, 0.88, 0.12); hand.quaternion.copy(q); g.add(hand);
      hand.add(ring(0.063, 0.011, alu, 0, 0.004, 0)); hand.add(ring(0.064, 0.008, metal(sx < 0 ? 0xb5472b : 0x2f62a8), 0, 0.022, 0));
      hand.add(M(turned([[0.056, 0.02], [0.05, 0.04], [0.054, 0.052], [0.047, 0.07]]), W2));
      hand.add(M(sweep([V(0, 0.06, 0), V(0, 0.1, 0.002), V(0, 0.15, 0.008)], t => [0.027, 0.046 + 0.004 * Math.sin(t * PI)], { n: 24, m: 24, cap: true, up: V(1, 0, 0) }), W2));
      for (let i = 0; i < 4; i++) {                                      // fingers, slightly curled as in a pressurised glove
        const z = -0.034 + i * 0.0225, len = [0.05, 0.063, 0.066, 0.056][i], y0 = 0.138, f = [V(0, y0, z), V(-sx * 0.006, y0 + len * 0.5, z), V(-sx * 0.026, y0 + len * 0.95, z), V(-sx * 0.05, y0 + len * 1.05, z)];
        hand.add(M(sweep(f, t => 0.0122 - 0.002 * t + bell(t, 0.1, 0.8, 4, 0.0014), { n: 36, m: 14, cap: true }), W2));
        hand.add(M(new THREE.SphereGeometry(0.0118, 10, 8), rubber(0x6d8fb0), f[3].x, f[3].y, f[3].z));
      }
      hand.add(M(sweep([V(-sx * 0.012, 0.085, 0.04), V(-sx * 0.026, 0.115, 0.062), V(-sx * 0.042, 0.148, 0.06)], t => 0.0145 - 0.002 * t, { n: 24, m: 14, cap: true }), W2));
    }
    // helmet: shell with side lamps, gold visor, rim
    const hc = 1.79, S = (r, p0, pl, t0, tl, m) => M(new THREE.SphereGeometry(r, 40, 24, p0, pl, t0, tl), m, 0, hc, 0);
    const back = 1.12, front = PI / 2;
    g.add(M(new THREE.SphereGeometry(0.188, 32, 24), rubber(0x24262a), 0, hc, 0));
    g.add(S(0.2, front - back - 0.08, 2 * back + 0.16, 0.66, 1.5, mat(0xc8902e, 120, 0xffe2a0, { emissive: 0x3a2206, side: THREE.DoubleSide })));
    g.add(S(0.213, front + back, PI * 2 - 2 * back, 0, 2.42, plastic(0xf3f2ed, { side: THREE.DoubleSide }))); g.add(S(0.213, front - back, 2 * back, 0, 0.74, plastic(0xf3f2ed, { side: THREE.DoubleSide })));
    g.add(S(0.213, front - back, 2 * back, 2.08, 0.34, plastic(0xf3f2ed, { side: THREE.DoubleSide })));
    const rim = [], at = (p, t) => { const r = 0.214; return V(-r * Math.cos(p) * Math.sin(t), hc + r * Math.cos(t), r * Math.sin(p) * Math.sin(t)); };
    const N = 14; for (let i = 0; i < N; i++) rim.push(at(front - back + 2 * back * i / N, 0.74)); for (let i = 0; i < N; i++) rim.push(at(front + back, 0.74 + 1.34 * i / N));
    for (let i = 0; i < N; i++) rim.push(at(front + back - 2 * back * i / N, 2.08)); for (let i = 0; i < N; i++) rim.push(at(front - back, 2.08 - 1.34 * i / N));
    g.add(M(sweep(rim, 0.0085, { n: 220, m: 12, closed: true }), metal(0x8f9399)));
    for (const sx of [-1, 1]) {
      const lamp = new THREE.Group(); lamp.position.set(sx * 0.215, hc + 0.045, 0.045); g.add(lamp);
      lamp.add(M(rb(0.045, 0.07, 0.1, 0.018), plastic(0xd9d6cd))); const lens = M(new THREE.CircleGeometry(0.017, 24), glow(0xf4f7ff), 0, 0.012, 0.051); lamp.add(lens); lamp.add(M(new THREE.TorusGeometry(0.018, 0.0035, 10, 28), alu, 0, 0.012, 0.051));
    }
    // backpack with louvres, straps and hoses
    const pack = new THREE.Group(); pack.position.set(0, 1.27, -0.3); g.add(pack);
    pack.add(M(rb(0.5, 0.66, 0.2, 0.07), hard)); pack.add(M(rb(0.38, 0.13, 0.16, 0.05), hard, 0, 0.37, 0.01));
    for (let i = 0; i < 5; i++) pack.add(M(rb(0.3, 0.014, 0.012, 0.0055), rubber(0x5d6066), 0, 0.12 - i * 0.034, -0.101));
    for (const y of [-0.24, 0.24]) { const h = handle(0.24, 0.035, 0.008, alu); h.position.set(0, y, -0.1); h.rotation.y = PI; pack.add(h); }
    for (const sx of [-1, 1]) {
      g.add(M(sweep([V(sx * 0.21, 1.5, -0.24), V(sx * 0.235, 1.555, -0.06), V(sx * 0.2, 1.47, 0.17), V(sx * 0.165, 1.36, 0.225)], () => [0.007, 0.02], { n: 40, m: 12, up: V(0, 0.55, 0.83) }), fabric(0x8d8a80)));
      g.add(M(sweep([V(sx * 0.2, 1.12, -0.3), V(sx * 0.31, 1.1, -0.1), V(sx * 0.275, 1.14, 0.12), V(sx * 0.12, 1.21, 0.245)], t => 0.013 + 0.0014 * Math.sin(t * 190), { n: 170, m: 14 }), rubber(sx < 0 ? 0xa8402c : 0x3565a0)));
    }
    // chest controls: display, switches, dial, gauge
    const box = new THREE.Group(); box.position.set(0, 1.265, 0.262); box.rotation.x = -0.12; g.add(box);
    box.add(M(rb(0.27, 0.15, 0.1, 0.028), plastic(0x6b6f76)));
    const face = sign(0.215, 0.1, (c, w, h) => { c.fillStyle = '#565a61'; c.fillRect(0, 0, w, h); c.fillStyle = '#0f2418'; c.fillRect(w * 0.05, h * 0.12, w * 0.5, h * 0.5); text(c, 'O₂ 8.1 h', w * 0.3, h * 0.27, h * 0.17, '#8ff0a8'); text(c, 'BATT 4.0', w * 0.3, h * 0.47, h * 0.15, '#8ff0a8');
      c.fillStyle = '#f7f5ef'; c.beginPath(); c.arc(w * 0.78, h * 0.4, h * 0.27, 0, PI * 2); c.fill(); c.strokeStyle = '#2c2a26'; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#b23a2a'; c.beginPath(); c.moveTo(w * 0.78, h * 0.4); c.lineTo(w * 0.86, h * 0.26); c.stroke(); text(c, 'FAN    PUMP    COMM', w * 0.31, h * 0.82, h * 0.13, '#f3f1ea'); });
    face.position.z = 0.0505; box.add(face);
    for (let i = 0; i < 3; i++) { const k = M(turned([[0.0001, 0.02], [0.009, 0.019], [0.011, 0.01], [0.011, 0]], 24), metal(0xd0d2d4), -0.08 + i * 0.05, 0.075, 0.01); box.add(k); }
    const led = M(new THREE.SphereGeometry(0.008, 10, 8), glow(0x3fd06a), 0.1, 0.077, 0.02); box.add(led);
    // name tag and mission patch
    const tag = sign(0.15, 0.04, (c, w, h) => { c.fillStyle = '#23508c'; c.fillRect(0, 0, w, h); text(c, 'MERIDIAN-1', w / 2, h / 2 + 4, h * 0.55, '#ffffff'); }); tag.position.set(0.1, 1.445, 0.219); tag.rotation.set(-0.18, 0.3, 0); g.add(tag);
    const patch = sign(0.075, 0.075, (c, w, h) => { c.fillStyle = '#f1efe9'; c.fillRect(0, 0, w, h); c.fillStyle = '#b5532b'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.46, 0, PI * 2); c.fill(); c.fillStyle = '#e9b98a'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.38, 0, PI * 2); c.fill(); c.fillStyle = '#7a3a20'; c.beginPath(); c.moveTo(w * 0.16, h * 0.66); c.lineTo(w * 0.34, h * 0.44); c.lineTo(w * 0.62, h * 0.44); c.lineTo(w * 0.84, h * 0.66); c.closePath(); c.fill(); }, 256);
    patch.position.set(-0.11, 1.445, 0.218); patch.rotation.set(-0.18, -0.32, 0); g.add(patch);
    return { g, led };
  }

  // ---- the frame that holds the suit
  function suitRack() {
    const g = new THREE.Group(), steel = metal(0x9a9da2), pad = rubber(0x4f5359);
    g.add(M(rb(1.25, 0.07, 0.75, 0.03), plastic(0x7a7d83), 0, 0.035, 0));
    for (const x of [-0.24, 0.24]) g.add(M(rb(0.2, 0.012, 0.36, 0.005), pad, x, 0.074, 0.05));
    for (const sx of [-1, 1]) g.add(M(sweep([V(sx * 0.55, 0.05, -0.28), V(sx * 0.56, 1.0, -0.3), V(sx * 0.55, 1.85, -0.3), V(sx * 0.46, 2.12, -0.22), V(sx * 0.3, 2.2, -0.02), V(0, 2.22, 0.04)], 0.026, { n: 80, m: 18 }), steel));
    g.add(M(sweep([V(-0.55, 1.25, -0.32), V(0, 1.27, -0.46), V(0.55, 1.25, -0.32)], 0.02, { n: 40, m: 16 }), steel));
    g.add(M(rb(0.86, 0.045, 0.42, 0.02), plastic(0xb7b4ab), 0, 2.26, -0.06));
    // helmet bag and a spare pair of gloves on the shelf
    g.add(M(puff(0.36, 0.27, 0.32, 0.6), fabric(0x3667a6), -0.2, 2.41, -0.05)); const bh = handle(0.14, 0.05, 0.009, fabric(0x274e80)); bh.rotation.x = -PI / 2; bh.position.set(-0.2, 2.53, -0.05); g.add(bh);
    for (const x of [0.16, 0.29]) g.add(M(sweep([V(x, 2.315, -0.2), V(x, 2.32, -0.05), V(x + 0.01, 2.31, 0.1)], t => [0.03, 0.045 - 0.008 * t], { n: 24, m: 18, cap: true }), fabric(0xd4d1c7)));
    // service unit with a coiled umbilical
    const box = new THREE.Group(); box.position.set(-0.56, 1.5, -0.2); g.add(box); box.add(M(rb(0.17, 0.3, 0.13, 0.03), plastic(0x565a61)));
    const f = sign(0.13, 0.22, (c, w, h) => { c.fillStyle = '#f0eee7'; c.fillRect(0, 0, w, h); text(c, 'SUIT SERVICE', w / 2, h * 0.1, w * 0.12, '#2c2a26'); ['O₂', 'H₂O', 'PWR'].forEach((t, i) => { c.fillStyle = ['#2f7a45', '#2a62b0', '#c98a1e'][i]; c.beginPath(); c.arc(w * 0.27, h * (0.42 + i * 0.2), w * 0.1, 0, PI * 2); c.fill(); text(c, t, w * 0.66, h * (0.42 + i * 0.2), w * 0.17, '#2c2a26'); }); }, 256); f.position.z = 0.066; box.add(f);
    const led = M(new THREE.SphereGeometry(0.011, 10, 8), glow(0x3fd06a), 0.05, 0.128, 0.066); box.add(led);
    const coil = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * PI * 2 * 7; coil.push(V(-0.56 + 0.035 * Math.cos(a), 1.33 - i * 0.0062, -0.17 + 0.035 * Math.sin(a))); } coil.push(V(-0.48, 0.77, -0.2), V(-0.36, 0.86, -0.32), V(-0.24, 1.0, -0.36));
    g.add(M(sweep(coil, 0.0085, { n: 420, m: 8 }), rubber(0x2f3238)));
    return { g, led };
  }

  // ---- console desk: a curved top that follows the wall, tube legs, drawers, headset, mug, notebook. Returns the places of the screens.
  function desk() {
    const g = new THREE.Group(), top = plastic(0xe0dcd2), leg = metal(0x8d9096), R = 4.7;
    g.add(M(bend(rb(2.65, 0.045, 0.82, 0.021, 14), R), top, 0, 0.8, 0)); g.add(M(bend(rb(2.6, 0.03, 0.03, 0.012, 14), R), rubber(0x55585e), 0, 0.768, 0.36));
    g.add(M(bend(rb(2.3, 0.34, 0.025, 0.011, 14), R), plastic(0xb9b5ab), 0, 0.58, -0.32));
    for (const sx of [-1, 1]) g.add(M(sweep([V(sx * 1.14, 0.775, 0.3), V(sx * 1.18, 0.5, 0.4), V(sx * 1.2, 0.06, 0.44), V(sx * 1.2, 0.025, 0.38), V(sx * 1.17, 0.025, -0.05), V(sx * 1.16, 0.06, -0.12), V(sx * 1.13, 0.5, -0.12), V(sx * 1.1, 0.775, -0.12)], 0.022, { n: 110, m: 16 }), leg));
    const dr = new THREE.Group(); dr.position.set(0.78, 0.44, 0.08); g.add(dr); dr.add(M(rb(0.42, 0.62, 0.56, 0.03), plastic(0xc9c5bb)));
    for (let i = 0; i < 3; i++) { dr.add(M(rb(0.37, 0.18, 0.02, 0.009), plastic(0xe3dfd6), 0, 0.195 - i * 0.195, 0.283)); const h = handle(0.13, 0.022, 0.006, leg); h.position.set(0, 0.225 - i * 0.195, 0.29); dr.add(h); }
    const y = 0.8225;
    // mug
    const mug = new THREE.Group(); mug.position.set(0.68, y, 0.2); g.add(mug); mug.add(M(turned([[0.001, 0.004], [0.034, 0.001], [0.041, 0.012], [0.043, 0.06], [0.045, 0.098], [0.0425, 0.1], [0.04, 0.09]]), plastic(0xb5532b)));
    mug.add(M(sweep([V(0.041, 0.08, 0), V(0.068, 0.078, 0), V(0.072, 0.045, 0), V(0.041, 0.024, 0)], 0.0055, { n: 30, m: 10 }), plastic(0xb5532b))); mug.add(M(new THREE.CylinderGeometry(0.04, 0.04, 0.004, 40), rubber(0x3a2114), 0, 0.085, 0));
    // headset
    const hs = new THREE.Group(); hs.position.set(-0.72, y, 0.16); hs.rotation.y = 0.5; g.add(hs);
    const ear = turned([[0.001, 0.03], [0.026, 0.03], [0.037, 0.022], [0.038, 0.008], [0.03, 0.001]]); hs.add(M(ear, rubber(0x3a3d43), -0.075, 0, 0)); hs.add(M(ear, rubber(0x3a3d43), 0.075, 0, 0));
    hs.add(M(sweep([V(-0.075, 0.02, -0.03), V(-0.08, 0.02, -0.1), V(0, 0.02, -0.165), V(0.08, 0.02, -0.1), V(0.075, 0.02, -0.03)], () => [0.009, 0.005], { n: 50, m: 12 }), metal(0x4b4f57)));
    hs.add(M(sweep([V(0.09, 0.018, 0.03), V(0.08, 0.02, 0.09), V(0.02, 0.018, 0.12)], 0.0035, { n: 24, m: 8 }), metal(0x4b4f57))); hs.add(M(new THREE.SphereGeometry(0.009, 10, 8), rubber(0x24262a), 0.018, 0.018, 0.121));
    // notebook and pen
    const nb = sign(0.2, 0.27, (c, w, h) => { c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h); text(c, 'POWER LOG', w / 2, 60, 46, '#2c2a26'); c.strokeStyle = '#a9b8c8'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(40, 120 + i * 44); c.lineTo(w - 40, 120 + i * 44); c.stroke(); } c.strokeStyle = '#35557f'; c.lineWidth = 4; const R = MS.util.rng(5); for (let i = 0; i < 7; i++) { c.beginPath(); for (let x = 50; x < w * (0.5 + R() * 0.35); x += 9) c.lineTo(x, 112 + i * 44 - R() * 20); c.stroke(); } });
    nb.rotation.set(-PI / 2, 0, 0.22); nb.position.set(-0.4, y + 0.0125, 0.23); g.add(nb); const cover = M(rb(0.21, 0.012, 0.28, 0.005), plastic(0x7c3f2a), -0.4, y + 0.006, 0.23); cover.rotation.y = 0.22; g.add(cover);
    const pen = M(sweep([V(-0.28, y + 0.018, 0.12), V(-0.24, y + 0.018, 0.2), V(-0.2, y + 0.01, 0.28)], t => 0.0045, { n: 20, m: 12, cap: true }), metal(0x23508c)); g.add(pen);
    // keyboard: single rounded keys on a slightly raised plate
    const kb = new THREE.Group(); kb.position.set(0, y + 0.012, 0.2); kb.rotation.x = 0.05; g.add(kb); kb.add(M(rb(0.5, 0.018, 0.17, 0.008), plastic(0x3c3f45)));
    const keys = new THREE.InstancedMesh(rb(0.026, 0.012, 0.024, 0.004), plastic(0xd8d6cf), 75), m4 = new THREE.Matrix4(); let n = 0;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) { m4.makeTranslation(-0.217 + c * 0.031, 0.013, -0.058 + r * 0.029); keys.setMatrixAt(n++, m4); } kb.add(keys);
    return { g, bendZ: x => R - Math.cos(x / R) * R };
  }
  function monitor(w, h) {
    const g = new THREE.Group(), shell = plastic(0x34373d);
    g.add(M(rb(w, h, 0.032, 0.014), shell)); g.add(M(rb(w * 0.5, h * 0.55, 0.04, 0.018), shell, 0, 0, -0.025));
    g.add(M(sweep([V(0, -0.02, -0.04), V(0, -0.1, -0.1), V(0, -0.28, -0.1), V(0, -0.44, -0.07)], 0.018, { n: 40, m: 16 }), metal(0x8d9096)));
    g.add(M(turned([[0.0001, 0.018], [0.03, 0.017], [0.085, 0.008], [0.09, 0]]), metal(0x8d9096), 0, -0.447, -0.07));
    g.add(M(new THREE.SphereGeometry(0.004, 10, 8), glow(0x3fd06a), w / 2 - 0.03, -h / 2 + 0.012, 0.016));
    return g;
  }
  function chair() {
    const g = new THREE.Group(), cloth = fabric(0x55657a), alu = metal(0x9a9da2);
    g.add(M(puff(0.48, 0.1, 0.46, 0.55), cloth, 0, 0.5, 0)); g.add(M(turned([[0.0001, 0.425], [0.12, 0.43], [0.2, 0.455], [0.21, 0.47]]), rubber(0x3c3f45)));
    const b = M(bend(rb(0.46, 0.5, 0.05, 0.024, 12), -0.62), cloth, 0, 0.87, 0.255); b.rotation.x = 0.1; g.add(b);
    g.add(M(sweep([V(0, 0.45, 0.1), V(0, 0.44, 0.27), V(0, 0.56, 0.325), V(0, 0.85, 0.3)], () => [0.03, 0.012], { n: 40, m: 14, up: V(1, 0, 0) }), alu));
    for (const sx of [-1, 1]) { g.add(M(sweep([V(sx * 0.2, 0.46, 0.02), V(sx * 0.3, 0.5, 0.02), V(sx * 0.3, 0.68, 0.02)], 0.013, { n: 36, m: 12 }), alu)); g.add(M(rb(0.06, 0.03, 0.26, 0.014), rubber(0x3c3f45), sx * 0.3, 0.69, 0)); }
    g.add(M(turned([[0.045, 0.1], [0.045, 0.24], [0.028, 0.25], [0.028, 0.44]], 28, true), alu));
    for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a); g.add(M(sweep([V(0, 0.125, 0), V(c * 0.15, 0.105, s * 0.15), V(c * 0.29, 0.07, s * 0.29)], t => 0.022 - 0.008 * t, { n: 24, m: 12 }), alu)); const w = M(new THREE.TorusGeometry(0.02, 0.012, 12, 24), rubber(0x2c2e33), c * 0.29, 0.032, s * 0.29); w.rotation.y = -a; g.add(w); }
    return g;
  }

  // ---- bunk, along z, open to +x: drawers, mattress, quilted sleeping bag, pillow, curtain on rings, reading lamp, shelf
  function bunk() {
    const g = new THREE.Group(), body = plastic(0xb9b5ab), alu = metal(0x9a9da2);
    g.add(M(rb(0.98, 0.4, 2.06, 0.05), body, 0, 0.21, 0));
    for (let i = 0; i < 3; i++) { const z = -0.66 + i * 0.66, d = M(rb(0.024, 0.27, 0.6, 0.011), plastic(0xdcd8ce), 0.49, 0.22, z); g.add(d); const h = handle(0.16, 0.026, 0.007, alu); h.rotation.y = PI / 2; h.position.set(0.502, 0.285, z); g.add(h); }
    g.add(M(rb(0.92, 0.14, 1.98, 0.055), fabric(0xe6e2d8), 0, 0.475, 0));
    // sleeping bag: quilted, a little uneven, with the top turned back
    g.add(M(sweep([V(0.02, 0.6, 0.95), V(0.0, 0.625, 0.6), V(0.03, 0.63, 0.1), V(0.0, 0.615, -0.42)], t => { const q = 0.007 * Math.abs(Math.sin(t * PI * 11)); return [0.085 + q + 0.025 * Math.sin(t * PI), 0.34 + 0.05 * Math.sin(Math.min(1, t * 1.25) * PI * 0.55) + q]; }, { n: 130, m: 48, cap: true, capLen: 0.9 }), fabric(0x3f6fa8)));
    g.add(M(sweep([V(-0.36, 0.64, -0.4), V(-0.15, 0.72, -0.43), V(0.15, 0.715, -0.42), V(0.38, 0.63, -0.38)], () => [0.03, 0.085], { n: 40, m: 20, cap: true }), fabric(0xe9b45e)));
    const zip = []; for (let i = 0; i <= 12; i++) zip.push(V(0.2, 0.7225 + 0.006 * Math.sin(i / 12 * PI), 0.72 - i * 0.085)); g.add(M(sweep(zip, 0.006, { n: 60, m: 8 }), metal(0xd8d4c8)));
    const pil = M(puff(0.6, 0.17, 0.38, 0.5), fabric(0xf6f4ee), 0, 0.615, -0.73); pil.rotation.x = -0.12; g.add(pil);
    // canopy, posts, curtain
    g.add(M(rb(1.0, 0.07, 2.08, 0.03), body, 0, 2.15, 0)); for (const z of [-0.98, 0.98]) g.add(M(sweep([V(0.45, 0.4, z), V(0.455, 1.3, z), V(0.45, 2.12, z)], 0.018, { n: 24, m: 16 }), alu));
    g.add(M(sweep([V(0.47, 2.07, -0.98), V(0.475, 2.07, 0), V(0.47, 2.07, 0.98)], 0.01, { n: 24, m: 12 }), alu));
    const c = new THREE.PlaneGeometry(0.78, 1.5, 96, 6), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = 0.5 + 0.5 * (0.75 - y) / 1.5; p.setZ(i, 0.032 * k * Math.sin(x * 58) + 0.008 * Math.sin(x * 21 + y * 3)); p.setX(i, x * (0.93 + 0.07 * k)); } c.computeVertexNormals();
    const cu = M(c, fabric(0x86a6bd, { side: THREE.DoubleSide }), 0.47, 1.295, -0.58); cu.rotation.y = PI / 2; g.add(cu);
    for (let i = 0; i < 8; i++) { const r = M(new THREE.TorusGeometry(0.018, 0.0035, 8, 20), alu, 0.473, 2.06, -0.93 + i * 0.1); g.add(r); }
    // reading lamp on a goose neck
    g.add(M(sweep([V(-0.44, 1.05, -0.86), V(-0.36, 1.12, -0.85), V(-0.3, 1.24, -0.82), V(-0.24, 1.26, -0.76)], 0.008, { n: 40, m: 10 }), alu)); const sh = M(turned([[0.012, 0.05], [0.02, 0.045], [0.045, 0.01], [0.048, 0]]), plastic(0x3c3f45, { side: THREE.DoubleSide }), -0.225, 1.215, -0.735); sh.rotation.set(0.5, 0, -0.35); g.add(sh);
    const bulb = M(new THREE.SphereGeometry(0.02, 10, 8), glow(0xfff0c8), -0.222, 1.222, -0.732); g.add(bulb);
    // shelf: books, a framed photograph, a small wooden boat
    g.add(M(rb(0.24, 0.035, 0.8, 0.015), plastic(0xcfcbc0), -0.36, 1.02, 0.42)); [[0x8a2e2a, 0.19, 0.035], [0x2f5d50, 0.21, 0.028], [0xc79a3c, 0.17, 0.04], [0x35557f, 0.2, 0.03]].reduce((z, [col, h, t]) => { g.add(M(rb(0.14, h, t, 0.006), plastic(col), -0.38, 1.038 + h / 2, z + t / 2)); return z + t + 0.003; }, 0.6);
    const ph = sign(0.17, 0.125, (cv, w, h) => { const s = cv.createLinearGradient(0, 0, 0, h * 0.6); s.addColorStop(0, '#6f9fce'); s.addColorStop(1, '#cfe2ee'); cv.fillStyle = s; cv.fillRect(0, 0, w, h); cv.fillStyle = '#7d9c6a'; cv.beginPath(); cv.moveTo(0, h * 0.62); cv.quadraticCurveTo(w * 0.3, h * 0.36, w * 0.6, h * 0.58); cv.quadraticCurveTo(w * 0.8, h * 0.45, w, h * 0.55); cv.lineTo(w, h); cv.lineTo(0, h); cv.fill(); cv.fillStyle = '#5f8a4a'; cv.fillRect(0, h * 0.72, w, h); cv.fillStyle = '#f3f1ea'; cv.fillRect(w * 0.5, h * 0.5, w * 0.16, h * 0.2); cv.fillStyle = '#b5532b'; cv.beginPath(); cv.moveTo(w * 0.47, h * 0.5); cv.lineTo(w * 0.58, h * 0.36); cv.lineTo(w * 0.69, h * 0.5); cv.fill(); });
    const fr = new THREE.Group(); fr.position.set(-0.36, 1.115, 0.25); fr.rotation.set(0, PI / 2, 0); fr.add(M(rb(0.2, 0.155, 0.018, 0.007), plastic(0x6a4a30))); ph.position.z = 0.0095; fr.add(ph); g.add(fr);
    return g;
  }

  // ---- galley, along z, open to -x: counter with drawers, sink and tap, water dispenser, food warmer, lockers, meal pouches
  function galley(tex) {
    const g = new THREE.Group(), body = plastic(0xd3cfc5), front = plastic(0xe8e5dc), alu = metal(0xa9adb2), fx = -0.4;
    g.add(M(rb(0.78, 0.8, 2.04, 0.045), body, 0, 0.47, 0)); g.add(M(rb(0.7, 0.08, 1.96, 0.02), rubber(0x55585e), 0.03, 0.045, 0)); g.add(M(rb(0.86, 0.045, 2.1, 0.021), plastic(0x8f8c84), -0.02, 0.895, 0));
    ['DRINK BAGS', 'UTENSILS', 'WIPES', 'WASTE · WET'].forEach((t, i) => {
      const z = -0.75 + i * 0.5; for (const [y, h] of i < 2 ? [[0.71, 0.24], [0.44, 0.24], [0.2, 0.2]] : [[0.47, 0.72]]) { g.add(M(rb(0.022, h, 0.465, 0.01), front, fx + 0.008, y, z)); const hd = handle(0.17, 0.028, 0.0075, alu); hd.rotation.y = -PI / 2; hd.position.set(fx - 0.002, y + h / 2 - 0.06, z); g.add(hd); }
      const l = sign(0.24, 0.05, (c, w, h) => { c.fillStyle = '#f8f6f0'; c.fillRect(0, 0, w, h); text(c, t, w / 2, h / 2 + 3, h * 0.62, '#2c2a26'); }); l.rotation.y = -PI / 2; l.position.set(fx - 0.0045, i < 2 ? 0.665 : 0.66, z); g.add(l);
    });
    // sink with a swan-neck tap
    const sink = M(turned([[0.0001, -0.08], [0.09, -0.075], [0.14, -0.045], [0.155, 0], [0.165, 0.004], [0.17, 0]]), metal(0xb4b8bc, { side: THREE.DoubleSide }), -0.1, 0.921, 0.32); g.add(sink); g.add(M(new THREE.CircleGeometry(0.15, 40).rotateX(-PI / 2), metal(0x6d7176), -0.1, 0.9185, 0.32)); g.add(ring(0.16, 0.008, alu, -0.1, 0.92, 0.32));
    g.add(M(sweep([V(0.15, 0.92, 0.32), V(0.15, 1.12, 0.32), V(0.09, 1.21, 0.32), V(-0.02, 1.2, 0.32), V(-0.06, 1.1, 0.32)], 0.013, { n: 60, m: 16 }), alu)); g.add(M(turned([[0.03, 0], [0.028, 0.02], [0.016, 0.035]]), alu, 0.15, 0.918, 0.32));
    // water dispenser
    const d = new THREE.Group(); d.position.set(0.1, 0.918, 0.78); g.add(d); d.add(M(rb(0.34, 0.46, 0.34, 0.06), front, 0, 0.24, 0)); d.add(M(rb(0.12, 0.2, 0.24, 0.03), rubber(0x4b4e54), -0.135, 0.14, 0));
    const ds = sign(0.21, 0.1, (c, w, h) => { c.fillStyle = '#10261a'; c.fillRect(0, 0, w, h); text(c, 'WATER READY', w / 2, h * 0.3, h * 0.24, '#8ff0a8'); text(c, 'HOT 79 °C', w / 2, h * 0.7, h * 0.24, '#8ff0a8'); }); ds.rotation.y = -PI / 2; ds.position.set(-0.1712, 0.365, 0); d.add(ds);
    for (const z of [-0.055, 0.055]) d.add(M(turned([[0.008, 0], [0.012, 0.012], [0.014, 0.05]]), metal(z < 0 ? 0xb5472b : 0x3565a0), -0.165, 0.19, z)); const pouch = M(puff(0.05, 0.13, 0.09, 0.6), mat(0xcfe4ee, 60, 0x888888, { transparent: true, opacity: 0.75 }), -0.2, 0.075, 0.055); d.add(pouch);
    // food warmer
    const w = new THREE.Group(); w.position.set(0.05, 0.918, -0.25); g.add(w); w.add(M(rb(0.46, 0.32, 0.56, 0.05), front, 0, 0.165, 0)); w.add(M(rb(0.02, 0.23, 0.38, 0.009), mat(0x26282c, 90, 0x777777), -0.228, 0.17, -0.055)); const wh = handle(0.19, 0.03, 0.008, alu, true); wh.rotation.y = -PI / 2; wh.position.set(-0.236, 0.17, 0.105); w.add(wh);
    for (const y of [0.24, 0.17]) { const k = M(turned([[0.0001, 0.018], [0.014, 0.017], [0.02, 0.008], [0.021, 0]]), metal(0x777a80), -0.23, y, 0.21); k.rotation.z = PI / 2; w.add(k); } const led = M(new THREE.SphereGeometry(0.009, 10, 8), glow(0xe0a030), -0.23, 0.1, 0.21); w.add(led);
    // meal pouches in a tray
    g.add(M(rb(0.36, 0.03, 0.4, 0.013), plastic(0xb7b4ab), -0.12, 0.932, -0.78)); [['LENTIL STEW', '#c4702a'], ['PASTA', '#5d8a3c'], ['PORRIDGE', '#c39a3c'], ['BEAN CHILLI', '#a6493a']].forEach(([t, c], i) => {
      const o = new THREE.Group(); o.position.set(-0.2 + (i % 2) * 0.16, 0.975 + Math.floor(i / 2) * 0.05, -0.87 + Math.floor(i / 2) * 0.04 + (i % 2) * 0.02 + (i > 1 ? 0.1 : 0)); o.rotation.y = 0.25 * (i - 1.5); g.add(o); o.add(M(puff(0.15, 0.055, 0.22, 0.4), mat(new THREE.Color(c), 40, 0x555555)));
      const l = sign(0.1, 0.06, (cv, W, H) => { cv.fillStyle = '#f8f6f0'; cv.fillRect(0, 0, W, H); text(cv, t.split(' ')[0], W / 2, H * 0.32, H * 0.28, '#2c2a26'); text(cv, t.split(' ')[1] || '830 kcal', W / 2, H * 0.72, H * 0.28, '#2c2a26'); }, 256); l.rotation.set(-PI / 2, 0, -PI / 2); l.position.y = 0.0282; o.add(l); });
    // lockers
    ['SOL 1–90', 'SOL 91–180', 'SOL 181–270', 'SOL 271–355'].forEach((t, i) => { const z = -0.765 + i * 0.51; const o = new THREE.Group(); o.position.set(0.18, 2.06, z); g.add(o); o.add(M(rb(0.52, 0.72, 0.5, 0.045), body)); o.add(M(rb(0.026, 0.64, 0.43, 0.012), front, -0.262, 0, 0));
      const l = sign(0.32, 0.17, (c, W, H) => { c.fillStyle = '#f8f6f0'; c.fillRect(0, 0, W, H); c.fillStyle = '#2f7a45'; c.fillRect(0, 0, W, H * 0.12); text(c, 'FOOD', W / 2, H * 0.4, H * 0.32, '#2c2a26'); text(c, t, W / 2, H * 0.75, H * 0.25, '#2c2a26'); }); l.rotation.y = -PI / 2; l.position.set(-0.2762, 0.1, 0); o.add(l);
      const h = handle(0.17, 0.03, 0.008, alu); h.rotation.y = -PI / 2; h.position.set(-0.274, -0.22, 0); o.add(h); });
    return { g, led };
  }

  // ---- hand tools, each about 40 cm long, lying in the plane z = 0 with the handle down
  function tool(kind) {
    const g = new THREE.Group(), wood = mat(0xa5713f, 25, 0x2a2a2a), steel = metal(0xa3a8ad), grip = rubber(0x30343a);
    const haft = (y0, y1, m) => M(sweep([V(0, y0, 0), V(0, (y0 + y1) / 2, 0), V(0, y1, 0)], t => 0.0135 + 0.003 * Math.cos(t * PI * 2), { n: 40, m: 18, cap: true }), m);
    if (kind === 'brush') {
      g.add(haft(-0.2, 0.09, wood)); g.add(M(rb(0.13, 0.05, 0.035, 0.015), wood, 0, 0.11, 0)); const R = MS.util.rng(9);
      const b = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0012, 0.0018, 0.08, 4, 1, true), mat(0xe2cfa0, 5, 0x111111), 260), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      for (let i = 0; i < 260; i++) { const x = (R() - 0.5) * 0.115; q.setFromEuler(new THREE.Euler((R() - 0.5) * 0.25, 0, -x * 1.6 + (R() - 0.5) * 0.12)); m4.compose(V(x * 1.06, 0.168, (R() - 0.5) * 0.022), q, V(1, 1, 1)); b.setMatrixAt(i, m4); } g.add(b);
    } else if (kind === 'hammer') {
      g.add(haft(-0.2, 0.17, wood)); g.add(M(sweep([V(0, -0.19, 0), V(0, -0.13, 0), V(0, -0.07, 0)], 0.018, { n: 24, m: 18, cap: true }), grip));
      g.add(M(sweep([V(0.075, 0.165, 0), V(0.02, 0.168, 0), V(-0.03, 0.168, 0), V(-0.085, 0.15, 0), V(-0.12, 0.125, 0)], t => [0.021 * (t < 0.5 ? 1 : 1 - (t - 0.5) * 1.7), 0.019 * (t < 0.5 ? 1 : 1 - (t - 0.5) * 1.1)], { n: 60, m: 24 }), steel)); const f = M(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 32), steel, 0.08, 0.165, 0); f.rotation.z = PI / 2; g.add(f);
    } else if (kind === 'shovel') {
      g.add(haft(-0.2, 0.1, wood)); g.add(M(sweep([V(0, 0.05, 0), V(0, 0.1, 0), V(0, 0.15, 0.004)], t => 0.02 - 0.006 * t, { n: 20, m: 20 }), steel));
      const geo = new THREE.PlaneGeometry(1, 1, 20, 24), q = geo.attributes.position;                // a dished blade with a rounded point
      for (let i = 0; i < q.count; i++) { const v = q.getY(i) + 0.5, u = q.getX(i) * 2, hw = v < 0.12 ? 0.05 + 0.017 * Math.sin(v / 0.12 * PI / 2) : v < 0.55 ? 0.067 : 0.067 * Math.sqrt(Math.max(0, 1 - ((v - 0.55) / 0.45) ** 2)); q.setXYZ(i, u * hw, v * 0.17, 5 * (u * hw) ** 2 + 0.9 * Math.max(0, v * 0.17 - 0.06) ** 2); }
      geo.computeVertexNormals(); g.add(M(geo, metal(0xa3a8ad, { side: THREE.DoubleSide }), 0, 0.125, -0.002));
      g.add(M(sweep([V(0, 0.12, 0.006), V(0, 0.19, 0.004), V(0, 0.25, 0.006)], t => 0.0065 - 0.0045 * t, { n: 20, m: 12, cap: true }), steel));
    } else if (kind === 'wrench') {
      const p = plate(s => { s.moveTo(-0.011, -0.16); s.lineTo(-0.012, 0.12); s.bezierCurveTo(-0.045, 0.135, -0.05, 0.175, -0.03, 0.2); s.lineTo(-0.014, 0.206); s.lineTo(-0.014, 0.17); s.lineTo(0.0, 0.158); s.lineTo(0.014, 0.17); s.lineTo(0.014, 0.206); s.lineTo(0.03, 0.2); s.bezierCurveTo(0.05, 0.175, 0.045, 0.135, 0.012, 0.12); s.lineTo(0.011, -0.16); s.absarc(0, -0.175, 0.027, 0.95, PI - 0.95, true); const h = new THREE.Path(); h.absarc(0, -0.18, 0.013, 0, PI * 2, false); s.holes.push(h); }, 0.007, 0.003); g.add(M(p, steel, 0, 0, -0.004));
    } else {
      g.add(M(sweep([V(0, -0.2, 0), V(0, -0.1, 0), V(0, 0.0, 0)], t => 0.02 + 0.003 * Math.sin(t * PI * 3), { n: 40, m: 24, cap: true }), mat(0xc25a24, 30, 0x333333))); g.add(M(new THREE.CylinderGeometry(0.0045, 0.0045, 0.19, 20), steel, 0, 0.09, 0)); g.add(M(rb(0.012, 0.022, 0.004, 0.0015), steel, 0, 0.193, 0)); g.add(M(turned([[0.02, 0], [0.014, 0.018], [0.006, 0.025]]), grip, 0, -0.004, 0));
    }
    return g;
  }
  // a right-hand suit glove as its wearer sees it: gripping an upright handle, or open
  function glove(grip) {
    const g = new THREE.Group(), W = fabric(0xeceae3), W2 = fabric(0xdad7cd), tip = rubber(0x6d8fb0), alu = metal(0xa9adb2), folds = (t, n) => 0.0016 * Math.cos(t * PI * 2 * n);
    if (grip) {
      g.add(M(sweep([V(0.052, -0.05, -0.002), V(0.054, 0.0, -0.006), V(0.045, 0.048, -0.004)], t => [0.03, 0.036 + 0.006 * Math.sin(t * PI)], { n: 30, m: 28, cap: true, up: V(1, 0, 0) }), W));
      for (let i = 0; i < 4; i++) {
        const y = 0.043 - i * 0.0275, R = 0.034, f = [-0.75, 0.1, 0.9, 1.7, 2.5, 3.25, 3.85].map((a, k) => V(R * Math.cos(-a) + (k === 0 ? 0.012 : 0), y - 0.002 * k, R * Math.sin(-a)));   // round the back and the left side to the front
        g.add(M(sweep(f, t => 0.0152 - 0.0015 * t + folds(t, 7), { n: 90, m: 18, cap: true }), W2)); g.add(M(sweep([f[5], f[5].clone().lerp(f[6], 0.6), f[6]], 0.0151, { n: 20, m: 18, cap: true }), tip));
      }
      g.add(M(sweep([V(0.058, -0.012, 0.022), V(0.04, 0.024, 0.044), V(0.012, 0.05, 0.047), V(-0.012, 0.06, 0.042)], t => 0.0185 - 0.004 * t + folds(t, 5) * 0.7, { n: 60, m: 20, cap: true }), W)); g.add(M(sweep([V(0.004, 0.0545, 0.0455), V(-0.006, 0.058, 0.044), V(-0.014, 0.0605, 0.0415)], 0.0155, { n: 16, m: 18, cap: true }), tip));
    } else {
      g.add(M(sweep([V(0.05, -0.05, 0), V(0.04, 0.01, 0), V(0.03, 0.07, 0)], t => [0.028, 0.05 + 0.006 * Math.sin(t * PI)], { n: 30, m: 32, cap: true, up: V(0, 0, 1) }), W));
      [[-0.012, 0.075, -0.034, 0.165], [0.014, 0.084, 0.004, 0.19], [0.042, 0.082, 0.042, 0.183], [0.066, 0.068, 0.078, 0.152]].forEach(([x0, y0, x1, y1]) => { const m = V((x0 + x1) / 2, (y0 + y1) / 2, 0.01); g.add(M(sweep([V(x0, y0 - 0.02, 0), m, V(x1, y1, -0.012)], t => 0.0155 - 0.0025 * t + folds(t, 7), { n: 70, m: 18, cap: true }), W2)); g.add(M(sweep([m.clone().lerp(V(x1, y1, -0.012), 0.72), m.clone().lerp(V(x1, y1, -0.012), 0.88), V(x1, y1 + 0.001, -0.012)], 0.0142, { n: 16, m: 18, cap: true }), tip)); });
      g.add(M(sweep([V(0.02, -0.03, 0.012), V(-0.025, 0.005, 0.018), V(-0.052, 0.05, 0.014)], t => 0.0185 - 0.004 * t + folds(t, 5) * 0.7, { n: 60, m: 20, cap: true }), W2)); g.add(M(new THREE.SphereGeometry(0.015, 10, 8), tip, -0.052, 0.051, 0.014));
    }
    // wrist: bearing ring and the sleeve with its folds
    const d = V(0.5, -0.86, 0.12).normalize(), w = V(0.055, -0.045, 0), at = k => w.clone().addScaledVector(d, k), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d);
    g.add(M(sweep([at(-0.01), at(0.02), at(0.05)], t => 0.04 + 0.004 * t, { n: 20, m: 32 }), W2));
    for (const [k, r, m] of [[0.05, 0.047, alu], [0.064, 0.048, metal(0x2f62a8)]]) { const o = new THREE.Group(); o.position.copy(at(k)); o.quaternion.copy(q); o.add(ring(r, 0.008, m, 0, 0, 0)); g.add(o); }
    g.add(M(sweep([at(0.065), at(0.2), at(0.42)], t => 0.05 + 0.022 * t + 0.003 * Math.sin(t * 60) * (1 - t * 0.6), { n: 120, m: 36 }), W));
    return g;
  }
  // pictures of the tools for the belt and of the gloved hand holding them, drawn once from the same shapes
  let pics = null;
  const PIC = 0.62;                                                       // metres across one picture; the grip is in the middle
  function toolPictures() {
    if (pics) return pics;
    pics = { icon: {}, held: {} }; let r;
    try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return pics; }
    r.setSize(640, 640, false); r.setClearColor(0, 0);
    const cam = new THREE.OrthographicCamera(-PIC / 2, PIC / 2, PIC / 2, -PIC / 2, 0.1, 5); cam.position.set(0, 0, 2);
    const shoot = o => { const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7468, 0.75)); const l = new THREE.DirectionalLight(0xffffff, 0.62); l.position.set(-1.2, 1.6, 1.5); s.add(l); s.add(o); r.render(s, cam); const c = document.createElement('canvas'); c.width = c.height = 640; c.getContext('2d').drawImage(r.domElement, 0, 0); s.traverse(x => x.geometry && x.geometry.dispose()); return c; };
    for (const id of ['hands', 'brush', 'shovel', 'hammer', 'wrench']) {
      const held = new THREE.Group(); held.add(glove(id !== 'hands')); if (id !== 'hands') { const t = tool(id); t.position.y = 0.055; held.add(t); } held.rotation.set(0.12, -0.3, 0); pics.held[id] = shoot(held);
      const ic = new THREE.Group(); if (id === 'hands') { const h = glove(false); h.position.set(-0.03, -0.03, 0); ic.add(h); } else ic.add(tool(id)); ic.scale.setScalar(1.25); pics.icon[id] = shoot(ic);
    }
    r.dispose(); if (r.forceContextLoss) r.forceContextLoss(); return pics;
  }
  // peg board with four tools; the bench under it with drawers and a toolbox. Facing +z.
  function toolBoard() {
    const g = new THREE.Group(), kinds = ['brush', 'wrench', 'hammer', 'driver'], names = ['BRUSH', 'WRENCH', 'HAMMER', 'DRIVER'];
    g.add(M(rb(1.42, 0.86, 0.045, 0.02), plastic(0xc4c0b5)));
    const face = sign(1.36, 0.8, (c, w, h) => { c.fillStyle = '#e4e0d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3ad9f'; for (let y = 24; y < h - 90; y += 34) for (let x = 24; x < w; x += 34) { c.beginPath(); c.arc(x, y, 4, 0, PI * 2); c.fill(); }
      c.fillStyle = '#f8f6f0'; c.fillRect(0, h - 130, w, 130); names.forEach((t, i) => text(c, t, w * (i + 0.5) / 4, h - 88, 34, '#2c2a26')); text(c, 'RETURN AFTER USE', w / 2, h - 32, 40, '#a3431f'); }, 1024); face.position.z = 0.0235; g.add(face);
    kinds.forEach((k, i) => { const t = tool(k); t.position.set(1.36 * ((i + 0.5) / 4 - 0.5), 0.06, 0.05); g.add(t); for (const sx of [-1, 1]) g.add(M(sweep([V(t.position.x + sx * 0.026, 0.1, 0.02), V(t.position.x + sx * 0.026, 0.1, 0.06), V(t.position.x + sx * 0.026, 0.115, 0.08)], 0.004, { n: 16, m: 8, cap: true }), metal(0x777a80))); });
    return g;
  }
  function bench() {
    const g = new THREE.Group(), alu = metal(0xa9adb2);
    g.add(M(rb(1.3, 0.5, 0.46, 0.035), plastic(0xb9b5ab), 0, 0.27, 0)); g.add(M(rb(1.36, 0.045, 0.52, 0.02), plastic(0x8a6a48), 0, 0.54, 0));
    for (let i = 0; i < 3; i++) for (const y of [0.385, 0.165]) { g.add(M(rb(0.4, 0.2, 0.02, 0.009), plastic(0xdcd8ce), -0.42 + i * 0.42, y, 0.232)); const h = handle(0.13, 0.024, 0.0065, alu); h.position.set(-0.42 + i * 0.42, y + 0.045, 0.24); g.add(h); }
    const b = new THREE.Group(); b.position.set(0.3, 0.565, 0); b.rotation.y = 0.25; g.add(b); const red = mat(0xb23a2a, 50, 0x555555); b.add(M(rb(0.44, 0.15, 0.22, 0.03), red, 0, 0.077, 0)); b.add(M(rb(0.45, 0.06, 0.23, 0.028), red, 0, 0.178, 0)); const h = handle(0.2, 0.06, 0.009, alu); h.rotation.x = -PI / 2; h.position.set(0, 0.2, 0); b.add(h); for (const x of [-0.13, 0.13]) b.add(M(rb(0.035, 0.05, 0.012, 0.005), alu, x, 0.15, 0.116));
    // a vice
    const v = new THREE.Group(); v.position.set(-0.4, 0.565, 0.08); g.add(v); const blue = mat(0x3c5f86, 40, 0x444444); v.add(M(turned([[0.07, 0], [0.065, 0.02], [0.04, 0.035], [0.04, 0.06]]), blue)); v.add(M(rb(0.14, 0.05, 0.1, 0.015), blue, 0, 0.08, -0.03)); for (const z of [-0.05, 0.075]) v.add(M(rb(0.14, 0.07, 0.03, 0.01), blue, 0, 0.125, z)); const sc = M(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 20), alu, 0, 0.085, 0.1); sc.rotation.x = PI / 2; v.add(sc); v.add(M(sweep([V(-0.06, 0.085, 0.19), V(0, 0.085, 0.19), V(0.06, 0.085, 0.19)], 0.005, { n: 12, m: 10, cap: true }), alu));
    return g;
  }
  function extinguisher() {
    const g = new THREE.Group(), red = mat(0xc03a28, 80, 0x888888);
    g.add(M(turned([[0.0001, 0], [0.06, 0.002], [0.076, 0.02], [0.077, 0.1], [0.077, 0.36], [0.07, 0.41], [0.04, 0.45], [0.024, 0.46], [0.024, 0.48]]), red)); g.add(M(new THREE.CylinderGeometry(0.02, 0.022, 0.05, 28), metal(0xc2b070), 0, 0.5, 0));
    g.add(M(sweep([V(0, 0.525, -0.01), V(0, 0.55, 0.04), V(0, 0.55, 0.11)], () => [0.006, 0.011], { n: 20, m: 12, cap: true }), rubber(0x2c2e33))); g.add(M(sweep([V(0, 0.5, 0.015), V(0, 0.505, 0.06), V(0, 0.5, 0.1)], () => [0.005, 0.01], { n: 20, m: 12, cap: true }), rubber(0x2c2e33)));
    g.add(M(sweep([V(0.02, 0.5, 0), V(0.09, 0.51, 0), V(0.11, 0.4, 0.01), V(0.09, 0.22, 0.02)], 0.009, { n: 50, m: 12 }), rubber(0x2c2e33))); const n = M(turned([[0.012, 0.1], [0.012, 0.06], [0.026, 0]]), rubber(0x2c2e33), 0.09, 0.13, 0.02); g.add(n);
    const l = M(new THREE.CylinderGeometry(0.0778, 0.0778, 0.17, 40, 1, true, -0.95, 1.9), new THREE.MeshLambertMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#f8f6f0'; q.fillRect(0, 0, 256, 256); text(q, 'CO₂', 128, 80, 84, '#b23a2a'); text(q, 'FIRE', 128, 160, 60, '#2c2a26'); text(q, 'EXTINGUISHER', 128, 216, 32, '#2c2a26'); return new THREE.CanvasTexture(c); })() }), 0, 0.24, 0); g.add(l); g.add(ring(0.079, 0.006, metal(0x8d9096), 0, 0.36, 0));
    return g;
  }
  // join the parts of one thing that share a material into one mesh, so that the computer draws a few pieces instead of dozens
  // (lamps, pictures and transparent parts stay separate)
  function fuse(root) {
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), sets = {}, drop = [];
    root.traverse(o => {
      const m = o.material; if (!o.isMesh || o.isInstancedMesh || Array.isArray(m) || !m.isMeshPhongMaterial || m.transparent || m.map) return;
      const k = [m.color.getHex(), m.shininess, m.specular.getHex(), m.emissive.getHex(), m.side, m.bumpMap ? 1 : 0].join(); (sets[k] = sets[k] || { m, list: [] }).list.push(o); drop.push(o);
    });
    for (const { m, list } of Object.values(sets)) {
      const pos = [], nor = [], uv = [], idx = []; let base = 0;
      for (const o of list) {
        const g = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)), n = g.attributes.position.count;
        for (const [a, to] of [[g.attributes.position, pos], [g.attributes.normal, nor], [g.attributes.uv, uv]]) for (const v of a.array) to.push(v);
        if (g.index) for (const i of g.index.array) idx.push(base + i); else for (let i = 0; i < n; i++) idx.push(base + i);
        base += n;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); root.add(new THREE.Mesh(g, m));
    }
    drop.forEach(o => o.parent.remove(o)); return root;
  }
  const fused = f => (...a) => { const r = f(...a); fuse(r.g || r); return r; };
  return { suit: fused(suit), suitRack: fused(suitRack), desk: fused(desk), monitor: fused(monitor), chair: fused(chair), bunk: fused(bunk), galley: fused(galley), tool, toolBoard: fused(toolBoard), bench: fused(bench), extinguisher: fused(extinguisher), toolPictures, sweep, turned, puff, rb, bend, plate, handle, plastic, metal, rubber, fabric, mat, M, V, ring };
})();
