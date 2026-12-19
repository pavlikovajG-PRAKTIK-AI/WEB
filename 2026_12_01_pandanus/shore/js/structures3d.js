/* ============================================================================
   js/structures3d.js — 3D models of everything the player builds, and of ground piles
   ============================================================================ */
window.PS = window.PS || {};

PS.structures3d = (function () {
  const { rockGeo, rockMesh, blobGeo, frondGeo, makeFruit } = PS.models;

  const HUT_SITE_OFFSET = 4.8;   // older saves built the hut this far to the right of the Lean-To (local x)
  const pileGeo = {}, pileMats = {};
  const fireFlames = [];

  function getPileGeo(kind) {
    if (pileGeo[kind]) return pileGeo[kind];
    let g;
    if (kind === 'mound') g = new THREE.SphereGeometry(0.66, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    else if (kind === 'log') g = new THREE.CylinderGeometry(0.075, 0.085, 0.62, 6);
    else if (kind === 'timber') g = new THREE.CylinderGeometry(0.15, 0.17, 1.3, 8);
    else if (kind === 'cane') g = new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6);
    else if (kind === 'stone') { g = rockGeo(3).clone(); g.scale(0.14, 0.14, 0.14); }
    else if (kind === 'frond') { g = new THREE.SphereGeometry(1, 10, 6); g.scale(0.12, 0.035, 0.34); }
    else if (kind === 'coil') g = new THREE.TorusGeometry(0.1, 0.038, 6, 12);
    else if (kind === 'cup') g = new THREE.CylinderGeometry(0.075, 0.07, 0.2, 8);
    else if (kind === 'box') g = new THREE.BoxGeometry(0.18, 0.09, 0.13);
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
    if (id === 'log') return 'timber';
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

  function createStructureMeshGroup(type, bData = {}) {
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
      pts.forEach(([x, z]) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 5), stakeMat); st.position.set(x, 0.3, z); group.add(st); });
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
      const bare = new THREE.Mesh(new THREE.CircleGeometry(1.45, 28), new THREE.MeshLambertMaterial({ color: 0x7a6a52 })); bare.rotation.x = -Math.PI / 2; bare.position.y = 0.025; bare.receiveShadow = true; group.add(bare);
      const ash = new THREE.Mesh(new THREE.CircleGeometry(0.56, 24), new THREE.MeshLambertMaterial({ color: 0x3a3532 })); ash.rotation.x = -Math.PI / 2; ash.position.y = 0.035; group.add(ash);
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
        const base = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.5, 3.7), stoneMat);
        base.position.y = 0.2; base.castShadow = true; base.receiveShadow = true; parent.add(base);
        if (stage >= 2) {
          const clayMat = new THREE.MeshLambertMaterial({ color: bData.plastered ? 0xd2b088 : 0xb88358 });
          [[0, -1.5, 3.2, 0.2], [-1.5, 0, 0.2, 3.2], [1.5, 0, 0.2, 3.2]].forEach(([px, pz, w, d]) => {
            const wl = new THREE.Mesh(new THREE.BoxGeometry(w, 1.9, d), clayMat); wl.position.set(px, 1.4, pz); wl.castShadow = true; wl.receiveShadow = true; parent.add(wl);
          });
          [-1.05, 1.05].forEach(px => {   // front wall either side of the doorway
            const wl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.2), clayMat); wl.position.set(px, 1.4, 1.5); wl.castShadow = true; parent.add(wl);
          });
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.4, 0.2), clayMat); lintel.position.set(0, 2.15, 1.5); parent.add(lintel);
          [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(([px, pz]) => {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.0, 0.22), woodMat); post.position.set(px, 1.45, pz); post.castShadow = true; parent.add(post);
          });
          const beam = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.18, 0.2), woodMat); beam.position.set(0, 2.38, 1.62); parent.add(beam);
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.7), new THREE.MeshLambertMaterial({ color: 0x2a2620 }));
          win.position.set(1.61, 1.6, 0); parent.add(win);
        }
        if (stage >= 3) {
          const roof = new THREE.Mesh(new THREE.ConeGeometry(3.25, 1.7, 4, 1, true), bambooMat);
          roof.position.y = 3.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true; parent.add(roof);
          const roofIn = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.68, 4, 1, true), new THREE.MeshLambertMaterial({ color: 0x8a7a4a, side: THREE.BackSide }));
          roofIn.position.y = 3.19; roofIn.rotation.y = Math.PI / 4; parent.add(roofIn);
        }
        if (stage >= 4) {   // bamboo canes side by side, two cordage lashings
          const caneGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6);
          for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(caneGeo, bambooMat); c.position.set(-0.4 + k * 0.1, 1.2, 1.62); parent.add(c); }
          const ropeMat = new THREE.MeshLambertMaterial({ color: 0xc9a66b });
          [0.75, 1.6].forEach(y => { const r = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.12), ropeMat); r.position.set(0, y, 1.64); parent.add(r); });
        }
      };
      if (isHut) addHut(bData.hutBuiltStage != null ? bData.hutBuiltStage : 4, group);
      if (isHut && bData.bed) {   // bamboo frame against the left wall, a thick layer of leaves on top
        const frameMat = new THREE.MeshLambertMaterial({ color: 0xc8b46a }), leafMat = new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture('#5f8a3a') });
        for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), frameMat); c.rotation.x = Math.PI / 2; c.position.set(-1.2 + k * 0.11, 0.72, -0.35); group.add(c); }
        [[-1.22, -1.2], [-0.5, -1.2], [-1.22, 0.5], [-0.5, 0.5]].forEach(([px, pz]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), frameMat); l.position.set(px, 0.57, pz); group.add(l); });
        const mat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 1.8), leafMat); mat.position.set(-0.86, 0.82, -0.35); mat.castShadow = true; group.add(mat);
      }
      if (!isHut) {   // lean-to: two forked posts and a ridge pole, branches sloping to the ground, covered with banana leaves
        [-1.35, 1.35].forEach(px => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.95, 6), branchMat);
          post.position.set(px, 0.97, 1.0); post.castShadow = true; group.add(post);
        });
        const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.1, 6), branchMat);
        ridge.rotation.z = Math.PI / 2; ridge.position.set(0, 1.9, 1.0); group.add(ridge);
        const slope = Math.atan2(1.9, 2.4), len = Math.hypot(1.9, 2.4);
        for (let k = -3; k <= 3; k++) {
          const br = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, len, 5), branchMat);
          br.position.set(k * 0.45, 0.95, -0.2); br.rotation.x = Math.PI / 2 - slope; group.add(br);   // from the ridge pole down to the ground at the back
        }
        const leafMat = new THREE.MeshLambertMaterial({ map: PS.tex.getBananaLeafTexture(), alphaTest: 0.4, side: THREE.DoubleSide });
        for (let k = 0; k < 7; k++) for (let r = 0; r < 2; r++) {
          const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.7), leafMat);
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
          const crown = new THREE.Mesh(blobGeo(), new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(leafHex) }));
          crown.scale.set(0.3 * stage + 0.1, 0.26 * stage + 0.1, 0.3 * stage + 0.1); crown.position.y = H; crown.castShadow = true; group.add(crown);
        }
        if (stage === 3) {
          for (let k = 0; k < 3; k++) {
            const fr = makeFruit(p, k); fr.scale.multiplyScalar(0.5); fr.position.set(Math.cos(k * 2.1) * 0.35, H - 0.25, Math.sin(k * 2.1) * 0.35); group.add(fr);
          }
        }
      }
    } else if (type === 'compost') {
      [[0, -0.75, 1.6, 0.12], [0, 0.75, 1.6, 0.12], [-0.75, 0, 0.12, 1.6], [0.75, 0, 0.12, 1.6]].forEach(([px, pz, w, d]) => {
        for (let k = 0; k < 3; k++) { const lg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), woodMat); lg.position.set(px, 0.08 + k * 0.14, pz); lg.castShadow = true; group.add(lg); }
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
        const leafM = new THREE.MeshLambertMaterial({ color: 0x6f8f3a, side: THREE.DoubleSide });
        [[1.45, 0.75, 1.2, 0], [1.45, -0.75, 1.2, 0], [2.05, 0, 1.5, Math.PI / 2]].forEach(([x, z, w, ry]) => { const sc = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5), leafM); sc.position.set(x, 0.75, z); sc.rotation.y = ry; sc.castShadow = true; group.add(sc); });
      }
    } else if (type === 'oven') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.45, 12), stoneMat); base.position.y = 0.22; base.castShadow = true; base.receiveShadow = true; group.add(base);
      const ovenMat = new THREE.MeshLambertMaterial({ color: 0xa27a5a });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), ovenMat); dome.position.y = 0.45; dome.castShadow = true; group.add(dome);
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12, 0, Math.PI), new THREE.MeshLambertMaterial({ color: 0x1e1410 }));
      mouth.position.set(0, 0.47, 0.885); group.add(mouth);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.35, 8), ovenMat); chimney.position.set(0, 1.42, -0.25); group.add(chimney);
    } else if (type === 'garden') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.36, 2.5), bambooMat);
      frame.position.y = 0.18; frame.castShadow = true; frame.receiveShadow = true; group.add(frame);
      const wet = (bData.moisture || 0) >= 35 || bData.watered;
      const soil = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.42, 2.26), new THREE.MeshLambertMaterial({ map: PS.tex.getSoilTexture(wet) }));
      soil.position.y = 0.22; soil.receiveShadow = true; group.add(soil);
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
            } else if (stage === 2) {
              const bush = new THREE.Mesh(blobGeo(), new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(/^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#4a8f46') })); bush.scale.setScalar(0.26);
              bush.position.set(px, 0.70, pz); bush.castShadow = true; group.add(bush);
            } else {
              const bush = new THREE.Mesh(blobGeo(), new THREE.MeshLambertMaterial({ map: PS.tex.getFoliageTexture(/^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#4a8f46') })); bush.scale.setScalar(0.3);
              bush.position.set(px, 0.74, pz); bush.castShadow = true; group.add(bush);
              const fruit = makeFruit(p, Math.round((px + pz) * 10));
              if (p.id === 'banana' || p.tree3D) fruit.scale.set(0.45, 0.45, 0.45);
              fruit.position.set(px + 0.11, 1.0, pz); group.add(fruit);
            }
          }
        }
      }
    } else if (type === 'rain_collector') {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.65, 1.15, 8), bambooMat);
      basin.position.y = 0.58; basin.castShadow = true; group.add(basin);
      if ((bData.storedWater || 0) >= 0.5) {
        const hFill = 0.4 + Math.min(6, bData.storedWater) / 6 * 0.72;
        const wDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.08, 8), new THREE.MeshPhongMaterial({ color: 0x4bc3e8, shininess: 95 }));
        wDisc.position.y = hFill; group.add(wDisc);
      }
    } else if (type === 'fire_cover') {   // four tall posts, a pitched thatch roof well above the flames; as a kitchen hut: woven half-walls and a bench
      const H = 2.4, W = 1.35;
      [[-W, -W], [W, -W], [-W, W], [W, W]].forEach(([px, pz]) => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, H, 6), woodMat); post.position.set(px, H / 2, pz); post.castShadow = true; group.add(post); });
      [[0, -W, 0], [0, W, 0]].forEach(([px, pz]) => { const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 0.3, 0.1, 0.1), woodMat); beam.position.set(px, H, pz); group.add(beam); });
      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2 * W + 0.6, 6), woodMat); ridge.rotation.z = Math.PI / 2; ridge.position.y = H + 0.75; group.add(ridge);
      [-1, 1].forEach(sd => {   // two roof slopes with an open gable for the smoke
        const slope = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 0.6, Math.hypot(W + 0.35, 0.8)), thatchMat); slope.material = thatchMat;
        slope.position.set(0, H + 0.38, sd * (W + 0.35) / 2); slope.rotation.order = 'YXZ'; slope.rotation.x = -Math.PI / 2 + sd * Math.atan2(0.8, W + 0.35); slope.castShadow = true;
        slope.material.side = THREE.DoubleSide; group.add(slope);
      });
      if ((tier || 1) >= 2) {   // kitchen hut (kaz kwizin): woven half-walls on the windward sides, a bench and a shelf for pots
        const matM = new THREE.MeshLambertMaterial({ color: 0xb8a45a });
        [[0, -W, 0], [-W, 0, Math.PI / 2]].forEach(([px, pz, ry]) => { const wall = new THREE.Mesh(new THREE.BoxGeometry(2 * W, 1.1, 0.06), matM); wall.position.set(px, 0.55, pz); wall.rotation.y = ry; wall.castShadow = true; group.add(wall); });
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), woodMat); bench.position.set(0.2, 0.45, W - 0.3); group.add(bench);
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.3), woodMat); shelf.position.set(-W + 0.2, 1.4, 0.2); shelf.rotation.y = Math.PI / 2; group.add(shelf);
      }
    } else if (type === 'storage') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 1.2), woodMat);
      box.position.y = 1.65; box.castShadow = true; group.add(box);
      const lid = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.45, 4), thatchMat);
      lid.position.y = 2.34; lid.rotation.y = Math.PI / 4; group.add(lid);
      [[-0.58, -0.42], [0.58, -0.42], [-0.58, 0.42], [0.58, 0.42]].forEach(([px, pz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 5), bambooMat);
        leg.position.set(px, 0.68, pz); leg.castShadow = true; group.add(leg);
      });
    } else if (type === 'drying_rack') {
      [-0.9, 0.9].forEach(px => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 6), bambooMat);
        post.position.set(px, 0.9, 0); post.castShadow = true; group.add(post);
      });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 6), bambooMat);
      bar.rotation.z = Math.PI / 2; bar.position.y = 1.65; group.add(bar);
      if (bData.dryingItem) {
        for (let i = -0.5; i <= 0.5; i += 0.5) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.08), new THREE.MeshLambertMaterial({ color: bData.dryingHours <= 0 ? 0x874523 : 0xd98057 }));
          strip.position.set(i, 1.32, 0); group.add(strip);
        }
      }
    } else if (type === 'fish_trap') {
      const trap = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.3, 8), new THREE.MeshLambertMaterial({ color: 0xb8a363, wireframe: true }));
      trap.rotation.z = Math.PI / 2; trap.position.y = 0.42; group.add(trap);
    } else if (type === 'well') {   // a ring of stones around the shaft, a wooden frame and a bucket on a rope
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, st = rockMesh(stoneMat, 0.2, i); st.position.set(Math.cos(a) * 0.7, 0.18, Math.sin(a) * 0.7); st.scale.set(0.25, 0.22, 0.2); group.add(st); }
      // the shaft: a low stone curb inside the ring, and the water surface a little down, lit like water (shiny, sky-tinted); an empty well shows wet mud
      const curb = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.36, 18, 1, true), new THREE.MeshLambertMaterial({ color: 0x5e584e, side: THREE.DoubleSide })); curb.position.y = 0.2; group.add(curb);
      const wet = (bData.storedWater || 0) >= 1;
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshPhongMaterial({ color: wet ? 0x3f7480 : 0x4a3b2a, specular: wet ? 0x9fc8d0 : 0x222222, shininess: wet ? 90 : 10 }));
      water.rotation.x = -Math.PI / 2; water.position.y = 0.14; group.add(water);
      [-1, 1].forEach(sd => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.7, 6), woodMat); post.position.set(sd * 0.85, 0.85, 0); group.add(post); });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), woodMat); bar.rotation.z = Math.PI / 2; bar.position.y = 1.65; group.add(bar);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 4), new THREE.MeshLambertMaterial({ color: 0xc9a66b })); rope.position.y = 1.2; group.add(rope);
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 10), woodMat); bucket.position.y = 0.72; group.add(bucket);
    } else if (type === 'raft') {   // bamboo canes lashed side by side, two cross-bars, a paddle on top
      for (let i = 0; i < 11; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 4.2, 8), bambooMat); c.rotation.x = Math.PI / 2; c.position.set((i - 5) * 0.16, 0.12, 0); c.castShadow = true; group.add(c); }
      [-1.4, 0, 1.4].forEach(z => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), bambooMat); c.rotation.z = Math.PI / 2; c.position.set(0, 0.22, z); group.add(c);
        for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 4, 8), new THREE.MeshLambertMaterial({ color: 0xc9a66b })); l.position.set(-0.7 + i * 0.46, 0.2, z); l.rotation.y = Math.PI / 2; group.add(l); } });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 2.0), woodMat); pad.position.set(0.3, 0.3, 0.2); pad.rotation.y = 0.3; group.add(pad);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.5), woodMat); blade.position.set(0.58, 0.3, 1.1); blade.rotation.y = 0.3; group.add(blade);
    } else if (type === 'canoe') {   // a log hollowed by fire and adze; then an outrigger; then a sail
      const st = bData.stage || 0, hull = new THREE.Group();
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 5.2, 14, 1, false, st >= 3 ? Math.PI * 1.15 : 0, st >= 3 ? Math.PI * 1.7 : Math.PI * 2), woodMat);   // hollowed: the open side faces up
      log.material.side = THREE.DoubleSide; log.rotation.x = Math.PI / 2; log.position.y = 0.42; log.castShadow = true; hull.add(log);
      [-1, 1].forEach(sd => { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 14), woodMat); tip.rotation.x = sd * Math.PI / 2; tip.position.set(0, 0.42, sd * 3.05); hull.add(tip); });
      if (st >= 1 && st < 3) { const char = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 3.2 * st / 2), new THREE.MeshLambertMaterial({ color: 0x1e1a16 })); char.position.y = 0.84; hull.add(char); }   // charred groove
      if (st >= 3) { const inside = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 4.6), new THREE.MeshLambertMaterial({ color: 0x6a4a2a })); inside.position.y = 0.2; hull.add(inside); }
      if (st >= 4) {   // outrigger: two bamboo booms and a float
        [-1.2, 1.2].forEach(z => { const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.6, 6), bambooMat); bm.rotation.z = Math.PI / 2; bm.position.set(1.2, 0.78, z); hull.add(bm); });
        const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 8), bambooMat); fl.rotation.x = Math.PI / 2; fl.position.set(2.4, 0.25, 0); hull.add(fl);
      }
      if (st >= 5) {   // mast and a triangular sail of the old sailcloth
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.2, 6), bambooMat); mast.position.set(0, 2.5, 0.8); hull.add(mast);
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 3.6); sh.lineTo(-2.4, 0.2); sh.lineTo(0, 0);
        const sail = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide })); sail.position.set(0, 0.8, 0.8); sail.rotation.y = Math.PI / 2; hull.add(sail);
      }
      group.add(hull);
    } else if (type === 'rodent_snare') {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 5), woodMat);
      stake.position.y = 0.55; group.add(stake);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 12), new THREE.MeshLambertMaterial({ color: 0xd9cc98 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; group.add(ring);
    } else if (type === 'pest_border') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), new THREE.MeshLambertMaterial({ color: i % 3 === 0 ? 0xf5a224 : (i % 3 === 1 ? 0xe8382c : 0x86cc6a) }));
        fl.position.set(Math.cos(a) * 1.15, 0.30, Math.sin(a) * 1.15); group.add(fl);
      }
    }
    return group;
  }

  return {
    HUT_SITE_OFFSET, pileGeo, pileMats, fireFlames, getPileGeo, getPileMat, pileTokenKind, createStructureMeshGroup
  };
})();
