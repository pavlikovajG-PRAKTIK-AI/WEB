/* Mesa Station — the machines outdoors: fission reactor, pipework of the propellant plant, water extractor,
   landing pad rim and lamps, solar panels. Looks only: what blocks the way is set in js/solid.js. Used by js/world.js. */
window.MS = window.MS || {};

MS.tech3d = (function () {
  const U = MS.util, PI = Math.PI, TAU = PI * 2;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mats = {};
  const paint = (color, shininess, specular) => mats[color + ':' + shininess] || (mats[color + ':' + shininess] =
    new THREE.MeshPhongMaterial({ color, shininess: shininess == null ? 18 : shininess, specular: specular || 0x333333 }));
  const WHITE = 0xdcd9d2, GREY = 0x8e8b85, DARK = 0x3a3836, STEEL = 0xaaa8a2, COPPER = 0xb07a52, GOLD = 0xc89a40;

  function add(to, geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat.isMaterial ? mat : paint(mat)); m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = m.receiveShadow = true; to.add(m); return m;
  }
  const lathe = (profile, seg) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), seg || 40);
  // all fixed parts of a group joined into one mesh for each material, so that they are drawn in a few calls
  function bake(root) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), sets = new Map(), done = [];
    root.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const key = m.material.uuid + m.castShadow;
      if (!sets.has(key)) sets.set(key, { mat: m.material, cast: m.castShadow, list: [] });
      sets.get(key).list.push(g); done.push(m);
    });
    done.forEach(m => m.parent.remove(m));
    sets.forEach(({ mat, cast, list }) => {
      const out = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const a = new Float32Array(list.reduce((n, g) => n + g.attributes.position.count * size, 0));
        let at = 0; for (const g of list) { if (g.attributes[name]) a.set(g.attributes[name].array, at); at += g.attributes.position.count * size; }
        out.setAttribute(name, new THREE.BufferAttribute(a, size));
      }
      const m = new THREE.Mesh(out, mat); m.castShadow = cast; m.receiveShadow = true; root.add(m);
    });
    return root;
  }
  // a short round part with softly rounded rims (flange, disc, drum)
  function puck(r, h, seg) {
    const e = Math.min(h * 0.3, r * 0.3);
    return lathe([[0, 0], [r - e, 0], [r - e * 0.3, e * 0.3], [r, e], [r, h - e], [r - e * 0.3, h - e * 0.3], [r - e, h], [0, h]], seg);
  }
  const box = (w, h, d, r) => U.roundedBoxGeo(w, h, d, r == null ? Math.min(0.1, 0.2 * Math.min(w, h, d)) : r, 3);
  const torus = (R, r, seg) => new THREE.TorusGeometry(R, r, 10, seg || 40);
  // a pipe through the points, with bends rounded to the radius "bend"
  function pipe(to, pts, r, mat, bend) {
    const P = pts.map(p => V(p[0], p[1], p[2])), path = new THREE.CurvePath(), b = bend || r * 3.5;
    let from = P[0];
    for (let i = 1; i < P.length - 1; i++) {
      const inD = P[i].clone().sub(P[i - 1]), outD = P[i + 1].clone().sub(P[i]);
      const a = P[i].clone().addScaledVector(inD.clone().normalize(), -Math.min(b, inD.length() / 2));
      const c = P[i].clone().addScaledVector(outD.clone().normalize(), Math.min(b, outD.length() / 2));
      if (from.distanceTo(a) > 1e-3) path.add(new THREE.LineCurve3(from, a));
      path.add(new THREE.QuadraticBezierCurve3(a, P[i], c)); from = c;
    }
    path.add(new THREE.LineCurve3(from, P[P.length - 1]));
    let len = path.getLength();
    return add(to, new THREE.TubeGeometry(path, Math.min(240, Math.ceil(len * 14) + 8), r, 12), mat);
  }
  // collar with bolts round a pipe; dir: 'x', 'y' or 'z'
  function flange(to, x, y, z, r, dir) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    add(g, puck(r * 1.7, r * 0.8, 24), GREY, 0, -r * 0.4, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(g, puck(r * 0.22, r * 1.15, 8), DARK, Math.cos(a) * r * 1.35, -r * 0.575, Math.sin(a) * r * 1.35); }
    if (dir === 'x') g.rotation.z = PI / 2; if (dir === 'z') g.rotation.x = PI / 2;
    to.add(g);
  }
  function valve(to, x, y, z, color) {      // a body on the pipe, a stem and a handwheel with spokes
    add(to, new THREE.SphereGeometry(0.15, 20, 14), STEEL, x, y, z);
    add(to, puck(0.035, 0.3, 10), STEEL, x, y, z);
    add(to, torus(0.15, 0.022, 32), color, x, y + 0.3, z).rotation.x = PI / 2;
    for (let i = 0; i < 3; i++) { const s = add(to, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), color, x, y + 0.3, z); s.rotation.order = 'YXZ'; s.rotation.set(PI / 2, i * PI / 3, 0); }
  }
  let gaugeMat;
  function gauge(to, x, y, z) {
    if (!gaugeMat) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#222'; g.lineWidth = 3;
      for (let i = 0; i <= 10; i++) { const a = PI * 0.75 + i / 10 * PI * 1.5; g.beginPath(); g.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); g.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); g.stroke(); }
      g.strokeStyle = '#b3261e'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(94, 34); g.stroke();
      gaugeMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0xb8b4ac });
    }
    add(to, new THREE.CylinderGeometry(0.02, 0.02, 0.18, 8), STEEL, x, y - 0.14, z);
    add(to, puck(0.11, 0.08, 24), DARK, x, y, z - 0.04).rotation.x = PI / 2;
    add(to, new THREE.CircleGeometry(0.095, 24), gaugeMat, x, y, z + 0.042).castShadow = false;
  }
  function ladder(to, x, z, y0, y1, turn) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn || 0;
    for (const dx of [-0.19, 0.19]) pipe(g, [[dx, y0, 0], [dx, y1, 0], [dx, y1 + 0.35, -0.22]], 0.022, GOLD, 0.15);
    for (let y = y0 + 0.2; y < y1; y += 0.3) add(g, new THREE.CylinderGeometry(0.016, 0.016, 0.38, 8), GOLD, 0, y, 0).rotation.z = PI / 2;
    for (let y = y0 + 0.5; y < y1; y += 1.6) for (const dx of [-0.19, 0.19]) add(g, box(0.04, 0.04, 0.2), DARK, dx, y, -0.1);
    to.add(g);
  }
  function place(scene, H, x, z) { const g = new THREE.Group(); g.position.set(x, H(x, z), z); scene.add(g); return g; }

  // ---- small fission reactor in the manner of NASA's Kilopower: a shielded core low down, sodium heat pipes up to
  //      Stirling converters, and an umbrella-shaped radiator that sheds the waste heat
  function reactor(scene, H, rx, rz) {
    const g = place(scene, H, rx, rz);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; pipe(g, [[Math.cos(a) * 0.6, 0.45, Math.sin(a) * 0.6], [Math.cos(a) * 0.95, 0.08, Math.sin(a) * 0.95]], 0.06, GREY); add(g, puck(0.17, 0.08, 20), DARK, Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95); }
    add(g, lathe([[0, 0.15], [0.5, 0.17], [0.72, 0.3], [0.82, 0.55], [0.82, 1.15], [0.74, 1.38], [0.55, 1.52], [0.3, 1.58], [0, 1.6]], 56), paint(0x9c9a94, 30));   // shield and core
    for (const y of [0.6, 1.1]) add(g, torus(0.825, 0.035, 64), DARK, 0, y, 0).rotation.x = PI / 2;
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; add(g, torus(0.08, 0.025, 20), GOLD, Math.cos(a) * 0.62, 1.5, Math.sin(a) * 0.62).rotation.y = -a; }
    add(g, puck(0.22, 1.35, 32), STEEL, 0, 1.55, 0);
    for (let i = 0; i < 8; i++) {                                    // heat pipes
      const a = (i + 0.5) / 8 * TAU, c = Math.cos(a), s = Math.sin(a);
      pipe(g, [[c * 0.24, 1.55, s * 0.24], [c * 0.38, 1.85, s * 0.38], [c * 0.38, 2.75, s * 0.38], [c * 0.2, 3.15, s * 0.2]], 0.032, COPPER, 0.22);
    }
    for (let i = 0; i < 4; i++) {                                    // Stirling converters with their generator cans
      const a = i / 4 * TAU, u = new THREE.Group(); u.rotation.y = a; g.add(u);
      add(u, puck(0.17, 0.55, 28), WHITE, 0.62, 2.05, 0);
      add(u, puck(0.1, 0.22, 20), DARK, 0.62, 2.6, 0);
      for (let k = 0; k < 4; k++) add(u, torus(0.175, 0.012, 28), STEEL, 0.62, 2.15 + k * 0.09, 0).rotation.x = PI / 2;
      pipe(u, [[0.2, 2.3, 0], [0.5, 2.3, 0]], 0.05, GREY);
    }
    add(g, puck(0.5, 0.14, 40), GREY, 0, 2.95, 0);
    pipe(g, [[0.8, 0.7, 0], [1.05, 0.5, 0], [1.3, 0.05, 0.3], [2.6, 0.05, 1.3]], 0.05, DARK, 0.3);   // power lead
    // radiator: eight curved panels with ribs, opened like an umbrella
    const rad = place(scene, H, rx, rz), skin = new THREE.MeshPhongMaterial({ color: 0xc9c7c1, emissive: 0x34322f, shininess: 40, specular: 0x555555, side: THREE.DoubleSide });
    const R0 = 0.45, R1 = 2.7, lift = r => 3.08 + 0.95 * Math.pow((r - R0) / (R1 - R0), 1.6);
    for (let i = 0; i < 8; i++) {
      const a0 = i / 8 * TAU + 0.03, a1 = (i + 1) / 8 * TAU - 0.03, NR = 12, NA = 10, pos = [], idx = [];
      for (let j = 0; j <= NR; j++) for (let k = 0; k <= NA; k++) {
        const r = R0 + (R1 - R0) * j / NR, a = a0 + (a1 - a0) * k / NA, sag = 0.05 * Math.sin(k / NA * PI);
        pos.push(Math.cos(a) * r, lift(r) - sag, Math.sin(a) * r);
        if (j < NR && k < NA) { const q = j * (NA + 1) + k; idx.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      add(rad, geo, skin);
      for (const a of [a0, a1]) pipe(rad, [0, 0.35, 0.7, 1].map(k => { const r = R0 + (R1 - R0) * k; return [Math.cos(a) * r, lift(r), Math.sin(a) * r]; }), 0.028, GREY, 0.3);
      const rim = []; for (let k = 0; k <= 8; k++) { const a = a0 + (a1 - a0) * k / 8; rim.push([Math.cos(a) * R1, lift(R1) - 0.05 * Math.sin(k / 8 * PI), Math.sin(a) * R1]); }
      pipe(rad, rim, 0.022, GREY, 0.1);
      const m = (a0 + a1) / 2; pipe(rad, [[Math.cos(m) * 0.3, 2.55, Math.sin(m) * 0.3], [Math.cos(m) * 1.6, lift(1.6) - 0.07, Math.sin(m) * 1.6]], 0.02, DARK);
    }
    add(rad, puck(0.5, 0.12, 40), GREY, 0, 3.08, 0);
    add(rad, lathe([[0.3, 3.2], [0.22, 3.34], [0.1, 3.42], [0, 3.44]], 32), WHITE);
    // cable drum
    const spool = place(scene, H, rx + 3, rz + 1.5), d = new THREE.Group(); d.position.y = 0.8; d.rotation.x = PI / 2; spool.add(d);
    for (const y of [-0.45, 0.37]) { add(d, puck(0.8, 0.08, 48), 0x7d6a52, 0, y, 0); add(d, torus(0.55, 0.02, 48), DARK, 0, y < 0 ? y : y + 0.08, 0).rotation.x = PI / 2; }
    add(d, puck(0.42, 0.82, 32), DARK, 0, -0.41, 0);
    for (let k = 0; k < 10; k++) for (let l = 0; l < 2; l++) add(d, torus(0.46 + l * 0.08, 0.042, 40), 0x2d2b29, 0, -0.33 + k * 0.074 + l * 0.02, 0).rotation.x = PI / 2;
    add(d, puck(0.09, 1.1, 16), STEEL, 0, -0.55, 0);
    pipe(spool, [[0, 0.3, 0.2], [-0.5, 0.04, 0.5], [-1.4, 0.03, 0.2], [-2.6, 0.04, -1.2]], 0.042, 0x2d2b29, 0.4);
    // controller cabinet with a screen
    const ctl = place(scene, H, rx - 2.2, rz + 1.2);
    for (const dx of [-0.28, 0.28]) add(ctl, box(0.1, 0.3, 0.4), DARK, dx, 0.12, 0);
    add(ctl, box(0.82, 0.95, 0.46, 0.11), WHITE, 0, 0.72, 0);
    const c = document.createElement('canvas'); c.width = 256; c.height = 160; const q = c.getContext('2d');
    q.fillStyle = '#0d1b16'; q.fillRect(0, 0, 256, 160); q.fillStyle = '#7fe0a8'; q.font = 'bold 22px Consolas, monospace'; q.fillText('KRP-1 CONTROL', 18, 34);
    q.strokeStyle = '#7fe0a8'; q.lineWidth = 2; q.beginPath(); for (let i = 0; i <= 220; i += 4) q.lineTo(18 + i, 110 - 34 * U.smooth(20, 140, i) + 3 * Math.sin(i * 0.3)); q.stroke(); q.strokeRect(14, 52, 228, 88);
    add(ctl, box(0.58, 0.4, 0.04, 0.02), DARK, 0, 0.9, 0.235);
    add(ctl, new THREE.PlaneGeometry(0.52, 0.33), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), 0, 0.9, 0.258).castShadow = false;
    [0x3fd06a, 0xe0a030, 0xc44230].forEach((col, i) => add(ctl, new THREE.SphereGeometry(0.035, 12, 8), col, -0.2 + i * 0.2, 0.55, 0.235));
    pipe(ctl, [[0.3, 1.15, -0.1], [0.3, 1.75, -0.1]], 0.012, DARK); add(ctl, new THREE.SphereGeometry(0.035, 12, 8), DARK, 0.3, 1.77, -0.1);
    [g, rad, spool, ctl].forEach(bake);
    return { radiator: rad, spool, controller: ctl };
  }

  // ---- propellant plant: ladders on the tanks, a manifold with valves and gauges, lines to the reactor vessels,
  //      and the long ground line on its supports
  function pipework(scene, H, groundColor) {
    const g = new THREE.Group(); scene.add(g);
    const y = H(-28.5, -22);
    const h = v => y + v;
    pipe(g, [[-32, h(0.42), -22.2], [-22.5, h(0.42), -22.2]], 0.09, STEEL);                        // manifold
    for (const [x, col] of [[-32, 0x2f6f9f], [-28.5, 0xb8862c], [-25, 0x2f6f9f]]) {
      pipe(g, [[x, h(1.0), -22.95], [x, h(1.0), -22.55], [x, h(0.42), -22.55], [x, h(0.42), -22.2]], 0.075, STEEL, 0.18);
      flange(g, x, h(1.0), -22.66, 0.075, 'z'); valve(g, x, h(0.42), -22.33, col); gauge(g, x + 0.45, h(0.78), -22.2); ladder(g, x + 0.75, -22.82, y + 0.7, y + 5.9, 0.6);
    }
    for (const x of [-30.3, -26.7, -24]) { add(g, box(0.14, 0.34, 0.14), GREY, x, h(0.17), -22.2); add(g, puck(0.2, 0.06, 20), DARK, x, h(0), -22.2); flange(g, x + 0.35, h(0.42), -22.2, 0.09, 'x'); }
    pipe(g, [[-28.5 + 2.75, h(1.3), -20.2], [-25.2, h(1.3), -20.2], [-25.2, h(0.42), -20.2], [-25.2, h(0.42), -22.2]], 0.07, STEEL, 0.25);
    pipe(g, [[-22.9, h(0.42), -22.2], [-22.9, h(0.42), -19.6], [-22.9, h(1.2), -19.6], [-22.9, h(1.2), -19.4]], 0.07, STEEL, 0.2);
    pipe(g, [[-23.7, h(1.5), -18.9], [-25.4, h(1.5), -18.9], [-25.4, h(1.3), -17.2], [-26, h(1.3), -17.05]], 0.06, COPPER, 0.3);
    // long water line: pipe in lengths with flanges, on feet that follow the ground
    const a = [-25, -20], b = [-6, -4], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 3), pts = [];
    for (let i = 0; i <= n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, 0, a[1] + (b[1] - a[1]) * i / n]);
    pts.forEach(p => p[1] = H(p[0], p[2]) + 0.42);
    pipe(g, pts, 0.11, GREY, 0.3);
    const turn = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    pts.forEach(([x, py, z], i) => {
      if (i === 0 || i === n) return;
      const f = new THREE.Group(); f.position.set(x, py - 0.42, z); f.rotation.y = turn; g.add(f);
      add(f, box(0.12, 0.34, 0.34), DARK, 0, 0.16, 0); add(f, box(0.34, 0.07, 0.55), GREY, 0, 0.03, 0);
      add(f, torus(0.125, 0.025, 28), STEEL, 0, 0.42, 0).rotation.y = PI / 2;
      flange(g, x + (b[0] - a[0]) / n / 2, H(x + (b[0] - a[0]) / n / 2, z + (b[1] - a[1]) / n / 2) + 0.42, z + (b[1] - a[1]) / n / 2, 0.1, 'x');
      g.children[g.children.length - 1].rotation.set(0, turn, PI / 2);
    });
    return bake(g);
  }

  // ---- water extractor: an insulated oven drum on four legs under a feed funnel, an auger chute for the dry soil and
  //      the condenser with the water canister
  function extractor(scene, H, x, z) {
    const g = place(scene, H, x, z);
    for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) { pipe(g, [[dx * 0.8, 0.65, dz * 0.8], [dx * 1.15, 0.05, dz * 1.15]], 0.07, DARK); add(g, puck(0.16, 0.07, 20), DARK, dx * 1.15, 0, dz * 1.15); }
    add(g, lathe([[0, 0.38], [0.5, 0.42], [0.82, 0.56], [0.9, 0.72], [0.9, 1.42], [0.82, 1.58], [0.55, 1.7], [0, 1.72]], 56), paint(0xbdb9b0, 26));
    for (const y of [0.75, 1.07, 1.39]) add(g, torus(0.905, 0.028, 64), GREY, 0, y, 0).rotation.x = PI / 2;
    add(g, puck(0.36, 0.1, 36), GREY, 0, 1.07, 0.84).rotation.x = PI / 2;                        // door with a wheel
    add(g, torus(0.17, 0.025, 28), DARK, 0, 1.07, 0.99);
    for (let i = 0; i < 2; i++) add(g, box(0.34, 0.03, 0.03), DARK, 0, 1.07, 0.99).rotation.z = i * PI / 2 + PI / 4;
    const funnel = lathe([[0.5, 1.6], [0.58, 1.74], [0.95, 2.15], [1.34, 2.55], [1.46, 2.68], [1.5, 2.74], [1.43, 2.77], [1.3, 2.62], [0.92, 2.2], [0.5, 1.8]], 56);
    add(g, funnel, new THREE.MeshPhongMaterial({ color: 0x8d8a84, emissive: 0x1d1b19, shininess: 22, side: THREE.DoubleSide }));
    add(g, lathe([[0, 2.2], [0.5, 2.26], [0.94, 2.19]], 40), paint(0x8a5a40, 2));                   // soil in the funnel
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; pipe(g, [[Math.cos(a) * 0.86, 1.45, Math.sin(a) * 0.86], [Math.cos(a) * 1.28, 2.45, Math.sin(a) * 1.28]], 0.025, GREY); }
    pipe(g, [[0.8, 0.75, 0], [1.25, 0.55, 0], [1.75, 0.12, 0]], 0.16, GREY, 0.3);                  // spent-soil chute
    for (let i = 0; i < 5; i++) add(g, torus(0.165, 0.018, 24), DARK, 1.25 + i * 0.1, 0.55 - i * 0.086, 0).rotation.set(0, PI / 2, 0);
    const heap = new THREE.ConeGeometry(0.62, 0.34, 40, 8, true), hp = heap.attributes.position;   // the heap of dried soil
    for (let i = 0; i < hp.count; i++) { const a = hp.getX(i), b = hp.getZ(i), n = U.fbm(a * 7 + 3, b * 7, 3) - 0.5; hp.setXYZ(i, a * (1 + n * 0.6), hp.getY(i) + n * 0.09, b * (1 + n * 0.6)); }
    heap.computeVertexNormals(); add(g, heap, paint(0x8a5640, 1, 0x000000), 1.95, 0.13, 0);
    pipe(g, [[-0.75, 1.5, 0], [-1.15, 1.65, 0], [-1.15, 0.75, 0.2]], 0.05, COPPER, 0.25);        // vapour to the condenser
    for (let i = 0; i < 9; i++) add(g, torus(0.16, 0.016, 28), COPPER, -1.15, 0.82 + i * 0.06, 0.2).rotation.x = PI / 2;
    add(g, lathe([[0, 0.02], [0.22, 0.04], [0.26, 0.14], [0.26, 0.55], [0.2, 0.66], [0.08, 0.7], [0.08, 0.76], [0, 0.76]], 32), paint(0x3f6e96, 40), -1.15, 0, 0.2);
    add(g, box(0.34, 0.42, 0.16), WHITE, 0.55, 1.05, 0.82).rotation.y = 0.6;
    gauge(g, 0.58, 1.12, 0.93);
    return bake(g);
  }

  // ---- landing pad: a sloping shoulder of compacted soil round the sintered tiles and a socket under every lamp
  function padRim(scene, H, groundColor, px, pz) {
    const pos = [], col = [], idx = [], NA = 192, rows = [[24.98, 0.085], [25.2, 0.12], [25.7, 0.16], [26.2, 0.11], [27.0, 0.01], [27.6, -0.08]];
    const y = H(px, pz);
    rows.forEach(([r, h], j) => {
      for (let i = 0; i <= NA; i++) {
        const a = (i % NA) / NA * TAU, wob = j > 2 ? (U.fbm(Math.cos(a) * 14, Math.sin(a) * 14 + j, 3) - 0.5) * 0.7 : 0;
        const x = px + Math.cos(a) * (r + wob), z = pz + Math.sin(a) * (r + wob);
        pos.push(x, (j < 3 ? y : H(x, z)) + h, z);
        const c = groundColor(x, z, H(x, z)), k = j < 3 ? 0.82 : 0.95; col.push(c[0] * k, c[1] * k, c[2] * k);
        if (j && i < NA) { const p = (j - 1) * (NA + 1) + i, q = j * (NA + 1) + i; idx.push(p, p + 1, q, p + 1, q + 1, q); }
      }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, MS.scenery.groundMaterial(false)); m.receiveShadow = true; scene.add(m);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, x = px + Math.cos(a) * 25.5, z = pz + Math.sin(a) * 25.5, s = place(scene, H, x, z);
      add(s, lathe([[0.36, 0], [0.34, 0.08], [0.24, 0.14], [0.2, 0.22], [0, 0.23]], 28), DARK);
      add(s, torus(0.2, 0.025, 28), GOLD, 0, 0.23, 0).rotation.x = PI / 2;
      bake(s);
    }
  }

  // ---- one row of solar panels: cells with busbars in an aluminium frame, ribs behind, on posts with footings.
  //      Returns the panel (tilted) and the material of the glass, which js/world.js tints with the dust on it.
  let cells;
  function cellTexture() {
    if (cells) return cells;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 416; const g = c.getContext('2d'), R = U.rng(60);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1024, 416);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 6; j++) {
      const x = 4 + i * 63.5 + (i > 7 ? 4 : 0), y = 4 + j * 68, v = Math.round(182 + R() * 34);
      g.fillStyle = `rgb(${v},${v},${v + 6})`; g.beginPath();
      const w = 60, h = 65, k = 9; [[k, 0], [w - k, 0], [w, k], [w, h - k], [w - k, h], [k, h], [0, h - k], [0, k]].forEach(([a, b]) => g.lineTo(x + a, y + b)); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)'; for (const a of [15, 30, 45]) g.fillRect(x + a, y, 1.5, h);
    }
    cells = new THREE.CanvasTexture(c); cells.anisotropy = 8; return cells;
  }
  function solarRow(g) {
    for (const dx of [-2.2, 2.2]) {
      add(g, puck(0.26, 0.09, 24), DARK, dx, 0, 0);
      pipe(g, [[dx, 0.05, 0], [dx, 1.34, 0]], 0.065, STEEL);
      pipe(g, [[dx, 0.55, 0], [dx, 1.2, -0.5]], 0.03, STEEL);
      add(g, puck(0.11, 0.2, 24), GREY, dx, 1.35, 0).rotation.z = PI / 2;
    }
    pipe(g, [[-2.6, 1.35, 0], [2.6, 1.35, 0]], 0.055, STEEL);
    add(g, box(0.3, 0.22, 0.2), GREY, 0, 1.25, 0.02);
    pipe(g, [[0, 1.15, 0.05], [0.15, 0.6, 0.15], [2.0, 0.08, 0.1], [2.2, 0.05, 0.6]], 0.022, DARK, 0.3);
    bake(g);
    const panel = new THREE.Group(); panel.position.set(0, 1.45, 0); panel.rotation.x = U.rad(30); g.add(panel);
    add(panel, U.roundedBoxGeo(5, 0.06, 2, 0.028, 3), paint(0x9fa1a4, 60, 0x777777));
    const mat = new THREE.MeshPhongMaterial({ color: 0x1d2a4a, map: cellTexture(), shininess: 90, specular: 0x333a48 });
    add(panel, new THREE.PlaneGeometry(4.9, 1.9), mat, 0, 0.032, 0).rotation.x = -PI / 2;
    for (const dx of [-2.2, -0.75, 0.75, 2.2]) add(panel, box(0.07, 0.07, 1.92, 0.02), GREY, dx, -0.06, 0);
    bake(panel);
    return { panel, mat };
  }

  return { reactor, pipework, extractor, padRim, solarRow };
})();
