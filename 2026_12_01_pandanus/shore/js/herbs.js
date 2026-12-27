/* ============================================================================
   js/herbs.js — Herbs, shrubs and vines: every leaf, flower and fruit sits on a stem, stalk or runner
   ============================================================================ */
(function () {
  const M = PS.models;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* The world generator's random sequence must not shift (saved games depend on the positions), so each plant takes
     exactly as many numbers as it always did: the first one seeds the plant's own generator, the rest are skipped. */
  const DRAWS = { pineapple: 78, rice: 232, sweet_potato: 154, taro: 24, cassava: 36, winged_bean: 77, peanuts: 170, calamansi: 207,
    passionfruit: 65, dragonfruit: 6, lemongrass: 272, chili: 219, aloe: 48, ginger: 85, marigold: 203, sisal: 293, noni: 199,
    beach_glory: 100, scaevola: 207, jatropha: 197, alocasia: 20, gloriosa: 39, abrus: 48 };

  /** Smooth stem through the given points, tapering from r0 to r1. */
  function taper(pts, r0, r1, seg = 8, radial = 6) {
    const curve = new THREE.CatmullRomCurve3(pts), f = curve.computeFrenetFrames(seg, false), pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
      for (let k = 0; k <= radial; k++) {
        const a = k / radial * Math.PI * 2, n = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a));
        pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(k / radial, t);
      }
    }
    for (let i = 0; i < seg; i++) for (let k = 0; k < radial; k++) { const a = i * (radial + 1) + k, b = a + radial + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  /** Stem along a winding helix around a support: returns the points. */
  function twine(x, z, y0, y1, r, turns, a0 = 0) {
    const pts = [], n = Math.ceil(turns * 8);
    for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + t * turns * Math.PI * 2; pts.push(V(x + Math.cos(a) * r, y0 + (y1 - y0) * t, z + Math.sin(a) * r)); }
    return pts;
  }

  function createHerb3D(p, worldRand) {
    let sd = Math.floor(worldRand() * 2147483646) + 1;
    for (let k = 1; k < (DRAWS[p.id] || 1); k++) worldRand();
    const rand = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 4; k++) rand();
    const R = (a, b) => a + rand() * (b - a), id = p.id;
    const group = new THREE.Group(), body = new THREE.Group(), fruitMeshes = [], batches = {}, stems = {};
    group.add(body);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1);

    /** leaf pointing out at compass angle a, tilted from vertical by tilt, base at pos */
    const leaf = (kind, hex, w, L, droop, a, tilt, pos, fold = 0.03) => {
      e.set(tilt, -a + Math.PI / 2, 0, 'YXZ'); q.setFromEuler(e); m4.compose(pos, q, one);
      const key = kind + hex; (batches[key] = batches[key] || { mat: M.herbMat(kind, hex), list: [] }).list.push([M.frondGeo(w, L, droop, fold, 3), m4.clone()]);
    };
    const stem = (hex, pts, r0, r1 = r0 * 0.7, radial = 6) => {
      const len = pts.reduce((s, v, i) => s + (i ? v.distanceTo(pts[i - 1]) : 0), 0);
      (stems[hex] = stems[hex] || []).push([taper(pts, r0, r1, Math.max(2, Math.min(40, Math.round(len * 10) + pts.length)), radial), new THREE.Matrix4()]);
    };
    const fruit = obj => { group.add(obj); fruitMeshes.push(obj); return obj; };
    const ball = (hex, r, at, sx = 1, sy = 1, sz = 1, isFruit = true) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), M.fMat(hex)); b.scale.set(sx, sy, sz); b.position.copy(at);
      if (isFruit) return fruit(b); body.add(b); return b;
    };
    /** a thin stalk from a down to the fruit or flower at b (it goes with the crop when picked) */
    const stalk = (g, len, hex = '#5b6b32') => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, len, 5), M.fMat(hex)); s.position.y = len / 2; g.add(s); };
    const petals = (g, hex, r, n, lift, wid = 0.55, seg = 8) => {
      const parts = [], mm = new THREE.Matrix4(), pg = new THREE.SphereGeometry(r, seg, seg > 6 ? 5 : 3); pg.scale(1, 0.16, wid);
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; e.set(0, -a, lift, 'YZX'); q.setFromEuler(e); mm.compose(V(Math.cos(a) * r * 0.85, r * lift * 0.7, Math.sin(a) * r * 0.85), q, one); parts.push([pg, mm.clone()]); }
      g.add(new THREE.Mesh(M.mergeGeos(parts), M.fMat(hex)));
    };
    /** open flower with its centre, facing up and a little outwards */
    const flower = (petal, centre, r, at, n = 5, lift = 0.3) => {
      const f = new THREE.Group(); petals(f, petal, r, n, lift);
      const c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.36, 8, 6), M.fMat(centre)); c.position.y = r * 0.12; f.add(c);
      f.position.copy(at); f.rotation.set(R(-0.4, 0.4), R(0, 6), R(-0.4, 0.4)); return fruit(f);
    };
    /** funnel flower (morning glories) */
    const funnel = (petal, centre, r, at) => {
      const f = new THREE.Group(), pts = [[0.004, -r * 1.1], [r * 0.22, -r * 0.8], [r * 0.42, -r * 0.3], [r * 0.95, 0], [r, r * 0.04]].map(([x, y]) => new THREE.Vector2(x, y));
      const funnelMat = M.herbMats2 || (M.herbMats2 = {});
      f.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 14), funnelMat[petal] || (funnelMat[petal] = new THREE.MeshLambertMaterial({ color: petal, side: THREE.DoubleSide }))));
      const c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 8, 6), M.fMat(centre)); c.position.y = -r * 0.55; f.add(c);
      f.position.copy(at); f.rotation.set(R(-0.5, 0.5), 0, R(-0.5, 0.5)); return fruit(f);
    };
    const out = (a, r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r);

    /** A branching shrub: a few stems from the ground, each forking into twigs; leaves along the twigs and in a tuft at each tip.
        Returns the twig tips (with their direction) for flowers and fruits. */
    function shrub(o) {
      const tips = [];
      for (let s = 0; s < o.stems; s++) {
        const a = s / o.stems * 6.28 + R(-0.3, 0.3), base = out(a, 0.03, -0.03), mid = out(a, o.rad * R(0.18, 0.3), o.h * R(0.3, 0.45)), top = out(a + R(-0.3, 0.3), o.rad * R(0.3, 0.55), o.h * R(0.68, 0.9));
        stem(o.wood, [base, mid, top], o.r, o.r * 0.45);
        const tw = [{ from: mid, to: top }];
        for (let k = 0; k < o.twigs; k++) {
          const u = R(0.05, 0.9), from = mid.clone().lerp(top, u * 0.8), b = a + (k % 2 ? 1 : -1) * R(0.4, 1.9);
          const to = out(b, o.rad * R(0.55, 0.95), 0).add(V(0, Math.min(o.h, Math.max(o.h * 0.22, from.y + o.h * R(-0.12, 0.28))), 0));
          const bend = from.clone().lerp(to, 0.5).add(V(0, o.h * 0.07, 0));
          stem(o.wood, [from, bend, to], o.r * 0.42, o.r * 0.16, 5);
          tw.push({ from: bend, to });
        }
        tw.forEach(({ from, to }, i) => {
          const dir = to.clone().sub(from).normalize();
          for (let k = 0; k < o.along; k++) {   // leaves along the outer half of the twig
            const at = from.clone().lerp(to, (k + 0.5) / o.along), la = Math.atan2(dir.z, dir.x) + (k % 2 ? 1 : -1) * R(0.7, 1.7);
            leaf(o.kind, o.hex, o.lw, o.ll * R(0.8, 1.1), o.droop, la, R(1.05, 1.65), at, o.fold);
          }
          for (let k = 0; k < o.tuft; k++) leaf(o.kind, o.hex, o.lw, o.ll * R(0.75, 1.15), o.droop, k * 2.4 + R(0, 0.5), R(0.35, 1.45), to, o.fold);
          if (i) tips.push({ at: to, a: Math.atan2(to.z, to.x) });
        });
      }
      return tips;
    }
    const pick = (tips, n) => { const l = tips.slice().sort((a, b) => b.at.y - a.at.y), res = []; for (let i = 0; i < n; i++) res.push(l[Math.floor((i * 0.618 % 1) * l.length)]); return res; };

    if (id === 'pineapple') {   // rosette of stiff, spiny grey-green leaves; fruit on a short stalk in the centre
      for (let i = 0; i < 34; i++) leaf('spiky', '#557a4c', 0.09, R(0.65, 1.0), R(0.15, 0.4), i * 2.4, R(0.3, 1.3), V(0, 0.05, 0));
      stem('#5b7d44', [V(0, 0, 0), V(0, 0.45, 0)], 0.035);
      const f = M.makeFruit(p, 0, rand); f.scale.setScalar(1.5); f.position.y = 0.56; fruit(f);
    } else if (id === 'rice') {   // upright clump of narrow leaves; golden panicles nodding on their own culms
      for (let i = 0; i < 40; i++) leaf('blade', '#86a64a', 0.035, R(0.65, 1.0), R(0.1, 0.35), R(0, 6.28), R(0.05, 0.42), V(R(-0.08, 0.08), 0, R(-0.08, 0.08)));
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4, base = out(a, 0.05, 0), top = out(a, R(0.1, 0.2), R(0.88, 1.08));
        stem('#8a9c4a', [base, base.clone().lerp(top, 0.55).add(V(0, 0.04, 0)), top], 0.007, 0.004, 4);
        const pan = new THREE.Group();
        for (let k = 0; k < 14; k++) { const g = new THREE.Mesh(new THREE.SphereGeometry(0.014, 7, 5), M.fMat(k % 3 ? '#d8bf62' : '#c9a94a')); g.scale.set(1, 2, 1); const d = k * 0.015; g.position.set(Math.cos(a) * d + (k % 2 - 0.5) * 0.022, -d * d * 4.2, Math.sin(a) * d + (k % 3 - 1) * 0.012); g.rotation.z = -Math.cos(a) * d * 4; g.rotation.x = Math.sin(a) * d * 4; pan.add(g); }
        pan.position.copy(top); fruit(pan);
      }
    } else if (id === 'sweet_potato') {   // trailing runners carpeting the ground with heart-shaped leaves; funnel flowers; tubers at the surface
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + R(0, 0.3), L = R(0.55, 1.05), pts = [V(0, 0.03, 0), out(a + R(-0.3, 0.3), L * 0.35, R(0.05, 0.1)), out(a + R(-0.3, 0.3), L * 0.7, 0.04), out(a, L, R(0.03, 0.09))];
        stem('#74503f', pts, 0.011, 0.005, 5);
        const curve = new THREE.CatmullRomCurve3(pts);
        for (let k = 0; k < 7; k++) {
          const at = curve.getPoint((k + 0.6) / 7), la = a + (k % 2 ? 1.4 : -1.4) + R(-0.5, 0.5), top = at.clone().add(out(la, 0.06, R(0.06, 0.17)));
          stem('#6f8a44', [at, top], 0.004, 0.003, 4);
          leaf('heart', '#4f8f42', 0.19, R(0.16, 0.22), 0.015, la, R(1.25, 1.6), top, 0.015);
        }
      }
      for (let i = 0; i < 4; i++) { const at = out(i * 1.7 + R(0, 1), R(0.2, 0.7), R(0.2, 0.26)); stem('#6f8a44', [V(at.x, 0.04, at.z), at], 0.004, 0.003, 4); funnel('#d9c2ea', '#7a3f8c', 0.055, at); }
      for (let i = 0; i < 3; i++) { const a = i * 2.2 + 0.4, t = ball('#a9503a', 0.055, out(a, 0.14, 0.012), 1, 0.85, 1); t.scale.x = 2; t.rotation.y = -a; }
    } else if (id === 'taro') {   // big leaves hanging tip-down; the stalk joins inside the blade, not at its edge
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + R(0, 0.3), h = R(0.6, 0.98), r = R(0.16, 0.34), top = out(a, r, h);
        stem(i % 2 ? '#5b8a4a' : '#6a7f55', [out(a, 0.03, 0.02), out(a, r * 0.35, h * 0.62), top], 0.028, 0.012);
        const tilt = R(1.85, 2.2), dir = V(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)), L = R(0.62, 0.8);
        leaf('heart', '#3f7d45', L * 0.9, L, 0.1, a, tilt, top.clone().addScaledVector(dir, -L * 0.3), 0.07);
      }
      ball('#7a5a44', 0.11, V(0, 0.02, 0), 1, 0.8, 1); for (let k = 0; k < 3; k++) ball('#8a6a50', 0.05, out(k * 2.1, 0.11, 0.01), 1, 0.7, 1);
    } else if (id === 'cassava') {   // slender stems ringed with leaf scars, hand-shaped leaves on long reddish stalks near the top
      for (let s = 0; s < 4; s++) {
        const a = s * 1.6 + R(0, 0.4), h = R(1.4, 1.85), top = out(a, R(0.18, 0.34), h), mid = out(a, 0.09, h * 0.52);
        const curve = new THREE.CatmullRomCurve3([out(a, 0.02, 0), mid, top]);
        stem('#8c7a64', curve.points, 0.032, 0.016);
        for (let k = 1; k < 9; k++) ball('#6e5c48', 0.02, curve.getPoint(k / 11), 1.5, 0.45, 1.5, false);
        for (let k = 0; k < 9; k++) {
          const at = curve.getPoint(1 - k * 0.042), la = k * 2.4 + s, end = at.clone().add(out(la, R(0.16, 0.3), R(0.02, 0.14)));
          stem('#a5463a', [at, at.clone().lerp(end, 0.5).add(V(0, 0.07, 0)), end], 0.006, 0.004, 4);
          leaf('palmate', '#4f8a46', 0.4, R(0.3, 0.42), 0.07, la, R(1.25, 1.7), end);
        }
      }
      for (let k = 0; k < 5; k++) { const a = k * 1.26 + R(0, 0.5); stem('#9e7a56', [V(0, 0.04, 0), out(a, 0.16, -0.01), out(a, R(0.3, 0.42), -0.16)], 0.055, 0.018, 8); }
    } else if (id === 'winged_bean' || id === 'passionfruit') {   // a vine twining up a bamboo stake
      const bean = id === 'winged_bean', post = '#b7a468';
      stem(post, [V(0, 0, 0), V(0, 1.95, 0)], 0.032, 0.028); stem(post, [V(-0.52, 1.7, 0), V(0.52, 1.7, 0)], 0.022, 0.022);
      for (let k = 1; k < 5; k++) ball('#8a7a48', 0.036, V(0, k * 0.4, 0), 1, 0.28, 1, false);
      const vine = twine(0, 0, 0, 1.72, 0.055, 4.2);
      stem('#5c7c3a', vine, 0.014, 0.009, 5);
      const arm = sdn => [V(0, 1.7, 0.04), V(sdn * 0.18, 1.75, 0.05), V(sdn * 0.34, 1.68, -0.04), V(sdn * 0.55, 1.73, 0.03)];
      stem('#5c7c3a', arm(1), 0.009, 0.005, 5); stem('#5c7c3a', arm(-1), 0.009, 0.005, 5);
      const nodes = [], curve = new THREE.CatmullRomCurve3(vine);
      for (let i = 0; i < 24; i++) nodes.push(curve.getPoint(0.06 + i / 24 * 0.93));
      [1, -1].forEach(sd => { const c = new THREE.CatmullRomCurve3(arm(sd)); for (let i = 1; i < 6; i++) nodes.push(c.getPoint(i / 5)); });
      nodes.forEach((at, i) => {
        const la = i * 2.4 + R(-0.3, 0.3), end = at.clone().add(out(la, R(0.09, 0.2), R(-0.02, 0.09)));
        stem('#6d8c44', [at, end], 0.005, 0.0035, 4);
        if (bean) [[0, 0.17], [1.25, 0.14], [-1.25, 0.14]].forEach(([da, L]) => leaf('oval', '#4d9150', L * 0.72, L, 0.02, la + da, R(1.2, 1.55), end, 0.02));
        else leaf('trilobe', '#3f8a46', 0.22, R(0.19, 0.24), 0.03, la, R(1.15, 1.6), end, 0.02);
        if (!bean && i % 4 === 1) stem('#8cb04e', twine(end.x, end.z, at.y, at.y + 0.16, 0.022, 3), 0.003, 0.002, 3);   // tendrils
      });
      for (let i = 0; i < 7; i++) {   // fruits hang on their own stalks from the vine and the cross bar
        const at = i < 4 ? curve.getPoint(0.45 + i * 0.13) : V((i - 5.5) * 0.3 + R(-0.05, 0.05), 1.7, 0.03), a = i * 2.4, g = new THREE.Group();
        g.position.copy(at).add(out(a, i < 4 ? 0.12 : 0.02, 0));
        stalk(g, 0.02); const down = R(0.06, 0.14), st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, down, 4), M.fMat('#5b6b32')); st.position.y = -down / 2; g.add(st);
        if (bean) { const pod = new THREE.Mesh(wingedPod(), M.herbMats2pod || (M.herbMats2pod = new THREE.MeshLambertMaterial({ color: 0x86b848, side: THREE.DoubleSide }))); pod.position.y = -down; pod.rotation.y = R(0, 3); pod.rotation.z = R(-0.15, 0.15); g.add(pod); }
        else { const fr = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 11), M.fMat(i % 3 ? '#6b2f6e' : '#8a3f7e')); fr.scale.y = 1.1; fr.position.y = -down - 0.062; g.add(fr); }
        fruit(g);
      }
      if (bean) for (let i = 0; i < 4; i++) flower('#8fa8f0', '#f0f0ff', 0.032, curve.getPoint(0.55 + i * 0.12).add(out(i * 2, 0.07, 0.03)), 3, 0.5);
      else [0.62, 0.86].forEach((u, i) => { const at = curve.getPoint(u).add(out(1 + i * 2.5, 0.12, 0.03)), f = flower('#f4f0ff', '#dce35a', 0.055, at, 10, 0.05); const corona = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 20), M.fMat('#7b3fa0')); corona.rotation.x = Math.PI / 2; corona.position.y = 0.012; f.add(corona); });
    } else if (id === 'peanuts') {   // low mound; each leaf is two pairs of oval leaflets; small yellow flowers, pods at the soil
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4 + R(0, 0.3), r = R(0.06, 0.34), top = out(a, r, R(0.1, 0.32) * (1.2 - r));
        stem('#6b8a40', [out(a, 0.02, 0), out(a, r * 0.5, top.y * 0.9), top], 0.006, 0.004, 4);
        const tipP = top.clone().add(out(a, 0.06, 0.012));
        stem('#6b8a40', [top, tipP], 0.003, 0.0025, 3);
        [top, tipP].forEach(at => [1.45, -1.45].forEach(da => leaf('oval', '#5c9646', 0.055, R(0.07, 0.095), 0.008, a + da, R(1.2, 1.55), at, 0.008)));
      }
      for (let i = 0; i < 6; i++) flower('#f2c430', '#d98f1a', 0.022, out(i * 1.9, R(0.08, 0.28), R(0.24, 0.32)), 3, 0.7);
      for (let i = 0; i < 5; i++) {   // the pods ripen underground; a few show where the soil is washed away
        const a = i * 1.3 + 0.5, g = new THREE.Group();
        [-1, 1].forEach(sd => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), M.fMat('#cfa76e')); b.position.x = sd * 0.022; b.scale.set(1.15, 0.9, 0.9); g.add(b); });
        g.position.copy(out(a, R(0.12, 0.22), 0.004)); g.rotation.y = R(0, 3); fruit(g);
      }
    } else if (id === 'calamansi') {
      const tips = shrub({ h: 1.35, rad: 0.55, stems: 3, twigs: 9, along: 9, tuft: 8, r: 0.028, wood: '#6a5a40', kind: 'lance', hex: '#3c7d3e', lw: 0.085, ll: 0.15, droop: 0.02, fold: 0.012 });
      pick(tips, 14).forEach((t, i) => { const g = new THREE.Group(); g.position.copy(t.at).add(out(t.a, 0.03, -0.02)); const fr = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 9), M.fMat(i % 3 ? '#e0a92e' : '#8fb83c')); fr.position.y = -0.036; g.add(fr); stalk(g, 0.03); fruit(g); });
      tips.filter((t, i) => i % 3 === 0).forEach(t => flower('#f8f6ee', '#e8d23a', 0.022, t.at.clone().add(out(t.a, 0.05, 0.04)), 5, 0.2));
    } else if (id === 'chili') {
      const tips = shrub({ h: 0.68, rad: 0.34, stems: 3, twigs: 7, along: 7, tuft: 7, r: 0.014, wood: '#5f7a3c', kind: 'lance', hex: '#488a43', lw: 0.065, ll: 0.12, droop: 0.02, fold: 0.01 });
      pick(tips, 13).forEach((t, i) => { const f = M.makeFruit(p, i, rand); f.position.copy(t.at).add(out(t.a + R(-0.4, 0.4), 0.04, -0.015)); f.rotation.z = R(-0.25, 0.25); if (i % 4 === 3) { f.rotation.z = Math.PI; f.position.y += 0.05; } fruit(f); });
    } else if (id === 'sisal') {   // Sea Hibiscus: a shrubby tree with large heart-shaped leaves
      const tips = shrub({ h: 1.8, rad: 0.8, stems: 5, twigs: 6, along: 6, tuft: 5, r: 0.038, wood: '#7a6a52', kind: 'heart', hex: '#4f8a4a', lw: 0.2, ll: 0.22, droop: 0.02, fold: 0.012 });
      pick(tips, 9).forEach((t, i) => flower(i % 4 === 3 ? '#e8882e' : '#f2d02e', '#7a1f2a', 0.065, t.at.clone().add(out(t.a, 0.09, R(0.06, 0.12))), 5, 0.55));
      for (let i = 0; i < 7; i++) {   // pale strips of peeled bast hanging from the stems: the fibre you twist into rope
        const a = i * 0.9 + R(0, 0.4), r = R(0.12, 0.28), y = R(0.55, 0.95);
        stem(i % 2 ? '#f1e4c0' : '#e3cf9c', [out(a, r * 0.6, y), out(a, r, y - 0.15), out(a + 0.1, r + 0.03, y - R(0.42, 0.55))], 0.014, 0.006, 3);
      }
    } else if (id === 'noni') {
      const tips = shrub({ h: 2.0, rad: 0.85, stems: 3, twigs: 7, along: 6, tuft: 6, r: 0.042, wood: '#77705c', kind: 'lance', hex: '#2f7236', lw: 0.19, ll: 0.34, droop: 0.05, fold: 0.04 });
      pick(tips, 10).forEach((t, i) => {   // lumpy pale fruits covered in eyes
        const g = new THREE.Group(), col = i % 3 ? '#d8d8a0' : '#9ab84a', fr = new THREE.Mesh(M.bumpy(0.062, 1, 1.45, 34, 0.09), M.fMat(col)); fr.position.y = -0.09; g.add(fr);
        for (let k = 0; k < 16; k++) { const u = 1 - (k + 0.5) / 8, a = k * 2.4, s = Math.sqrt(1 - u * u), d = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), M.fMat('#6a6a3a')); d.position.set(Math.cos(a) * s * 0.064, -0.09 + u * 0.09, Math.sin(a) * s * 0.064); g.add(d); }
        g.position.copy(t.at).add(out(t.a, 0.06, 0)); stalk(g, 0.02); fruit(g);
      });
      tips.filter((t, i) => i % 4 === 1).forEach(t => flower('#f8f6ee', '#e8e2b0', 0.026, t.at.clone().add(V(0, 0.06, 0)), 5, 0.4));
    } else if (id === 'scaevola') {   // rounded, light-green beach bush: spoon-shaped leaves in tufts at the shoot tips
      const tips = shrub({ h: 1.15, rad: 0.85, stems: 6, twigs: 6, along: 2, tuft: 13, r: 0.022, wood: '#8a8462', kind: 'spoon', hex: '#7fb864', lw: 0.085, ll: 0.19, droop: -0.02, fold: 0.014 });
      pick(tips, 14).forEach((t, i) => {
        const at = t.at.clone().add(out(t.a, 0.09, R(0.02, 0.09)));
        if (i % 3 === 0) ball('#f4f2f6', 0.024, at);
        else { const f = new THREE.Group(), mm = new THREE.Matrix4(), parts = [], pg = new THREE.SphereGeometry(0.024, 8, 5); pg.scale(1, 0.14, 0.32);
          for (let k = 0; k < 5; k++) { const a = -1.4 + k * 0.7; mm.makeRotationY(-a); mm.setPosition(Math.cos(a) * 0.022, 0, Math.sin(a) * 0.022); parts.push([pg, mm.clone()]); }   // all five petals on one side
          f.add(new THREE.Mesh(M.mergeGeos(parts), M.fMat('#f8f6ee'))); f.position.copy(at); f.rotation.set(R(-0.3, 0.3), R(0, 6), R(-0.3, 0.3)); fruit(f); }
      });
    } else if (id === 'jatropha') {
      const tips = shrub({ h: 1.75, rad: 0.65, stems: 4, twigs: 6, along: 5, tuft: 6, r: 0.036, wood: '#8f8a70', kind: 'trilobe', hex: '#4f8f46', lw: 0.21, ll: 0.21, droop: 0.03, fold: 0.02 });
      pick(tips, 7).forEach((t, i) => {   // green to yellow capsules in small clusters
        const g = new THREE.Group(); for (let k = 0; k < 3; k++) { const fr = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 9), M.fMat((i + k) % 3 ? '#9ab83c' : '#e8c83a')); fr.scale.y = 1.2; fr.position.set(Math.cos(k * 2.1) * 0.033, -0.05, Math.sin(k * 2.1) * 0.033); g.add(fr); }
        g.position.copy(t.at).add(out(t.a, 0.06, 0.01)); stalk(g, 0.02); fruit(g);
      });
    } else if (id === 'marigold') {
      for (let s = 0; s < 13; s++) {
        const a = s * 2.4, r = s < 4 ? R(0.02, 0.1) : R(0.14, 0.28), h = R(0.34, 0.54) - r * 0.3, top = out(a, r, h);
        stem('#5f8a3c', [out(a, 0.02, 0), out(a, r * 0.55, h * 0.6), top], 0.008, 0.005, 4);
        for (let k = 0; k < 7; k++) { const u = 0.18 + k * 0.1, at = V(top.x * u, h * u, top.z * u); leaf('palmate', '#4a8a41', 0.12, R(0.1, 0.14), 0.02, k * 2.4 + s, R(1.0, 1.5), at, 0.01); }
        const head = new THREE.Group(), col = s % 3 ? '#f5a224' : '#f2c62e';
        for (let ring = 0; ring < 4; ring++) { const f = new THREE.Group(); petals(f, col, 0.027 - ring * 0.0045, 11 - ring * 2, ring * 0.42, 0.85, 6); f.position.y = ring * 0.006; f.rotation.y = ring * 0.8; head.add(f); }   // a dense double head
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.006, 0.03, 8), M.fMat('#4f7a32')); base.position.y = -0.012; head.add(base);
        head.position.copy(top); fruit(head);
      }
    } else if (id === 'beach_glory') {   // long runners over the sand with notched leaves and pink funnel flowers
      for (let r = 0; r < 5; r++) {
        const a = r * 1.26 + R(0, 0.3), L = R(1.2, 2.0), pts = [V(0, 0.03, 0), out(a + R(-0.2, 0.2), L * 0.35, 0.025), out(a + R(-0.25, 0.25), L * 0.7, 0.03), out(a, L, 0.04)];
        stem('#7a3f5a', pts, 0.013, 0.006, 5);
        const curve = new THREE.CatmullRomCurve3(pts);
        for (let k = 0; k < 11; k++) {
          const at = curve.getPoint((k + 0.7) / 11), la = a + (k % 2 ? 1.5 : -1.5) + R(-0.4, 0.4), top = at.clone().add(out(la, 0.05, R(0.05, 0.11)));
          stem('#8a5a5a', [at, top], 0.004, 0.003, 4);
          leaf('notched', '#4f9a48', 0.15, R(0.13, 0.17), -0.015, la, R(1.15, 1.5), top, 0.028);
          if (k % 4 === 2) { const fl = at.clone().add(out(la + 2.8, 0.05, 0.17)); stem('#8a5a5a', [at, fl], 0.004, 0.003, 4); funnel('#d860a8', '#8a2a6a', 0.06, fl); }
        }
      }
    } else if (id === 'purslane') {   // a flat mat: juicy red stems forking from one root, thick little spoon leaves at the joints
      for (let r = 0; r < 9; r++) {
        const a = r * 0.698 + R(-0.15, 0.15), L = R(0.34, 0.56), pts = [V(0, 0.02, 0), out(a, L * 0.4, 0.045), out(a + R(-0.2, 0.2), L, R(0.05, 0.11))], curve = new THREE.CatmullRomCurve3(pts), ends = [[pts[2], a]];
        stem('#a8524a', pts, 0.013, 0.007, 7);
        [0.4, 0.62, 0.8].forEach((u, k) => { const at = curve.getPoint(u), b = a + (k % 2 ? 0.9 : -0.9), to = at.clone().add(out(b, R(0.1, 0.19), R(0.02, 0.05))); stem('#b0604e', [at, at.clone().lerp(to, 0.5).add(V(0, 0.012, 0)), to], 0.008, 0.005, 6); ends.push([to, b]);
          [1.4, -1.4].forEach(d => leaf('spoon', '#6aa04a', 0.038, R(0.06, 0.08), -0.008, a + d, R(1.0, 1.35), at, 0.006)); });
        ends.forEach(([at, b], i) => { for (let k = 0; k < 6; k++) leaf('spoon', k % 3 ? '#6aa04a' : '#7fb258', 0.04, R(0.06, 0.085), -0.008, b + k * 1.05, R(0.95, 1.4), at, 0.006); if ((r + i) % 3 === 0) flower('#f2d02e', '#e8a820', 0.018, at.clone().add(V(0, 0.022, 0)), 5, 0.35); });
      }
    } else if (id === 'alocasia') {   // thick upright stem ringed with leaf scars; huge arrow leaves held up to the sky
      stem('#9a8a6a', [V(0, -0.02, 0), V(0.02, 0.45, 0.01), V(0.05, 0.92, 0.02)], 0.11, 0.075, 12);
      for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.105 - k * 0.005, 0.009, 6, 16), M.fMat('#7a6a4a')); c.rotation.x = Math.PI / 2; c.position.set(0.02, 0.14 + k * 0.13, 0.01); body.add(c); }
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + R(0, 0.3), h = R(1.4, 2.0), r = R(0.18, 0.4), top = out(a, r, h);
        stem('#5b8a4a', [V(0.04, 0.84, 0.02), out(a, r * 0.45, h * 0.78), top], 0.03, 0.013);
        const tilt = R(0.45, 0.85), dir = V(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)), L = R(0.85, 1.1);
        leaf('heart', '#3f8a45', L * 0.82, L, 0.05, a, tilt, top.clone().addScaledVector(dir, -L * 0.2), 0.09);
      }
      ball('#9a8a6a', 0.08, V(0.11, 0.04, 0.05), 1, 0.7, 1);
    } else if (id === 'gloriosa' || id === 'abrus') {   // vines scrambling over a dead branch
      const flame = id === 'gloriosa', wood = [V(0, 0, 0), V(0.02, 0.7, 0.02), V(0.1, 1.5, 0)], side = [V(0.07, 1.15, 0), V(0.34, 1.34, 0.05), V(0.62, 1.52, 0.1)];
      stem('#8a7a5a', wood, 0.036, 0.016); stem('#8a7a5a', side, 0.022, 0.008);
      const vine = twine(0.04, 0.01, 0, 1.42, 0.065, 3.3, 1);
      stem('#5c7c3a', vine, 0.01, 0.006, 5);
      const curve = new THREE.CatmullRomCurve3(vine), along = new THREE.CatmullRomCurve3(side), nodes = [];
      for (let i = 0; i < 20; i++) nodes.push(curve.getPoint(0.08 + i / 20 * 0.92));
      for (let i = 1; i < 7; i++) nodes.push(along.getPoint(i / 6));
      nodes.forEach((at, i) => {
        const la = i * 2.4 + R(-0.3, 0.3);
        if (flame) {   // narrow leaf ending in a curling tendril
          const tilt = R(1.0, 1.45), L = R(0.24, 0.32), dir = V(Math.cos(la) * Math.sin(tilt), Math.cos(tilt), Math.sin(la) * Math.sin(tilt)), end = at.clone().addScaledVector(dir, L * 0.98);
          leaf('lance', '#5a9a48', 0.07, L, 0, la, tilt, at, 0.008);
          const curl = []; for (let k = 0; k <= 10; k++) { const t = k / 10, w = t * 9, r = 0.03 * (1 - t * 0.6); curl.push(end.clone().addScaledVector(dir, t * 0.04 + Math.sin(w) * r * 0.5).add(V(0, (Math.cos(w) - 1) * r, 0))); }
          stem('#7aa84e', curl, 0.0035, 0.002, 3);
        } else {   // pinnate leaf: many small leaflets in pairs
          const end = at.clone().add(out(la, R(0.18, 0.26), R(-0.02, 0.1)));
          stem('#7a9a4a', [at, at.clone().lerp(end, 0.5).add(V(0, 0.04, 0)), end], 0.004, 0.0025, 3);
          const c = new THREE.CatmullRomCurve3([at, at.clone().lerp(end, 0.5).add(V(0, 0.04, 0)), end]);
          for (let k = 1; k < 8; k++) [1.5, -1.5].forEach(da => leaf('oval', '#6aa84a', 0.022, 0.052, 0.004, la + da, 1.5, c.getPoint(k / 7.5), 0.003));
        }
      });
      if (flame) {
        for (let i = 0; i < 6; i++) {   // swept-back red and yellow flame flowers on long stalks
          const at = nodes[5 + i * 3], a = i * 2.4, end = at.clone().add(out(a, 0.14, 0.08)), fl = new THREE.Group();
          stem('#7a9a4a', [at, end], 0.004, 0.003, 4);
          for (let k = 0; k < 6; k++) {
            const b = k / 6 * 6.28, pt = [V(0, 0, 0), out(b, 0.05, 0.02), out(b + 0.16, 0.062, 0.085), out(b - 0.1, 0.05, 0.14)];
            fl.add(new THREE.Mesh(taper(pt, 0.014, 0.002, 8, 4), M.fMat(k % 2 ? '#e8402a' : '#f08a24')));
          }
          const heart = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), M.fMat('#f2d02e')); fl.add(heart);
          for (let k = 0; k < 6; k++) { const b = k / 6 * 6.28 + 0.5; fl.add(new THREE.Mesh(taper([V(0, 0, 0), out(b, 0.03, -0.035), out(b, 0.06, -0.045)], 0.0025, 0.0025, 5, 3), M.fMat('#d8d25a'))); }
          fl.position.copy(end); fl.rotation.set(R(-0.3, 0.3), R(0, 6), R(-0.3, 0.3)); fruit(fl);
        }
        stem('#d8c8a0', [V(0.04, 0.02, 0.14), V(0.14, 0.035, 0.1), V(0.24, 0.02, 0.18)], 0.02, 0.012);   // the V-shaped tuber
        stem('#d8c8a0', [V(0.14, 0.035, 0.1), V(0.2, 0.02, 0.02)], 0.018, 0.01);
      } else for (let i = 0; i < 6; i++) {   // split pods showing scarlet seeds with a black spot
        const at = nodes[4 + i * 4 % 22], pod = new THREE.Group();
        for (let j = 0; j < 3; j++) {
          const one2 = new THREE.Group(), sh = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), M.fMat('#a8895a')); sh.scale.set(0.9, 2.4, 0.4); one2.add(sh);
          for (let k = 0; k < 3; k++) { const sdm = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), M.fMat('#d8282a')); sdm.position.set(0, -0.026 + k * 0.024, 0.009); one2.add(sdm); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 6), M.fMat('#111111')); dot.position.set(0, -0.031 + k * 0.024, 0.017); one2.add(dot); }
          one2.position.set((j - 1) * 0.03, -0.075, 0); one2.rotation.z = (j - 1) * 0.45; one2.rotation.y = j; pod.add(one2);
        }
        stalk(pod, 0.02); pod.position.copy(at).add(out(i * 2.4, 0.1, 0)); fruit(pod);
      }
    } else if (id === 'dragonfruit') {   // climbing cactus: three-winged stems with wavy edges arching over a wooden post
      stem('#7a5a3a', [V(0, 0, 0), V(0.02, 0.75, 0), V(0, 1.55, 0)], 0.075, 0.06, 10);
      const parts = [];
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + R(0, 0.3), reach = R(0.45, 0.68), drop = R(0.3, 1.0);
        const pts = [V(0, 1.4, 0), out(a, 0.17, 1.66 + R(-0.05, 0.08)), out(a, reach * 0.75, 1.52), out(a + R(-0.2, 0.2), reach, 1.55 - drop)];
        parts.push([ribStem(pts, 0.052), new THREE.Matrix4()]);
        if (i % 2 === 0) { const f = M.makeFruit(p, i, rand); f.position.copy(pts[2]).add(out(a, 0.07, 0.02)); f.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); fruit(f); }
      }
      const cac = new THREE.Mesh(M.mergeGeos(parts), M.fMat('#5c9a54')); cac.castShadow = true; body.add(cac);
    } else if (id === 'lemongrass') {   // dense clump of long arching blue-green blades
      for (let i = 0; i < 70; i++) leaf('blade', '#7fae6c', 0.032, R(0.75, 1.25), R(0.35, 0.75), R(0, 6.28), R(0.08, 0.6), V(R(-0.08, 0.08), 0.1, R(-0.08, 0.08)));
      for (let i = 0; i < 12; i++) { const a = R(0, 6.28); stem('#c9c79a', [out(a, 0.03, -0.02), out(a, 0.07, 0.12), out(a, 0.085, 0.3)], 0.022, 0.012); }
    } else if (id === 'aloe') {   // fleshy toothed leaves in a low rosette
      for (let i = 0; i < 18; i++) leaf('aloe', '#6f9e7c', 0.13, R(0.4, 0.6), R(0.05, 0.22), i * 2.4, i < 6 ? R(0.2, 0.5) : R(0.6, 1.2), V(0, 0.03, 0), 0.05);
    } else if (id === 'ginger') {   // leafy upright shoots with leaves in two ranks; knobbly rhizome at the surface
      for (let s = 0; s < 8; s++) {
        const a = s * 2.4, r = R(0.03, 0.22), base = out(a, r, 0), h = R(0.7, 1.05), top = out(a, r + R(0.08, 0.22), h), side = R(0, 6.28);
        const curve = new THREE.CatmullRomCurve3([base, base.clone().lerp(top, 0.5).add(V(0, 0.05, 0)), top]);
        stem('#6d9a4a', curve.points, 0.016, 0.006);
        for (let k = 0; k < 9; k++) leaf('lance', '#5c9a4a', 0.075, R(0.24, 0.3), 0.05, side + (k % 2) * Math.PI, R(0.75, 1.15), curve.getPoint(0.2 + k * 0.095), 0.01);
      }
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + R(0, 0.4), g = ball('#d8b46c', 0.042, out(a, 0.11, 0.015), 1.7, 0.75, 1); g.rotation.y = -a; ball('#cfa860', 0.026, out(a + 0.3, 0.19, 0.02)); }
    }
    Object.entries(stems).forEach(([hex, list]) => { const m = new THREE.Mesh(M.mergeGeos(list), M.fMat(hex)); m.castShadow = true; body.add(m); });
    Object.values(batches).forEach(b => { const m = new THREE.Mesh(M.mergeGeos(b.list), b.mat); m.castShadow = true; body.add(m); });
    M.finishPlant(group, body, fruitMeshes);
    return { group, fruitMeshes, body };
  }

  /** Winged bean pod hanging from its top: four frilled wings around a long core. */
  let podGeo = null;
  function wingedPod() {
    if (podGeo) return podGeo;
    const pos = [], idx = [], L = 0.22, n = 14;
    for (let w = 0; w < 4; w++) {
      const a = w * Math.PI / 2, base = pos.length / 3;
      for (let i = 0; i <= n; i++) {
        const t = i / n, taperK = Math.sin(Math.PI * (0.06 + t * 0.88)), r = (0.026 + (i % 2) * 0.006) * taperK;
        pos.push(0, -t * L, 0, Math.cos(a) * r, -t * L, Math.sin(a) * r);
      }
      for (let i = 0; i < n; i++) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    podGeo = new THREE.BufferGeometry(); podGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); podGeo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); podGeo.setIndex(idx); podGeo.computeVertexNormals(); return podGeo;
  }
  /** Three-winged cactus stem with scalloped margins, along the given points. */
  function ribStem(pts, rad) {
    const curve = new THREE.CatmullRomCurve3(pts), seg = 30, f = curve.computeFrenetFrames(seg, false), pos = [], uv = [], idx = [], n = 6;
    for (let i = 0; i <= seg; i++) {
      const c = curve.getPointAt(i / seg), end = i === seg ? 0.25 : i === seg - 1 ? 0.65 : 1, wave = 1 - 0.2 * Math.pow(Math.abs(Math.sin(i * 0.9)), 0.5);
      for (let k = 0; k <= n; k++) {
        const a = k / n * Math.PI * 2, r = (k % 2 ? rad * 0.34 : rad * wave * 1.15) * end, v = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a));
        pos.push(c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); uv.push(k / n, i / seg);
      }
    }
    for (let i = 0; i < seg; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }

  M.taper = taper; M.lateTools.taper = taper; M.createHerb3D = createHerb3D;
})();
