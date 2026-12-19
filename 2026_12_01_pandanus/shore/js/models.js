/* ============================================================================
   js/models.js — Shapes and 3D models: stones, leaves, grass, wind sway, fruits, herbs, animals, trees
   ============================================================================ */
window.PS = window.PS || {};

PS.models = (function () {
  /* ---------- Soft natural shapes ---------- */
  const rockGeoCache = [];
  /** Rounded, slightly lumpy stone (unit size) with a flatter base; 6 variants. */
  function rockGeo(k = 0) {
    k = ((k % 6) + 6) % 6; if (rockGeoCache[k]) return rockGeoCache[k];
    const g = new THREE.SphereGeometry(1, 18, 12), p = g.attributes.position, v = new THREE.Vector3(), s = k * 1.7 + 0.3;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      let d = 1 + 0.16 * Math.sin(v.x * 2.7 + s) * Math.sin(v.y * 2.3 + s * 1.3) + 0.1 * Math.sin(v.z * 3.1 + s * 0.7) + 0.04 * Math.sin((v.x + v.z) * 7 + s);
      v.multiplyScalar(d); if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.25;
      p.setXYZ(i, v.x, v.y * 0.8, v.z);
    }
    g.computeVertexNormals(); rockGeoCache[k] = g; return g;
  }
  function rockMesh(mat, r, k, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(rockGeo(k), mat); m.scale.set(r * sx, r * sy, r * sz); return m; }
  /** Puffy foliage mass (unit size). */
  let blobGeoCache = null;
  function blobGeo() {
    if (blobGeoCache) return blobGeoCache;
    const g = new THREE.SphereGeometry(1, 16, 12), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.12 * Math.sin(v.x * 5) * Math.sin(v.y * 4.4) * Math.sin(v.z * 4.8)); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); blobGeoCache = g; return g;
  }
  /** Joins plain (non-indexed) geometries with their own matrices into one. */
  function mergeGeos(list) {
    const pos = [], nor = [], uv = [], col = [], anyCol = list.some(([g]) => g.attributes.color);
    const add = (dst, arr) => { for (let i = 0; i < arr.length; i++) dst.push(arr[i]); };
    list.forEach(([geo, mtx]) => {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(mtx);
      const n = g.attributes.position.count;
      add(pos, g.attributes.position.array); add(nor, g.attributes.normal.array);
      if (g.attributes.uv) add(uv, g.attributes.uv.array); else for (let i = 0; i < n * 2; i++) uv.push(0);
      if (anyCol) { if (g.attributes.color) add(col, g.attributes.color.array); else for (let i = 0; i < n * 3; i++) col.push(1); }
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (anyCol) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return out;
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
      const a = (b / 12) * Math.PI * 2 + b * 0.7, lean = 0.18 + (b % 3) * 0.1, h = 0.24 + ((b * 37) % 10) / 10 * 0.24, w = 0.018 + (b % 2) * 0.007;
      const ox = Math.cos(a) * 0.05, oz = Math.sin(a) * 0.05, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
      for (let k = 0; k <= 3; k++) {
        const t = k / 3, cx = ox + dx * lean * t * t * h * 2.2, cz = oz + dz * lean * t * t * h * 2.2, y = h * t, ww = w * (1 - t);
        pos.push(cx - px * ww, y, cz - pz * ww, cx + px * ww, y, cz + pz * ww);
        const c0 = [0.28 + t * 0.24, 0.48 + t * 0.3, 0.17 + t * 0.1];
        col.push(...c0, ...c0); nor.push(0, 1, 0, 0, 1, 0);
        if (k < 3) idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2, vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);   // both windings, so both sides are lit alike
        vi += 2;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  const windUniform = { value: 0 };
  /** Grass and ferns sway in the wind (vertex shader bend, stronger towards the tips). */
  function addWind(mat, strength, flutter = 0) {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uWind = windUniform;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float wph = modelMatrix[3].x * 0.31 + modelMatrix[3].z * 0.23;
        #ifdef USE_INSTANCING
          wph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
        #endif
        float wb = position.y * position.y * ${strength.toFixed(3)};
        transformed.x += sin(uWind * 1.7 + wph) * wb; transformed.z += cos(uWind * 1.3 + wph * 1.4) * wb * 0.6;
        ${flutter ? `float fl = sin(uWind * 7.3 + position.x * 2.1 + position.z * 1.7 + wph) * ${flutter.toFixed(3)} * min(1.0, position.y * 0.4);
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

  /* ---------- Fruits with their real shape and colour (as they hang on the plant) ---------- */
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
    if (id === 'coconut') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 9, 8), fMat(i % 3 === 2 ? '#8a6a3a' : '#6f9a3a')); m.scale.set(1, 1.18, 1); g.add(m); return g; }
    if (id === 'papaya') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 9, 8), fMat(['#7fa83a', '#c4b03a', '#ef9a3a'][i % 3])); m.scale.set(1, 1.75, 1); m.position.y = -0.18; g.add(m); return g; }
    if (id === 'jackfruit') { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), fMat(i % 2 ? '#a9b24a' : '#8fa63e')); m.scale.set(1, 1.8, 1); m.position.y = -0.36; g.add(m); return g; }
    if (id === 'breadfruit') { hangStalk(g, 0.12); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), fMat('#8dbb4e')); m.position.y = -0.18; g.add(m); return g; }
    if (id === 'soursop') { hangStalk(g, 0.1); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), fMat('#5f9a40')); m.scale.set(1, 1.45, 1); m.position.y = -0.2; g.add(m); return g; }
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
      const sh = new THREE.Shape();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.035 : 0.075, a = (k / 10) * Math.PI * 2; if (k === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.012, bevelSegments: 1 }), fMat(i % 2 ? '#e8d23a' : '#c9cf48'));
      m.rotation.x = Math.PI / 2; m.position.y = -0.02; g.add(m); return g;
    }
    if (id === 'rambutan') {   // cluster of small red hairy fruits
      hangStalk(g, 0.15);
      for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), fMat(k % 3 ? '#d4283a' : '#e8653a')); m.position.set(Math.cos(k * 1.1) * 0.06, -0.04 - (k % 3) * 0.05, Math.sin(k * 1.1) * 0.06); g.add(m); }
      return g;
    }
    if (id === 'moringa') {   // long thin "drumstick" pods
      for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.85, 5), fMat('#6f9a3e')); m.position.set((k - 1) * 0.06, -0.42, 0); m.rotation.z = (k - 1) * 0.12; g.add(m); }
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
    if (id === 'chili') { const m = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 6), fMat('#d42a1f')); m.rotation.x = Math.PI; m.position.y = -0.08; g.add(m); return g; }
    if (id === 'pandanus') {   // big round syncarp of orange-tipped wedges, hanging on a short stalk
      hangStalk(g, 0.15); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), fMat(i % 2 ? '#e8862a' : '#c9a23a')); m.scale.set(1, 1.15, 1); m.position.y = -0.22; g.add(m);
      for (let k = 0; k < 10; k++) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.06, 5), fMat('#d9682a')); const a = k * 0.63, b = (k % 3 - 1) * 0.6; w.position.set(Math.cos(a) * 0.19 * Math.cos(b), -0.22 + Math.sin(b) * 0.2, Math.sin(a) * 0.19 * Math.cos(b)); w.lookAt(0, -0.22, 0); w.rotateX(-Math.PI / 2); g.add(w); }
      return g;
    }
    if (id === 'cerbera') { hangStalk(g, 0.1); const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), fMat(['#6f9a3a', '#b8403a', '#4a1f3a'][i % 3])); m.scale.set(0.9, 1.35, 0.9); m.position.y = -0.12; g.add(m); return g; }
    if (id === 'takamaka') { hangStalk(g, 0.06); const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), fMat(i % 3 ? '#7aa83a' : '#b0a04a')); m.position.y = -0.07; g.add(m); return g; }
    if (id === 'tropical_almond') { hangStalk(g, 0.05); const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), fMat(i % 3 === 2 ? '#c8402a' : '#9ab83c')); m.scale.set(0.7, 1.4, 1.1); m.position.y = -0.08; g.add(m); return g; }
    if (id === 'mangrove') {   // a propagule: long green cigar hanging from a brown fruit cap
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), fMat('#7a5a32')); cap.position.y = -0.04; g.add(cap);
      const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.009, 0.42, 6), fMat(i % 2 ? '#5f7a34' : '#6f8a3a')); pr.position.y = -0.27; g.add(pr); hangStalk(g, 0.03); return g;
    }
    if (id === 'thespesia') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), fMat(i % 2 ? '#f2d02e' : '#6a7a3a')); m.scale.set(1, 0.7, 1); g.add(m); return g; }
    if (id === 'dragonfruit') { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), fMat('#e0437a')); m.scale.set(1, 1.3, 1); g.add(m); return g; }
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 7), fMat(p.fruitColor || '#ebba62')); g.add(m);
    return g;
  }

  /* ---------- Herbs, shrubs and vines as soft 3D plants ---------- */
  const herbMatCache = {};
  function herbMat(kind, hex) {
    const k = kind + hex;
    return herbMatCache[k] || (herbMatCache[k] = addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getHerbLeafTexture(kind, hex), alphaTest: 0.45, side: THREE.DoubleSide }), 0.06));
  }
  /** Returns { group, fruitMeshes, body } for a non-tree plant; fruit/flowers/tubers go in fruitMeshes (hidden when picked). */
  function createHerb3D(p, rand) {
    const group = new THREE.Group(), body = new THREE.Group(), fruitMeshes = [], batches = {};
    group.add(body);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    /** leaf pointing out at compass angle a, tilted from vertical by tilt, base at (x, y, z) */
    const leaf = (kind, hex, w, L, droop, a, tilt, x = 0, y = 0, z = 0, fold = 0.03) => {
      e.set(tilt, -a + Math.PI / 2, 0, 'YXZ'); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, y, z), q, one);
      const key = kind + hex; (batches[key] = batches[key] || { mat: herbMat(kind, hex), list: [] }).list.push([frondGeo(w, L, droop, fold, 4), m4.clone()]);
    };
    const stem = (hex, r, x0, y0, z0, x1, y1, z1) => {
      const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, len, 6), fMat(hex));
      c.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize()); c.castShadow = r > 0.02; body.add(c); return c;
    };
    const ball = (hex, r, x, y, z, sx = 1, sy = 1, sz = 1, fruit = true) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), fMat(hex)); b.scale.set(sx, sy, sz); b.position.set(x, y, z);
      (fruit ? group : body).add(b); if (fruit) fruitMeshes.push(b); return b;
    };
    const flower = (petalHex, centreHex, r, x, y, z) => {   // five petals around a centre, facing up
      const f = new THREE.Group(), parts = [], mm = new THREE.Matrix4(), pg = new THREE.SphereGeometry(r, 8, 6); pg.scale(1, 0.25, 0.6);
      for (let k = 0; k < 5; k++) { mm.makeRotationY(-k * 1.257); mm.setPosition(Math.cos(k * 1.257) * r, 0, Math.sin(k * 1.257) * r); parts.push([pg, mm.clone()]); }
      f.add(new THREE.Mesh(mergeGeos(parts), fMat(petalHex)));
      const cn = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 8, 6), fMat(centreHex)); cn.position.y = r * 0.15; f.add(cn);
      f.position.set(x, y, z); f.rotation.set((rand() - 0.5) * 0.6, rand() * 6, (rand() - 0.5) * 0.6); group.add(f); fruitMeshes.push(f); return f;
    };
    const R = (a, b) => a + rand() * (b - a), id = p.id;

    if (id === 'pineapple') {   // rosette of stiff, spiny grey-green leaves; fruit on a short stalk in the centre
      for (let i = 0; i < 26; i++) leaf('spiky', '#557a4c', 0.09, R(0.7, 1.0), R(0.15, 0.4), i * 2.4, R(0.35, 1.25), 0, 0.05, 0);
      stem('#5b7d44', 0.03, 0, 0, 0, 0, 0.4, 0);
      const f = makeFruit(p, 0, rand); f.scale.setScalar(1.5); f.position.y = 0.55; group.add(f); fruitMeshes.push(f);
    } else if (id === 'rice') {   // upright clump of narrow leaves with nodding golden panicles
      for (let i = 0; i < 34; i++) leaf('blade', '#86a64a', 0.04, R(0.7, 1.05), R(0.1, 0.35), rand() * 6.28, R(0.05, 0.4), R(-0.08, 0.08), 0, R(-0.08, 0.08));
      for (let i = 0; i < 7; i++) {
        const pan = new THREE.Group(), a = rand() * 6.28;
        for (let k = 0; k < 9; k++) { const g = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), fMat(k % 3 ? '#d8bf62' : '#c9a94a')); g.scale.set(1, 1.8, 1); g.position.set(Math.cos(a) * k * 0.022, -k * k * 0.004, Math.sin(a) * k * 0.022); pan.add(g); }
        pan.position.set(R(-0.1, 0.1), R(0.85, 1.05), R(-0.1, 0.1)); group.add(pan); fruitMeshes.push(pan);
      }
    } else if (id === 'sweet_potato') {   // low trailing vine with heart-shaped leaves; pale lilac flowers; a tuber showing
      for (let i = 0; i < 26; i++) { const a = rand() * 6.28, r = R(0.1, 1.0); leaf('heart', '#5a9a48', 0.2, 0.2, 0.02, rand() * 6.28, R(1.0, 1.4), Math.cos(a) * r, R(0.08, 0.2), Math.sin(a) * r); }
      for (let i = 0; i < 6; i++) { const a = rand() * 6.28, r = R(0.2, 0.9); stem('#6b7a3a', 0.008, 0, 0.05, 0, Math.cos(a) * r, 0.06, Math.sin(a) * r); }
      for (let i = 0; i < 3; i++) { const a = rand() * 6.28; flower('#d9c2ea', '#7a3f8c', 0.035, Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5); }
      ball('#b8553a', 0.07, 0.15, 0.03, 0.1, 1.8, 0.8, 1);
    } else if (id === 'taro') {   // big arrow-heart leaves hanging tip-down on long stalks
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + rand() * 0.3, h = R(0.65, 0.95), r = R(0.15, 0.3);
        stem('#5b8a4a', 0.018, 0, 0, 0, Math.cos(a) * r, h, Math.sin(a) * r);
        leaf('heart', '#3f7d45', 0.7, 0.75, 0.12, a, R(1.75, 2.1), Math.cos(a) * r, h, Math.sin(a) * r, 0.08);
      }
      ball('#7a5a44', 0.09, 0, 0.04, 0, 1, 0.8, 1);
    } else if (id === 'cassava') {   // slender knobbly stems, hand-shaped leaves on reddish stalks near the top
      for (let s = 0; s < 4; s++) {
        const a = s * 1.6, tx = Math.cos(a) * 0.25, tz = Math.sin(a) * 0.25, h = R(1.4, 1.8);
        stem('#8c7a64', 0.025, 0, 0, 0, tx, h, tz);
        for (let k = 0; k < 4; k++) { const la = rand() * 6.28, y = h - k * 0.18; stem('#a5463a', 0.006, tx, y, tz, tx + Math.cos(la) * 0.2, y + 0.06, tz + Math.sin(la) * 0.2); leaf('palmate', '#4f8a46', 0.42, 0.42, 0.08, la, R(1.1, 1.5), tx + Math.cos(la) * 0.2, y + 0.06, tz + Math.sin(la) * 0.2); }
      }
      ball('#9e7a56', 0.05, 0.12, 0.03, 0.05, 1, 0.7, 3);
    } else if (id === 'winged_bean' || id === 'passionfruit') {   // vine climbing a bamboo stake
      stem('#c9b77a', 0.03, 0, 0, 0, 0, 1.9, 0); stem('#c9b77a', 0.02, -0.5, 1.7, 0, 0.5, 1.7, 0);
      for (let i = 0; i < 26; i++) { const t = i / 26, a = t * 14, y = 0.15 + t * 1.6; leaf(id === 'winged_bean' ? 'trifol' : 'lance', '#4d9150', 0.2, 0.22, 0.05, a, R(0.9, 1.3), Math.cos(a) * 0.05, y, Math.sin(a) * 0.05); }
      for (let i = 0; i < 6; i++) leaf('lance', '#4d9150', 0.14, 0.18, 0.05, rand() * 6.28, R(1, 1.4), R(-0.45, 0.45), 1.72, 0);
      if (id === 'winged_bean') {
        for (let i = 0; i < 6; i++) {   // four-winged pods hanging down
          const pod = new THREE.Group(); [0, Math.PI / 2].forEach(r => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.006), fMat('#7cb04a')); w.rotation.y = r; pod.add(w); });
          pod.position.set(R(-0.4, 0.4), R(0.9, 1.55), R(-0.08, 0.08)); group.add(pod); fruitMeshes.push(pod);
        }
        for (let i = 0; i < 3; i++) flower('#8fa8f0', '#f0f0ff', 0.03, R(-0.3, 0.3), R(1.0, 1.7), 0.08);
      } else {
        for (let i = 0; i < 6; i++) ball(i % 3 ? '#6b2f6e' : '#8a3f7e', 0.065, R(-0.45, 0.45), R(1.0, 1.6), R(-0.08, 0.08), 1, 1.05, 1);
        flower('#f4f0ff', '#7b3fa0', 0.05, 0.2, 1.45, 0.1);
      }
    } else if (id === 'peanuts') {   // low clover-like mound with small yellow flowers
      for (let i = 0; i < 30; i++) { const a = rand() * 6.28, r = R(0, 0.3); leaf('trifol', '#5c9646', 0.13, 0.13, 0.02, rand() * 6.28, R(0.7, 1.3), Math.cos(a) * r, R(0.08, 0.3), Math.sin(a) * r); }
      for (let i = 0; i < 5; i++) { const a = rand() * 6.28; flower('#f2c430', '#d98f1a', 0.022, Math.cos(a) * 0.25, 0.3, Math.sin(a) * 0.25); }
    } else if (['calamansi', 'chili', 'sisal', 'marigold', 'noni', 'scaevola', 'jatropha'].includes(id)) {   // bushes
      const cfg = { calamansi: [1.3, 0.5, '#3c7d3e', 'lance', 0.12, 0.2], chili: [0.6, 0.32, '#488a43', 'lance', 0.06, 0.13], sisal: [1.7, 0.75, '#4f8a4a', 'heart', 0.2, 0.2], marigold: [0.5, 0.28, '#4a8a41', 'palmate', 0.12, 0.12],
        noni: [2.0, 0.8, '#2a6a32', 'lance', 0.22, 0.32], scaevola: [1.2, 0.85, '#86b86a', 'lance', 0.12, 0.16], jatropha: [1.8, 0.6, '#4f8f46', 'palmate', 0.22, 0.22] }[id];
      const [H, Rr, hex, kind, lw, ll] = cfg;
      for (let s = 0; s < (id === 'sisal' ? 5 : 3); s++) { const a = s * 2.1; stem(id === 'sisal' ? '#7a6a52' : '#6a7a42', id === 'sisal' ? 0.035 : 0.012, 0, 0, 0, Math.cos(a) * Rr * 0.4, H * 0.5, Math.sin(a) * Rr * 0.4); }
      const fol = new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(hex) });
      for (let k = 0; k < 3; k++) {   // a few overlapping leafy masses reaching down towards the ground: irregular, natural outline
        const a = k * 2.1 + rand(), core = new THREE.Mesh(blobGeo(), fol);
        core.scale.set(Rr * R(0.5, 0.7), H * R(0.3, 0.4), Rr * R(0.5, 0.7)); core.position.set(Math.cos(a) * Rr * 0.3, H * R(0.42, 0.6), Math.sin(a) * Rr * 0.3); core.rotation.y = rand() * 6; core.castShadow = true; body.add(core);
      }
      const n = id === 'sisal' ? 70 : 55;
      for (let i = 0; i < n; i++) {   // leaves all over the bush, pointing outwards
        const a = rand() * 6.28, u = R(-0.7, 1), y = H * (0.5 + u * 0.42), rr = Rr * Math.sqrt(Math.max(0.05, 1 - u * u));
        leaf(kind, hex, lw * 1.25, ll * 1.25, 0.05, a, R(0.8, 1.7), Math.cos(a) * rr * 0.75, y, Math.sin(a) * rr * 0.75);
      }
      if (id === 'calamansi') for (let i = 0; i < 12; i++) { const a = rand() * 6.28, u = R(-0.4, 0.8); ball(i % 3 ? '#e0a92e' : '#8fb83c', 0.035, Math.cos(a) * Rr * 0.85, H * (0.62 + u * 0.3), Math.sin(a) * Rr * 0.85); }
      if (id === 'chili') for (let i = 0; i < 12; i++) { const a = rand() * 6.28, f = makeFruit(p, i, rand); f.position.set(Math.cos(a) * Rr * 0.8, H * R(0.45, 0.85), Math.sin(a) * Rr * 0.8); f.rotation.z = R(-0.3, 0.3); group.add(f); fruitMeshes.push(f); }
      if (id === 'sisal') for (let i = 0; i < 7; i++) { const a = rand() * 6.28, u = R(0, 0.8); flower('#f2d02e', '#7a1f2a', 0.06, Math.cos(a) * Rr * 0.95, H * (0.62 + u * 0.3), Math.sin(a) * Rr * 0.95); }
      if (id === 'sisal') for (let i = 0; i < 6; i++) {   // pale strips of peeled bast hanging from the stems: the fibre you twist into rope
        const a = i * 1.05 + rand() * 0.4, r = Rr * 0.55, strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, R(0.5, 0.8), 0.006), fMat(i % 2 ? '#f1e4c0' : '#e3cf9c'));
        strip.position.set(Math.cos(a) * r, R(0.35, 0.55), Math.sin(a) * r); strip.rotation.set(R(-0.25, 0.25), a, R(-0.3, 0.3)); body.add(strip);
      }
      if (id === 'noni') for (let i = 0; i < 8; i++) {   // lumpy pale fruits covered in eyes
        const a = rand() * 6.28, f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), fMat(i % 3 ? '#d8d8a0' : '#9ab84a')); f.scale.set(1, 1.4, 1);
        f.position.set(Math.cos(a) * Rr * 0.9, H * R(0.4, 0.85), Math.sin(a) * Rr * 0.9); group.add(f); fruitMeshes.push(f);
      }
      if (id === 'scaevola') for (let i = 0; i < 12; i++) { const a = rand() * 6.28; ball(i % 3 ? '#f6f4ee' : '#f2f2f8', 0.025, Math.cos(a) * Rr * 0.95, H * R(0.6, 0.95), Math.sin(a) * Rr * 0.95); }
      if (id === 'jatropha') {
        for (let i = 0; i < 7; i++) { const a = rand() * 6.28; ball(i % 2 ? '#e8c83a' : '#9ab83c', 0.04, Math.cos(a) * Rr * 0.9, H * R(0.55, 0.9), Math.sin(a) * Rr * 0.9, 1, 1.15, 1); }
      }
      if (id === 'marigold') for (let i = 0; i < 10; i++) {   // ruffled pompom flower heads
        const a = rand() * 6.28, fl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), fMat(i % 3 ? '#f5a224' : '#f2c62e')); fl.scale.set(1, 0.7, 1);
        fl.position.set(Math.cos(a) * Rr * 0.7, H * R(0.85, 1.02), Math.sin(a) * Rr * 0.7); group.add(fl); fruitMeshes.push(fl);
      }
    } else if (id === 'beach_glory') {   // long runners over the sand with notched leaves and pink funnel flowers
      for (let r = 0; r < 5; r++) {
        const a = r * 1.26 + rand() * 0.3, L = R(1.2, 2.0);
        stem('#7a3f5a', 0.01, 0, 0.02, 0, Math.cos(a) * L, 0.03, Math.sin(a) * L);
        for (let k = 1; k < 7; k++) { const t = k / 7, x = Math.cos(a) * L * t, z = Math.sin(a) * L * t; leaf('heart', '#4f9a48', 0.16, 0.14, 0.02, rand() * 6.28, R(1.2, 1.5), x, 0.1, z); if (k % 3 === 0) flower('#d860a8', '#f6e0ee', 0.06, x + 0.05, 0.16, z); }
      }
    } else if (id === 'alocasia') {   // thick upright stem ringed with leaf scars; huge arrow leaves held up to the sky
      stem('#9a8a6a', 0.09, 0, 0, 0, 0.05, 0.9, 0.02);
      for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.01, 4, 12), fMat('#7a6a4a')); c.rotation.x = Math.PI / 2; c.position.set(0.02, 0.2 + k * 0.18, 0.01); body.add(c); }
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + rand() * 0.3, h = R(1.5, 2.0), r = R(0.2, 0.35);
        stem('#5b8a4a', 0.025, 0.04, 0.85, 0.02, Math.cos(a) * r, h, Math.sin(a) * r);
        leaf('heart', '#3f8a45', 0.95, 1.1, 0.05, a, R(0.5, 0.8), Math.cos(a) * r, h, Math.sin(a) * r, 0.1);
      }
      ball('#9a8a6a', 0.08, 0.1, 0.05, 0.05, 1, 0.7, 1);
    } else if (id === 'gloriosa' || id === 'abrus') {   // scrambling vines over a dead branch
      stem('#8a7a5a', 0.03, 0, 0, 0, 0.1, 1.5, 0); stem('#8a7a5a', 0.02, 0.1, 1.2, 0, 0.6, 1.5, 0.1);
      for (let i = 0; i < 24; i++) { const t = i / 24, a = t * 13; leaf(id === 'gloriosa' ? 'lance' : 'trifol', id === 'gloriosa' ? '#5a9a48' : '#6aa84a', id === 'gloriosa' ? 0.06 : 0.12, id === 'gloriosa' ? 0.26 : 0.14, 0.05, a, R(0.9, 1.3), Math.cos(a) * 0.06, 0.15 + t * 1.35, Math.sin(a) * 0.06); }
      if (id === 'gloriosa') for (let i = 0; i < 5; i++) {   // swept-back red and yellow flame flowers
        const fl = new THREE.Group(), x = R(-0.3, 0.5), y = R(0.8, 1.55);
        for (let k = 0; k < 6; k++) { const pt = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.12, 5), fMat(k % 2 ? '#e8402a' : '#f2c02e')); pt.position.set(Math.cos(k * 1.05) * 0.04, 0.05, Math.sin(k * 1.05) * 0.04); pt.rotation.set(Math.sin(k * 1.05) * 0.9, 0, -Math.cos(k * 1.05) * 0.9); fl.add(pt); }
        fl.position.set(x, y, R(-0.1, 0.1)); group.add(fl); fruitMeshes.push(fl);
      } else for (let i = 0; i < 6; i++) {   // curled pods showing scarlet seeds with a black spot
        const pod = new THREE.Group(), x = R(-0.3, 0.5), y = R(0.8, 1.5);
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.012), fMat('#b89a6a')); pod.add(sh);
        for (let k = 0; k < 3; k++) { const sd = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), fMat('#d8282a')); sd.position.set(0.012, -0.03 + k * 0.03, 0.008); pod.add(sd); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 4), fMat('#111111')); dot.position.set(0.02, -0.03 + k * 0.03, 0.012); pod.add(dot); }
        pod.position.set(x, y, R(-0.1, 0.1)); pod.rotation.z = R(-0.6, 0.6); group.add(pod); fruitMeshes.push(pod);
      }
    } else if (id === 'dragonfruit') {   // climbing cactus: three-ribbed green stems arching over a wooden post, magenta fruits
      stem('#7a5a3a', 0.06, 0, 0, 0, 0, 1.5, 0);
      const cactusParts = [];
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + rand() * 0.3; let x = 0, y = 1.45, z = 0;
        for (let k = 0; k < 4; k++) {
          const nx = x + Math.cos(a) * 0.17, ny = y + (k < 1 ? 0.12 : -0.14 * k), nz = z + Math.sin(a) * 0.17;
          const sq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx - x, ny - y, nz - z).normalize());
          cactusParts.push([new THREE.CylinderGeometry(0.045, 0.05, Math.hypot(nx - x, ny - y, nz - z), 3), new THREE.Matrix4().compose(new THREE.Vector3((x + nx) / 2, (y + ny) / 2, (z + nz) / 2), sq, one)]);
          x = nx; y = ny; z = nz;
        }
        if (i % 2 === 0) { const f = makeFruit(p, i, rand); f.position.set(x, y + 0.02, z); group.add(f); fruitMeshes.push(f); }
      }
      const cac = new THREE.Mesh(mergeGeos(cactusParts), fMat('#5c9a54')); cac.castShadow = true; body.add(cac);
    } else if (id === 'lemongrass') {   // dense clump of long arching blue-green blades
      for (let i = 0; i < 44; i++) leaf('blade', '#7fae6c', 0.045, R(0.8, 1.25), R(0.35, 0.7), rand() * 6.28, R(0.1, 0.55), R(-0.07, 0.07), 0, R(-0.07, 0.07));
      for (let i = 0; i < 8; i++) { const a = rand() * 6.28; stem('#c9c79a', 0.018, Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05, Math.cos(a) * 0.07, 0.25, Math.sin(a) * 0.07); }
    } else if (id === 'aloe') {   // fleshy toothed leaves in a low rosette
      for (let i = 0; i < 16; i++) leaf('aloe', '#6f9e7c', 0.13, R(0.4, 0.6), R(0.05, 0.25), i * 2.4, i < 5 ? R(0.25, 0.5) : R(0.6, 1.2), 0, 0.03, 0, 0.05);
    } else if (id === 'ginger') {   // leafy upright shoots with leaves in two ranks; knobbly rhizome at the surface
      for (let s = 0; s < 7; s++) {
        const a = rand() * 6.28, r = R(0.03, 0.22), bx = Math.cos(a) * r, bz = Math.sin(a) * r, h = R(0.7, 1.0), side = rand() * 6.28;
        stem('#6d9a4a', 0.012, bx, 0, bz, bx, h, bz);
        for (let k = 0; k < 7; k++) leaf('lance', '#5c9a4a', 0.07, 0.26, 0.06, side + (k % 2) * Math.PI, R(0.9, 1.2), bx, 0.25 + k * (h - 0.25) / 7, bz);
      }
      for (let k = 0; k < 4; k++) ball('#d8b46c', 0.045, R(-0.15, 0.15), 0.03, R(-0.15, 0.15), 1.5, 0.7, 1);
    }
    Object.values(batches).forEach(b => { const m = new THREE.Mesh(mergeGeos(b.list), b.mat); m.castShadow = true; body.add(m); });
    return { group, fruitMeshes, body };
  }

  /* ---------- Animals as small 3D models; each faces +z (its walking direction) ---------- */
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
    if (id === 'fish') {   // reef fish: deep oval body, forked yellow tail, dorsal fin
      part(S(0.06), '#3fb8d8', 0, 0, 0, 0.55, 1, 1.9);
      part(S(0.05), '#ffe066', 0, 0.005, -0.03, 0.5, 0.85, 1.2);
      const tail = new THREE.Shape(); tail.moveTo(0, 0); tail.lineTo(-0.06, 0.07); tail.lineTo(-0.04, 0); tail.lineTo(-0.06, -0.07); tail.lineTo(0, 0);
      part(new THREE.ShapeGeometry(tail), '#ffd23a', 0, 0, -0.1, 1, 1, 1, 0, Math.PI / 2, 0).material.side = THREE.DoubleSide;
      part(S(0.04, 8, 6), '#2a8fb0', 0, 0.055, -0.01, 0.15, 0.6, 1.4);
      eye(0.03, 0.015, 0.08); eye(-0.03, 0.015, 0.08);
    } else if (id === 'crab') {   // broad red-orange shell, two claws, six walking legs, stalked eyes
      part(S(0.09), '#d4552f', 0, 0.07, 0, 1.3, 0.45, 0.95);
      [-1, 1].forEach(sd => {
        for (let k = 0; k < 3; k++) { const l = part(C(0.008, 0.006, 0.13), '#c24a28', sd * 0.13, 0.05, -0.03 + k * 0.04, 1, 1, 1, 0, 0, sd * 1.0); }
        part(C(0.012, 0.012, 0.08), '#c24a28', sd * 0.1, 0.07, 0.08, 1, 1, 1, 1.2, 0, sd * 0.5);
        part(S(0.03), '#e0703a', sd * 0.12, 0.08, 0.12, 1, 0.7, 1.3);
        part(C(0.004, 0.004, 0.04), '#c24a28', sd * 0.025, 0.11, 0.06); eye(sd * 0.025, 0.135, 0.06, 0.009);
      });
    } else if (id === 'rodent') {   // hooded rat (a descendant of laboratory rats): white body, black hood over head and shoulders, black stripe down the back
      const white = new THREE.MeshPhongMaterial({ color: 0xf1ede4, shininess: 14, specular: 0x222222 });
      const fur = new THREE.MeshPhongMaterial({ color: 0x24201d, shininess: 16, specular: 0x333333 });   // the black hood
      part(S(0.07, 20, 14), null, 0, 0.075, -0.01, 0.95, 0.85, 1.45, 0, 0, 0, white);              // body, a soft pear
      part(S(0.058, 16, 12), null, 0, 0.09, 0.06, 0.98, 0.86, 0.62, 0, 0, 0, fur);                // black shoulders
      part(S(0.03, 12, 10), null, 0, 0.128, -0.04, 0.9, 0.35, 3.2, 0, 0, 0, fur);                // black stripe along the back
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
        [0.06, -0.07].forEach(z => part(S(0.014, 8, 6), '#f0b0b4', sd * 0.045, 0.012, z + 0.01, 1.1, 0.5, 1.4));   // pink paws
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
    } else if (id === 'cone_snail') {   // textile cone: a cream shell netted with golden-brown "tents", the narrow end (and its harpoon) forward
      const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
      x.fillStyle = '#efe4c4'; x.fillRect(0, 0, 128, 64);
      for (let i = 0; i < 90; i++) { const px = Math.random() * 128, py = Math.random() * 64, r = 2 + Math.random() * 5; x.fillStyle = i % 3 ? '#6a4224' : '#b8862e'; x.beginPath(); x.moveTo(px, py - r); x.lineTo(px + r, py + r); x.lineTo(px - r, py + r); x.closePath(); x.fill(); }
      const shell = new THREE.MeshPhongMaterial({ map: new THREE.CanvasTexture(c), shininess: 60, specular: 0x555544 });
      part(new THREE.ConeGeometry(0.035, 0.12, 16), null, 0, 0.03, 0.01, 1, 1, 0.8, Math.PI / 2, 0, 0, shell);   // body whorl, narrow end forward
      part(new THREE.ConeGeometry(0.034, 0.025, 16), null, 0, 0.03, -0.062, 1, 1, 0.8, -Math.PI / 2, 0, 0, shell);   // low spire
      part(C(0.006, 0.008, 0.04, 6), '#d8a8a0', 0, 0.02, 0.085, 1, 1, 1, Math.PI / 2, 0, 0);   // the siphon, sniffing for prey
    } else if (id === 'flying_fox') {   // Seychelles fruit bat (Pteropus): golden-brown mantle, fox-like face, dark leathery wings (span ~1 m)
      const fur = new THREE.MeshLambertMaterial({ color: 0x3a2a22 }), mantle = new THREE.MeshLambertMaterial({ color: 0xb07a3a });
      part(S(0.07, 14, 10), null, 0, 0, 0, 0.9, 0.85, 1.6, 0, 0, 0, fur);                       // body, nose along +z
      part(S(0.062, 14, 10), null, 0, 0.01, 0.08, 1.05, 0.95, 0.8, 0, 0, 0, mantle);             // golden mantle on the shoulders
      part(S(0.045, 12, 10), null, 0, 0.012, 0.15, 1, 0.95, 1.1, 0, 0, 0, mantle);              // head
      part(new THREE.ConeGeometry(0.022, 0.06, 10), '#4a3226', 0, 0.006, 0.205, 1, 1, 1, Math.PI / 2, 0, 0);   // pointed snout
      [-1, 1].forEach(sd => {
        part(new THREE.ConeGeometry(0.014, 0.04, 8), '#2a1e18', sd * 0.024, 0.05, 0.14, 1, 1, 0.6, -0.2, 0, sd * -0.35);   // ears
        friendlyEye(sd * 0.022, 0.025, 0.185, 0.009, sd);
        // wing: a membrane stretched between long finger bones, hinged at the shoulder (flaps in the animation)
        const w = new THREE.Shape(); w.moveTo(0, 0.04); w.lineTo(0.22, 0.1); w.lineTo(0.48, 0.02); w.quadraticCurveTo(0.36, -0.03, 0.34, -0.1); w.quadraticCurveTo(0.24, -0.06, 0.2, -0.14); w.quadraticCurveTo(0.1, -0.08, 0, -0.1); w.lineTo(0, 0.04);
        const wg = new THREE.ShapeGeometry(w); wg.rotateX(-Math.PI / 2); if (sd < 0) wg.scale(-1, 1, 1);
        const hinge = new THREE.Group(); hinge.position.set(sd * 0.04, 0.01, 0.04); body.add(hinge);
        const wm = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ color: 0x2c201b, side: THREE.DoubleSide })); wm.castShadow = true; hinge.add(wm);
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
    return { group: g, body };
  }

  /* Broadleaf crowns: the trunk forks into limbs, each limb ends in a leafy cluster (a soft core of foliage
     wrapped in outward-facing leaf sprays), so the crown has an irregular, lobed outline instead of a ball. */
  // crown shapes per species come from the biome pack: [type, height, limb reach, limbs]
  const crownOf = id => ((PS.BIOME && PS.BIOME.CROWN) || {})[id] || ['dome', 4.0, 2.6, 5];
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
    const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), L = d.length(); q.setFromUnitVectors(up, d.normalize()); m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, L, 1)); wood.push([new THREE.CylinderGeometry(r1, r0, 1, 7), m.clone()]); };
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
    const cores = [], cards = [], e = new THREE.Euler(), dir = new THREE.Vector3(), look = new THREE.Matrix4(), zAx = new THREE.Vector3(0, 0, 1), spin = new THREE.Quaternion();
    clusters.forEach(({ c, r, fy, flat }) => {
      // a small dark core keeps the cluster from looking hollow; the leaf sprays around it carry the shape
      m.compose(c, q.setFromEuler(e.set(0, rand() * 6, 0)), new THREE.Vector3(r * 0.5, r * fy * 0.5, r * 0.5)); cores.push([blobGeo(), m.clone()]);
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
    return { wood: mergeGeos(wood), cores: mergeGeos(cores), cards: mergeGeos(cards), clusters };
  }
  function leafyCrown(p, rand, group, canopyMats, trunk, trunkH) {
    const [type, H, W, nLimb] = crownOf(p.id);
    const leafHex = /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#3e7f3c';
    group.remove(trunk);   // the crown brings its own curved, forking trunk
    const g = crownGeos(type, H, W, nLimb, rand);
    const WIND = 0.0045;   // the crown sways as one (wood, core and leaves), the leaves also flutter
    const woodMesh = new THREE.Mesh(g.wood, addWind(trunk.material.clone(), WIND)); woodMesh.castShadow = true; group.add(woodMesh);
    const coreMesh = new THREE.Mesh(g.cores, addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(leafHex) }), WIND)); coreMesh.castShadow = true; group.add(coreMesh);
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
    const barkMat = new THREE.MeshLambertMaterial({ map: PS.tex.getBarkTexture() });

    if (p.shape === 'palm') {
      const fan = p.id === 'fan_palm', TH = fan ? 7.6 : 5.6, lean = fan ? 0.25 : 1.1;
      const leanX = (rand() - 0.5) * lean, leanZ = (rand() - 0.5) * lean, segs = 5;
      let cx = 0, cy = 0, cz = 0;
      const pts = [];
      for (let i = 0; i <= segs; i++) { const t = i / segs; pts.push(new THREE.Vector3(leanX * t * t, TH * t - 0.1, leanZ * t * t)); }
      cx = pts[segs].x; cy = pts[segs].y + 0.1; cz = pts[segs].z;
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.17, 8, false), tp = tube.attributes.position;
      for (let v = 0; v < tp.count; v++) {   // taper from a swollen base to a slimmer top, smooth and curved
        const t = Math.max(0, Math.min(1, (tp.getY(v) + 0.1) / TH)), k = fan ? 1.1 - t * 0.35 : 1.25 - t * 0.45, c = new THREE.Vector3(leanX * t * t, tp.getY(v), leanZ * t * t);
        tp.setX(v, c.x + (tp.getX(v) - c.x) * k); tp.setZ(v, c.z + (tp.getZ(v) - c.z) * k);
      }
      tube.computeVertexNormals();
      const PW = 0.0016;   // the whole palm bends in the wind: the higher, the more
      const trunkMesh = new THREE.Mesh(tube, addWind(barkMat.clone(), PW)); trunkMesh.castShadow = true; group.add(trunkMesh);
      const leafMat = addWind(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), PW, 0.04);
      const placed = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
      if (fan) {   // round fan leaves on long stalks, the old ones drooping
        const petMat = addWind(new THREE.MeshLambertMaterial({ color: 0x6b7a3a }), PW), pets = [], leaves = [];
        for (let i = 0; i < 16; i++) {   // stalks radiate, young leaves upright, old ones drooping and a few dead and brown
          const yaw = (i / 16) * Math.PI * 2 + rand() * 0.3, elev = i % 3 === 0 ? 0.85 : (i % 3 === 1 ? 0.35 : -0.2 - rand() * 0.35), old = i % 7 === 6;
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
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, TH, 8), barkMat); trunk.position.set(lx / 2, 0.6 + TH / 2, 0); trunk.rotation.z = -lx / TH; trunk.castShadow = true; group.add(trunk);
      for (let k = 0; k < 7; k++) {   // prop roots from the lower trunk down into the sand
        const a = k / 7 * Math.PI * 2 + rand() * 0.3, top = new THREE.Vector3(lx * 0.15, 1.0 + rand() * 0.4, 0), bot = new THREE.Vector3(Math.cos(a) * 0.7, -0.05, Math.sin(a) * 0.7);
        const len = top.distanceTo(bot), r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, len, 6), barkMat);
        r.position.copy(top).add(bot).multiplyScalar(0.5); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bot.clone().sub(top).normalize()); r.castShadow = true; group.add(r);
      }
      const leafMat = addWind(new THREE.MeshLambertMaterial({ map: PS.tex.getHerbLeafTexture('spiky', '#4f8a4a'), alphaTest: 0.45, side: THREE.DoubleSide }), 0.08);
      const top = new THREE.Vector3(lx, 0.6 + TH, 0);
      for (let b = 0; b < 3; b++) {
        const a = b * 2.1 + rand() * 0.5, tip = new THREE.Vector3(top.x + Math.cos(a) * 0.9, top.y + 0.6 + rand() * 0.4, top.z + Math.sin(a) * 0.9);
        const len = tip.distanceTo(top), br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, len, 6), barkMat);
        br.position.copy(top).add(tip).multiplyScalar(0.5); br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(top).normalize()); br.castShadow = true; group.add(br);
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
      const caneTex = stalkTexture('cane'), green = addWind(new THREE.MeshLambertMaterial({ color: 0x6aa646, emissive: 0x1c3010, side: THREE.DoubleSide }), 0.12, 0.6);   // a little self-light so the undersides do not go black
      const dry = new THREE.MeshLambertMaterial({ color: 0xb59a62, side: THREE.DoubleSide });
      const dryParts = [];
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4 + rr() * 0.4, dist = 0.05 + rr() * 0.32, h = 2.2 + rr() * 1.0, r = 0.022 + rr() * 0.008;
        const sub = new THREE.Group(); sub.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist); sub.rotation.set(Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08);
        const t = caneTex.clone(); t.needsUpdate = true; t.repeat.set(1, h / 0.55);
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, h, 8), new THREE.MeshLambertMaterial({ map: t }));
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
      const culmTex = stalkTexture('bamboo'), branchMat = new THREE.MeshLambertMaterial({ color: 0x7a9a4a });
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4 + rr() * 0.5, dist = 0.12 + rr() * 0.45, h = 8 + rr() * 3, r = 0.07 + rr() * 0.035;
        const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), lean = 0.12 + dist * 0.35;
        const pts = [0, 0.3, 0.6, 0.85, 1].map(t => new THREE.Vector3(out.x * (dist + h * lean * t * t), h * t * (1 - lean * 0.25 * t), out.z * (dist + h * lean * t * t)));
        const curve = new THREE.CatmullRomCurve3(pts), sub = new THREE.Group();
        const t = culmTex.clone(); t.needsUpdate = true; t.repeat.set(h / 1.4, 1);
        const culm = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, r, 8, false), new THREE.MeshLambertMaterial({ map: t }));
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
      const trunkMat = p.id === 'banana' ? new THREE.MeshLambertMaterial({ color: 0x5c8c42 }) : barkMat;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, trunkH, 7), trunkMat);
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
        const cigar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.9, 6), new THREE.MeshLambertMaterial({ color: 0x6fae4f }));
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
          const rootMat = new THREE.MeshLambertMaterial({ color: 0x6a5e4e }), parts = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
          const seg = (a, b, r) => { const d = b.clone().sub(a), L = d.length(); q.setFromUnitVectors(up, d.normalize()); m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, L, 1)); parts.push([new THREE.CylinderGeometry(r * 0.8, r, 1, 6), m.clone()]); };
          for (let k = 0; k < 11; k++) {
            const a = k / 11 * 6.28 + rand() * 0.4, h0 = 0.6 + rand() * 1.3, reach = 1.1 + rand() * 1.1;
            let prev = new THREE.Vector3(0, h0, 0);
            for (let t = 1; t <= 6; t++) {   // a bow: out and up a little first, then down into the mud
              const u = t / 6, rr = reach * u, y = h0 + Math.sin(u * Math.PI * 0.9) * 0.45 - h0 * u * u;
              const pnt = new THREE.Vector3(Math.cos(a) * rr, Math.max(-0.15, y), Math.sin(a) * rr); seg(prev, pnt, 0.05 - u * 0.015); prev = pnt;
            }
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
    return { group, fruitMeshes, canopyMats };
  }

  return {
    rockGeoCache, rockGeo, rockMesh, blobGeoCache, blobGeo, mergeGeos, crownGeos, leafShadow, frondGeo, fernGeoCache, fernGeo, grassTuftGeo, windUniform, addWind, fruitMatCache, fMat, stalkMat, hangStalk, makeFruit, herbMatCache, herbMat, createHerb3D, createFauna3D, createHybridTree3D
  };
})();
