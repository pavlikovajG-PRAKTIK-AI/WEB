/* Mesa Station — the natural places round the base: layered mound, fresh icy crater, dark pebbles, basalt boulder,
   broken crust over bright soil, iron meteorites, and the small stones that lie round your feet.
   Looks only: what blocks the way is set in js/solid.js. Used by js/world.js. */
window.MS = window.MS || {};

MS.places3d = (function () {
  const U = MS.util, T = MS.terrain, PI = Math.PI, TAU = PI * 2;
  const H = (x, z) => T.height(x, z);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  function geometry(pos, col, idx) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function mesh(scene, geo, mat, x, y, z, cast) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.receiveShadow = true; m.castShadow = cast !== false; scene.add(m); return m;
  }
  // many copies of one stone: place(i) gives [x, y, z, sx, sy, sz, rx, ry, rz]
  function scatter(scene, geo, mat, n, place, cast) {
    const inst = new THREE.InstancedMesh(geo, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const [x, y, z, sx, sy, sz, rx, ry, rz] = place(i);
      q.setFromEuler(e.set(rx, ry, rz)); m.compose(V(x, y, z), q, V(sx, sy, sz)); inst.setMatrixAt(i, m);
    }
    // culled as one patch: r128 tests the geometry's sphere, so give the copy a sphere round all the places
    const box = new THREE.Box3(), at = new THREE.Vector3();
    for (let i = 0; i < n; i++) { inst.getMatrixAt(i, m); box.expandByPoint(at.setFromMatrixPosition(m)); }
    inst.geometry = geo.clone(); inst.geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); inst.geometry.boundingSphere.radius += 1.5;
    inst.receiveShadow = true; inst.castShadow = !!cast; scene.add(inst); return inst;
  }

  // ---- layered mudstone mound: beds of different hardness; hard beds stand out as ledges, soft ones are worn back,
  //      each bed has its own broken outline; flakes that fell off lie round the foot
  function mound(ctx, cx, cz) {
    const R = U.rng(2024), NA = 220, pos = [], col = [], idx = [];
    const base = H(cx, cz), beds = [];
    let y = -0.25;
    while (y < 3.05) { const hard = R() < 0.45, t = hard ? 0.09 + R() * 0.12 : 0.14 + R() * 0.22; beds.push({ y, t, hard, tint: R(), seed: R() * 60 }); y += t; }
    const top = y;
    const tones = [[0.66, 0.50, 0.38], [0.72, 0.60, 0.47], [0.58, 0.42, 0.33], [0.64, 0.56, 0.45], [0.74, 0.56, 0.40]];
    // radius of bed b in direction a at height h: a dome, gullied, with the bed's own notches
    const radius = (b, a, h) => {
      const k = U.clamp((h + 0.25) / (top + 0.25), 0, 1), cs = Math.cos(a), sn = Math.sin(a);
      const dome = 4.8 * Math.pow(Math.max(0, 1 - Math.pow(k, 1.7)), 0.62) + 0.3;
      const gully = (U.fbm(cs * 2.1 + 11, sn * 2.1 + 5 + h * 0.2, 4) - 0.5) * 3.4 - 1.1 * Math.pow(Math.max(0, U.fbm(cs * 5 + 2, sn * 5, 2) - 0.45) * 2.2, 1.5);
      const notch = (U.fbm(cs * 7 + b.seed, sn * 7 + b.seed, 3) - 0.5) * 1.1 + (U.fbm(cs * 26 + b.seed, sn * 26, 3) - 0.5) * 0.32;
      const ledge = b.hard ? 0.2 * U.smooth(0.3, 0.6, U.fbm(cs * 4 + b.seed, sn * 4, 2)) : -0.1;   // a hard bed juts out only where it has not broken off
      return Math.max(0.12, Math.min(4.95, dome + gully * (0.35 + 0.65 * (1 - k)) * U.smooth(1.05, 0.7, k) + notch * (0.35 + 0.65 * (1 - k)) + ledge));
    };
    const rows = [];                       // one ring of vertices: [bed, height, inset, shade]
    beds.forEach(b => {
      const e = b.t * 0.22;
      rows.push([b, b.y, 0.08, 0.8], [b, b.y + e, 0.015, 0.92], [b, b.y + b.t * 0.5, b.hard ? -0.02 : 0.05, 1],
        [b, b.y + b.t - e, 0.0, 1.03], [b, b.y + b.t, 0.06, 1.06]);
    });
    rows.forEach(([b, h, inset, shade], j) => {
      for (let i = 0; i <= NA; i++) {
        const a = (i % NA) / NA * TAU, r = Math.max(0.05, radius(b, a, h) - inset), x = Math.cos(a) * r, z = Math.sin(a) * r;
        const hh = h + 0.55 * (U.fbm(x * 0.32 + 9, z * 0.32, 3) - 0.5) + 0.09 * (U.fbm(x * 2.3 + b.seed * 0.1, z * 2.3, 2) - 0.5);
        pos.push(x, hh, z);
        const t = tones[Math.floor(b.tint * tones.length)], n = 0.9 + 0.3 * (U.fbm(x * 2.2 + hh * 3, z * 2.2, 3) - 0.3), k = shade * n * (b.hard ? 1.02 : 0.93);
        col.push(t[0] * k, t[1] * k, t[2] * k);
        if (j && i < NA) { const p = (j - 1) * (NA + 1) + i, q = j * (NA + 1) + i; idx.push(p, q, p + 1, p + 1, q, q + 1); }
      }
    });
    const c = pos.length / 3, last = (rows.length - 1) * (NA + 1);
    pos.push(0, top + 0.05, 0); col.push(0.68, 0.54, 0.42);
    for (let i = 0; i < NA; i++) idx.push(last + i, c, last + i + 1);
    mesh(ctx.scene, geometry(pos, col, idx), ctx.rockMat, cx, base, cz);
    // fallen flakes and blocks
    const slab = ctx.rockGeo(12, 'slab', 2);
    scatter(ctx.scene, slab, ctx.rockMat, 260, () => {
      const a = R() * TAU, d = 3.4 + Math.pow(R(), 1.5) * 4.6, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const s = (0.07 + Math.pow(R(), 2.6) * 0.62) * (d > 7 ? 0.5 : 1);
      return [x, H(x, z) + s * 0.1, z, s, s * (0.6 + R() * 0.6), s * (0.7 + R() * 0.5), (R() - 0.5) * 0.7, R() * TAU, (R() - 0.5) * 0.7];
    }, true);
  }

  // ---- ice block: broken, with flat faces and a slightly dusty surface
  function iceGeo(seed, detail) {
    const R = U.rng(seed), g = new THREE.IcosahedronGeometry(1, detail == null ? 4 : detail), p = g.attributes.position, v = V(), cuts = [];
    for (let i = 0; i < 9; i++) cuts.push({ n: V(R() - 0.5, R() - 0.4, R() - 0.5).normalize(), d: 0.5 + R() * 0.4 });
    const col = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiplyScalar(1 + (U.fbm(p.getX(i) * 2.2 + seed, p.getZ(i) * 2.2 + p.getY(i), 3) - 0.5) * 0.5);
      for (const c of cuts) { const s = v.dot(c.n); if (s > c.d) v.addScaledVector(c.n, c.d - s); }
      if (v.y < -0.3) v.y = -0.3 + (v.y + 0.3) * 0.1;
      p.setXYZ(i, v.x, v.y, v.z);
      const dirt = U.smooth(0.5, 0.72, U.fbm(v.x * 2.5 + 4, v.y * 7 + v.z * 1.5, 3)), low = U.smooth(0.15, -0.3, v.y);
      const k = Math.min(1, dirt * 0.55 + low * 0.7);
      col.push(U.lerp(0.62, 0.58, k), U.lerp(0.72, 0.43, k), U.lerp(0.80, 0.33, k));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  const iceMat = extra => new THREE.MeshPhongMaterial(Object.assign({ vertexColors: true, shininess: 80, specular: 0x6a7886, emissive: 0x0a1118 }, extra || {}));

  // ---- fresh impact crater: textured ground, dark ejecta rays, layered ice on the floor, ice blocks and broken rock round it
  function iceCrater(ctx, sx, sz) {
    const R = 7, OUT = 16, rand = U.rng(316);
    const depth = (x, z) => {
      const r = Math.hypot(x, z) / R, wob = U.fbm(x * 0.4 + 5, z * 0.4 - 2, 3) - 0.5, rim = U.fbm(x * 0.22 + 9, z * 0.22, 2);
      let y = r < 1 ? 0.04 + (0.35 + 0.5 * rim) * Math.pow(r, 4) : (0.39 + 0.5 * rim) * Math.exp(-(r - 1) * 2.4);
      y += wob * 0.16 * Math.min(r, 1.4) + (U.fbm(x * 1.7, z * 1.7, 2) - 0.5) * 0.07;
      return y * U.smooth(OUT / R, 1.7, r) + 0.06;
    };
    const g = new THREE.RingGeometry(0.01, OUT, 144, 60); g.rotateX(-PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) / R, a = Math.atan2(z, x);
      p.setXYZ(i, sx + x, H(sx + x, sz + z) + depth(x, z), sz + z);
      const gc = ctx.groundColor(sx + x, sz + z, H(sx + x, sz + z));
      const fade = 1 - U.smooth(1, OUT / R, r);
      const ray = U.smooth(0.44, 0.68, U.fbm(Math.cos(a) * 6 + 3 + x * 0.22, Math.sin(a) * 6 + z * 0.22, 3)) * U.smooth(0.3, 0.55, U.fbm(x * 0.55, z * 0.55, 3)) * 1.3;
      const dark = 1 - fade * (0.20 + 0.34 * ray) * U.smooth(0.55, 1.0, r);
      const frost = (1 - U.smooth(0.5, 0.95, r)) * U.smooth(0.45, 0.7, U.fbm(x * 0.8 + 2, z * 0.8, 3));
      col[i * 3] = U.lerp(gc[0] * dark, 0.80, frost * 0.7); col[i * 3 + 1] = U.lerp(gc[1] * dark, 0.74, frost * 0.7); col[i * 3 + 2] = U.lerp(gc[2] * dark, 0.72, frost * 0.7);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const gm = MS.scenery.groundMaterial(false); gm.polygonOffset = true; gm.polygonOffsetFactor = -2; gm.polygonOffsetUnits = -4;
    const bowl = new THREE.Mesh(g, gm); bowl.receiveShadow = true; ctx.scene.add(bowl);
    // the exposed ice: an irregular sheet, broken into low plates, banded with dust
    const NA = 160, NR = 48, ip = [], ic = [], ix = [];
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
      const a = (i % NA) / NA * TAU, k = j / NR, rim = 2.6 + 3.0 * Math.max(0, U.fbm(Math.cos(a) * 2.6 + 4, Math.sin(a) * 2.6, 3) - 0.22);
      const x = Math.cos(a) * rim * k, z = Math.sin(a) * rim * k;
      const plate = Math.floor(U.fbm(x * 0.9 + 7, z * 0.9, 3) * 9) / 9, edge = U.smooth(1, 0.82, k);
      ip.push(x, H(sx + x, sz + z) - H(sx, sz) + depth(x, z) - 0.05 + edge * (0.07 + 0.2 * plate), z);
      const band = U.smooth(0.46, 0.62, U.fbm(Math.hypot(x, z) * 2.3, U.fbm(x * 0.5, z * 0.5, 2) * 5, 2));
      const dust = U.clamp(band * 0.55 + (1 - U.smooth(1, 0.7, k)) * 0.7 + (U.fbm(x * 3, z * 3, 3) - 0.5) * 0.5, 0, 1);
      const n = 0.88 + plate * 0.25;
      const crack = U.smooth(0.035, 0.005, Math.abs(U.fbm(x * 1.6 + 3, z * 1.6, 3) - 0.5));
      ic.push(U.lerp(0.54 * n, 0.55, dust) - 0.16 * crack, U.lerp(0.66 * n, 0.41, dust) - 0.16 * crack, U.lerp(0.76 * n, 0.32, dust) - 0.14 * crack);
      if (j < NR && i < NA) { const q = j * (NA + 1) + i; ix.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); }
    }
    mesh(ctx.scene, geometry(ip, ic, ix), iceMat({ flatShading: true }), sx, H(sx, sz) + 0.02, sz, false);
    // the big blocks stand where js/solid.js has them
    const shapes = [iceGeo(5), iceGeo(11), iceGeo(23), iceGeo(41)], mat = iceMat();
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39, d = 5.5 + (i % 5) * 1.6, k = 0.25 + (i % 3) * 0.15, x = sx + Math.cos(a) * d, z = sz + Math.sin(a) * d;
      const m = mesh(ctx.scene, shapes[i % 4], mat, x, H(x, z) + depth(x - sx, z - sz) + k * 0.2, z);
      m.scale.set(k * 1.15, k * (0.8 + (i % 4) * 0.1), k * 1.25); m.rotation.set((i % 3 - 1) * 0.25, i * 1.7, (i % 4 - 1.5) * 0.15);
    }
    scatter(ctx.scene, iceGeo(11, 1), mat, 260, () => {                         // chips of ice
      const a = rand() * TAU, d = 1 + Math.pow(rand(), 1.4) * 10, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.02 + Math.pow(rand(), 3) * 0.14;
      return [sx + x, H(sx + x, sz + z) + depth(x, z) + s * 0.15, sz + z, s, s * 0.6, s, rand(), rand() * TAU, rand()];
    });
    scatter(ctx.scene, ctx.rockGeo(31, 'angular', 1), ctx.rockMat, 420, () => {          // thrown-out rock
      const a = rand() * TAU, d = 6 + Math.pow(rand(), 1.3) * 13, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.03 + Math.pow(rand(), 3.5) * 0.3;
      return [sx + x, H(sx + x, sz + z) + (d < OUT ? depth(x, z) : 0) + s * 0.2, sz + z, s, s * 0.8, s, rand() * 0.6, rand() * TAU, rand() * 0.6];
    }, true);
  }

  // ---- dark pebbles: hematite spherules (“blueberries”) weathered out of pale bedrock plates, as at Meridiani Planum
  function hematite(ctx, cx, cz) {
    const R = U.rng(808);
    scatter(ctx.scene, ctx.rockGeo(14, 'slab', 3), ctx.rockMat, 22, i => {
      const a = i * 2.39 + R() * 0.4, d = 0.4 + Math.sqrt(i) * 0.82, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, s = 0.35 + R() * 0.55;
      return [x, H(x, z) - s * 0.1, z, s, s * 0.26, s * (0.7 + R() * 0.4), 0, R() * TAU, 0];
    });
    const ball = new THREE.SphereGeometry(1, 8, 5);
    const mat = new THREE.MeshPhongMaterial({ color: 0x4a4a55, shininess: 38, specular: 0x565660 });
    scatter(ctx.scene, ball, mat, 1500, () => {
      const a = R() * TAU, d = Math.pow(R(), 0.75) * 5.2, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, s = 0.011 + Math.pow(R(), 3) * 0.033;
      return [x, H(x, z) + s * 0.75, z, s, s * 0.92, s, 0, 0, 0];
    });
  }

  // ---- lumpy stone with gas holes (basalt) or thumbprint hollows (iron meteorite)
  function pitted(seed, pits, size, deep, lumps, rust, detail) {
    const R = U.rng(seed), g = new THREE.IcosahedronGeometry(1, detail || 16), p = g.attributes.position, v = V(), holes = [], cuts = [];
    for (let i = 0; i < pits; i++) { const d = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); holes.push({ d, r: size * (0.4 + R() * R()) }); }
    for (let i = 0; i < 7; i++) cuts.push({ n: V(R() - 0.5, (R() - 0.3) * 0.8, R() - 0.5).normalize(), d: 0.68 + R() * 0.28 });
    const col = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let hole = 0;
      for (const h of holes) { const d = v.distanceTo(h.d); if (d < h.r) hole = Math.max(hole, (1 - (d / h.r) ** 2) * h.r / size); }
      const k = 1 + (U.fbm(v.x * 1.7 + seed, v.z * 1.7 + v.y * 1.4, 3) - 0.5) * lumps - hole * deep + (U.fbm(v.x * 9, v.z * 9 + v.y * 7, 3) - 0.5) * 0.045;
      v.multiplyScalar(k);
      for (const c of cuts) { const s = v.dot(c.n); if (s > c.d) v.addScaledVector(c.n, (c.d - s) * 0.9); }
      if (v.y < -0.45) v.y = -0.45 + (v.y + 0.45) * 0.1;
      p.setXYZ(i, v.x, v.y, v.z);
      const dust = U.smooth(0.55, 0.9, U.fbm(v.x * 3 + 8, v.z * 3 + v.y * 3, 3) + v.y * 0.15), s = 0.85 + hole * 0.1 + (U.fbm(v.x * 14, v.y * 14 + v.z * 9, 2) - 0.5) * 0.6;
      col.push(s + dust * (rust || 0.35), s + dust * (rust || 0.35) * 0.55, s + dust * (rust || 0.35) * 0.2);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  function basalt(ctx, x, z) {
    const mat = new THREE.MeshPhongMaterial({ color: 0x55524f, vertexColors: true, shininess: 4, specular: 0x0c0c0d });
    const big = pitted(77, 260, 0.11, 0.07, 0.42);
    const m = mesh(ctx.scene, big, mat, x, H(x, z) + 0.55, z); m.scale.set(1.6, 1.3, 1.4); m.rotation.y = 0.9;
    const R = U.rng(78), chip = pitted(79, 40, 0.2, 0.08, 0.6, 0, 4);
    scatter(ctx.scene, chip, mat, 34, () => {
      const a = R() * TAU, d = 1.6 + Math.pow(R(), 1.5) * 2.8, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, s = 0.05 + Math.pow(R(), 3) * 0.28;
      return [px, H(px, pz) + s * 0.25, pz, s, s * 0.75, s, R() * 0.5, R() * TAU, R() * 0.5];
    }, true);
  }
  function meteorite(ctx, x, z, seed) {
    const mat = new THREE.MeshPhongMaterial({ color: 0x3b3431, vertexColors: true, shininess: 48, specular: 0x8a8078 });
    const m = mesh(ctx.scene, pitted(seed, 90, 0.34, 0.11, 0.5, 0.6), mat, x, H(x, z) + 0.26, z); m.scale.set(0.68, 0.48, 0.56); m.rotation.y = seed;
  }

  // ---- bright sulfate soil: two wheel-width scrapes through the dark crust, broken crust plates along the edges
  function soil(ctx, cx, cz) {
    const R = U.rng(3652), NA = 96, NR = 30, pos = [], col = [], idx = [];
    const rim = a => 1.25 + 1.1 * U.fbm(Math.cos(a) * 2 + 3, Math.sin(a) * 2, 3);
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
      const a = (i % NA) / NA * TAU, k = j / NR, r = rim(a) * k, x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.85;
      const rut = Math.exp(-Math.pow((z - 0.3 - 0.1 * x) / 0.22, 2)) + Math.exp(-Math.pow((z + 0.45 - 0.1 * x) / 0.22, 2));
      const lumps = (U.fbm(x * 5, z * 5 + 3, 3) - 0.5) * 0.09;
      pos.push(x, H(cx + x, cz + z) - H(cx, cz) + 0.035 - rut * 0.028 + lumps * U.smooth(1, 0.8, k), z);
      const gc = ctx.groundColor(cx + x, cz + z, H(cx + x, cz + z));
      const bright = U.smooth(1, 0.55, k + (U.fbm(x * 2.3, z * 2.3, 3) - 0.5) * 0.9) * (0.55 + 0.45 * Math.min(1, rut + U.smooth(0.45, 0.65, U.fbm(x * 1.4 + 9, z * 1.4, 3))));
      const sh = 1 - 0.3 * rut * U.smooth(1, 0.7, k);
      col.push(U.lerp(gc[0], 0.90, bright) * sh, U.lerp(gc[1], 0.74, bright) * sh, U.lerp(gc[2], 0.54, bright) * sh);
      if (j < NR && i < NA) { const q = j * (NA + 1) + i; idx.push(q, q + 1, q + NA + 1, q + 1, q + NA + 2, q + NA + 1); }
    }
    const gm = MS.scenery.groundMaterial(false); gm.polygonOffset = true; gm.polygonOffsetFactor = -2; gm.polygonOffsetUnits = -4;
    // the ground material works in world places, so the patch is built round its own centre and moved there
    mesh(ctx.scene, geometry(pos, col, idx), gm, cx, H(cx, cz) + 0.02, cz, false);
    scatter(ctx.scene, ctx.rockGeo(17, 'slab', 3), ctx.rockMat, 70, () => {
      const a = R() * TAU, r = rim(a) * (0.8 + R() * 0.45), x = cx + Math.cos(a) * r * 1.25, z = cz + Math.sin(a) * r * 0.85, s = 0.06 + Math.pow(R(), 2) * 0.2;
      return [x, H(x, z) + 0.03, z, s, s * 0.35, s * 0.8, (R() - 0.5) * 0.6, R() * TAU, (R() - 0.5) * 0.6];
    }, true);
    scatter(ctx.scene, ctx.rockGeo(19, 'angular', 1), new THREE.MeshLambertMaterial({ color: 0xd9cbab }), 260, () => {   // bright clods turned out of the scrapes
      const a = R() * TAU, r = Math.pow(R(), 0.8) * 1.5, x = cx + Math.cos(a) * r * 1.3, z = cz + Math.sin(a) * r * 0.7, s = 0.012 + Math.pow(R(), 3) * 0.05;
      return [x, H(x, z) + 0.035 + s * 0.3, z, s, s * 0.7, s, R(), R() * TAU, R()];
    });
  }

  // ---- the stones round your feet: a patch of small ones that moves with you; the same place always has the same stones
  const CELL = 3, RANGE = 9, PER = 9;           // 19 × 19 cells of 3 m: out to about 28 m
  function litter(ctx) {
    const n = (2 * RANGE + 1) ** 2 * PER;
    const kinds = [ctx.rockGeo(51, 'angular', 1), ctx.rockGeo(52, 'boulder', 1)];
    const insts = kinds.map(geo => { const m = new THREE.InstancedMesh(geo, ctx.rockMat, n / 2 + 1 | 0); m.receiveShadow = true; m.frustumCulled = false; ctx.scene.add(m); return m; });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), s = V();
    let at = '';
    return function update(eye, keepClear) {
      const ci = Math.floor(eye.x / CELL), cj = Math.floor(eye.z / CELL), key = ci + ',' + cj;
      if (key === at) return; at = key;
      const count = [0, 0];
      for (let i = ci - RANGE; i <= ci + RANGE; i++) for (let j = cj - RANGE; j <= cj + RANGE; j++) {
        const R = U.rng(((i * 73856093) ^ (j * 19349663)) >>> 0 || 1), dense = U.fbm(i * 0.21 + 4, j * 0.21, 2);
        for (let k = 0; k < PER; k++) {
          const x = (i + R()) * CELL, z = (j + R()) * CELL, big = Math.pow(R(), 4), v = R() < 0.6 ? 0 : 1, rx = R() * 0.6, ry = R() * TAU, rz = R() * 0.6;
          if (R() > dense * 1.7 || keepClear(x, z)) continue;
          const size = 0.012 + big * 0.085, far = U.smooth(RANGE * CELL, RANGE * CELL * 0.6, Math.hypot(x - eye.x, z - eye.z));
          if (far <= 0) continue;
          q.setFromEuler(e.set(rx, ry, rz)); p.set(x, H(x, z) + size * 0.2, z); s.set(size, size * 0.68, size * 0.9).multiplyScalar(far);
          if (count[v] < insts[v].instanceMatrix.count) insts[v].setMatrixAt(count[v]++, m.compose(p, q, s));
        }
      }
      insts.forEach((inst, v) => { inst.count = count[v]; inst.instanceMatrix.needsUpdate = true; });
    };
  }

  return { mound, iceCrater, hematite, basalt, meteorite, soil, litter };
})();
