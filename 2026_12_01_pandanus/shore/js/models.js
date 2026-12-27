/* ============================================================================
   js/models.js — Shapes and 3D models: stones, leaves, grass, wind sway, fruits, herbs, animals, trees
   ============================================================================ */
window.PS = window.PS || {};

PS.models = (function () {
  const M_ = {};
  /* ---------- Soft natural shapes ---------- */
  const rockGeoCache = [];
  /** Rounded, slightly lumpy stone (unit size) with a flatter base; 6 variants. */
  function rockGeo(k = 0, lite = false) {   // lite: the same stone with fewer faces, for a distance
    k = ((k % 6) + 6) % 6; const slot = lite ? k + 6 : k; if (rockGeoCache[slot]) return rockGeoCache[slot];
    const g = lite ? new THREE.SphereGeometry(1, 9, 6) : new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position, v = new THREE.Vector3(), s = k * 1.7 + 0.3;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      let d = 1 + 0.16 * Math.sin(v.x * 2.7 + s) * Math.sin(v.y * 2.3 + s * 1.3) + 0.1 * Math.sin(v.z * 3.1 + s * 0.7) + 0.04 * Math.sin((v.x + v.z) * 7 + s);
      v.multiplyScalar(d); if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.25;
      p.setXYZ(i, v.x, v.y * 0.8, v.z);
    }
    g.computeVertexNormals(); rockGeoCache[slot] = g; return g;
  }
  function rockMesh(mat, r, k, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(rockGeo(k), mat); m.scale.set(r * sx, r * sy, r * sz); return m; }
  /** Puffy foliage mass (unit size). */
  const blobGeoCache = {};
  function blobGeo(w = 16, h = 12) {
    const key = w + '_' + h; if (blobGeoCache[key]) return blobGeoCache[key];
    const g = new THREE.SphereGeometry(1, w, h), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.12 * Math.sin(v.x * 5) * Math.sin(v.y * 4.4) * Math.sin(v.z * 4.8)); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); blobGeoCache[key] = g; return g;
  }
  /** Joins geometries with their own matrices into one indexed geometry. Each item: [geometry, matrix, colour?, sway?];
      a colour paints that part (vertex colours), sway keeps the part's own height for the wind (see addWind). */
  function mergeGeos(list) {
    let nv = 0, ni = 0; const anyCol = list.some(([g, , c]) => c || g.attributes.color), anySway = list.some(q => q[3]);
    list.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = anyCol && new Float32Array(nv * 3).fill(1), sway = anySway && new Float32Array(nv);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3();
    let o = 0, k = 0;
    list.forEach(([g, mtx, c, sw]) => {
      const P = g.attributes.position, N = g.attributes.normal, n = P.count; nm.getNormalMatrix(mtx);
      const sk = sw ? Math.sqrt(v.setFromMatrixColumn(mtx, 0).length()) : 0;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i); if (sway) sway[o + i] = v.y * sk; v.applyMatrix4(mtx); pos[(o + i) * 3] = v.x; pos[(o + i) * 3 + 1] = v.y; pos[(o + i) * 3 + 2] = v.z;
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[(o + i) * 3] = v.x; nor[(o + i) * 3 + 1] = v.y; nor[(o + i) * 3 + 2] = v.z;
      }
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      if (col) { if (g.attributes.color) col.set(g.attributes.color.array, o * 3); if (c) for (let i = 0; i < n; i++) { col[(o + i) * 3] *= c.r; col[(o + i) * 3 + 1] *= c.g; col[(o + i) * 3 + 2] *= c.b; } }
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[k++] = a[i] + o; } else for (let i = 0; i < n; i++) idx[k++] = o + i;
      o += n;
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (sway) out.setAttribute('sway', new THREE.BufferAttribute(sway, 1));
    out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
  }
  /** Repeats a texture along a part by its own uv, so parts of different length can share one material. */
  function uvScale(g, u, v) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return g; }

  /* ---------- Baking: the many small parts of one object become one mesh per material (far fewer draw calls) ---------- */
  const paintMats = {}, swayMats = new Map(), sharedMats = {};
  /** One material for all plants of a kind (made on first use). */
  const shared = (key, make) => sharedMats[key] || (sharedMats[key] = make());
  /** Plain matt colour without a picture: such parts all share one material and keep their colour in the vertices. */
  const isPaint = q => q.type === 'MeshLambertMaterial' && !q.map && !q.transparent && !q.vertexColors && !(q.userData && q.userData.wind) && q.emissive.getHex() === 0;
  function swayMat(q) {   // copy of a wind material that reads the height of each part from the 'sway' attribute
    if (!swayMats.has(q)) { const c = addWind(q.clone(), ...q.userData.wind); c.defines = Object.assign({}, c.defines, { USE_SWAY: '' }); swayMats.set(q, c); }
    return swayMats.get(q);
  }
  const flat = m4 => { const e = m4.elements; return Math.abs(e[5] - 1) < 1e-4 && Math.abs(e[13]) < 1e-4 && Math.abs(e[1]) + Math.abs(e[9]) < 1e-4; };
  /** Merge every visible mesh under root, except inside the nodes in keep (they are hidden or moved on their own). */
  function bake(root, keep = []) {
    const stop = new Set(keep), sets = new Map(), old = [];
    const walk = (o, mtx) => {
      o.children.forEach(ch => {
        if (stop.has(ch) || ch.isInstancedMesh || ch.isSprite || ch.isLight) return;
        ch.updateMatrix(); const rel = mtx.clone().multiply(ch.matrix);
        if (ch.isMesh && ch.visible && !Array.isArray(ch.material)) {
          const q = ch.material, wind = q.userData && q.userData.wind, paint = isPaint(q);
          const key = paint ? 'paint' + q.side : (q.map || wind || q.vertexColors) ? q.uuid : [q.type, q.color && q.color.getHex(), q.emissive && q.emissive.getHex(), q.specular && q.specular.getHex(), q.shininess, q.side, q.transparent, q.opacity].join();
          if (!sets.has(key)) sets.set(key, { q, paint, wind, list: [], cast: false, receive: false, depth: null });
          const s = sets.get(key); s.list.push([ch.geometry, rel, paint ? q.color : null]);
          s.cast = s.cast || ch.castShadow; s.receive = s.receive || ch.receiveShadow; s.depth = s.depth || ch.customDepthMaterial; old.push(ch);
        }
        walk(ch, rel);
      });
    };
    walk(root, new THREE.Matrix4());
    if (old.length <= sets.size) return root;   // nothing to gain
    old.forEach(o => { if (o.children.length) { const g = new THREE.Group(); g.position.copy(o.position); g.quaternion.copy(o.quaternion); g.scale.copy(o.scale); o.children.slice().forEach(c => { if (!old.includes(c)) g.add(c); }); if (g.children.length) o.parent.add(g); } o.parent.remove(o); });
    const tidy = o => { o.children.slice().forEach(c => { if (stop.has(c)) return; tidy(c); if (c.type === 'Group' && !c.children.length) o.remove(c); }); }; tidy(root);
    sets.forEach(s => {
      let mat = s.q;
      if (s.paint) mat = paintMats[s.q.side] || (paintMats[s.q.side] = new THREE.MeshLambertMaterial({ vertexColors: true, side: s.q.side }));
      else if (s.wind && s.list.some(([, m4]) => !flat(m4))) { mat = swayMat(s.q); s.list.forEach(q => { q[3] = true; }); }
      const mesh = new THREE.Mesh(mergeGeos(s.list), mat); mesh.castShadow = s.cast; mesh.receiveShadow = s.receive;
      if (s.depth) mesh.customDepthMaterial = s.depth; root.add(mesh);
    });
    return root;
  }
  /** Finished plant: the parts you gather become one group (hidden together), everything else is baked by material. */
  function finishPlant(group, body, fruitMeshes) {
    const keep = [];
    if (fruitMeshes.length) { const fg = new THREE.Group(); fruitMeshes.forEach(f => fg.add(f)); bake(fg); group.add(fg); keep.push(fg); fruitMeshes.length = 0; fruitMeshes.push(fg); }
    if (group.userData.flowers) keep.push(group.userData.flowers);
    bake(body, keep);
  }

  /** Bent leaf strip (frond, fern), pivot at its base, lying along +y before rotation. */
  /** Jointed stalk textures. 'bamboo': green culm with pale node rings, laid out along u (for a tube along its length);
      'cane': sugarcane, purple-red with a whitish waxy band under each node, laid out along v (for an upright cylinder). */
  const stalkTexCache = {};
  function stalkTexture(kind) {
    if (stalkTexCache[kind]) return stalkTexCache[kind];
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    if (kind === 'bamboo') {
      const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#4c7a2e'); g.addColorStop(0.45, '#86b452'); g.addColorStop(1, '#3f6a26');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(230,240,170,${0.05 + Math.random() * 0.08})`; x.fillRect(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 20, 1); }
      x.fillStyle = '#dfe9a6'; x.fillRect(122, 0, 3, 128); x.fillStyle = 'rgba(40,60,20,0.55)'; x.fillRect(125, 0, 3, 128);   // node ring
    } else {
      const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, '#5e2a3a'); g.addColorStop(0.45, '#9a4a5c'); g.addColorStop(1, '#5a2836');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      for (let k = 0; k < 30; k++) { x.fillStyle = `rgba(255,220,200,${0.05 + Math.random() * 0.06})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1, 8 + Math.random() * 30); }
      const w = x.createLinearGradient(0, 96, 0, 120); w.addColorStop(0, 'rgba(225,220,230,0)'); w.addColorStop(1, 'rgba(225,220,230,0.6)');
      x.fillStyle = w; x.fillRect(0, 96, 128, 24);                                   // waxy bloom just below the node
      x.fillStyle = '#c9a86a'; x.fillRect(0, 120, 128, 4); x.fillStyle = 'rgba(60,30,30,0.6)'; x.fillRect(0, 124, 128, 4);   // node with its root ring
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; stalkTexCache[kind] = t; return t;
  }
  function frondGeo(w, L, droop, fold, segs = 6) {
    const g = new THREE.PlaneGeometry(w, L, 2, segs), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const n = (p.getY(i) + L / 2) / L, a = Math.abs(p.getX(i)) / (w / 2); p.setZ(i, n * n * droop + a * fold); }
    g.translate(0, L / 2, 0); g.computeVertexNormals(); return g;
  }
  /** A feather-shaped (pinnate) palm leaf along +y, drooping towards +z: a midrib with many narrow pointed leaflets.
      Coloured by vertex colours; `dry` gives the straw and brown of a fallen frond. */
  const pinnateCache = {};
  function pinnateGeo(len, droop, dry = false) {
    const key = [len, droop, dry].join(); if (pinnateCache[key]) return pinnateCache[key];
    let sd = 1009; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const pos = [], col = [], c = new THREE.Color(), tones = dry ? [0xc2a35a, 0xa9843f, 0x8c6a38, 0xd0b877] : [0x3f7a2e, 0x4f8f36, 0x35692a, 0x5d9a3c];
    const tri = (hex, ...p) => { c.setHex(hex); p.forEach(q => { pos.push(q[0], q[1], q[2]); col.push(c.r, c.g, c.b); }); };
    const rib = u => [0, u * len, u * u * droop], n = 30;
    for (let i = 0; i < n; i++) {
      const u = 0.1 + i / n * 0.9, w = 0.035 * len / 2.4 + 0.012;
      [-1, 1].forEach(sd2 => {
        const L = len * (0.2 + 0.06 * Math.sin(u * 3)) * (1 - 0.55 * u * u) * (0.85 + R() * 0.3), a = rib(u), lean = 0.55 + R() * 0.25;
        const tip = [sd2 * L * 0.8, a[1] + L * lean, a[2] + (R() - 0.6) * L * 0.35], mx = sd2 * L * 0.42, my = a[1] + L * lean * 0.45, mz = a[2] + L * 0.06;
        const tone = tones[Math.floor(R() * 4)];
        tri(tone, a, [mx, my - w, mz], [mx, my + w, mz]); tri(tone, [mx, my - w, mz], tip, [mx, my + w, mz]);
      });
    }
    for (let i = 0; i < 12; i++) {   // the midrib
      const a = rib(i / 12), b = rib((i + 1) / 12), w = 0.022 * (1 - i / 14), hex = dry ? 0x7a5c30 : 0x6f8a3a;
      tri(hex, [a[0] - w, a[1], a[2] + 0.004], [a[0] + w, a[1], a[2] + 0.004], [b[0] + w, b[1], b[2] + 0.004]); tri(hex, [a[0] - w, a[1], a[2] + 0.004], [b[0] + w, b[1], b[2] + 0.004], [b[0] - w, b[1], b[2] + 0.004]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    return pinnateCache[key] = g;
  }
  /** A piece of driftwood lying along y: uneven girth, broken ends and the stubs of branches. */
  const driftCache = {};
  function driftGeo(r0, r1, len) {
    const key = [r0, r1, len].join(); if (driftCache[key]) return driftCache[key];
    const side = new THREE.CylinderGeometry(r0, r1, len, 14, 12), p = side.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), t = v.y / len, k = 1 + 0.1 * Math.sin(a * 3 + t * 7) + 0.07 * Math.sin(a * 7 - t * 19);
      const end = Math.abs(t) > 0.49 ? Math.sin(a * 5 + t * 9) * 0.035 : 0;   // splintered ends
      if (Math.hypot(v.x, v.z) > 1e-4) p.setXYZ(i, v.x * k + Math.sin(t * 4.5) * r1 * 0.45, v.y + end * len * 0.6, v.z * k); else p.setX(i, v.x + Math.sin(t * 4.5) * r1 * 0.45);
    }
    side.computeVertexNormals();
    const parts = [[side, new THREE.Matrix4()]], q = new THREE.Quaternion(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
    [[-0.22, 0.4], [0.14, 3.6], [0.3, 1.9]].forEach(([t, a]) => {
      const d = new THREE.Vector3(Math.cos(a), 0.7, Math.sin(a)).normalize(), L = r1 * 1.3; q.setFromUnitVectors(up, d);
      m.compose(new THREE.Vector3(Math.sin(t * 4.5) * r1 * 0.45, t * len, 0).addScaledVector(d, r1 * 0.8 + L / 2), q, new THREE.Vector3(1, 1, 1));
      parts.push([new THREE.CylinderGeometry(r1 * 0.14, r1 * 0.36, L, 7), m.clone()]);
    });
    return driftCache[key] = mergeGeos(parts);
  }
  /** Fern rosette made of 7 arching fronds. */
  let fernGeoCache = null;
  function fernGeo() {
    if (fernGeoCache) return fernGeoCache;
    const parts = [], m = new THREE.Matrix4(), e = new THREE.Euler();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      e.set(0.75 + (i % 2) * 0.2, -a, 0, 'YXZ'); m.makeRotationFromEuler(e);
      parts.push([frondGeo(0.42, 1.25, 0.45, 0.04, 4), m.clone()]);
    }
    fernGeoCache = mergeGeos(parts); return fernGeoCache;
  }
  /** Tuft of thin curved grass blades with colour from dark base to light tip; normals point up for soft even light. */
  function grassTuftGeo() {
    const pos = [], col = [], nor = [], idx = []; let vi = 0;
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2 + b * 0.7, lean = 0.18 + (b % 3) * 0.1, h = 0.14 + ((b * 37) % 10) / 10 * 0.38, w = 0.016 + (b % 2) * 0.007;
      const ox = Math.cos(a) * 0.05, oz = Math.sin(a) * 0.05, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
      for (let k = 0; k <= 3; k++) {
        const t = k / 3, cx = ox + dx * lean * t * t * h * 2.2, cz = oz + dz * lean * t * t * h * 2.2, y = h * t, ww = w * (1 - t);
        pos.push(cx - px * ww, y, cz - pz * ww, cx + px * ww, y, cz + pz * ww);
        const dryTip = b % 5 === 0 ? t * t : 0, c0 = [0.19 + t * 0.2 + dryTip * 0.16 + (b % 3) * 0.015, 0.36 + t * 0.27 + dryTip * 0.02, 0.13 + t * 0.09];
        col.push(...c0, ...c0); nor.push(0, 1, 0, 0, 1, 0);
        if (k < 2) idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2, vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3); else if (k < 3) idx.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 1);   // both windings, so both sides are lit alike
        vi += 2;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  /** The same tuft seen from afar: six broad single-triangle blades instead of twelve finely curved ones (12 triangles, not 120). */
  function grassFarGeo() {
    const pos = [], col = [], nor = [], idx = [];
    for (let b = 0; b < 6; b++) {
      const a = b * 1.047 + 0.4, h = 0.3 + (b % 3) * 0.07, w = 0.04, dx = Math.cos(a), dz = Math.sin(a), n = b * 3;
      pos.push(dx * 0.05 + dz * w, 0, dz * 0.05 - dx * w, dx * 0.05 - dz * w, 0, dz * 0.05 + dx * w, dx * (0.05 + h * 0.6), h, dz * (0.05 + h * 0.6));
      col.push(0.23, 0.42, 0.15, 0.23, 0.42, 0.15, 0.39, 0.62, 0.22); for (let k = 0; k < 3; k++) nor.push(0, 1, 0); idx.push(n, n + 1, n + 2, n, n + 2, n + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  const windUniform = { value: 0 };
  /** Grass and ferns sway in the wind (vertex shader bend, stronger towards the tips). */
  function addWind(mat, strength, flutter = 0) {
    mat.userData.wind = [strength, flutter];
    mat.customProgramCacheKey = () => `wind_${strength}_${flutter}`;   // the strength is written into the shader: without its own key, materials of different strength shared one program
    mat.onBeforeCompile = sh => {
      sh.uniforms.uWind = windUniform;
      sh.vertexShader = 'uniform float uWind;\n#ifdef USE_SWAY\nattribute float sway;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float wph = modelMatrix[3].x * 0.31 + modelMatrix[3].z * 0.23;
        #ifdef USE_INSTANCING
          wph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
        #endif
        float wy = position.y;
        #ifdef USE_SWAY
          wy = sway;   // a merged part keeps its own height
        #endif
        float wb = wy * wy * ${strength.toFixed(4)};
        transformed.x += sin(uWind * 1.7 + wph) * wb; transformed.z += cos(uWind * 1.3 + wph * 1.4) * wb * 0.6;
        ${flutter ? `float fl = sin(uWind * 7.3 + position.x * 2.1 + position.z * 1.7 + wph) * ${flutter.toFixed(3)} * min(1.0, wy * 0.4);
        transformed.y += fl; transformed.x += fl * 0.6;` : ''}`);
    };
    return mat;
  }

  /** Leaf cards cast lace-like shadows (sun flecks through the gaps), swaying with the same wind as the leaves. */
  function leafShadow(mesh, map, wind, flutter) {
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.35 });
    if (wind) addWind(dm, wind, flutter || 0);
    mesh.customDepthMaterial = dm; mesh.castShadow = true;
    return mesh;
  }

  const taper = (...a) => M_.taper(...a);   // from herbs.js, loaded right after this file
  const geoCache = {};
  const latheGeo = pts => geoCache[pts.join()] || (geoCache[pts.join()] = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 18));
  function coconutGeo() {
    if (geoCache.coco) return geoCache.coco;
    const g = new THREE.SphereGeometry(0.2, 18, 14), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), k = 1 + 0.07 * Math.cos(3 * a) * (1 - Math.abs(v.y) / 0.2); p.setXYZ(i, v.x * k, v.y * 1.2, v.z * k); }
    g.computeVertexNormals(); return geoCache.coco = g;
  }
  /** Carambola: a waxy body with five deep ribs. */
  function starGeo() {
    if (geoCache.star) return geoCache.star;
    const g = new THREE.SphereGeometry(1, 40, 18), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), k = 0.42 + 0.58 * Math.pow(Math.abs(Math.cos(a * 2.5)), 2.2); p.setXYZ(i, v.x * 0.085 * k, v.y * 0.135, v.z * 0.085 * k); }
    g.computeVertexNormals(); return geoCache.star = g;
  }
  /** Rambutan: a small fruit bristling with soft bent hairs. */
  function hairyGeo() {
    if (geoCache.hairy) return geoCache.hairy;
    const parts = [[new THREE.SphereGeometry(0.046, 10, 8), new THREE.Matrix4()]], hair = new THREE.ConeGeometry(0.005, 0.034, 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (let k = 0; k < 46; k++) { const y = 1 - 2 * (k + 0.5) / 46, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(k * 2.39996) * r, y, Math.sin(k * 2.39996) * r); q.setFromUnitVectors(up, d.clone().add(new THREE.Vector3(d.z * 0.5, -0.25, -d.x * 0.5)).normalize()); m.compose(d.multiplyScalar(0.057), q, one); parts.push([hair, m.clone()]); }
    return geoCache.hairy = mergeGeos(parts);
  }

  /* ---------- Fruits with their real shape and colour (as they hang on the plant) ---------- */
  /** Smooth rounded fruit with soft knobs (unit of metres): r radius, sx/sy stretch, n knobs, amp their height. */
  const bumpyCache = {};
  function bumpy(r, sx = 1, sy = 1, n = 40, amp = 0.07) {
    const key = [r, sx, sy, n, amp].join(); if (bumpyCache[key]) return bumpyCache[key];
    const g = new THREE.SphereGeometry(1, 22, 16), p = g.attributes.position, v = new THREE.Vector3(), seeds = [];
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - y * y), a = i * 2.39996; seeds.push(new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s)); }
    const reach = 2.2 / Math.sqrt(n);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); let near = 9; for (const q of seeds) { const d = v.distanceTo(q); if (d < near) near = d; }
      v.multiplyScalar(r * (1 + amp * Math.max(0, 1 - near / reach * 1.4))); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sx);
    }
    g.computeVertexNormals(); return bumpyCache[key] = g;
  }
  const fruitMatCache = {};
  const fMat = hex => fruitMatCache[hex] || (fruitMatCache[hex] = new THREE.MeshLambertMaterial({ color: hex }));
  const stalkMat = () => fMat('#5b6b32');
  function hangStalk(g, len) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), stalkMat()); st.position.y = len / 2; g.add(st); }
  /** One fruit (or bunch / cluster) as a group hanging from its origin; i varies ripeness colours. */
  function makeFruit(p, i = 0, rand = Math.random) {
    const g = new THREE.Group(), id = p.id;
    if (id === 'banana') {   // bunch: hands of curved fingers pointing upwards, purple bud ("banana heart") below
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 5), fMat('#4f6b2c')); stalk.position.y = -0.55; g.add(stalk);
      const fingerGeo = new THREE.TorusGeometry(0.2, 0.034, 5, 8, 1.15);
      for (let h = 0; h < 4; h++) {
        const y = -0.12 - h * 0.24, n = 6;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + h * 0.4;
          const f = new THREE.Mesh(fingerGeo, fMat(h === 0 ? '#b8c23a' : '#8fb43a'));
          f.position.set(Math.cos(a) * 0.17, y, Math.sin(a) * 0.17);
          f.rotation.set(0, -a, Math.PI / 2 - 0.35); g.add(f);
        }
      }
      const bud = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 7), fMat('#6e2440')); bud.rotation.x = Math.PI; bud.position.y = -1.3; g.add(bud);
      return g;
    }
    if (id === 'fan_palm') {   // hanging cluster of small round fruits, red to black
      hangStalk(g, 0.3);
      for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), fMat(k % 3 === 0 ? '#8e2a22' : '#2a1c1c')); m.position.set(Math.cos(k * 2.4) * 0.07, -0.3 - (k % 3) * 0.06, Math.sin(k * 2.4) * 0.07); g.add(m); }
      return g;
    }
    if (id === 'coconut') {   // slightly three-sided husk with its brown calyx
      const m = new THREE.Mesh(coconutGeo(), fMat(i % 3 === 2 ? '#8a6a3a' : '#6f9a3a')); g.add(m);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 6, 0, 6.29, 0, 1.2), fMat('#8a7a42')); cap.position.y = 0.17; cap.scale.y = 0.6; g.add(cap); return g;
    }
    if (id === 'papaya') { const m = new THREE.Mesh(latheGeo([[0, -0.21], [0.07, -0.19], [0.118, -0.1], [0.12, 0], [0.095, 0.1], [0.05, 0.18], [0, 0.2]]), fMat(['#7fa83a', '#c4b03a', '#ef9a3a'][i % 3])); m.position.y = -0.18; g.add(m); return g; }
    if (id === 'jackfruit') { const m = new THREE.Mesh(bumpy(0.22, 1, 1.75, 150, 0.06), fMat(i % 2 ? '#a9b24a' : '#8fa63e')); m.position.y = -0.36; g.add(m); hangStalk(g, 0.04); return g; }
    if (id === 'breadfruit') { hangStalk(g, 0.12); const m = new THREE.Mesh(bumpy(0.19, 1, 1.05, 120, 0.035), fMat('#8dbb4e')); m.position.y = -0.18; g.add(m); return g; }
    if (id === 'soursop') {   // heart-shaped, studded with soft curved spines
      hangStalk(g, 0.1); const m = new THREE.Mesh(bumpy(0.135, 1, 1.4, 44, 0.3), fMat('#5f9a40')); m.position.y = -0.2; m.rotation.z = 0.15; g.add(m); return g;
    }
    if (id === 'mango') {   // oval, on a long stalk; green with orange-red blush when ripe
      hangStalk(g, 0.28); const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 8), fMat(['#8fb83c', '#e8892f', '#d9542f'][i % 3])); m.scale.set(0.82, 1.25, 0.7); m.position.y = -0.1; g.add(m); return g;
    }
    if (id === 'avocado') {   // pear shape, dark green
      hangStalk(g, 0.12);
      const pts = [[0, -0.2], [0.07, -0.19], [0.1, -0.12], [0.085, -0.03], [0.05, 0.04], [0.035, 0.08], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y));
      const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 9), fMat('#2f4f25')); m.position.y = -0.1; g.add(m); return g;
    }
    if (id === 'guava') { hangStalk(g, 0.1); const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 9, 8), fMat(i % 2 ? '#c9d46a' : '#a9c454')); m.scale.set(1, 1.12, 1); m.position.y = -0.1; g.add(m); return g; }
    if (id === 'starfruit') {   // five sharp ribs, star-shaped in cross-section, waxy yellow
      hangStalk(g, 0.08);
      const m2 = new THREE.Mesh(starGeo(), fMat(i % 2 ? '#e8d23a' : '#c9cf48')); m2.position.y = -0.13; g.add(m2); return g;
    }
    if (id === 'rambutan') {   // cluster of red fruits covered in soft curled hairs
      hangStalk(g, 0.15);
      for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(hairyGeo(), fMat(k % 3 ? '#d4283a' : '#e8653a')); m.position.set(Math.cos(k * 1.1) * 0.065, -0.04 - (k % 3) * 0.055, Math.sin(k * 1.1) * 0.065); m.rotation.set(k, k * 2, 0); g.add(m); }
      return g;
    }
    if (id === 'moringa') {   // long thin three-sided "drumstick" pods
      for (let k = 0; k < 3; k++) { const x = (k - 1) * 0.07, m = new THREE.Mesh(taper([new THREE.Vector3(x * 0.3, 0, 0), new THREE.Vector3(x, -0.3, 0.02 * k), new THREE.Vector3(x * 1.5, -0.62, 0), new THREE.Vector3(x * 1.7, -0.86, 0.015)], 0.02, 0.008, 10, 3), fMat('#6f9a3e')); g.add(m); }
      return g;
    }
    if (id === 'pineapple') {   // oval golden fruit covered in hexagonal eyes, with a tuft of stiff leaves on top
      if (!fruitMatCache.pineappleSkin) {   // golden skin with a lattice of brown hexagonal eyes
        const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
        x.fillStyle = '#d9a83c'; x.fillRect(0, 0, 128, 128);
        for (let r = 0; r < 9; r++) for (let k = 0; k < 9; k++) {
          const cx = k * 16 + (r % 2) * 8, cy = r * 16;
          x.fillStyle = '#b07a2c'; x.beginPath(); for (let h = 0; h < 6; h++) x.lineTo(cx + Math.cos(h * 1.047) * 7, cy + Math.sin(h * 1.047) * 7); x.fill();
          x.fillStyle = '#5a3a1a'; x.beginPath(); x.arc(cx, cy, 1.6, 0, 6.3); x.fill();
        }
        fruitMatCache.pineappleSkin = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c) });
      }
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), fruitMatCache.pineappleSkin); m.scale.set(1, 1.45, 1); g.add(m);
      const parts = [], mm = new THREE.Matrix4(), e = new THREE.Euler(), leafG = new THREE.SphereGeometry(0.06, 6, 4); leafG.scale(0.18, 1.2, 0.35);
      for (let k = 0; k < 9; k++) { e.set(Math.sin(k * 0.7) * 0.5, 0, -Math.cos(k * 0.7) * 0.5); mm.makeRotationFromEuler(e); mm.setPosition(Math.cos(k * 0.7) * 0.02, 0.2 + (k % 3) * 0.015, Math.sin(k * 0.7) * 0.02); parts.push([leafG, mm.clone()]); }
      g.add(new THREE.Mesh(mergeGeos(parts), fMat('#4f7a48')));
      return g;
    }
    if (id === 'chili') {   // slender curved pod with a green cap
      g.add(new THREE.Mesh(taper([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.006, -0.045, 0), new THREE.Vector3(0.022, -0.085, 0), new THREE.Vector3(0.045, -0.11, 0)], 0.018, 0.002, 10, 8), fMat(i % 4 === 1 ? '#e8641f' : '#d42a1f')));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 5, 0, 6.29, 0, 1.6), fMat('#4f7a32')); g.add(cap); return g;
    }
    if (id === 'pandanus') {   // big round syncarp of closely packed wedge-shaped keys
      hangStalk(g, 0.15);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), fMat('#8a8a32')); core.position.y = -0.22; g.add(core);
      const n = 70, key = new THREE.CylinderGeometry(0.046, 0.022, 0.085, 6, 1, true), tipG = new THREE.ConeGeometry(0.046, 0.028, 6, 1, true), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), a0 = [], a1 = [];
      for (let k = 0; k < n; k++) {
        const y = 1 - 2 * (k + 0.5) / n, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(k * 2.39996) * r, y, Math.sin(k * 2.39996) * r); q.setFromUnitVectors(up, d);
        mm.compose(new THREE.Vector3(d.x * 0.165, -0.22 + d.y * 0.19, d.z * 0.165), q, one); a0.push([key, mm.clone()]);
        mm.compose(new THREE.Vector3(d.x * 0.218, -0.22 + d.y * 0.25, d.z * 0.218), q, one); a1.push([tipG, mm.clone()]);
      }
      g.add(new THREE.Mesh(mergeGeos(a0), fMat(i % 2 ? '#e0a030' : '#a9a23a'))); g.add(new THREE.Mesh(mergeGeos(a1), fMat(i % 2 ? '#d9582a' : '#7a8a32')));
      return g;
    }
    if (id === 'cerbera') { hangStalk(g, 0.1); const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), fMat(['#6f9a3a', '#b8403a', '#4a1f3a'][i % 3])); m.scale.set(0.9, 1.35, 0.9); m.position.y = -0.12; g.add(m); return g; }
    if (id === 'takamaka') { hangStalk(g, 0.06); const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), fMat(i % 3 ? '#7aa83a' : '#b0a04a')); m.position.y = -0.07; g.add(m); return g; }
    if (id === 'tropical_almond') { hangStalk(g, 0.05); const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), fMat(i % 3 === 2 ? '#c8402a' : '#9ab83c')); m.scale.set(0.7, 1.4, 1.1); m.position.y = -0.08; g.add(m); return g; }
    if (id === 'mangrove') {   // a propagule: long green cigar hanging from a brown fruit cap
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), fMat('#7a5a32')); cap.position.y = -0.04; g.add(cap);
      const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.009, 0.42, 6), fMat(i % 2 ? '#5f7a34' : '#6f8a3a')); pr.position.y = -0.27; g.add(pr); hangStalk(g, 0.03); return g;
    }
    if (id === 'casuarina') {   // a small woody cone with rows of open valves
      hangStalk(g, 0.04); const m = new THREE.Mesh(bumpy(0.036, 1, 1.4, 30, 0.16), fMat(i % 3 ? '#7a5a3a' : '#8a8a4a')); m.position.y = -0.06; g.add(m); return g;
    }
    if (id === 'fish_poison') {   // square-based lantern: rounded edges, narrowing to two sepals at the tip
      hangStalk(g, 0.08); const geo = new THREE.SphereGeometry(0.1, 24, 16), at = geo.attributes.position;
      for (let v = 0; v < at.count; v++) {
        const x = at.getX(v), y = at.getY(v), z = at.getZ(v), t = (y + 0.1) / 0.2, a = Math.atan2(z, x), c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), k = (1 / Math.pow(c, 0.75)) * (0.62 + 0.42 * t);
        at.setXYZ(v, x * k, y * 1.05, z * k);
      }
      geo.computeVertexNormals(); const m = new THREE.Mesh(geo, fMat(i % 3 ? '#8a9a48' : '#8a6a42')); m.position.y = -0.16; g.add(m);
      [-1, 1].forEach(sd => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6), fMat('#6a7a3a')); s.scale.set(1, 0.5, 0.7); s.position.set(sd * 0.018, -0.268, 0); g.add(s); });
      return g;
    }
    if (id === 'thespesia') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), fMat(i % 2 ? '#f2d02e' : '#6a7a3a')); m.scale.set(1, 0.7, 1); g.add(m); return g; }
    if (id === 'dragonfruit') {   // magenta egg with broad green-tipped scales
      const m = new THREE.Mesh(latheGeo([[0, -0.11], [0.05, -0.095], [0.082, -0.04], [0.082, 0.025], [0.06, 0.08], [0.025, 0.11], [0, 0.115]]), fMat('#d8357a')); g.add(m);
      for (let k = 0; k < 16; k++) {
        const a = k * 2.39996, y = -0.07 + (k / 16) * 0.16, r = 0.083 * Math.sqrt(1 - (y / 0.125) ** 2), o = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), at = o.clone().multiplyScalar(r * 0.92).setY(y);
        const mid = at.clone().addScaledVector(o, 0.02).setY(y + 0.028), tip = at.clone().addScaledVector(o, 0.036).setY(y + 0.055);
        g.add(new THREE.Mesh(taper([at, mid], 0.018, 0.009, 4, 5), fMat('#d8357a'))); g.add(new THREE.Mesh(taper([mid, tip], 0.009, 0.001, 3, 5), fMat('#8ab04a')));
      }
      return g;
    }
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 7), fMat(p.fruitColor || '#ebba62')); g.add(m);
    return g;
  }

  /* ---------- Herbs, shrubs and vines as soft 3D plants ---------- */
  const herbMatCache = {};
  function herbMat(kind, hex) {
    const k = kind + hex;
    return herbMatCache[k] || (herbMatCache[k] = addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getHerbLeafTexture(kind, hex), alphaTest: 0.45, side: THREE.DoubleSide }), 0.012));
  }
  /* ---------- Animals as small 3D models; each faces +z (its walking direction) ---------- */
  const faunaCache = {};
  const cachedFauna = (key, make) => faunaCache[key] || (faunaCache[key] = make());
  function createFauna3D(id) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const part = (geo, hex, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, mat) => {
      const m = new THREE.Mesh(geo, mat || fMat(hex)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true; body.add(m); return m;
    };
    const S = (r, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h), C = (r0, r1, l, n = 6) => new THREE.CylinderGeometry(r0, r1, l, n);
    const eye = (x, y, z, r = 0.012) => part(S(r, 6, 5), '#111111', x, y, z);
    /** Big friendly eye: glossy dark iris (with a coloured ring if given) and a bright catch-light. */
    const friendlyEye = (x, y, z, r, sd, ring) => {
      if (ring) part(S(r * 1.15, 14, 10), ring, x, y, z - r * 0.15);
      part(S(r, 14, 10), null, x, y, z, 1, 1, 1, 0, 0, 0, new THREE.MeshPhongMaterial({ color: 0x15110e, shininess: 120, specular: 0xffffff }));
      const hl = part(S(r * 0.32, 8, 6), null, x + sd * r * 0.25, y + r * 0.45, z + r * 0.75, 1, 1, 1, 0, 0, 0, new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.castShadow = false;
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const tube = (pts, r0, r1, hex, seg = 10, rad = 8, mat) => part(taper(pts, r0, r1, seg, rad), hex, 0, 0, 0, 1, 1, 1, 0, 0, 0, mat);
    /** A smooth body turned along z from [z, radius] pairs. */
    const spindle = (prof, segs = 24) => { const g2 = new THREE.LatheGeometry(prof.map(([z, r]) => new THREE.Vector2(r, z)), segs); g2.rotateX(Math.PI / 2); return g2; };
    /** A thin fin or membrane in the upright y-z plane from an outline of [z, y] points. */
    const fin = (pts, hex, x = 0, mat) => {
      const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i += 2) sh.quadraticCurveTo(pts[i][0], pts[i][1], ...(pts[i + 1] || pts[0]));
      const g2 = new THREE.ShapeGeometry(sh, 10); g2.rotateY(-Math.PI / 2);
      const m = part(g2, hex, x, 0, 0, 1, 1, 1, 0, 0, 0, mat || new THREE.MeshLambertMaterial({ color: new THREE.Color(hex), side: THREE.DoubleSide })); return m;
    };
    if (id === 'fish') {   // reef fish: deep oval body tapering to a slim tail stalk, banded skin, forked yellow tail and soft fins
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
      const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#ffe066'); gr.addColorStop(0.22, '#3fb8d8'); gr.addColorStop(1, '#2a7fa8'); x.fillStyle = gr; x.fillRect(0, 0, 256, 128);
      x.fillStyle = 'rgba(16,60,110,0.55)'; [44, 70].forEach(y => { x.fillRect(0, y, 256, 9); });   // bands across the body (v runs from tail to snout)
      x.strokeStyle = 'rgba(255,255,255,0.28)'; for (let q = 0; q < 16; q++) for (let k = 0; k < 16; k++) { x.beginPath(); x.arc(k * 17 + (q % 2) * 8, q * 8 + 4, 6, 0.3, 2.8); x.stroke(); }
      const skin = new THREE.MeshPhongMaterial({ map: new THREE.CanvasTexture(c), shininess: 70, specular: 0x446677 });
      part(spindle([[-0.1, 0.012], [-0.08, 0.016], [-0.05, 0.036], [-0.01, 0.058], [0.03, 0.062], [0.07, 0.048], [0.1, 0.024], [0.114, 0.008], [0.116, 0]]), null, 0, 0, 0, 0.45, 1, 1, 0, 0, 0, skin);
      fin([[-0.092, 0.012], [-0.12, 0.05], [-0.162, 0.07], [-0.13, 0.02], [-0.128, 0], [-0.13, -0.02], [-0.162, -0.07], [-0.12, -0.05], [-0.092, -0.012]], '#ffd23a');
      fin([[0.05, 0.052], [0.02, 0.098], [-0.035, 0.092], [-0.05, 0.062], [-0.072, 0.022], [-0.02, 0.045]], '#f4c838');
      fin([[0.0, -0.054], [-0.03, -0.088], [-0.058, -0.074], [-0.055, -0.04], [-0.07, -0.022], [-0.035, -0.045]], '#f4c838');
      [-1, 1].forEach(sd => {
        const f = fin([[0.04, -0.012], [0.015, 0.006], [-0.008, -0.014], [0.012, -0.036], [0.038, -0.024]], '#e8d868', sd * 0.031); f.rotation.y = sd * 0.35; f.position.z = sd * 0.0;
        friendlyEye(sd * 0.022, 0.012, 0.078, 0.01, sd, '#f2e6a0');
      });
    } else if (id === 'crab') {   // broad red-orange shell with a toothed front edge, two claws, four pairs of jointed walking legs
      const shell = cachedFauna('crabshell', () => {
        const g2 = new THREE.SphereGeometry(0.09, 40, 20), q = g2.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < q.count; i++) {
          v.fromBufferAttribute(q, i); const a = Math.atan2(v.z, v.x), front = Math.max(0, v.z / 0.09), edge = 1 - Math.min(1, Math.abs(v.y) / 0.035);
          const k = (1.22 + 0.16 * front) * (1 + Math.max(0, Math.sin(a * 17)) * 0.09 * front * edge);
          v.x *= k; v.z *= 0.95; v.y *= v.y > 0 ? 0.5 + 0.05 * Math.sin(v.x * 90) * Math.sin(v.z * 80) : 0.3; q.setXYZ(i, v.x, v.y, v.z);
        }
        g2.computeVertexNormals(); return g2;
      });
      part(shell, '#d4552f', 0, 0.072, 0);
      part(S(0.085, 20, 10), '#e8b890', 0, 0.062, -0.004, 1.05, 0.22, 0.8);   // pale underside
      [-1, 1].forEach(sd => {
        for (let k = 0; k < 4; k++) {
          const z = 0.035 - k * 0.032, spread = (k - 1.2) * 0.032, hip = V(sd * 0.085, 0.062, z), knee = V(sd * (0.17 - k * 0.006), 0.098, z - spread), ankle = V(sd * (0.215 - k * 0.008), 0.052, z - spread * 1.6), tip = V(sd * (0.235 - k * 0.01), 0.002, z - spread * 2);
          tube([hip, knee], 0.012, 0.009, '#c94d2a', 4); tube([knee, ankle], 0.009, 0.007, '#d4602f', 4); tube([ankle, tip], 0.007, 0.0015, '#a83c22', 4);
          part(S(0.0092, 8, 6), '#c94d2a', knee.x, knee.y, knee.z);
        }
        const el = V(sd * 0.15, 0.08, 0.07), wr = V(sd * 0.135, 0.078, 0.122);
        tube([V(sd * 0.07, 0.062, 0.05), el, wr], 0.017, 0.017, '#c94d2a', 8);
        part(S(0.032, 16, 12), '#e0703a', sd * 0.122, 0.079, 0.15, 0.85, 0.75, 1.25, 0, -sd * 0.35);   // the claw's palm and its two curved fingers
        tube([V(sd * 0.112, 0.09, 0.175), V(sd * 0.092, 0.092, 0.205), V(sd * 0.07, 0.08, 0.215)], 0.012, 0.002, '#f0d8c0', 8, 6);
        tube([V(sd * 0.11, 0.068, 0.172), V(sd * 0.088, 0.062, 0.2), V(sd * 0.07, 0.074, 0.213)], 0.009, 0.002, '#f0d8c0', 8, 6);
        tube([V(sd * 0.022, 0.09, 0.07), V(sd * 0.03, 0.128, 0.085)], 0.006, 0.005, '#c94d2a', 3, 6); friendlyEye(sd * 0.03, 0.134, 0.087, 0.01, sd);
      });
    } else if (id === 'rodent') {   // hooded rat (a descendant of laboratory rats): white body, black hood over head and shoulders, black stripe down the back
      const white = new THREE.MeshPhongMaterial({ color: 0xf1ede4, shininess: 14, specular: 0x222222 });
      const fur = new THREE.MeshPhongMaterial({ color: 0x24201d, shininess: 16, specular: 0x333333 });   // the black hood
      part(S(0.07, 20, 14), null, 0, 0.075, -0.01, 0.95, 0.85, 1.45, 0, 0, 0, white);              // body, a soft pear
      part(S(0.058, 16, 12), null, 0, 0.09, 0.06, 0.98, 0.86, 0.62, 0, 0, 0, fur);                // black shoulders
      part(taper([0.04, 0.0, -0.035, -0.065, -0.09].map(z => new THREE.Vector3(0, 0.0725 + 0.0595 * Math.sqrt(1 - ((z + 0.01) / 0.1015) ** 2), z)), 0.012, 0.005, 14, 8), null, 0, 0, 0, 1, 1, 1, 0, 0, 0, fur);   // black stripe along the back
      part(S(0.05, 18, 14), null, 0, 0.1, 0.1, 0.95, 0.9, 1.05, 0, 0, 0, fur);                      // head
      part(new THREE.ConeGeometry(0.034, 0.07, 16), null, 0, 0.093, 0.155, 1, 1, 0.9, Math.PI / 2, 0, 0, fur);   // muzzle
      part(S(0.011, 10, 8), null, 0, 0.094, 0.19, 1.1, 0.85, 1, 0, 0, 0, new THREE.MeshPhongMaterial({ color: 0xf2a0a8, shininess: 60 }));   // pink nose
      [-1, 1].forEach(sd => {
        part(S(0.028, 14, 10), null, sd * 0.034, 0.148, 0.085, 1, 1.05, 0.32, -0.25, sd * 0.35, sd * 0.2, fur);                // ear
        part(S(0.021, 14, 10), '#f4b8bc', sd * 0.035, 0.148, 0.093, 1, 1.05, 0.2, -0.25, sd * 0.35, sd * 0.2);                // pink inner ear
        friendlyEye(sd * 0.03, 0.115, 0.135, 0.012, sd);
        for (let w = 0; w < 3; w++) {   // whiskers
          const wh = part(C(0.0009, 0.0006, 0.065, 3), '#f6f0e6', sd * 0.045, 0.092 + (w - 1) * 0.007, 0.168, 1, 1, 1, 0, 0, sd * (1.35 + (w - 1) * 0.18)); wh.castShadow = false;
        }
        [0.05, -0.065].forEach((z, leg) => {   // legs out of the body down to pink paws with toes
          const hind = leg === 1, hip = new THREE.Vector3(sd * 0.042, 0.062, z), foot = new THREE.Vector3(sd * 0.052, 0.01, z + 0.012);
          part(taper([hip, new THREE.Vector3(sd * (hind ? 0.066 : 0.055), 0.036, z + (hind ? 0.018 : -0.004)), foot], hind ? 0.022 : 0.013, 0.007, 10, 8), null, 0, 0, 0, 1, 1, 1, 0, 0, 0, white);
          part(S(0.01, 10, 8), '#f0b0b4', foot.x, 0.008, foot.z + 0.004, 1, 0.6, 1.2);
          for (let t = -1.5; t <= 1.5; t++) part(taper([new THREE.Vector3(foot.x + t * 0.003, 0.008, foot.z + 0.008), new THREE.Vector3(foot.x + t * 0.008, 0.003, foot.z + 0.026 - Math.abs(t) * 0.003)], 0.0032, 0.0016, 3, 5), '#f0b0b4', 0, 0, 0);
        });
      });
      const tc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.06, -0.1), new THREE.Vector3(0, 0.03, -0.18), new THREE.Vector3(0.04, 0.02, -0.26), new THREE.Vector3(0.1, 0.03, -0.3), new THREE.Vector3(0.14, 0.06, -0.27)]);
      part(new THREE.TubeGeometry(tc, 24, 0.007, 6, false), '#d9a8a0', 0, 0, 0);                   // long, gently curled tail
    } else if (id === 'gecko') {   // Madagascar day gecko (Phelsuma): glossy emerald with red dorsal marks, golden-ringed eyes, sticky toe pads
      const skin = new THREE.MeshPhongMaterial({ color: 0x3fc24a, shininess: 70, specular: 0x88ffaa });
      part(S(0.03, 18, 12), null, 0, 0.022, 0, 0.9, 0.55, 2.2, 0, 0, 0, skin);                     // body
      part(S(0.022, 18, 12), null, 0, 0.028, 0.075, 1.05, 0.78, 1.25, 0, 0, 0, skin);               // head
      part(S(0.018, 12, 8), '#dff2a8', 0, 0.018, 0.0, 0.85, 0.35, 1.9);                            // pale belly
      const tc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.02, -0.06), new THREE.Vector3(0.01, 0.015, -0.12), new THREE.Vector3(0.04, 0.012, -0.17), new THREE.Vector3(0.075, 0.012, -0.19)]);
      part(new THREE.TubeGeometry(tc, 20, 0.009, 8, false), null, 0, 0, 0, 1, 1, 1, 0, 0, 0, skin);   // curling tail
      part(S(0.008, 8, 6), '#4aa8e8', 0.075, 0.012, -0.19);                                          // turquoise tail tip
      for (let k = 0; k < 5; k++) part(S(0.006, 8, 6), '#e2402e', (k % 2 ? 0.006 : -0.006), 0.038, 0.035 - k * 0.022, 1.4, 0.4, 1);   // red dorsal marks
      part(S(0.007, 8, 6), '#e2402e', 0, 0.045, 0.07, 1.8, 0.4, 1);                                 // red stripe between the eyes
      [-1, 1].forEach(sd => {
        friendlyEye(sd * 0.017, 0.038, 0.085, 0.009, sd, '#e8b830');
        [[0.035, 0.5], [-0.035, -0.45]].forEach(([z, a]) => {   // splayed legs with round toe pads
          part(C(0.005, 0.004, 0.035, 6), null, sd * 0.03, 0.012, z, 1, 1, 1, 0, 0, sd * 1.2, skin);
          for (let t = 0; t < 4; t++) part(S(0.0045, 6, 4), '#7ad86a', sd * 0.05 + Math.sin(a + t * 0.5) * 0.008 * sd, 0.003, z + (t - 1.5) * 0.007, 1, 0.4, 1);
        });
      });
    } else if (id === 'tortoise') {   // leopard tortoise: high cream-yellow dome blotched black, raised scutes, gentle face, sturdy scaly legs
      const shellMat = new THREE.MeshPhongMaterial({ map: PS.tex.getShellTexture(), shininess: 22, specular: 0x333322 });
      part(new THREE.SphereGeometry(0.25, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), null, 0, 0.075, 0, 1, 1.05, 1.2, 0, 0, 0, shellMat);
      for (let k = 0; k < 5; k++) part(S(0.05, 10, 8), null, 0, 0.32 - Math.abs(k - 2) * 0.03, -0.18 + k * 0.09, 1.1, 0.35, 1, 0, 0, 0, shellMat);   // raised central scutes
      part(new THREE.TorusGeometry(0.25, 0.022, 8, 32), '#b8994e', 0, 0.08, 0, 1, 1.2, 1, Math.PI / 2, 0, 0);   // rim of marginal scutes
      const skin = new THREE.MeshPhongMaterial({ color: 0xc8b07a, shininess: 18 });
      part(C(0.042, 0.05, 0.13, 12), null, 0, 0.12, 0.29, 1, 1, 1, 1.0, 0, 0, skin);               // neck
      part(S(0.07, 18, 14), null, 0, 0.16, 0.36, 0.9, 0.82, 1.15, 0, 0, 0, skin);                  // head
      part(S(0.03, 10, 8), '#a89060', 0, 0.145, 0.43, 1.3, 0.5, 0.8);                              // beak
      [-1, 1].forEach(sd => friendlyEye(sd * 0.042, 0.185, 0.405, 0.014, sd));
      [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
        part(C(0.05, 0.06, 0.1, 12), null, sx * 0.18, 0.045, sz * 0.2, 1, 1, 1, sz * 0.15, 0, sx * 0.3, skin);
        for (let t = 0; t < 3; t++) part(S(0.013, 6, 4), '#e8dcc0', sx * 0.2 + (t - 1) * 0.024, 0.005, sz * 0.2 + 0.05, 1, 0.6, 1);   // blunt claws
      });
      part(new THREE.ConeGeometry(0.02, 0.06, 8), null, 0, 0.08, -0.32, 1, 1, 1, -Math.PI / 2, 0, 0, skin);   // small tail
    } else if (id === 'amethyst_spider') {
      // The game's mascot, modelled on the golden orb-weaver (Trichonephila): a silvery amethyst cephalothorax with eight glowing violet eyes,
      // an oval golden abdomen (about 1.3 times as long as wide) with a violet leaf pattern and cream spots, and long dark legs
      // in three jointed segments, each joint ringed with gold. Head toward +z, back up (+y); the leg tips rest in the web plane (y -0.012).
      const amethyst = new THREE.MeshPhongMaterial({ color: 0x5b4486, shininess: 35, specular: 0x6a5a8a, emissive: 0x24183c });
      const amethystDark = new THREE.MeshPhongMaterial({ color: 0x2c2040, shininess: 25, specular: 0x403456 });
      const gold = new THREE.MeshPhongMaterial({ color: 0xd99a26, shininess: 30, specular: 0x6a5a30, emissive: 0x3e2a06 });
      const violet = new THREE.MeshPhongMaterial({ color: 0x4e3380, shininess: 25, specular: 0x50407a, emissive: 0x1c1030 });
      const cream = new THREE.MeshPhongMaterial({ color: 0xf2e6c4, shininess: 20, specular: 0x404040 });
      const legM = new THREE.MeshPhongMaterial({ color: 0x221a2e, shininess: 25, specular: 0x403456 });
      // cephalothorax: a rounded shield, silvery violet, darker below
      part(S(0.027, 20, 14), null, 0, 0.012, 0.03, 0.95, 0.55, 1.12, 0, 0, 0, amethyst);
      part(S(0.026, 16, 10), null, 0, 0.004, 0.03, 0.9, 0.4, 1.05, 0, 0, 0, amethystDark);
      part(S(0.011, 12, 8), null, 0, 0.02, 0.05, 1.25, 0.6, 0.9, 0, 0, 0, amethystDark);            // the dark eye mound, so the eyes shine out
      part(S(0.006, 8, 6), null, 0, 0.008, -0.005, 1, 1, 1.2, 0, 0, 0, amethystDark);            // pedicel (the waist)
      // abdomen: an oval, raised a little, golden
      const AB = { x: 0, y: 0.022, z: -0.05, rx: 0.037, ry: 0.03, rz: 0.044 };
      part(S(1, 24, 18), null, AB.x, AB.y, AB.z, AB.rx, AB.ry, AB.rz, 0, 0, 0, gold);
      const onBack = (x, z, lift = 0.0015) => { const k = 1 - (x / AB.rx) ** 2 - ((z - AB.z) / AB.rz) ** 2; return AB.y + AB.ry * Math.sqrt(Math.max(0, k)) + lift; };
      // violet folium: a leaf-shaped band along the back, narrowing to the spinnerets
      // (a narrower ellipsoid sharing the abdomen's centre, a little taller: only a smooth band along the back shows through the gold)
      part(S(1, 24, 18), null, AB.x, AB.y, AB.z - 0.002, AB.rx * 0.4, AB.ry * 1.08, AB.rz * 0.9, 0, 0, 0, violet);
      [0.02, 0.006, -0.008, -0.022].forEach(dz => [-1, 1].forEach(sd => {   // chevrons branching off the band
        const z = AB.z + dz, x = sd * 0.012; part(S(1, 10, 8), null, x, onBack(x, z, -0.0016), z - 0.002, 0.008, 0.0022, 0.0032, 0, sd * 0.6, 0, violet);
      }));
      // cream spots in two rows either side of the folium
      [[0.021, 0.026], [0.024, 0.012], [0.024, -0.002], [0.021, -0.016], [0.015, -0.028]].forEach(([x, dz], k) => [-1, 1].forEach(sd => {
        const z = AB.z + dz; part(S(1, 10, 8), null, sd * x, onBack(sd * x, z, -0.0008), z, 0.0045 - k * 0.0003, 0.002, 0.0045 - k * 0.0003, 0, 0, 0, cream);
      }));
      part(S(0.005, 8, 6), null, 0, 0.016, AB.z - AB.rz + 0.002, 1, 0.8, 1, 0, 0, 0, amethystDark);   // spinnerets
      // chelicerae and pedipalps
      [-1, 1].forEach(sd => {
        part(new THREE.ConeGeometry(0.0045, 0.009, 8), null, sd * 0.006, 0.002, 0.059, 1, 1, 1, Math.PI * 0.8, 0, 0, amethystDark);
        const p0 = new THREE.Vector3(sd * 0.012, 0.006, 0.058), p1 = new THREE.Vector3(sd * 0.02, 0.012, 0.074), p2 = new THREE.Vector3(sd * 0.022, 0.002, 0.086);
        [[p0, p1], [p1, p2]].forEach(([a, b]) => { const d = b.clone().sub(a), m = new THREE.Mesh(C(0.0028, 0.0032, d.length(), 6), legM); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); body.add(m); });
        part(S(0.0034, 8, 6), null, p2.x, p2.y, p2.z, 1, 1, 1, 0, 0, 0, gold);
      });
      // legs: pair I longest and reaching forward, III short and sideways, IV back; femur up and out, then tibia and metatarsus down to the web
      const LEGS = [[0.5, 0.2], [1.05, 0.175], [1.75, 0.115], [2.45, 0.16]];   // [angle from the head, length]
      const seg = (a, b, r0, r1, mat) => { const d = b.clone().sub(a), m = new THREE.Mesh(C(r1, r0, d.length(), 7), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; body.add(m); };
      const joint = (p, r, mat) => { const m = new THREE.Mesh(S(r, 8, 6), mat); m.position.copy(p); body.add(m); };
      LEGS.forEach(([ang, L], i) => [-1, 1].forEach(sd => {
        const dx = sd * Math.sin(ang), dz = Math.cos(ang), out = (r, y) => new THREE.Vector3(dx * r, y, 0.03 + dz * r);
        const hip = out(0.024, 0.008), knee = out(0.024 + L * 0.34, 0.052 - i * 0.004), ankle = out(0.024 + L * 0.68, 0.03), tip = out(0.024 + L, -0.012);
        const r = 0.0052 - i * 0.0003;
        seg(hip, knee, r, r * 0.85, legM); joint(knee, r * 0.92, gold);
        seg(knee, ankle, r * 0.85, r * 0.7, legM); joint(ankle, r * 0.75, gold);
        seg(ankle, tip, r * 0.7, r * 0.35, legM);
        // a gold band at the base of each femur, like the golden orb-weaver's leg rings
        const mid = hip.clone().lerp(knee, 0.22); joint(mid, r * 0.95, gold);
      }));
      // eight eyes: two rows on the front of the carapace, the middle pair the largest; they glow amethyst
      const eyeM = new THREE.MeshBasicMaterial({ color: 0xd6a6ff });
      [[-0.0055, 0.024, 0.058, 0.0042], [0.0055, 0.024, 0.058, 0.0042], [-0.006, 0.027, 0.05, 0.0034], [0.006, 0.027, 0.05, 0.0034],
       [-0.015, 0.02, 0.055, 0.003], [0.015, 0.02, 0.055, 0.003], [-0.016, 0.022, 0.047, 0.0028], [0.016, 0.022, 0.047, 0.0028]].forEach(([x, y, z, rr]) => {
        const e = new THREE.Mesh(S(rr, 10, 8), eyeM); e.position.set(x, y, z); body.add(e);
      });
      const c = document.createElement('canvas'); c.width = c.height = 32; const gx = c.getContext('2d'), gr = gx.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(220,170,255,0.9)'); gr.addColorStop(1, 'rgba(160,90,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 32, 32);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(0.07, 0.07, 1); glow.position.set(0, 0.026, 0.056); body.add(glow); g.userData.glow = glow;
    } else if (id === 'cone_snail') {   // textile cone: a cream shell netted with golden-brown "tents", the narrow end (and its siphon) forward
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
      let sd2 = 5; const R = () => (sd2 = sd2 * 16807 % 2147483647) / 2147483647;
      x.fillStyle = '#efe4c4'; x.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(176,122,40,0.55)'; x.beginPath(); x.ellipse(R() * 256, R() * 128, 6 + R() * 10, 12 + R() * 22, 0, 0, 6.3); x.fill(); }
      for (let i = 0; i < 420; i++) { const px = R() * 256, py = R() * 128, r = 2 + R() * R() * 9; x.fillStyle = '#f7eed4'; x.strokeStyle = '#5a3418'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px - r, py - r * 0.8); x.lineTo(px + r, py); x.lineTo(px - r, py + r * 0.8); x.closePath(); x.fill(); x.stroke(); }
      const shell = new THREE.MeshPhongMaterial({ map: new THREE.CanvasTexture(c), shininess: 70, specular: 0x666655, side: THREE.DoubleSide });
      // low stepped spire at the back, broad shoulder, then a long taper to the narrow front
      part(spindle([[-0.074, 0], [-0.07, 0.007], [-0.065, 0.01], [-0.064, 0.015], [-0.058, 0.018], [-0.056, 0.024], [-0.05, 0.028], [-0.046, 0.036], [-0.036, 0.039], [-0.016, 0.035], [0.02, 0.024], [0.055, 0.013], [0.074, 0.008], [0.076, 0.004]], 32), null, 0, 0.038, 0, 1, 0.9, 1, 0, 0, 0, shell);
      tube([V(0.012, 0.018, -0.04), V(0.022, 0.022, 0.01), V(0.008, 0.032, 0.072)], 0.006, 0.0035, '#8a4a38', 12);   // the long narrow opening along the side
      part(S(0.03, 16, 10), '#c9a48c', 0, 0.01, 0.0, 0.8, 0.28, 2.1);   // the soft foot it creeps on
      tube([V(0, 0.034, 0.07), V(0, 0.038, 0.1), V(0, 0.056, 0.122)], 0.008, 0.005, '#d8a8a0', 10);   // the siphon, sniffing for prey
      part(new THREE.TorusGeometry(0.0052, 0.0018, 6, 12), '#7a3a30', 0, 0.056, 0.122, 1, 1, 1, -0.75, 0, 0);
      [-1, 1].forEach(q => { tube([V(q * 0.008, 0.016, 0.055), V(q * 0.016, 0.02, 0.085)], 0.003, 0.0022, '#c9a48c', 5, 6); part(S(0.0026, 8, 6), '#141414', q * 0.016, 0.021, 0.086); });
    } else if (id === 'flying_fox') {   // Seychelles fruit bat (Pteropus): golden-brown mantle, fox-like face, dark leathery wings (span ~1 m)
      const fur = new THREE.MeshLambertMaterial({ color: 0x3a2a22 }), mantle = new THREE.MeshLambertMaterial({ color: 0xb07a3a }), skin = new THREE.MeshLambertMaterial({ color: 0x2c201b, side: THREE.DoubleSide }), bone = new THREE.MeshLambertMaterial({ color: 0x4a362c });
      part(spindle([[-0.13, 0], [-0.115, 0.024], [-0.07, 0.048], [0, 0.062], [0.05, 0.064], [0.09, 0.05], [0.125, 0.034], [0.13, 0]]), null, 0, 0, 0, 0.95, 0.9, 1, 0, 0, 0, fur);   // body, nose along +z
      part(S(0.062, 20, 14), null, 0, 0.012, 0.075, 1.02, 0.92, 0.85, 0, 0, 0, mantle);        // golden mantle on the shoulders
      part(S(0.043, 20, 14), null, 0, 0.022, 0.14, 1, 0.95, 1.05, 0, 0, 0, mantle);            // head
      part(spindle([[0, 0.03], [0.02, 0.022], [0.045, 0.012], [0.058, 0.007], [0.062, 0]], 16), null, 0, 0.012, 0.165, 1, 0.9, 1, 0.12, 0, 0, fur);   // long fox-like muzzle
      part(S(0.008, 10, 8), '#14100e', 0, 0.006, 0.226);
      [-1, 1].forEach(sd => {
        const ear = part(S(0.014, 12, 10), '#2a1e18', sd * 0.028, 0.068, 0.128, 0.8, 1.9, 0.4, -0.2, sd * 0.3, sd * -0.35);
        ear.castShadow = false;
        friendlyEye(sd * 0.026, 0.034, 0.172, 0.009, sd);
        tube([V(sd * 0.022, -0.03, -0.095), V(sd * 0.038, -0.052, -0.13), V(sd * 0.036, -0.066, -0.142)], 0.008, 0.004, '#2a1e18', 8, 6);   // hind foot, what it hangs by
        for (let t = -1; t <= 1; t++) tube([V(sd * 0.036, -0.066, -0.142), V(sd * 0.036 + t * 0.007, -0.072, -0.156), V(sd * 0.036 + t * 0.009, -0.084, -0.157)], 0.0024, 0.0006, '#14100e', 4, 4);
        // wing: a membrane stretched between long finger bones, hinged at the shoulder (flaps in the animation)
        const hinge = new THREE.Group(); hinge.position.set(sd * 0.04, 0.01, 0.04); body.add(hinge);
        const at = (a, b) => V(sd * a, 0, b);   // wing plane: a outwards, b forwards
        const w = new THREE.Shape(), P = (a, b) => [a, b];
        w.moveTo(...P(0, 0.05)); w.quadraticCurveTo(0.07, 0.07, 0.14, 0.055); w.lineTo(0.22, 0.105); w.quadraticCurveTo(0.38, 0.1, 0.49, 0.02);
        w.quadraticCurveTo(0.39, 0.0, 0.37, -0.11); w.quadraticCurveTo(0.3, -0.05, 0.24, -0.165); w.quadraticCurveTo(0.17, -0.08, 0.1, -0.16); w.quadraticCurveTo(0.05, -0.1, 0, -0.14); w.lineTo(0, 0.05);
        const wg = new THREE.ShapeGeometry(w, 8), q = wg.attributes.position;
        for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i); q.setXYZ(i, sd * a, -Math.sin(Math.min(1, a / 0.49) * Math.PI) * 0.012, b); }
        wg.computeVertexNormals();
        const wm = new THREE.Mesh(wg, skin); wm.castShadow = true; hinge.add(wm);
        const rib = (pts, r0, r1) => { const m = new THREE.Mesh(taper(pts, r0, r1, 10, 6), bone); hinge.add(m); };
        rib([at(0, 0.03), at(0.09, 0.02), at(0.14, 0.055)], 0.012, 0.007); rib([at(0.14, 0.055), at(0.22, 0.105)], 0.007, 0.005);   // arm and forearm to the wrist
        rib([at(0.22, 0.105), at(0.37, 0.085), at(0.49, 0.02)], 0.005, 0.0012); rib([at(0.22, 0.105), at(0.32, 0.02), at(0.37, -0.11)], 0.004, 0.0012); rib([at(0.22, 0.105), at(0.235, -0.02), at(0.24, -0.165)], 0.004, 0.0012);
        rib([at(0.22, 0.105), at(0.228, 0.128), at(0.215, 0.14)], 0.004, 0.001);   // the thumb claw
        (g.userData.wings = g.userData.wings || []).push({ hinge, sd });
      });
    }
    // A woven hibiscus-fibre collar with a yellow flower: shown only on your tame animals
    if (id === 'rodent' || id === 'gecko' || id === 'tortoise') {
      const sc = id === 'tortoise' ? 1 : id === 'rodent' ? 0.55 : 0.32, collar = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055 * sc, 0.009 * sc + 0.003, 8, 24), new THREE.MeshPhongMaterial({ color: 0xd8b878, shininess: 20 }));
      collar.add(ring);
      for (let k = 0; k < 5; k++) { const pt = new THREE.Mesh(S(0.018 * sc + 0.004, 8, 6), new THREE.MeshPhongMaterial({ color: 0xf6d02e, shininess: 40 })); pt.scale.set(1, 0.35, 0.7); pt.position.set(Math.cos(k * 1.257) * 0.016 * sc + 0, 0.06 * sc + Math.sin(k * 1.257) * 0.016 * sc, 0.012); pt.rotation.z = k * 1.257; collar.add(pt); }
      const eyeF = new THREE.Mesh(S(0.008 * sc + 0.002, 8, 6), new THREE.MeshPhongMaterial({ color: 0x8a1f2a })); eyeF.position.set(0, 0.06 * sc, 0.016); collar.add(eyeF);
      if (id === 'tortoise') collar.position.set(0, 0.13, 0.31); else if (id === 'rodent') collar.position.set(0, 0.085, 0.075); else collar.position.set(0, 0.028, 0.05);
      collar.rotation.x = id === 'tortoise' ? -0.55 : -0.2; collar.visible = false; body.add(collar); g.userData.collar = collar;
    }
    bake(body, [g.userData.collar, g.userData.glow, ...(g.userData.wings || []).map(w => w.hinge)].filter(Boolean));
    return { group: g, body };
  }

  /* Broadleaf crowns: the trunk forks into limbs, each limb ends in a leafy cluster (a soft core of foliage
     wrapped in outward-facing leaf sprays), so the crown has an irregular, lobed outline instead of a ball. */
  // crown shapes per species come from the biome pack: [type, height, limb reach, limbs]
  const crownOf = id => ((PS.BIOME && PS.BIOME.CROWN) || {})[id] || ['dome', 4.0, 2.6, 5];
  /** A loose ball of leaves (unit size) that fills the heart of a cluster: ragged, with gaps, no smooth surface. */
  const leafBallCache = {};
  function leafBall(n, k = 0, slim = false) {   // slim: pointed three-cornered leaves, half the faces (for the forest's thousands)
    const key = n + '_' + k + (slim ? 's' : ''); if (leafBallCache[key]) return leafBallCache[key];
    let sd = 4099 + n * 31 + k * 977; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const pos = [], nor = [], uv = [], idx = [], big = Math.sqrt(40 / n), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - y * y), t = i * 2.39996 + R() * 0.6; d.set(Math.cos(t) * s, y, Math.sin(t) * s);
      c.copy(d).multiplyScalar(0.55 + R() * 0.5);
      a.set(R() - 0.5, R() - 0.5, R() - 0.5).cross(d).normalize(); b.crossVectors(d, a);
      const L = (0.34 + R() * 0.2) * big, W = L * 0.52, v0 = pos.length / 3, u0 = R(), w0 = R();
      [[a, -L], [b, -W], [a, L], [b, W]].forEach(([ax, len], j) => {
        pos.push(c.x + ax.x * len, c.y + ax.y * len, c.z + ax.z * len); nor.push(d.x, d.y, d.z); uv.push(u0 + (j === 2 ? 0.18 : j === 0 ? 0 : 0.09), w0 + (j === 1 ? 0 : j === 3 ? 0.14 : 0.07));
      });
      if (slim) idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 1);
      else idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3, v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return leafBallCache[key] = g;
  }
  /** Geometry of a branched crown, in metres with the trunk foot at the origin: wood (trunk + limbs), foliage cores,
      outward-facing leaf cards, and the cluster centres (for fruit). Reused by the jungle giants (instanced). */
  function crownGeos(type, H, W, nLimb, rand, opt = {}) {
    if (type === 'tiered') {   // own generator, seeded from the world's: it takes exactly as many numbers as the old tiered crown (2 + 66 per limb)
      let sd = Math.floor(rand() * 2147483646) + 1; for (let k = 1; k < 2 + 66 * nLimb; k++) rand();
      rand = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    }
    const forkY = opt.forkY != null ? opt.forkY : H * (type === 'dome' ? 0.5 : 0.42), trunkR = opt.trunkR || 0.27, withTrunk = opt.trunk !== false;
    const lean = new THREE.Vector3((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5);
    const wood = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), L = d.length(); q.setFromUnitVectors(up, d.normalize()); m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, L, 1)); wood.push([new THREE.CylinderGeometry(r1, r0, 1, 10), m.clone()]); };
    const top = new THREE.Vector3(lean.x, forkY, lean.z);
    if (withTrunk) {
      limb(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(lean.x * 0.4, forkY * 0.5, lean.z * 0.4), trunkR, trunkR * 0.78);
      limb(new THREE.Vector3(lean.x * 0.4, forkY * 0.5, lean.z * 0.4), top, trunkR * 0.78, trunkR * 0.62);
    }
    const clusters = [], lr = opt.limbR || 0.13;
    if (type === 'tiered') {
      // Tropical almond: one straight trunk up the middle with whorls of near-horizontal branches; each tier carries
      // flat plates of leaves on its outer half, the tiers shrink upwards, so the crown looks like a pagoda.
      const crown = new THREE.Vector3(lean.x * 1.2, H - 0.6, lean.z * 1.2);
      limb(top, crown, trunkR * 0.62, trunkR * 0.3);
      const tiers = 3, y0 = forkY * 0.95;
      for (let t = 0; t < tiers; t++) {
        const f = t / (tiers - 1), y = y0 + (H - 1.0 - y0) * f, axis = top.clone().lerp(crown, (y - forkY) / (crown.y - forkY)), nb = t < 2 ? 6 : 5, reach = W * 1.15 * (1 - f * 0.5), turn = rand() * 6.28;
        for (let b = 0; b < nb; b++) {
          const a = turn + b / nb * Math.PI * 2 + (rand() - 0.5) * 0.5, L = reach * (0.8 + rand() * 0.3), dx = Math.cos(a), dz = Math.sin(a);
          const mid = axis.clone().add(new THREE.Vector3(dx * L * 0.55, -0.08 - rand() * 0.1, dz * L * 0.55)), tip = axis.clone().add(new THREE.Vector3(dx * L, 0.22 + rand() * 0.15, dz * L));
          limb(axis, mid, lr * (1.15 - f * 0.4), lr * 0.7); limb(mid, tip, lr * 0.7, lr * 0.32);   // out level, the tip turned up a little
          for (let k = 0; k < 3; k++) {   // leaf plates along the outer half of the branch
            const u = 0.5 + k * 0.22, c = u < 0.55 ? axis.clone().lerp(mid, u / 0.55) : mid.clone().lerp(tip, (u - 0.55) / 0.45);
            c.y += 0.12; clusters.push({ c, r: (0.85 + rand() * 0.25) * (1.15 - f * 0.3), fy: 0.32, flat: true });
          }
        }
      }
      clusters.push({ c: crown.clone().add(new THREE.Vector3(0, 0.15, 0)), r: 0.9, fy: 0.45, flat: true });
    }
    for (let i = 0; i < (type === 'tiered' ? 0 : nLimb); i++) {
      const a = (i / nLimb) * Math.PI * 2 + rand() * 0.5;
      let base = top.clone(), elev, len, r;
      if (type === 'tiered') { const tier = i % 3; base = new THREE.Vector3(lean.x * (0.6 + tier * 0.2), forkY + tier * 1.15, lean.z * (0.6 + tier * 0.2)); elev = 0.12; len = W * (1 - tier * 0.25); r = 1.0 - tier * 0.15; }
      else if (type === 'spread') { elev = 0.45 + rand() * 0.3; len = W * (0.7 + rand() * 0.3); r = 1.35 + rand() * 0.4; }
      else if (type === 'airy') { elev = 0.9 + rand() * 0.4; len = W * (0.6 + rand() * 0.4); r = 0.75 + rand() * 0.25; }
      else { elev = 0.95 + rand() * 0.35; len = W * (0.55 + rand() * 0.3); r = 1.05 + rand() * 0.3; }
      r *= opt.clusterScale || 1;
      const tip = base.clone().add(new THREE.Vector3(Math.cos(a) * Math.cos(elev), Math.sin(elev), Math.sin(a) * Math.cos(elev)).multiplyScalar(len));
      limb(base, tip, lr, lr * 0.45);
      clusters.push({ c: tip, r, fy: type === 'tiered' ? 0.42 : type === 'spread' ? 0.62 : 0.78 });
      if (type !== 'tiered' && rand() < 0.6) {   // a side cluster half way along the limb
        const mid = base.clone().lerp(tip, 0.55).add(new THREE.Vector3((rand() - 0.5) * 0.6, 0.35, (rand() - 0.5) * 0.6));
        clusters.push({ c: mid, r: r * 0.75, fy: 0.7 });
      }
    }
    if (type !== 'tiered') clusters.push({ c: top.clone().add(new THREE.Vector3(0, H - forkY - 0.6, 0)), r: (type === 'airy' ? 0.8 : 1.25) * (opt.clusterScale || 1), fy: 0.75 });
    const cores = [], lite = [], cards = [], e = new THREE.Euler(), dir = new THREE.Vector3(), look = new THREE.Matrix4(), zAx = new THREE.Vector3(0, 0, 1), spin = new THREE.Quaternion();
    clusters.forEach(({ c, r, fy, flat }) => {
      // a small dark core keeps the cluster from looking hollow; the leaf sprays around it carry the shape
      const turn = rand() * 6, cw = opt.core || [12, 8], lw = opt.lite;
      m.compose(c, q.setFromEuler(e.set(0, turn, 0)), new THREE.Vector3(r * 0.66, r * fy * 0.66, r * 0.66)); cores.push([leafBall(Math.max(14, Math.round(cw[0] * cw[1] / 3)), cores.length % 4, opt.slim), m.clone()]); if (lw) lite.push([leafBall(Math.max(9, Math.round(lw[0] * lw[1] / 4)), lite.length % 4, opt.slim), m.clone()]);
      const n = flat ? 11 : type === 'airy' ? 10 : 16;
      for (let k = 0; k < n; k++) {
        const th = rand() * Math.PI * 2, ph = flat ? rand() * 1.0 : Math.acos(0.97 - rand() * 1.8);   // all round, a little more on the upper side; a flat plate faces the sky
        dir.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
        const pos = c.clone().add(flat ? new THREE.Vector3(Math.cos(th) * r * 0.75 * rand(), (rand() - 0.5) * 0.12, Math.sin(th) * r * 0.75 * rand()) : new THREE.Vector3(dir.x * r * 0.8, dir.y * r * fy * 0.8, dir.z * r * 0.8));
        look.lookAt(pos, pos.clone().add(dir), up); q.setFromRotationMatrix(look).multiply(spin.setFromAxisAngle(zAx, rand() * 6.28));
        const sz = r * (flat ? 0.95 : type === 'airy' ? 1.05 : 1.3) * (0.75 + rand() * 0.45);
        m.compose(pos, q, new THREE.Vector3(sz, sz, sz)); cards.push([new THREE.PlaneGeometry(1, 1), m.clone()]);
      }
    });
    return { wood: mergeGeos(wood), cores: mergeGeos(cores), lite: lite.length ? mergeGeos(lite) : null, cards: mergeGeos(cards), clusters };
  }
  /** Beach she-oak: one straight trunk to the very top, thin rising branches all the way up, and veils of fine twigs hanging from them. */
  function sheOakGeos(H, W, rand) {
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z), one = new THREE.Matrix4(), lx = (rand() - 0.5) * 0.7, lz = (rand() - 0.5) * 0.7;
    const trunkAt = t => V3(lx * t * t, H * t - 0.2 * (1 - t), lz * t * t), wood = [[taper([0, 0.3, 0.6, 0.85, 1].map(trunkAt), 0.2, 0.02, 16, 10), one]], cards = [], clusters = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = 21;
    const veil = (at, sz) => { const y = rand() * 3.14; for (let k = 0; k < 2; k++) { q.setFromEuler(e.set((rand() - 0.5) * 0.25, y + k * 1.57, 0)); m.compose(at, q, V3(sz, sz * 1.15, sz)); cards.push([new THREE.PlaneGeometry(1, 1).translate(0, -0.12, 0), m.clone()]); } };
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = i * 2.4 + rand() * 0.5, from = trunkAt(0.27 + u * 0.68), L = W * (0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, 0.32 + u * 0.68))) * (1 - u * 0.45) * (0.85 + rand() * 0.3);
      const pt = (t, up) => V3(from.x + Math.cos(a) * L * t, from.y + up, from.z + Math.sin(a) * L * t), pts = [from, pt(0.5, L * 0.34), pt(1, L * 0.42)], c = new THREE.CatmullRomCurve3(pts);
      wood.push([taper(pts, 0.05 * (1.15 - u * 0.7), 0.012, 7, 6), one]);
      [0.45, 0.75, 1].forEach(t => veil(c.getPoint(t), (1.35 - u * 0.45) * (0.8 + rand() * 0.35)));
      if (i % 2 === 0) clusters.push({ c: c.getPoint(0.85), r: 0.45, fy: 0.8 });
    }
    veil(trunkAt(1).add(V3(0, 0.1, 0)), 0.9); veil(trunkAt(0.95), 1.0);
    return { wood: mergeGeos(wood), cores: null, cards: mergeGeos(cards), clusters };
  }
  function leafyCrown(p, rand, group, canopyMats, trunk, trunkH) {
    const [type, H, W, nLimb] = crownOf(p.id);
    const leafHex = /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#3e7f3c';
    group.remove(trunk);   // the crown brings its own curved, forking trunk
    const g = p.id === 'casuarina' ? sheOakGeos(H, W, rand) : crownGeos(type, H, W, nLimb, rand);
    const WIND = 0.0045;   // the crown sways as one (wood, core and leaves), the leaves also flutter
    const woodMesh = new THREE.Mesh(g.wood, shared('wood', () => addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getBarkTexture() }), WIND))); woodMesh.castShadow = true; group.add(woodMesh);
    const coreMesh = g.cores && new THREE.Mesh(g.cores, shared('core' + leafHex, () => addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(leafHex) }), WIND))); if (coreMesh) { coreMesh.castShadow = true; group.add(coreMesh); }
    const cardTex = PS.tex.getCanopyCardTexture(p, false);
    const cardMat = addWind(new THREE.MeshLambertMaterial({ map: cardTex, alphaTest: 0.35, transparent: true, side: THREE.DoubleSide }), WIND, 0.05);
    canopyMats.push(cardMat);
    const cardMesh = leafShadow(new THREE.Mesh(g.cards, cardMat), cardTex, WIND, 0.05); group.add(cardMesh);
    group.userData.clusters = g.clusters;
    if (p.flower && p.flower.group !== 'none') {   // open flowers on the outside of the clusters (shown only while it flowers)
      const parts = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), dir = new THREE.Vector3(), n = p.flower.group === 'green' ? 14 : 26;
      for (let i = 0; i < n; i++) {
        const c = g.clusters[i % g.clusters.length], th = rand() * 6.28, ph = Math.acos(0.9 - rand() * 1.2);
        dir.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
        const pos = c.c.clone().add(new THREE.Vector3(dir.x * c.r * 0.95, dir.y * c.r * c.fy * 0.95, dir.z * c.r * 0.95)), sz = 0.09 + rand() * 0.05;
        if (p.id === 'jackfruit') pos.set(Math.cos(th) * 0.27, H * (0.18 + (i % 7) * 0.045), Math.sin(th) * 0.27);
        q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.compose(pos, q, new THREE.Vector3(sz, sz * 0.5, sz)); parts.push([new THREE.SphereGeometry(1, 6, 4), m.clone()]);
      }
      const fm = new THREE.Mesh(mergeGeos(parts), addWind(new THREE.MeshLambertMaterial({ color: p.flower.col, emissive: new THREE.Color(p.flower.col).multiplyScalar(0.18) }), WIND, 0.05));
      fm.visible = false; group.add(fm); group.userData.flowers = fm;
    }
  }

  /* ---------- Palm leaves as real geometry (vertex-coloured, no flat cards) ---------- */
  /** Feather frond (coconut): an arching rachis with two rows of narrow leaflets hanging in a V. Base at origin, pointing +X. */
  function pinnateFrondGeo(L, rand, opt = {}) {
    const pos = [], col = [], n = 34, arch = opt.arch != null ? opt.arch : 0.9, droop = opt.droop != null ? opt.droop : 1.3;
    const base = new THREE.Color(opt.color || '#5f9a3e'), tipC = new THREE.Color(opt.tip || '#a9c45a'), c = new THREE.Color();
    const rach = t => new THREE.Vector3(L * t, arch * Math.sin(Math.PI * t * 0.6) - droop * t * t * t, 0);
    const quad = (a, b, cc, d, k) => { [a, b, cc, a, cc, d].forEach(v => pos.push(v.x, v.y, v.z)); for (let i = 0; i < 6; i++) col.push(k.r, k.g, k.b); };
    for (let i = 2; i < n; i++) {
      const t = i / n, p0 = rach(t), dir = rach(Math.min(1, t + 0.02)).sub(p0).normalize();
      const len = (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.15))) * L * 0.27 * (1 - t * 0.35), w = 0.035 + 0.02 * (1 - t);
      c.copy(base).lerp(tipC, t * 0.6 + (rand() - 0.5) * 0.15);
      [-1, 1].forEach(sd => {
        // leaflet: out sideways, angled down (V), drooping towards its tip, slightly swept forward
        const side = new THREE.Vector3(-dir.y * 0.0, 0, sd), out = side.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, -0.55, 0)).add(dir.clone().multiplyScalar(0.35)).normalize();
        const mid = p0.clone().addScaledVector(out, len * 0.55), tip = p0.clone().addScaledVector(out, len).add(new THREE.Vector3(0, -len * 0.25, 0));
        const wv = dir.clone().multiplyScalar(w);
        quad(p0.clone().sub(wv), p0.clone().add(wv), mid.clone().add(wv), mid.clone().sub(wv), c);
        quad(mid.clone().sub(wv), mid.clone().add(wv), tip, tip, c);
      });
      if (i % 2 === 0) {   // the rachis itself, a thin yellow-green strip
        const q = rach(Math.min(1, t + 1 / n)), up = new THREE.Vector3(0, 0, 0.03);
        quad(p0.clone().sub(up), p0.clone().add(up), q.clone().add(up), q.clone().sub(up), new THREE.Color('#b8b268'));
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    return g;
  }
  /** Pleated fan leaf (fan palm): segments radiating from the stalk tip, folded up and down, split at the edge. Lies in XZ, opens towards +X. */
  function fanLeafGeo(R, rand, color = '#3f7f3a') {
    const pos = [], col = [], n = 30, span = Math.PI * 1.55, c0 = new THREE.Color(color), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a0 = -span / 2 + (i / n) * span, a1 = -span / 2 + ((i + 1) / n) * span, fold = (i % 2 ? 1 : -1) * 0.12;
      const P = (a, r, f) => new THREE.Vector3(Math.cos(a) * r, f * r - r * r * 0.12, Math.sin(a) * r);
      const r1 = R * 0.68, r2 = R * (0.92 + rand() * 0.12), am = (a0 + a1) / 2;
      c.copy(c0).multiplyScalar(i % 2 ? 1.0 : 0.82);
      const tri = (a, b, d) => { [a, b, d].forEach(v => pos.push(v.x, v.y, v.z)); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); };
      const o = new THREE.Vector3(0, 0, 0);
      tri(o, P(a0, r1, 0), P(am, r1, fold)); tri(o, P(am, r1, fold), P(a1, r1, 0));
      tri(P(a0, r1, 0), P(am + (a0 - am) * 0.3, r2, fold * 1.4), P(am, r1, fold));   // the free, split tips droop a little
      tri(P(am, r1, fold), P(am + (a1 - am) * 0.3, r2, fold * 1.4), P(a1, r1, 0));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    return g;
  }

  function createHybridTree3D(p, rand) {
    const group = new THREE.Group(), fruitMeshes = [], canopyMats = [];
    const barkMat = shared('bark', () => new THREE.MeshLambertMaterial({ map: PS.tex.getBarkTexture() }));

    if (p.shape === 'palm') {
      const fan = p.id === 'fan_palm', TH = fan ? 7.6 : 5.6, lean = fan ? 0.25 : 1.1;
      const leanX = (rand() - 0.5) * lean, leanZ = (rand() - 0.5) * lean, segs = 5;
      let cx = 0, cy = 0, cz = 0;
      const pts = [];
      for (let i = 0; i <= segs; i++) { const t = i / segs; pts.push(new THREE.Vector3(leanX * t * t, TH * t - 0.1, leanZ * t * t)); }
      cx = pts[segs].x; cy = pts[segs].y + 0.1; cz = pts[segs].z;
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.17, 12, false), tp = tube.attributes.position;
      for (let v = 0; v < tp.count; v++) {   // taper from a swollen base to a slimmer top, smooth and curved
        const t = Math.max(0, Math.min(1, (tp.getY(v) + 0.1) / TH)), k = fan ? 1.1 - t * 0.35 : 1.25 - t * 0.45, c = new THREE.Vector3(leanX * t * t, tp.getY(v), leanZ * t * t);
        tp.setX(v, c.x + (tp.getX(v) - c.x) * k); tp.setZ(v, c.z + (tp.getZ(v) - c.z) * k);
      }
      tube.computeVertexNormals();
      const PW = 0.0016;   // the whole palm bends in the wind: the higher, the more
      const trunkMesh = new THREE.Mesh(tube, shared('palmwood', () => { const t = PS.tex.getTrunkTexture('palm').clone(); t.needsUpdate = true; t.repeat.set(5.5, 1); t.rotation = Math.PI / 2; return addWind(new THREE.MeshLambertMaterial({ map: t }), PW); })); trunkMesh.castShadow = true; group.add(trunkMesh);
      const leafMat = shared('palmleaf', () => addWind(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), PW, 0.04));
      const placed = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
      if (fan) {   // round fan leaves on long stalks, the old ones drooping
        const petMat = shared('palmstalk', () => addWind(new THREE.MeshLambertMaterial({ color: 0x6b7a3a }), PW)), pets = [], leaves = [];
        for (let i = 0; i < 16; i++) {   // stalks radiate, young leaves upright, old ones drooping and a few dead and brown
          const yaw = (i / 16) * Math.PI * 2 + rand() * 0.3, elev = i % 3 === 0 ? 0.7 + (i % 4) * 0.2 : (i % 3 === 1 ? -0.05 + (i % 5) * 0.13 : -0.25 - rand() * 0.55), old = i % 7 === 6;
          const dir = new THREE.Vector3(Math.cos(yaw) * Math.cos(elev), Math.sin(elev), -Math.sin(yaw) * Math.cos(elev)), L = 1.5, tip = new THREE.Vector3(cx, cy, cz).addScaledVector(dir, L);
          q4.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m4.compose(new THREE.Vector3(cx, cy, cz).addScaledVector(dir, L / 2), q4, new THREE.Vector3(1, L, 1)); pets.push([new THREE.CylinderGeometry(0.022, 0.04, 1, 5), m4.clone()]);
          e4.set(0, yaw, elev * 0.5 - 0.15, 'YZX'); q4.setFromEuler(e4); m4.compose(tip, q4, new THREE.Vector3(1, 1, 1));
          leaves.push([fanLeafGeo(1.15, rand, old ? '#8a7a42' : (i % 2 ? '#3f7f3a' : '#4a8a40')), m4.clone()]);
        }
        group.add(new THREE.Mesh(mergeGeos(pets), petMat));
        const fl = new THREE.Mesh(mergeGeos(leaves), leafMat); fl.castShadow = true; group.add(fl);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2, cl = makeFruit(p, i, rand);
          cl.position.set(cx + Math.cos(a) * 0.3, cy - 0.35, cz + Math.sin(a) * 0.3); group.add(cl); fruitMeshes.push(cl);
        }
      } else {
      const fronds = [];
      for (let i = 0; i < 14; i++) {   // feathery fronds: young ones rise, old ones arch out and hang; one or two dead brown fronds hang down
        const yaw = (i / 14) * Math.PI * 2 + rand() * 0.35, age = i % 3, dead = i === 13 || (i === 6 && rand() < 0.5);
        const lift = dead ? -1.1 : age === 0 ? 0.75 : age === 1 ? 0.3 : -0.05;
        const g = pinnateFrondGeo(dead ? 2.6 : 3.3 + rand() * 0.6, rand, dead ? { color: '#8b7346', tip: '#a8915a', arch: 0.2, droop: 0.6 } : { arch: 0.6 + age * 0.25, droop: 0.6 + age * 0.7 });
        e4.set(0, yaw, lift, 'YZX'); q4.setFromEuler(e4); m4.compose(new THREE.Vector3(cx, cy + 0.05, cz), q4, new THREE.Vector3(1, 1, 1));
        fronds.push([g, m4.clone()]);
      }
      const fm = new THREE.Mesh(mergeGeos(fronds), leafMat); fm.castShadow = true; group.add(fm);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const nut = makeFruit(p, i, rand);
        nut.position.set(cx + Math.cos(a) * 0.3, cy - 0.28 - (i % 2) * 0.12, cz + Math.sin(a) * 0.3);
        group.add(nut); fruitMeshes.push(nut);
      }
      }
    } else if (p.shape === 'pandanus') {   // leaning trunk on stilt roots, forked branches each ending in a spiral tuft of long sword leaves
      const lx = (rand() - 0.5) * 0.8, TH = 3.2;
      const ringMat = shared('pandanuswood', () => new THREE.MeshLambertMaterial({ map: PS.tex.getTrunkTexture('palm') }));
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, TH, 16), ringMat); trunk.position.set(lx / 2, 0.6 + TH / 2, 0); trunk.rotation.z = -lx / TH; trunk.castShadow = true; group.add(trunk);
      for (let k = 0; k < 7; k++) {   // prop roots from the lower trunk down into the sand
        const a = k / 7 * Math.PI * 2 + rand() * 0.3, top = new THREE.Vector3(lx * 0.15, 1.0 + rand() * 0.4, 0), bot = new THREE.Vector3(Math.cos(a) * 0.7, -0.05, Math.sin(a) * 0.7);
        const knee = top.clone().lerp(bot, 0.5); knee.x += Math.cos(a) * 0.14; knee.z += Math.sin(a) * 0.14; knee.y += 0.08;   // the root bows out, then runs down
        const r = new THREE.Mesh(taper([top, knee, bot], 0.045, 0.06, 8, 6), ringMat); r.castShadow = true; group.add(r);
      }
      const leafMat = shared('pandanus', () => addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getHerbLeafTexture('spiky', '#4f8a4a'), alphaTest: 0.45, side: THREE.DoubleSide }), 0.08));
      const top = new THREE.Vector3(lx, 0.6 + TH, 0);
      for (let b = 0; b < 3; b++) {
        const a = b * 2.1 + rand() * 0.5, tip = new THREE.Vector3(top.x + Math.cos(a) * 0.9, top.y + 0.6 + rand() * 0.4, top.z + Math.sin(a) * 0.9);
        const br = new THREE.Mesh(taper([top.clone().add(new THREE.Vector3(0, -0.12, 0)), top.clone().lerp(tip, 0.5).add(new THREE.Vector3(Math.cos(a) * 0.12, -0.05, Math.sin(a) * 0.12)), tip], 0.11, 0.07, 10, 10), ringMat); br.castShadow = true; group.add(br);
        for (let l = 0; l < 14; l++) {
          const la = l * 2.4, lf = new THREE.Mesh(frondGeo(0.12, 1.5, 0.9 + (l % 3) * 0.3, 0.06, 6), leafMat);
          lf.position.copy(tip); lf.rotation.order = 'YXZ'; lf.rotation.y = la; lf.rotation.x = 0.25 + (l % 4) * 0.28; lf.castShadow = true; group.add(lf);
        }
        if (b < 2) { const f = makeFruit(p, b, rand); f.position.set(tip.x, tip.y - 0.05, tip.z); group.add(f); fruitMeshes.push(f); }
      }
    } else if (p.shape === 'bamboo' && p.id === 'sugarcane') {
      // The world generator's random sequence must not shift (felled trees and gathered spots are stored by their order):
      // the old shared model drew exactly 50 numbers, so draw a seed and skip the rest, then use a private generator.
      const rr = (() => { let sd = Math.floor(rand() * 2147483646) + 1; for (let k = 0; k < 49; k++) rand(); return () => (sd = sd * 16807 % 2147483647) / 2147483647; })();
      // Sugarcane: a dense tussock of thin (3–5 cm) jointed stalks 2–3 m tall, purple-red with a waxy bloom below each node, never branching;
      // long ribbon leaves arch out and droop from the upper third, old leaves hang dry and brown lower down.
      const caneMat = shared('cane', () => new THREE.MeshLambertMaterial({ map: stalkTexture('cane') })), green = shared('caneleaf', () => addWind(new THREE.MeshLambertMaterial({ color: 0x6aa646, emissive: 0x1c3010, side: THREE.DoubleSide }), 0.005, 0.035));   // a little self-light so the undersides do not go black
      const dry = new THREE.MeshLambertMaterial({ color: 0xb59a62, side: THREE.DoubleSide });
      const dryParts = [];
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4 + rr() * 0.4, dist = 0.05 + rr() * 0.32, h = 2.2 + rr() * 1.0, r = 0.022 + rr() * 0.008;
        const sub = new THREE.Group(); sub.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist); sub.rotation.set(Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08);
        const stalk = new THREE.Mesh(uvScale(new THREE.CylinderGeometry(r * 0.8, r, h, 8), 1, h / 0.55), caneMat);
        stalk.position.y = h / 2; stalk.castShadow = true; sub.add(stalk);
        const leaves = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
        for (let l = 0; l < 7; l++) {   // leaves alternate on two sides of the stalk, the youngest upright at the top
          const y = h * (0.62 + l * 0.055), side = (l % 2 ? Math.PI : 0) + a + rr() * 0.5, L = 1.0 + rr() * 0.5;
          e.set(0.35 + (6 - l) * 0.12 + rr() * 0.15, side, 0); q.setFromEuler(e);
          m.compose(new THREE.Vector3(0, y, 0), q, new THREE.Vector3(1, 1, 1));
          leaves.push([frondGeo(0.065, L, 0.75 + rr() * 0.35, 0.012, 8), m.clone()]);
        }
        const lm = new THREE.Mesh(mergeGeos(leaves), green); lm.castShadow = true; sub.add(lm);
        for (let k = 0; k < 2; k++) {   // dry old leaves hanging from the lower stalk
          e.set(2.0 + rr() * 0.6, a + k * Math.PI + rr(), 0); q.setFromEuler(e);
          const dm = new THREE.Matrix4().compose(new THREE.Vector3(sub.position.x, h * (0.25 + k * 0.15), sub.position.z), q, new THREE.Vector3(1, 1, 1));
          dryParts.push([frondGeo(0.05, 0.8 + rr() * 0.4, 0.2, 0.01, 4), dm]);
        }
        group.add(sub); if (i % 2 === 0) fruitMeshes.push(sub);   // the stalks you can cut
      }
      group.add(new THREE.Mesh(mergeGeos(dryParts), dry));
    } else if (p.shape === 'bamboo') {
      // The world generator's random sequence must not shift (felled trees and gathered spots are stored by their order):
      // the old shared model drew exactly 50 numbers, so draw a seed and skip the rest, then use a private generator.
      const rr = (() => { let sd = Math.floor(rand() * 2147483646) + 1; for (let k = 0; k < 49; k++) rand(); return () => (sd = sd * 16807 % 2147483647) / 2147483647; })();
      // Giant bamboo (Bambusa vulgaris): a clump of thick woody culms 8–11 m tall, ringed with nodes every 30–40 cm, arching outward,
      // with short side branches from the upper nodes carrying feathery sprays of small leaves.
      const leafMat = new THREE.MeshLambertMaterial({ map: PS.tex.getCanopyCardTexture(p, false), alphaTest: 0.35, transparent: true, side: THREE.DoubleSide });
      canopyMats.push(leafMat);
      const culmMat = shared('culm', () => new THREE.MeshLambertMaterial({ map: stalkTexture('bamboo') })), branchMat = new THREE.MeshLambertMaterial({ color: 0x7a9a4a });
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4 + rr() * 0.5, dist = 0.12 + rr() * 0.45, h = 8 + rr() * 3, r = 0.07 + rr() * 0.035;
        const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), lean = 0.12 + dist * 0.35;
        const pts = [0, 0.3, 0.6, 0.85, 1].map(t => new THREE.Vector3(out.x * (dist + h * lean * t * t), h * t * (1 - lean * 0.25 * t), out.z * (dist + h * lean * t * t)));
        const curve = new THREE.CatmullRomCurve3(pts), sub = new THREE.Group();
        const culm = new THREE.Mesh(uvScale(new THREE.TubeGeometry(curve, 16, r, 8, false), h / 1.4, 1), culmMat);
        culm.castShadow = true; sub.add(culm);
        for (let k = 0; k < 6; k++) {   // side branches from the upper half, with a leaf spray at the tip and along them
          const u = 0.5 + k * 0.085, p0 = curve.getPoint(u), ba = a + (k % 2 ? 1.2 : -1.2) + rr() * 0.6, bl = 0.8 + rr() * 0.7;
          const p1 = p0.clone().add(new THREE.Vector3(Math.cos(ba) * bl, 0.35 + rr() * 0.3, Math.sin(ba) * bl));
          const d = p1.clone().sub(p0), br = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, d.length(), 5), branchMat);
          br.position.copy(p0).add(p1).multiplyScalar(0.5); br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); sub.add(br);
          const card = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), leafMat);
          card.position.copy(p1); card.rotation.set((rr() - 0.5) * 0.8, ba, (rr() - 0.5) * 0.6); sub.add(card);
        }
        const tip = curve.getPoint(1), cap = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), leafMat);
        cap.position.copy(tip); cap.rotation.set(0.3, a, 0); sub.add(cap);
        group.add(sub); if (i % 3 === 0) fruitMeshes.push(sub);   // the culms you can cut
      }
    } else {
      const trunkH = p.id === 'banana' ? 2.6 : 3.4;
      const soft = p.id === 'banana' || p.id === 'papaya';
      const trunkMat = soft ? shared('stem_' + p.id, () => new THREE.MeshLambertMaterial({ map: PS.tex.getTrunkTexture(p.id) })) : barkMat;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(p.id === 'papaya' ? 0.12 : p.id === 'banana' ? 0.13 : 0.18, p.id === 'banana' ? 0.24 : p.id === 'papaya' ? 0.21 : 0.28, trunkH, soft ? 24 : 14), trunkMat);
      trunk.position.y = trunkH * 0.5; trunk.castShadow = true; group.add(trunk);

      if (p.id === 'banana') {   // long flat paddle leaves rising from the top and arching over; one old leaf hangs dry
        const leafTex = PS.tex.getBananaLeafTexture();
        const greenMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.4, side: THREE.DoubleSide });
        const dryMat = new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: 0.4, side: THREE.DoubleSide, color: 0xb39a5c });
        const L = 2.6;
        for (let i = 0; i < 9; i++) {
          const old = i === 8, a = (i / 8) * Math.PI * 2 + rand() * 0.35, tilt = old ? 2.4 : 0.7 + (i % 3) * 0.25 + rand() * 0.15;
          const geo = new THREE.PlaneGeometry(0.78, L, 2, 8), pos = geo.attributes.position;
          for (let v = 0; v < pos.count; v++) {   // tip droops outwards, both halves fold slightly along the midrib
            const n = (pos.getY(v) + L / 2) / L, w = Math.abs(pos.getX(v)) / 0.39;
            pos.setZ(v, n * n * (old ? 0.2 : 1.1) + w * 0.07);
          }
          geo.translate(0, L / 2, 0); geo.computeVertexNormals();   // pivot at the leaf base
          const leaf = new THREE.Mesh(geo, old ? dryMat : greenMat);
          leaf.position.set(Math.cos(a) * 0.12, trunkH - (old ? 0.35 : 0.05), Math.sin(a) * 0.12);
          leaf.rotation.order = 'YXZ'; leaf.rotation.y = -a + Math.PI / 2; leaf.rotation.x = tilt;
          leaf.castShadow = true; group.add(leaf);
        }
        const cigar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.11, 0.95, 16), new THREE.MeshLambertMaterial({ color: 0x6fae4f }));
        cigar.position.y = trunkH + 0.4; group.add(cigar);   // young rolled-up leaf in the centre
      } else if (p.id === 'papaya') {   // one soft stem with an umbrella of big lobed leaves on long hollow stalks
        const leafMat = new THREE.MeshLambertMaterial({ map: PS.tex.getHerbLeafTexture('palmate', '#4e9444'), alphaTest: 0.45, side: THREE.DoubleSide }), petMat = new THREE.MeshLambertMaterial({ color: 0x9db86a });
        const parts = [], lparts = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
        for (let i = 0; i < 13; i++) {
          const a = i * 2.4 + rand() * 0.3, up = 0.35 + (i % 4) * 0.22, L = 1.1 + rand() * 0.3;
          const dir = new THREE.Vector3(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)), tip = new THREE.Vector3(0, trunkH, 0).addScaledVector(dir, L);
          q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.compose(new THREE.Vector3(0, trunkH, 0).addScaledVector(dir, L / 2), q, new THREE.Vector3(1, L, 1)); parts.push([new THREE.CylinderGeometry(0.018, 0.026, 1, 5), m.clone()]);
          e.set(-Math.PI / 2 + 0.25 + rand() * 0.3, 0, 0, 'YXZ'); e.y = -a + Math.PI / 2; q.setFromEuler(e);
          m.compose(tip, q, new THREE.Vector3(1, 1, 1)); lparts.push([new THREE.PlaneGeometry(1.15, 1.15).translate(0, 0.45, 0), m.clone()]);
        }
        group.add(new THREE.Mesh(mergeGeos(parts), petMat));
        const lm = new THREE.Mesh(mergeGeos(lparts), leafMat); lm.castShadow = true; group.add(lm);
      } else {
        leafyCrown(p, rand, group, canopyMats, trunk, trunkH);
        if (p.id === 'mangrove') {   // arching stilt roots from the lower trunk down into the mud, branching as they go
          const rootMat = new THREE.MeshLambertMaterial({ color: 0x6a5e4e }), parts = [];
          for (let k = 0; k < 11; k++) {
            const a = k / 11 * 6.28 + rand() * 0.4, h0 = 0.6 + rand() * 1.3, reach = 1.1 + rand() * 1.1, pts = [new THREE.Vector3(0, h0, 0)];
            for (let t = 1; t <= 6; t++) {   // a bow: out and up a little first, then down into the mud
              const u = t / 6, rr = reach * u, y = h0 + Math.sin(u * Math.PI * 0.9) * 0.45 - h0 * u * u;
              pts.push(new THREE.Vector3(Math.cos(a) * rr, Math.max(-0.15, y), Math.sin(a) * rr));
            }
            parts.push([taper(pts, 0.065, 0.032, 10, 6), new THREE.Matrix4()]);
          }
          const rm = new THREE.Mesh(mergeGeos(parts), rootMat); rm.castShadow = true; group.add(rm);
        }
      }

      if (p.id === 'banana') {   // one bunch hanging from the top of the pseudostem
        const b = makeFruit(p, 0, rand); b.scale.set(1.7, 1.7, 1.7); b.position.set(0.25, trunkH + 0.2, 0.45); b.rotation.x = 0.2;
        group.add(b); fruitMeshes.push(b);
      } else {
        const onTrunk = p.id === 'jackfruit' || p.id === 'papaya';   // cauliflorous: fruit grows straight from the trunk
        const n = onTrunk ? 5 : (p.id === 'breadfruit' || p.id === 'soursop' ? 5 : 7);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + 0.3 + rand() * 0.3;
          const rad = onTrunk ? (p.id === 'papaya' ? 0.2 : 0.3) : 0.55 + rand() * 0.45;
          const fy = p.id === 'papaya' ? trunkH - 0.25 - (i % 2) * 0.3 : (p.id === 'jackfruit' ? trunkH * (0.35 + 0.12 * (i % 3)) : trunkH - 0.05 - rand() * 0.35);
          const f = makeFruit(p, i, rand), cl = !onTrunk && group.userData.clusters;
          if (cl) { const c = cl[i % cl.length], fa = rand() * 6.28; f.position.set(c.c.x + Math.cos(fa) * c.r * 0.55, c.c.y - c.r * c.fy * 0.55, c.c.z + Math.sin(fa) * c.r * 0.55); }
          else f.position.set(Math.cos(a) * rad, fy, Math.sin(a) * rad);
          f.rotation.y = rand() * Math.PI;
          group.add(f); fruitMeshes.push(f);
        }
      }
    }
    finishPlant(group, group, fruitMeshes);
    return { group, fruitMeshes, canopyMats };
  }

  return {
    bumpy, leafBall, pinnateGeo, driftGeo, lateTools: M_, finishPlant, rockGeoCache, rockGeo, rockMesh, blobGeoCache, blobGeo, mergeGeos, bake, grassFarGeo, crownGeos, leafShadow, frondGeo, fernGeoCache, fernGeo, grassTuftGeo, windUniform, addWind, fruitMatCache, fMat, stalkMat, hangStalk, makeFruit, herbMatCache, herbMat, createFauna3D, createHybridTree3D
  };
})();
