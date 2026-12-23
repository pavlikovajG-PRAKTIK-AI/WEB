/* Thera: the town as a dense Aegean village. Houses share walls, the lanes are 2-3 m wide and jog, small squares
   and courtyards open between them. The real excavated plan is only partly known, so the layout is invented;
   narrow paved lanes, flat roofs, stone, clay and timber, ashlar on the finer houses follow the excavations.
   plan() is pure geometry (collisions, paving, map); build() makes the meshes, merged by square blocks of ground. */
window.TH = window.TH || {};
TH.town = (function () {
  const BOUNDS = { x0: -180, z0: 96, w: 320, d: 200 };   // the area covered by the paving texture
  // open ground that no ordinary house may take: [x0, x1, z0, z1]
  const SQUARES = [[-29.5, -11, 211, 237.5], [21.5, 41, 177.5, 188], [-123.5, -108, 197.5, 209]];
  const STREETS = [[-41.5, -38.5, 100, 292], [-41, 106, 184.8, 187.8], [-115.5, -112.6, 206, 230], [-24.6, -21.2, 235, 266], [-32.4, -29.4, 119, 160], [-41, -28, 210, 213.2]];
  const XS = [-153, -136, -119, -101, -85, -67, -53, -40, -26, -8, 8, 24, 40, 53, 70, 86, 103];
  const ZS = [118, 132, 147, 165, 186.3, 200, 215, 231, 247, 262, 277];
  const inCore = (x, z, hash) => Math.pow((x + 28) / 128, 2) + Math.pow((z - 196) / 82, 2) < 1 + 0.6 * (hash(Math.floor(x / 19), Math.floor(z / 17)) - 0.55);

  function plan(named, H, hash) {
    const houses = [], courts = [], paved = SQUARES.concat(STREETS).map(r => r.slice());
    const reserved = SQUARES.concat(STREETS);
    named.forEach(b => {
      const r = [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2];
      reserved.push([r[0] - 2, r[1] + 2, r[2] - 2, r[3] + 4.2]);
      paved.push([r[0] - 2, r[1] + 2, r[2] - 2, r[3] + 4.2]);
    });
    // the part of rectangle r that stays outside the reserved rectangle q (the biggest of the four cuts)
    const clip = (r, q) => {
      if (r[1] <= q[0] || r[0] >= q[1] || r[3] <= q[2] || r[2] >= q[3]) return r;
      const c = [[r[0], Math.min(r[1], q[0]), r[2], r[3]], [Math.max(r[0], q[1]), r[1], r[2], r[3]], [r[0], r[1], r[2], Math.min(r[3], q[2])], [r[0], r[1], Math.max(r[2], q[3]), r[3]]];
      const size = a => (a[1] - a[0] < 3.4 || a[3] - a[2] < 3.4) ? 0 : (a[1] - a[0]) * (a[3] - a[2]);
      c.sort((a, b) => size(b) - size(a)); return size(c[0]) ? c[0] : null;
    };
    const jog = (i, j, main) => main ? 0 : (hash(i * 7 + 1, j * 13 + 5) - 0.5) * 3.4;
    for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
      const wx = k => XS[k] === -40 ? 1.5 : 0.95 + 0.3 * hash(k, j + 40), wz = k => ZS[k] === 186.3 ? 1.5 : 0.95 + 0.3 * hash(i + 60, k);
      const x0 = XS[i] + jog(i, j, XS[i] === -40) + wx(i), x1 = XS[i + 1] + jog(i + 1, j, XS[i + 1] === -40) - wx(i + 1);
      const z0 = ZS[j] + jog(j + 30, i, ZS[j] === 186.3) + wz(j), z1 = ZS[j + 1] + jog(j + 31, i, ZS[j + 1] === 186.3) - wz(j + 1);
      if (!inCore((x0 + x1) / 2, (z0 + z1) / 2, hash) || H((x0 + x1) / 2, (z0 + z1) / 2) < 2.5) continue;
      paved.push([x0 - 2.6, x1 + 2.6, z0 - 2.6, z1 + 2.6]);
      // cut the block into houses that touch each other
      const cells = [], cut = (r, depth) => {
        const w = r[1] - r[0], d = r[3] - r[2];
        if (depth > 3 || (w < 9.6 && d < 9.6) || (depth > 1 && w < 11.5 && d < 11.5 && hash(r[0], r[2]) < 0.5)) { cells.push(r); return; }
        const t = 0.4 + 0.2 * hash(r[2] + depth, r[0]);
        if (w > d) { const m = r[0] + w * t; cut([r[0], m, r[2], r[3]], depth + 1); cut([m, r[1], r[2], r[3]], depth + 1); }
        else { const m = r[2] + d * t; cut([r[0], r[1], r[2], m], depth + 1); cut([r[0], r[1], m, r[3]], depth + 1); }
      };
      cut([x0, x1, z0, z1], 0);
      cells.forEach(c => {
        const q = c.slice(), set = (k, edge, dir) => { if (Math.abs(q[k] - edge) < 0.01) { const h = hash(q[0] + k, q[2]); q[k] += dir * (h < 0.45 ? 0 : (h - 0.45) * 1.25); } };
        set(0, x0, 1); set(1, x1, -1); set(2, z0, 1); set(3, z1, -1);   // fronts step in and out
        let r = q; for (const s of reserved) { r = clip(r, s); if (!r) break; }
        if (!r) return;
        const w = r[1] - r[0], d = r[3] - r[2], x = (r[0] + r[1]) / 2, z = (r[2] + r[3]) / 2, h = hash(x * 1.3, z * 0.7);
        if (w < 3.4 || d < 3.4) return;
        if (h < 0.12 && w > 4.5 && d > 4.5) { courts.push({ x, z, w, d }); return; }
        const f = h < 0.3 ? 1 : h > 0.84 && w > 6 ? 3 : 2;
        houses.push({ x, z, w, d, f, ashlar: f === 3 && hash(x + 1, z) < 0.5 });
      });
    }
    return { houses, courts, paved };
  }

  /** A texture over the town: red = paved, green = how close a wall stands (contact shadow). */
  function pavingTexture(P, all) {
    const S = 2, W = BOUNDS.w * S, D = BOUNDS.d * S, cv = document.createElement('canvas'); cv.width = W; cv.height = D;
    const c = cv.getContext('2d'), rect = (r, grow) => c.fillRect((r[0] - grow - BOUNDS.x0) * S, (r[2] - grow - BOUNDS.z0) * S, (r[1] - r[0] + 2 * grow) * S, (r[3] - r[2] + 2 * grow) * S);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, D); c.fillStyle = '#f00'; c.filter = 'blur(1.5px)'; P.paved.forEach(r => rect(r, 0));
    c.globalCompositeOperation = 'lighter'; c.fillStyle = '#0f0'; c.filter = 'blur(2px)';
    const g = document.createElement('canvas'); g.width = W; g.height = D; const o = g.getContext('2d'); o.fillStyle = '#0f0';
    all.forEach(b => o.fillRect((b.x - b.w / 2 - 0.25 - BOUNDS.x0) * S, (b.z - b.d / 2 - 0.25 - BOUNDS.z0) * S, (b.w + 0.5) * S, (b.d + 0.5) * S));
    c.drawImage(g, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return t;
  }

  return { BOUNDS, SQUARES, STREETS, plan, pavingTexture };
})();
