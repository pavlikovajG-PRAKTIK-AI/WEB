/* Thera: the 3D world (Three.js r128). Terrain of the south coast around a harbour town, the sea,
   houses with soft bevelled edges, vegetation as instanced meshes, ships, animals, the spring,
   and the visible warning signs (shake, ash, plume).
   Geography: the town, harbour and spring are placed freely; the flooded caldera with its island
   in the north follows published reconstructions (see TH.NOTES.island). Fiction is marked in the game. */
window.TH = window.TH || {};
TH.world = (function () {
  let scene, camera, renderer, sun, hemi, sky, water, terrainMesh, ashPts, plume, clock = 0;
  const interact = [];   // proxies for E / I
  const colliders = [];  // {x,z,hw,hd} building footprints (axis-aligned, soft)
  const anim = { swallows: [], dolphins: [], goats: [], ships: [], smallBoat: null, sway: [] };
  const shake = { t: 0, mag: 0, dur: 0 };
  let springWater = null, springTrickle = null, springStream = null;
  const fx = { haze: 0, ash: 0, plume: 0, dark: 0 };

  // ---------- noise ----------
  function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * (vnoise(x * f, z * f) * 2 - 1); f *= 2.03; a *= 0.5; } return s; }
  const sat = v => Math.max(0, Math.min(1, v));
  const sstep = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  // ---------- terrain ----------
  const coastZ = x => 330 + 38 * Math.sin(x / 170) + 22 * Math.sin(x / 63 + 1.3) - 78 * Math.exp(-Math.pow((x - 160) / 75, 2));
  const townMask = (x, z) => Math.exp(-Math.pow(Math.pow((x + 30) / 200, 2) + Math.pow((z - 200) / 120, 2), 2));
  function H(x, z) {
    const d = coastZ(x) - z;
    let land = 1.2 + 20 * sat(d / 260)
      + 96 * Math.exp(-Math.pow((z + 250) / 170, 2)) * (0.75 + 0.25 * Math.sin(x / 210 + 0.5))
      + 34 * Math.exp(-Math.pow((z + 760) / 320, 2))
      + fbm(x / 150, z / 150) * 16 * sat(d / 140) * (1 - 0.85 * townMask(x, z));
    // the flooded caldera in the north (reconstruction), its lava island and the far rim
    land -= 150 * sstep(-1180, -1460, z) * (1 - sstep(-1900, -2120, z));
    land += 118 * Math.exp(-(Math.pow(x + 80, 2) + Math.pow(z + 1700, 2)) / (210 * 210));
    land += 200 * sstep(-2000, -2240, z) * (0.8 + 0.2 * Math.sin(x / 260));
    const sea = -1.6 + Math.max(-38, d * 0.07);
    let h = d > 0 ? sea + (land - sea) * sstep(0, 14, d) : sea;
    h = h + (-24 - h) * sstep(1150, 1550, Math.abs(x));
    return h;
  }
  TH.H = H;
  const gridH = (() => { const c = new Map(); return (i, k) => { const q = i * 4096 + k; let h = c.get(q); if (h === undefined) { h = H(i * 10 - 1600, k * 10 - 2200); c.set(q, h); } return h; }; })();
  /** Height of the drawn terrain (a 10 m grid of triangles), so that nothing floats or sinks. */
  function drawnH(x, z) {
    const u = (x + 1600) / 10, v = (z + 2200) / 10, i = Math.floor(u), k = Math.floor(v), a = u - i, b = v - k, B = gridH(i, k + 1), D = gridH(i + 1, k);
    if (a + b < 1) { const A = gridH(i, k); return A + a * (D - A) + b * (B - A); }
    const C = gridH(i + 1, k + 1); return C + (1 - a) * (B - C) + (1 - b) * (D - C);
  }
  const groundY = (x, z) => Math.max(drawnH(x, z), -0.4);

  // ---------- geometry helpers ----------
  function colorize(g, col) {
    g = g.index ? g.toNonIndexed() : g;
    const n = g.attributes.position.count, c = new Float32Array(n * 3), cc = new THREE.Color(col);
    for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    return g;
  }
  function merge(list) {
    let n = 0; list.forEach(g => { n += g.attributes.position.count; });
    const p = new Float32Array(n * 3), nr = new Float32Array(n * 3), c = new Float32Array(n * 3);
    let o = 0;
    list.forEach(g => {
      p.set(g.attributes.position.array, o * 3); nr.set(g.attributes.normal.array, o * 3); c.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(p, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
    out.setAttribute('color', new THREE.BufferAttribute(c, 3));
    out.computeBoundingSphere();
    return out;
  }
  const M = new THREE.Matrix4();
  function place(g, x, y, z, rx, ry, rz, sx, sy, sz) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
    M.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
    g.applyMatrix4(M); return g;
  }
  // a lumpy blob: icosahedron displaced by noise, tinted per vertex
  function blob(r, detail, col, varyCol, amp, seed) {
    const g = new THREE.IcosahedronGeometry(r, detail).toNonIndexed();
    const pos = g.attributes.position, c = new Float32Array(pos.count * 3), a = new THREE.Color(col), b = new THREE.Color(varyCol || col);
    const v = new THREE.Vector3(), cache = {}, keys = [], sum = {}, fq = Math.max(2.3, 1.7 / r);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const key = v.x.toFixed(3) + ',' + v.y.toFixed(3) + ',' + v.z.toFixed(3);
      let k = cache[key]; keys.push(key);
      if (k === undefined) { k = cache[key] = 1 + (amp === undefined ? 0.25 : amp) * (vnoise(v.x * fq + seed, v.z * fq + v.y * fq * 0.74) - 0.5) * 2; }
      v.multiplyScalar(k); pos.setXYZ(i, v.x, v.y, v.z);
      const t = sat(0.5 + v.y / r * 0.5) * 0.7 + hash(k * 91.7, seed) * 0.3, col2 = a.clone().lerp(b, t);
      c[i * 3] = col2.r; c[i * 3 + 1] = col2.g; c[i * 3 + 2] = col2.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals();
    const nr = g.attributes.normal;   // average the normals of touching corners, so that the surface looks round
    keys.forEach((key, i) => { const q = sum[key] || (sum[key] = new THREE.Vector3()); q.x += nr.getX(i); q.y += nr.getY(i); q.z += nr.getZ(i); });
    keys.forEach((key, i) => { v.copy(sum[key]).normalize(); nr.setXYZ(i, v.x, v.y, v.z); });
    return g;
  }
  let TSEG = 18, TRAD = 0;   // lower for plants, which are drawn by the hundred
  function tube(points, r, col, rEnd) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const RS = TRAD || (r >= 0.02 ? 14 : 8), g = new THREE.TubeGeometry(curve, TSEG, r, RS, false);
    if (rEnd !== undefined) {   // taper
      const pos = g.attributes.position, v = new THREE.Vector3(), segs = TSEG + 1;
      for (let i = 0; i < pos.count; i++) {
        const ring = Math.floor(i / (RS + 1)), t = ring / (segs - 1), cp = curve.getPointAt(Math.min(1, t));
        v.fromBufferAttribute(pos, i).sub(cp).multiplyScalar(1 + (rEnd / r - 1) * t).add(cp); pos.setXYZ(i, v.x, v.y, v.z);
      }
      
    }
    return colorize(g, col);
  }
  function roundRect(w, d, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r);
    s.quadraticCurveTo(x + w, y + d, x + w - r, y + d); s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  function slab(w, d, h, r, col, bevel) {
    const b = bevel === undefined ? Math.min(0.22, h * 0.3) : bevel;
    const g = new THREE.ExtrudeGeometry(roundRect(Math.max(0.1, w - 2 * b), Math.max(0.1, d - 2 * b), Math.max(0.02, r)), { depth: Math.max(0.01, h - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: r > 0.07 ? 3 : 1, curveSegments: r > 0.07 ? 5 : 1 });
    g.rotateX(-Math.PI / 2); g.translate(0, b, 0);
    return colorize(g, col);
  }

  // ---------- materials ----------
  let matVC, matVCDouble, matWall, matRubble, matTrim, matLeaf;
  const U = { uDamage: { value: 0 }, uAsh: { value: 0 }, uSwept: { value: 0 }, uPave: { value: null } };
  const NOISE = `
    varying vec3 vWp; varying vec3 vWn; varying float vFar; varying vec2 vH; uniform float uDamage; uniform float uAsh; uniform float uSwept; uniform sampler2D uPave;
    float h21(vec2 p){ p = mod(p, 251.); p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
    vec4 cells(vec2 p){   // offset to the stone's centre, distance to the joint, id
      vec2 n = floor(p), f = fract(p), best = vec2(0.), id = vec2(0.); float a = 9., e = 9.;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), k = n + g, r = g + 0.5 + 0.76 * (vec2(h21(k), h21(k + 17.3)) - 0.5) - f; float d = dot(r, r); if (d < a) { a = d; best = r; id = k; } }
      for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = vec2(float(i), float(j)), k = n + g, r = g + 0.5 + 0.76 * (vec2(h21(k), h21(k + 17.3)) - 0.5) - f, v = r - best; float l = dot(v, v); if (l > 0.0001) e = min(e, dot(0.5 * (best + r), v / sqrt(l))); }
      return vec4(best, e, h21(id + 5.1)); }`;
  /** Adds detail computed from the world position (plaster and stonework, or paving) to a Lambert material. */
  function detailed(mat, code) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aH; varying vec2 vH; varying vec3 vWp; varying vec3 vWn; varying float vFar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = aH; vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * normal); vFar = length((modelViewMatrix * vec4(transformed, 1.)).xyz);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n{ float far = vFar;   // (cameraPosition is not set for Lambert materials)\n' + code + '\n}');
    };
    mat.customProgramCacheKey = () => code; return mat;
  }
  // grey pumice lying on whatever faces the sky
  const DUST = `
    float flat_ = smoothstep(0.55, 0.85, vWn.y);
    float lay = flat_ * uAsh * smoothstep(0.18, 0.62, vn(vWp.xz * 1.3) * 0.6 + vn(vWp.xz * 7.) * 0.4 + uAsh * 0.35);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.67, 0.66, 0.63) * (0.86 + 0.28 * vn(vWp.xz * 19.)), lay * 0.93);`;
  const WALL = `
    vec3 an = abs(vWn); vec2 q = an.y > 0.7 ? vWp.xz : (an.z > an.x ? vWp.xy : vWp.zy);
    float near = 1. - smoothstep(30., 85., far);
    float foot = vH.y > vH.x ? 1. - smoothstep(0.2, 1.7, vWp.y - vH.x) : 0.;
    float worn = smoothstep(0.59 - 0.17 * uDamage - 0.1 * foot, 0.69 - 0.17 * uDamage - 0.1 * foot, vn(q * 0.42 + 3.) * 0.65 + vn(q * 1.7) * 0.35) * (1. - step(0.7, an.y));
    vec4 c = cells(q * vec2(3.2, 5.4) + 0.3 * vn(q * 3.));
    vec3 plaster = diffuseColor.rgb * (0.9 + 0.16 * vn(q * 0.9) + 0.09 * (vn(q * 13.) - 0.5) * near + 0.05 * (vn(q * 47.) - 0.5) * near);
    plaster *= 1. - 0.1 * smoothstep(0.55, 0.9, vn(vec2(q.x * 3.1, q.y * 0.35))) * (1. - step(0.7, an.y));   // streaks left by winter rain
    vec3 stone = diffuseColor.rgb * mix(vec3(0.8, 0.79, 0.77), vec3(1.1, 1.05, 0.97), c.w) * (1. - 0.25 * c.y) * (0.92 + 0.16 * vn(q * 11.));
    stone = mix(diffuseColor.rgb * 0.7, stone, smoothstep(0.02, 0.1, c.z));
    diffuseColor.rgb = mix(plaster, mix(plaster * 0.86, stone, near), worn);
    if (uDamage > 0.) {   // cracks across the plaster
      float k = abs(vn(q * vec2(2.1, 0.8) + vn(q * 3.4) * 0.7) - 0.5);
      diffuseColor.rgb *= 1. - 0.42 * uDamage * near * (1. - smoothstep(0.002, 0.014, k)) * smoothstep(0.54, 0.68, vn(q * 0.37 + 9.)) * (1. - step(0.7, an.y));
    }
    if (vH.y > vH.x) {   // shade at the foot of the wall and under the parapet, splashed earth below
      float up = smoothstep(0., 2.4, vWp.y - vH.x);
      diffuseColor.rgb *= mix(vec3(0.72, 0.64, 0.56), vec3(1.), up);
      diffuseColor.rgb *= 1. - 0.16 * smoothstep(0.55, 0.05, vH.y - vWp.y);
    }` + DUST;
  const GROUND = `
    vec2 q = vWp.xz; float w = vn(q * 0.9) * 0.3 + vn(q * 3.1) * 0.2 - 0.25;
    vec2 uv = (q - vec2(-180., 96.)) / vec2(320., 200.);
    vec2 pv = uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1. ? texture2D(uPave, uv).rg : vec2(0.);
    float near = 1. - smoothstep(14., 60., far);
    float pave = smoothstep(0.35, 0.65, pv.r + w);
    vec3 dirt = diffuseColor.rgb * (0.86 + 0.2 * vn(q * 1.1) + (0.16 * (vn(q * 7.) - 0.4) + 0.14 * (vn(q * 23.) - 0.5)) * near);
    // scattered pebbles and crumbs of earth
    vec4 p = cells(q * 6.5); float peb = step(0.8, p.w) * smoothstep(0.05, 0.16, p.z) * near;
    dirt = mix(dirt, dirt * (0.75 + 0.75 * fract(p.w * 7.)), peb);
    dirt *= 1. - 0.12 * smoothstep(0.45, 0.75, vn(q * 0.13));
    // cobbled lanes: small worn stones bedded in earth
    vec4 c = cells(q * 3.9 + 0.5 * vn(q * 2.9));
    vec3 flag = mix(vec3(0.50, 0.45, 0.39), vec3(0.76, 0.66, 0.52), c.w) * (0.84 + 0.2 * vn(q * 5.) + 0.16 * vn(q * 31.) * near);
    flag *= 1. + 0.1 * (0.5 - length(c.xy));
    float gap = smoothstep(0.015, 0.08, c.z);
    vec3 lane = mix(vec3(0.46, 0.36, 0.25), flag, mix(gap, 0.78, smoothstep(25., 70., far)));
    diffuseColor.rgb = mix(dirt, lane, pave);
    diffuseColor.rgb *= 1. - 0.42 * smoothstep(0.02, 0.8, pv.g);   // contact shade along the walls
    float lay = uAsh * (1. - uSwept * pave * (1. - smoothstep(0.02, 0.45, pv.g))) * smoothstep(0.2, 0.7, vn(q * 0.9) * 0.6 + vn(q * 6.) * 0.4 + uAsh * 0.32);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.61, 0.58) * (0.82 + 0.36 * vn(q * 21.)), lay * 0.85);`;
  function detailTexture() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), im = x.createImageData(256, 256);
    for (let i = 0; i < 256; i++) for (let j = 0; j < 256; j++) {
      const n = 0.82 + 0.18 * (vnoise(i / 9, j / 9) * 0.6 + vnoise(i / 3, j / 3) * 0.4), k = (i * 256 + j) * 4;
      im.data[k] = im.data[k + 1] = im.data[k + 2] = Math.round(255 * n); im.data[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(420, 420); t.anisotropy = 4; return t;
  }

  // ---------- build ----------
  function buildTerrain() {
    const size = 3200, seg = 320, g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2); g.translate(0, 0, -600);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const sand = new THREE.Color('#d0b47e'), soil = new THREE.Color('#9c5f3c'), dry = new THREE.Color('#b99d58'), green = new THREE.Color('#6f7c36'), rock = new THREE.Color('#5d4a42'), red = new THREE.Color('#964628'), town = new THREE.Color('#ae8d66');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = H(x, z); pos.setY(i, h);
      const sl = Math.min(1, Math.hypot(H(x + 2, z) - h, H(x, z + 2) - h) / 2.2), n = vnoise(x / 40, z / 40), n2 = vnoise(x / 9 + 3, z / 9);
      c.copy(dry).lerp(green, sat(n * 1.3 - 0.25)).lerp(soil, sat(n2 - 0.35) * 0.8);
      c.lerp(red, sat(vnoise(x / 120 + 7, z / 120) * 1.6 - 0.9));
      c.lerp(rock, sat(sl * 1.4 - 0.35));
      c.lerp(town, townMask(x, z) * 0.75);
      if (h < 3) c.lerp(sand, sstep(3, 0.6, h));
      if (h < -0.4) c.lerp(new THREE.Color('#c9b48a'), 0.6);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    terrainMesh = new THREE.Mesh(g, detailed(new THREE.MeshLambertMaterial({ vertexColors: true, map: detailTexture() }), GROUND));
    scene.add(terrainMesh);
  }

  function heightTexture() {
    const N = 256, data = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -1600 + 3200 * i / (N - 1), z = -2200 + 3200 * j / (N - 1), h = H(x, z), k = (j * N + i) * 4;
      const v = Math.round(255 * sat((h + 30) / 34));
      data[k] = v; data[k + 1] = v; data[k + 2] = v; data[k + 3] = 255;
    }
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  function buildWater() {
    const g = new THREE.PlaneGeometry(9000, 9000, 220, 220); g.rotateX(-Math.PI / 2); g.translate(0, 0, -600);
    const mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) }, hmap: { value: heightTexture() }, deep: { value: new THREE.Color('#0c4478') }, shallow: { value: new THREE.Color('#36b4ae') },
        skyc: { value: new THREE.Color('#bcd6e6') }, fogc: { value: new THREE.Color('#cfdde3') }, fogNear: { value: 300 }, fogFar: { value: 3400 }, murk: { value: 0 }, light: { value: 1 } },
      vertexShader: `uniform float t; varying vec3 wp; varying vec3 nrm;
        void main(){ vec3 p = position;
          float w1 = sin(p.x*0.045 + t*0.9)*0.18 + sin(p.z*0.06 - t*1.1)*0.14 + sin((p.x+p.z)*0.11 + t*1.7)*0.06;
          p.y += w1;
          float dx = cos(p.x*0.045+t*0.9)*0.0081 + cos((p.x+p.z)*0.11+t*1.7)*0.0066;
          float dz = -cos(p.z*0.06-t*1.1)*0.0084 + cos((p.x+p.z)*0.11+t*1.7)*0.0066;
          nrm = normalize(vec3(-dx, 1.0, -dz));
          vec4 w = modelMatrix * vec4(p,1.0); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 sunDir; uniform sampler2D hmap; uniform vec3 deep; uniform vec3 shallow; uniform vec3 skyc; uniform vec3 fogc; uniform float fogNear; uniform float fogFar; uniform float t; uniform float murk; uniform float light;
        varying vec3 wp; varying vec3 nrm;
        void main(){
          vec2 uv = vec2((wp.x + 1600.0)/3200.0, (wp.z + 2200.0)/3200.0);
          float h = -30.0;
          if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) h = texture2D(hmap, uv).r * 34.0 - 30.0;
          float depth = clamp(-h / 14.0, 0.0, 1.0);
          vec3 n = normalize(nrm + vec3(sin(wp.x*0.7+t*2.0)*0.03, 0.0, cos(wp.z*0.8-t*1.6)*0.03));
          vec3 v = normalize(cameraPosition - wp);
          float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          vec3 col = mix(shallow, deep, depth);
          col = mix(col, vec3(0.55,0.5,0.45), murk*0.5);
          col = mix(col, skyc, 0.06 + fres*0.6);
          float spec = pow(max(dot(reflect(-normalize(sunDir), n), v), 0.0), 120.0) * 1.4;
          col += vec3(1.0,0.95,0.8) * spec * light;
          float foam = smoothstep(-1.2, -0.25, h) * (0.55 + 0.45*sin(wp.x*0.35 + wp.z*0.2 + t*2.2));
          col = mix(col, vec3(0.96,0.97,0.95), foam*0.6);
          col *= light;
          float d = length(cameraPosition - wp);
          col = mix(col, fogc, smoothstep(fogNear, fogFar, d));
          gl_FragColor = vec4(col, 0.94); }`,
      transparent: true
    });
    water = new THREE.Mesh(g, mat); water.renderOrder = 1; scene.add(water);
  }

  function buildSky() {
    const g = new THREE.SphereGeometry(4500, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color('#6fa6d6') }, hor: { value: new THREE.Color('#e3ecef') }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, haze: { value: 0 }, dark: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform float haze; uniform float dark; varying vec3 d;
        void main(){ float y = max(d.y, 0.0); vec3 c = mix(hor, top, pow(y, 0.55));
          float s = max(dot(normalize(d), normalize(sunDir)), 0.0);
          c += vec3(1.0,0.9,0.7) * (pow(s, 600.0)*1.6 + pow(s, 12.0)*0.18) * (1.0-haze);
          c = mix(c, vec3(0.62,0.6,0.57), haze*0.75); c *= (1.0 - dark*0.8);
          gl_FragColor = vec4(c,1.0); }`
    });
    sky = new THREE.Mesh(g, mat); sky.renderOrder = -1; scene.add(sky);
  }

  // ----- houses -----
  const BUILDINGS = [
    // x, z, w, d, floors, name, fresco, ashlar
    { x: -20, z: 205, w: 14, d: 12, f: 2, name: 'West House', fresco: 'west' },
    { x: 24, z: 170, w: 24, d: 15, f: 2, name: 'Complex Delta', fresco: 'spring', stair: 7.2 },
    { x: -62, z: 158, w: 16, d: 14, f: 2, name: 'Complex Beta', fresco: 'monkeys', fresco2: 'antelopes' },
    { x: 62, z: 238, w: 20, d: 18, f: 3, name: 'Xeste 3', fresco: 'saffron', ashlar: true },
    { x: -74, z: 222, w: 14, d: 12, f: 2, name: 'House of the Ladies', fresco: 'papyri' },
    { x: -6, z: 138, w: 12, d: 10, f: 2, name: 'Pithoi Storeroom', store: true },
    { x: -118, z: 192, w: 13, d: 11, f: 2, name: 'Your household', home: true },
    { x: 110, z: 292, w: 11, d: 8, f: 1, name: 'Boatshed', shed: true },
  ];
  TH.BUILDINGS = BUILDINGS;
  const NAMED = BUILDINGS.slice(), PLAN = TH.town.plan(NAMED, H, hash);
  BUILDINGS.push(...PLAN.houses);
  let town = null;
  function buildTown() {
    const kit = { hash, groundY, scene, leaves, jarGeo, matWall, matTrim, matLeaf };
    const stones = [0, 1, 2, 3, 4, 5].map(i => rockShard(1, ['#b6a488', '#9d8b72', '#c4b398', '#8c7d6a', '#ab987c', '#bfae90'][i], i * 7 + 3));
    kit.stone = i => stones[i];
    kit.bud = colorize(new THREE.OctahedronGeometry(1, 0), '#8a2f3a');
    kit.lime = place(colorize(new THREE.CircleGeometry(0.34, 12), '#f8f5ec'), 0, 0, 0, -Math.PI / 2, 0, 0);
    { const prof = [[0.55, 0], [0.56, 0.25], [0.48, 0.5], [0.3, 0.68], [0.1, 0.74]].map(q => new THREE.Vector2(q[0], q[1]));
      kit.oven = merge([colorize(new THREE.LatheGeometry(prof, 14), '#b98a62'), place(colorize(new THREE.CircleGeometry(0.17, 10), '#20140d'), 0, 0.2, 0.565)]); }
    { const h = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.12 + 0.75 * hash(i, 3); h.push(place(rockShard(0.28 + 0.14 * hash(i, 5), '#cfcabd', i), Math.cos(a) * q, 0.12, Math.sin(a) * q * 0.7, i, i * 2, 0)); } h.push(place(blob(0.8, 1, '#c6c0b2', '#d8d3c6', 0.2, 4), 0, 0, 0, 0, 0, 0, 1, 0.55, 0.9)); kit.heap = merge(h); }
    town = TH.houses.build(kit, PLAN, NAMED);
    town.props.forEach(q => stageProps.push(q));
    colliders.push({ x: -13.2, z: 214, hw: 1.1, hd: 1.1 });
    PLAN.houses.concat(NAMED).forEach(b => colliders.push({ x: b.x, z: b.z, hw: b.w / 2 + 0.22, hd: b.d / 2 + 0.22 }));
    NAMED.forEach(b => addInteract({ kind: 'building', id: b.name, x: b.door.x, y: b.y + 1.3, z: b.door.z - 0.4, r: 1.1, label: b.name, data: b }));
  }
  /** An angular piece of broken stone: flat faces, no rounding. */
  function rockShard(r, col, seed) {
    const g = new THREE.IcosahedronGeometry(r, 0).toNonIndexed(), P = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const k = 0.62 + 0.75 * hash(Math.round(v.x / r * 9) + seed, Math.round(v.y / r * 9) * 3 + Math.round(v.z / r * 9)); v.multiplyScalar(k); P.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return colorize(g, col);
  }

  // ----- vegetation (instanced) -----
  function instanced(geo, list, mat, cell) {
    const groups = new Map();
    list.forEach(p => { const k = Math.floor(p.x / (cell || 90)) + ',' + Math.floor(p.z / (cell || 90)); (groups.get(k) || groups.set(k, []).get(k)).push(p); });
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const q = new THREE.Quaternion(), e = new THREE.Euler(), own = geo.boundingSphere.radius + geo.boundingSphere.center.length();
    groups.forEach(items => {
      const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (geo.index) g.setIndex(geo.index);
      const box = new THREE.Box3(); let big = 1; items.forEach(p => { box.expandByPoint(new THREE.Vector3(p.x, p.y, p.z)); big = Math.max(big, p.s, p.sy || 0); });
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += own * big;
      const m = new THREE.InstancedMesh(g, mat || matVC, items.length); m.frustumCulled = true;
      items.forEach((p, i) => { e.set(p.rx || 0, p.ry || 0, p.rz || 0); q.setFromEuler(e); M.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.s, p.sy || p.s, p.s)); m.setMatrixAt(i, M); if (p.c) m.setColorAt(i, p.c); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      scene.add(m);
    });
  }
  function scatter(n, fx, seed, test) {
    const out = []; let s = seed;
    for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
      s = (s * 9301 + 49297) % 233280; const r1 = s / 233280; s = (s * 9301 + 49297) % 233280; const r2 = s / 233280;
      const p = fx(r1, r2); if (Math.hypot(p.x + 32, p.z - 96) > 11 && (!test || test(p.x, p.z))) { p.y = groundY(p.x, p.z); out.push(p); i++; }
    }
    return out;
  }
  const inTown = (x, z) => PLAN.paved.some(r => x > r[0] - 1.5 && x < r[1] + 1.5 && z > r[2] - 1.5 && z < r[3] + 1.5);
  const freeOf = (x, z, pad) => !colliders.some(c => Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad);
  const land = (x, z, min) => H(x, z) > (min || 2.5);

  /** Small leaf sprays all over the crown, so that a tree does not look like a cloud. crowns = [x, y, z, r, flatness] */
  function leaves(crowns, n, size, col, tip, seed) {
    const pos = [], c = [], A = new THREE.Color(col), B = new THREE.Color(tip), t = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const [cx, cy, cz, q, fl] = crowns[i % crowns.length], a = hash(i, seed) * 6.283, v = hash(seed, i) * 1.75 - 0.75, w = Math.sqrt(1 - Math.min(1, v * v)), d = [Math.cos(a) * w, v, Math.sin(a) * w], p = [cx + d[0] * q * 0.96, cy + d[1] * q * fl * 0.96, cz + d[2] * q * 0.96];
      const T = new THREE.Vector3(hash(i, 5) - 0.5, 0.35 + hash(i, 6) * 0.5, hash(i, 7) - 0.5).add(new THREE.Vector3(...d).multiplyScalar(0.7)).normalize(), S = new THREE.Vector3(...d).cross(T).normalize(), L = size * (0.7 + 0.7 * hash(i, 8));
      t.copy(A).lerp(B, hash(i, 9) * 0.7 + 0.3 * sat(v)); const pt = (l, m) => [p[0] + T.x * L * l + S.x * L * m, p[1] + T.y * L * l + S.y * L * m, p[2] + T.z * L * l + S.z * L * m];
      const a0 = pt(-0.2, 0), b0 = pt(0.35, 0.24), c0 = pt(1, 0), d0 = pt(0.35, -0.24); [a0, b0, c0, a0, c0, d0, a0, c0, b0, a0, d0, c0].forEach(k => { pos.push(...k); c.push(t.r, t.g, t.b); });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  }
  function oliveGeo() {
    const parts = [];
    parts.push(tube([[0, -0.3, 0], [0.25, 0.9, 0.1], [-0.15, 1.8, -0.1], [0.2, 2.6, 0.15]], 0.32, '#6e5a48', 0.16));
    parts.push(tube([[0.1, 2.0, 0], [0.9, 2.6, 0.3], [1.5, 3.0, 0.5]], 0.12, '#6e5a48', 0.05));
    parts.push(tube([[0, 2.2, 0], [-0.8, 2.8, -0.4], [-1.4, 3.1, -0.3]], 0.12, '#6e5a48', 0.05));
    const cr = [[0.2, 3.35, 0, 1.25, 0.7], [1.45, 3.1, 0.5, 0.85, 0.75], [-1.35, 3.2, -0.3, 0.9, 0.75], [0.35, 3.95, -0.7, 0.85, 0.75], [-0.5, 3.8, 0.8, 0.8, 0.8], [0.9, 3.6, 1.0, 0.7, 0.8], [-0.7, 3.1, -1.1, 0.7, 0.8]];
    cr.forEach(([x, y, z, q, fl], i) => parts.push(place(blob(q * 0.85, 1, '#5f6e4a', '#8d9b78', 0.5, i * 5), x, y, z, 0, 0, 0, 1, fl, 1)));
    parts.push(leaves(cr, 420, 0.36, '#65734b', '#b3bb98', 3));
    return merge(parts);
  }
  function oakGeo() {
    const parts = [tube([[0, -0.3, 0], [0.1, 1.6, 0.05], [-0.05, 3.2, 0]], 0.38, '#5a4636', 0.2)];
    const cr = [[0, 4.4, 0, 2.0, 0.8], [1.7, 3.9, 0.4, 1.35, 0.8], [-1.6, 4.0, -0.5, 1.45, 0.8], [0.2, 5.4, -0.4, 1.3, 0.8], [0.4, 4.0, 1.5, 1.2, 0.8]];
    cr.forEach(([x, y, z, q, fl], i) => parts.push(place(blob(q * 0.9, 1, '#43582f', '#6d8245', 0.48, 20 + i), x, y, z, 0, 0, 0, 1, fl, 1)));
    parts.push(leaves(cr, 380, 0.5, '#4c6634', '#8b9c58', 8));
    return merge(parts);
  }
  function myrtleGeo() {
    const parts = [];
    const cr = [[0, 0.5, 0, 0.62, 1], [0.55, 0.4, 0.2, 0.45, 1], [-0.5, 0.45, -0.2, 0.5, 1], [0.1, 0.9, 0.1, 0.42, 1]];
    cr.forEach(([x, y, z, q], i) => parts.push(place(blob(q, 1, '#34492b', '#587341', 0.4, 40 + i), x, y, z)));
    parts.push(leaves(cr, 150, 0.2, '#3f5a33', '#7f9a58', 5));
    return merge(parts);
  }
  function bladeGeo(h, w, bend, col, colTip) {
    const seg = 6, pos = [], c = [], a = new THREE.Color(col), b = new THREE.Color(colTip || col);
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg, y0 = t0 * h, y1 = t1 * h, x0 = bend * t0 * t0, x1 = bend * t1 * t1, w0 = w * (1 - t0), w1 = w * (1 - t1);
      const q = [[x0, y0, -w0], [x0, y0, w0], [x1, y1, w1], [x0, y0, -w0], [x1, y1, w1], [x1, y1, -w1]];
      q.forEach(v => { pos.push(v[0], v[1], v[2]); const cc = a.clone().lerp(b, v[1] / h); c.push(cc.r, cc.g, cc.b); });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  }
  function barleyGeo() {
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, r = 0.08 + 0.05 * (i % 2), h = 0.85 + 0.12 * hash(i, 2);
      parts.push(place(bladeGeo(h, 0.012, 0.18, '#a08a3a', '#d8c070'), Math.cos(a) * r, 0, Math.sin(a) * r, 0, -a, 0));
      const ear = place(blob(0.05, 0, '#d9c27a', '#efe0a0', 0.15, i), Math.cos(a) * (r + 0.17), h, Math.sin(a) * (r + 0.17), 0, -a, -0.4, 0.8, 2.4, 0.8);
      parts.push(ear);
      parts.push(place(bladeGeo(0.18, 0.004, 0.05, '#e6d79a', '#f3ead0'), Math.cos(a) * (r + 0.21), h + 0.08, Math.sin(a) * (r + 0.21), 0, -a, 0));
    }
    for (let i = 0; i < 4; i++) parts.push(place(bladeGeo(0.45, 0.025, 0.25, '#8d8a3c', '#b8ae5a'), 0, 0, 0, 0, i * 1.6, 0));
    return merge(parts);
  }
  function lathyrusGeo() {
    const parts = [place(blob(0.32, 1, '#4f7a3a', '#77a052', 0.4, 7), 0, 0.2, 0, 0, 0, 0, 1, 0.6, 1)];
    for (let i = 0; i < 6; i++) parts.push(place(blob(0.04, 1, i % 2 ? '#a3354a' : '#7b4f9a', '#d07090', 0.1, i), Math.cos(i) * 0.25, 0.36, Math.sin(i) * 0.25));
    return merge(parts);
  }
  function vineGeo() {
    const parts = [tube([[0, 0, 0], [0.2, 0.4, 0.1], [0.5, 0.6, 0.3], [0.9, 0.65, 0.2]], 0.06, '#5b4332', 0.03)];
    [[0.3, 0.75, 0.2, 0.45], [0.8, 0.8, 0.3, 0.4], [0.0, 0.6, -0.2, 0.4]].forEach(([x, y, z, r], i) => parts.push(place(blob(r, 1, '#3f6a2f', '#79a04a', 0.35, 60 + i), x, y, z, 0, 0, 0, 1, 0.6, 1)));
    [[0.5, 0.45, 0.35], [0.1, 0.4, 0.1]].forEach(([x, y, z], i) => { for (let k = 0; k < 6; k++) parts.push(place(blob(0.04, 1, '#4a2a52', '#6a3a70', 0.05, k + i), x + (k % 2) * 0.05, y - Math.floor(k / 2) * 0.05, z)); });
    return merge(parts);
  }
  function crocusLeavesGeo() {
    const parts = [];
    for (let i = 0; i < 9; i++) parts.push(place(bladeGeo(0.22 + 0.06 * hash(i, 4), 0.006, 0.08, '#2f5a2a', '#5f8a4a'), 0, 0, 0, 0, i * 0.7, 0));
    return merge(parts);
  }
  function lilyGeo() {
    const parts = [tube([[0, 0, 0], [0.02, 0.4, 0], [-0.02, 0.8, 0.01], [0, 1.0, 0]], 0.012, '#4a6a32')];
    for (let i = 0; i < 6; i++) parts.push(place(bladeGeo(0.16, 0.012, 0.06, '#4a6a32', '#6a8a42'), 0, 0.15 + i * 0.1, 0, 0, i * 2.1, -0.9));
    const prof = []; for (let k = 0; k <= 12; k++) { const t = k / 12; prof.push(new THREE.Vector2(0.008 + 0.075 * Math.pow(t, 2.2), t * 0.13 - 0.045 * Math.pow(t, 7))); }   // petals curling back, all from the tip of the stem
    for (const [ry, rz] of [[0, 0.95], [0, 0.05], [0, -0.95]]) parts.push(place(colorize(new THREE.LatheGeometry(prof, 12), '#b83a2a'), 0, 0.995, 0, 0, ry, rz));
    return merge(parts);
  }
  function reedGeo() {   // common reed: a slender stem, arching leaves and a loose, feathery head that leans one way
    const parts = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, q = 0.1 + 0.11 * Math.sqrt(i), h = 1.5 + 0.9 * hash(i, 9), b = 0.16 + 0.12 * hash(i, 4), cx = Math.cos(a), cz = -Math.sin(a), x = cx * q, z = cz * q, on = t => [x + cx * b * t * t, h * t, z + cz * b * t * t];
      parts.push(tube([on(0), on(0.35), on(0.7), on(1)], 0.011, '#8c9450', 0.004));
      for (let k = 0; k < 4; k++) { const p = on(0.22 + k * 0.17); parts.push(place(bladeGeo(0.62 - k * 0.06, 0.021, 0.42, '#6d8442', '#a9ae62'), p[0], p[1], p[2], 0, a + k * 2.6, 0)); }
      const tip = on(1); for (let k = 0; k < 11; k++) { const t = k / 11, p = on(0.86 + 0.14 * t); parts.push(place(bladeGeo(0.24 * (1 - 0.55 * t), 0.011, 0.13, '#8d7358', '#c9b591'), p[0], p[1], p[2], 0, a + (k - 5) * 0.42, 0)); }
      parts.push(place(bladeGeo(0.2, 0.012, 0.1, '#8d7358', '#c9b591'), tip[0], tip[1], tip[2], 0, a, 0));
    }
    return merge(parts);
  }
  function rockGeo(seed) { return blob(1, 2, '#ffffff', '#cfc6bc', 0.38, seed); }
  // Trees and shrubs whose wood, seeds or pollen are reported from Akrotiri (see the guide).
  function figGeo() {
    const parts = [tube([[0, -0.3, 0], [0.25, 0.7, 0.05], [0.7, 1.7, 0.2], [1.2, 2.5, 0.3]], 0.17, '#9b9186', 0.06), tube([[0, -0.3, 0], [-0.2, 0.8, -0.1], [-0.7, 1.6, -0.5], [-1.1, 2.4, -0.7]], 0.15, '#948a7e', 0.05), tube([[0, 0.3, 0], [-0.1, 1.4, 0.5], [0.1, 2.6, 0.9]], 0.11, '#9b9186', 0.04)];
    const cr = [[1.15, 2.7, 0.3, 0.9, 0.7], [-1.1, 2.6, -0.7, 0.95, 0.7], [0.1, 2.9, 0.9, 0.85, 0.7], [0.1, 3.2, -0.1, 1.15, 0.7], [-0.6, 2.3, 0.4, 0.65, 0.8], [0.8, 2.2, -0.6, 0.7, 0.8]];
    cr.forEach(([x, y, z, q, fl], i) => parts.push(place(blob(q * 0.6, 1, '#3a5a24', '#587a30', 0.5, 80 + i), x, y, z, 0, 0, 0, 1, fl, 1)));
    parts.push(leaves(cr, 330, 0.46, '#48702a', '#93b046', 13));
    return merge(parts);
  }
  function pomGeo() {
    const parts = []; for (const [x, z] of [[0.35, 0.1], [-0.3, 0.2], [0, -0.35]]) parts.push(tube([[0, -0.2, 0], [x * 0.5, 0.8, z * 0.5], [x * 1.6, 1.7, z * 1.6]], 0.08, '#7a5c46', 0.03));
    const cr = [[0, 1.9, 0, 0.95, 0.85], [0.65, 1.6, 0.25, 0.6, 0.9], [-0.55, 1.6, 0.3, 0.65, 0.9], [0.05, 1.5, -0.65, 0.6, 0.9]];
    cr.forEach(([x, y, z, q, fl], i) => parts.push(place(blob(q * 0.55, 1, '#3c5826', '#627f32', 0.5, 90 + i), x, y, z, 0, 0, 0, 1, fl, 1)));
    parts.push(leaves(cr, 300, 0.22, '#4a6c2a', '#9db44e', 17));
    for (let i = 0; i < 14; i++) { const [cx, cy, cz, q] = cr[i % 4], a = hash(i, 71) * 6.3, x = cx + Math.cos(a) * q * 0.92, y = cy - 0.35 + 0.6 * hash(i, 72), z = cz + Math.sin(a) * q * 0.92; parts.push(place(blob(0.085, 1, '#a8261e', '#d8542e', 0.05, i), x, y, z), place(colorize(new THREE.ConeGeometry(0.035, 0.06, 5), '#a8261e'), x, y - 0.1, z, Math.PI, 0, 0)); }
    return merge(parts);
  }
  function almondGeo() {
    const parts = [tube([[0, -0.3, 0], [0.12, 1.0, 0.05], [-0.05, 2.0, 0]], 0.17, '#5c4436', 0.08), tube([[0, 1.6, 0], [0.7, 2.4, 0.2], [1.2, 3.0, 0.3]], 0.08, '#5c4436', 0.02), tube([[0, 1.7, 0], [-0.6, 2.5, -0.3], [-1.1, 3.1, -0.4]], 0.08, '#5c4436', 0.02), tube([[-0.05, 2.0, 0], [0.1, 2.9, -0.2], [0, 3.6, -0.1]], 0.07, '#5c4436', 0.02)];
    const cr = [[1.1, 3.0, 0.3, 0.75, 0.8], [-1.0, 3.05, -0.4, 0.8, 0.8], [0, 3.6, -0.1, 0.85, 0.8], [0.2, 2.8, 0.7, 0.65, 0.8]];
    parts.push(leaves(cr, 380, 0.24, '#667f36', '#b4c268', 19));
    return merge(parts);
  }
  function tamariskGeo() {
    const parts = []; for (const [x, z] of [[0.5, 0.2], [-0.45, 0.3], [0.05, -0.5]]) parts.push(tube([[0, -0.2, 0], [x * 0.4, 1.0, z * 0.4], [x * 1.5, 2.3, z * 1.5]], 0.11, '#6e4a3c', 0.035));
    const cr = [[0.8, 2.6, 0.3, 0.9, 1], [-0.7, 2.5, 0.45, 0.95, 1], [0.05, 2.7, -0.8, 0.9, 1], [0, 3.2, 0, 1.0, 0.9], [0.2, 2.0, 0.7, 0.7, 1]];
    parts.push(leaves(cr, 620, 0.2, '#758a6a', '#bcc3a4', 27));
    for (let i = 0; i < 46; i++) { const [cx, cy, cz, q] = cr[i % cr.length], a = hash(i, 5) * 6.3, x = cx + Math.cos(a) * q * 0.8, z = cz + Math.sin(a) * q * 0.8, y = cy + 0.3 * hash(i, 6); parts.push(tube([[x, y, z], [x + Math.cos(a) * 0.3, y + 0.05, z + Math.sin(a) * 0.3], [x + Math.cos(a) * 0.45, y - 0.45, z + Math.sin(a) * 0.45]], 0.014, i % 5 === 0 ? '#c99a9a' : '#8ea07c', 0.006)); }
    return merge(parts);
  }
  function pineGeo() {
    const parts = [tube([[0, -0.3, 0], [0.35, 1.8, 0], [0.5, 3.6, 0.1], [0.4, 5.0, 0.1]], 0.27, '#6a4634', 0.12), tube([[0.5, 3.6, 0.1], [-0.6, 4.5, -0.2], [-1.4, 4.9, -0.3]], 0.09, '#6a4634', 0.03), tube([[0.45, 4.0, 0.1], [1.4, 4.8, 0.4], [2.0, 5.1, 0.5]], 0.09, '#6a4634', 0.03)];
    const cr = [[0.4, 5.5, 0.1, 1.6, 0.5], [-1.4, 5.1, -0.3, 1.1, 0.5], [2.0, 5.3, 0.5, 1.15, 0.5], [0.3, 5.3, -1.3, 1.1, 0.5], [0.5, 5.25, 1.4, 1.0, 0.5]];
    cr.forEach(([x, y, z, q, fl], i) => parts.push(place(blob(q * 0.8, 2, '#2c4527', '#4d6a32', 0.5, 95 + i), x, y, z, 0, 0, 0, 1, fl, 1)));
    parts.push(leaves(cr, 380, 0.34, '#36542c', '#7d9446', 37));
    return merge(parts);
  }
  function phryganaGeo(col, tip, flower, seed) {   // the low, round, thorny shrubs of dry Greek hillsides
    const cr = [[0, 0.22, 0, 0.45, 0.65], [0.32, 0.16, 0.12, 0.3, 0.7], [-0.28, 0.17, -0.15, 0.32, 0.7]];
    const parts = [place(blob(0.34, 1, col, col, 0.45, seed), 0, 0.16, 0, 0, 0, 0, 1.2, 0.6, 1.1), leaves(cr, 70, 0.16, col, tip, seed)];
    if (flower) for (let i = 0; i < 16; i++) { const a = hash(i, seed) * 6.3, q = 0.45 * Math.sqrt(hash(seed, i)); parts.push(place(colorize(new THREE.OctahedronGeometry(0.028, 0), flower), Math.cos(a) * q, 0.44 - q * 0.3, Math.sin(a) * q)); }
    return merge(parts);
  }
  function tuftGeo() {
    const parts = []; for (let i = 0; i < 11; i++) { const a = i * 2.4; parts.push(place(bladeGeo(0.3 + 0.22 * hash(i, 8), 0.012, 0.14, '#a08c50', '#ddc98a'), Math.cos(a) * 0.05 * (i % 3), 0, Math.sin(a) * 0.05 * (i % 4), 0, a, 0)); }
    return merge(parts);
  }
  function buildGreenery() {
    const free = pad => (x, z) => land(x, z, 2.2) && !inTown(x, z) && !inField(x, z) && freeOf(x, z, pad) && Math.hypot(x - SPRING.x, z - SPRING.z) > 9 && Math.hypot(x - 128, z - 300) > 6;
    const ring = (n, seed, rx, rz, pad) => scatter(n, (a, b) => ({ x: -30 + (a - 0.5) * rx, z: 190 + (b - 0.5) * rz, ry: a * 11, s: 0.75 + 0.45 * hash(a * 91, b * 37) }), seed, free(pad));
    const figs = ring(46, 71, 380, 260, 2.2), poms = ring(42, 73, 360, 240, 1.4), alm = ring(60, 79, 460, 330, 2), ol = ring(110, 83, 440, 320, 2.2);
    town.trees.forEach(t => { const p = { x: t.x, y: groundY(t.x, t.z), z: t.z, ry: t.x, s: t.s }; (t.kind === 'fig' ? figs : poms).unshift(p); });
    figs.push({ x: SPRING.x - 7, y: groundY(SPRING.x - 7, SPRING.z - 5), z: SPRING.z - 5, ry: 1, s: 1.2 });
    const tam = scatter(46, (a, b) => ({ x: -260 + a * 560, z: 288 + b * 52, ry: a * 8, s: 0.7 + b * 0.5 }), 89, (x, z) => land(x, z, 0.8) && H(x, z) < 4 && freeOf(x, z, 3) && !(x > 98 && x < 195));
    const pines = scatter(70, (a, b) => ({ x: -520 + a * 1000, z: -380 + b * 520, ry: a * 6, s: 0.8 + b * 0.6 }), 97, (x, z) => land(x, z, 8) && !inTown(x, z) && !inField(x, z) && freeOf(x, z, 5) && Math.hypot(x + 32, z - 96) > 30);
    instanced(figGeo(), figs); instanced(pomGeo(), poms); instanced(almondGeo(), alm); instanced(tamariskGeo(), tam); instanced(pineGeo(), pines); instanced(oliveGeo(), ol);
    const study = (list, id, label, y, r, n) => list.slice(0, n).forEach(p => addInteract({ kind: 'plant', id, x: p.x, y: p.y + y * p.s, z: p.z, r, label }));
    study(figs, 'fig', 'Fig tree', 2.2, 1.6, 14); study(poms, 'pomegranate', 'Pomegranate', 1.4, 1.0, 14); study(alm, 'almond', 'Almond tree', 2.4, 1.4, 10); study(tam, 'tamarisk', 'Tamarisk', 1.8, 1.4, 10); study(pines, 'pine', 'Pine', 3.5, 2.2, 8); study(ol, 'olive', 'Olive tree', 1.6, 1.6, 8);
    // shrubs and dry grass everywhere outside the lanes
    const wild = (n, seed, x0, w, z0, d, s0) => scatter(n, (a, b) => ({ x: x0 + a * w, z: z0 + b * d, ry: a * 31, s: s0 * (0.6 + 0.9 * hash(a * 57, b * 13)) }), seed, (x, z) => land(x, z, 1.6) && !inTown(x, z) && !inField(x, z) && freeOf(x, z, 0.5) && Math.hypot(x - SPRING.x, z - SPRING.z) > 6);
    instanced(phryganaGeo('#6d7444', '#a9a86c', null, 3), wild(520, 101, -300, 540, -40, 350, 1.15), null, 70);
    instanced(phryganaGeo('#7d8468', '#c0c2a2', '#a878b8', 5), wild(330, 103, -260, 460, 20, 290, 1.0), null, 70);   // grey-leaved, flowering
    instanced(phryganaGeo('#59662f', '#98a048', '#e8c83a', 9), wild(260, 107, -280, 500, 0, 300, 1.2), null, 70);
    instanced(tuftGeo(), wild(1700, 109, -240, 420, 60, 270, 1.0), null, 60);
    // dry-stone terrace walls on the slopes above the town
    const stones = [];
    for (let r = 0; r < 9; r++) {
      const x0 = -230 + hash(r, 1) * 300, z0 = -30 + r * 17 + hash(r, 2) * 8, len = 30 + hash(r, 3) * 45;
      for (let i = 0; i < len / 0.55; i++) for (let l = 0; l < 2; l++) {
        const x = x0 + i * 0.55 + l * 0.27, z = z0 + Math.sin(x / 13 + r) * 2.6;
        if (!free(0.6)(x, z) || Math.abs(x + 31) < 4 || Math.abs(x + 61) < 8 || hash(x, l) < 0.06) continue;
        stones.push({ x, y: groundY(x, z) + 0.12 + l * 0.3, z, ry: hash(x, z) * 6, s: 1, sy: 0.75 + 0.5 * hash(z, x) });
      }
    }
    instanced(rockShard(0.33, '#a89478', 5), stones, null, 70);
  }

  function buildVegetation() {
    TSEG = 7; TRAD = 6;
    // olive orchards north of the town and on the eastern terraces
    const olives = scatter(80, (a, b) => ({ x: -320 + a * 520, z: -10 + b * 150, ry: a * 7, s: 0.9 + b * 0.5 }), 11, (x, z) => land(x, z) && freeOf(x, z, 4) && !inTown(x, z) && !inField(x, z));
    olives.push(...scatter(26, (a, b) => ({ x: 120 + a * 230, z: 60 + b * 140, ry: b * 7, s: 0.9 + a * 0.4 }), 23, (x, z) => land(x, z, 4) && freeOf(x, z, 4) && !inTown(x, z) && !inField(x, z)));
    olives.forEach(p => { p.y -= 0.1; });
    instanced(oliveGeo(), olives);
    olives.slice(0, 14).forEach(p => addInteract({ kind: 'plant', id: 'olive', x: p.x, y: p.y + 1.6, z: p.z, r: 1.6, label: 'Olive tree' }));
    const oaks = scatter(36, (a, b) => ({ x: -500 + a * 900, z: -420 + b * 330, ry: a * 6, s: 0.9 + b * 0.5 }), 31, (x, z) => land(x, z, 10));
    instanced(oakGeo(), oaks);
    oaks.slice(0, 10).forEach(p => addInteract({ kind: 'plant', id: 'oak', x: p.x, y: p.y + 2.5, z: p.z, r: 2.2, label: 'Oak' }));
    const myrt = scatter(170, (a, b) => ({ x: -450 + a * 800, z: -300 + b * 580, ry: a * 9, s: 0.6 + b * 0.8 }), 41, (x, z) => land(x, z, 3) && freeOf(x, z, 3) && !inTown(x, z) && !inField(x, z));
    instanced(myrtleGeo(), myrt);
    myrt.slice(0, 16).forEach(p => addInteract({ kind: 'plant', id: 'myrtle', x: p.x, y: p.y + 0.6, z: p.z, r: 1.0, label: 'Myrtle' }));
    // fields
    FIELDS.forEach(f => {
      const pts = []; const geo = f.crop === 'barley' ? barleyGeo() : f.crop === 'lathyrus' ? lathyrusGeo() : vineGeo();
      const step = f.crop === 'barley' ? 1.5 : f.crop === 'lathyrus' ? 1.4 : 2.6;
      for (let x = f.x - f.w / 2; x < f.x + f.w / 2; x += step) for (let z = f.z - f.d / 2; z < f.z + f.d / 2; z += step) {
        const jx = x + (hash(x, z) - 0.5) * step * 0.8, jz = z + (hash(z, x) - 0.5) * step * 0.8;
        if (!land(jx, jz, 1.5)) continue;
        pts.push({ x: jx, y: groundY(jx, jz) - 0.02, z: jz, ry: hash(jx, jz) * 6.3, s: 0.85 + 0.3 * hash(jz, jx) });
      }
      instanced(geo, pts);
      addInteract({ kind: 'plant', id: f.crop, x: f.x, y: groundY(f.x, f.z) + 0.3, z: f.z, w: f.w, d: f.d, label: f.label });
    });
    // crocus clumps (leaves only: early summer), lilies and many-coloured rocks on the gully slopes
    const rockPts = scatter(220, (a, b) => ({ x: -260 + a * 420, z: -120 + b * 200, rx: a * 3, ry: b * 6, s: 0.5 + a * 1.6 }), 51, (x, z) => land(x, z, 3) && !inTown(x, z) && !inField(x, z) && freeOf(x, z, 2));
    const rc = ['#8e3f2e', '#c69a52', '#4a5060', '#5a4a44', '#9a7a62', '#3a3434'].map(c => new THREE.Color(c).lerp(new THREE.Color('#8d7f70'), 0.5));
    rockPts.forEach((p, i) => { p.c = rc[i % rc.length]; p.sy = p.s * 0.6; p.y -= p.s * 0.25; });
    instanced(rockGeo(3), rockPts, new THREE.MeshLambertMaterial({ vertexColors: true }));   // a material of its own: r128 shares the program and would drop the instance colours
    const croc = []; rockPts.slice(0, 90).forEach((p, i) => { for (let k = 0; k < 3; k++) { const x = p.x + Math.cos(i + k * 2) * (p.s + 0.6), z = p.z + Math.sin(i + k * 2) * (p.s + 0.6); croc.push({ x, y: groundY(x, z), z, ry: k, s: 1 + 0.3 * k }); } });
    instanced(crocusLeavesGeo(), croc);
    croc.filter((_, i) => i % 18 === 0).forEach(p => addInteract({ kind: 'plant', id: 'crocus', x: p.x, y: p.y + 0.2, z: p.z, r: 0.8, label: 'Crocus leaves' }));
    const lil = []; rockPts.slice(90, 150).forEach((p, i) => { for (let k = 0; k < 3; k++) { const x = p.x + Math.cos(k * 2.1) * (p.s * 0.8 + 0.4), z = p.z + Math.sin(k * 2.1) * (p.s * 0.8 + 0.4); lil.push({ x, y: groundY(x, z), z, ry: i + k, s: 0.9 + 0.2 * k }); } });
    instanced(lilyGeo(), lil);
    lil.filter((_, i) => i % 12 === 0).forEach(p => addInteract({ kind: 'plant', id: 'lily', x: p.x, y: p.y + 0.9, z: p.z, r: 0.8, label: 'Red lilies' }));
    // reeds round the spring
    const reeds = scatter(46, (a, b) => ({ x: SPRING.x - 11 + a * 22, z: SPRING.z - 7 + b * 20, ry: a * 6, s: 0.8 + b * 0.4 }), 61, (x, z) => Math.hypot(x - SPRING.x, z - SPRING.z) > 4.6 && !(z > SPRING.z && x - SPRING.x > -4 && x - SPRING.x < 3));   // the way to the water stays open
    instanced(reedGeo(), reeds);
    addInteract({ kind: 'plant', id: 'reed', x: reeds[0].x, y: reeds[0].y + 1.2, z: reeds[0].z, r: 1.2, label: 'Reeds' });
    buildGreenery(); TSEG = 18; TRAD = 0;
  }
  const FIELDS = [
    { crop: 'barley', x: -230, z: 60, w: 70, d: 44, label: 'Barley field' },
    { crop: 'barley', x: 150, z: 120, w: 60, d: 40, label: 'Barley field' },
    { crop: 'lathyrus', x: -150, z: 40, w: 36, d: 30, label: 'Vetchling (Lathyrus) plot' },
    { crop: 'vine', x: 60, z: 70, w: 48, d: 34, label: 'Vines' }
  ];
  const inField = (x, z) => FIELDS.some(f => Math.abs(x - f.x) < f.w / 2 + 2 && Math.abs(z - f.z) < f.d / 2 + 2);
  const SPRING = { x: -60, z: 60 };
  TH.SPRING = SPRING;

  function buildSpring() {
    const y = groundY(SPRING.x, SPRING.z), parts = [], gy = (x, z) => groundY(SPRING.x + x, SPRING.z + z) - y;
    // an outcrop of dark lava with moss where the water comes out
    [[0, 0.5, -3.3, 1.7, 1.5, 0.95, 1], [-2.0, 0.3, -2.9, 1.35, 1.2, 0.8, 1], [1.9, 0.25, -3.0, 1.45, 1.15, 0.75, 1], [3.3, 0.0, -2.3, 0.85, 1, 0.7, 1], [-3.2, 0.0, -2.0, 0.8, 1.1, 0.75, 1], [0.7, 1.3, -3.7, 1.15, 1.2, 0.8, 1]].forEach(([x, yy, z, q, a, b, c], i) =>
      parts.push(place(blob(q, 3, ['#5c4d45', '#66564b', '#54483f'][i % 3], ['#857563', '#7f7360', '#8f7d69'][i % 3], 0.62, 70 + i * 5), x, gy(x, z) + yy, z, 0, i * 1.3, 0, a, b, c)));
    for (let i = 0; i < 26; i++) { const a = Math.PI * (1.02 + 0.96 * hash(i, 13)), q = 2.6 + 1.6 * hash(i, 14), x = Math.cos(a) * q * 1.15, z = Math.sin(a) * q - 0.2, k = 0.22 + 0.45 * hash(i, 15); parts.push(place(blob(k, 2, ['#6a5a4e', '#574a42', '#7d6b5a'][i % 3], '#9a8872', 0.65, i * 7), x, gy(x, z) + k * 0.3 + 0.9 * hash(i, 16) * (q < 3.4 ? 1 : 0), z, hash(i, 17), i, 0, 1.2, 0.75, 0.9)); }   // smaller broken rocks
    for (let i = 0; i < 16; i++) { const a = -0.6 + hash(i, 6) * 1.2; parts.push(place(blob(0.2 + 0.16 * hash(i, 7), 2, '#4f6b34', '#86a052', 0.45, i), a * 1.6, 0.35 + 1.0 * hash(i, 8), -2.25 - 0.25 * hash(i, 9), 0, i, 0, 1.3, 0.35, 0.8)); }
    // a basin built of field stones, two courses high, with a gap in front where the water runs over
    for (let l = 0; l < 2; l++) for (let i = 0; i < 17; i++) {
      const a = (i + l * 0.5) / 17 * Math.PI * 2, h = hash(i, l + 20); if (Math.sin(a) > 0.93 && l) continue;
      parts.push(place(blob(0.34, 2, ['#7a6d5e', '#8b7d6b', '#695e52'][Math.floor(h * 3)], '#9d8f7b', 0.55, h * 50), Math.cos(a) * 1.85, -0.02 + l * 0.27, Math.sin(a) * 1.55, 0, -a, 0, 0.8 + 0.2 * h, 0.55, 1.15));
    }
    parts.push(place(slab(1.5, 0.75, 0.16, 0.18, '#a89a86', 0.06), 0, 1.02, -1.95, 0.16, 0, 0));   // the lip the water falls from
    for (let i = 0; i < 9; i++) { const x = -2.2 + (i % 5) * 1.08 + 0.2 * hash(i, 1), z = 2.35 + Math.floor(i / 5) * 0.85; if (Math.abs(x) < 0.45) continue; parts.push(place(slab(0.95, 0.72, 0.12, 0.24, ['#8d8880', '#a19a8d', '#7d7a75'][i % 3], 0.04), x, gy(x, z) - 0.03, z, 0, hash(i, 2) - 0.5, 0)); }
    for (const [x, z, q] of [[1.75, 2.0, 0.55], [2.25, 1.75, 0.45]]) parts.push(place(jarGeo('#c48a5a', '#7a3a2a'), x, gy(x, z) + 0.05, z, 0, 0, 0, q, q, q));   // water jars
    const m = new THREE.Mesh(merge(parts), matVC); m.position.set(SPRING.x, y, SPRING.z); scene.add(m);
    springWater = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshPhongMaterial({ color: '#4a8fa0', shininess: 90, transparent: true, opacity: 0.88 }));
    springWater.scale.set(1.8, 1.5, 1); springWater.rotation.x = -Math.PI / 2; springWater.position.set(SPRING.x, y + 0.3, SPRING.z); scene.add(springWater);
    const wet = new THREE.MeshPhongMaterial({ color: '#9fd0dc', transparent: true, opacity: 0.7, side: THREE.DoubleSide });
    const fall = []; for (const [x, w] of [[-0.13, 0.05], [0.02, 0.075], [0.16, 0.045]]) fall.push(tube([[x, 0, 0], [x * 1.05, -0.03, 0.18], [x * 1.1, -0.3, 0.32], [x * 1.2, -0.78, 0.38]], w, '#ffffff', w * 0.7));
    springTrickle = new THREE.Mesh(merge(fall), wet); springTrickle.position.set(SPRING.x, y + 1.14, SPRING.z - 1.68); scene.add(springTrickle);
    // the overflow: a small stream that winds away over the ground
    const sp = [], N = 44, mid = t => [0.55 * Math.sin(t * 5.2) * t + 1.2 * t * t, 1.45 + t * 9.5], wd = t => (0.13 + 0.05 * Math.sin(t * 23) + 0.05 * Math.sin(t * 9)) * (1 - 0.8 * t * t);
    for (let i = 0; i < N; i++) { const q = [i / N, (i + 1) / N].map(t => { const [x, z] = mid(t), w = wd(t); return [[x - w, gy(x - w, z) + 0.035, z], [x + w, gy(x + w, z) + 0.035, z]]; }); sp.push(...q[0][0], ...q[1][0], ...q[0][1], ...q[0][1], ...q[1][0], ...q[1][1]); }
    { // damp soil round the basin and along the stream, fading out into the dry ground, with pebbles in it
      const dp = [], dc = [], wet2 = new THREE.Color('#43351f'), put = (x, z, a) => { dp.push(x, gy(x, z) + 0.02, z); dc.push(a); };
      for (let i = 0; i < N; i++) for (let k = -4; k < 4; k++) { const P = (t, j) => { const [x, z] = mid(t), e = 1.15 * (1 - 0.6 * t) * (1 + 0.25 * Math.sin(t * 17 + j)); return [x + j / 4 * e, z, (1 - Math.pow(Math.abs(j) / 4, 1.5)) * (1 - t * t)]; }, A = P(i / N, k), B = P((i + 1) / N, k), C = P((i + 1) / N, k + 1), D = P(i / N, k + 1); [A, B, D, D, B, C].forEach(q => put(...q)); }
      for (let i = 0; i < 36; i++) for (let k = 0; k < 5; k++) { const P = (ii, j) => { const a = ii / 36 * Math.PI * 2, q = 1.5 + j * 0.42 * (1 + 0.3 * Math.sin(a * 3 + 1)); return [Math.cos(a) * q * 1.15, Math.sin(a) * q, 1 - j / 5]; }, A = P(i, k), B = P(i + 1, k), C = P(i + 1, k + 1), D = P(i, k + 1); [A, B, D, D, B, C].forEach(q => put(...q)); }
      const g = new THREE.BufferGeometry(), al = new Float32Array(dc.length * 4); dc.forEach((a, i) => { al[i * 4] = wet2.r; al[i * 4 + 1] = wet2.g; al[i * 4 + 2] = wet2.b; al[i * 4 + 3] = a * 0.92; });
      g.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); g.setAttribute('color', new THREE.BufferAttribute(al, 4)); g.computeVertexNormals();
      const m2 = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m2.position.set(SPRING.x, y, SPRING.z); scene.add(m2);
      const pb = []; for (let i = 0; i < 90; i++) { const t = hash(i, 41), [x, z] = mid(t), e = (hash(i, 42) - 0.5) * 1.1, q = 0.035 + 0.07 * hash(i, 43); pb.push(place(blob(q, 1, ['#6d6356', '#575047', '#7c6f5d'][i % 3], '#8b7f6d', 0.35, i), x + e, gy(x + e, z) + 0.02, z, 0, i, 0, 1.2, 0.6, 1)); }
      const m3 = new THREE.Mesh(merge(pb), matVC); m3.position.copy(m2.position); scene.add(m3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.computeVertexNormals();
    springStream = new THREE.Mesh(sg, new THREE.MeshPhongMaterial({ color: '#476f74', shininess: 60, transparent: true, opacity: 0.5, side: THREE.DoubleSide })); springStream.position.set(SPRING.x, y, SPRING.z); scene.add(springStream);
    addInteract({ kind: 'spring', id: 'spring', x: SPRING.x, y: y + 0.4, z: SPRING.z, r: 2.4, label: 'Spring' });
    colliders.push({ x: SPRING.x, z: SPRING.z, hw: 2.2, hd: 2.2 });
  }
  function setSpring(state) {   // state.flow 0..1, state.murk 0..1
    if (!springWater) return;
    const y = groundY(SPRING.x, SPRING.z);
    springWater.position.y = y + 0.3 - (1 - state.flow) * 0.24;
    springWater.material.color.set(new THREE.Color('#4a8fa0').lerp(new THREE.Color('#8a7a5a'), state.murk));
    springTrickle.scale.set(0.3 + 0.7 * state.flow, 1, 0.3 + 0.7 * state.flow); springTrickle.visible = state.flow > 0.08;
    springStream.visible = state.flow > 0.5; springStream.material.color.set(new THREE.Color('#476f74').lerp(new THREE.Color('#8a7a5a'), state.murk));
  }

  // ----- ships -----
  // long, slender hulls that rise at both ends, as in the Flotilla frieze of the West House
  const sheerAt = (u, rise) => rise * Math.pow(Math.abs(2 * u - 1), 2.7) * (u > 0.5 ? 1.18 : 1);
  const beamAt = (u, W) => W * Math.pow(Math.sin(Math.PI * Math.min(0.997, Math.max(0.003, u))), 0.62);
  function hullGeo(L, W, D, rise, col, band, inside) {
    const NU = 44, NV = 9, pos = [], cols = [], idx = [], a = new THREE.Color(col), b = new THREE.Color(band), k = new THREE.Color('#4a3a2e');
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, w = beamAt(u, W) + 0.03, d = D * Math.pow(Math.sin(Math.PI * Math.min(0.995, Math.max(0.005, u))), 0.5) + 0.05, sh = sheerAt(u, rise);
      for (let j = 0; j <= NV * 2; j++) {
        const th = (j / (NV * 2)) * Math.PI - Math.PI / 2; pos.push((u - 0.5) * L, -d * Math.pow(Math.cos(th), 0.8) + sh + 0.3, w * Math.sin(th));
        const v = Math.cos(th), c = v < 0.3 ? b : v > 0.93 ? k : a; cols.push(c.r, c.g, c.b);
      }
    }
    const row = NV * 2 + 1;
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV * 2; j++) { const p = i * row + j; idx.push(p, p + row, p + 1, p + 1, p + row, p + row + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
    const out = [g.toNonIndexed()];
    const deck = []; for (let i = 1; i < NU - 1; i++) { const q = [i / NU, (i + 1) / NU].map(u => [(u - 0.5) * L, sheerAt(u, rise) + 0.3 - inside * Math.sin(Math.PI * u), beamAt(u, W) * 0.93]); deck.push(q[0][0], q[0][1], q[0][2], q[1][0], q[1][1], q[1][2], q[0][0], q[0][1], -q[0][2], q[0][0], q[0][1], -q[0][2], q[1][0], q[1][1], q[1][2], q[1][0], q[1][1], -q[1][2]); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(deck, 3)); dg.computeVertexNormals(); out.push(colorize(dg, '#9c7a52'));
    for (const sd of [-1, 1]) { const p = []; for (let i = 0; i <= 22; i++) { const u = i / 22; p.push([(u - 0.5) * L, sheerAt(u, rise) + 0.31, sd * (beamAt(u, W) + 0.03)]); } out.push(tube(p, 0.05, '#6a4c34')); }   // the gunwale
    for (const u of [0, 1]) out.push(place(blob(0.1, 2, '#6a4c34', '#7d5a3c', 0, 1), (u - 0.5) * L, sheerAt(u, rise) + 0.3, 0, 0, 0, 0, 1.1, 1, 0.8));
    return out;
  }
  function ship(i) {
    const g = new THREE.Group(), L = 18, W = 1.55, D = 1.1, rise = 2.5, wood = '#6a4c34', hull = ['#efe7d6', '#e3cfa4', '#d9dfe0'][i % 3], band = ['#a8432e', '#2f5d86', '#b07a2c'][i % 3];
    const parts = hullGeo(L, W, D, rise, hull, band, 0.28), yAt = u => sheerAt(u, rise) + 0.3;
    for (const sd of [-1, 1]) for (let k = 0; k < 17; k++) { const u = 0.14 + k * 0.045; parts.push(place(blob(0.13, 2, k % 2 ? '#c89a44' : '#f3ead6', k % 2 ? '#c89a44' : '#f3ead6', 0, 1), (u - 0.5) * L, yAt(u) - 0.17, sd * (beamAt(u, W) + 0.02), 0, 0, 0, 1, 1, 0.22)); }   // rosettes along the painted strake
    parts.push(tube([[L / 2 - 0.1, yAt(1) - 0.05, 0], [L / 2 + 0.9, yAt(1) + 0.75, 0], [L / 2 + 2.0, yAt(1) + 1.9, 0]], 0.07, wood, 0.02));   // the long bow pole with an ornament
    parts.push(place(blob(0.2, 3, '#d9a23a', '#efc766', 0.05, 2), L / 2 + 2.05, yAt(1) + 1.98, 0, 0, 0, 0.8, 1.3, 0.6, 0.6));
    // the stern cabin: a light frame hung with hides
    const cx = -L / 2 + 2.7, cy = yAt(0.15) - 0.25;
    for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.6]) parts.push(tube([[cx + x, cy - 0.4, z], [cx + x, cy + 0.5, z], [cx + x, cy + 1.55, z * 0.95]], 0.045, wood));
    for (const [w, d, x, z] of [[1.5, 0.05, 0, 0.6], [1.5, 0.05, 0, -0.6], [0.05, 1.2, -0.75, 0]]) { parts.push(place(slab(w, d, 1.0, 0.02, '#e9dcc0', 0.02), cx + x, cy + 0.15, z)); for (let k = 0; k < 7; k++) parts.push(place(blob(0.13, 1, '#5a3c2a', '#7a5238', 0.4, k + i * 9), cx + x + (w > d ? -0.6 + (k % 4) * 0.4 : 0), cy + 0.38 + (k % 3) * 0.28, z + (d > w ? -0.45 + (k % 4) * 0.3 : 0), 0, 0, 0, w > d ? 1 : 0.35, 0.75, d > w ? 1 : 0.35)); }
    // a cloth awning amidships
    const aw = new THREE.PlaneGeometry(6.4, 2.3, 24, 8), ap = aw.attributes.position; for (let k = 0; k < ap.count; k++) { const x = ap.getX(k), y = ap.getY(k); ap.setZ(k, 0.24 * Math.cos(y / 2.3 * Math.PI) - 0.1 * Math.pow(Math.sin(x / 6.4 * Math.PI * 4), 2)); } aw.rotateX(-Math.PI / 2); aw.computeVertexNormals();
    { const c = colorize(aw, '#f1e6cc'), P = c.attributes.position, C = c.attributes.color, t = new THREE.Color(band).lerp(new THREE.Color('#f1e6cc'), 0.25); for (let k = 0; k < P.count; k += 3) { const m = (P.getX(k) + P.getX(k + 1) + P.getX(k + 2)) / 3; if (Math.floor((m + 3.2) / 0.533) % 3 === 1) for (let n = 0; n < 3; n++) C.setXYZ(k + n, t.r, t.g, t.b); } parts.push(place(c, 0.6, 2.05, 0)); }
    for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) parts.push(tube([[-2.6 + k * 1.6, 0.1, sd * 1.1], [-2.6 + k * 1.6, 1.1, sd * 1.12], [-2.6 + k * 1.6, 2.06, sd * 1.12]], 0.035, wood));
    // mast, stays, the furled sail on its yard; the steering oar and paddles laid along the side
    const mast = 6.6, my = 0.1; parts.push(tube([[0.6, my, 0], [0.6, mast / 2, 0], [0.6, mast, 0]], 0.11, wood, 0.07));
    for (const [x, y] of [[L / 2 - 0.5, yAt(0.97)], [-L / 2 + 0.5, yAt(0.03)]]) parts.push(tube([[0.6, mast - 0.15, 0], [(0.6 + x) / 2, (mast + y) / 2 - 0.35, 0], [x, y, 0]], 0.018, '#c9b48a'));
    if (i === 0) for (const e of [L / 2 - 0.5, -L / 2 + 0.5]) for (let k = 1; k < 13; k++) { const t = k / 13, x = 0.6 + (e - 0.6) * t, y = (1 - t) * (mast - 0.15) + t * yAt(0.97) - 1.4 * t * (1 - t); parts.push(place(blob(0.09, 1, ['#c94f3a', '#e0b04a', '#4d7fa3'][k % 3], '#efe4cc', 0.2, k), x, y - 0.1, 0, 0, 0, 0, 0.8, 1.5, 0.8)); }   // garlands on the flagship
    parts.push(tube([[-L / 2 + 1.6, yAt(0.08) + 0.9, 1.0], [-L / 2 + 0.9, yAt(0.06) - 0.5, 1.4], [-L / 2 + 0.2, -0.9, 1.8]], 0.05, wood)); parts.push(place(slab(0.32, 0.05, 1.3, 0.1, '#8a6442', 0.02), -L / 2 + 0.2, -1.3, 1.82, 0.25, 0, -0.4));
    for (let k = 0; k < 8; k++) parts.push(tube([[-3.2 + k * 0.15, 0.25 + (k % 3) * 0.05, -0.9 + k * 0.05], [-1, 0.28 + (k % 3) * 0.05, -0.92 + k * 0.05], [0.4 + k * 0.1, 0.25 + (k % 3) * 0.05, -0.9 + k * 0.05]], 0.025, '#a07a50'));
    g.add(new THREE.Mesh(merge(parts), matVCDouble));
    const yard = (y, z) => tube([[0.75, y, -3.6], [0.75, y + 0.12, 0], [0.75, y, 3.6]].map(p => [p[0] + (z || 0), p[1], p[2]]), 0.06, wood);
    const roll = []; for (let k = 0; k < 11; k++) { const z = -3.2 + k * 0.64; roll.push(place(blob(0.24, 2, '#efe4c8', '#fbf4e2', 0.2, k + i * 3), 0.8, 5.72, z, 0, 0, 0, 0.75, 0.8, 1.7)); }
    const furled = new THREE.Mesh(merge([yard(5.95), ...roll]), matVCDouble);
    const sg = new THREE.PlaneGeometry(7, 4.0, 20, 12), sp = sg.attributes.position; for (let k = 0; k < sp.count; k++) { const x = sp.getX(k), y = sp.getY(k); sp.setZ(k, 1.0 * Math.cos(x / 7 * Math.PI) * Math.cos(y / 4 * Math.PI * 0.85)); } sg.computeVertexNormals();
    const spread = new THREE.Mesh(merge([yard(6.3), place(colorize(sg, '#f1e8d2'), 0.8, 4.3, 0, 0, Math.PI / 2, 0)]), matVCDouble); spread.visible = false; g.add(furled, spread); g.userData = { furled, spread };
    return g;
  }
  function smallBoat(i) {
    const L = 5.6, W = 0.72, D = 0.5, rise = 0.85, parts = hullGeo(L, W, D, rise, ['#d8c39a', '#cdb68e', '#e2d6bd'][i % 3], ['#8a4a34', '#3f6f8f', '#6f7c3f'][i % 3], 0.3);
    for (const u of [0.3, 0.5, 0.7]) parts.push(place(slab(0.28, beamAt(u, W) * 1.9, 0.06, 0.04, '#8a6442', 0.02), (u - 0.5) * L, sheerAt(u, rise) + 0.2, 0));
    for (const sd of [-0.18, 0.12]) { parts.push(tube([[-1.6, 0.36, sd], [0, 0.34, sd * 1.4], [1.3, 0.4, sd]], 0.022, '#a07a50')); parts.push(place(slab(0.5, 0.16, 0.03, 0.06, '#a07a50', 0.01), 1.5, 0.4, sd)); }
    return new THREE.Mesh(merge(parts), matVCDouble);
  }
  const shoreZ = (x, h) => { let z = 230; while (z < 400 && drawnH(x, z) > h) z += 0.25; return z; };
  function buildHarbour() {
    // the big ships ride at anchor, broadside to the beach; they turn out to sea when they leave
    [[163, 24, 0.1], [190, 50, -0.16], [138, 68, 0.22]].forEach(([x, off, r], i) => { const s = ship(i), z = shoreZ(x, 0) + off; s.position.set(x, -0.2, z); s.rotation.y = r; scene.add(s); anim.ships.push({ m: s, x, z, r: s.rotation.y, gone: 0 }); });
    // small boats drawn up on the sand
    [[147, 1.5, 0.12], [152.5, 2.3, -0.08], [172, 1.8, 0.2]].forEach(([x, h, r], i) => {
      const z = shoreZ(x, 0.7), b = smallBoat(i), a = groundY(x, z - 2), c = groundY(x, z + 2); b.rotation.order = 'YXZ'; b.rotation.set(i % 2 ? 0.16 : -0.14, r - Math.PI / 2, Math.atan2(c - a, 4)); b.position.set(x, (a + c) / 2 + 0.17, z); scene.add(b); colliders.push({ x, z, hw: 0.9, hd: 2.6 });
      if (i === 0) { anim.smallBoat = b; addInteract({ kind: 'boat', id: 'boat', x, y: b.position.y + 0.5, z, r: 1.8, label: 'Small boat' }); }
    });
    // cargo waiting on the beach, a drying net, coils of rope
    const bx = 162, bz = shoreZ(bx, 1.3) - 1, by = groundY(bx, bz), at = (g, x, z, ...o) => place(g, x, groundY(bx + x, bz + z) - by + (o[0] || 0), z, ...o.slice(1)), c = [];
    for (let k = 0; k < 9; k++) { const q = 0.62 + 0.25 * hash(k, 31); c.push(at(jarGeo(['#c48a5a', '#d2a06e', '#b87a50'][k % 3], k % 2 ? '#7a3a2a' : '#4a3a30'), -2.4 + (k % 5) * 0.78 + 0.15 * hash(k, 3), Math.floor(k / 5) * 0.8, -0.03, 0, k, 0, q, q, q)); }
    for (let k = 0; k < 6; k++) c.push(at(blob(0.36, 2, '#c9b184', '#e2d0a8', 0.28, k * 4), 2.2 + (k % 3) * 0.62, (k > 2 ? 0.3 : 0) - 0.2, k > 2 ? 0.55 : 0.2, 0, k, 0, 1.05, 0.68, 0.85));
    for (const [x, z] of [[-3.6, 0.7], [4.4, 0.6]]) for (let k = 0; k < 4; k++) c.push(at(colorize(new THREE.TorusGeometry(0.36 - k * 0.03, 0.045, 8, 26), '#cdb788'), x, z, 0.05 + k * 0.075, Math.PI / 2, 0, 0));
    const nx = 5.8, nz = -1.4, NH = 1.6, P = [0, 2.1, 4.2]; P.forEach(q => c.push(at(tube([[0, 0, 0], [0.02, 1, 0], [0, 1.95, 0]], 0.055, '#7a5a3e', 0.04), nx + q, nz)));
    const net = (u, v) => { const sag = 0.22 * Math.sin(Math.PI * ((u * 2) % 1)); return [nx + u * 4.2, 1.85 - sag - v * NH * (1 - 0.12 * Math.sin(u * 9)), nz + 0.1 * Math.sin(u * 14 + v * 3)]; };
    for (let k = 0; k <= 26; k++) { const p = [], q = []; for (let n = 0; n <= 6; n++) { const t = n / 6; p.push(net(Math.min(1, Math.max(0, k / 20 - 0.15 + t * 0.15)), t)); q.push(net(Math.min(1, Math.max(0, k / 20 - t * 0.15)), t)); } c.push(tube(p, 0.008, '#b59a6a'), tube(q, 0.008, '#b59a6a')); }
    for (let k = 0; k < 2; k++) { const p = []; for (let n = 0; n <= 12; n++) p.push(net(k / 2 + n / 24, 0)); c.push(tube(p, 0.022, '#cdb788')); }
    const m = new THREE.Mesh(merge(c), matVCDouble); m.position.set(bx, by, bz); scene.add(m); colliders.push({ x: bx, z: bz + 0.3, hw: 4.2, hd: 0.9 });
    addInteract({ kind: 'ship', id: 'fleet', x: bx, y: by + 0.8, z: bz + 0.3, r: 2.4, label: 'Cargo for the ships' });
  }

  // ----- animals -----
  function swallowMesh() {
    const g = new THREE.Group();
    const body = blob(0.09, 1, '#1d2440', '#2b3a6a', 0.05, 1); body.scale(1, 0.8, 2.2);
    g.add(new THREE.Mesh(body, matVC));
    const throat = place(blob(0.05, 1, '#a8432e', '#c85a3e', 0.05, 2), 0, -0.02, 0.17); g.add(new THREE.Mesh(throat, matVC));
    const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.bezierCurveTo(0.12, 0.05, 0.3, 0.02, 0.42, -0.08); wingShape.bezierCurveTo(0.28, -0.06, 0.12, -0.08, 0, -0.06);
    const wg = colorize(new THREE.ShapeGeometry(wingShape, 8), '#1d2440'); wg.rotateX(-Math.PI / 2);
    const wl = new THREE.Mesh(wg, matVCDouble), wr = new THREE.Mesh(wg.clone(), matVCDouble); wr.scale.x = -1; g.add(wl); g.add(wr);
    const ts = new THREE.Shape(); ts.moveTo(-0.03, 0); ts.lineTo(-0.08, -0.22); ts.quadraticCurveTo(0, -0.1, 0.08, -0.22); ts.lineTo(0.03, 0);
    const tg = colorize(new THREE.ShapeGeometry(ts, 6), '#1d2440'); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -0.16);
    g.add(new THREE.Mesh(tg, matVCDouble)); g.userData.wings = [wl, wr]; return g;
  }
  function dolphinMesh() {
    const prof = []; for (let k = 0; k <= 16; k++) { const t = k / 16; prof.push(new THREE.Vector2(0.01 + 0.32 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 1.2), (t - 0.5) * 2.4)); }
    const parts = [place(colorize(new THREE.LatheGeometry(prof, 14), '#4f5f70'), 0, 0, 0, Math.PI / 2, 0, 0)];
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(0.05, 0.3, -0.2, 0.38); fin.quadraticCurveTo(-0.15, 0.15, -0.3, 0);
    parts.push(place(colorize(new THREE.ExtrudeGeometry(fin, { depth: 0.03, bevelEnabled: false }), '#4f5f70'), 0, 0.25, 0.1, 0, Math.PI / 2, 0));
    const tail = new THREE.Shape(); tail.moveTo(0, 0); tail.quadraticCurveTo(0.25, -0.05, 0.38, -0.2); tail.quadraticCurveTo(0.2, -0.12, 0, -0.08); tail.quadraticCurveTo(-0.2, -0.12, -0.38, -0.2); tail.quadraticCurveTo(-0.25, -0.05, 0, 0);
    const tg = colorize(new THREE.ShapeGeometry(tail, 8), '#4f5f70'); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -1.15); parts.push(tg);
    return new THREE.Mesh(merge(parts), matVCDouble);
  }
  function goatMesh(col) {
    const parts = [place(blob(0.38, 2, col, '#d8c8b0', 0.08, 3), 0, 0.75, 0, 0, 0, 0, 0.75, 0.75, 1.4)];
    parts.push(place(blob(0.16, 2, col, '#e0d0b8', 0.08, 4), 0, 1.05, 0.62, 0.5, 0, 0, 0.8, 0.9, 1.3));
    parts.push(tube([[0.06, 1.15, 0.6], [0.12, 1.35, 0.5], [0.14, 1.42, 0.3]], 0.025, '#5a4a3a', 0.01));
    parts.push(tube([[-0.06, 1.15, 0.6], [-0.12, 1.35, 0.5], [-0.14, 1.42, 0.3]], 0.025, '#5a4a3a', 0.01));
    [[0.15, 0.35], [-0.15, 0.35], [0.15, -0.35], [-0.15, -0.35]].forEach(([x, z]) => parts.push(tube([[x, 0.6, z], [x, 0.3, z + 0.02], [x, 0.0, z]], 0.045, '#6a5a4a', 0.03)));
    parts.push(place(blob(0.05, 1, '#3a3028', '#3a3028', 0.1, 5), 0, 0.92, 0.82, 0, 0, 0, 0.6, 1.4, 0.6));
    return new THREE.Mesh(merge(parts), matVC);
  }
  function buildAnimals() {
    for (let i = 0; i < 14; i++) {
      const m = swallowMesh(); scene.add(m);
      const c = i < 7 ? { x: -10, z: 190 } : { x: SPRING.x, z: SPRING.z };
      anim.swallows.push({ m, cx: c.x + (hash(i, 1) - 0.5) * 40, cz: c.z + (hash(i, 2) - 0.5) * 40, r: 8 + hash(i, 3) * 18, h: 6 + hash(i, 4) * 10, sp: 0.5 + hash(i, 5) * 0.6, ph: i * 1.3 });
    }
    addInteract({ kind: 'animal', id: 'swallow', x: -10, y: 4, z: 190, r: 3, label: 'Swallows above the town' });
    for (let i = 0; i < 3; i++) { const m = dolphinMesh(); scene.add(m); anim.dolphins.push({ m, x: 120 + i * 30, z: 470 + i * 15, ph: i * 2.2 }); }
    const gc = ['#e8e0d0', '#7a5a42', '#3a302a', '#c8b89a', '#e8e0d0', '#9a7a5a'];
    for (let i = 0; i < 8; i++) {
      const x = -200 + hash(i, 7) * 330, z = -200 + hash(i, 8) * 160, m = goatMesh(gc[i % gc.length]); m.position.set(x, groundY(x, z), z); m.rotation.y = hash(i, 9) * 6; scene.add(m);
      anim.goats.push({ m, x, z, ph: i });
      if (i < 3) addInteract({ kind: 'animal', id: 'goat', x, y: groundY(x, z) + 0.8, z, r: 1.0, label: 'Goat', follow: m });
    }
  }

  // ----- objects in houses (shown in front of doors as small props) -----
  function jarGeo(col, paint) {
    const prof = []; for (let k = 0; k <= 14; k++) { const t = k / 14; prof.push(new THREE.Vector2(0.18 + 0.32 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (t < 0.92 ? 1 : 0.6), t * 1.3)); }
    const g = new THREE.LatheGeometry(prof, 18).toNonIndexed(), pos = g.attributes.position, c = new Float32Array(pos.count * 3), a = new THREE.Color(col), b = new THREE.Color(paint || col);
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), band = paint && ((y > 0.75 && y < 0.82) || (y > 0.55 && y < 0.6)); const cc = band ? b : a; c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
  }
  function buildProps() {
    BUILDINGS.forEach(b => {
      if (!(b.home || b.store)) return;
      const parts = [];
      for (let i = 0; i < (b.store ? 5 : 3); i++) parts.push(place(jarGeo('#c48a5a', '#7a3a2a'), (i - (b.store ? 2 : 1)) * 1.2, 0, 0));
      const m = new THREE.Mesh(merge(parts), matVC); m.position.set(b.door.x + 3.2, b.y, b.door.z - 0.3); scene.add(m);
      addInteract({ kind: 'pithoi', id: b.home ? 'home' : 'store', x: m.position.x, y: b.y + 0.8, z: m.position.z, r: 2.0, label: b.home ? 'Your household jars (water, food)' : 'Pithoi of the storeroom' });
      colliders.push({ x: m.position.x, z: m.position.z, hw: 2.0, hd: 0.6 });
      if (b.home) {
        const pj = new THREE.Mesh(jarGeo('#d8b07a', '#2a5a8a'), matVC); pj.position.set(b.door.x - 3.0, b.y, b.door.z - 0.3); pj.scale.setScalar(1.15); scene.add(pj);
        addInteract({ kind: 'object', id: 'dolphinjar', x: pj.position.x, y: b.y + 0.9, z: pj.position.z, r: 0.9, label: 'Old painted jar' });
        addInteract({ kind: 'object', id: 'obsidian', x: b.door.x - 1.6, y: b.y + 1.0, z: b.door.z - 0.2, r: 0.6, label: 'Obsidian blades on the bench' });
        const bench = place(slab(1.6, 0.6, 0.8, 0.2, '#9a8670', 0.08), b.door.x - 1.6, b.y, b.door.z - 0.6); scene.add(new THREE.Mesh(bench, matVC));
        const blades = []; for (let i = 0; i < 4; i++) blades.push(place(blob(0.08, 1, '#141418', '#30303a', 0.2, i), b.door.x - 2.0 + i * 0.25, b.y + 0.84, b.door.z - 0.5, 0, i, 0, 0.4, 0.25, 1.4));
        scene.add(new THREE.Mesh(merge(blades), matVC));
      }
      if (b.store) {
        const jug = new THREE.Mesh(jarGeo('#cfa070', '#4a3020'), matVC); jug.scale.set(0.6, 0.7, 0.6); jug.position.set(b.door.x - 2.6, b.y, b.door.z - 0.3); scene.add(jug);
        addInteract({ kind: 'object', id: 'lineara', x: jug.position.x, y: b.y + 0.6, z: jug.position.z, r: 0.7, label: 'Jug with incised signs' });
      }
    });
    const shed = BUILDINGS.find(b => b.shed);
    addInteract({ kind: 'object', id: 'paddle', x: shed.door.x + 2.2, y: shed.y + 1.0, z: shed.door.z - 0.3, r: 0.8, label: 'Spare paddles' });
    const pad = []; for (let i = 0; i < 3; i++) pad.push(place(colorize(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), '#7a5a3a'), shed.door.x + 2.0 + i * 0.25, shed.y + 1.1, shed.door.z - 0.4, 0, 0, 0.25));
    scene.add(new THREE.Mesh(merge(pad), matVC));
  }

  // ----- warning-sign visuals -----
  function flakeTex() { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const q = cv.getContext('2d'), gr = q.createRadialGradient(16, 16, 3, 16, 16, 15); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(cv); }
  function cloudTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const q = cv.getContext('2d');
    for (let i = 0; i < 70; i++) { const a = hash(i, 1) * 6.28, d = 38 * Math.sqrt(hash(i, 2)), r = 9 + 19 * hash(i, 3), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, v = Math.round(190 + 65 * sat(0.5 - (y - 64) / 70)), g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${v},${v},${v},0.42)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); q.fillStyle = g; q.fillRect(x - r, y - r, 2 * r, 2 * r); }
    return new THREE.CanvasTexture(cv);
  }
  function buildFX() {
    const n = 2200, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 120; p[i * 3 + 1] = Math.random() * 40; p[i * 3 + 2] = (Math.random() - 0.5) * 120; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    ashPts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#d8d4cc', size: 0.11, transparent: true, opacity: 0.85, map: flakeTex(), depthWrite: false })); ashPts.visible = false; scene.add(ashPts);
    plume = new THREE.Group(); const tex = cloudTex(), dark = new THREE.Color('#6f665e'), pale = new THREE.Color('#e4ded4');
    for (let i = 0; i < 130; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: dark.clone(), transparent: true, opacity: 0, depthWrite: false, fog: false, rotation: hash(i, 9) * 6.3 }));
      m.userData = { ph: (i + hash(i, 4) * 0.8) / 130, a: hash(i, 5) - 0.5, b: hash(i, 6) - 0.5, k: 0.75 + 0.5 * hash(i, 7), pale }; plume.add(m);
    }
    plume.position.set(-80, 0, -1700); plume.visible = false; scene.add(plume);
  }
  const SMOKE = new THREE.Color('#756b62');
  function movePlume() {   // every puff rises, spreads and drifts east with the wind, then starts again at the vent
    const H0 = 420 + 4200 * Math.sqrt(fx.plume) * Math.min(1, fx.plume * 3.2), thick = Math.min(0.85, 0.3 + fx.plume * 1.7);
    plume.children.forEach(m => {
      const u = m.userData, t = (u.ph + clock * 0.011) % 1;
      m.position.set(Math.pow(t, 1.8) * (260 + H0 * 0.35) + u.a * (60 + t * 420), 105 + t * H0, u.b * (60 + t * 300));
      const sc = (110 + 520 * t) * u.k * (0.8 + fx.plume); m.scale.set(sc, sc * 0.82, 1);
      m.material.opacity = thick * sat(t * 12) * (1 - t * t * t); m.material.color.copy(SMOKE).lerp(u.pale, sat(t * 1.5 + u.a * 0.4)).multiplyScalar(1 - fx.dark * 0.7);
    });
  }

  // ----- the closing view: a few seconds of camera of its own -----
  let film = null;
  function cine(how, done) {
    film = { how, done, t: 0, dur: 8 };
    if (how === 'sailed') { fx.haze = 0.22; fx.plume = 0.4; fx.ash = 0; ashPts.visible = false; plume.visible = true; }
    else { fx.haze = 0.6; fx.ash = 1; fx.plume = 0.7; ashPts.visible = plume.visible = true; ashPts.material.opacity = 0.9; }
    document.body.classList.add('cine');
  }
  function endCine() { if (!film) return; const f = film; film = null; document.body.classList.remove('cine'); anim.ships.forEach(sh => { sh.gone = sh.goneTarget || 0; }); if (f.how !== 'sailed') fx.dark = 0.7; f.done(); }
  function filmFrame(dt) {
    film.t += dt; const k = sat(film.t / film.dur), e = k * k * (3 - 2 * k);
    if (film.how === 'sailed') {   // from the last ship, looking back at the island
      anim.ships.forEach((sh, i) => { sh.gone = 0.035 + e * 0.075; });
      fx.plume = 0.4 + 0.45 * e;
      setTimeOfDay(990);
      camera.position.set(178 + 25 * e, 7.5 + 4 * e, 455 + 215 * e); camera.lookAt(30 - 60 * e, 45 + 120 * e, -300);
    } else {   // night falls over the empty town
      fx.dark = 0.04 + 0.46 * e; fx.plume = 0.7 + 0.3 * e; setTimeOfDay(1030 + 100 * e);
      camera.position.set(-4 - 22 * e, 34 - 8 * e, 352 - 34 * e); camera.lookAt(-46, 30 + 70 * e, -120);
      ashPts.position.set(camera.position.x, 6, camera.position.z - 40);
    }
  }

  // ----- the stops: things to find, people, steam -----
  const stageProps = [], people = [], vents = [];
  let stageNow = 0;
  const GOALS = { stairs: { x: 31.2, z: 182.6 }, tremors: { x: -115.5, z: 202.5 }, spring: SPRING, pumice: { x: -26, z: 232 }, shore: { x: 128, z: 300 }, ground: { x: -32, z: 96 }, assembly: { x: -20, z: 229 } };
  (function () { let z = 280; while (z < 360 && H(128, z) > -0.35) z += 0.5; GOALS.shore.z = z; })();
  function prop(parts, x, y, z, from, to, mat) {
    const m = new THREE.Mesh(merge(parts), mat || matVC); m.position.set(x, y, z); scene.add(m); stageProps.push({ m, from: from || 0, to: to === undefined ? 99 : to }); return m;
  }
  // modelled on the staircase of Complex Delta: every step cracked in the middle, the halves sunk and tilted.
  // It climbs between two stone walls to the door on the upper floor (its place on the outside of the house is simplified).
  function buildStairs() {
    const D = BUILDINGS.find(q => q.stair), g = GOALS.stairs, y = groundY(g.x, g.z), parts = [], walls = [], stone = ['#aea38e', '#a39782', '#b5ab97', '#9d907a'];
    const face = D.z + D.d / 2, top = D.y - 0.6 + 3.1 + 0.05 - y, N = Math.max(6, Math.round(top / 0.27)), rise = top / N, run = 0.42, land = 1.1, z0 = face + land + (N - 1) * run + 0.3 - g.z;   // z0 = the lowest step
    for (let i = 0; i < N - 1; i++) {
      const u = i / (N - 2), k = Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.8)), drop = 0.05 + 0.2 * k, tl = 0.05 + 0.11 * k, yy = (i + 1) * rise - 0.24, zz = z0 - i * run;
      parts.push(place(slab(2.4, run + 0.1, Math.max(0.1, yy - 0.12), 0.03, '#7d6e59', 0.02), 0, 0, zz));
      parts.push(place(slab(1.07, 0.6, 0.24, 0.08, stone[i % 4], 0.05), -0.55, yy, zz, 0, 0.03 * (i % 3 - 1), -tl));
      parts.push(place(slab(1.14, 0.6, 0.24, 0.08, stone[(i + 1) % 4], 0.05), 0.56, yy - drop * 0.4, zz + 0.05, 0, -0.05 * (i % 2), tl * 1.5));
    }
    const lz = face + land / 2 - g.z; parts.push(place(slab(2.7, land + 0.15, top, 0.05, '#b5a78f', 0.04), 0, 0, lz));   // the landing in front of the upper door
    const zb = face - g.z, len = z0 + 0.45 - zb, B = 8, bw = len / B;
    for (const sd of [-1, 1]) for (let b = 0; b < B; b++) {   // side walls: a solid core faced with irregular, flattish stones, broken off at the top
      const zc = z0 + 0.45 - (b + 0.5) * bw, hh = Math.min(top, (b + 0.6) * bw / run * rise) + 0.3 + 0.3 * hash(b, sd + 4);
      walls.push(place(slab(0.46, bw + 0.06, hh, 0.05, '#c0a57e', 0.04), sd * 1.5, 0, zc));
      const rows = Math.round(hh / 0.25), cols = Math.max(2, Math.round(bw / 0.36));
      for (let l = 0; l < rows; l++) for (let c = 0; c < cols; c++) {
        const h = hash(b * 9 + l, c + sd * 3); if (h < 0.12 && l < rows - 1) continue;
        parts.push(place(rockShard(0.21, ['#c4b295', '#b3a186', '#d4c4a6', '#a89880'][Math.floor(h * 4)], h * 40 + l), sd * 1.5, 0.13 + l * 0.25, zc + (c + 0.5) / cols * bw - bw / 2 + (l % 2) * 0.12, h - 0.5, h * 2.5, 0, 1.45 + h * 0.2, 0.6 + 0.2 * h, 0.85 + 0.3 * h));
      }
    }
    for (let k = 0; k < 11; k++) parts.push(place(blob(0.13 + 0.12 * hash(k, 3), 2, '#948469', '#b5a58c', 0.5, k * 3), (hash(k, 1) - 0.5) * 3.6, 0.05, z0 + 0.8 + hash(k, 2) * 1.2, 0, k, 0, 1.2, 0.7, 1));
    prop(parts, g.x, y, g.z, 0); prop(walls, g.x, y, g.z, 0, 99, matRubble);
    colliders.push({ x: g.x, z: (face + g.z + z0 + 0.6) / 2, hw: 2.0, hd: (g.z + z0 + 0.6 - face) / 2 + 0.2 });
    addInteract({ kind: 'clue', id: 'stairs', x: g.x, y: y + 1.0, z: g.z + z0 - 0.6, r: 2.1, label: 'Stone stairs of the big house' });
  }
  /** Pumice: a rough grey lump full of holes. */
  function pumiceStone(x, y, z, r, seed) {
    const out = [place(blob(r, 1, ['#aaa59a', '#98948a', '#bcb7ab'][Math.floor(Math.abs(seed)) % 3], '#c6c1b5', 0.55, seed), x, y, z, seed, seed * 2, 0, 1.15, 0.8, 1)];
    for (let i = 0; i < 11; i++) { const a = hash(seed, i) * 6.3, b = hash(i, seed) * 1.3, q = r * 0.76; out.push(place(colorize(new THREE.OctahedronGeometry(r * (0.08 + 0.1 * hash(i, 3)), 0), '#56514a'), x + Math.cos(a) * Math.cos(b) * q * 1.1, y + Math.sin(b) * q * 0.8, z + Math.sin(a) * Math.cos(b) * q)); }
    return out;
  }
  /** An opening in the ground: dark inside, with raised and broken lips. Points are [x, z] round the goal. */
  function fissure(cx, cz, pts, width) {
    const pos = [], col = [], base = groundY(cx, cz), C = ['#b39a6c', '#cbb183', '#4a3626', '#0a0504'].map(c => new THREE.Color(c));
    const prof = [[-2.1, 0.004, 0], [-1.3, 0.05, 1], [-0.9, 0.04, 2], [-0.6, 0.016, 3], [0.6, 0.016, 3], [0.9, 0.035, 2], [1.3, 0.045, 1], [2.1, 0.004, 0]];
    const rows = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, taper = Math.max(0.12, 1 - Math.pow(i / (pts.length - 1), 2)), w = width * taper * (0.75 + 0.5 * hash(i, cx + p[0]));
      return prof.map(([o, h, c], k) => { const x = p[0] - dz / l * o * w, z = p[1] + dx / l * o * w; return { p: [x, groundY(cx + x, cz + z) - base + h * (0.5 + taper * 0.5) * (k === 1 || k === 6 ? 0.5 + hash(i, k) : 1) + 0.02, z], c: C[c] }; });
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < prof.length; k++) for (const v of [rows[i][k], rows[i + 1][k + 1], rows[i + 1][k], rows[i][k], rows[i][k + 1], rows[i + 1][k + 1]]) { pos.push(...v.p); col.push(v.c.r, v.c.g, v.c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  function buildClueProps() {
    buildStairs();
    const T0 = GOALS.tremors, ty = groundY(T0.x, T0.z);   // a stone bench with a clay tablet and a jar that rattles
    prop([slab(1.7, 0.7, 0.75, 0.2, '#a08c74', 0.09), place(slab(0.46, 0.62, 0.07, 0.12, '#c98a5c', 0.03), -0.35, 0.76, 0),
      ...[0, 1, 2, 3, 4, 5, 6].map(i => place(tube([[0, 0, 0], [0.01, 0, 0.07], [0, 0, 0.14]], 0.012, '#7a4a2c'), -0.5 + i * 0.05, 0.84, -0.12)),
      place(jarGeo('#d8b07a', '#7a3a2a'), 0.45, 0.76, 0, 0, 0, 0, 0.5, 0.5, 0.5)], T0.x, ty, T0.z, 0);
    addInteract({ kind: 'clue', id: 'tremors', x: T0.x, y: ty + 0.9, z: T0.z, r: 1.2, label: 'Your clay tablet' }); colliders.push({ x: T0.x, z: T0.z, hw: 1.0, hd: 0.6 });
    const P = GOALS.pumice, py = groundY(P.x, P.z), bowl = []; for (let k = 0; k <= 10; k++) { const t = k / 10; bowl.push(new THREE.Vector2(0.09 + 0.23 * Math.sqrt(t), 0.2 * t)); }
    bowl.push(new THREE.Vector2(0.3, 0.215), new THREE.Vector2(0.28, 0.19));
    prop([place(blob(0.46, 2, '#8f7f68', '#ab9a7e', 0.55, 41), 0, 0.24, 0, 0, 0.7, 0, 1.2, 0.68, 0.95), place(slab(0.62, 0.56, 0.1, 0.14, '#a89678', 0.03), 0, 0.48, 0, 0, 0.4, 0), place(colorize(new THREE.LatheGeometry(bowl, 28), '#bb7a4a'), 0, 0.58, 0), place(colorize(new THREE.CircleGeometry(0.28, 28), '#4f93a8'), 0, 0.755, 0, -Math.PI / 2, 0, 0)], P.x, py, P.z, 3, 99, matVCDouble);
    const stones = [];
    for (let k = 0; k < 90; k++) { const a = k * 2.4, q = 0.55 + 2.0 * Math.pow(hash(k, 5), 0.8), r = 0.035 + 0.085 * Math.pow(hash(k, 6), 2); stones.push(...pumiceStone(Math.cos(a) * q, r * 0.6, Math.sin(a) * q, r, k)); }
    for (const [x, y, z, r] of [[-0.08, 0.765, 0.05, 0.07], [0.1, 0.76, -0.09, 0.05], [-0.3, 0.63, 0.2, 0.1], [0.32, 0.62, -0.2, 0.075]]) stones.push(...pumiceStone(x, y, z, r, r * 900));
    prop(stones, P.x, py, P.z, 3);
    addInteract({ kind: 'clue', id: 'pumice', x: P.x, y: py + 0.7, z: P.z, r: 1.2, label: 'Grey stones and a bowl of water', from: 3 }); colliders.push({ x: P.x, z: P.z, hw: 0.5, hd: 0.45, from: 3 });
    const S = GOALS.shore, sy = groundY(S.x, S.z);   // mooring post; the dark wet part and the weed line stand clear of the water from stop 5
    prop([place(colorize(new THREE.CylinderGeometry(0.16, 0.2, 2.6, 14), '#7a5a3e'), 0, 0.9, 0), place(colorize(new THREE.TorusGeometry(0.19, 0.045, 8, 20), '#d8c49a'), 0, 1.75, 0, Math.PI / 2, 0, 0), place(colorize(new THREE.TorusGeometry(0.19, 0.05, 8, 20), '#d8c49a'), 0, 1.65, 0.0, Math.PI / 2 + 0.1, 0, 0)], S.x, sy, S.z, 0);
    { // the sea now stands about three hands below the mark
      const my = 0.3 - sy, wet = [place(colorize(new THREE.CylinderGeometry(0.182, 0.205, 0.34, 18, 1, true), '#35291c'), 0, my - 0.2, 0)];
      for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, l = 0.08 + 0.2 * hash(i, 2), r = 0.2; wet.push(tube([[Math.cos(a) * r, my - 0.04, Math.sin(a) * r], [Math.cos(a) * (r + 0.02), my - 0.04 - l * 0.6, Math.sin(a) * (r + 0.02)], [Math.cos(a) * (r + 0.01), my - 0.04 - l, Math.sin(a) * (r + 0.01)]], 0.014, i % 3 ? '#56702c' : '#7d8a34', 0.004)); }
      for (let i = 0; i < 40; i++) { const a = hash(i, 8) * 6.283; wet.push(place(colorize(new THREE.ConeGeometry(0.017, 0.016, 6), '#e6e0cf'), Math.cos(a) * 0.19, my - 0.08 - 0.26 * hash(i, 9), Math.sin(a) * 0.19, Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57)); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; for (const sd of [-1, 1]) wet.push(tube([[Math.cos(a) * 0.178, my + 0.02, Math.sin(a) * 0.178], [Math.cos(a + sd * 0.16) * 0.19, my + 0.11, Math.sin(a + sd * 0.16) * 0.19]], 0.011, '#f4e8c8')); wet.push(tube([[Math.cos(a - 0.28) * 0.18, my, Math.sin(a - 0.28) * 0.18], [Math.cos(a) * 0.182, my, Math.sin(a) * 0.182], [Math.cos(a + 0.28) * 0.18, my, Math.sin(a + 0.28) * 0.18]], 0.012, '#2a1c10')); }
      prop(wet, S.x, sy, S.z, 4);
    }
    addInteract({ kind: 'clue', id: 'shore', x: S.x, y: sy + 1.0, z: S.z, r: 1.3, label: 'Mooring post with your mark' });
    // beds piled up in the open, as the excavators found them
    const bed = (x, y, z, ry, rz) => { const b = [], w = '#8a6442'; for (const a of [-0.45, 0.45]) { b.push(tube([[-0.95, 0.4, a], [0, 0.42, a], [0.95, 0.4, a]], 0.05, w)); for (const e of [-0.9, 0.9]) b.push(tube([[e, 0.62, a], [e, 0.3, a], [e * 1.02, 0, a]], 0.055, w)); } for (const e of [-0.9, 0.9]) b.push(tube([[e, 0.4, -0.45], [e, 0.4, 0.45]], 0.045, w)); for (let i = 0; i < 9; i++) b.push(tube([[-0.8 + i * 0.2, 0.42, -0.43], [-0.8 + i * 0.2, 0.36, 0], [-0.8 + i * 0.2, 0.42, 0.43]], 0.018, '#d8c08a')); return place(merge(b), x, y, z, 0, ry, rz); };
    const bx = -15.5, bz = 235, by = groundY(bx, bz); prop([bed(0, 0, 0, 0.2, 0), bed(0.15, 0.62, 0.05, 0.35, 0.03), bed(-0.1, 1.24, 0, 0.05, -0.05), bed(2.0, 0, 0.6, 1.2, 0)], bx, by, bz, 4);
    addInteract({ kind: 'beds', id: 'beds', x: bx, y: by + 0.9, z: bz, r: 1.8, label: 'Beds piled up in the open', from: 4 });
    colliders.push({ x: bx + 0.4, z: bz + 0.2, hw: 1.9, hd: 0.8 });
    // the last stop: what people carried to the beach and could not yet load
    const left = [];
    for (let k = 0, n = 0; k < 400 && n < 46; k++) { const x = 100 + 26 * hash(k, 71), z = 280 + 22 * hash(k, 72), y = groundY(x, z); if (y < 0.45 || y > 4 || blocked(x, z)) continue; n++;
      if (n % 3) left.push(place(jarGeo(['#c48a5a', '#b97e50', '#d09a68'][n % 3], '#7a3a2a'), x, y, z, 0, k, n % 7 ? 0 : 1.5, 0.3 + 0.3 * hash(k, 73), 0.3 + 0.3 * hash(k, 73), 0.3 + 0.3 * hash(k, 73)));
      else { left.push(place(colorize(new THREE.LatheGeometry([[0.16, 0], [0.3, 0.1], [0.34, 0.32], [0.31, 0.34]].map(q => new THREE.Vector2(q[0], q[1])), 16), '#b8904e'), x, y, z)); left.push(place(blob(0.24, 1, '#cbb893', '#e0d2b0', 0.5, k), x, y + 0.3, z, 0, k, 0, 1, 0.55, 1)); } }
    if (left.length) prop(left, 0, 0, 0, 6);
    // cracks and steam above the town
    const G = GOALS.ground, cr = [], steamAt = [];
    const walk = (x, z, a, n, step, k) => { const pts = [[x, z]]; for (let i = 0; i < n; i++) { a += (hash(i, k) - 0.5) * 1.1; x += Math.cos(a) * step; z += Math.sin(a) * step; pts.push([x, z]); } return pts; };
    for (let k = 0; k < 5; k++) {
      const main = walk(Math.cos(k * 1.3) * 0.25, Math.sin(k * 1.3) * 0.25, k * 1.26 + 0.3, 13, 0.36, k * 7 + 1); cr.push(fissure(G.x, G.z, main, 0.17));
      for (const j of [4, 8]) if (hash(k, j) < 0.8) { const b = walk(main[j][0], main[j][1], Math.atan2(main[j + 1][1] - main[j][1], main[j + 1][0] - main[j][0]) + (hash(j, k) < 0.5 ? 0.9 : -0.9), 6, 0.27, k * 31 + j); cr.push(fissure(G.x, G.z, b, 0.085)); }
      for (const j of [1, 3, 5, 7, 9]) steamAt.push(main[j]);
      for (let i = 0; i < 11; i++) { const p = main[i], x = p[0] + (hash(i, k) - 0.5) * 0.8, z = p[1] + (hash(k, i + 4) - 0.5) * 0.8; cr.push(place(rockShard(0.04 + 0.07 * hash(i, k + 2), '#9c8560', i + k * 11), x, groundY(G.x + x, G.z + z) - groundY(G.x, G.z) + 0.04, z, i, k, 0)); }
    }
    const gy = groundY(G.x, G.z), rings = [];
    const ringAt = [];
    for (let k = 0; k < 7; k++) for (let i = 0; i < 40; i++) {   // bleached ground, laid onto the slope ring by ring
      const at = (kk, ii) => { const q = kk * 0.7 * (1 + 0.16 * Math.sin(ii * 0.471 * 2 + 1) * (kk / 7)), a = (ii % 40) / 40 * Math.PI * 2, x = Math.cos(a) * q, z = Math.sin(a) * q; return [x, groundY(G.x + x, G.z + z) - gy + 0.05 * (1 - kk / 8), z]; };
      const A = at(k, i), B = at(k + 1, i), C = at(k + 1, i + 1), D = at(k, i + 1); rings.push(...A, ...C, ...B, ...A, ...D, ...C); for (const r of [k, k + 1, k + 1, k, k, k + 1]) ringAt.push(0.5, r / 8);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rings), 3)); sg.computeVertexNormals();
    colorize(sg, '#ffffff'); { const P = sg.attributes.position, C = sg.attributes.color, mid = new THREE.Color('#8f8468'), pale = new THREE.Color('#b9a67c'), out = new THREE.Color('#a8865c'), t = new THREE.Color(); for (let i = 0; i < P.count; i++) { const q = Math.hypot(P.getX(i), P.getZ(i)) / 5.2; if (q < 0.45) t.copy(mid).lerp(pale, q / 0.45); else t.copy(pale).lerp(out, Math.min(1, (q - 0.45) / 0.4)); const m = 0.82 + 0.36 * vnoise(P.getX(i) * 2.3 + 7, P.getZ(i) * 2.3); C.setXYZ(i, t.r * m, t.g * m, t.b * m); } }
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(ringAt, 2));
    { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const q = cv.getContext('2d'), gr = q.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#eee'); gr.addColorStop(1, '#000'); q.fillStyle = gr; q.fillRect(0, 0, 4, 64);
      const bare = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ vertexColors: true, alphaMap: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
      bare.position.set(G.x, gy, G.z); bare.receiveShadow = true; scene.add(bare); stageProps.push({ m: bare, from: 5, to: 99 }); }
    prop(cr, G.x, gy, G.z, 5, 99, matVCDouble);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c2 = cv.getContext('2d'), gr = c2.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    for (let i = 0; i < 34; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#f2efe9', transparent: true, opacity: 0, depthWrite: false })); const at = steamAt[(i * 7) % steamAt.length]; sp.userData = { x: G.x + at[0], z: G.z + at[1], ph: hash(i, 3) }; scene.add(sp); vents.push(sp); }
    addInteract({ kind: 'clue', id: 'ground', x: G.x, y: groundY(G.x, G.z) + 0.8, z: G.z, r: 3.2, label: 'Smoking ground', from: 5 }); colliders.push({ x: G.x, z: G.z, hw: 2.6, hd: 2.6, from: 5 });
  }
  function personMesh(i) {
    const skin = ['#b07850', '#bd8a62', '#9c6844'][i % 3], cloth = ['#a4503c', '#4f7391', '#c69a55', '#e6dbc4', '#84895c', '#83627a'][i % 6], trim = ['#efe4cc', '#c08a3c', '#9c4a38'][i % 3], woman = i % 2 === 0, old = i === 6 || i === 9, hair = old ? '#8f8a84' : '#231812', rob = ['#e6dbc4', '#b9a074', '#8a5a48', '#7d8894'][i % 4], hairT = old ? '#b5b0a8' : '#3a2a20', robe = !woman && (i % 6 === 3 || i === 13), parts = [];
    const arms = [[], []], lathe = (pts, col, sq, fold) => { const g = new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), fold ? 40 : 18); g.rotateY(Math.PI); if (sq) g.scale(1, 1, sq); if (fold) { const P = g.attributes.position; for (let v = 0; v < P.count; v++) { const x = P.getX(v), z = P.getZ(v), k = fold(Math.atan2(x, z), P.getY(v)); P.setX(v, x * k); P.setZ(v, z * k); } g.computeVertexNormals(); } return colorize(g, col); };
    if (woman) {
      const N = 6, R = t => 0.15 + 0.17 * Math.pow(t, 0.8);   // a bell of overlapping flounces with a wavy hem and a narrow border
      for (let k = 0; k < N; k++) {
        const t0 = k / N, t1 = (k + 1) / N, yT = 1.0 - t0 * 0.95, yB = 1.0 - t1 * 0.95, soft = '#' + new THREE.Color(cloth).lerp(new THREE.Color(trim), k % 2 ? 0.28 : 0).getHexString();
        const fold = a => 1 + 0.075 * t1 * Math.sin(a * 11 + k * 1.7) + 0.03 * t1 * Math.sin(a * 5 + k);
        const f = lathe([[R(t0), yT], [(R(t0) + R(t1)) / 2 + 0.02, (yT + yB) / 2], [R(t1) + 0.028, yB]], soft, 0.88, fold), e = lathe([[R(t1) + 0.029, yB + 0.018], [R(t1) + 0.033, yB - 0.004]], trim, 0.88, fold);
        parts.push(f, e);
      }
      parts.push(lathe([[0.152, 0.965], [0.165, 1.0], [0.152, 1.035]], trim, 0.8));
      for (const a of [-0.07, 0.07]) parts.push(place(blob(0.06, 2, skin, skin, 0.03, 1), a, 0.035, 0.235, 0, 0, 0, 0.7, 0.5, 1.5));
    } else {
      if (robe) { const fo = (a, y) => 1 + 0.06 * (1 - y) * Math.sin(a * 9); parts.push(lathe([[0.25, 0.1], [0.24, 0.3], [0.2, 0.75], [0.165, 1.0]], rob, 0.82, fo), lathe([[0.254, 0.09], [0.252, 0.17]], trim, 0.82, fo)); }
      else { parts.push(lathe([[0.235, 0.56], [0.225, 0.7], [0.19, 0.88], [0.155, 1.0]], cloth, 0.82, a => 1 + 0.03 * Math.sin(a * 8)), lathe([[0.24, 0.55], [0.236, 0.6]], trim, 0.82, a => 1 + 0.03 * Math.sin(a * 8))); parts.push(place(slab(0.13, 0.024, 0.44, 0.01, trim, 0.008), 0, 0.5, 0.208, -0.17, 0, 0)); }
      parts.push(lathe([[0.15, 0.965], [0.163, 0.995], [0.15, 1.03]], trim, 0.8));
      for (const a of [-0.095, 0.095]) {   // legs with thigh, knee and calf
        const leg = lathe([[0.03, 0.03], [0.036, 0.1], [0.056, 0.3], [0.05, 0.42], [0.052, 0.48], [0.075, 0.68], [0.08, 0.85]], skin); parts.push(place(leg, a, 0, 0)); parts.push(place(blob(0.07, 2, skin, skin, 0.03, 1), a * 1.1, 0.035, 0.055, 0, a > 0 ? 0.2 : -0.2, 0, 0.72, 0.5, 1.7));
      }
    }
    // torso: narrow waist, wide shoulders
    const chest = woman ? cloth : robe ? rob : skin;
    parts.push(lathe(woman ? [[0.142, 0.98], [0.128, 1.06], [0.15, 1.18], [0.165, 1.27], [0.15, 1.36], [0.09, 1.43], [0.05, 1.45]] : [[0.142, 0.98], [0.135, 1.06], [0.165, 1.2], [0.19, 1.31], [0.175, 1.39], [0.1, 1.45], [0.05, 1.47]], chest, 0.68));
    if (woman) parts.push(tube([[-0.085, 1.425, 0.03], [-0.045, 1.37, 0.085], [0, 1.33, 0.112], [0.045, 1.37, 0.085], [0.085, 1.425, 0.03]], 0.01, trim));
    parts.push(lathe([[0.066, 1.4], [0.049, 1.46], [0.046, 1.56]], skin));
    // arms: hanging, hand on the hip, a gesture while talking, or folded in front
    const pose = 0;
    for (const a of [-1, 1]) {
      const arm = arms[a < 0 ? 0 : 1], sh = [a * 0.185, 1.365, 0], P = pose === 1 && a > 0 ? [[a * 0.33, 1.14, -0.05], [a * 0.17, 1.02, 0.09]] : pose === 2 && a > 0 ? [[a * 0.25, 1.13, 0.07], [a * 0.25, 1.24, 0.31]] : pose === 3 ? [[a * 0.24, 1.12, 0.06], [-a * 0.02, 1.1 + a * 0.02, 0.185]] : [[a * 0.25, 1.11, -0.015], [a * 0.235, 0.86, 0.07]];
      arm.push(place(blob(woman || robe ? 0.063 : 0.055, 2, chest, chest, 0, 1), ...sh)); arm.push(tube([sh, [(sh[0] + P[0][0]) / 2 + a * 0.012, (sh[1] + P[0][1]) / 2, P[0][2] / 2], P[0], P[0].map((v, k) => (v + P[1][k]) / 2), P[1]], 0.052, skin, 0.023));
      if (woman || robe) arm.push(tube([sh, [(sh[0] * 2 + P[0][0]) / 3 + a * 0.01, (sh[1] * 2 + P[0][1]) / 3, P[0][2] / 3], [(sh[0] + P[0][0] * 2) / 3 + a * 0.006, (sh[1] + P[0][1] * 2) / 3, P[0][2] * 0.66]], 0.062, chest, 0.06));
      const d = new THREE.Vector3(...P[1]).sub(new THREE.Vector3(...P[0])).normalize(), hp = P[1].map((v, k) => v + d.getComponent(k) * 0.05); arm.push(tube([P[1], P[1].map((v, k) => (v + hp[k]) / 2), hp], 0.028, skin, 0.022)); for (let f = 0; f < 4; f++) { const o = (f - 1.5) * 0.013, e = [hp[0] + d.x * 0.07, hp[1] + d.y * 0.07, hp[2] + d.z * 0.07 + o]; arm.push(tube([[hp[0], hp[1], hp[2] + o], [(hp[0] + e[0]) / 2, (hp[1] + e[1]) / 2, e[2]], e], 0.0085, skin, 0.006)); }
      if (woman) arm.push(place(colorize(new THREE.TorusGeometry(0.031, 0.006, 6, 16), '#d9a23a'), P[1][0], P[1][1], P[1][2], Math.PI / 2, 0, 0));
    }
    // head: skull, jaw, nose, eyes, brows, lips, ears
    const hy = 1.655, bump = (x, y, cx, cy, sx, sy) => Math.exp(-Math.pow((x - cx) / sx, 2) - Math.pow((y - cy) / sy, 2));
    // one smooth surface: direction (unit vector) -> point; the features are swellings and hollows of it
    const face = (x, y, z) => {
      const low = Math.max(0, -y), jaw = 1 - 0.34 * Math.pow(low, 1.5), fr = Math.max(0, z);
      let k = 1 + fr * (0.21 * bump(x, y, 0, -0.17, 0.12, 0.13) + 0.11 * bump(x, y, 0, 0.03, 0.08, 0.17) - 0.055 * (bump(x, y, -0.36, 0.13, 0.17, 0.12) + bump(x, y, 0.36, 0.13, 0.17, 0.12)) + 0.02 * bump(x, y, 0, 0.32, 0.6, 0.1) + 0.045 * bump(x, y, 0, -0.45, 0.24, 0.07) + 0.075 * bump(x, y, 0, -0.78, 0.25, 0.16));
      return [x * 0.081 * jaw * k, hy + y * 0.122, z * 0.094 * k * (1 - 0.1 * low) + 0.012 * low];
    };
    { const g = new THREE.SphereGeometry(1, 34, 28), P = g.attributes.position; for (let v = 0; v < P.count; v++) P.setXYZ(v, ...face(P.getX(v), P.getY(v), -P.getZ(v)));   // the seam is at the back
      const ix = g.index.array; for (let v = 0; v < ix.length; v += 3) { const t = ix[v]; ix[v] = ix[v + 1]; ix[v + 1] = t; } g.computeVertexNormals();
      const h = colorize(g, skin), Q = h.attributes.position, C = h.attributes.color, sk = new THREE.Color(skin), lip = new THREE.Color(woman ? '#9a3f34' : '#8a5040'), t = new THREE.Color();
      for (let v = 0; v < Q.count; v++) { const x = Q.getX(v) / 0.081, y = (Q.getY(v) - hy) / 0.122, m = Q.getZ(v) > 0.05 ? sat(1.6 * bump(x, y, 0, -0.45, 0.23, 0.065) - 0.35) : 0, ch = Q.getZ(v) > 0.02 ? 0.25 * (bump(x, y, -0.5, -0.2, 0.25, 0.2) + bump(x, y, 0.5, -0.2, 0.25, 0.2)) : 0; t.copy(sk).lerp(new THREE.Color('#b0503c'), ch).lerp(lip, m); C.setXYZ(v, t.r, t.g, t.b); }
      parts.push(h); }
    const on = (x, y, out) => { const n = new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))), p = face(n.x, n.y, n.z); return [p[0] + n.x * out, p[1], p[2] + n.z * out]; };
    parts.push(tube([on(-0.2, -0.45, 0.0012), on(0, -0.44, 0.0016), on(0.2, -0.45, 0.0012)], 0.0017, '#5a2a22'));
    for (const a of [-1, 1]) {
      const e = on(a * 0.37, 0.12, -0.0035); parts.push(place(blob(0.0155, 3, '#f1e9dc', '#f1e9dc', 0, 1), ...e, 0, a * 0.38, 0, 1.12, 0.56, 0.5)); const pu = on(a * 0.365, 0.122, 0.0012); parts.push(place(blob(0.0078, 2, '#2a1a12', '#2a1a12', 0, 1), ...pu, 0, a * 0.38, 0, 1, 1, 0.45));
      parts.push(tube([on(a * 0.17, 0.1, 0.0015), on(a * 0.28, 0.18, 0.002), on(a * 0.42, 0.187, 0.002), on(a * 0.6, 0.12, 0.0015)], 0.0024, '#2a1a14'));   // the dark upper lid of Aegean painting
      parts.push(tube([on(a * 0.18, 0.1, 0.001), on(a * 0.37, 0.055, 0.001), on(a * 0.58, 0.115, 0.001)], 0.0011, '#7a4c36'));
      parts.push(tube([on(a * 0.14, 0.29, 0.001), on(a * 0.36, 0.36, 0.0015), on(a * 0.64, 0.28, 0.001)], 0.004, hair, 0.002));
      parts.push(place(blob(0.024, 2, skin, skin, 0, 1), a * 0.082, hy + 0.002, -0.006, 0, 0, a * -0.12, 0.38, 1.1, 0.7));
      if (woman) parts.push(place(colorize(new THREE.TorusGeometry(0.016, 0.0032, 6, 16), '#d9a23a'), a * 0.088, hy - 0.04, -0.004, 0, Math.PI / 2, 0));
    }
    // hair: long dark locks for the women, short for the men
    parts.push(place(blob(0.108, 3, hair, hairT, 0.06, i), 0, hy + 0.036, -0.026, 0, 0, 0, 0.88, 0.98, 0.95));
    if (woman) {
      for (let k = 0; k < 7; k++) { const a = (k - 3) / 3, w = 0.02 * (k % 2 ? 1 : -1); parts.push(tube([[a * 0.07, hy + 0.05, -0.085 + Math.abs(a) * 0.04], [a * 0.095 + w, hy - 0.13, -0.11 + Math.abs(a) * 0.03], [a * 0.1 - w, hy - 0.3, -0.125], [a * 0.09 + w, hy - 0.44 - 0.06 * (k % 3), -0.12]], 0.026, hair, 0.007)); }
      for (const a of [-1, 1]) parts.push(tube([[a * 0.084, hy + 0.045, 0.022], [a * 0.094, hy - 0.04, 0.02], [a * 0.09, hy - 0.12, 0.03]], 0.0095, hair, 0.004));
      parts.push(place(colorize(new THREE.TorusGeometry(0.106, 0.0085, 8, 32), trim), 0, hy + 0.066, -0.02, Math.PI / 2 - 0.22, 0, 0, 0.92, 0.97, 1));
      for (let k = 0; k < 13; k++) { const a = (k - 6) / 6 * 1.25; parts.push(place(blob(0.0115, 1, k % 3 ? '#a8432e' : '#d9a23a', '#e0b04a', 0, 1), Math.sin(a) * 0.082, 1.425 - 0.035 * Math.cos(a), 0.018 + Math.cos(a) * 0.082)); }
    } else for (let k = 0; k < 9; k++) { const a = (k - 4) / 5; parts.push(place(blob(0.026, 2, hair, hairT, 0.2, k + i), a * 0.085, hy - 0.035 + 0.05 * Math.abs(a), -0.075 + 0.045 * a * a)); }
    if (!woman && (robe || old)) for (let k = 0; k < 13; k++) { const x = (k - 6) / 6 * 0.62; for (const y of [-0.62, -0.78]) { const p = on(x * (y < -0.7 ? 0.75 : 1), y, 0.0); parts.push(place(blob(0.018, 2, hair, hairT, 0.25, k), ...p, 0, 0, 0, 0.9, 1.15, 0.6)); } }   // a short beard
    const man = new THREE.Group(); man.add(new THREE.Mesh(merge(parts), matVCDouble));
    man.userData.arms = arms.map((list, k) => { const x = (k ? 1 : -1) * 0.185, g = merge(list); g.translate(-x, -1.365, 0); const m = new THREE.Mesh(g, matVCDouble); m.position.set(x, 1.365, 0); man.add(m); return m; });
    return man;
  }
  // what people carry and use (invented, from everyday things of the time)
  function heldThings() {
    const broom = [tube([[0.08, 1.12, 0.22], [0.2, 0.65, 0.48], [0.33, 0.18, 0.72]], 0.019, '#8a6442')]; for (let i = 0; i < 15; i++) broom.push(tube([[0.33, 0.2, 0.72], [0.34 + (i % 5 - 2) * 0.04, 0.01, 0.76 + (i % 3) * 0.04]], 0.008, '#c2a45e', 0.004));
    const basket = [place(colorize(new THREE.LatheGeometry([[0.09, 0], [0.19, 0.06], [0.22, 0.2], [0.2, 0.21]].map(q => new THREE.Vector2(q[0], q[1])), 16), '#b8904e'), 0, 0.92, 0.33)];
    for (const h of [0.97, 1.03, 1.09]) basket.push(place(colorize(new THREE.TorusGeometry(0.18 + (h - 0.97) * 0.33, 0.012, 5, 18), '#8f6c34'), 0, h, 0.33, Math.PI / 2, 0, 0));
    return {
      stone: merge([place(blob(0.16, 2, '#7f6f5a', '#9c8a70', 0.45, 6), 0, 1.06, 0.34, 0.4, 0.8, 0, 1.3, 0.85, 1)]),
      jar: merge([place(jarGeo('#c48a5a', '#7a3a2a'), 0, 0.88, 0.34, 0, 0, 0, 0.34, 0.34, 0.34)]),
      basket: merge(basket), broom: merge(broom),
      trowel: merge([place(colorize(new THREE.BoxGeometry(0.15, 0.11, 0.018), '#a98a62'), 0.2, 1.62, 0.52), tube([[0.2, 1.62, 0.51], [0.2, 1.6, 0.46], [0.2, 1.55, 0.44]], 0.016, '#6e4a2c')])
    };
  }
  let held = null;
  const ARMS = { stand: [0, 0], talk: [0, -0.85], stone: [-0.72, -0.72], jar: [-0.66, -0.66], basket: [-0.7, -0.7], broom: [-0.62, -0.7], trowel: [-0.2, -1.9] };
  const WORK = [['stone', 'stone', 'stand', 'basket', 'talk', 'stand'], ['trowel', 'jar', 'stand', 'trowel', 'talk', 'basket', 'stand', 'trowel'], ['jar', 'talk', 'basket', 'stand', 'jar'], ['talk', 'stand', 'basket', 'stand'],
    ['broom', 'talk', 'broom', 'basket', 'stand', 'broom', 'jar', 'broom', 'talk'], ['basket', 'stand', 'talk', 'jar', 'stand'], ['stand', 'talk', 'stand', 'stand', 'basket', 'stand', 'stand', 'jar']];
  function give(p, act) {
    p.act = act; if (!held) held = heldThings();
    if (p.thing) { p.m.remove(p.thing); p.thing = null; }
    if (held[act]) { p.thing = new THREE.Mesh(held[act], matVCDouble); p.thing.castShadow = p.thing.receiveShadow = true; p.m.add(p.thing); }
    const [l, r] = ARMS[act]; p.m.userData.arms[0].rotation.x = l; p.m.userData.arms[1].rotation.x = r;
  }
  function buildPeople() {
    for (let i = 0; i < 16; i++) {
      const m = personMesh(i); m.scale.setScalar(0.94 + 0.1 * hash(i, 8)); scene.add(m); people.push({ m, ph: i * 1.7 });
      people[i].hit = addInteract({ kind: 'person', id: 'p' + i, n: i, x: 0, y: 0, z: 0, r: 0.55, label: i % 2 === 0 ? 'A woman of Akrotiri' : 'A man of Akrotiri' });
    }
    const A = GOALS.assembly; addInteract({ kind: 'assembly', id: 'assembly', x: A.x, y: groundY(A.x, A.z) + 1.2, z: A.z, r: 2.4, label: 'Speak to the assembly', from: 6 });
  }
  function placePeople(n, count) {
    const A = GOALS.assembly, key = TH.STAGES[n].clue || 'assembly', G = GOALS[key];
    people.forEach((p, i) => {
      p.m.visible = i < count; p.hit.userData.off = i >= count; if (i >= count) return;
      let x, z, tx, tz;
      if (n === 6) { const a = Math.PI * (0.98 + 1.04 * (i % 8) / 7), q = i < 8 ? 4.4 : 5.7; x = A.x + Math.cos(a + (i < 8 ? 0 : 0.18)) * q; z = A.z + Math.sin(a + (i < 8 ? 0 : 0.18)) * q * 0.8; tx = A.x; tz = A.z + 6; }
      else {   // some near the thing to find, the others in the nearby lanes, never in a wall or on top of one another
        const sp = TH.STAGES[n].spawn, c = i % 2 ? A : G, near = n < 2 && i % 2 ? G : c, mid = i % 3 === 0 ? { x: sp[0] + (G.x - sp[0]) * 0.6, z: sp[1] + (G.z - sp[1]) * 0.6 } : near;
        x = mid.x; z = mid.z + 4;
        for (let k = 0; k < 500; k++) {
          const a = hash(i + k * 3, n + 2) * 6.28, q = 2.6 + hash(n + k, i + 1) * (6 + k * 0.03), u = mid.x + Math.cos(a) * q, v = mid.z + Math.sin(a) * q;
          if (!freeOf(u, v, 0.35) || H(u, v) <= 0.6 || Math.hypot(u - G.x, v - G.z) < 2.6 || Math.hypot(u - sp[0], v - sp[1]) < 3.5 || people.slice(0, i).some(o => Math.hypot(o.m.position.x - u, o.m.position.z - v) < 1.3)) continue;
          x = u; z = v; break;
        }
        tx = mid.x; tz = mid.z;
      }
      let act = WORK[n][i % WORK[n].length];
      if (act === 'trowel') {   // plasterers stand close to a wall and face it
        const near = BUILDINGS.map(b => ({ b, d: Math.hypot(b.x - x, b.z + b.d / 2 - z) })).sort((q, r) => q.d - r.d).find(q => freeOf(q.b.x + (i % 3 - 1) * 1.6, q.b.z + q.b.d / 2 + 0.55, 0.2));
        if (near) { x = near.b.x + (i % 3 - 1) * 1.6; z = near.b.z + near.b.d / 2 + 0.55; tx = x; tz = z - 2; } else act = 'basket';
      }
      give(p, act);
      const y = groundY(x, z); p.m.position.set(x, y, z); p.ry = Math.atan2(tx - x, tz - z); p.m.rotation.y = p.ry; p.hit.position.set(x, y + 1.2, z); p.y = y;
    });
  }
  function setStage(n, g) {
    stageNow = n; stageProps.forEach(q => { q.m.visible = n >= q.from && n <= q.to; });
    vents.forEach(v => { v.visible = n >= 5; });
    // the town changes between the stops: earthquake damage, then pumice lying, swept away and coming back
    U.uDamage.value = [1, 0, 0, 0, 0, 0.5, 0.5][n]; U.uAsh.value = [0, 0, 0, 1, 0.6, 0.7, 0.8][n]; U.uSwept.value = n === 4 || n === 5 ? 1 : 0;
    placePeople(n, g.people); setEffects(g.fx);
    anim.ships.forEach(sh => { sh.gone = 0; });
  }
  /** A picture of a real place as the game shows it, for "then and now". */
  function snapshot(kind) {
    const keep = { p: camera.position.clone(), r: camera.rotation.clone(), a: camera.aspect, f: camera.fov, fx: Object.assign({}, fx), ash: ashPts.visible, pl: plume.visible }, sz = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
    const keepPl = plume.visible, W = kind === 'stairs' ? 640 : 960, Hh = kind === 'stairs' ? 960 : 640, g = kind === 'stairs' ? GOALS.stairs : GOALS.assembly;
    const town = [U.uDamage.value, U.uAsh.value, U.uSwept.value]; U.uDamage.value = U.uAsh.value = U.uSwept.value = 0;
    fx.haze = fx.dark = fx.ash = fx.plume = 0; ashPts.visible = plume.visible = false; setTimeOfDay(kind === 'stairs' ? 660 : 960);
    renderer.setPixelRatio(1); renderer.setSize(W, Hh, false); camera.aspect = W / Hh; camera.fov = kind === 'stairs' ? 62 : 60; camera.updateProjectionMatrix();
    const at = { x: shadowAt.x, z: shadowAt.z }; aimSun(g.x, g.z);
    const y = groundY(g.x, g.z); if (kind === 'stairs') { camera.position.set(g.x - 1.2, y + 2.0, g.z + 5.1); camera.lookAt(g.x, y + 1.9, g.z); } else { camera.position.set(-27, groundY(-27, 236) + 2.2, 236); camera.lookAt(-17, y + 2.6, 210); }
    sky.position.copy(camera.position); renderer.render(scene, camera); const url = renderer.domElement.toDataURL('image/jpeg', 0.85);
    [U.uDamage.value, U.uAsh.value, U.uSwept.value] = town;
    Object.assign(fx, keep.fx); ashPts.visible = keep.ash; plume.visible = keep.pl; camera.position.copy(keep.p); camera.rotation.copy(keep.r); camera.aspect = keep.a; camera.fov = keep.f; camera.updateProjectionMatrix(); renderer.setPixelRatio(pr); renderer.setSize(sz.x, sz.y); aimSun(at.x, at.z);
    return url;
  }

  // ---------- interactables ----------
  let proxyGroup;
  function addInteract(o) {
    const geo = o.w ? new THREE.BoxGeometry(o.w, 1.4, o.d) : new THREE.SphereGeometry(o.r || 1, 8, 6);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    m.position.set(o.x, o.y, o.z); m.userData = o; proxyGroup.add(m); interact.push(m); return m;
  }
  const ray = new THREE.Raycaster();
  function pick(ndcX, ndcY) {
    ray.setFromCamera({ x: ndcX || 0, y: ndcY || 0 }, camera); ray.far = 7;
    const on = interact.filter(m => !m.userData.off && !(m.userData.from > stageNow));
    const hits = ray.intersectObjects(on, false), best = hits.find(h => h.object.userData.kind === 'clue' || h.object.userData.kind === 'assembly') || hits[0];
    return best ? best.object.userData : null;
  }

  // ---------- public ----------
  function init(container) {
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#cfdde3', 300, 3400);
    camera = new THREE.PerspectiveCamera(70, container.clientWidth / container.clientHeight, 0.1, 9000);
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);
    hemi = new THREE.HemisphereLight('#b4caf0', '#c29468', 0.65); scene.add(hemi);
    sun = new THREE.DirectionalLight('#fff3dc', 0.95); sun.position.set(300, 500, 200); scene.add(sun, sun.target);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0008;
    Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 700 }); sun.shadow.camera.updateProjectionMatrix();
    matVC = new THREE.MeshLambertMaterial({ vertexColors: true });
    matWall = detailed(new THREE.MeshLambertMaterial({ vertexColors: true }), WALL);
    matTrim = detailed(new THREE.MeshLambertMaterial({ vertexColors: true }), DUST);
    matLeaf = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    U.uPave.value = TH.town.pavingTexture(PLAN, BUILDINGS);
    matRubble = detailed(new THREE.MeshLambertMaterial({ vertexColors: true }), WALL.replace('float worn =', 'float worn = 1. + 0. *'));
    matVCDouble = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    proxyGroup = new THREE.Group(); scene.add(proxyGroup);
    buildSky(); buildTerrain(); buildWater();
    buildTown(); buildSpring(); buildHarbour(); buildVegetation(); buildAnimals(); buildProps(); buildFX(); buildClueProps(); buildPeople();
    scene.traverse(o => { if (!o.isMesh || !o.material.isMeshLambertMaterial || o.parent === plume || o.isSprite) return; o.receiveShadow = true; o.castShadow = o !== terrainMesh && !o.material.transparent; });
    window.addEventListener('resize', () => { camera.aspect = container.clientWidth / container.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(container.clientWidth, container.clientHeight); });
  }

  // the shadow map covers the surroundings of one point and is redrawn only when that point or the sun has moved
  const sunDir = new THREE.Vector3(0, 1, 0), shadowAt = { x: 0, z: 0 }, drawn = { x: 1e9, z: 0, d: new THREE.Vector3(), n: -1 };
  function aimSun(x, z) {
    shadowAt.x = x; shadowAt.z = z;
    if (Math.hypot(x - drawn.x, z - drawn.z) < 8 && drawn.d.distanceTo(sunDir) < 0.01 && drawn.n === stageNow) return;
    drawn.x = x; drawn.z = z; drawn.d.copy(sunDir); drawn.n = stageNow;
    sun.target.position.set(x, groundY(x, z), z); sun.position.copy(sunDir).multiplyScalar(300).add(sun.target.position); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true;
  }
  function setTimeOfDay(minute) {
    const ang = (minute / 1440) * Math.PI * 2 - Math.PI / 2, sy = Math.sin(ang), sx = Math.cos(ang);
    const dir = new THREE.Vector3(sx * 0.8, sy, 0.46).normalize(); sunDir.copy(dir); aimSun(shadowAt.x, shadowAt.z);
    const day = sstep(-0.12, 0.25, sy), dusk = Math.exp(-Math.pow(sy / 0.18, 2));
    const light = (0.12 + 0.88 * day) * (1 - fx.dark * 0.85), low = Math.exp(-Math.pow(sy / 0.46, 2));   // low = morning and late afternoon
    sun.intensity = 1.07 * day * (1 - fx.haze * 0.62) * (1 - fx.dark); hemi.intensity = 0.24 + (0.54 + fx.haze * 0.16) * day * (1 - fx.dark * 0.7);
    sun.color.set(new THREE.Color('#fff0d2').lerp(new THREE.Color('#ffb05c'), low * 0.85));
    hemi.color.set(new THREE.Color('#a9c4f2').lerp(new THREE.Color('#d9d4cc'), fx.haze));
    const top = new THREE.Color('#0d1830').lerp(new THREE.Color('#2f72c4'), day), hor = new THREE.Color('#1a2438').lerp(new THREE.Color('#cfe5f0'), day).lerp(new THREE.Color('#f6c089'), low * 0.45 + dusk * 0.2);
    sky.material.uniforms.top.value.copy(top); sky.material.uniforms.hor.value.copy(hor); sky.material.uniforms.sunDir.value.copy(dir);
    sky.material.uniforms.haze.value = fx.haze; sky.material.uniforms.dark.value = fx.dark;
    const fogc = hor.clone().lerp(new THREE.Color('#a8a196'), fx.haze * 0.8).multiplyScalar(1 - fx.dark * 0.7);
    scene.fog.color.copy(fogc); scene.fog.far = 3400 - fx.haze * 2600; scene.fog.near = 300 - fx.haze * 250;
    const u = water.material.uniforms; u.sunDir.value.copy(dir); u.fogc.value.copy(fogc); u.fogNear.value = scene.fog.near; u.fogFar.value = scene.fog.far; u.skyc.value.copy(hor); u.light.value = light; u.murk.value = fx.ash * 0.6;
  }

  function setEffects(s) {
    fx.haze = s.haze || 0; fx.ash = s.ash || 0; fx.plume = s.plume || 0; fx.dark = s.dark || 0;
    ashPts.visible = fx.ash > 0.01; ashPts.material.opacity = 0.3 + 0.6 * fx.ash;
    plume.visible = fx.plume > 0.001;
    anim.ships.forEach(sh => { sh.goneTarget = s.fleetGone ? 1 : 0; });
    setSpring(s.spring || { flow: 1, murk: 0 });
  }
  function quake(mag, dur) { shake.t = 0; shake.mag = mag; shake.dur = dur || (2 + mag * 4); }
  function shaking() { return shake.mag > 0 && shake.t < shake.dur; }

  function update(dt, player) {
    clock += dt; water.material.uniforms.t.value = clock;
    // camera
    const eye = groundY(player.x, player.z) + 1.65;
    camera.position.set(player.x, eye, player.z);
    camera.rotation.order = 'YXZ'; camera.rotation.y = player.yaw; camera.rotation.x = player.pitch; camera.rotation.z = 0;
    if (shake.mag > 0 && shake.t < shake.dur) {
      shake.t += dt; const k = shake.mag * Math.sin(Math.PI * Math.min(1, shake.t / shake.dur)) ;
      camera.position.x += (vnoise(clock * 9, 1) - 0.5) * 0.35 * k; camera.position.y += (vnoise(clock * 11, 5) - 0.5) * 0.25 * k; camera.position.z += (vnoise(clock * 10, 9) - 0.5) * 0.35 * k;
      camera.rotation.z = (vnoise(clock * 7, 3) - 0.5) * 0.06 * k;
    }
    sky.position.copy(camera.position); if (film) aimSun(-20, 220); else aimSun(player.x, player.z);
    // swallows
    anim.swallows.forEach(b => {
      const a = clock * b.sp + b.ph; b.m.position.set(b.cx + Math.cos(a) * b.r, groundY(b.cx, b.cz) + b.h + Math.sin(a * 2.3) * 1.5, b.cz + Math.sin(a * 1.3) * b.r);
      b.m.rotation.y = -a + Math.PI; const fl = Math.sin(clock * 16 + b.ph) * 0.7; b.m.userData.wings[0].rotation.z = fl; b.m.userData.wings[1].rotation.z = -fl;
    });
    // dolphins: arcs out of the water now and then
    anim.dolphins.forEach(d => {
      const t = (clock * 0.35 + d.ph) % 6, x = d.x + Math.sin(clock * 0.05 + d.ph) * 60;
      if (t < 1.4) { const k = t / 1.4; d.m.visible = true; d.m.position.set(x + (k - 0.5) * 6, -0.6 + Math.sin(Math.PI * k) * 1.4, d.z); d.m.rotation.set(0, Math.PI / 2, 0); d.m.rotateX(-(k - 0.5) * 1.6); }
      else d.m.visible = false;
    });
    // goats graze slowly
    anim.goats.forEach(g => { const a = clock * 0.03 + g.ph; const x = g.x + Math.sin(a) * 3, z = g.z + Math.cos(a * 0.7) * 3; g.m.position.set(x, groundY(x, z), z); g.m.rotation.y = a + Math.PI / 2; });
    // the fleet sails away when it leaves
    anim.ships.forEach((sh, i) => {
      sh.gone = (sh.gone || 0) + ((sh.goneTarget || 0) - (sh.gone || 0)) * Math.min(1, dt * 0.014);
      const off = sh.gone * 2600; sh.m.position.set(sh.x + off * 0.3, -0.2 + Math.sin(clock * 0.8 + i) * 0.08, sh.z + off); sh.m.rotation.x = Math.sin(clock * 0.6 + i) * 0.025; sh.m.rotation.y = sh.r - (Math.PI / 2 + sh.r) * Math.min(1, sh.gone * 40);
      sh.m.visible = sh.gone < 0.98; const sail = sh.gone > 0.004; sh.m.userData.spread.visible = sail; sh.m.userData.furled.visible = !sail;
    });
    if (film) filmFrame(dt);
    if (plume.visible) movePlume();
    // ash falls around the player
    if (ashPts.visible) {
      const p = ashPts.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * (1.2 + (i % 7) * 0.15); if (y < 0) y += 40; p.setY(i, y); }
      p.needsUpdate = true; if (!film) ashPts.position.set(player.x, groundY(player.x, player.z), player.z);
    }
    people.forEach(p => { if (p.m.visible && p.y !== undefined) { const A = p.m.userData.arms, w = Math.sin(clock * (p.act === 'broom' ? 2.6 : 1.7) + p.ph);
      if (p.act === 'broom') { A[0].rotation.x = -0.62 + w * 0.14; A[1].rotation.x = -0.7 + w * 0.14; p.thing.rotation.y = w * 0.22; }
      else if (p.act === 'trowel') { A[1].rotation.x = -1.9 + w * 0.3; p.thing.position.y = -w * 0.14; }
      else if (p.act === 'talk') A[1].rotation.x = -0.85 + w * 0.22;
      p.m.rotation.y = p.ry + Math.sin(clock * 0.5 + p.ph) * (p.act === 'trowel' ? 0.02 : 0.18); p.m.rotation.z = Math.sin(clock * 0.9 + p.ph) * 0.012; p.m.position.y = p.y + Math.abs(Math.sin(clock * 0.9 + p.ph)) * 0.012; } });
    vents.forEach(v => { if (!v.visible) return; const u = v.userData, k = (clock * 0.22 + u.ph) % 1; v.position.set(u.x + Math.sin(clock * 0.6 + u.ph * 9) * 0.15 * k + k * 1.2, groundY(u.x, u.z) + 0.2 + k * 5, u.z); v.scale.setScalar(0.45 + k * 2.6); v.material.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.15)); });
    interact.forEach(m => { const f = m.userData.follow; if (f) m.position.set(f.position.x, f.position.y + 0.8, f.position.z); });
    if (springTrickle) springTrickle.material.opacity = 0.55 + 0.2 * Math.sin(clock * 6);
    if (film) sky.position.copy(camera.position);
    renderer.render(scene, camera);
    if (film && film.t >= film.dur) endCine();
  }

  function blocked(x, z) {
    if (H(x, z) < -0.9) return 'water';
    if (Math.abs(x) > 1000 || z < -1100 || z > 430) return 'edge';
    for (const c of colliders) if (!(c.from > stageNow) && Math.abs(x - c.x) < c.hw && Math.abs(z - c.z) < c.hd) return 'wall';
    return null;
  }
  function slopeAt(x, z, yaw) { const dx = -Math.sin(yaw), dz = -Math.cos(yaw); return (H(x + dx, z + dz) - H(x, z)); }

  return {
    ash: () => fx.ash, people: () => people, cine, endCine, cineActive: () => !!film, init, update, setTimeOfDay, setEffects, setStage, snapshot, GOALS, quake, shaking, pick, blocked, slopeAt, groundY,
    interactables: () => interact.map(m => m.userData),
    findInteract: (kind, id) => { const m = interact.find(o => o.userData.kind === kind && (!id || o.userData.id === id)); return m ? m.userData : null; },
    renderer: () => renderer, camera: () => camera, scene: () => scene
  };
})();
