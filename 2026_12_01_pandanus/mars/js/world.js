/* Mesa Station — 3D world (Three.js r128): terrain, sky, base, objects */
window.MS = window.MS || {};

MS.world = (function () {
  const U = MS.util, T = MS.terrain, D = MS.data;
  let renderer, scene, camera, sunLight, hemi, skyMesh, skyColors, starPts, sunSprite, earthSprite, horizonMesh;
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
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false }));
    sp.scale.set(w || 2.4, (w || 2.4) * 0.375, 1);
    return sp;
  }

  function groundColor(x, z, h) {
    const v = U.fbm(x * 0.02 + 5, z * 0.02 + 9, 3), v2 = U.fbm(x * 0.15, z * 0.15, 2);
    let r = 0.60 + (v - 0.5) * 0.16 + (v2 - 0.5) * 0.06, g = 0.33 + (v - 0.5) * 0.09, b = 0.20 + (v - 0.5) * 0.05;
    // layered mesa walls: bands of lighter and darker rock
    if (h > 6) { const band = Math.sin(h * 0.9) * 0.5 + 0.5; r -= 0.08 * band; g -= 0.04 * band; b -= 0.02 * band; }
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
    // Ground detail from a real Mars photo (Curiosity, PIA20840): a grey tile every 7 m, the vertex colours keep the hue
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (MS.img && MS.img.ground) {
      const tex = new THREE.TextureLoader().load(MS.img.ground);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(T.SIZE / 7, T.SIZE / 7);
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      mat.map = tex;
      // break up the repeating tile: mix it with a rotated, larger copy and darken / lighten it in irregular patches
      mat.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
          vec2 uvA = vUv;
          vec2 uvB = mat2(0.788, -0.616, 0.616, 0.788) * vUv * 0.413 + vec2(0.37, 0.71);
          vec2 uvC = mat2(-0.259, 0.966, -0.966, -0.259) * vUv * 0.071 + vec2(0.13, 0.52);
          float w = 0.5 + 0.5 * sin(vUv.x * 0.61 + sin(vUv.y * 0.37) * 2.3) * sin(vUv.y * 0.53 + sin(vUv.x * 0.29) * 2.1);
          vec4 texelColor = mix(texture2D(map, uvA), texture2D(map, uvB), w);
          texelColor.rgb *= 0.55 + 0.5 * texture2D(map, uvC).r;
          texelColor = mapTexelToLinear(texelColor);
          diffuseColor *= texelColor;`);
      };
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  // Far horizon: Curiosity's 360-degree boxwork panorama (PIA26559; NASA/JPL-Caltech/MSSS) on a ring beyond the terrain,
  // the sky cut out so the game's own sky shows through. Squeezed in height so the buttes read as distant mesas.
  // Made by img/2026_12_12_ObzorAKameny.py (seamless 360 degrees, hue matched to the game)
  function buildHorizon() {
    if (!MS.img || !MS.img.horizon) return;
    const R = 2300, up = R * Math.tan(U.rad(12)), down = R * Math.tan(U.rad(5.5));
    const geo = new THREE.CylinderGeometry(R, R, up + down, 128, 1, true);
    geo.translate(0, (up - down) / 2, 0);
    const tex = new THREE.TextureLoader().load(MS.img.horizon);
    tex.wrapS = THREE.RepeatWrapping;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, alphaTest: 0.02 });
    horizonMesh = new THREE.Mesh(geo, mat);
    horizonMesh.renderOrder = 1;   // after the sky, which is drawn without depth
    scene.add(horizonMesh);
  }

  // Rocks: a noisy, faceted icosphere with a flat underside, a few sharp fracture planes and dust on the upper faces.
  // kind: 'boulder' (rounded, blocky), 'slab' (flat plate, like the Murray formation in the horizon photo), 'angular' (fresh breccia)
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
    const ox = R() * 50, oz = R() * 50;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      let r = 1 + (U.fbm(v.x * 1.6 + ox, v.z * 1.6 + v.y * 1.3 + oz, 3) - 0.5) * (kind === 'slab' ? 0.35 : 0.55);
      v.multiplyScalar(r);
      for (const c of cuts) { const s = v.dot(c.n); if (s > c.d) v.addScaledVector(c.n, c.d - s); }   // fracture planes
      if (kind === 'slab') { v.y *= 0.28; v.x *= 1.3; }
      if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.15;                                         // sits on the ground
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    const g2 = geo.toNonIndexed(); g2.computeVertexNormals();
    // colours: rust rock, darker in the lower faces, pale dust on the upper ones
    const p2 = g2.attributes.position, n2 = g2.attributes.normal, col = new Float32Array(p2.count * 3);
    const base = kind === 'angular' ? [0.36, 0.25, 0.2] : kind === 'slab' ? [0.66, 0.42, 0.3] : [0.5, 0.3, 0.21];
    for (let i = 0; i < p2.count; i += 3) {
      const ny = (n2.getY(i) + n2.getY(i + 1) + n2.getY(i + 2)) / 3, y = (p2.getY(i) + p2.getY(i + 1) + p2.getY(i + 2)) / 3;
      const dust = U.smooth(0.35, 0.9, ny) * 0.55, shade = 0.78 + 0.22 * U.smooth(-0.35, 0.5, y) + (R() - 0.5) * 0.12;
      const c = [U.lerp(base[0], 0.74, dust) * shade, U.lerp(base[1], 0.5, dust) * shade, U.lerp(base[2], 0.36, dust) * shade];
      for (let k = 0; k < 3; k++) col.set(c, (i + k) * 3);
    }
    g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
    rockGeoCache[key] = g2; return g2;
  }
  // surface relief from a real rock (Observation Rock, Perseverance, PIA26481) as a grey tile; the vertex colours keep the hue
  let rockTex = null;
  function rockMat() {
    if (!rockTex && MS.img && MS.img.rock) { rockTex = new THREE.TextureLoader().load(MS.img.rock); rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; rockTex.repeat.set(2, 1); rockTex.anisotropy = 4; }
    return new THREE.MeshStandardMaterial({ vertexColors: true, map: rockTex, roughness: 0.96, metalness: 0, flatShading: true });
  }

  function buildRocks() {
    const R = U.rng(424242);
    const kinds = ['boulder', 'boulder', 'slab', 'slab', 'angular', 'boulder', 'slab', 'angular'];
    const counts = [800, 800, 700, 700, 450, 500, 500, 300];
    const mat = rockMat();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    kinds.forEach((kind, vi) => {
      const inst = new THREE.InstancedMesh(rockGeometry(vi + 1, kind, 1), mat, counts[vi]);   // 80 faces each: light enough for 3,000 rocks
      let k = 0;
      while (k < counts[vi]) {
        const ang = R() * 6.2832, dd = 60 + Math.pow(R(), 1.7) * 1050;          // denser near the base, where you walk
        const x = Math.cos(ang) * dd, z = Math.sin(ang) * dd;
        if (Math.abs(x) > 1150 || Math.abs(z) > 1150) continue;
        if (Math.hypot(x, z) < 60 || Math.hypot(x - D.PAD.x, z - D.PAD.z) < 34) continue;
        if (U.fbm(x * 0.01, z * 0.01, 2) < 0.42 && R() < 0.6) continue;
        const s = (kind === 'slab' ? 0.3 : 0.12) + Math.pow(R(), 3) * (kind === 'slab' ? 2.2 : 1.6);
        e.set((R() - 0.5) * 0.3, R() * 6.3, (R() - 0.5) * 0.3); q.setFromEuler(e);           // upright, any heading
        sc.set(s * (0.8 + R() * 0.5), s * (0.6 + R() * 0.5), s * (0.8 + R() * 0.5));
        p.set(x, H(x, z) + s * 0.12, z);
        m.compose(p, q, sc); inst.setMatrixAt(k, m); k++;
      }
      inst.receiveShadow = true;
      scene.add(inst);
    });
    // Pebbles: many small stones close to the base, where the eye is
    const peb = new THREE.InstancedMesh(rockGeometry(99, 'angular'), mat, 3000);
    for (let k = 0; k < 3000; k++) {
      const a = R() * 6.283, d = 14 + Math.pow(R(), 0.7) * 260, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const s = 0.03 + Math.pow(R(), 2.5) * 0.16;
      e.set(R() * 3, R() * 6.3, R() * 3); q.setFromEuler(e); sc.set(s, s * 0.7, s);
      p.set(x, H(x, z) + s * 0.2, z); m.compose(p, q, sc); peb.setMatrixAt(k, m);
    }
    scene.add(peb);
  }

  function buildSky() {
    const geo = new THREE.SphereGeometry(2600, 40, 20);
    skyColors = new Float32Array(geo.attributes.position.count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
    skyMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    scene.add(skyMesh);
    // Stars
    const R = U.rng(77);
    const sp = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) {
      const u = R() * 2 - 1, a = R() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      sp[i * 3] = Math.cos(a) * r * 2400; sp[i * 3 + 1] = Math.abs(u) * 2400; sp[i * 3 + 2] = Math.sin(a) * r * 2400;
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
    sunSprite.scale.set(110, 110, 1);
    scene.add(sunSprite);
  }

  function updateSky(env) {
    const pos = skyMesh.geometry.attributes.position;
    const sun = env.sun, el = env.sinEl, tau = env.tau;
    const day = U.smooth(-0.12, 0.12, el);
    const dim = Math.exp(-tau * 0.18);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / 2600, y = pos.getY(i) / 2600, z = pos.getZ(i) / 2600;
      const up = Math.max(0, y);
      const cosA = x * sun.x + y * sun.y + z * sun.z;
      // Daytime: butterscotch haze, brighter near the horizon
      let r = 0.80 - up * 0.14, g = 0.63 - up * 0.13, b = 0.47 - up * 0.10;
      // Dusk: blue glow around the low Sun (dust scatters blue light forward)
      const low = U.smooth(0.45, 0.02, el) * U.smooth(-0.2, 0.0, el);
      const glow = Math.pow(Math.max(0, cosA), 18) * low;
      r = U.lerp(r, 0.52, glow); g = U.lerp(g, 0.66, glow); b = U.lerp(b, 0.86, glow);
      const halo = Math.pow(Math.max(0, cosA), 60) * 0.25 * day;
      r += halo; g += halo; b += halo * 0.9;
      const k = day * dim + 0.02;
      skyColors[i * 3] = Math.min(1, r * k + 0.012 * (1 - day));
      skyColors[i * 3 + 1] = Math.min(1, g * k + 0.012 * (1 - day));
      skyColors[i * 3 + 2] = Math.min(1, b * k + 0.03 * (1 - day));
    }
    skyMesh.geometry.attributes.color.needsUpdate = true;
  }

  function cyl(rt, rb, h, color, seg) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 24), lam(color)); }
  function box(w, h, d, color) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color)); }

  function tube(x1, z1, x2, z2, r, y, color) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const m = cyl(r, r, len, color || 0xdcdad5, 16);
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
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Rr + 0.04, 0.09, 8, 64), lam(0xb9b6b0)); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
    }
    const roof = new THREE.Mesh(new THREE.SphereGeometry(Rr, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe2dfd8, roughness: 0.8 }));
    roof.scale.y = 0.3; roof.position.y = Hh / 2; g.add(roof);
    const dustCap = new THREE.Mesh(new THREE.SphereGeometry(Rr * 0.995, 48, 6, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: 0xc89a78, roughness: 1, transparent: true, opacity: 0.35 }));
    dustCap.scale.y = 0.3; dustCap.position.y = Hh / 2 + 0.02; g.add(dustCap);
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.25, 20), lam(0xcfccc6)); hatch.position.y = Hh / 2 + Rr * 0.3; g.add(hatch);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 16), lam(DARK)); wheel.rotation.x = Math.PI / 2; wheel.position.y = Hh / 2 + Rr * 0.3 + 0.15; g.add(wheel);
    for (let i = 0; i < 2; i++) {                                         // radiator panels on the roof
      const rad = new THREE.Mesh(new THREE.BoxGeometry(Rr * 0.9, 0.05, 1.1), new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.35, metalness: 0.3 }));
      rad.position.set(0, Hh / 2 + Rr * 0.18, i ? 1.9 : -1.9); rad.rotation.x = i ? -0.25 : 0.25; g.add(rad);
    }
    const legs = Math.max(6, Math.round(Rr * 1.2));
    for (let i = 0; i < legs; i++) {                                      // legs with diagonal struts and foot pads
      const a = (i + 0.5) / legs * Math.PI * 2, lx = Math.cos(a) * (Rr - 0.6), lz = Math.sin(a) * (Rr - 0.6);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.1, 10), lam(GREY)); leg.position.set(lx, -Hh / 2 - 0.5, lz); g.add(leg);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.1, 16), lam(0x77746f)); pad.position.set(lx, -Hh / 2 - 1.05, lz); g.add(pad);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), lam(GREY)); st.position.set(lx * 0.88, -Hh / 2 - 0.45, lz * 0.88); st.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(st);
    }
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(Rr * 0.97, Rr * 0.97, 0.25, 48, 1, true), lam(0x6d6a65, { side: THREE.DoubleSide })); skirt.position.y = -Hh / 2 - 0.1; g.add(skirt);
    // outside lamps
    for (const a of [0.6, 3.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.2), new THREE.MeshBasicMaterial({ color: 0xfff2d0 })); l.position.set(Math.cos(a) * (Rr + 0.1), Hh / 2 - 0.3, Math.sin(a) * (Rr + 0.1)); l.rotation.y = -a; g.add(l); }
    g.position.set(x, H(x, z) + Hh / 2 + 1.1, z);
    scene.add(shadowAll(g)); return g;
  }
  function bermTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d'), R = U.rng(31);
    g.fillStyle = '#5a3424'; g.fillRect(0, 0, 512, 128);
    for (let row = 0; row < 4; row++) for (let i = -1; i < 9; i++) {
      const x = i * 64 + (row % 2) * 32, y = row * 32;
      const sh = 0.85 + R() * 0.25;
      g.fillStyle = `rgb(${Math.round(150 * sh)},${Math.round(92 * sh)},${Math.round(62 * sh)})`; roundRect(g, x + 2, y + 2, 60, 28, 12); g.fill();
      g.fillStyle = 'rgba(255,230,200,0.18)'; roundRect(g, x + 6, y + 4, 50, 8, 4); g.fill();
      g.strokeStyle = 'rgba(60,35,25,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 32, y + 6); g.lineTo(x + 32, y + 26); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(10, 1); return tex;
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
    for (const zz of [6.6, 8.4, 10.2]) { const rb = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 8, 32), lam(0xb9b6b0)); put(rb, 0, zz, 1.9); }
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.13, 10, 32), lam(0x77746f)); frame.scale.y = 1.25; put(frame, 0, 10.7, 1.55);
    const door = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32), new THREE.MeshStandardMaterial({ color: 0x8a8781, roughness: 0.6, metalness: 0.3 })); door.scale.y = 1.25; put(door, 0, 10.72, 1.55);
    const port = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), new THREE.MeshBasicMaterial({ color: 0x1d2730 })); put(port, 0, 10.74, 2.15);
    const dwheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 6, 18), lam(0x3a3836)); put(dwheel, 0, 10.76, 1.35);
    for (const sx of [-0.55, 0.55]) { const hz = box(0.5, 0.12, 0.06, 0xd9a628); put(hz, sx, 10.74, 0.55); }
    for (let i = 0; i < 2; i++) { const stp = box(1.4, 0.12, 0.45, 0x77746f); put(stp, 0, 11.15 + i * 0.45, 0.42 - i * 0.18); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3fd06a })); put(lamp, 0.9, 10.8, 2.7); dyn.airLamp = lamp;
    const ramp = box(1.6, 0.08, 2.0, GREY); ramp.rotation.x = 0.25; put(ramp, 0, 11.9, 0.3);
    const all = labelSprite('AIRLOCK · E', 2.6); all.position.set(0, H(0, 8) + 4.0, 8); scene.add(all);
    // LAB-02 and tunnel
    moduleAt(-15, -3, 4.6, 3.0, 'LAB-02', [0.25, 0.75], 23);
    const ll = labelSprite('LAB-02'); ll.position.set(-15, H(-15, -3) + 6.3, -3); scene.add(ll);
    tube(-10.5, -2, -5.5, -1, 1.3, 1.9);
    // Greenhouse (geodesic dome) and tunnel
    buildGreenhouse(18, -2);
    tube(5.8, 0.5, 12.2, -0.5, 1.3, 1.9);
    // Propellant plant
    const tk = [['LOX', -32, -24, 0xe8e6e1], ['CH4', -28.5, -24, 0xe8e6e1], ['H2O', -25, -24, 0xd8d6d1]];
    for (const [t, x, z, c] of tk) {
      put(cyl(1.3, 1.3, 5, c, 24), x, z, 2.7);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(c)); put(cap, x, z, 5.2);
      const lb = labelSprite(t, 1.6); lb.position.set(x, H(x, z) + 3.4, z + 1.4); scene.add(lb);
    }
    const gasT = cyl(1.1, 1.1, 5, 0xdedcd6, 20); gasT.rotation.z = Math.PI / 2; put(gasT, -28.5, -20.2, 1.3);
    const sab = box(4.5, 2.6, 3, 0xcfccc5); put(sab, -28, -16.5, 1.3);
    const sabL = labelSprite('SABATIER', 2); sabL.position.set(-28, H(-28, -15) + 3.3, -14.9); scene.add(sabL);
    const elec = box(3, 2.2, 2.4, 0xcfccc5); put(elec, -22.5, -18.5, 1.1);
    const hop = box(2.4, 1.6, 2.4, 0xb9b6ae); put(hop, -18, -13.5, 0.8);
    const fun = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.6, 1.1, 4, 1, true), lam(0x8d8a84, { side: THREE.DoubleSide })); fun.rotation.y = Math.PI / 4; put(fun, -18, -13.5, 2.15);
    const hopL = labelSprite('WATER', 1.6); hopL.position.set(-18, H(-18, -12) + 3.3, -12.2); scene.add(hopL);
    tube(-25, -20, -6, -4, 0.18, 0.6, 0x8e8b85);
    // Dish and mast
    const pole = cyl(0.12, 0.12, 4, GREY, 8); put(pole, -6, -26, 2);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2, 24, 8, 0, Math.PI * 2, 0, 0.75), lam(0xf0eee9, { side: THREE.DoubleSide }));
    dish.rotation.x = -2.0; put(dish, -6, -26, 4.6);
    const mast = cyl(0.06, 0.1, 12, GREY, 6); put(mast, 8, -12, 6);
    // Battery bank and charging post
    for (let i = 0; i < 4; i++) put(box(1.6, 1.3, 1.2, 0x8c8a86), -46 + i * 2, 17, 0.65);
    put(box(0.4, 1.6, 0.4, 0x6c6a66), 13, 17, 0.8);
    // Regolith pit
    const pit = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), new THREE.MeshLambertMaterial({ map: pitTexture(), transparent: true, depthWrite: false })); pit.rotation.x = -Math.PI / 2; pit.receiveShadow = true; put(pit, -9, 19, 0.04);
    for (let i = 0; i < 9; i++) { const a = i * 0.7, d = 3.4 + (i % 3) * 0.4, sp = new THREE.Mesh(rockGeometry(40 + i, 'slab'), rockMat()); sp.scale.setScalar(0.25 + (i % 4) * 0.08); sp.castShadow = true; put(sp, -9 + Math.cos(a) * d, 19 + Math.sin(a) * d, 0.05); }   // spoil heap
    // Regolith shield wall around the habitat
    const berm = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.4, 1, 64, 1, true), new THREE.MeshStandardMaterial({ map: bermTexture(), roughness: 1, side: THREE.DoubleSide }));
    berm.castShadow = true; berm.receiveShadow = true;
    put(berm, 0, 0, 0); dyn.berm = berm;
    // Solar array rows
    dyn.rows = [];
    D.panelRows.forEach((r, i) => {
      const g = new THREE.Group();
      g.position.set(r.x, H(r.x, r.z), r.z);
      for (const dx of [-2.2, 2.2]) { const l = cyl(0.06, 0.06, 1.4, GREY, 6); l.position.set(dx, 0.7, 0); g.add(l); }
      const frame = box(5.2, 0.08, 0.1, GREY); frame.position.set(0, 1.35, 0); g.add(frame);
      const pmat = lam(0x1d2a4a);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(5, 0.06, 2), pmat);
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
      const lm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0x555555 }));
      put(lm, D.PAD.x + Math.cos(a) * 25.5, D.PAD.z + Math.sin(a) * 25.5, 0.25); dyn.padLights.push(lm);
    }
    const beacon = new THREE.Group();
    const bp = cyl(0.08, 0.08, 3, GREY, 8); bp.position.y = 1.5; beacon.add(bp);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5533 })); bl.position.y = 3.1; beacon.add(bl);
    beacon.position.set(D.PAD.x, H(D.PAD.x, D.PAD.z), D.PAD.z); scene.add(beacon); dyn.beacon = beacon; dyn.beaconLamp = bl;
  }

  function buildFar() {
    const GREY = 0x9a9893;
    // Cargo lander wreck
    const lx = -262, lz = 186;
    const body = cyl(2.6, 2.9, 9, 0xd9d6cf, 24); body.rotation.z = 1.15; body.rotation.y = 0.5; put(body, lx, lz, 1.9);
    const shield = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.4, 24, 1, true), lam(0x4d3b2e, { side: THREE.DoubleSide })); shield.rotation.x = 2.6; put(shield, lx + 9, lz - 5, 0.5);
    for (let i = 0; i < 3; i++) { const leg = cyl(0.12, 0.12, 3.4, GREY, 6); leg.rotation.z = 0.4 + i; leg.rotation.x = i * 0.7; put(leg, lx - 3 + i * 3, lz + 3 - i, 0.6); }
    for (let i = 0; i < 9; i++) { const d = box(0.4 + Math.random() * 1.2, 0.1, 0.4 + Math.random(), 0xbfbbb3); d.rotation.y = i; put(d, lx + Math.cos(i * 2.1) * (6 + i * 1.5), lz + Math.sin(i * 2.1) * (6 + i * 1.5), 0.05); }
    dyn.crates = [];
    for (let i = 0; i < 10; i++) { const c = box(1.0, 0.7, 0.8, 0xc9a24a); c.rotation.y = i * 0.8; put(c, lx + 4 + (i % 4) * 1.4, lz + 5 + Math.floor(i / 4) * 1.2, 0.35); dyn.crates.push(c); }
    // Meridian-1 fission reactor behind its berm
    const rx = 232, rz = -168;
    const core = cyl(0.7, 0.8, 2.6, 0xb4b2ad, 20); put(core, rx, rz, 1.3);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.2, 20), lam(0xb4b2ad)); put(top, rx, rz, 3.2);
    const rad = new THREE.Group();
    for (let i = 0; i < 4; i++) { const f = box(0.06, 2.6, 2.4, 0xdedbd5); const a = i / 4 * Math.PI * 2; f.position.set(Math.cos(a) * 1.9, 3.3, Math.sin(a) * 1.9); f.rotation.y = -a; rad.add(f); }
    rad.position.set(rx, H(rx, rz), rz); scene.add(rad); dyn.radiator = rad;
    const spool = cyl(0.8, 0.8, 0.9, 0x2d2b29, 16); spool.rotation.x = Math.PI / 2; put(spool, rx + 3, rz + 1.5, 0.8); dyn.spool = spool;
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
        const blk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25 + (i % 3) * 0.15, 0), lam(0xe8eef2));
        blk.rotation.set(i, i * 0.7, 0);
        put(blk, sx + Math.cos(a) * d, sz + Math.sin(a) * d, 0.35);
      }
    }
    // Minerals
    for (let i = 0; i < 5; i++) { const g = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + i * 0.12, 0), lam(0xe9e3d6)); put(g, 96 + Math.cos(i * 1.3) * 2.2, -86 + Math.sin(i * 1.3) * 2.2, 0.3); }
    for (let i = 0; i < 60; i++) { const g = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), lam(0x3c3c44)); put(g, -62 + Math.cos(i * 2.4) * (i * 0.06), 96 + Math.sin(i * 2.4) * (i * 0.06), 0.04); }
    for (let i = 0; i < 4; i++) { const c = cyl(4.5 - i * 0.9, 4.8 - i * 0.9, 0.7, i % 2 ? 0xc9a98a : 0xb89676, 20); put(c, -122, -148, 0.3 + i * 0.7); }
    const bas = new THREE.Mesh(rockGeometry(77, 'angular'), new THREE.MeshStandardMaterial({ color: 0x5a5552, vertexColors: true, roughness: 0.9, flatShading: true })); bas.scale.set(1.6, 1.3, 1.4); bas.castShadow = true; put(bas, 34, 76, 0.4);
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
  function buildGreenhouse(cx, cz) {
    const g = new THREE.Group(), R = 6.5;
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
    strut.castShadow = true; g.add(strut);
    // glass: slightly tinted, dust settled on the lower panels
    const glassGeo = ico.clone(), gp = glassGeo.attributes.position, gc = new Float32Array(gp.count * 3);
    for (let i = 0; i < gp.count; i++) { const y = gp.getY(i) / R, dust = U.smooth(0.55, -0.1, y); gc.set([U.lerp(0.86, 0.78, dust), U.lerp(0.93, 0.6, dust), U.lerp(0.92, 0.46, dust)], i * 3); }
    glassGeo.setAttribute('color', new THREE.BufferAttribute(gc, 3));
    const glass = new THREE.Mesh(glassGeo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
    glass.renderOrder = 2; g.add(glass);
    // foundation ring filled with regolith, a door frame towards the tunnel
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.25, R + 0.4, 0.7, 48, 1, true), lam(0x9d8f80, { side: THREE.DoubleSide })); ring.position.y = 0.05; g.add(ring);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 48), lam(0x8a7d70)); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.32; g.add(floor);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2 * R - 0.6), lam(0x6f6a64)); path.rotation.x = -Math.PI / 2; path.rotation.z = Math.PI / 2; path.position.y = 0.34; g.add(path);
    // photobioreactor: two rings of upright tubes either side of the walkway
    const tubeGeo = new THREE.CylinderGeometry(0.1, 0.1, 2.3, 10);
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
      const man = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.06, 6, 64), new THREE.MeshStandardMaterial({ color: 0x8e8c88, roughness: 0.5, metalness: 0.5 })); man.rotation.x = Math.PI / 2; man.position.y = y; g.add(man);
    }
    // culture tank, pump and heater in the middle
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.4, 24), new THREE.MeshStandardMaterial({ color: 0xd9e4dc, transparent: true, opacity: 0.9, roughness: 0.2 })); tank.position.set(0, 1.05, -1.6); g.add(tank);
    const pump = box(0.6, 0.45, 0.45, 0x5a6670); pump.position.set(1.1, 0.56, -1.6); g.add(pump);
    const heater = box(0.9, 0.8, 0.35, 0xe4e1da); heater.position.set(-1.3, 0.72, -1.7); g.add(heater);
    const grill = box(0.7, 0.5, 0.02, 0x3d3b38); grill.position.set(-1.3, 0.75, -1.52); g.add(grill);
    // insulating curtains: a quilted silvery inner dome, shown at night while the culture runs
    const cur = new THREE.Mesh(new THREE.SphereGeometry(R - 0.25, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide }));
    cur.position.y = 0.3; cur.visible = false; g.add(cur);
    // airlock door frame towards the tunnel (west) and a sign
    const door = box(0.25, 2.2, 1.6, 0xd8d4cc); door.position.set(-R + 0.1, 1.4, 0); g.add(door);
    g.position.set(cx, H(cx, cz) + 0.2, cz); scene.add(g);
    const lb = labelSprite('GREENHOUSE', 2.6); lb.position.set(cx, H(cx, cz) + 8, cz); scene.add(lb);
    dyn.gh = { tubes, tubeMat, tank: tank.material, cur };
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
  function buildRover() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const mWhite = new THREE.MeshStandardMaterial({ color: 0xe4e1da, roughness: 0.7, metalness: 0.1 });
    const mAlu = new THREE.MeshStandardMaterial({ color: 0xb4b2ad, roughness: 0.45, metalness: 0.6 });
    const mDark = new THREE.MeshStandardMaterial({ color: 0x3d3b38, roughness: 0.8 });
    const mSide = new THREE.MeshStandardMaterial({ map: roverSideTexture(), roughness: 0.75 });
    const mk = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); body.add(m); return m; };
    const B = (w, h, d, mat, x, y, z) => mk(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    // chassis frame and side skirts with the name
    B(2.0, 0.16, 3.7, mAlu, 0, 0.95, 0.05);
    for (const sx of [-1, 1]) { const sk = B(0.04, 0.34, 3.0, mSide, sx * 1.0, 0.86, 0.1); if (sx < 0) sk.rotation.y = Math.PI; }
    // nose: equipment box with headlamps and a winch
    B(1.9, 0.36, 0.75, mWhite, 0, 1.2, -1.55);
    B(1.7, 0.06, 0.6, mDark, 0, 1.4, -1.55);                                   // dark top so it does not glare from the seat
    RV.lamps = [];
    for (const sx of [-0.62, 0.62]) { const l = B(0.32, 0.14, 0.05, new THREE.MeshBasicMaterial({ color: 0x777066 }), sx, 1.24, -1.94); RV.lamps.push(l); }
    mk(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 12), mDark, 0, 1.08, -1.95).rotation.z = Math.PI / 2;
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
    for (const sx of [-0.72, 0.72]) { const post = mk(new THREE.CylinderGeometry(0.045, 0.045, 1.45, 10), mAlu, sx, 1.7, 0.56); }
    mk(new THREE.CylinderGeometry(0.045, 0.045, 1.44, 10), mAlu, 0, 2.42, 0.56).rotation.z = Math.PI / 2;
    // cargo bed with low rails, tie-down hoops
    B(1.9, 0.06, 1.3, mAlu, 0, 1.06, 1.3);
    for (const sx of [-0.93, 0.93]) B(0.04, 0.26, 1.3, mAlu, sx, 1.22, 1.3);
    B(1.9, 0.26, 0.04, mAlu, 0, 1.22, 1.95);
    // battery pack (or its empty bracket) between the seat and the bed
    RV.battery = B(1.3, 0.42, 0.26, new THREE.MeshStandardMaterial({ color: 0x5a6670, roughness: 0.6, metalness: 0.3 }), 0, 1.3, 0.75);
    RV.bracket = B(1.3, 0.06, 0.26, mDark, 0, 1.1, 0.75);
    // mast with the high-gain dish and a camera head
    mk(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), mAlu, 0.8, 1.85, 1.85);
    const dish = mk(new THREE.SphereGeometry(0.28, 16, 6, 0, Math.PI * 2, 0, 0.9), mWhite, 0.8, 2.62, 1.85); dish.rotation.x = -1.0;
    mk(new THREE.BoxGeometry(0.18, 0.12, 0.14), mDark, -0.8, 1.55, 1.9);
    // damage: a dented, scorched fender piece hangs off when the body is below 60 %
    RV.dent = B(0.5, 0.05, 0.5, new THREE.MeshStandardMaterial({ color: 0x8a7a6e, roughness: 0.9 }), -1.15, 1.0, -1.45); RV.dent.rotation.z = 0.7;
    // wheels: tread tyre, open hub on both faces, fender; rocker beam on each side
    const treadMat = new THREE.MeshStandardMaterial({ map: treadTexture(), roughness: 0.55, metalness: 0.5 });
    const hubMat = new THREE.MeshStandardMaterial({ map: hubTexture(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 });
    const tyreGeo = new THREE.CylinderGeometry(RW, RW, 0.38, 28, 1, true), hubGeo = new THREE.CircleGeometry(RW * 0.98, 28);
    RV.wheels = [];
    for (const wz of [-1.45, 0, 1.45]) for (const sx of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(sx * 1.25, RW, wz); body.add(pivot);
      const spin = new THREE.Group(); pivot.add(spin);
      const tyre = new THREE.Mesh(tyreGeo, treadMat); tyre.rotation.z = Math.PI / 2; spin.add(tyre);
      for (const f of [-1, 1]) { const h = new THREE.Mesh(hubGeo, hubMat); h.rotation.y = f * Math.PI / 2; h.position.x = f * 0.17; spin.add(h); }
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10), mDark); axle.rotation.z = Math.PI / 2; spin.add(axle);
      const fender = new THREE.Mesh(new THREE.CylinderGeometry(RW + 0.1, RW + 0.1, 0.44, 16, 1, true, Math.PI * 0.125, Math.PI * 0.75), new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.8, side: THREE.DoubleSide }));
      fender.rotation.z = Math.PI / 2; pivot.add(fender);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), mAlu); strut.position.set(sx * 1.08, 0.72, wz); body.add(strut);
      RV.wheels.push({ pivot, spin, wz });
    }
    for (const sx of [-1, 1]) { const beam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 3.0), mAlu); beam.position.set(sx * 1.08, 0.52, 0); body.add(beam); }
    RV.cargo = []; RV.body = body; RV.spinAngle = 0;
    scene.add(shadowAll(g)); dyn.rover = g;
  }
  const CARGO_COL = { ice: 0xdde6ea, reg: 0x7a4a30, gyp: 0xe8e2d4, rock: 0x6e4a36, sample: 0x4a4440, part: 0xc9a24a };
  function syncRover(s) {
    const r = s.rover;
    RV.battery.visible = !!r.hasBattery; RV.bracket.visible = !r.hasBattery;
    RV.dent.visible = (r.hp ?? 100) < 60;
    // load on the bed: one box or bag per item, in rows of three
    const list = r.cargo || [];
    while (RV.cargo.length < Math.min(list.length, 9)) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.38), lam(0xc9a24a)); m.castShadow = true; RV.body.add(m); RV.cargo.push(m); }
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
    if ((r.hp ?? 100) < 30) RV.wheels[0].pivot.rotation.z = 0.18;   // a bent front wheel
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
    camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 6000);
    hemi = new THREE.HemisphereLight(0xffe2c4, 0x6a3a24, 0.55); scene.add(hemi);
    sunLight = new THREE.DirectionalLight(0xfff1e0, 1.0); scene.add(sunLight); scene.add(sunLight.target);
    // shadows near the player only (60 × 60 m), so the base and nearby rocks cast them
    sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
    Object.assign(sunLight.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 380, far: 640 });
    sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.04;
    sunLight.shadow.camera.updateProjectionMatrix();
    buildSky(); buildHorizon(); buildTerrain(); buildRocks(); buildBase(); buildFar(); buildRover();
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
    dyn.berm.scale.y = 0.05 + 4.2 * Math.min(1, s.base.berm / 30);
    dyn.berm.position.y = H(0, 0) + dyn.berm.scale.y / 2;
    dyn.berm.visible = s.base.berm > 0;
    syncGreenhouse(s);
    syncRover(s);
  }

  function update(s, env, dt, t) {
    const p = s.player;
    if (p.indoor) {
      camera.rotation.order = 'YXZ'; camera.rotation.y = p.yaw; camera.rotation.x = p.pitch;
      skyTimer -= dt; if (skyTimer <= 0) { skyTimer = 0.4; syncState(s); }
      MS.interior.render(renderer, camera, s, t, dt); return;
    }
    const eye = p.driving ? 2.05 : 1.7;   // seated in the rover, helmet above the console
    camera.position.set(p.x, H(p.x, p.z) + eye, p.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = p.yaw + (p.driving ? (p.lookOff || 0) : 0); camera.rotation.x = p.pitch;
    const sun = env.sun, day = U.smooth(-0.1, 0.15, env.sinEl), dim = Math.exp(-env.tau * 0.25);
    sunLight.position.set(p.x + sun.x * 500, H(p.x, p.z) + sun.y * 500, p.z + sun.z * 500);
    sunLight.target.position.set(p.x, H(p.x, p.z), p.z);
    sunLight.intensity = Math.max(0, env.sinEl > 0 ? 1.05 * Math.exp(-env.tau / Math.max(env.sinEl, 0.08) * 0.6) : 0);
    hemi.intensity = 0.12 + 0.5 * day * (0.5 + 0.5 * dim);
    sunSprite.position.set(camera.position.x + sun.x * 2300, camera.position.y + sun.y * 2300, camera.position.z + sun.z * 2300);
    sunSprite.visible = env.sinEl > -0.03;
    sunSprite.material.opacity = U.clamp(Math.exp(-env.tau * 0.35), 0.08, 1);
    skyMesh.position.copy(camera.position); starPts.position.copy(camera.position);
    if (horizonMesh) { horizonMesh.position.set(camera.position.x, camera.position.y, camera.position.z); }
    starPts.material.opacity = U.smooth(0.0, -0.15, env.sinEl) * Math.exp(-env.tau * 0.4);
    const fogDay = new THREE.Color(0.78, 0.6, 0.45).multiplyScalar(0.25 + 0.75 * day * dim);
    if (horizonMesh) horizonMesh.material.color.setScalar(0.15 + 0.8 * day * dim).lerp(fogDay.clone().multiplyScalar(1.25), 0.35 + 0.1 * Math.min(env.tau, 3));
    scene.fog.color.copy(fogDay);
    scene.fog.density = 0.0006 + env.tau * 0.0009;
    skyTimer -= dt;
    if (skyTimer <= 0) { skyTimer = 0.4; updateSky(env); syncState(s); }
    if (dyn.beaconLamp) dyn.beaconLamp.visible = Math.floor(t * 1.5) % 2 === 0;
    dyn.padLights.forEach(l => l.material.color.setHex(s.pad.beacon ? 0xffd36a : 0x555555));
    dyn.airLamp.material.color.setHex(s.base.habP > 60 ? 0x3fd06a : 0xe0a030);
    if (p.driving) { s.rover.x = p.x; s.rover.z = p.z; s.rover.yaw = p.yaw; }
    updateGreenhouse(s, env);
    updateRover(s, env, dt);   // seen also from the seat: console, nose and wheels
    renderer.render(scene, camera);
  }

  function forceSync(s) { skyTimer = 0; }

  // Interaction targets in reach of the player
  function targets(s) {
    if (s.player.indoor) return MS.interior.targets(s);
    const list = D.places.map(p => Object.assign({}, p));
    D.panelRows.forEach((r, i) => list.push({ id: 'row' + i, kind: 'row', row: i, name: i < s.base.rows ? `Solar panel row ${i + 1}${s.base.eds && s.base.eds[i] ? ' (dust shield)' : ''}` : `Empty frame of row ${i + 1}`, x: r.x, z: r.z + 0.6, r: 3.2 }));
    s.pad.rocks.forEach(r => { if (!r.carried) list.push({ id: r.id, kind: 'rock', name: `Rock, ${r.kg} kg`, x: r.x, z: r.z, r: 1.8, rock: r }); });
    s.ground.forEach((g, i) => { if (g) list.push({ id: 'g' + i, kind: 'ground', name: MS.items.label(g), x: g.x, z: g.z, r: 1.6, gi: i }); });
    if (!s.player.driving) list.push({ id: 'rover', kind: 'rover', name: 'Utility rover', x: s.rover.x, z: s.rover.z, r: 3.2 });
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

  return { init, update, targets, pickTarget, forceSync, height: H };
})();
