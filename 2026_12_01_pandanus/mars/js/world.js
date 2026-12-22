/* Mesa Station — 3D world (Three.js r128): terrain, sky, base, objects */
window.MS = window.MS || {};

MS.world = (function () {
  const U = MS.util, T = MS.terrain, D = MS.data;
  let renderer, scene, camera, sunLight, hemi, starPts, sunSprite;
  const dyn = {};            // dynamic objects updated from the state
  let skyTimer = 0;

  const H = (x, z) => T.height(x, z);
  function lam(color, extra) { return new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {})); }
  function put(mesh, x, z, yOff) { mesh.position.set(x, H(x, z) + (yOff || 0), z); scene.add(mesh); return mesh; }

  function labelSprite(text, w, bg) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = bg || 'rgba(245,242,236,0.95)'; g.fillRect(0, 0, 256, 96);
    let fs = 54; g.font = `bold ${fs}px Segoe UI, Arial`;
    while (g.measureText(text).width > 240 && fs > 20) { fs -= 2; g.font = `bold ${fs}px Segoe UI, Arial`; }   // long labels shrink to fit
    g.fillStyle = '#1d1a18'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 50);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false })); sp.layers.set(1);
    sp.scale.set(w || 2.4, (w || 2.4) * 0.375, 1);
    return sp;
  }

  function groundColor(x, z, h) {
    const v = U.fbm(x * 0.02 + 5, z * 0.02 + 9, 3), v2 = U.fbm(x * 0.15, z * 0.15, 2);
    // the colours of the dust plains and outcrops on the rover photos: tan, rusty in places, greyer where dark sand lies
    const rust = U.fbm(x * 0.006 - 40, z * 0.006 + 13, 3), k = 1 + (v - 0.5) * 0.22 + (v2 - 0.5) * 0.10;
    let r = U.lerp(0.575, 0.555, rust) * k, g = U.lerp(0.42, 0.368, rust) * k, b = U.lerp(0.325, 0.262, rust) * k;
    if (h > 6) { const m = U.smooth(6, 30, h) * 0.5; r = U.lerp(r, 0.585, m); g = U.lerp(g, 0.40, m); b = U.lerp(b, 0.285, m); }
    // debris-covered glacier: duller, greyer cover
    const lobe = T.lobeShape(x, z);
    if (lobe > 0) { r = U.lerp(r, 0.55, lobe * 0.6); g = U.lerp(g, 0.43, lobe * 0.6); b = U.lerp(b, 0.36, lobe * 0.6); }
    // landing pad apron and trampled base
    const dp = Math.hypot(x - D.PAD.x, z - D.PAD.z);
    if (dp < 34) { const t = 1 - U.smooth(26, 34, dp); r = U.lerp(r, 0.52, t * 0.5); g = U.lerp(g, 0.34, t * 0.5); b = U.lerp(b, 0.25, t * 0.5); }
    return [r, g, b];
  }

  function buildTerrain() {
    const seg = 440;
    const geo = new THREE.PlaneGeometry(T.SIZE, T.SIZE, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, n = pos.count, cell = T.SIZE / seg;
    // shift the grid points a little at random so no straight rows of triangles show in the light
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      if (Math.abs(x) >= T.HALF - 1 || Math.abs(z) >= T.HALF - 1) continue;
      const a = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, b = Math.sin(x * 39.346 + z * 11.135) * 24634.6345;
      pos.setX(i, x + (a - Math.floor(a) - 0.5) * cell * 0.7); pos.setZ(i, z + (b - Math.floor(b) - 0.5) * cell * 0.7);
    }
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = H(x, z);
      pos.setY(i, h);
      const [r, g, b] = groundColor(x, z, h);
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mat = MS.scenery.groundMaterial(false);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  // Rocks: a noisy, faceted icosphere with a flat underside, a few sharp fracture planes and dust on the upper faces.
  // kind: 'boulder' (rounded, blocky), 'slab' (flat plate, like the Murray formation in the horizon photo), 'angular' (fresh breccia)
  // smooth the normals across faces that meet at a small angle; sharper edges stay edges
  function creased(g, cos) {
    const p = g.attributes.position, n = g.attributes.normal, at = {}, key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    const N = []; for (let i = 0; i < p.count; i++) { N.push([n.getX(i), n.getY(i), n.getZ(i)]); (at[key(i)] = at[key(i)] || []).push(i); }
    for (const l of Object.values(at)) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) if (N[i][0] * N[j][0] + N[i][1] * N[j][1] + N[i][2] * N[j][2] > cos) { x += N[j][0]; y += N[j][1]; z += N[j][2]; } const k = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / k, y / k, z / k); }
  }
  const rockGeoCache = {};
  function rockGeometry(seed, kind, detail) {
    const key = kind + seed + ':' + (detail || 0); if (rockGeoCache[key]) return rockGeoCache[key];
    const R = U.rng(seed * 7919 + 13);
    const geo = new THREE.IcosahedronGeometry(1, detail || (kind === 'angular' ? 1 : 2));
    const pos = geo.attributes.position, v = new THREE.Vector3();
    const cuts = [];
    for (let i = 0; i < (kind === 'angular' ? 6 : 4); i++) {
      const n = new THREE.Vector3(R() - 0.5, (R() - 0.3) * 0.8, R() - 0.5).normalize();
      cuts.push({ n, d: 0.55 + R() * 0.3 });
    }
    // a slab has broken, angular sides and a flat top; a boulder a few steep faces
    for (let i = 0, a0 = R() * 6.28, m = kind === 'slab' ? 6 : 3; i < m; i++) { const a = a0 + (i + (R() - 0.5) * 0.7) / m * 6.28; cuts.push({ n: new THREE.Vector3(Math.cos(a), kind === 'slab' ? 0.1 : 0.35 * R(), Math.sin(a)).normalize(), d: (kind === 'slab' ? 0.45 : 0.6) + R() * 0.32 }); }
    if (kind === 'slab') cuts.push({ n: new THREE.Vector3((R() - 0.5) * 0.25, 1, (R() - 0.5) * 0.25).normalize(), d: 0.62 });
    const ox = R() * 50, oz = R() * 50;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      let r = 1 + (U.fbm(v.x * 1.6 + ox, v.z * 1.6 + v.y * 1.3 + oz, 3) - 0.5) * (kind === 'slab' ? 0.35 : 0.55);
      v.multiplyScalar(r);
      for (const c of cuts) { const s = v.dot(c.n); if (s > c.d) v.addScaledVector(c.n, c.d - s); }   // fracture planes
      if (kind === 'slab') { v.y *= 0.42; v.x *= 1.25; }
      if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.15;                                         // sits on the ground
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    const g2 = geo.index ? geo.toNonIndexed() : geo; g2.computeVertexNormals(); creased(g2, 0.72);
    // colours: rust rock, darker in the lower faces, pale dust on the upper ones
    const p2 = g2.attributes.position, n2 = g2.attributes.normal, col = new Float32Array(p2.count * 3);
    const base = kind === 'angular' ? [0.44, 0.33, 0.27] : kind === 'slab' ? [0.60, 0.42, 0.31] : [0.52, 0.36, 0.27];
    for (let i = 0; i < p2.count; i += 3) {
      const ny = (n2.getY(i) + n2.getY(i + 1) + n2.getY(i + 2)) / 3, y = (p2.getY(i) + p2.getY(i + 1) + p2.getY(i + 2)) / 3;
      const dust = 0, shade = 0.78 + 0.22 * U.smooth(-0.35, 0.5, y) + (R() - 0.5) * 0.12;
      const c = [U.lerp(base[0], 0.74, dust) * shade, U.lerp(base[1], 0.5, dust) * shade, U.lerp(base[2], 0.36, dust) * shade];
      for (let k = 0; k < 3; k++) col.set(c, (i + k) * 3);
    }
    g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
    rockGeoCache[key] = g2; return g2;
  }
  const rockMat = () => MS.scenery.rockMaterial();

  function buildRocks() {
    const R = U.rng(424242), big = U.rng(77);
    const kinds = ['boulder', 'boulder', 'slab', 'slab', 'angular', 'boulder', 'slab', 'angular'];
    const counts = [800, 800, 700, 700, 450, 500, 500, 300];
    const mat = rockMat();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    kinds.forEach((kind, vi) => {
      const inst = new THREE.InstancedMesh(rockGeometry(vi + 1, kind, 3), mat, counts[vi]);   // 320 faces each
      const gb = rockGeometry(vi + 1, kind, 3); gb.computeBoundingBox(); const bb = gb.boundingBox;
      let k = 0;
      while (k < counts[vi]) {
        const ang = R() * 6.2832, dd = 60 + Math.pow(R(), 1.7) * 1050;          // denser near the base, where you walk
        const x = Math.cos(ang) * dd, z = Math.sin(ang) * dd;
        if (Math.abs(x) > 1150 || Math.abs(z) > 1150) continue;
        if (Math.hypot(x, z) < 60 || Math.hypot(x - D.PAD.x, z - D.PAD.z) < 34) continue;
        if (MS.solid.clear(x, z)) continue;
        if (U.fbm(x * 0.01, z * 0.01, 2) < 0.42 && R() < 0.6) continue;
        const s = (kind === 'slab' ? 0.3 : 0.12) + Math.pow(R(), 3) * (kind === 'slab' ? 2.2 : 1.6);
        e.set((R() - 0.5) * 0.3, R() * 6.3, (R() - 0.5) * 0.3); q.setFromEuler(e);           // upright, any heading
        sc.set(s * (0.8 + R() * 0.5), s * (0.6 + R() * 0.5), s * (0.8 + R() * 0.5));
        // landing sites are chosen for few boulders: four fifths of the big ones, and all on the old wheel tracks, shrink to stones you drive over
        const top = s * 0.12 + bb.max.y * sc.y;
        if (top > 0.28 && (big() < 0.8 || MS.solid.track(x, z))) sc.multiplyScalar((0.12 + big() * 0.13) / top);
        const sink = Math.min(s, sc.x) * 0.12; p.set(x, H(x, z) + sink, z);
        m.compose(p, q, sc); inst.setMatrixAt(k, m); k++;
        MS.solid.addRock(x, z, (bb.max.x - bb.min.x) / 2 * sc.x * 0.92, (bb.max.z - bb.min.z) / 2 * sc.z * 0.92, e.y, sink + bb.max.y * sc.y);
      }
      inst.receiveShadow = true; inst.castShadow = true;
      scene.add(inst);
    });
    // Pebbles: many small stones close to the base, where the eye is
    const peb = new THREE.InstancedMesh(rockGeometry(99, 'angular', 1), mat, 3000);
    for (let k = 0; k < 3000; k++) {
      const a = R() * 6.283, d = 14 + Math.pow(R(), 0.7) * 260, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const s = 0.03 + Math.pow(R(), 2.5) * 0.16;
      e.set(R() * 3, R() * 6.3, R() * 3); q.setFromEuler(e); sc.set(s, s * 0.7, s);
      p.set(x, H(x, z) + s * 0.2, z); m.compose(p, q, sc); peb.setMatrixAt(k, m);
    }
    scene.add(peb);
  }

  function buildSky() {
    MS.scenery.buildSky(scene);
    // Stars
    const R = U.rng(77);
    const sp = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) {
      const u = R() * 2 - 1, a = R() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      sp[i * 3] = Math.cos(a) * r * 17500; sp[i * 3 + 1] = Math.abs(u) * 17500; sp[i * 3 + 2] = Math.sin(a) * r * 17500;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    starPts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    scene.add(starPts);
    // Sun: smaller than from Earth (≈ 0.35° across instead of 0.53°)
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,250,1)'); gr.addColorStop(0.18, 'rgba(255,250,235,1)'); gr.addColorStop(0.3, 'rgba(255,240,210,0.35)'); gr.addColorStop(1, 'rgba(255,230,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false, transparent: true }));
    sunSprite.scale.set(830, 830, 1);
    scene.add(sunSprite);
  }

  function cyl(rt, rb, h, color, seg) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, Math.max(seg || 40, 16)), lam(color)); }
  // boxes have rounded edges (graphics rule of 19 Dec 2026): radius about a fifth of the thinnest side, at most 12 cm
  const autoR = (w, h, d) => Math.min(0.12, 0.2 * Math.min(w, h, d));
  function box(w, h, d, color, r) { return new THREE.Mesh(U.roundedBoxGeo(w, h, d, r == null ? autoR(w, h, d) : r, 3), lam(color)); }
  // a capsule (cylinder with hemispherical ends) along y, as a lathe: pressure vessels, tank ends
  function capsuleGeo(r, len, seg, rings) {
    const pts = [], q = rings || 10, half = Math.max(0, len / 2 - r);
    for (let i = 0; i <= q; i++) { const a = -Math.PI / 2 + i / q * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-4, r * Math.cos(a)), -half + r * Math.sin(a))); }
    for (let i = 0; i <= q; i++) { const a = i / q * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-4, r * Math.cos(a)), half + r * Math.sin(a))); }
    return new THREE.LatheGeometry(pts, seg || 40);
  }
  // a smooth profile turned on a lathe: [[radius, height], ...] through a Catmull-Rom curve
  function latheGeo(profile, seg, n) {
    const c = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
    return new THREE.LatheGeometry(c.getPoints(n || 40).map(v => new THREE.Vector2(Math.max(1e-4, v.x), v.y)), seg || 48);
  }

  function tube(x1, z1, x2, z2, r, y, color) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const m = cyl(r, r, len, color || 0xdcdad5, 40);
    m.rotation.z = Math.PI / 2;
    const g = new THREE.Group(); g.add(m);
    g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    g.position.set((x1 + x2) / 2, H((x1 + x2) / 2, (z1 + z2) / 2) + y, (z1 + z2) / 2);
    scene.add(g); return g;
  }


  // ---- Base modules: a painted shell (panel seams, rivets, stencils, windows, red dust towards the ground) on a
  // cylinder with rings, a domed roof with a hatch and radiator panels, and legs on foot pads.
  function shellTexture(label, windows, seed) {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 512;
    const g = c.getContext('2d'), R = U.rng(seed);
    g.fillStyle = '#e9e6df'; g.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '120,110,100'},${0.03 + R() * 0.05})`; g.fillRect(R() * 2048, R() * 512, 2 + R() * 30, 2 + R() * 8); }
    const panels = 16;
    for (let i = 0; i < panels; i++) {                                    // panels in slightly different whites
      g.fillStyle = `rgba(${200 + R() * 40},${196 + R() * 40},${188 + R() * 40},0.18)`; g.fillRect(i * 128 + 3, 70, 122, 380);
    }
    g.strokeStyle = 'rgba(70,64,58,0.55)'; g.lineWidth = 3;
    for (let i = 0; i <= panels; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); }
    for (const y of [70, 260, 450]) { g.beginPath(); g.moveTo(0, y); g.lineTo(2048, y); g.stroke(); }
    g.fillStyle = 'rgba(60,55,50,0.6)';                                   // rivets
    for (let i = 0; i < panels; i++) for (const y of [78, 252, 268, 442]) for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(i * 128 + 12 + k * 21, y, 2.2, 0, 7); g.fill(); }
    // yellow-black stripes at the foot
    for (let x = 0; x < 2048; x += 40) { g.fillStyle = (x / 40) % 2 ? '#2b2925' : '#d9a628'; g.beginPath(); g.moveTo(x, 470); g.lineTo(x + 40, 470); g.lineTo(x + 20, 512); g.lineTo(x - 20, 512); g.fill(); }
    // windows: deep blue-grey glass with a frame and a reflection
    for (const wx of windows) {
      const x = wx * 2048, y = 150, w = 120, h = 84;
      g.fillStyle = '#5f5b55'; roundRect(g, x - w / 2 - 10, y - 10, w + 20, h + 20, 22); g.fill();
      const gr = g.createLinearGradient(x - w / 2, y, x + w / 2, y + h); gr.addColorStop(0, '#2d3b48'); gr.addColorStop(0.5, '#17212b'); gr.addColorStop(1, '#30404c');
      g.fillStyle = gr; roundRect(g, x - w / 2, y, w, h, 16); g.fill();
      g.fillStyle = 'rgba(255,240,220,0.18)'; g.beginPath(); g.moveTo(x - w / 2 + 10, y + 8); g.lineTo(x - 5, y + 8); g.lineTo(x - w / 2 + 40, y + h - 8); g.lineTo(x - w / 2 + 10, y + h - 8); g.fill();
      g.fillStyle = 'rgba(255,200,130,0.35)'; g.fillRect(x - w / 2 + 6, y + h - 14, w - 12, 6);   // warm light inside
    }
    // stencils
    g.fillStyle = '#2a2724'; g.font = 'bold 64px Segoe UI, Arial'; g.textAlign = 'center';
    for (const x of [0.34, 0.84]) g.fillText(label, x * 2048, 360);
    g.font = 'bold 26px Segoe UI, Arial'; g.fillStyle = '#4a4540';
    for (const x of [0.34, 0.84]) g.fillText('MERIDIAN-1 · PRESSURISED · 70 kPa', x * 2048, 400);
    g.fillStyle = '#b8412e'; g.fillRect(0.34 * 2048 - 260, 300, 26, 72); g.fillRect(0.84 * 2048 - 260, 300, 26, 72);
    // red dust creeping up from the ground, streaks from the roof
    const dg = g.createLinearGradient(0, 512, 0, 300); dg.addColorStop(0, 'rgba(150,80,45,0.75)'); dg.addColorStop(1, 'rgba(150,80,45,0)');
    g.fillStyle = dg; g.fillRect(0, 300, 2048, 212);
    for (let i = 0; i < 70; i++) { const x = R() * 2048, l = 40 + R() * 160; const sg = g.createLinearGradient(0, 0, 0, l); sg.addColorStop(0, 'rgba(160,95,60,0.35)'); sg.addColorStop(1, 'rgba(160,95,60,0)'); g.fillStyle = sg; g.fillRect(x, 0, 3 + R() * 8, l); }
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const shellMat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.75, metalness: 0.05 });
  function shadowAll(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }
  function moduleAt(x, z, Rr, Hh, label, windows, seed) {
    const g = new THREE.Group(), WHITE = 0xe6e3dd, GREY = 0x8f8d88, DARK = 0x4a4744;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(Rr, Rr, Hh, 64, 1, true), shellMat(shellTexture(label, windows, seed)));
    g.add(body);
    for (const y of [-Hh / 2 + 0.05, Hh / 2 - 0.05, -Hh / 2 + Hh * 0.47]) {          // structural rings
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Rr + 0.04, 0.09, 12, 96), lam(0xb9b6b0)); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
    }
    const roof = new THREE.Mesh(new THREE.SphereGeometry(Rr, 72, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe2dfd8, roughness: 0.8 }));
    roof.scale.y = 0.3; roof.position.y = Hh / 2; g.add(roof);
    const dustCap = new THREE.Mesh(new THREE.SphereGeometry(Rr * 0.995, 72, 12, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: 0xc89a78, roughness: 1, transparent: true, opacity: 0.35 }));
    dustCap.scale.y = 0.3; dustCap.position.y = Hh / 2 + 0.02; g.add(dustCap);
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.25, 40), lam(0xcfccc6)); hatch.position.y = Hh / 2 + Rr * 0.3; g.add(hatch);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 10, 32), lam(DARK)); wheel.rotation.x = Math.PI / 2; wheel.position.y = Hh / 2 + Rr * 0.3 + 0.15; g.add(wheel);
    for (let i = 0; i < 2; i++) {                                         // radiator panels on the roof
      const rad = new THREE.Mesh(U.roundedBoxGeo(Rr * 0.9, 0.05, 1.1, 0.024, 3), new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.35, metalness: 0.3 }));
      rad.position.set(0, Hh / 2 + Rr * 0.18, i ? 1.9 : -1.9); rad.rotation.x = i ? -0.25 : 0.25; g.add(rad);
    }
    const legs = Math.max(6, Math.round(Rr * 1.2));
    for (let i = 0; i < legs; i++) {                                      // legs with diagonal struts and foot pads
      const a = (i + 0.5) / legs * Math.PI * 2, lx = Math.cos(a) * (Rr - 0.6), lz = Math.sin(a) * (Rr - 0.6);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.1, 20), lam(GREY)); leg.position.set(lx, -Hh / 2 - 0.5, lz); g.add(leg);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.1, 32), lam(0x77746f)); pad.position.set(lx, -Hh / 2 - 1.05, lz); g.add(pad);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 12), lam(GREY)); st.position.set(lx * 0.88, -Hh / 2 - 0.45, lz * 0.88); st.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(st);
    }
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(Rr * 0.97, Rr * 0.97, 0.25, 48, 1, true), lam(0x6d6a65, { side: THREE.DoubleSide })); skirt.position.y = -Hh / 2 - 0.1; g.add(skirt);
    // outside lamps
    for (const a of [0.6, 3.6]) { const l = new THREE.Mesh(U.roundedBoxGeo(0.35, 0.18, 0.2, 0.06, 3), new THREE.MeshBasicMaterial({ color: 0xfff2d0 })); l.position.set(Math.cos(a) * (Rr + 0.1), Hh / 2 - 0.3, Math.sin(a) * (Rr + 0.1)); l.rotation.y = -a; g.add(l); }
    g.position.set(x, H(x, z) + Hh / 2 + 1.1, z);
    scene.add(shadowAll(g)); return g;
  }
  // ---- The storm shelter above the bunk: a yellow frame on the roof with room for 30 bags (5 × 6, about 2 × 3 m), a ladder up
  // to it, and on the ground a striped ring and a sign where the bags go. The bags appear one by one.
  const ROOF = 2.9 + 1.8, roofY = (x, z) => ROOF + 0.3 * Math.sqrt(Math.max(0, 36 - x * x - z * z));     // the domed roof of HAB-01 above its floor point
  const SH = { x: -3.9, z: -1, w: 2.0, l: 3.0 };
  function buildShelter() {
    const y0 = H(0, 0), g = new THREE.Group(), yellow = new THREE.MeshStandardMaterial({ color: 0xe0a81e, roughness: 0.55 }), alu = new THREE.MeshStandardMaterial({ color: 0xb9bcbf, roughness: 0.45, metalness: 0.5 });
    const pipe = (pts, r, mat) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), pts.length * 8, r, 12), mat); g.add(m); return m; };
    const along = (x1, z1, x2, z2, up) => { const o = []; for (let i = 0; i <= 10; i++) { const x = U.lerp(x1, x2, i / 10), z = U.lerp(z1, z2, i / 10); o.push([x, roofY(x, z) + up, z]); } return o; };
    const x1 = SH.x - SH.w / 2 - 0.06, x2 = SH.x + SH.w / 2 + 0.06, z1 = SH.z - SH.l / 2 - 0.06, z2 = SH.z + SH.l / 2 + 0.06;
    for (const up of [0.05, 0.3]) for (const c of [[x1, z1, x2, z1], [x2, z1, x2, z2], [x2, z2, x1, z2], [x1, z2, x1, z1]]) pipe(along(...c, up), 0.04, yellow);
    for (const [x, z] of [[x1, z1], [x2, z1], [x2, z2], [x1, z2], [x1, SH.z], [x2, SH.z]]) pipe([[x, roofY(x, z) - 0.05, z], [x, roofY(x, z) + 0.17, z], [x, roofY(x, z) + 0.34, z]], 0.045, yellow);
    for (let i = 1; i < 5; i++) { const x = SH.x - SH.w / 2 + i * SH.w / 5; pipe(along(x, z1, x, z2, 0.015), 0.012, yellow); }      // the places for the bags
    for (let i = 1; i < 6; i++) { const z = SH.z - SH.l / 2 + i * SH.l / 6; pipe(along(x1, z, x2, z, 0.015), 0.012, yellow); }
    // ladder from the ground to the frame
    const a = [-6.95, 0, 1.95], b = [-5.75, roofY(-5.5, 1.5) + 0.25, 1.5], c = [-4.75, roofY(-4.75, 0.9) + 0.25, 0.75];
    for (const s of [-0.24, 0.24]) pipe([a, [U.lerp(a[0], b[0], 0.5), b[1] / 2, U.lerp(a[2], b[2], 0.5)], b, c].map(q => [q[0] + s * 0.35, q[1], q[2] + s]), 0.035, alu);
    for (let i = 1; i < 16; i++) { const k = i / 16, q = [U.lerp(a[0], b[0], k), b[1] * k, U.lerp(a[2], b[2], k)]; pipe([[q[0] - 0.084, q[1], q[2] - 0.24], [q[0], q[1], q[2]], [q[0] + 0.084, q[1], q[2] + 0.24]], 0.022, alu); }
    g.position.set(0, y0, 0); scene.add(shadowAll(g));
    // the bags: soft, a little uneven, each lying along the slope of the roof
    const geo = U.roundedBoxGeo(0.385, 0.15, 0.485, 0.07, 5), P = geo.attributes.position, R = U.rng(31);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y > 0) P.setY(i, y * (0.75 + 0.45 * Math.cos(x / 0.385 * 2.4) * Math.cos(z / 0.485 * 2.4)) + 0.02 * (U.fbm(x * 14 + 9, z * 14, 2) - 0.5)); }
    geo.computeVertexNormals();
    const bags = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: bagTexture(), roughness: 0.95 }), 30), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    for (let i = 0; i < 30; i++) {
      const x = SH.x + SH.w / 2 - (Math.floor(i / 6) + 0.5) * SH.w / 5, z = SH.z - SH.l / 2 + (i % 6 + 0.5) * SH.l / 6, e = 0.02;
      const n = new THREE.Vector3(-(roofY(x + e, z) - roofY(x - e, z)) / (2 * e), 1, -(roofY(x, z + e) - roofY(x, z - e)) / (2 * e)).normalize();
      Q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, (R() - 0.5) * 0.12));
      M.compose(new THREE.Vector3(x, y0 + roofY(x, z), z).addScaledVector(n, 0.085), Q, new THREE.Vector3(1, 0.94 + R() * 0.14, 1)); bags.setMatrixAt(i, M);
      const k = 0.88 + R() * 0.2; bags.setColorAt(i, col.setRGB(k, k * (0.97 + R() * 0.04), k * (0.95 + R() * 0.05)));
    }
    bags.castShadow = bags.receiveShadow = true; bags.frustumCulled = false; scene.add(bags); dyn.bags = bags;
    // the place on the ground
    const q = D.places.find(p => p.id === 'berm'), ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.6, 72, 1), new THREE.MeshLambertMaterial({ map: hazardTexture(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    const uv = ring.geometry.attributes.uv, rp = ring.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) { const x = rp.getX(i), y = rp.getY(i), t = i % 73 / 72; uv.setXY(i, t * 10, Math.hypot(x, y) > 1.4 ? 1 : 0); rp.setZ(i, H(q.x + x, q.z - y) - H(q.x, q.z)); }
    ring.geometry.computeVertexNormals(); ring.rotation.x = -Math.PI / 2; ring.receiveShadow = true; put(ring, q.x, q.z, 0.035);
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 512; const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const post = cyl(0.045, 0.05, 2.0, 0x8f8d88, 20); post.castShadow = true; put(post, -9.9, 1.5, 1.0);
    const board = new THREE.Group(), plate = box(1.44, 0.98, 0.05, 0xd9d4c8, 0.02), face = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.92), new THREE.MeshBasicMaterial({ map: tex })); face.position.z = 0.03;
    board.add(plate, face); board.position.set(-9.9, H(-9.9, 1.5) + 2.2, 1.56); board.rotation.y = 0.12; scene.add(board);
    let shown = -1;
    dyn.shelterSign = n => {
      if (n === shown) return; shown = n; const c = cv.getContext('2d');
      c.fillStyle = '#f4efe2'; c.fillRect(0, 0, 768, 512); c.fillStyle = '#e0a81e'; c.fillRect(0, 0, 768, 118);
      c.fillStyle = '#1d1a18'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 84px Segoe UI, Arial'; c.fillText('BUNK SHELTER', 384, 62);
      c.font = 'bold 62px Segoe UI, Arial'; c.fillText(n < 30 ? 'Regolith bags: press E' : 'Finished', 384, 188); c.fillText(`${n} / 30 on the roof`, 384, 272);
      for (let i = 0; i < 30; i++) { const x = 100 + (i % 15) * 38.5, y = 336 + Math.floor(i / 15) * 74; c.fillStyle = i < n ? '#9a5a3a' : '#fffdf7'; roundRect(c, x, y, 32, 58, 9); c.fill(); c.strokeStyle = '#5b3424'; c.lineWidth = 3; c.stroke(); }
      tex.needsUpdate = true;
    };
    dyn.shelterSign(0);
    const lab = labelSprite('BUNK SHELTER · E', 1.9); lab.position.set(q.x - 1.2, H(q.x, q.z) + 3.9, q.z); scene.add(lab);
  }
  function hazardTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#e0a81e'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#2b2925';
    for (const x of [-128, 0]) { g.beginPath(); g.moveTo(x + 64, 64); g.lineTo(x + 128, 64); g.lineTo(x + 192, 0); g.lineTo(x + 128, 0); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
  }
  function bagTexture() {      // woven cloth with dust and a seam
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), R = U.rng(8);
    g.fillStyle = '#a8714f'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 4) { g.fillStyle = `rgba(60,34,22,${0.10 + R() * 0.10})`; g.fillRect(i, 0, 1.6, 256); g.fillRect(0, i, 256, 1.6); }
    for (let i = 0; i < 260; i++) { g.fillStyle = R() < 0.5 ? 'rgba(214,158,118,0.13)' : 'rgba(74,42,28,0.10)'; g.beginPath(); g.arc(R() * 256, R() * 256, 4 + R() * 22, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(52,30,20,0.75)'; g.lineWidth = 3; g.setLineDash([9, 6]); g.beginPath(); g.moveTo(0, 26); g.lineTo(256, 26); g.stroke();
    return new THREE.CanvasTexture(c);
  }
  // the cable from the charging post to the rover while it charges
  let cableKey = '';
  function chargeCable(s) {
    const r = s.rover, on = r.hasBattery && MS.sim.roverNearCharger(s), key = on ? [r.x, r.z, r.yaw].map(v => v.toFixed(2)).join() : '';
    if (key === cableKey) return; cableKey = key;
    if (dyn.cable) { scene.remove(dyn.cable); dyn.cable.geometry.dispose(); dyn.cable = null; }
    if (!on) return;
    const dx = r.x - 13, dz = r.z - 17, d = Math.hypot(dx, dz) || 1, e = Math.max(0.6, d - 1.15), at = (k, y) => { const x = 13 + dx / d * k, z = 17 + dz / d * k; return new THREE.Vector3(x, H(x, z) + y, z); };
    dyn.cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0.2, 1.2), at(0.5, 0.85), at(U.lerp(0.5, e, 0.5), 0.12), at(e - 0.1, 0.6), at(e, 0.85)]), 48, 0.035, 12), new THREE.MeshStandardMaterial({ color: 0xd8691c, roughness: 0.6 }));
    dyn.cable.castShadow = true; scene.add(dyn.cable);
  }
  function bedrockTexture() {      // worn, layered mudstone broken into slabs by fine cracks; the last pixels meet the first
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), R = U.rng(61), im = g.createImageData(N, N);
    const pts = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) pts.push([(i + 0.15 + R() * 0.7) / 9 * N, (j + 0.15 + R() * 0.7) / 9 * N, 0.86 + R() * 0.2]);
    const W1 = d => Math.min(Math.abs(d), N - Math.abs(d));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = x + 26 * (U.fbm(x * 0.02, y * 0.02, 3) - 0.5), wy = y + 26 * (U.fbm(x * 0.02 + 50, y * 0.02, 3) - 0.5);
      let a = 1e9, b = 1e9, t = 1; const ci = Math.floor(x / N * 9), cj = Math.floor(y / N * 9);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const p = pts[((ci + i + 9) % 9) * 9 + (cj + j + 9) % 9], d = Math.hypot(W1(wx - p[0]), W1(wy - p[1])); if (d < a) { b = a; a = d; t = p[2]; } else if (d < b) b = d; }
      const crack = U.smooth(1, 5, b - a), grain = 0.86 + 0.28 * U.fbm(x * 0.09, y * 0.09, 3) + 0.10 * (R() - 0.5), k = (0.42 + 0.58 * crack) * t * grain, o = (y * N + x) * 4;
      im.data[o] = 176 * k; im.data[o + 1] = 128 * k; im.data[o + 2] = 98 * k; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  // ---- White veins in cracked bedrock, after the calcium sulphate veins photographed by Opportunity (“Homestake”) and Curiosity
  // (“Garden City”): thin pale plates that stand a little above the worn rock between them, and flat broken pieces beside them.
  function buildVeins(cx, cz) {
    const R = U.rng(5150), rim = a => 4.0 + 1.5 * U.fbm(Math.cos(a) * 1.3 + 7, Math.sin(a) * 1.3 + 3, 3);
    const rise = (x, z) => { const k = Math.hypot(x, z) / rim(Math.atan2(z, x)), n = U.fbm(x * 0.55 + 20, z * 0.55, 3); return (0.05 + 0.2 * Math.floor(n * 5 + 0.4 * U.fbm(x * 3, z * 3, 2)) / 4) * U.smooth(1, 0.72, k) - 0.12 * U.smooth(0.85, 1.05, k) + 0.03 * (U.fbm(x * 5, z * 5 + 4, 3) - 0.5); };
    const y = (x, z) => H(cx + x, cz + z) + rise(x, z), pos = [], col = [], idx = [], uvs = [];
    const NA = 224, NR = 90;
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
      const a = i / NA * Math.PI * 2, r = j / NR * rim(a) * 1.05, x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.push(x, y(x, z) - H(cx, cz), z);
      const n = 0.84 + 0.4 * (U.fbm(x * 1.2, z * 1.2 + 9, 3) - 0.4); col.push(0.78 * n, 0.76 * n, 0.75 * n); uvs.push(x / 5.5, z / 5.5);
      if (j < NR && i < NA) { const p = j * (NA + 1) + i; idx.push(p, p + 1, p + NA + 1, p + 1, p + NA + 2, p + NA + 1); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const tex = bedrockTexture(), rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, bumpMap: tex, bumpScale: 0.035, roughness: 0.96, side: THREE.DoubleSide })); rock.receiveShadow = true; put(rock, cx, cz, 0);
    // one vein: a plate standing in its crack; width, height and the broken upper edge vary along it
    const vp = [], vc = [], vi = [];
    const vein = (pts, w, h) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1]))), len = curve.getLength(), n = Math.ceil(len / 0.022), seed = R() * 100, base = vp.length / 3;
      for (let i = 0; i <= n; i++) {
        const k = i / n, c = curve.getPointAt(k), t = curve.getTangentAt(k), s = k * len, wob = 0.05 * (U.fbm(s * 2.4 + seed, 3, 3) - 0.5), x = c.x - t.z * wob, z = c.z + t.x * wob;
        const end = U.smooth(0, 0.08, k) * U.smooth(1, 0.92, k), gap = U.smooth(0.30, 0.40, U.fbm(s * 0.9 + seed, 8, 2));
        const W = w * (0.55 + 0.9 * U.fbm(s * 1.7 + seed, 1, 2)) * (0.3 + 0.7 * end), T = h * Math.max(0.12, 0.1 + 1.5 * U.fbm(s * 3.1 + seed, 5, 3) + 0.9 * (U.fbm(s * 17, seed, 2) - 0.5) - 0.3 * (Math.floor(s * 5 + seed) * 7 % 3 === 0 ? 1 : 0)) * end * (0.15 + 0.85 * gap), b = y(x, z) - H(cx, cz);
        const lean = 0.25 * (U.fbm(s * 0.7 + seed, 12, 2) - 0.5) * T;
        for (const [o, up, sh] of [[-0.75, -0.04, 0.6], [-0.5, T * 0.35, 0.8], [-0.36, T, 0.98], [0.3, T * 0.86, 0.94], [0.5, T * 0.3, 0.78], [0.75, -0.04, 0.6]]) {
          vp.push(x - t.z * (W * o + lean), b + up, z + t.x * (W * o + lean));
          const d = sh * (0.93 + 0.14 * U.fbm(s * 6 + seed, o * 4, 2)), dust = up < 0 ? 0.35 : 0.1 * U.fbm(s * 2, seed + 4, 2); vc.push(0.93 * d, (0.90 - 0.16 * dust) * d, (0.85 - 0.32 * dust) * d);
        }
        if (i < n) for (let q = 0; q < 5; q++) { const p = base + i * 6 + q; vi.push(p, p + 1, p + 6, p + 1, p + 7, p + 6); }
      }
    };
    vein([[-4.2, -1.3], [-2.6, -0.7], [-0.9, -1.0], [0.8, -0.3], [2.5, -0.5], [4.2, 0.4]], 0.040, 0.13);
    vein([[-3.6, 1.5], [-2.0, 1.1], [-0.4, 1.7], [1.4, 1.2], [3.4, 2.1]], 0.034, 0.11);
    vein([[-2.7, -3.0], [-2.3, -1.8], [-2.55, -0.7], [-2.0, 0.3], [-2.0, 1.1], [-1.5, 2.6]], 0.024, 0.08);
    vein([[1.4, -3.4], [1.1, -2.0], [1.55, -0.4], [1.2, 0.5], [1.4, 1.2], [2.0, 3.2]], 0.030, 0.10);
    for (const p of [[[-0.9, -1.0], [-0.5, 0.2], [-0.4, 1.7]], [[-4.0, 0.2], [-3.0, 0.1], [-2.0, 0.3]], [[1.1, -2.0], [2.2, -1.7], [3.3, -2.1]], [[-2.3, -1.8], [-1.0, -2.2], [1.1, -2.0]], [[2.5, -0.5], [2.7, 0.7], [3.4, 2.1]], [[-0.5, 0.2], [0.4, 0.5], [1.2, 0.5]], [[-0.4, 1.7], [-0.1, 2.6], [0.4, 3.5]]]) vein(p, 0.012 + R() * 0.012, 0.03 + R() * 0.04);
    const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); vg.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3)); vg.setIndex(vi); vg.computeVertexNormals();
    const veins = new THREE.Mesh(vg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true, side: THREE.DoubleSide })); veins.castShadow = veins.receiveShadow = true; put(veins, cx, cz, 0);
    // flat broken plates beside the veins
    const plate = rockGeometry(5, 'slab', 3), frag = new THREE.InstancedMesh(plate, new THREE.MeshStandardMaterial({ color: 0xf0e8dc, roughness: 0.6 }), 90), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < 90; i++) {
      const v = Math.floor(R() * (vp.length / 18)) * 18, a = R() * 6.3, d = 0.08 + Math.pow(R(), 2) * 0.6, x = vp[v] + Math.cos(a) * d, z = vp[v + 2] + Math.sin(a) * d, s = 0.025 + Math.pow(R(), 2) * 0.09;
      q.setFromEuler(new THREE.Euler((R() - 0.5) * 0.5, R() * 6.3, (R() - 0.5) * 0.5)); m.compose(new THREE.Vector3(cx + x, y(x, z) + s * 0.12, cz + z), q, new THREE.Vector3(s * 1.5, s * 0.55, s)); frag.setMatrixAt(i, m);
    }
    frag.castShadow = frag.receiveShadow = true; frag.frustumCulled = false; scene.add(frag);
  }

  // Landing pad: sintered regolith in hexagonal tiles, a painted ring and cross, scorch marks and drifted dust
  function padTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d'), R = U.rng(5150), C = 512;
    g.fillStyle = '#8a7666'; g.fillRect(0, 0, 1024, 1024);
    const s = 34, hh = s * Math.sqrt(3);
    for (let row = -1; row < 1024 / hh + 1; row++) for (let col = -1; col < 1024 / (s * 1.5) + 1; col++) {
      const x = col * s * 1.5, y = row * hh + (col % 2 ? hh / 2 : 0), k = 0.88 + R() * 0.2;
      g.fillStyle = `rgb(${Math.round(140 * k)},${Math.round(118 * k)},${Math.round(102 * k)})`;
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.lineTo(x + Math.cos(a) * (s - 2), y + Math.sin(a) * (s - 2)); } g.closePath(); g.fill();
    }
    g.strokeStyle = '#e8e2d6'; g.lineWidth = 22; g.beginPath(); g.arc(C, C, 420, 0, 7); g.stroke();
    g.lineWidth = 10; g.beginPath(); g.arc(C, C, 380, 0, 7); g.stroke();
    g.fillStyle = '#e8e2d6'; g.fillRect(C - 26, C - 200, 52, 400); g.fillRect(C - 200, C - 26, 400, 52);
    g.fillStyle = '#c4492f'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(C + Math.cos(a) * 470, C + Math.sin(a) * 470, 14, 0, 7); g.fill(); }
    const sc = g.createRadialGradient(C, C, 20, C, C, 260); sc.addColorStop(0, 'rgba(40,30,25,0.55)'); sc.addColorStop(1, 'rgba(40,30,25,0)');
    g.fillStyle = sc; g.fillRect(0, 0, 1024, 1024);                                        // engine scorch from Meridian-1
    for (let i = 0; i < 260; i++) {                                                          // drifted dust
      const x = R() * 1024, y = R() * 1024, r = 10 + R() * 70, dg = g.createRadialGradient(x, y, 0, x, y, r);
      dg.addColorStop(0, `rgba(170,95,60,${0.15 + R() * 0.25})`); dg.addColorStop(1, 'rgba(170,95,60,0)'); g.fillStyle = dg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; return tex;
  }

  // Regolith pit: freshly dug, darker damp-looking soil fading into the ground, with spade marks
  function pitTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), R = U.rng(808);
    const rg = g.createRadialGradient(128, 128, 30, 128, 128, 128); rg.addColorStop(0, 'rgba(70,40,28,1)'); rg.addColorStop(0.7, 'rgba(95,55,36,0.9)'); rg.addColorStop(1, 'rgba(120,70,45,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { const a = R() * 6.28, d = R() * 95; g.strokeStyle = `rgba(${R() < 0.5 ? '40,22,15' : '150,95,65'},0.35)`; g.lineWidth = 2 + R() * 3; g.beginPath(); g.moveTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.lineTo(128 + Math.cos(a) * d + (R() - 0.5) * 18, 128 + Math.sin(a) * d + (R() - 0.5) * 18); g.stroke(); }
    return new THREE.CanvasTexture(c);
  }

  function buildBase() {
    const WHITE = 0xe6e3dd, GREY = 0x9a9893, DARK = 0x3a3836;
    // Habitat module HAB-01
    moduleAt(0, 0, 6, 3.6, 'HAB-01', [0.08, 0.42, 0.58, 0.92], 11);
    const hl = labelSprite('HAB-01'); hl.position.set(0, H(0, 0) + 7.4, 0); scene.add(hl);
    // Airlock towards +z
    const al = tube(0, 5, 0, 10.6, 1.55, 1.9, WHITE);
    for (const zz of [6.6, 8.4, 10.2]) { const rb = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 12, 64), lam(0xb9b6b0)); put(rb, 0, zz, 1.9); }
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.13, 14, 64), lam(0x77746f)); frame.scale.y = 1.25; put(frame, 0, 10.7, 1.55);
    const door = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32), new THREE.MeshStandardMaterial({ color: 0x8a8781, roughness: 0.6, metalness: 0.3 })); door.scale.y = 1.25; put(door, 0, 10.72, 1.55);
    const port = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), new THREE.MeshBasicMaterial({ color: 0x1d2730 })); put(port, 0, 10.74, 2.15);
    const dwheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 10, 32), lam(0x3a3836)); put(dwheel, 0, 10.76, 1.35);
    for (const sx of [-0.55, 0.55]) { const hz = box(0.5, 0.12, 0.06, 0xd9a628); put(hz, sx, 10.74, 0.55); }
    for (let i = 0; i < 2; i++) { const stp = box(1.4, 0.12, 0.45, 0x77746f); put(stp, 0, 11.15 + i * 0.45, 0.42 - i * 0.18); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: 0x3fd06a })); put(lamp, 0.9, 10.8, 2.7); dyn.airLamp = lamp;
    const ramp = box(1.6, 0.08, 2.0, GREY); ramp.rotation.x = 0.25; put(ramp, 0, 11.9, 0.3);
    const all = labelSprite('AIRLOCK · E', 2.6); all.position.set(0, H(0, 8) + 4.0, 8); scene.add(all);
    // LAB-02 and tunnel
    moduleAt(-15, -3, 4.6, 3.0, 'LAB-02', [0.25, 0.75], 23);
    const ll = labelSprite('LAB-02'); ll.position.set(-15, H(-15, -3) + 6.3, -3); scene.add(ll);
    tube(-10.5, -2, -5.5, -1, 1.3, 1.9);
    // Greenhouse (geodesic dome) and the tunnel you walk through
    buildGreenhouse(MS.interior.GH.CX, MS.interior.GH.CZ);
    // Propellant plant
    const tk = [['LOX', -32, -24, 0xe8e6e1], ['CH4', -28.5, -24, 0xe8e6e1], ['H2O', -25, -24, 0xd8d6d1]];
    const tankMat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.25 });
    for (const [t, x, z, c] of tk) {
      // insulated cryogenic tank: a tall capsule on a rounded skirt, with two stiffening bands and a relief valve on top
      const tg = new THREE.Group();
      const shell = new THREE.Mesh(capsuleGeo(1.3, 6.2, 48, 12), tankMat(c)); shell.position.y = 3.6; tg.add(shell);
      const skirt = new THREE.Mesh(latheGeo([[1.32, 0], [1.36, 0.25], [1.3, 0.7], [1.15, 1.0]], 48, 16), lam(0x9a9893)); tg.add(skirt);
      for (const y of [2.2, 4.6]) { const band = new THREE.Mesh(new THREE.TorusGeometry(1.31, 0.06, 10, 64), lam(0xb9b6b0)); band.rotation.x = Math.PI / 2; band.position.y = y; tg.add(band); }
      const valve = new THREE.Mesh(capsuleGeo(0.12, 0.5, 16, 6), lam(0x8e8b85)); valve.position.set(0.35, 6.75, 0); tg.add(valve);
      put(shadowAll(tg), x, z, 0);
      const lb = labelSprite(t, 1.6); lb.position.set(x, H(x, z) + 3.4, z + 1.4); scene.add(lb);
    }
    const gasT = new THREE.Mesh(capsuleGeo(1.1, 5.4, 40, 10), tankMat(0xdedcd6)); gasT.rotation.z = Math.PI / 2; put(gasT, -28.5, -20.2, 1.3);
    for (const dx of [-1.6, 1.6]) { const cr = new THREE.Mesh(latheGeo([[0.25, 0], [0.32, 0.12], [0.3, 0.3]], 24, 8), lam(0x8e8b85)); cr.scale.set(3, 1, 0.9); put(cr, -28.5 + dx, -20.2, 0); }   // saddles
    // Sabatier reactor: a horizontal pressure vessel (the catalyst bed) on a rounded skid, with a heat-exchanger coil
    const sab = new THREE.Group();
    const skid = box(4.6, 0.35, 3.0, 0x8d8a84, 0.1); skid.position.y = 0.18; sab.add(skid);
    const ves = new THREE.Mesh(capsuleGeo(0.85, 3.8, 40, 10), new THREE.MeshStandardMaterial({ color: 0xcfccc5, roughness: 0.5, metalness: 0.35 })); ves.rotation.z = Math.PI / 2; ves.position.set(0, 1.3, -0.45); sab.add(ves);
    for (const dx of [-1.1, 0, 1.1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.045, 8, 48), lam(0x9a9893)); r.rotation.y = Math.PI / 2; r.position.set(dx, 1.3, -0.45); sab.add(r); }
    const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => new THREE.Vector3(-1.4 + i * 0.07, 1.1 + 0.32 * Math.sin(i * 0.9), 0.85 + 0.32 * Math.cos(i * 0.9)))), 160, 0.05, 8), lam(0xb08a5a)); sab.add(coil);
    const cab = box(1.0, 1.3, 0.9, 0xcfccc5, 0.12); cab.position.set(1.6, 0.98, 0.9); sab.add(cab);
    put(shadowAll(sab), -28, -16.5, 0);
    const sabL = labelSprite('SABATIER', 2); sabL.position.set(-28, H(-28, -15) + 3.3, -14.9); scene.add(sabL);
    // electrolyser: a rounded cabinet with louvres, and the two gas separators (H₂ and O₂) beside it
    const elec = new THREE.Group();
    const ecab = box(2.4, 2.2, 2.4, 0xcfccc5, 0.22); ecab.position.y = 1.1; elec.add(ecab);
    for (let i = 0; i < 5; i++) { const lv = box(1.6, 0.06, 0.05, 0x8d8a84, 0.02); lv.position.set(0, 0.6 + i * 0.22, 1.22); elec.add(lv); }
    for (const [dz, c] of [[-0.55, 0xdedcd6], [0.55, 0xe6e3dd]]) { const sep = new THREE.Mesh(capsuleGeo(0.42, 2.0, 32, 8), lam(c)); sep.position.set(1.75, 1.0, dz); elec.add(sep); }
    put(shadowAll(elec), -22.5, -18.5, 0);
    // water extractor: a rounded oven body under a round hopper funnel with a rolled rim
    const hop = box(2.4, 1.6, 2.4, 0xb9b6ae, 0.25); put(hop, -18, -13.5, 0.8);
    const fun = new THREE.Mesh(latheGeo([[0.55, 0], [0.62, 0.12], [0.95, 0.55], [1.38, 1.0], [1.5, 1.12], [1.45, 1.18]], 48, 30), lam(0x8d8a84, { side: THREE.DoubleSide })); put(fun, -18, -13.5, 1.55);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.06, 8, 64), lam(0x77746f)); rim.rotation.x = Math.PI / 2; put(rim, -18, -13.5, 2.72);
    const hopL = labelSprite('WATER', 1.6); hopL.position.set(-18, H(-18, -12) + 3.3, -12.2); scene.add(hopL);
    tube(-25, -20, -6, -4, 0.18, 0.6, 0x8e8b85);
    // Dish and mast
    const pole = cyl(0.12, 0.12, 4, GREY, 8); put(pole, -6, -26, 2);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2, 48, 14, 0, Math.PI * 2, 0, 0.75), lam(0xf0eee9, { side: THREE.DoubleSide }));
    dish.rotation.x = -2.0; put(dish, -6, -26, 4.6);
    const mast = cyl(0.06, 0.1, 12, GREY, 6); put(mast, 8, -12, 6);
    // Battery bank and charging post
    for (let i = 0; i < 4; i++) {
      put(box(1.6, 1.3, 1.2, 0x8c8a86, 0.14), -46 + i * 2, 17, 0.65);
      for (const dx of [-0.4, 0.4]) put(new THREE.Mesh(capsuleGeo(0.07, 0.24, 12, 4), lam(dx < 0 ? 0xa3321f : 0x2c2e33)), -46 + i * 2 + dx, 17, 1.36);   // terminals
    }
    put(new THREE.Mesh(capsuleGeo(0.22, 1.7, 24, 8), lam(0x6c6a66)), 13, 17, 0.85);   // charging post
    const plug = box(0.28, 0.2, 0.16, 0x2c2e33, 0.06); put(plug, 13, 17.22, 1.2);
    // Regolith pit
    const pit = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), new THREE.MeshLambertMaterial({ map: pitTexture(), transparent: true, depthWrite: false })); pit.rotation.x = -Math.PI / 2; pit.receiveShadow = true; put(pit, -9, 19, 0.04);
    for (let i = 0; i < 9; i++) { const a = i * 0.7, d = 3.4 + (i % 3) * 0.4, sp = new THREE.Mesh(rockGeometry(40 + i, 'slab'), rockMat()); sp.scale.setScalar(0.25 + (i % 4) * 0.08); sp.castShadow = true; put(sp, -9 + Math.cos(a) * d, 19 + Math.sin(a) * d, 0.05); }   // spoil heap
    const pitL = labelSprite('REGOLITH PIT · E', 1.9); pitL.position.set(-9, H(-9, 19) + 2.4, 19); scene.add(pitL);
    buildShelter();
    // Solar array rows
    dyn.rows = [];
    D.panelRows.forEach((r, i) => {
      const g = new THREE.Group();
      g.position.set(r.x, H(r.x, r.z), r.z);
      for (const dx of [-2.2, 2.2]) { const l = cyl(0.06, 0.07, 1.4, GREY, 16); l.position.set(dx, 0.7, 0); g.add(l); }
      const frame = cyl(0.05, 0.05, 5.2, GREY, 16); frame.rotation.z = Math.PI / 2; frame.position.set(0, 1.35, 0); g.add(frame);
      const pmat = lam(0x1d2a4a);
      const panel = new THREE.Mesh(U.roundedBoxGeo(5, 0.06, 2, 0.028, 3), pmat);
      panel.position.set(0, 1.45, 0); panel.rotation.x = U.rad(30);
      g.add(panel);
      // electrodynamic dust shield: a gold busbar along the lower edge and a faint bluish sheen on the glass
      const eds = new THREE.Group(); const bus = box(5.02, 0.03, 0.07, 0xc89a40); bus.position.set(0, 0.03, 1.0); eds.add(bus);
      const bus2 = box(5.02, 0.03, 0.05, 0xc89a40); bus2.position.set(0, 0.03, -1.0); eds.add(bus2);
      const box3 = box(0.25, 0.18, 0.12, 0x3e4046); box3.position.set(2.3, -0.1, 1.05); eds.add(box3);
      eds.visible = false; panel.add(eds);
      scene.add(g);
      dyn.rows.push({ panel, mat: pmat, eds });
    });
    // Landing pad
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 0.12, 96), [lam(0x6e5a4c), new THREE.MeshLambertMaterial({ map: padTexture() }), lam(0x6e5a4c)]);
    pad.receiveShadow = true; put(pad, D.PAD.x, D.PAD.z, 0.02);
    dyn.padLights = [];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), new THREE.MeshBasicMaterial({ color: 0x555555 }));
      put(lm, D.PAD.x + Math.cos(a) * 25.5, D.PAD.z + Math.sin(a) * 25.5, 0.25); dyn.padLights.push(lm);
    }
    const beacon = new THREE.Group();
    const bp = cyl(0.08, 0.08, 3, GREY, 8); bp.position.y = 1.5; beacon.add(bp);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff5533 })); bl.position.y = 3.1; beacon.add(bl);
    beacon.position.set(D.PAD.x, H(D.PAD.x, D.PAD.z), D.PAD.z); scene.add(beacon); dyn.beacon = beacon; dyn.beaconLamp = bl;
  }

  function buildFar() {
    const GREY = 0x9a9893;
    // Cargo lander wreck (js/wreck.js)
    dyn.crates = MS.wreck.build(scene, H, groundColor);
    // Meridian-1 fission reactor behind its berm
    const rx = 232, rz = -168;
    const core = cyl(0.7, 0.8, 2.6, 0xb4b2ad, 48); put(core, rx, rz, 1.3);
    const top = new THREE.Mesh(latheGeo([[0.8, 0], [0.78, 0.25], [0.6, 0.75], [0.3, 1.1], [0.05, 1.22]], 40, 20), lam(0xb4b2ad)); put(top, rx, rz, 2.6);
    const rad = new THREE.Group();
    for (let i = 0; i < 4; i++) { const f = box(0.06, 2.6, 2.4, 0xdedbd5); const a = i / 4 * Math.PI * 2; f.position.set(Math.cos(a) * 1.9, 3.3, Math.sin(a) * 1.9); f.rotation.y = -a; rad.add(f); }
    rad.position.set(rx, H(rx, rz), rz); scene.add(rad); dyn.radiator = rad;
    const spool = cyl(0.8, 0.8, 0.9, 0x2d2b29, 40); spool.rotation.x = Math.PI / 2; put(spool, rx + 3, rz + 1.5, 0.8); dyn.spool = spool;
    const ctl = box(0.8, 1.1, 0.5, 0xeceae4); put(ctl, rx - 2.2, rz + 1.2, 0.55); dyn.controller = ctl;
    const rl = labelSprite('KRP-1', 1.8); rl.position.set(rx, H(rx, rz) + 5, rz); scene.add(rl);
    // Fresh impact crater at the edge of the debris apron: bright ice on the floor, ice blocks in the ejecta
    {
      const sx = -150, sz = -316, R = 7, OUT = 16;
      const g = new THREE.RingGeometry(0.01, OUT, 64, 24);
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, cols = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) / R;
        const wob = (U.fbm(x * 0.4 + 5, z * 0.4 - 2, 2) - 0.5);
        let y = r < 1 ? 0.04 + 0.5 * Math.pow(r, 4) : 0.55 * Math.exp(-(r - 1) * 2.2);
        y += wob * 0.12 * Math.min(r, 1.4);
        p.setY(i, H(sx + x, sz + z) + y + 0.1);
        // fresh ejecta is darker than the dusty ground (dust blown away), fading out to the plain
        const gc = groundColor(sx + x, sz + z, H(sx + x, sz + z));
        const dark = 1 - 0.45 * (1 - U.smooth(1, OUT / R, r));
        const icy = r < 0.72 ? 1 - U.smooth(0.45, 0.72, r) : 0;
        const k = icy * U.smooth(0.42, 0.6, U.fbm(x * 0.6, z * 0.6, 2));
        const c = [U.lerp(gc[0] * dark, 0.9, k), U.lerp(gc[1] * dark, 0.93, k), U.lerp(gc[2] * dark, 0.96, k)];
        cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2];
        p.setX(i, sx + x); p.setZ(i, sz + z);
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      scene.add(m);
      for (let i = 0; i < 14; i++) {
        const a = i * 2.39, d = 5.5 + (i % 5) * 1.6;
        const blk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25 + (i % 3) * 0.15, 1), lam(0xe8eef2)); blk.scale.set(1, 0.7 + (i % 4) * 0.1, 1.15);
        blk.rotation.set(i, i * 0.7, 0);
        put(blk, sx + Math.cos(a) * d, sz + Math.sin(a) * d, 0.35);
      }
    }
    // Minerals
    buildVeins(96, -86);
    for (let i = 0; i < 60; i++) { const g = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), lam(0x3c3c44)); put(g, -62 + Math.cos(i * 2.4) * (i * 0.06), 96 + Math.sin(i * 2.4) * (i * 0.06), 0.04); }
    {   // pale layered mound: one smooth lathe, the layers as colour bands with small ledges
      const prof = [[5.0, -0.2], [4.7, 0.3], [4.1, 0.75], [3.75, 1.1], [3.1, 1.55], [2.8, 1.9], [2.0, 2.35], [1.6, 2.7], [0.7, 3.0], [0.05, 3.1]];
      const g = latheGeo(prof, 64, 60), pp = g.attributes.position, col = new Float32Array(pp.count * 3);
      for (let i = 0; i < pp.count; i++) {
        const y = pp.getY(i), band = Math.floor((y + 0.2) / 0.7) % 2, n = U.fbm(pp.getX(i) * 0.8, pp.getZ(i) * 0.8, 2) * 0.08;
        const c = band ? [0.79, 0.66, 0.54] : [0.72, 0.59, 0.46];
        col[i * 3] = c[0] + n; col[i * 3 + 1] = c[1] + n; col[i * 3 + 2] = c[2] + n;
        const k = 1 + 0.05 * (U.fbm(pp.getX(i) * 0.5 + 3, pp.getZ(i) * 0.5, 2) - 0.5); pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
      const mound = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); mound.castShadow = mound.receiveShadow = true; put(mound, -122, -148, 0);
    }
    const bas = new THREE.Mesh(rockGeometry(77, 'angular', 4), new THREE.MeshStandardMaterial({ color: 0x8d8884, vertexColors: true, roughness: 0.75 })); bas.scale.set(1.6, 1.3, 1.4); bas.castShadow = true; put(bas, 34, 76, 0.4);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(1.6, 18), lam(0xd8c5a0)); soil.rotation.x = -Math.PI / 2; put(soil, -36, 52, 0.04);
    for (const [x, z] of [[312, 38], [-188, 302]]) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), new THREE.MeshPhongMaterial({ color: 0x2f2c2a, shininess: 60, specular: 0x666055 }));
      m.scale.set(1.2, 0.8, 1); put(m, x, z, 0.35);
    }
  }

  // ---- Greenhouse: a geodesic glass dome on a regolith-filled foundation ring, with aluminium struts. Inside, the algae
  // photobioreactor: rings of upright clear tubes whose colour shows the culture (pale when empty, green when healthy,
  // brownish when it suffers), a culture tank with a pump and a heater; the algae grow in sunlight only. At night quilted insulating
  // curtains close inside the glass (the simulation draws the curtains too: less heat lost at night).
  // glass, struts and curtains leave out the round opening of the tunnel (its axis at height y, on the west side)
  function cutTunnel(mat, y) {
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vCut;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 cutP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ncutP = instanceMatrix * cutP;\n#endif\nvCut = cutP.xyz;');
      sh.fragmentShader = 'varying vec3 vCut;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (vCut.x < 0.0 && length(vCut.yz - vec2(${y.toFixed(3)}, 0.0)) < 1.39) discard;`);
    };
    mat.customProgramCacheKey = () => 'cut' + y.toFixed(3);
  }
  function buildGreenhouse(cx, cz) {
    const g = new THREE.Group(), R = 6.5, FL = 0.34, TY = FL + 1.05;             // floor, axis of the tunnel
    const ico = new THREE.IcosahedronGeometry(R, 2);
    // struts: one thin cylinder per edge of the upper half, drawn as one instanced mesh
    const pos = ico.attributes.position, edges = new Map(), keyOf = v => `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`;
    for (let i = 0; i < pos.count; i += 3) for (let k = 0; k < 3; k++) {
      const a = new THREE.Vector3().fromBufferAttribute(pos, i + k), b = new THREE.Vector3().fromBufferAttribute(pos, i + (k + 1) % 3);
      if (a.y < -0.2 && b.y < -0.2) continue;
      const ka = keyOf(a), kb = keyOf(b), key = ka < kb ? ka + '|' + kb : kb + '|' + ka;
      if (!edges.has(key)) edges.set(key, [a, b]);
    }
    const strut = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6), new THREE.MeshStandardMaterial({ color: 0xc9c7c2, roughness: 0.5, metalness: 0.6 }), edges.size);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); let n = 0;
    for (const [a, b] of edges.values()) {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      q.setFromUnitVectors(up, d.normalize());
      m4.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, len, 1));
      strut.setMatrixAt(n++, m4);
    }
    strut.castShadow = true; cutTunnel(strut.material, TY); g.add(strut);
    // glass: slightly tinted, dust settled on the lower panels
    const glassGeo = ico.clone(), gp = glassGeo.attributes.position, gc = new Float32Array(gp.count * 3);
    for (let i = 0; i < gp.count; i++) { const y = gp.getY(i) / R, dust = U.smooth(0.55, -0.1, y); gc.set([U.lerp(0.86, 0.78, dust), U.lerp(0.93, 0.6, dust), U.lerp(0.92, 0.46, dust)], i * 3); }
    glassGeo.setAttribute('color', new THREE.BufferAttribute(gc, 3));
    const glass = new THREE.Mesh(glassGeo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
    cutTunnel(glass.material, TY); glass.renderOrder = 2; g.add(glass);
    // foundation ring filled with regolith, a door frame towards the tunnel
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.25, R + 0.4, 0.7, 96, 1, true, Math.PI * 1.5 + 0.2, Math.PI * 2 - 0.4), lam(0x9d8f80, { side: THREE.DoubleSide })); ring.position.y = 0.05; g.add(ring);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 48), lam(0x8a7d70)); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.32; g.add(floor);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2 * R - 0.6), lam(0x6f6a64)); path.rotation.x = -Math.PI / 2; path.rotation.z = Math.PI / 2; path.position.y = 0.34; g.add(path);
    // photobioreactor: two rings of upright tubes either side of the walkway
    const tubeGeo = new THREE.CylinderGeometry(0.1, 0.1, 2.3, 20);
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0xd9e4dc, transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.05 });
    const places = [];
    for (const [rr, cnt] of [[3.2, 34], [4.6, 46]]) for (let i = 0; i < cnt; i++) {
      const a = (i + 0.5) / cnt * Math.PI * 2, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (Math.abs(z) < 0.85) continue;                                  // keep the walkway free
      places.push([x, z]);
    }
    const tubes = new THREE.InstancedMesh(tubeGeo, tubeMat, places.length);
    places.forEach(([x, z], i) => { m4.makeTranslation(x, 1.5, z); tubes.setMatrixAt(i, m4); });
    tubes.castShadow = true; g.add(tubes);
    for (const rr of [3.2, 4.6]) for (const y of [0.4, 2.62]) {             // manifolds top and bottom
      const man = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.06, 14, 96), new THREE.MeshStandardMaterial({ color: 0x8e8c88, roughness: 0.5, metalness: 0.5 })); man.rotation.x = Math.PI / 2; man.position.y = y; g.add(man);
    }
    // culture tank, pump and heater in the middle
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 1.12, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9e4dc, transparent: true, opacity: 0.9, roughness: 0.2 })); tank.position.set(0, 1.06, -1.6); g.add(tank);
    const steel = new THREE.MeshStandardMaterial({ color: 0xc4c6c8, roughness: 0.35, metalness: 0.45 });
    for (const [y, flip] of [[1.6, 1], [0.52, -1]]) { const lid = new THREE.Mesh(latheGeo([[0.9, -0.04], [0.92, 0.03], [0.8, 0.12], [0.45, 0.19], [0.0001, 0.21]], 64, 32), steel); lid.scale.y = flip; lid.material.side = THREE.DoubleSide; lid.position.set(0, y, -1.6); g.add(lid); }
    for (const y of [0.88, 1.24]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.022, 12, 72), steel); band.rotation.x = Math.PI / 2; band.position.set(0, y, -1.6); g.add(band); }
    const neck = new THREE.Mesh(latheGeo([[0.16, 0], [0.17, 0.08], [0.12, 0.13], [0.0001, 0.14]], 40, 20), steel); neck.position.set(0, 1.79, -1.6); g.add(neck);
    const pump = box(0.6, 0.45, 0.45, 0x5a6670); pump.position.set(1.26, 0.56, -1.75); g.add(pump);
    const heater = box(0.9, 0.8, 0.35, 0xe4e1da); heater.position.set(-1.45, 0.72, -1.7); g.add(heater);
    const grill = box(0.7, 0.5, 0.02, 0x3d3b38); grill.position.set(-1.45, 0.75, -1.52); g.add(grill);
    // insulating curtains: a quilted silvery inner dome, shown at night while the culture runs
    const cur = new THREE.Mesh(new THREE.SphereGeometry(R - 0.25, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide }));
    cutTunnel(cur.material, TY - 0.3); cur.position.y = 0.3; cur.visible = false; g.add(cur);
    // control panel by the walkway: a live screen on a post
    const post = cyl(0.035, 0.05, 1.0, 0x8e8c88, 24); post.position.set(1.5, 0.82, -0.95); g.add(post);
    const con = box(0.62, 0.42, 0.07, 0x3e4046); con.position.set(1.5, 1.42, -0.95); con.rotation.x = -0.3; g.add(con);
    const sc = document.createElement('canvas'); sc.width = 768; sc.height = 512; const scT = new THREE.CanvasTexture(sc); scT.anisotropy = 8;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.36), new THREE.MeshBasicMaterial({ map: scT, fog: false })); scr.position.z = 0.0365; con.add(scr);
    // the tunnel from the habitat: the shell outside, the walk-through inside with its hatches (js/interior.js)
    const GH = MS.interior.GH, tun = MS.interior.tunnel(); tun.g.position.set(GH.W0 - cx, FL, 0); g.add(tun.g); tun.swing(-1, 0);
    const x0 = 5.7 - cx, x1 = GH.W0 + GH.L - cx, shell = cyl(1.39, 1.39, x1 - x0, 0xdcdad5, 64); shell.geometry = new THREE.CylinderGeometry(1.39, 1.39, x1 - x0, 64, 1, true); shell.rotation.z = Math.PI / 2; shell.position.set((x0 + x1) / 2, TY, 0); shell.castShadow = shell.receiveShadow = true; g.add(shell);
    for (const x of [6.6, 8.2, 9.8, 11.2]) { const rb = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.07, 14, 72), lam(0xb9b6b0)); rb.rotation.y = Math.PI / 2; rb.position.set(x - cx, TY, 0); g.add(rb); }
    g.position.set(cx, H(cx, cz) + 0.2, cz); scene.add(g);
    const lb = labelSprite('GREENHOUSE', 2.6); lb.position.set(cx, H(cx, cz) + 8, cz); scene.add(lb);
    dyn.gh = { tubes, tubeMat, tank: tank.material, cur, tun, floor: g.position.y + FL, screen: { c: sc, t: scT, at: -1e9 } };
  }
  function syncGreenhouse(s) {
    const gh = s.base.gh, G = dyn.gh;
    const c = new THREE.Color(0xd9e4dc);                                   // clear water / empty
    if (gh.active) c.setRGB(U.lerp(0.45, 0.16, gh.health), U.lerp(0.36, 0.55, gh.health), U.lerp(0.16, 0.22, gh.health));   // brownish when it suffers, green when healthy
    G.tubeMat.color.copy(c); G.tank.color.copy(c);
    G.tubeMat.opacity = gh.active ? 0.95 : 0.6;
  }
  function updateGreenhouse(s, env) {
    const gh = s.base.gh, G = dyn.gh, night = env.sinEl < 0;
    G.cur.visible = gh.active && night;
  }
  // The screen on the control panel, once a second while you are inside
  function greenhouseScreen(s, env, t) {
    const S = dyn.gh.screen; if (t - S.at < 1 && t >= S.at) return; S.at = t;
    const g = S.c.getContext('2d'), gh = s.base.gh, ok = '#7ee09a', warn = '#f0c050', heat = s.sw.gh, L = MS.sim.last() || {};
    const txt = (a, x, y, px, col, al) => { g.font = `bold ${px}px Segoe UI, Arial`; g.fillStyle = col; g.textAlign = al || 'left'; g.textBaseline = 'middle'; g.fillText(a, x, y); };
    g.fillStyle = '#0d1a14'; g.fillRect(0, 0, 768, 512); g.fillStyle = '#173327'; g.fillRect(0, 0, 768, 84); txt('PHOTOBIOREACTOR', 28, 44, 46, '#d8e6dc');
    const rows = [['Culture', gh.active ? `${U.f(gh.health * 100)} % healthy` : 'not running', gh.active && gh.health > 0.5 ? ok : warn], ['Sunlight', `${U.f(Math.max(0, env.horiz))} W/m²`, env.horiz > 50 ? ok : warn],
      ['Heating', !heat ? 'OFF' : gh.active ? `ON · ${U.f(L.ghNeed || 0, 1)} kW needed` : 'waits for the culture', heat ? ok : warn], ['Harvested', `${U.f(gh.made)} kcal`, '#d8e6dc'], ['Starter vials', `${gh.vials}`, gh.vials ? '#d8e6dc' : warn]];
    rows.forEach(([a, b, col], i) => { txt(a, 28, 132 + i * 66, 36, '#9fb3a7'); txt(b, 740, 132 + i * 66, 38, col, 'right'); });
    if (!gh.active) txt('E: fill the tubes and start (40 kg water)', 384, 474, 34, '#f0c050', 'center');
    S.t.needsUpdate = true;
  }

  // ---- Utility rover: an open, unpressurised two-axle-plus-middle (6 × 6) work vehicle driven in the suit, after the
  // crewed rover concepts; aluminium wheels with chevron grousers like the Mars rovers' (Perseverance selfie PIA26344),
  // rocker beams, a single seat under a roll bar, a console with a live screen, a cargo bed that shows its load,
  // the battery pack (once installed), a high-gain antenna and headlamps. Wheels turn and steer, the body follows the ground.
  const RW = 0.5, RV = {};                    // wheel radius; rover parts updated from the state
  function treadTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#8d8b86'; g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '90,60,40'},${0.04 + Math.random() * 0.06})`; g.fillRect(Math.random() * 512, Math.random() * 128, 2, 2); }
    g.strokeStyle = '#3e3c39'; g.lineWidth = 7;                               // chevron grousers across the rim
    for (let x = 0; x < 512; x += 32) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 14, 64); g.lineTo(x, 124); g.stroke(); }
    g.fillStyle = 'rgba(150,85,50,0.35)'; g.fillRect(0, 0, 512, 128);          // red dust in the tread
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
  }
  function hubTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#7e7c78'; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill();
    g.globalCompositeOperation = 'destination-out';                          // open between the curved spokes
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.beginPath(); g.ellipse(128 + Math.cos(a + 0.5) * 70, 128 + Math.sin(a + 0.5) * 70, 34, 18, a + 1.9, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#4b4946'; g.beginPath(); g.arc(128, 128, 34, 0, 7); g.fill();
    g.strokeStyle = '#5c5a56'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.stroke();
    return new THREE.CanvasTexture(c);
  }
  function roverSideTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#e6e3dc'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = 'rgba(70,64,58,0.5)'; g.lineWidth = 2;
    for (const x of [128, 256, 384]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
    g.fillStyle = '#2a2724'; g.font = 'bold 44px Segoe UI, Arial'; g.textAlign = 'center'; g.fillText('UR-1', 190, 78);
    g.font = 'bold 18px Segoe UI, Arial'; g.fillStyle = '#4a4540'; g.fillText('MERIDIAN UTILITY ROVER · 250 kg BED', 300, 110);
    g.fillStyle = '#b8412e'; g.fillRect(96, 40, 16, 46);
    const dg = g.createLinearGradient(0, 128, 0, 30); dg.addColorStop(0, 'rgba(150,80,45,0.8)'); dg.addColorStop(1, 'rgba(150,80,45,0)');
    g.fillStyle = dg; g.fillRect(0, 30, 512, 98);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  function scratchTexture(seed) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'), R = U.rng(seed); g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = 60 + R() * 760, y = 26 + R() * 200, l = 50 + R() * 230, b = (R() - 0.5) * 34, w = 1 + R() * 4.5;
      const line = (dy, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y + dy); g.quadraticCurveTo(x + l * 0.5, y + b + dy, Math.min(1000, x + l), y + b * 0.4 + dy); g.stroke(); };
      line(w * 0.6, 'rgba(42,34,29,0.75)', w + 1.5); line(0, 'rgba(198,196,190,0.95)', w * 0.7);
    }
    for (let i = 0; i < 9; i++) { const x = 90 + R() * 840, y = 40 + R() * 170; g.fillStyle = 'rgba(96,88,80,0.85)'; g.beginPath(); for (let k = 0; k <= 14; k++) { const a = k / 14 * 6.283, r = 9 + R() * 17; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * 1.9, y + Math.sin(a) * r); } g.fill(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function buildRover() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const mWhite = new THREE.MeshStandardMaterial({ color: 0xe4e1da, roughness: 0.7, metalness: 0.1 });
    const mAlu = new THREE.MeshStandardMaterial({ color: 0xb4b2ad, roughness: 0.45, metalness: 0.6 });
    const mDark = new THREE.MeshStandardMaterial({ color: 0x3d3b38, roughness: 0.8 });
    const mSide = new THREE.MeshStandardMaterial({ map: roverSideTexture(), roughness: 0.75 });
    const mk = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); body.add(m); return m; };
    const B = (w, h, d, mat, x, y, z) => mk(U.roundedBoxGeo(w, h, d, Math.min(0.06, 0.3 * Math.min(w, h, d)), 3), mat, x, y, z);   // rounded edges
    // chassis frame and side skirts with the name
    B(2.0, 0.16, 3.7, mAlu, 0, 0.95, 0.05);
    for (const sx of [-1, 1]) { const sk = B(0.04, 0.34, 3.0, mSide, sx * 1.0, 0.86, 0.1); if (sx < 0) sk.rotation.y = Math.PI; }
    // nose: equipment box with headlamps and a winch
    B(1.9, 0.36, 0.75, mWhite, 0, 1.2, -1.55);
    B(1.7, 0.06, 0.6, mDark, 0, 1.4, -1.55);                                   // dark top so it does not glare from the seat
    RV.lamps = [];
    for (const sx of [-0.62, 0.62]) { const l = B(0.32, 0.14, 0.05, new THREE.MeshBasicMaterial({ color: 0x777066 }), sx, 1.24, -1.94); RV.lamps.push(l); }
    mk(capsuleGeo(0.09, 0.56, 20, 6), mDark, 0, 1.08, -1.95).rotation.z = Math.PI / 2;
    // console with a screen, T-handle controller on the right
    B(0.55, 0.28, 0.3, mWhite, 0, 1.17, -0.85);                                  // console box on the frame
    mk(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), mDark, 0, 1.42, -0.98);   // stalk of the screen
    B(0.6, 0.32, 0.04, mDark, 0, 1.58, -0.94);                                    // screen bezel
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 128; RV.screen = sc;
    RV.screenTex = new THREE.CanvasTexture(sc);
    const scr = mk(new THREE.PlaneGeometry(0.54, 0.27), new THREE.MeshBasicMaterial({ map: RV.screenTex }), 0, 1.58, -0.915);
    B(0.06, 0.26, 0.06, mDark, 0.42, 1.28, -0.4); B(0.2, 0.05, 0.06, mDark, 0.42, 1.42, -0.4);
    // seat with a harness strip, roll bar behind it
    B(0.62, 0.12, 0.56, mDark, 0, 1.15, 0.12);
    const back = B(0.62, 0.72, 0.1, mDark, 0, 1.55, 0.42); back.rotation.x = -0.12;
    // roll bar: one bent tube with rounded corners instead of three straight pieces
    { const r = 0.16, pts = [new THREE.Vector3(-0.72, 0.98, 0.56), new THREE.Vector3(-0.72, 2.42 - r, 0.56)];
      for (let i = 1; i < 6; i++) { const a = Math.PI - i / 6 * Math.PI / 2; pts.push(new THREE.Vector3(-0.72 + r + r * Math.cos(a), 2.42 - r + r * Math.sin(a), 0.56)); }
      pts.push(new THREE.Vector3(-0.72 + r, 2.42, 0.56), new THREE.Vector3(0.72 - r, 2.42, 0.56));
      for (let i = 1; i < 6; i++) { const a = Math.PI / 2 - i / 6 * Math.PI / 2; pts.push(new THREE.Vector3(0.72 - r + r * Math.cos(a), 2.42 - r + r * Math.sin(a), 0.56)); }
      pts.push(new THREE.Vector3(0.72, 2.42 - r, 0.56), new THREE.Vector3(0.72, 0.98, 0.56));
      RV.bar = mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 120, 0.045, 12), mAlu, 0, 0, 0); }
    // cargo bed with low rails, tie-down hoops
    B(1.9, 0.06, 1.3, mAlu, 0, 1.06, 1.3);
    for (const sx of [-0.93, 0.93]) B(0.04, 0.26, 1.3, mAlu, sx, 1.22, 1.3);
    B(1.9, 0.26, 0.04, mAlu, 0, 1.22, 1.95);
    // battery pack (or its empty bracket) between the seat and the bed
    RV.battery = B(1.3, 0.42, 0.26, new THREE.MeshStandardMaterial({ color: 0x5a6670, roughness: 0.6, metalness: 0.3 }), 0, 1.3, 0.75);
    RV.bracket = B(1.3, 0.06, 0.26, mDark, 0, 1.1, 0.75);
    // mast with the high-gain dish and a camera head
    mk(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 16), mAlu, 0.8, 1.85, 1.85);
    const dish = mk(new THREE.SphereGeometry(0.28, 32, 12, 0, Math.PI * 2, 0, 0.9), mWhite, 0.8, 2.62, 1.85); dish.rotation.x = -1.0;
    B(0.18, 0.12, 0.14, mDark, -0.8, 1.55, 1.9);
    // Damage you can see, in four steps as the body gets worse: below 97 % scratches and a dent in the nose, below 80 % a smashed
    // headlamp and torn side panel with loose cables, below 60 % a bent fender hanging off, below 40 % a buckled roll bar.
    const mBare = new THREE.MeshStandardMaterial({ color: 0x9c968d, roughness: 0.6, metalness: 0.12, side: THREE.DoubleSide }), mHole = new THREE.MeshStandardMaterial({ color: 0x1b1917, roughness: 1 });
    const steps = [0, 1, 2, 3].map(() => { const q = new THREE.Group(); q.visible = false; body.add(q); return q; }), into = (k, m) => { steps[k].add(m); return m; };
    const scr1 = scratchTexture(11), mScr = new THREE.MeshStandardMaterial({ map: scr1, transparent: true, roughness: 0.6, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 });
    const decal = (k, w, h, x, y, z, ry, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mScr); m.position.set(x, y, z); m.rotation.set(rx || 0, ry, 0); return into(k, m); };
    decal(0, 1.5, 0.34, -0.1, 1.2, -1.932, Math.PI); decal(0, 1.5, 0.32, -1.026, 0.86, -0.5, -Math.PI / 2); decal(0, 1.4, 0.32, 1.026, 0.86, 0.2, Math.PI / 2);
    // a crumpled dent: a small sheet pushed in, its rim raised
    const crumple = (k, w, h, deep, x, y, z, ry, seed) => {
      const geo = new THREE.PlaneGeometry(w, h, 36, 24), P = geo.attributes.position;
      for (let n = 0; n < P.count; n++) { const u = P.getX(n) / w * 2, v = P.getY(n) / h * 2, d = Math.hypot(u, v), f = U.smooth(1, 0.55, d); P.setZ(n, f * (0.035 + deep * (U.fbm(u * 2.3 + seed, v * 2.3 + seed, 3) - 0.45)) - 0.012 * U.smooth(0.7, 1.1, d)); if (d > 1) { P.setX(n, u / d * w / 2); P.setY(n, v / d * h / 2); } }
      geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mBare); m.position.set(x, y, z); m.rotation.y = ry; return into(k, m);
    };
    crumple(0, 0.62, 0.30, 0.16, 0.12, 1.2, -1.925, Math.PI, 3);
    // the smashed headlamp: a dark socket with splinters of glass; the torn panel with its cables
    into(1, new THREE.Mesh(U.roundedBoxGeo(0.35, 0.17, 0.06, 0.03, 3), mHole)).position.set(-0.62, 1.24, -1.942);
    const glass = new THREE.MeshStandardMaterial({ color: 0xdfe8ea, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide }), RR = U.rng(4);
    for (let n = 0; n < 11; n++) { const a = n / 11 * 6.283, sh = new THREE.Shape(); sh.moveTo(-0.022, 0); sh.quadraticCurveTo(0, 0.03 + RR() * 0.03, 0.004, 0.055 + RR() * 0.045); sh.quadraticCurveTo(0.016, 0.02, 0.024, 0); const m = into(1, new THREE.Mesh(new THREE.ShapeGeometry(sh), glass)); m.position.set(-0.62 + Math.cos(a) * 0.155, 1.24 + Math.sin(a) * 0.07, -1.978); m.rotation.z = a + Math.PI / 2; }
    into(1, new THREE.Mesh(U.roundedBoxGeo(0.05, 0.24, 0.7, 0.02, 3), mHole)).position.set(-1.012, 0.87, -0.72);
    crumple(1, 0.62, 0.34, 0.3, -1.2, 0.74, -0.66, -Math.PI / 2 + 0.5, 9).rotation.z = 0.3;
    [[0xd8691c, 0], [0x2f5f9a, 0.13], [0x2c2e33, 0.25], [0xc9a24a, 0.36]].forEach(([c, o]) => { const z = -0.95 + o; into(1, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.0, 0.94, z), new THREE.Vector3(-1.09, 0.86, z + 0.03), new THREE.Vector3(-1.12, 0.62 - o * 0.2, z + 0.07), new THREE.Vector3(-1.07, 0.5 - o * 0.25, z + 0.02)]), 28, 0.016, 10), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }))); });
    // the bent fender of the front left wheel
    { const geo = new THREE.CylinderGeometry(RW + 0.1, RW + 0.1, 0.44, 48, 12, true, Math.PI * 0.125, Math.PI * 0.62), P = geo.attributes.position;
      for (let n = 0; n < P.count; n++) { const x = P.getX(n), y = P.getY(n), z = P.getZ(n), k = 1 + 0.34 * (U.fbm(x * 4 + 5, y * 5 + z * 4, 3) - 0.5); P.setXYZ(n, x * k, y + 0.1 * (U.fbm(z * 5, x * 5, 2) - 0.5), z * k); }
      geo.computeVertexNormals(); const m = into(2, new THREE.Mesh(geo, mBare)); m.rotation.set(0.5, 0.18, Math.PI / 2 + 0.42); m.position.set(-1.42, 0.47, -1.58); }
    decal(2, 1.7, 0.6, 0, 1.434, -1.55, 0, -Math.PI / 2);
    // the buckled roll bar
    into(3, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.72, 0.98, 0.56], [-0.7, 1.5, 0.6], [-0.42, 1.86, 0.78], [-0.5, 2.12, 0.86], [-0.2, 2.2, 0.8], [0.3, 2.34, 0.66], [0.62, 2.4, 0.57], [0.72, 2.2, 0.56], [0.72, 0.98, 0.56]].map(p => new THREE.Vector3(...p)), false, 'centripetal'), 140, 0.045, 12), mAlu));
    RV.damage = steps;
    // wheels: tread tyre, open hub on both faces, fender; rocker beam on each side
    const treadMat = new THREE.MeshStandardMaterial({ map: treadTexture(), roughness: 0.55, metalness: 0.5 });
    const hubMat = new THREE.MeshStandardMaterial({ map: hubTexture(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 });
    // tyre with rounded shoulders (a lathe profile), hub disc on each face
    const tyreGeo = (() => { const pts = [], q = 6, rr = 0.06, hw = 0.19;
      pts.push(new THREE.Vector2(RW * 0.9, -hw));
      for (let i = 0; i <= q; i++) { const a = -Math.PI / 2 + i / q * Math.PI / 2; pts.push(new THREE.Vector2(RW - rr + rr * Math.cos(a), -hw + rr + rr * Math.sin(a))); }
      for (let i = 0; i <= q; i++) { const a = i / q * Math.PI / 2; pts.push(new THREE.Vector2(RW - rr + rr * Math.cos(a), hw - rr + rr * Math.sin(a))); }
      pts.push(new THREE.Vector2(RW * 0.9, hw));
      return new THREE.LatheGeometry(pts, 56); })(), hubGeo = new THREE.CircleGeometry(RW * 0.92, 48);
    RV.wheels = [];
    for (const wz of [-1.45, 0, 1.45]) for (const sx of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(sx * 1.25, RW, wz); body.add(pivot);
      const spin = new THREE.Group(); pivot.add(spin);
      const tyre = new THREE.Mesh(tyreGeo, treadMat); tyre.rotation.z = Math.PI / 2; spin.add(tyre);
      for (const f of [-1, 1]) { const h = new THREE.Mesh(hubGeo, hubMat); h.rotation.y = f * Math.PI / 2; h.position.x = f * 0.185; spin.add(h); }
      const axle = new THREE.Mesh(capsuleGeo(0.07, 0.46, 16, 4), mDark); axle.rotation.z = Math.PI / 2; spin.add(axle);
      const fender = new THREE.Mesh(new THREE.CylinderGeometry(RW + 0.1, RW + 0.1, 0.44, 40, 1, true, Math.PI * 0.125, Math.PI * 0.75), new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.8, side: THREE.DoubleSide }));
      fender.rotation.z = Math.PI / 2; pivot.add(fender);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 16), mAlu); strut.position.set(sx * 1.08, 0.72, wz); body.add(strut);
      RV.wheels.push({ pivot, spin, wz, fender });
    }
    for (const sx of [-1, 1]) { const beam = new THREE.Mesh(U.roundedBoxGeo(0.08, 0.1, 3.0, 0.03, 3), mAlu); beam.position.set(sx * 1.08, 0.52, 0); body.add(beam); }
    RV.cargo = []; RV.body = body; RV.spinAngle = 0;
    scene.add(shadowAll(g)); dyn.rover = g;
  }
  const CARGO_COL = { ice: 0xdde6ea, reg: 0x7a4a30, gyp: 0xe8e2d4, rock: 0x6e4a36, sample: 0x4a4440, part: 0xc9a24a };
  function syncRover(s) {
    const r = s.rover;
    RV.battery.visible = !!r.hasBattery; RV.bracket.visible = !r.hasBattery;
    const hp = r.hp ?? 100; [97, 80, 60, 40].forEach((lim, i) => { RV.damage[i].visible = hp < lim; });
    RV.bar.visible = hp >= 40; RV.wheels[0].fender.visible = hp >= 60; RV.lamps[0].visible = hp >= 80;
    // load on the bed: one box or bag per item, in rows of three
    const list = r.cargo || [];
    while (RV.cargo.length < Math.min(list.length, 9)) { const m = new THREE.Mesh(U.roundedBoxGeo(0.5, 0.3, 0.38, 0.07, 3), lam(0xc9a24a)); m.castShadow = true; RV.body.add(m); RV.cargo.push(m); }
    RV.cargo.forEach((m, i) => {
      const it = list[i]; m.visible = !!it; if (!it) return;
      const k = U.clamp(Math.cbrt(it.kg / 25), 0.6, 1.3);
      m.scale.set(k, k, k); m.material.color.setHex(CARGO_COL[it.type] || 0xc9a24a);
      m.position.set(-0.58 + (i % 3) * 0.58, 1.09 + 0.15 * k + Math.floor(i / 3) * 0.32 * (i >= 6 ? 1 : 0), 0.95 + (Math.floor(i / 3) % 2) * 0.55);
    });
    if (s.player.driving) drawRoverScreen(s);
  }
  function drawRoverScreen(s) {
    const g = RV.screen.getContext('2d'), r = s.rover;
    g.fillStyle = '#0d1418'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#9fe0b0'; g.font = 'bold 34px Consolas, monospace'; g.fillText(`${(Math.abs(r.v || 0) * 3.6).toFixed(1)} km/h`, 12, 42);
    g.font = '18px Consolas, monospace'; g.fillStyle = '#d8e4e8';
    g.fillText(`BATT ${(r.bat || 0).toFixed(1)} / 20 kWh`, 12, 70);
    g.fillText(`BODY ${Math.round(r.hp ?? 100)} %  BED ${MS.items.mass(r.cargo || [])} kg`, 12, 94);
    g.fillStyle = (r.bat || 0) < 3 ? '#e0a030' : '#3fd06a'; g.fillRect(12, 106, 232 * U.clamp((r.bat || 0) / 20, 0, 1), 10);
    RV.screenTex.needsUpdate = true;
  }
  function updateRover(s, env, dt) {
    const r = s.rover, g = dyn.rover;
    const x = r.x, z = r.z, yaw = r.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const hF = H(x + fx * 1.45, z + fz * 1.45), hB = H(x - fx * 1.45, z - fz * 1.45), hR = H(x + rx * 1.25, z + rz * 1.25), hL = H(x - rx * 1.25, z - rz * 1.25);
    g.position.set(x, (hF + hB + hR + hL) / 4, z);
    g.rotation.set(Math.atan((hF - hB) / 2.9), yaw, Math.atan((hR - hL) / 2.5), 'YXZ');
    RV.spinAngle -= (r.v || 0) * dt / RW;
    const st = s.player.driving ? (r.steer || 0) * 0.35 : 0;
    for (const w of RV.wheels) { w.spin.rotation.x = RV.spinAngle; w.pivot.rotation.y = w.wz < 0 ? st : w.wz > 0 ? -st : 0; }
    RV.wheels[0].pivot.rotation.z = (r.hp ?? 100) < 40 ? 0.18 : 0;   // a bent front wheel
    const on = s.player.driving && env.sinEl < 0.1;
    RV.lamps.forEach(l => l.material.color.setHex(on ? 0xfff4d8 : 0x777066));
  }

  function init(container) {
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xc9a27e, 0.0011);
    camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.15, 21000); camera.layers.enable(1);        // layer 1: the name signs, hidden in the clear view (V)
    hemi = new THREE.HemisphereLight(0xf6dcc6, 0x8f6048, 0.55); scene.add(hemi);
    sunLight = new THREE.DirectionalLight(0xfff1e0, 1.0); scene.add(sunLight); scene.add(sunLight.target);
    // shadows near the player only (60 × 60 m), so the base and nearby rocks cast them
    sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
    Object.assign(sunLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 380, far: 640 });
    sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.04;
    sunLight.shadow.camera.updateProjectionMatrix();
    buildSky(); buildTerrain(); MS.scenery.buildFar(scene, groundColor); buildRocks(); MS.scenery.buildDust(scene); buildBase(); buildFar(); buildRover();
    dyn.padRocks = {}; dyn.ground = [];
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    return renderer.domElement;
  }

  function rockRadius(kg) { return Math.cbrt(kg / 2900 * 3 / (4 * Math.PI)) * 1.15; }

  function syncState(s) {
    // Pad rocks
    for (const r of s.pad.rocks) {
      let m = dyn.padRocks[r.id];
      if (!m) { const h = String(r.id).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0; m = new THREE.Mesh(rockGeometry(20 + h % 7, h % 3 ? 'boulder' : 'angular'), rockMat()); const k = rockRadius(r.kg); m.scale.set(k * 1.2, k * 0.95, k); m.rotation.y = h % 6; m.castShadow = true; scene.add(m); dyn.padRocks[r.id] = m; }
      m.visible = !r.carried;
      if (!r.carried) m.position.set(r.x, H(r.x, r.z) + rockRadius(r.kg) * 0.6, r.z);
    }
    // Things lying on the ground
    while (dyn.ground.length < s.ground.length) { const c = box(0.7, 0.45, 0.55, 0xc9a24a); scene.add(c); dyn.ground.push(c); }
    dyn.ground.forEach((c, i) => {
      const it = s.ground[i];
      c.visible = !!it;
      if (it) { c.position.set(it.x, H(it.x, it.z) + 0.22, it.z); c.material.color.setHex(it.type === 'ice' ? 0xdde6ea : it.type === 'reg' ? 0x7a4a30 : it.type === 'gyp' ? 0xe8e2d4 : 0xc9a24a); }
    });
    // Solar rows and dust
    dyn.rows.forEach((r, i) => {
      r.panel.visible = i < s.base.rows;
      r.eds.visible = !!(s.base.eds && s.base.eds[i]);
      const d = s.base.dust[i];
      r.mat.color.setRGB(U.lerp(0.11, 0.66, d), U.lerp(0.16, 0.43, d), U.lerp(0.29, 0.29, d));
    });
    // Lander crates still to salvage
    const left = Object.values(s.lander).reduce((a, b) => a + b, 0);
    dyn.crates.forEach((c, i) => { c.visible = i < left; });
    dyn.radiator.visible = s.reactor.radiator;
    dyn.spool.visible = s.reactor.cable;
    dyn.controller.visible = s.reactor.controller;
    dyn.beacon.visible = s.pad.beacon;
    dyn.bags.count = Math.min(30, s.base.berm); dyn.bags.visible = s.base.berm > 0;
    dyn.shelterSign(Math.min(30, s.base.berm));
    chargeCable(s);
    syncGreenhouse(s);
    syncRover(s);
  }

  function update(s, env, dt, t) {
    const p = s.player;
    const gh = MS.interior.inGreenhouse(s);
    if (p.indoor && !gh) {
      camera.rotation.order = 'YXZ'; camera.rotation.y = p.yaw; camera.rotation.x = p.pitch;
      skyTimer -= dt; if (skyTimer <= 0) { skyTimer = 0.4; syncState(s); }
      MS.interior.render(renderer, camera, s, t, dt); return;
    }
    const eye = p.driving ? 2.05 : 1.7;   // seated in the rover, helmet above the console
    camera.position.set(p.x, gh ? dyn.gh.floor + 1.62 : H(p.x, p.z) + eye, p.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = p.yaw + (p.driving ? (p.lookOff || 0) : 0); camera.rotation.x = p.pitch;
    lightUp(s, env, t);
    if (gh) { hemi.intensity = Math.max(hemi.intensity, 0.8); greenhouseScreen(s, env, t); MS.interior.greenhouseHatch(s, dyn.gh.tun, dt); }   // work lights in the greenhouse
    skyTimer -= dt;
    if (skyTimer <= 0) { skyTimer = 0.4; syncState(s); }
    if (dyn.beaconLamp) dyn.beaconLamp.visible = Math.floor(t * 1.5) % 2 === 0;
    dyn.padLights.forEach(l => l.material.color.setHex(s.pad.beacon ? 0xffd36a : 0x555555));
    dyn.airLamp.material.color.setHex(s.base.habP > 60 ? 0x3fd06a : 0xe0a030);
    if (p.driving) { s.rover.x = p.x; s.rover.z = p.z; s.rover.yaw = p.yaw; }
    updateGreenhouse(s, env);
    updateRover(s, env, dt);   // seen also from the seat: console, nose and wheels
    renderer.render(scene, camera);
  }

  // Sun, sky light, haze and storm for the place where the camera stands
  function lightUp(s, env, t) {
    const c = camera.position, sun = env.sun, day = U.smooth(-0.1, 0.15, env.sinEl), dim = Math.exp(-env.tau * 0.25), front = MS.sim.front(s);
    let hidden = 0;                                             // the Sun behind the wall of dust
    if (front && front.d > 0) { const l = Math.hypot(sun.x, sun.z) || 1, k = (sun.x * front.x + sun.z * front.z) / l; if (k > 0.08) hidden = U.smooth(6500, 3500, front.d / k * sun.y / l) * front.k; }
    sunLight.position.set(c.x + sun.x * 500, c.y + sun.y * 500, c.z + sun.z * 500);
    sunLight.target.position.set(c.x, c.y - 1.7, c.z);
    sunLight.intensity = Math.max(0, env.sinEl > 0 ? 1.12 * Math.exp(-env.tau / Math.max(env.sinEl, 0.08) * 0.42) : 0) * (1 - 0.8 * hidden);
    hemi.intensity = 0.12 + 0.56 * day * (0.5 + 0.5 * dim);
    sunSprite.position.set(c.x + sun.x * 17500, c.y + sun.y * 17500, c.z + sun.z * 17500);
    sunSprite.visible = env.sinEl > -0.03;
    sunSprite.material.opacity = U.clamp(Math.exp(-env.tau * 0.35), 0.04, 1) * (1 - 0.94 * hidden);
    starPts.position.copy(c);
    starPts.material.opacity = U.smooth(0.0, -0.15, env.sinEl) * Math.exp(-env.tau * 0.4);
    MS.scenery.update(s, env, front, c, t);
  }
  // a picture of the land for a window of the habitat, looking out in direction a (0 = south, as inside)
  let peek = null;
  function windowView(r, s, a, target) {
    if (!peek) peek = new THREE.PerspectiveCamera(48, 1, 0.3, 21000);
    const keep = camera, x = Math.sin(a) * 10.5, z = Math.cos(a) * 10.5; peek.position.set(x, H(x, z) + 1.9, z); peek.rotation.set(0.05, a + Math.PI, 0, 'YXZ'); peek.updateMatrixWorld();
    camera = peek; lightUp(s, MS.sim.env(s), performance.now() / 1000); r.setRenderTarget(target); r.render(scene, peek); r.setRenderTarget(null); camera = keep;
  }
  // On a slow computer the picture gets coarser step by step, so that the game stays playable
  const LEVELS = [1.5, 1, 0.75, 0.5]; let level = 0, slowT = 0, slowN = 0, told = false;
  function software() { try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return !!x && /swiftshader|basic render|llvmpipe|software/i.test(g.getParameter(x.UNMASKED_RENDERER_WEBGL)); } catch (e) { return false; } }
  function ease(dt) {
    slowT += dt; slowN++;
    if (slowT < 3 || slowN < 3) return;
    const avg = slowT / slowN; slowT = slowN = 0;
    if (avg < 0.06 || level >= LEVELS.length) return;                           // 16 pictures a second or more are enough
    const now = Math.min(window.devicePixelRatio, LEVELS[level]); level++;
    while (level < LEVELS.length && LEVELS[level] >= now) level++;
    if (level < LEVELS.length) renderer.setPixelRatio(avg > 0.25 ? LEVELS[level = LEVELS.length - 1] : LEVELS[level]);
    if (level >= LEVELS.length - 1) sunLight.castShadow = false;
    if (!told && MS.ui) { told = true; MS.ui.toast(software() ? 'Your browser draws the game without the graphics card, so it is very slow. In Chrome: Settings → System → “Use graphics acceleration when available”, then restart Chrome.' : 'The picture is a little coarser now, so that the game runs smoothly on this computer.', software() ? 'warn' : ''); }
  }
  function forceSync(s) { skyTimer = 0; }

  // Interaction targets in reach of the player
  function targets(s) {
    if (s.player.indoor) return MS.interior.targets(s);
    const list = D.places.map(p => Object.assign({}, p));
    D.panelRows.forEach((r, i) => list.push({ id: 'row' + i, kind: 'row', row: i, name: i < s.base.rows ? `Solar panel row ${i + 1}${s.base.eds && s.base.eds[i] ? ' (dust shield)' : ''}` : `Empty frame of row ${i + 1}`, x: r.x, z: r.z + 0.6, r: 3.2 }));
    s.pad.rocks.forEach(r => { if (!r.carried) list.push({ id: r.id, kind: 'rock', name: `Rock, ${r.kg} kg`, x: r.x, z: r.z, r: 1.8, rock: r }); });
    s.ground.forEach((g, i) => { if (g) list.push({ id: 'g' + i, kind: 'ground', name: MS.items.label(g), x: g.x, z: g.z, r: 1.6, gi: i }); });
    if (!s.player.driving) list.push({ id: 'rover', kind: 'rover', name: `Utility rover${(s.rover.hp ?? 100) < 97 ? `: body ${Math.round(s.rover.hp)} %, ${MS.ui.TOOLS[s.player.tool || 0].id === 'wrench' ? 'repair it' : 'wrench (5) to repair it'}` : ''}`, x: s.rover.x, z: s.rover.z, r: 3.2 });
    return list;
  }

  function pickTarget(s) {
    const p = s.player;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best = null, bestScore = 1e9;
    for (const t of targets(s)) {
      const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
      const reach = t.r + (p.driving ? 3.5 : 1.6);
      if (d > reach) continue;
      const cos = d < 0.5 ? 1 : (dx * fx + dz * fz) / d;
      if (cos < 0.35 && d > t.r * 0.8) continue;
      const score = d * (2 - cos);
      if (score < bestScore) { bestScore = score; best = t; }
    }
    return best;
  }

  return { signs: on => on ? camera.layers.enable(1) : camera.layers.disable(1), ease, windowView, init, update, targets, pickTarget, forceSync, height: H };
})();
