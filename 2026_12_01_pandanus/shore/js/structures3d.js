/* ============================================================================
   js/structures3d.js — 3D models of everything the player builds, and of ground piles
   ============================================================================ */
window.PS = window.PS || {};

PS.structures3d = (function () {
  const { rockGeo, rockMesh, blobGeo, frondGeo, makeFruit } = PS.models;   // leafBall, bumpy, taper: read from PS.models when used

  const HUT_SITE_OFFSET = 4.8;   // older saves built the hut this far to the right of the Lean-To (local x)
  const pileGeo = {}, pileMats = {};
  const fireFlames = [];

  /* ---------- Shaped parts: nothing here uses the world's random numbers ---------- */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const seeded = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const partCache = {};
  const cached = (key, make) => { if (!partCache[key]) { partCache[key] = make(); partCache[key].userData.kept = true; } return partCache[key]; };
  const tube = (pts, r0, r1, seg = 8, radial = 8) => PS.models.lateTools.taper(pts, r0, r1, seg, radial);
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m;
  }
  /** A bamboo cane standing on the y axis, centred, with swollen nodes. */
  const caneGeo = (r, len) => cached(`cane_${r}_${len}`, () => {
    const n = Math.max(2, Math.round(len / 0.42)), pts = [new THREE.Vector2(0.001, -len / 2)];
    for (let i = 0; i <= n; i++) {
      const y = -len / 2 + len * i / n;
      if (i) pts.push(new THREE.Vector2(r * 0.93, y - len / n * 0.5), new THREE.Vector2(r, y - 0.025));
      pts.push(new THREE.Vector2(r * 1.16, y), new THREE.Vector2(r, Math.min(len / 2, y + 0.022)));
    }
    pts.push(new THREE.Vector2(0.001, len / 2));
    return new THREE.LatheGeometry(pts, 10);
  });
  /** A rough pole cut in the bush: slightly crooked, thinner at the top. From a to b. */
  function pole(a, b, r, mat, parent, seed = 1) {
    const R = seeded(seed * 131 + 7), L = a.distanceTo(b), j = () => (R() - 0.5) * L * 0.035;
    const pts = [a, a.clone().lerp(b, 0.34).add(V(j(), j(), j())), a.clone().lerp(b, 0.68).add(V(j(), j(), j())), b];
    return mesh(tube(pts, r * 1.12, r * 0.86, 8, 8), mat, parent);
  }
  /** A turn of cord. */
  const lashing = (r, mat, parent, x, y, z) => mesh(cached('lash_' + r, () => new THREE.TorusGeometry(r, 0.014, 5, 14)), mat, parent, x, y, z);
  /** A box with rounded edges and, for clay, a hand-made unevenness. */
  function softBox(w, h, d, r = 0.05, wob = 0, seed = 3) {
    return cached(`box_${w}_${h}_${d}_${r}_${wob}_${seed}`, () => {
      const seg = q => Math.max(3, Math.min(14, Math.round(q * 5))), g = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d));
      const p = g.attributes.position, half = V(w / 2, h / 2, d / 2), v = V(0, 0, 0), c = V(0, 0, 0);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        for (const k of ['x', 'y', 'z']) {   // pull the outer ring of vertices in to where the rounding starts
          const lim = half[k] - Math.min(r, half[k]); c[k] = Math.max(-lim, Math.min(lim, v[k]));
          if (Math.abs(v[k]) > lim && Math.abs(v[k]) < half[k] - 1e-4) v[k] = Math.sign(v[k]) * lim;
        }
        const n = v.clone().sub(c); if (n.lengthSq() > 1e-8) v.copy(c).add(n.setLength(Math.min(r, half.x, half.y, half.z)));
        if (wob) { const q = Math.sin(v.x * 7 + seed) * Math.sin(v.y * 5.3 + v.z * 6.1) + Math.sin(v.z * 11 + v.x * 3 + v.y * 9) * 0.4; v.x += q * wob * (w < 0.4 ? 1 : 0.3); v.z += q * wob * (d < 0.4 ? 1 : 0.3); v.y += q * wob * 0.3; }
        p.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals(); return g;
    });
  }
  /** Thatch over one roof face: rows of hanging leaf blades, each row covering the butt of the one below.
      a-b is the eave, d-c the ridge above it (c and d coincide on a pointed roof). Three shades, one mesh each. */
  function thatch(a, b, c, d, parent, seed = 1) {
    const R = seeded(seed * 911 + 13), P = [[], [], []], up = c.clone().add(d).sub(a).sub(b).multiplyScalar(0.5), slope = up.length();
    const along = b.clone().sub(a).normalize(), out = along.clone().cross(up).normalize(); if (out.y < 0) out.negate();
    const rows = Math.max(3, Math.round(slope / 0.2)), tri = (k, p, q, r) => P[k].push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
    for (let row = 0; row < rows; row++) {
      const t = (row + 0.35) / rows, l = a.clone().lerp(d, t), r = b.clone().lerp(c, t), width = l.distanceTo(r), n = Math.max(2, Math.round(width / 0.075));
      for (let i = 0; i <= n; i++) {
        const top = l.clone().lerp(r, Math.min(1, Math.max(0, (i + (R() - 0.5) * 0.7) / n))), len = slope / rows * (1.9 + R() * 0.8), w = 0.05 + R() * 0.035, k = Math.floor(R() * 3);
        const down = up.clone().normalize().negate().addScaledVector(along, (R() - 0.5) * 0.28);
        top.addScaledVector(down, -len * 0.2).addScaledVector(out, 0.012);
        const mid = top.clone().addScaledVector(down, len * 0.55).addScaledVector(out, 0.05 + R() * 0.02), tip = top.clone().addScaledVector(down, len).addScaledVector(out, 0.035 + R() * 0.03);
        const s0 = along.clone().multiplyScalar(w / 2);
        const t0 = top.clone().sub(s0), t1 = top.clone().add(s0), m0 = mid.clone().sub(s0), m1 = mid.clone().add(s0);
        tri(k, t0, m0, m1); tri(k, t0, m1, t1); tri(k, m0, tip, m1);
      }
    }
    ['#a08a4c', '#b89f5c', '#8a7a46'].forEach((hex, k) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P[k], 3)); g.computeVertexNormals();
      mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(hex), side: THREE.DoubleSide }), parent);
    });
    const under = new THREE.BufferGeometry(), q = [a, b, c, a, c, d].map(v => v.clone().addScaledVector(out, -0.03));
    under.setFromPoints(q); under.computeVertexNormals();
    mesh(under, new THREE.MeshLambertMaterial({ color: 0x6f5f36, side: THREE.DoubleSide }), parent);
  }
  /** Leafy mound for a crop or a young tree: loose leaves, no solid surface. */
  const leafMound = (hex, parent, x, y, z, sx, sy = sx, seed = 0) => {
    const m = mesh(PS.models.leafBall(70, seed % 4), new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(hex) }), parent, x, y, z);
    m.scale.set(sx, sy, sx); m.rotation.y = seed * 1.7; return m;
  };
  /** A dugout hull from one log: z runs along it. `open` 0..1 how deep it has been hollowed. */
  function hullGeo(open) {
    return cached('hull_' + open, () => {
      const L = 6.4, R0 = 0.42, nz = 40, na = 22, pos = [], uv = [], idx = [];
      const ring = (z, inner) => {
        const u = Math.abs(z) / (L / 2), r = R0 * Math.pow(Math.max(0, 1 - Math.pow(u, 3.2)), 0.6), sheer = 0.16 * u * u * u, out = [];
        for (let i = 0; i <= na; i++) {
          let a = i / na * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * r, y = Math.sin(a) * r;
          if (open > 0) {   // half a shell; the hollow opens from the middle outwards
            a = Math.PI + i / na * Math.PI; const k = inner ? Math.max(0, r - 0.07) / (r || 1) : 1;
            x = Math.cos(a) * r * k; y = 0.08 * (r / R0) + Math.sin(a) * r * k * (inner ? open : 1.18);
          }
          out.push([x, R0 + y + sheer, z]);
        }
        return out;
      };
      const sheet = (inner, z0, z1) => {
        const base = pos.length / 3;
        for (let j = 0; j <= nz; j++) ring(z0 + (z1 - z0) * j / nz, inner).forEach((p, i) => { pos.push(...p); uv.push(i / na * 2, p[2] / 2); });
        for (let j = 0; j < nz; j++) for (let i = 0; i < na; i++) { const a = base + j * (na + 1) + i, b = a + na + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      };
      sheet(false, -L / 2, L / 2);
      if (open > 0) {
        const zi = L / 2 - 0.55; sheet(true, -zi, zi);
        const rim = side => {   // gunwale: the flat cut edge between outside and inside, and the solid ends
          const base = pos.length / 3;
          for (let j = 0; j <= nz; j++) {
            const z = -L / 2 + L * j / nz, o = ring(z, false)[side ? na : 0], inn = ring(Math.max(-zi, Math.min(zi, z)), true)[side ? na : 0];
            const p = Math.abs(z) > zi ? [0, o[1], z] : [inn[0], inn[1], z];
            pos.push(...o, ...p); uv.push(0, z / 2, 0.15, z / 2);
          }
          for (let j = 0; j < nz; j++) { const a = base + j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        };
        rim(0); rim(1);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); return g;
    });
  }

  /** A dry driftwood trunk for the raft, lying along y: slightly uneven girth, ends worn round by the sea, grain running lengthwise. */
  function raftLogGeo() {
    return cached('raftlog', () => {
      const len = 3.8, g = new THREE.CylinderGeometry(0.25, 0.27, len, 28, 40), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = y / len, e = Math.max(0, (Math.abs(t) - 0.44) / 0.06);
        const k = (1 + 0.035 * Math.sin(a * 3 + t * 5) + 0.02 * Math.sin(a * 5 - t * 11)) * Math.sqrt(1 - 0.55 * e * e);
        p.setXYZ(i, x * k, y, z * k); uv.setXY(i, uv.getX(i) * 2, uv.getY(i));
      }
      g.computeVertexNormals(); return g;
    });
  }
  let driftTex = null;
  /** Sun-bleached wood: pale grey-brown with fine lengthwise cracks. */
  function driftTexture() {
    if (driftTex) return driftTex;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    let seed = 71; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.fillStyle = '#cfc4b1'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * 256, y = rnd() * 256, l = 30 + rnd() * 130, w = 0.6 + rnd() * 1.8;
      g.strokeStyle = ['rgba(110,96,76,0.35)', 'rgba(240,234,220,0.4)', 'rgba(150,136,114,0.35)', 'rgba(84,72,56,0.4)'][i % 4]; g.lineWidth = w;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (rnd() - 0.5) * 10, y + l / 2, x + (rnd() - 0.5) * 6, y + l); g.stroke();
    }
    driftTex = new THREE.CanvasTexture(c); driftTex.wrapS = driftTex.wrapT = THREE.RepeatWrapping; return driftTex;
  }

  function getPileGeo(kind) {
    if (pileGeo[kind]) return pileGeo[kind];
    let g;
    if (kind === 'mound') g = new THREE.SphereGeometry(0.66, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    else if (kind === 'log') g = new THREE.CylinderGeometry(0.075, 0.085, 0.62, 12);
    else if (kind === 'timber') g = new THREE.CylinderGeometry(0.15, 0.17, 1.3, 16);
    else if (kind === 'cane') g = caneGeo(0.05, 0.75);
    else if (kind === 'stone') { g = rockGeo(3).clone(); g.scale(0.14, 0.14, 0.14); }
    else if (kind === 'frond') { g = new THREE.SphereGeometry(1, 10, 6); g.scale(0.12, 0.035, 0.34); }
    else if (kind === 'coil') g = new THREE.TorusGeometry(0.1, 0.038, 6, 12);
    else if (kind === 'cup') g = new THREE.CylinderGeometry(0.075, 0.07, 0.2, 8);
    else if (kind === 'box') g = softBox(0.18, 0.09, 0.13, 0.03).clone();
    else g = new THREE.SphereGeometry(1, 9, 7);
    pileGeo[kind] = g; return g;
  }
  function getPileMat(hex) {
    if (!pileMats[hex]) pileMats[hex] = new THREE.MeshLambertMaterial({ color: new THREE.Color(hex) });
    return pileMats[hex];
  }
  function pileTokenKind(id) {
    const def = PS.state.getItemDef(id);
    if (id === 'firewood' || id === 'wet_wood') return 'log';
    if (id === 'log' || id === 'dry_log' || id === 'driftwood_log') return 'timber';
    if (id === 'chonta') return 'cane';
    if (id === 'green_leaves') return 'frond';
    if (id === 'bamboo' || id === 'sugarcane') return 'cane';
    if (id === 'stones' || id === 'basalt' || id === 'flint' || id === 'obsidian' || id === 'obsidian_flake' || id === 'sea_salt') return 'stone';
    if (id === 'palm_fronds' || id === 'sisal' || id === 'lemongrass' || id === 'aloe') return 'frond';
    if (id === 'cordage') return 'coil';
    if (def.cat === 'Drink') return 'cup';
    if (PS.DATA.PLANTS[id]) return 'fruit';
    return 'box';
  }

  /** A structure with its many sticks, staves and leaves joined by material, so it costs only a few draw calls.
      The joined geometries are marked `own`: whoever removes the structure disposes of them. */
  function createStructureMeshGroup(type, bData = {}) {
    const group = buildStructure(type, bData);
    if (type !== 'site') {
      PS.models.bake(group, fireFlames.filter(f => f.parent === group));
      group.children.forEach(m => { if (m.isMesh && !m.geometry.userData.kept) m.geometry.userData.own = true; });
    }
    return group;
  }
  function buildStructure(type, bData) {
    if (type === 'hut') { type = 'shelter'; bData = Object.assign({}, bData, { tier: 2 }); }   // the finished hut is a tier-2 shelter
    const s = PS.state.get(), group = new THREE.Group();
    const bambooMat = new THREE.MeshLambertMaterial({ map: PS.tex.getBambooTexture() });
    const thatchMat = new THREE.MeshLambertMaterial({ map: PS.tex.getThatchTexture() });
    const stoneMat = new THREE.MeshLambertMaterial({ map: PS.tex.getStoneTexture('basalt') });
    const woodMat = new THREE.MeshLambertMaterial({ map: PS.tex.getWoodTexture() });
    const tier = bData.tier || 1;

    if (type === 'site') {   // stakes and string, the future structure as a faint outline, and the materials delivered so far
      const spec = PS.DATA.STRUCTURES.find(x => x.type === bData.siteType), fp = spec ? (spec.footprint || 2) / 2 : 1;
      const stakeMat = new THREE.MeshLambertMaterial({ color: 0xc9a66b }), stringMat = new THREE.LineBasicMaterial({ color: 0xf2e8c8 });
      const pts = [[-fp, -fp], [fp, -fp], [fp, fp], [-fp, fp]];
      pts.forEach(([x, z]) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 10), stakeMat); st.position.set(x, 0.3, z); group.add(st); });
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.concat([pts[0]]).map(([x, z]) => new THREE.Vector3(x, 0.5, z))), stringMat));
      if (spec && !bData.isGhost) {
        const outline = createStructureMeshGroup(spec.type, { tier: 1, stage: 0 });
        outline.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }); o.castShadow = false; } });
        group.add(outline);
        if (spec.stages) {   // the hut: every finished stage stands there for real
          if ((bData.hutStage || 0) > 0) group.add(createStructureMeshGroup('shelter', { tier: 2, hutBuiltStage: bData.hutStage }));
        } else {   // other structures rise from the ground as the materials arrive (cut off at the share delivered)
          const cost = spec.cost, need = Object.values(cost).reduce((a, v) => a + v, 0);
          const got = Object.entries(cost).reduce((a, [id, v]) => a + Math.min(v, (bData.delivered || {})[id] || 0), 0);
          const share = need ? got / need : 0;
          if (share > 0) {
            const solid = createStructureMeshGroup(spec.type, { tier: 1, stage: 0 });
            const box = new THREE.Box3().setFromObject(solid), plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
            solid.traverse(o => {
              if (!o.isMesh || !o.material) return;
              const cut = m => { const c = m.clone(); c.clippingPlanes = [plane]; c.clipShadows = true; c.side = THREE.DoubleSide; return c; };
              o.material = Array.isArray(o.material) ? o.material.map(cut) : cut(o.material);
            });
            group.userData.clipPlane = plane;   // world3d sets its height once the site is placed
            group.userData.clipLocalY = box.min.y + (box.max.y - box.min.y) * Math.min(0.9, share * 0.9);
            group.add(solid);
          }
        }
        let k = 0;
        Object.entries(bData.delivered || {}).forEach(([id, q]) => {   // a small stack per material
          if (!q) return; const kind = pileTokenKind(id), hex = PS.icons ? PS.icons.color(id) : '#9a8a6a';
          for (let i = 0; i < Math.min(q, 6); i++) { const m = new THREE.Mesh(getPileGeo(kind), getPileMat(hex)); m.position.set(fp + 0.5 + (k % 2) * 0.45, 0.08 + i * 0.09, -fp + Math.floor(k / 2) * 0.5); m.rotation.y = i * 0.7; m.castShadow = true; group.add(m); }
          k++;
        });
      }
      return group;
    }
    if (type === 'campfire') {
      // a closed ring of stones set shoulder to shoulder (no gaps for embers to roll out), on bare cleared earth
      const earth = new THREE.RingGeometry(0.01, 1.45, 28, 6); earth.rotateX(-Math.PI / 2);   // laid on the ground, so a slope cannot cut it in half
      if (bData.x !== undefined) { const H = PS.terrain.getTerrainHeight, h0 = H(bData.x, bData.z), ep = earth.attributes.position; for (let i = 0; i < ep.count; i++) ep.setY(i, H(bData.x + ep.getX(i), bData.z + ep.getZ(i)) - h0); earth.computeVertexNormals(); }
      const bare = new THREE.Mesh(earth, new THREE.MeshLambertMaterial({ color: 0x6e604b })); bare.position.y = 0.035; bare.receiveShadow = true; group.add(bare);
      const ash = new THREE.Mesh(new THREE.CircleGeometry(0.56, 24), new THREE.MeshLambertMaterial({ color: 0x3a3532 })); ash.rotation.x = -Math.PI / 2; ash.position.y = 0.05; group.add(ash);
      const R = 0.68, rr = tier >= 2 ? 0.2 : 0.17, cnt = Math.ceil((2 * Math.PI * R) / (rr * 2 * 0.82));   // stones overlap a little
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + (i % 2) * 0.04;
        const st = rockMesh(stoneMat, rr, i, 1.25, 0.95, 1.0);
        st.position.set(Math.cos(a) * R, rr * 0.55, Math.sin(a) * R); st.rotation.y = -a + Math.PI / 2; st.castShadow = true; group.add(st);
      }
      const course = tier >= 2 ? cnt - 2 : Math.round((cnt - 2) * Math.min(4, bData.basaltLaid || 0) / 4);   // an upgrade under way shows the basalt laid so far
      for (let i = 0; i < course; i++) {   // the stone fire pit: a second course laid over the joints
        const a = ((i + 0.5) / (cnt - 2)) * Math.PI * 2, st = rockMesh(stoneMat, rr * 0.85, i + 40, 1.25, 0.9, 1.0);
        st.position.set(Math.cos(a) * (R - 0.03), rr * 1.45, Math.sin(a) * (R - 0.03)); st.rotation.y = -a + Math.PI / 2; st.castShadow = true; group.add(st);
      }
      if (bData.isGhost || (s && (s.fire.embersHours > 0 || s.fire.lit))) {
        const emb = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.1, 12), new THREE.MeshBasicMaterial({ color: s && s.fire.lit ? 0xcc3c14 : 0x6a2412 }));   // glowing when it burns, dull red embers when it is out
        emb.position.y = 0.08; group.add(emb);
      }
      if (!bData.isGhost && s && s.fire.lit) {
        const flMat = new THREE.MeshBasicMaterial({ map: PS.tex.getFlameTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
        const fl = new THREE.Group(); fl.position.y = 0.1;
        for (let k = 0; k < 3; k++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.2), flMat); q.position.y = 0.55; q.rotation.y = k * Math.PI / 3; fl.add(q); }
        const logs = new THREE.MeshLambertMaterial({ color: 0x3b2a1c });
        for (let k = 0; k < 5; k++) { const lg = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.62, 7), logs); m.position.y = 0.3; lg.add(m); lg.rotation.set(0, k * Math.PI * 0.4, 0); m.rotation.x = 0; lg.children[0].rotation.z = 0.55; lg.children[0].position.x = 0.16; lg.position.y = 0.02; group.add(lg); }   // a small teepee of sticks, well inside the ring
        group.add(fl); fireFlames.push(fl);
      }
    } else if (type === 'shelter') {
      const isHut = tier >= 2;
      const branchMat = new THREE.MeshLambertMaterial({ color: 0x6e4f32 });
      // hut parts up to a stage: 1 foundation, 2 walls, 3 roof, 4 door
      const addHut = (stage, parent) => {
        if (stage < 1) return;
        mesh(softBox(3.55, 0.44, 3.55, 0.08), stoneMat, parent, 0, 0.19, 0);   // earth-filled platform faced with stones
        for (let i = 0; i < 44; i++) {
          const side = i % 4, t = (Math.floor(i / 4) + 0.5) / 11 * 3.7 - 1.85, st = rockMesh(stoneMat, 0.2, i, 1.15, 0.85, 1);
          st.position.set(side < 2 ? t : (side === 2 ? -1.76 : 1.76), 0.17 + (i % 3) * 0.02, side < 2 ? (side ? 1.76 : -1.76) : t); st.rotation.y = i * 1.9; st.castShadow = true; parent.add(st);
        }
        if (stage >= 2) {
          const clayMat = new THREE.MeshLambertMaterial({ color: bData.plastered ? 0xd2b088 : 0xb88358 });
          [[0, -1.5, 3.2, 0.2], [-1.5, 0, 0.2, 3.2], [1.5, 0, 0.2, 3.2]].forEach(([px, pz, w, d]) => {
            mesh(softBox(w, 1.9, d, 0.08, 0.018, px * 3 + pz), clayMat, parent, px, 1.4, pz);
          });
          [-1.05, 1.05].forEach(px => {   // front wall either side of the doorway
            mesh(softBox(1.1, 1.9, 0.2, 0.08, 0.018, px * 5), clayMat, parent, px, 1.4, 1.5);
          });
          mesh(softBox(1.1, 0.4, 0.2, 0.06, 0.012, 9), clayMat, parent, 0, 2.15, 1.5);
          [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(([px, pz]) => {
            pole(V(px, 0.4, pz), V(px, 2.46, pz), 0.11, woodMat, parent, px * 7 + pz);
          });
          [1.62, -1.62].forEach((z, i) => pole(V(-1.75, 2.38, z), V(1.75, 2.38, z), 0.09, woodMat, parent, 40 + i));
          [1.62, -1.62].forEach((x, i) => pole(V(x, 2.38, -1.75), V(x, 2.38, 1.75), 0.09, woodMat, parent, 50 + i));
          mesh(softBox(0.06, 0.5, 0.7, 0.02), new THREE.MeshLambertMaterial({ color: 0x2a2620 }), parent, 1.605, 1.6, 0);
          [[1.3, 0.82], [1.9, 0.82]].forEach(([y], i) => pole(V(1.66, y, -0.42), V(1.66, y, 0.42), 0.032, woodMat, parent, 60 + i));
          [-0.38, 0.38].forEach((z, i) => pole(V(1.66, 1.28, z), V(1.66, 1.92, z), 0.032, woodMat, parent, 62 + i));
        }
        if (stage >= 3) {
          const apex = V(0, 4.05, 0), e = 2.3, ey = 2.32, C = [V(-e, ey, e), V(e, ey, e), V(e, ey, -e), V(-e, ey, -e)];
          C.forEach((c, i) => { thatch(c, C[(i + 1) % 4], apex, apex, parent, i + 2); pole(c.clone().add(V(0, 0.02, 0)), apex, 0.05, woodMat, parent, 70 + i); });
          mesh(new THREE.ConeGeometry(0.2, 0.42, 12), new THREE.MeshLambertMaterial({ color: 0x7a6a3a }), parent, 0, 4.1, 0);
        }
        if (stage >= 4) {   // bamboo canes side by side, two cordage lashings
          for (let k = 0; k < 9; k++) mesh(caneGeo(0.05, 1.5), bambooMat, parent, -0.4 + k * 0.1, 1.2, 1.62);
          const ropeMat = new THREE.MeshLambertMaterial({ color: 0xc9a66b });
          [0.75, 1.6].forEach(y => mesh(softBox(0.92, 0.05, 0.12, 0.025), ropeMat, parent, 0, y, 1.64));
        }
      };
      if (isHut) addHut(bData.hutBuiltStage != null ? bData.hutBuiltStage : 4, group);
      if (isHut && bData.bed) {   // bamboo frame against the left wall, a thick layer of leaves on top
        const frameMat = new THREE.MeshLambertMaterial({ color: 0xc8b46a }), leafMat = new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture('#5f8a3a') });
        for (let k = 0; k < 7; k++) { const c = mesh(caneGeo(0.05, 1.9), frameMat, null); c.rotation.x = Math.PI / 2; c.position.set(-1.2 + k * 0.11, 0.72, -0.35); group.add(c); }
        [[-1.22, -1.2], [-0.5, -1.2], [-1.22, 0.5], [-0.5, 0.5]].forEach(([px, pz]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), frameMat); l.position.set(px, 0.57, pz); group.add(l); });
        mesh(softBox(0.82, 0.16, 1.82, 0.08, 0.02), leafMat, group, -0.86, 0.83, -0.35);
        for (let k = 0; k < 24; k++) { const l = mesh(PS.models.leafBall(9, k % 4), leafMat, group, -1.16 + (k % 4) * 0.2, 0.9, -1.1 + Math.floor(k / 4) * 0.3); l.scale.set(0.17, 0.05, 0.19); l.rotation.y = k * 2.4; }
      }
      if (!isHut) {   // lean-to: two forked posts and a ridge pole, branches sloping to the ground, covered with banana leaves
        const cord = new THREE.MeshLambertMaterial({ color: 0xc9a66b });
        [-1.35, 1.35].forEach((px, i) => {   // forked posts
          pole(V(px, 0, 1.0), V(px, 1.82, 1.0), 0.09, branchMat, group, 3 + i);
          [-1, 1].forEach(sd => pole(V(px, 1.76, 1.0), V(px + sd * 0.04, 2.08, 1.0 + sd * 0.15), 0.045, branchMat, group, 8 + i + sd));
          lashing(0.1, cord, group, px, 1.8, 1.0).rotation.x = Math.PI / 2;
        });
        pole(V(-1.62, 1.9, 1.0), V(1.62, 1.9, 1.0), 0.07, branchMat, group, 12);
        const slope = Math.atan2(1.9, 2.4);
        for (let k = -3; k <= 3; k++) pole(V(k * 0.45, 1.95, 1.08), V(k * 0.45 + (k % 2) * 0.04, 0.02, -1.38), 0.042, branchMat, group, 20 + k);   // from the ridge pole down to the ground at the back
        [0.45, 0.85].forEach((t, i) => pole(V(-1.5, 1.9 * (1 - t), 1.0 - 2.4 * t), V(1.5, 1.9 * (1 - t), 1.0 - 2.4 * t), 0.028, branchMat, group, 30 + i));
        const leafMat = new THREE.MeshLambertMaterial({ map: PS.tex.getBananaLeafTexture(), alphaTest: 0.4, side: THREE.DoubleSide });
        for (let k = 0; k < 7; k++) for (let r = 0; r < 2; r++) {
          const lg = cached('roofleaf', () => { const g = new THREE.PlaneGeometry(0.74, 1.75, 6, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * 0.55 - 0.02 - y * y * 0.03); } g.computeVertexNormals(); return g; });
          const leaf = new THREE.Mesh(lg, leafMat);
          const t = r ? 0.72 : 0.3;
          leaf.position.set(-1.35 + k * 0.45, 1.9 * (1 - t) + 0.07, 1.0 - 2.4 * t + 0.05);
          leaf.rotation.x = Math.PI / 2 - slope; leaf.rotation.z = (k % 2 ? 0.06 : -0.06);
          leaf.castShadow = true; group.add(leaf);
        }
      }
    } else if (type === 'garden' && bData.pit) {
      const soilMat = new THREE.MeshLambertMaterial({ map: PS.tex.getSoilTexture((bData.moisture || 0) >= 35) });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.17, 8, 18), soilMat); rim.rotation.x = Math.PI / 2; rim.scale.z = 0.45; rim.position.y = 0.05; rim.receiveShadow = true; group.add(rim);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 18), new THREE.MeshLambertMaterial({ color: bData.plantId ? 0x4a3523 : 0x2a1c12 }));
      hole.rotation.x = -Math.PI / 2; hole.position.y = bData.plantId ? 0.07 : 0.02; group.add(hole);
      if (bData.plantId && PS.DATA.PLANTS[bData.plantId]) {
        const p = PS.DATA.PLANTS[bData.plantId], stage = bData.ready ? 3 : ((bData.growth || 0) >= 45 || bData.established ? 2 : 1);
        const H = [0.55, 1.4, 2.1][stage - 1], leafHex = /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#4a8f46';
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * stage, 0.04 * stage, H, 7), p.id === 'bamboo' ? bambooMat : new THREE.MeshLambertMaterial({ color: 0x6b5236 }));
        stem.position.y = H / 2; stem.castShadow = true; group.add(stem);
        if (p.shape === 'palm' || p.id === 'banana') {   // young palm / banana: a few fronds or paddle leaves from the top
          const lm = p.id === 'banana' ? new THREE.MeshLambertMaterial({ map: PS.tex.getBananaLeafTexture(), side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: PS.tex.getPalmFrondTexture(), alphaTest: 0.4, side: THREE.DoubleSide });
          for (let k = 0; k < 3 + stage; k++) {
            const f = new THREE.Mesh(frondGeo(p.id === 'banana' ? 0.35 * stage : 0.3 * stage, 0.55 * stage + 0.3, 0.3, 0.1), lm);
            f.rotation.order = 'YXZ'; f.rotation.y = k * 2.4; f.rotation.x = -0.6 - stage * 0.12; f.position.y = H; f.castShadow = true; group.add(f);
          }
        } else {
          leafMound(leafHex, group, 0, H, 0, 0.3 * stage + 0.12, 0.26 * stage + 0.12, stage);
        }
        if (stage === 3) {
          for (let k = 0; k < 3; k++) {
            const fr = makeFruit(p, k); fr.scale.multiplyScalar(0.5); fr.position.set(Math.cos(k * 2.1) * 0.35, H - 0.25, Math.sin(k * 2.1) * 0.35); group.add(fr);
          }
        }
      }
    } else if (type === 'compost') {
      [[0, -0.75, 1.6, 0.12], [0, 0.75, 1.6, 0.12], [-0.75, 0, 0.12, 1.6], [0.75, 0, 0.12, 1.6]].forEach(([px, pz, w, d]) => {
        for (let k = 0; k < 3; k++) { const y = 0.08 + k * 0.14 + (w > d ? 0 : 0.03), hw = w > d ? w / 2 + 0.08 : 0, hd = w > d ? 0 : d / 2 + 0.08; pole(V(px - hw, y, pz - hd), V(px + hw, y, pz + hd), 0.065, woodMat, group, k * 5 + px * 3 + pz * 7); }
      });
      const fill = Math.min(1, ((bData.compostUnits || 0) + (bData.compostDays > 0 ? 4 : 0) + (bData.compostReady ? 3 : 0)) / 4);
      if (fill > 0) {
        const heap = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ map: PS.tex.getSoilTexture(bData.compostReady || bData.compostDays > 0) }));
        heap.scale.set(1, 0.3 + fill * 0.55, 1); heap.position.y = 0.05; heap.receiveShadow = true; group.add(heap);
        if (!bData.compostReady) for (let k = 0; k < 6; k++) {   // fresh green and yellow scraps on top
          const sc = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshLambertMaterial({ color: [0x7ca146, 0xe0c040, 0x9cb84e][k % 3] }));
          sc.scale.y = 0.4; sc.position.set(Math.cos(k) * 0.3, 0.05 + (0.3 + fill * 0.55) * 0.62, Math.sin(k * 1.7) * 0.3); group.add(sc);
        }
      }
      if (bData.latrine) {   // compost latrine: pole seat over the pit and a screen of leaves on three sides
        const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 12), new THREE.MeshLambertMaterial({ color: 0x3b2a1c })); pit.position.set(1.45, 0.02, 0); group.add(pit);
        [-0.18, 0.18].forEach(dz => { const pole = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.1), woodMat); pole.position.set(1.45, 0.3, dz); pole.castShadow = true; group.add(pole); });
        [[0.18, 0.12, 0.42, 0.42], [-0.18, 0.12, 0.42, 0.42]].forEach(([dz]) => { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), woodMat); leg.position.set(1.05, 0.15, dz); group.add(leg); const leg2 = leg.clone(); leg2.position.x = 1.85; group.add(leg2); });
        const fr = [0x6f8f3a, 0x83a046, 0x8a8a44].map(c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
        const leaflet = cached('screenleaf', () => { const g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.075, 0.42, 0.012); return g; });
        [[1.45, 0.75, 1.2, 0], [1.45, -0.75, 1.2, 0], [2.05, 0, 1.5, Math.PI / 2]].forEach(([x, z, w, ry], side) => {   // palm leaves hung in overlapping rows on a pole frame
          const sc = new THREE.Group(); sc.position.set(x, 0, z); sc.rotation.y = ry; group.add(sc);
          [-w / 2, w / 2].forEach((px, k) => pole(V(px, 0, 0), V(px, 1.58, 0), 0.035, woodMat, sc, side * 4 + k));
          [0.55, 1.0, 1.45].forEach((y, row) => {
            pole(V(-w / 2, y, 0), V(w / 2, y, 0), 0.022, woodMat, sc, side + row * 7);
            const n = Math.round(w / 0.085);
            for (let k = 0; k <= n; k++) { const l = mesh(leaflet, fr[(k + row + side) % 3], sc, -w / 2 + w * k / n, y - 0.3, 0.03 + (k % 2) * 0.012 + row * 0.008); l.rotation.z = ((k * 7) % 5 - 2) * 0.07; }
          });
        });
      }
    } else if (type === 'oven') {
      mesh(new THREE.CylinderGeometry(0.98, 1.04, 0.42, 32), stoneMat, group, 0, 0.21, 0);
      for (let i = 0; i < 40; i++) { const lv = i < 20 ? 0 : 1, a = (i % 20 + lv * 0.5) / 20 * Math.PI * 2, st = rockMesh(stoneMat, 0.19, i, 1.2, 0.8, 0.9); st.position.set(Math.cos(a) * 1.03, 0.11 + lv * 0.23, Math.sin(a) * 1.03); st.rotation.y = -a + Math.PI / 2; st.castShadow = true; group.add(st); }
      const ovenMat = new THREE.MeshLambertMaterial({ color: 0xa27a5a });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), ovenMat); dome.position.y = 0.45; dome.castShadow = true; group.add(dome);
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24, 0, Math.PI), new THREE.MeshLambertMaterial({ color: 0x1e1410 }));
      mouth.position.set(0, 0.47, 0.885); group.add(mouth);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.35, 20), ovenMat); chimney.position.set(0, 1.42, -0.25); group.add(chimney);
    } else if (type === 'garden') {
      const cord = new THREE.MeshLambertMaterial({ color: 0xc9a66b });
      [0.08, 0.2, 0.32].forEach((y, k) => [-1.19, 1.19].forEach(q => {   // bed edged with stacked bamboo, pegged at the corners
        mesh(caneGeo(0.062, 2.55), bambooMat, group, 0, y, q).rotation.z = Math.PI / 2;
        mesh(caneGeo(0.062, 2.55), bambooMat, group, q, y + 0.015, 0).rotation.x = Math.PI / 2;
      }));
      [[-1.26, -1.26], [1.26, -1.26], [-1.26, 1.26], [1.26, 1.26]].forEach(([px, pz]) => { mesh(caneGeo(0.05, 0.56), bambooMat, group, px, 0.28, pz); lashing(0.065, cord, group, px, 0.36, pz).rotation.x = Math.PI / 2; });
      const wet = (bData.moisture || 0) >= 35 || bData.watered;
      mesh(softBox(2.3, 0.4, 2.3, 0.09, 0.02), new THREE.MeshLambertMaterial({ map: PS.tex.getSoilTexture(wet) }), group, 0, 0.21, 0).castShadow = false;
      if (bData.plantId && PS.DATA.PLANTS[bData.plantId]) {
        const p = PS.DATA.PLANTS[bData.plantId];
        const stage = bData.ready ? 3 : ((bData.growth || 0) >= 45 || bData.established ? 2 : 1);
        for (let px = -0.58; px <= 0.58; px += 0.58) {
          for (let pz = -0.58; pz <= 0.58; pz += 0.58) {
            if (stage === 1) {
              const sprout = new THREE.Group(), lm = new THREE.MeshLambertMaterial({ color: 0x7bc85e });
              [-1, 1].forEach(sd => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), lm); l.scale.set(1, 0.25, 0.55); l.position.set(sd * 0.06, 0.1, 0); l.rotation.z = sd * 0.4; sprout.add(l); });
              const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.1, 4), lm); stem.position.y = 0.05; sprout.add(stem);
              sprout.position.set(px, 0.43, pz); group.add(sprout);
            } else {
              const hex = /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#4a8f46', n = Math.round((px + 0.58) * 5 + (pz + 0.58) * 2);
              pole(V(px, 0.4, pz), V(px, stage === 2 ? 0.68 : 0.76, pz), 0.02, new THREE.MeshLambertMaterial({ color: 0x5a7a34 }), group, n + 2);
              leafMound(hex, group, px, stage === 2 ? 0.64 : 0.72, pz, stage === 2 ? 0.24 : 0.29, stage === 2 ? 0.2 : 0.26, n);
              if (stage === 3) {
                const fruit = makeFruit(p, Math.round((px + pz) * 10));
                if (p.id === 'banana' || p.tree3D) fruit.scale.set(0.45, 0.45, 0.45);
                const under = ['taro', 'sweet_potato', 'cassava', 'peanuts', 'ginger'].includes(p.id);   // the crop of these grows in the soil
                fruit.position.set(px + 0.2, under ? 0.43 : 1.0, pz + 0.2); group.add(fruit);
              }
            }
          }
        }
      }
    } else if (type === 'rain_collector') {
      const cord = new THREE.MeshLambertMaterial({ color: 0x8a6f45 });
      for (let i = 0; i < 40; i++) {   // staves leaning out, a cask that is wider at the top
        const a = i / 40 * Math.PI * 2, c = V(Math.cos(a), 0, Math.sin(a)), st = mesh(caneGeo(0.066, 1.22), bambooMat, group);
        st.position.set(c.x * 0.8, 0.6 + (i % 3) * 0.008, c.z * 0.8); st.quaternion.setFromUnitVectors(V(0, 1, 0), V(c.x * 0.27, 1.15, c.z * 0.27).normalize()); st.rotateY(i);
      }
      [[0.2, 0.76], [0.95, 0.93]].forEach(([y, r]) => [0, 0.035].forEach(dy => { mesh(new THREE.TorusGeometry(r, 0.022, 6, 40), cord, group, 0, y + dy, 0).rotation.x = Math.PI / 2; }));
      mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.06, 32), woodMat, group, 0, 0.09, 0);
      if ((bData.storedWater || 0) >= 0.5) {
        const hFill = 0.4 + Math.min(6, bData.storedWater) / 6 * 0.72;
        const wDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.66 + 0.26 * hFill / 1.15, 0.66 + 0.26 * hFill / 1.15, 0.04, 32), new THREE.MeshPhongMaterial({ color: 0x4bc3e8, shininess: 95 }));
        wDisc.position.y = hFill; group.add(wDisc);
      }
    } else if (type === 'fire_cover') {   // four tall posts, a pitched thatch roof well above the flames; as a kitchen hut: woven half-walls and a bench
      const H = 2.4, W = 1.35;
      [[-W, -W], [W, -W], [-W, W], [W, W]].forEach(([px, pz]) => { pole(V(px, 0, pz), V(px, H + 0.04, pz), 0.08, woodMat, group, px * 3 + pz * 5); });
      [[0, -W, 0], [0, W, 0]].forEach(([px, pz]) => { pole(V(px - W - 0.2, H, pz), V(px + W + 0.2, H, pz), 0.06, woodMat, group, pz * 7); });
      pole(V(-W - 0.3, H + 0.75, 0), V(W + 0.3, H + 0.75, 0), 0.06, woodMat, group, 11);
      [-1, 1].forEach(sd => {   // two roof slopes with an open gable for the smoke
        const x = W + 0.32, z = sd * (W + 0.38);
        thatch(V(-x, H - 0.02, z), V(x, H - 0.02, z), V(x, H + 0.8, sd * 0.03), V(-x, H + 0.8, sd * 0.03), group, sd + 4);
        [-W, W].forEach((px, i) => pole(V(px, H, sd * W), V(px, H + 0.75, 0), 0.04, woodMat, group, i + sd * 3 + 9));
      });
      if ((tier || 1) >= 2) {   // kitchen hut (kaz kwizin): woven half-walls on the windward sides, a bench and a shelf for pots
        const matM = new THREE.MeshLambertMaterial({ color: 0xb8a45a });
        [[0, -W, 0], [-W, 0, Math.PI / 2]].forEach(([px, pz, ry]) => { const wall = new THREE.Group(); wall.position.set(px, 0, pz); wall.rotation.y = ry; group.add(wall);
          for (let k = 0; k < 9; k++) {   // split bamboo woven in and out of upright stakes
            const pts = []; for (let i = 0; i <= 10; i++) pts.push(V(-W + 2 * W * i / 10, 0.08 + k * 0.125, ((i + k) % 2 ? 0.035 : -0.035)));
            const w = mesh(cached('weave' + (k % 2), () => tube(pts.map(q => V(q.x, 0, q.z)), 0.05, 0.05, 40, 5)), matM, wall, 0, 0.08 + k * 0.125, 0); w.scale.set(1, 1.25, 0.6);
          }
          for (let i = 0; i <= 5; i++) pole(V(-W + 2 * W * (i + 0.5) / 6.0, 0, 0), V(-W + 2 * W * (i + 0.5) / 6.0, 1.16, 0), 0.026, woodMat, wall, i + 33); });
        mesh(softBox(1.4, 0.08, 0.35, 0.035), woodMat, group, 0.2, 0.45, W - 0.3); [-0.4, 0.8].forEach((x, i) => pole(V(x, 0, W - 0.3), V(x, 0.42, W - 0.3), 0.05, woodMat, group, 44 + i));
        mesh(softBox(1.2, 0.06, 0.3, 0.025), woodMat, group, -W + 0.2, 1.4, 0.2).rotation.y = Math.PI / 2;
      }
    } else if (type === 'storage') {
      const cord = new THREE.MeshLambertMaterial({ color: 0xc9a66b });
      mesh(softBox(1.66, 0.1, 1.26, 0.045), woodMat, group, 0, 1.2, 0);
      for (let k = 0; k < 8; k++) [[1.54, 0.54], [1.54, -0.54]].forEach(([w, z]) => { mesh(caneGeo(0.062, w), bambooMat, group, 0, 1.31 + k * 0.118, z).rotation.z = Math.PI / 2; });
      for (let k = 0; k < 8; k++) [-0.74, 0.74].forEach(x => { mesh(caneGeo(0.062, 1.14), bambooMat, group, x, 1.33 + k * 0.118, 0).rotation.x = Math.PI / 2; });
      [[-0.76, -0.55], [0.76, -0.55], [-0.76, 0.55], [0.76, 0.55]].forEach(([px, pz], i) => {
        mesh(caneGeo(0.075, 2.25), bambooMat, group, px, 1.125, pz);
        [1.22, 2.16].forEach(y => { lashing(0.09, cord, group, px, y, pz).rotation.x = Math.PI / 2; });
      });
      const apex = V(0, 2.78, 0), C = [V(-1.15, 2.2, 0.95), V(1.15, 2.2, 0.95), V(1.15, 2.2, -0.95), V(-1.15, 2.2, -0.95)];
      C.forEach((c, i) => thatch(c, C[(i + 1) % 4], apex, apex, group, i + 20));
    } else if (type === 'drying_rack') {
      [-0.9, 0.9].forEach(px => {
        mesh(caneGeo(0.075, 1.8), bambooMat, group, px, 0.9, 0);
        [-1, 1].forEach(sd => pole(V(px, 0.75, 0), V(px, 0.02, sd * 0.45), 0.035, woodMat, group, sd + px * 3 + 5));
        lashing(0.09, new THREE.MeshLambertMaterial({ color: 0xc9a66b }), group, px, 1.65, 0).rotation.x = Math.PI / 2;
      });
      mesh(caneGeo(0.055, 2.1), bambooMat, group, 0, 1.65, 0).rotation.z = Math.PI / 2;
      if (bData.dryingItem) {
        for (let i = -0.5; i <= 0.5; i += 0.5) {
          const col = new THREE.MeshLambertMaterial({ color: bData.dryingHours <= 0 ? 0x874523 : 0xd98057 });
          const strip = mesh(cached('strip', () => { const g = softBox(0.2, 0.6, 0.06, 0.03, 0.02).clone(), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const y = p.getY(q); p.setX(q, p.getX(q) * (0.8 - y * 0.6) + Math.sin(y * 9) * 0.015); } g.computeVertexNormals(); return g; }), col, group, i, 1.33, 0);
          strip.rotation.y = i * 0.7;
        }
      }
    } else if (type === 'fish_trap') {
      const cane = new THREE.MeshLambertMaterial({ color: 0xb8a363 }), cord = new THREE.MeshLambertMaterial({ color: 0x7a6238 });
      const R = [[-0.8, 0.05], [-0.55, 0.3], [-0.15, 0.48], [0.35, 0.52], [0.62, 0.45]];   // along the trap, radius
      const trap = new THREE.Group(); trap.position.y = 0.52; trap.rotation.z = -0.02; group.add(trap);
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, at = (x, r) => V(x, Math.cos(a) * r, Math.sin(a) * r);
        mesh(tube(R.map(([x, r]) => at(x, r)), 0.014, 0.014, 16, 5), cane, trap);
        mesh(tube([at(0.62, 0.45), at(0.42, 0.28), at(0.18, 0.13)], 0.012, 0.009, 6, 4), cane, trap);   // the funnel mouth that lets fish in but not out
      }
      R.slice(1).concat([[0.18, 0.13], [-0.35, 0.4], [0.1, 0.51]]).forEach(([x, r]) => { mesh(new THREE.TorusGeometry(r, 0.016, 5, 36), cord, trap, x, 0, 0).rotation.y = Math.PI / 2; });
    } else if (type === 'well') {   // a ring of stones around the shaft, a wooden frame and a bucket on a rope
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, st = rockMesh(stoneMat, 0.2, i); st.position.set(Math.cos(a) * 0.7, 0.18, Math.sin(a) * 0.7); st.scale.set(0.25, 0.22, 0.2); group.add(st); }
      // the shaft: a low stone curb inside the ring, and the water surface a little down, lit like water (shiny, sky-tinted); an empty well shows wet mud
      const curb = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.36, 18, 1, true), new THREE.MeshLambertMaterial({ color: 0x5e584e, side: THREE.DoubleSide })); curb.position.y = 0.2; group.add(curb);
      const wet = (bData.storedWater || 0) >= 1;
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshPhongMaterial({ color: wet ? 0x3f7480 : 0x4a3b2a, specular: wet ? 0x9fc8d0 : 0x222222, shininess: wet ? 90 : 10 }));
      water.rotation.x = -Math.PI / 2; water.position.y = 0.14; group.add(water);
      [-1, 1].forEach(sd => { pole(V(sd * 0.85, 0, 0), V(sd * 0.85, 1.72, 0), 0.055, woodMat, group, sd + 90); });
      pole(V(-0.95, 1.65, 0), V(0.95, 1.65, 0), 0.04, woodMat, group, 93);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 4), new THREE.MeshLambertMaterial({ color: 0xc9a66b })); rope.position.y = 1.2; group.add(rope);
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 10), woodMat); bucket.position.y = 0.72; group.add(bucket);
    } else if (type === 'raft_log' || (type === 'raft' && bData.logs)) {   // three driftwood logs under two lashed cross-poles, a paddle on top
      const bleached = new THREE.MeshLambertMaterial({ map: driftTexture(), color: 0xc2b6a4 }), cord = new THREE.MeshLambertMaterial({ color: 0xc9a66b });
      [[-0.6, 0.05, 0.4], [0, -0.06, 2.1], [0.6, 0.04, 4.4]].forEach(([x, z, turn]) => mesh(raftLogGeo(), bleached, group, x, 0.28, z).rotation.set(Math.PI / 2, turn, 0));
      [-1.05, 1.05].forEach((z, k) => {   // each cord goes right round the log and over the cross-pole
        pole(V(-0.98, 0.58, z), V(0.98, 0.58, z), 0.05, woodMat, group, 21 + k);
        [-0.6, 0, 0.6].forEach(x => [-0.06, -0.02, 0.02, 0.06].forEach(d => { const c = lashing(0.32, cord, group, x, 0.315, z + d); c.scale.x = 0.94; }));
      });
      pole(V(0.1, 0.69, -1.3), V(0.5, 0.69, 0.75), 0.032, woodMat, group, 17);
      const blade = mesh(cached('blade', () => new THREE.SphereGeometry(1, 16, 8)), woodMat, group, 0.57, 0.69, 1.07); blade.scale.set(0.14, 0.02, 0.36); blade.rotation.y = 0.19;
    } else if (type === 'raft') {   // bamboo canes lashed side by side, two cross-bars, a paddle on top
      for (let i = 0; i < 11; i++) { mesh(caneGeo(0.078, 4.2), bambooMat, group, (i - 5) * 0.16, 0.12, ((i * 7) % 5 - 2) * 0.04).rotation.x = Math.PI / 2; }
      [-1.4, 0, 1.4].forEach(z => { mesh(caneGeo(0.052, 1.9), bambooMat, group, 0, 0.22, z).rotation.z = Math.PI / 2;
        for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 4, 8), new THREE.MeshLambertMaterial({ color: 0xc9a66b })); l.position.set(-0.7 + i * 0.46, 0.2, z); l.rotation.y = Math.PI / 2; group.add(l); } });
      pole(V(0.02, 0.31, -0.75), V(0.54, 0.31, 0.95), 0.032, woodMat, group, 17);
      const blade = mesh(cached('blade', () => new THREE.SphereGeometry(1, 16, 8)), woodMat, group, 0.64, 0.31, 1.27); blade.scale.set(0.14, 0.02, 0.36); blade.rotation.y = 0.3;
    } else if (type === 'canoe') {   // a log hollowed by fire and adze; then an outrigger; then a sail
      const st = bData.stage || 0, hull = new THREE.Group();
      // the log is hollowed step by step: a whole log, then a deeper and deeper shell
      const inside = woodMat.clone(); inside.side = THREE.DoubleSide;
      mesh(hullGeo(st >= 3 ? 1 : 0), inside, hull);
      if (st >= 1 && st < 3) {   // the groove: charred by embers, or pale where the axe has cut
        const char = mesh(cached('char', () => new THREE.SphereGeometry(1, 18, 10)), new THREE.MeshLambertMaterial({ color: bData.groove === 'hewn' ? 0xd9b27c : 0x1e1a16 }), hull, 0, 0.815, 0); char.scale.set(0.2, 0.04, 1.1 * st);
      }
      if (st >= 4) {   // outrigger: two bamboo booms and a float
        [-1.2, 1.2].forEach(z => { mesh(caneGeo(0.048, 2.6), bambooMat, hull, 1.2, 0.78, z).rotation.z = Math.PI / 2; pole(V(2.4, 0.3, z), V(2.4, 0.76, z), 0.035, woodMat, hull, z * 3); });
        mesh(caneGeo(0.12, 3.4), bambooMat, hull, 2.4, 0.25, 0).rotation.x = Math.PI / 2;
      }
      if (st >= 5) {   // mast and a triangular sail of the old sailcloth
        mesh(caneGeo(0.056, 4.2), bambooMat, hull, 0, 2.5, 0.8);
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 3.6); sh.lineTo(-2.4, 0.2); sh.lineTo(0, 0);
        const bellied = cached('sail', () => {   // the cloth bellies out with the wind
          const g = new THREE.PlaneGeometry(1, 1, 14, 18), p = g.attributes.position;
          for (let q = 0; q < p.count; q++) { const u = p.getX(q) + 0.5, t = p.getY(q) + 0.5, w = 2.4 * (1 - t) + 0.02; p.setXYZ(q, -u * w, t * 3.6 + u * (1 - t) * 0.2, Math.sin(u * Math.PI) * Math.sin(t * Math.PI) * 0.3); }
          g.computeVertexNormals(); return g;
        });
        const sail = mesh(bellied, new THREE.MeshLambertMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide }), hull, 0, 0.8, 0.8); sail.rotation.y = Math.PI / 2;
        pole(V(0, 0.82, 0.8), V(0, 1.0, 3.2), 0.035, woodMat, hull, 25);
      }
      group.add(hull);
    } else if (type === 'rodent_snare') {
      const cord = new THREE.MeshLambertMaterial({ color: 0xd9cc98 });
      mesh(tube([V(-0.45, 0, 0), V(-0.42, 0.7, 0), V(-0.18, 1.05, 0), V(0.18, 1.0, 0)], 0.05, 0.02, 20, 8), woodMat, group);   // a sapling bent over as the spring
      mesh(tube([V(0.18, 1.0, 0), V(0.24, 0.6, 0.01), V(0.3, 0.3, 0)], 0.008, 0.008, 8, 5), cord, group);
      mesh(new THREE.TorusGeometry(0.2, 0.01, 6, 32), cord, group, 0.3, 0.12, 0).rotation.y = Math.PI / 2 - 0.3;
      [-0.22, 0.22].forEach((z, i) => pole(V(0.3, 0, z), V(0.3, 0.3, z * 0.9), 0.022, woodMat, group, 80 + i));
      pole(V(0.3, 0.28, -0.24), V(0.3, 0.28, 0.24), 0.018, woodMat, group, 83);
    } else if (type === 'pest_border') {
      const M = PS.models, R = seeded(77), leafy = new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture('#4f8a3a') });
      for (let i = 0; i < 12; i++) {   // marigold, chili and lemongrass in turn
        const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 1.15, z = Math.sin(a) * 1.15, kind = i % 3;
        if (kind < 2) {
          leafMound('#4f8a3a', group, x, 0.17, z, 0.2, 0.18, i);
          for (let k = 0; k < 7; k++) {
            const t = k * 2.4 + i, rr = k ? 0.13 : 0, p = V(x + Math.cos(t) * rr, 0.36 - rr * 0.5, z + Math.sin(t) * rr);
            if (kind === 0) { const h = mesh(cached('pom', () => M.bumpy(0.05, 1, 0.7, 40, 0.22)), getPileMat(k % 2 ? '#f5a224' : '#f2c62e'), group, p.x, p.y, p.z); h.rotation.y = k; }
            else mesh(cached('pod', () => tube([V(0, 0, 0), V(0.006, -0.04, 0), V(0.03, -0.085, 0)], 0.018, 0.002, 8, 7)), getPileMat('#d42a1f'), group, p.x * 1.04 - x * 0.04, p.y - 0.02, p.z * 1.04 - z * 0.04).rotation.y = t;
          }
        } else for (let k = 0; k < 22; k++) {
          const t = R() * 6.28, lean = 0.1 + R() * 0.3, h = 0.32 + R() * 0.3;
          mesh(tube([V(x, 0, z), V(x + Math.cos(t) * lean * 0.4, h * 0.8, z + Math.sin(t) * lean * 0.4), V(x + Math.cos(t) * lean, h * (0.75 + R() * 0.3), z + Math.sin(t) * lean)], 0.012, 0.002, 6, 3), getPileMat(k % 2 ? '#86cc6a' : '#6faa52'), group);
        }
      }
    }
    return group;
  }

  return {
    HUT_SITE_OFFSET, pileGeo, pileMats, fireFlames, getPileGeo, getPileMat, pileTokenKind, createStructureMeshGroup
  };
})();
