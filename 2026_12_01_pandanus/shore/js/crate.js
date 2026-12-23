/* ============================================================================
   js/crate.js — The settlers' crate: weathered planks, riveted iron straps, padlock, rope handles, a barrel hoop beside it
   Made in code (own random numbers, the world's sequence is not touched). Size and centre: 1.0 x 0.6 x 0.65 m.
   ============================================================================ */
window.PS = window.PS || {};
PS.crate = (function () {
let model = null;
/** One model for every spot: built on first use (about 0.13 s), then only the meshes are copied, geometry and textures are shared. */
function make() { if (!model) model = bednaOsadniku(); return model.clone(); }
function bednaOsadniku() {
  let sem = 1823; const nah = () => ((sem = (sem * 16807) % 2147483647) / 2147483647), roz = (a, b) => a + (b - a) * nah();
  const g = new THREE.Group();
  /* ---- textury ---- */
  function platno(w, h, kresli) { const c = document.createElement('canvas'); c.width = w; c.height = h; kresli(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
  function drevo(vyska) {   // stejná kresba dvakrát: barva a reliéf
    sem = 77;
    return platno(2048, 1024, (x, w, h) => {
      x.fillStyle = vyska ? '#b0b0b0' : '#8d7356'; x.fillRect(0, 0, w, h);
      const suky = Array.from({ length: 7 }, () => [roz(100, w - 100), roz(40, h - 40), roz(9, 20)]);
      const ohyb = (px, py) => suky.reduce((s, [a, b, r]) => { const dy = py - b, d = Math.exp(-((px - a) ** 2) / (r * r * 22)); return s + Math.sign(dy || 1) * d * r * 1.5 * Math.exp(-Math.abs(dy) / (r * 3)); }, 0);
      for (let i = 0; i < 620; i++) {
        const y0 = roz(-10, h + 10), sv = nah() < 0.35, f = roz(0.002, 0.006), a = roz(1, 5), ph = roz(0, 6);
        x.strokeStyle = vyska ? `rgba(${sv ? '235,235,235' : '40,40,40'},${roz(0.08, 0.3)})` : (sv ? `rgba(196,176,146,${roz(0.08, 0.3)})` : `rgba(52,36,22,${roz(0.08, 0.34)})`);
        x.lineWidth = roz(0.6, 3.2); x.beginPath();
        for (let px = 0; px <= w + 12; px += 12) { const y = y0 + Math.sin(px * f + ph) * a, yy = y + ohyb(px, y); px ? x.lineTo(px, yy) : x.moveTo(px, yy); }
        x.stroke();
      }
      suky.forEach(([a, b, r]) => { for (let k = r; k > 1; k -= 2.4) { x.strokeStyle = vyska ? `rgba(30,30,30,0.35)` : `rgba(44,26,14,${0.25 + 0.5 * (1 - k / r)})`; x.lineWidth = 2; x.beginPath(); x.ellipse(a, b, k * 1.5, k, 0, 0, 7); x.stroke(); } });
      for (let i = 0; i < 46; i++) {   // vysušené praskliny
        let px = roz(0, w), y = roz(0, h); const n = roz(6, 26); x.strokeStyle = vyska ? 'rgba(0,0,0,0.9)' : 'rgba(28,18,10,0.8)'; 
        for (let k = 0; k < n; k++) { x.lineWidth = 3.4 * Math.sin(Math.PI * (k + 0.5) / n); x.beginPath(); x.moveTo(px, y); px += 16; y += roz(-1.2, 1.2); x.lineTo(px, y); x.stroke(); }
      }
    });
  }
  function rez(vyska) {
    sem = 5;
    return platno(512, 512, (x, w, h) => {
      x.fillStyle = vyska ? '#909090' : '#53372a'; x.fillRect(0, 0, w, h);
      const b = vyska ? ['60,60,60', '200,200,200', '20,20,20'] : ['122,66,34', '44,34,30', '150,88,46'];
      for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${b[(nah() * 3) | 0]},${roz(0.05, 0.28)})`; x.beginPath(); x.ellipse(roz(0, w), roz(0, h), roz(1, 13), roz(1, 9), roz(0, 3), 0, 7); x.fill(); }
    });
  }
  const mDrevo = new THREE.MeshStandardMaterial({ map: drevo(false), bumpMap: drevo(true), bumpScale: 0.006, roughness: 0.93, vertexColors: true });
  const mRez = new THREE.MeshStandardMaterial({ map: rez(false), bumpMap: rez(true), bumpScale: 0.004, roughness: 0.82, metalness: 0.15 });
  const mLano = new THREE.MeshStandardMaterial({ color: 0x7d6540, roughness: 1 });
  const mTma = new THREE.MeshStandardMaterial({ color: 0x17100a, roughness: 1 });
  sem = 4242;
  /* ---- prkno: zaoblené hrany, ohmatané rohy, mírné prohnutí ---- */
  function prkno(dx, dy, dz, r = 0.009, opt = {}) {
    const osy = [dx, dy, dz], dil = osy.map(d => Math.max(2, Math.min(10, Math.round(d / 0.09))) + 4);
    const geo = new THREE.BoxGeometry(1, 1, 1, ...dil), p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, v = [0, 0, 0];
    const dl = osy.indexOf(Math.max(...osy)), ten = osy.indexOf(Math.min(...osy)), sir = 3 - dl - ten;
    const s = roz(0, 50), u0 = roz(0.34, 0.66), v0 = roz(0.17, 0.83), ton = roz(0.76, 1.12), tep = roz(-0.03, 0.03), proh = roz(-0.004, 0.004), col = [];
    for (let i = 0; i < p.count; i++) {
      const src = [p.getX(i), p.getY(i), p.getZ(i)];
      for (let a = 0; a < 3; a++) {   // dvě řady vrcholů patří zaoblení, zbytek rovné ploše
        const k = Math.round((src[a] + 0.5) * dil[a]), H = osy[a] / 2, N = dil[a];
        v[a] = k < 2 ? -H + r * k / 2 : k > N - 2 ? H - r * (N - k) / 2 : -H + r + (osy[a] - 2 * r) * (k - 2) / (N - 4);
      }
      const vn = v.map((q, a) => Math.max(-osy[a] / 2 + r, Math.min(osy[a] / 2 - r, q))), d = v.map((q, a) => q - vn[a]), L = Math.hypot(...d) || 1;
      const q = v.map((_, a) => vn[a] + d[a] / L * r);
      const t = q[dl], hr = Math.abs(q[sir]) / (osy[sir] / 2), kon = Math.max(0, Math.abs(t) / (osy[dl] / 2) - 0.82) / 0.18;
      q[ten] += proh * (1 - (2 * t / osy[dl]) ** 2) + 0.0012 * Math.sin(t * 31 + s) * Math.sin(q[sir] * 40 + s);
      q[sir] += Math.sign(q[sir]) * (hr > 0.7 ? 1 : 0) * (0.0022 * Math.sin(t * 17 + s) + 0.0016 * Math.sin(t * 43 + s * 2) - 0.002 * kon);
      if (opt.zlom && t * opt.zlom > 0) { const m = osy[dl] / 2 * (0.5 + 0.22 * Math.sin(q[sir] * 75 + s) + 0.12 * Math.sin(q[sir] * 190)); if (Math.abs(t) > m) q[dl] = Math.sign(t) * m; }
      p.setXYZ(i, ...q);
      uv.setXY(i, u0 + q[dl] / 1.6, v0 + (q[sir] + q[ten]) / 0.8);
      const sp = ton * (1 - 0.3 * Math.max(0, hr - 0.75) / 0.25) * (1 - 0.28 * kon);
      col.push(sp + tep, sp, sp - tep);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    // sjednotit normály na švech stěn krabice, jinak by hrany zůstaly ostré
    const map = new Map(), nn = geo.attributes.normal, kl = i => [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 1e5)).join();
    for (let i = 0; i < p.count; i++) { const k = kl(i), a = map.get(k) || [0, 0, 0]; a[0] += nn.getX(i); a[1] += nn.getY(i); a[2] += nn.getZ(i); map.set(k, a); }
    for (let i = 0; i < p.count; i++) { const a = map.get(kl(i)), L = Math.hypot(...a) || 1; nn.setXYZ(i, a[0] / L, a[1] / L, a[2] / L); }
    return geo;
  }
  const sit = (geo, mat, x, y, z, kam = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; kam.add(m); return m; };
  const W = 1.0, H = 0.6, D = 0.65, T = 0.028, spod = -H / 2;
  /* ---- korpus ---- */
  sit(new THREE.BoxGeometry(W - 0.08, H - 0.12, D - 0.08), mTma, 0, -0.035, 0);
  const vysky = [0.165, 0.18, 0.175]; let yy = spod + 0.02;
  vysky.forEach(h => {
    [1, -1].forEach(s => { const m = sit(prkno(W - 0.004, h - 0.007, T), mDrevo, 0, yy + h / 2, s * (D / 2 - T / 2)); m.rotation.z = roz(-0.005, 0.005); });
    [1, -1].forEach(s => { const m = sit(prkno(T, h - 0.007, D - 2 * T - 0.004), mDrevo, s * (W / 2 - T / 2 - 0.006), yy + h / 2, 0); m.rotation.x = roz(-0.006, 0.006); });
    yy += h;
  });
  const vrch = yy;
  [-0.36, 0.36].forEach(x => sit(prkno(0.075, 0.04, D + 0.02, 0.01), mDrevo, x, spod, 0));   // ližiny
  [1, -1].forEach(sx => [0.2, -0.2].forEach(z => sit(prkno(0.024, H - 0.09, 0.065, 0.007), mDrevo, sx * (W / 2 + 0.005), -0.02, z)));   // svlaky na čelech
  /* ---- víko: tři prkna, přední uražené, celé trochu odsunuté ---- */
  const viko = new THREE.Group(); viko.position.set(0.012, vrch + 0.018, 0.01); viko.rotation.set(0.022, 0.05, 0.008); g.add(viko);
  [[-0.225, 0.2], [-0.012, 0.215], [0.215, 0.215]].forEach(([z, s], i) => { const m = sit(prkno(W + 0.045, 0.03, s, 0.01, { zlom: i === 2 ? 1 : 0 }), mDrevo, 0, 0, z, viko); m.rotation.set(roz(-0.012, 0.012), roz(-0.008, 0.008), roz(-0.006, 0.006)); });
  /* ---- železo ---- */
  const nyt = new THREE.SphereGeometry(0.0115, 10, 4, 0, 6.2832, 0, 1.45);
  function nytuj(x, y, z, osa, kam = g) { const m = sit(nyt, mRez, x, y, z, kam); m.scale.y = 0.62; if (osa === 'z') m.rotation.x = z > 0 ? Math.PI / 2 : -Math.PI / 2; if (osa === 'x') m.rotation.z = x > 0 ? -Math.PI / 2 : Math.PI / 2; return m; }
  function pasek(w, dl, tl = 0.0045) { const t = new THREE.Shape(), a = w / 2, b = dl / 2, r = 0.012; t.moveTo(-a + r, -b); t.lineTo(a - r, -b); t.quadraticCurveTo(a, -b, a, -b + r); for (let i = 1; i < 12; i++) t.lineTo(a + 0.0012 * Math.sin(i * 2.3), -b + r + (dl - 2 * r) * i / 12); t.lineTo(a, b - r); t.quadraticCurveTo(a, b, a - r, b); t.lineTo(-a + r, b); t.quadraticCurveTo(-a, b, -a, b - r); for (let i = 1; i < 12; i++) t.lineTo(-a + 0.0012 * Math.sin(i * 1.9), b - r - (dl - 2 * r) * i / 12); t.lineTo(-a, -b + r); t.quadraticCurveTo(-a, -b, -a + r, -b); return new THREE.ExtrudeGeometry(t, { depth: tl, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0016, bevelSegments: 2, curveSegments: 5 }); }
  [-0.33, 0.33].forEach(x => {
    [1, -1].forEach(s => { const m = sit(pasek(0.056, H - 0.075), mRez, x, -0.018, s * (D / 2 + 0.001)); if (s < 0) m.rotation.y = Math.PI; [-0.215, -0.07, 0.075, 0.215].forEach(y => nytuj(x + roz(-0.004, 0.004), y - 0.018, s * (D / 2 + 0.006), 'z')); });
    const t = sit(pasek(0.056, D + 0.004), mRez, x, 0.0165, 0, viko); t.rotation.x = -Math.PI / 2; [-0.24, -0.1, 0.1, 0.24].forEach(z => nytuj(x, 0.022, z, 'y', viko));
  });
  [1, -1].forEach(sx => [1, -1].forEach(sz => [-0.19, 0.17].forEach(y => {   // rohové úhelníky
    const a = sit(pasek(0.075, 0.05), mRez, sx * (W / 2 - 0.038), y, sz * (D / 2 + 0.001)); if (sz < 0) a.rotation.y = Math.PI; nytuj(sx * (W / 2 - 0.052), y, sz * (D / 2 + 0.006), 'z');
  })));
  /* ---- petlice a visací zámek ---- */
  sit(pasek(0.06, 0.15), mRez, 0, 0.165, D / 2 + 0.002); nytuj(0, 0.215, D / 2 + 0.007, 'z');
  const oko = sit(new THREE.TorusGeometry(0.018, 0.005, 10, 20), mRez, 0, 0.115, D / 2 + 0.014); oko.rotation.y = Math.PI / 2;
  const telo = new THREE.Shape(); telo.moveTo(-0.036, 0.022); telo.quadraticCurveTo(-0.04, -0.045, 0, -0.056); telo.quadraticCurveTo(0.04, -0.045, 0.036, 0.022); telo.quadraticCurveTo(0, 0.031, -0.036, 0.022);
  const zam = new THREE.Group(); zam.position.set(0.004, 0.057, D / 2 + 0.012); zam.rotation.z = 0.13; g.add(zam);
  sit(new THREE.ExtrudeGeometry(telo, { depth: 0.014, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 4, curveSegments: 14 }), mRez, 0, 0, 0, zam);
  sit(new THREE.TorusGeometry(0.024, 0.0055, 10, 22, Math.PI), mRez, 0, 0.022, 0.007, zam);
  sit(new THREE.CylinderGeometry(0.0065, 0.0065, 0.003, 14), mTma, 0, -0.008, 0.0195, zam).rotation.x = Math.PI / 2;
  sit(new THREE.BoxGeometry(0.005, 0.017, 0.003), mTma, 0, -0.018, 0.0195, zam);
  /* ---- lanová držadla ze tří pramenů ---- */
  [1, -1].forEach(sx => {
    const osa = new THREE.CatmullRomCurve3([[0.0, 0.085, -0.12], [0.03, 0.08, -0.118], [0.045, 0.035, -0.095], [0.047, -0.03, -0.045], [0.047, -0.04, 0.02], [0.046, -0.01, 0.075], [0.04, 0.05, 0.108], [0.025, 0.082, 0.118], [0.0, 0.085, 0.12]].map(([x, y, z]) => new THREE.Vector3(sx * (W / 2 - 0.004 + x), y, z)));
    const F = osa.computeFrenetFrames(80, false);
    for (let k = 0; k < 3; k++) {
      const b = []; for (let i = 0; i <= 80; i++) { const u = i / 80, f = u * 62 + k * 2.094; b.push(osa.getPointAt(u).addScaledVector(F.normals[i], Math.cos(f) * 0.0078).addScaledVector(F.binormals[i], Math.sin(f) * 0.0078)); }
      sit(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(b), 84, 0.0082, 5), mLano, 0, 0, 0);
    }
  });
  /* ---- obruč ze sudu, mírně zdeformovaná ---- */
  const ob = new THREE.LatheGeometry([[0.345, -0.02], [0.349, -0.022], [0.352, -0.02], [0.356, 0.02], [0.353, 0.022], [0.349, 0.02], [0.345, -0.02]].map(q => new THREE.Vector2(...q)), 72), op = ob.attributes.position;
  for (let i = 0; i < op.count; i++) { const a = Math.atan2(op.getZ(i), op.getX(i)), k = 1 + 0.035 * Math.sin(2 * a + 0.6) + 0.012 * Math.sin(3 * a); op.setXYZ(i, op.getX(i) * k, op.getY(i) + 0.022 * Math.sin(2 * a), op.getZ(i) * k); }
  ob.computeVertexNormals(); mRez.side = THREE.DoubleSide;
  const o = sit(ob, mRez, 0.9, 0.015, 0.4); o.rotation.set(0.04, 0.4, 0.03);
  /* ---- sloučit díly podle materiálu: hra pak kreslí jen čtyři předměty místo osmdesáti ---- */
  g.updateMatrixWorld(true); const sk = new Map(); g.traverse(m => { if (m.isMesh) { if (!sk.has(m.material)) sk.set(m.material, []); sk.get(m.material).push(m); } });
  const cil = new THREE.Group();
  sk.forEach((dily, mat) => {
    const klice = ['position', 'normal', 'uv'].concat(mat.vertexColors ? ['color'] : []), data = {}, ix = []; let zac = 0; klice.forEach(k => data[k] = []);
    dily.forEach(m => { const q = m.geometry.clone().applyMatrix4(m.matrixWorld), n = q.attributes.position.count; klice.forEach(k => { for (const c of q.attributes[k].array) data[k].push(c); }); if (q.index) for (const c of q.index.array) ix.push(c + zac); else for (let i = 0; i < n; i++) ix.push(i + zac); zac += n; });
    const b = new THREE.BufferGeometry(); klice.forEach(k => b.setAttribute(k, new THREE.Float32BufferAttribute(data[k], k === 'uv' ? 2 : 3))); b.setIndex(ix);
    const m = new THREE.Mesh(b, mat); m.castShadow = m.receiveShadow = true; cil.add(m);
  });
  return cil;
}
return { make };
})();
