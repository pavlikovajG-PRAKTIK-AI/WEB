/* Thera: meshes of the town. Everything is written straight into a few buffers per square of ground, so that
   several hundred houses cost only a few dozen draw calls. The dressing of the lanes (pergolas, cloth, pots)
   and the damage to particular houses are invented. */
window.TH = window.TH || {};
TH.houses = (function () {
  const CHUNK = 38, TAU = Math.PI * 2;
  // lime and clay plasters in the warm tones of an Aegean village
  const PLASTER = ['#eadcbd', '#e2c89c', '#f0e6d0', '#d7ac7e', '#dcc3a0', '#c9a47c', '#e8d3b0', '#d99f7c', '#efe2c6', '#cbb08a'];
  const WOOD = ['#7a5636', '#6a4a30', '#8a6442', '#5e4634'], TUFF = '#f2ead6', DARK = '#1d130e';
  const CLOTH = ['#e8a81e', '#a8382a', '#efe7d4', '#35557d', '#7a3658', '#c96f3a', '#f3edda'];

  class Buf {
    constructor() { this.p = []; this.n = []; this.c = []; this.h = []; }
    v(p, n, c, h) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c.r, c.g, c.b); this.h.push(h ? h[0] : 0, h ? h[1] : 0); }
    tri(a, b, c, col, h) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1, n = [x / l, y / l, z / l];
      this.v(a, n, col, h); this.v(b, n, col, h); this.v(c, n, col, h);
    }
    quad(a, b, c, d, col, h) { this.tri(a, b, c, col, h); this.tri(a, c, d, col, h); }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(this.h, 2));
      g.computeBoundingSphere(); return g;
    }
  }
  const colCache = {};
  const C = s => colCache[s] || (colCache[s] = new THREE.Color(s));

  /** A box standing on y, turned by ry about its own centre, leaning by rz. */
  function box(B, x, y, z, sx, sy, sz, col, ry, rz) {
    const c = C(col), cr = Math.cos(ry || 0), sr = Math.sin(ry || 0), cz = Math.cos(rz || 0), sn = Math.sin(rz || 0), P = [];
    for (let i = 0; i < 8; i++) {
      let px = (i & 1 ? 0.5 : -0.5) * sx, py = (i & 2 ? sy : 0); const pz = (i & 4 ? 0.5 : -0.5) * sz;
      const rx = px * cz - py * sn; py = px * sn + py * cz; px = rx;
      P.push([x + px * cr + pz * sr, y + py, z - px * sr + pz * cr]);
    }
    for (const [a, b, d, e] of [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]]) B.quad(P[a], P[b], P[d], P[e], c);
  }
  /** A straight stick from a to b. */
  function beam(B, a, b, r, col) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new THREE.Vector3(0, 1, 0).cross(d);
    if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); const t = d.clone().cross(s), c = C(col), ring = p => [0, 1, 2, 3, 4].map(i => { const k = i / 5 * TAU, u = Math.cos(k) * r, v = Math.sin(k) * r; return [p[0] + s.x * u + t.x * v, p[1] + s.y * u + t.y * v, p[2] + s.z * u + t.z * v]; });
    const A = ring(a), Z = ring(b); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; B.quad(A[i], A[j], Z[j], Z[i], c); }
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), N3 = new THREE.Matrix3();
  /** Copy a ready-made coloured geometry into a buffer. */
  function stamp(B, g, x, y, z, ry, sx, sy, sz, rx, rz) {
    M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1)); N3.getNormalMatrix(M);
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i).applyMatrix4(M); B.p.push(V.x, V.y, V.z); V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); B.n.push(V.x, V.y, V.z);
      B.c.push(c.getX(i), c.getY(i), c.getZ(i)); B.h.push(0, 0);
    }
  }

  // ----- outlines -----
  /** Rounded rectangle, starting in the south-west and going so that the outside is to the left of the walk. */
  function outline(x, z, w, d, r, step) {
    const pts = [], hw = w / 2, hd = d / 2, corners = [[hw - r, hd - r, 0], [hw - r, -hd + r, 1], [-hw + r, -hd + r, 2], [-hw + r, hd - r, 3]];
    let prev = [x - hw + r, z + hd];
    corners.forEach(([cx, cz, k]) => {
      const a0 = Math.PI / 2 - k * Math.PI / 2, first = [x + cx + Math.cos(a0) * r, z + cz + Math.sin(a0) * r];
      if (step) { const n = Math.floor(Math.hypot(first[0] - prev[0], first[1] - prev[1]) / step); for (let i = 1; i < n; i++) pts.push([prev[0] + (first[0] - prev[0]) * i / n, prev[1] + (first[1] - prev[1]) * i / n]); }
      for (let i = 0; i <= 2; i++) { const a = a0 - i / 2 * Math.PI / 2; prev = [x + cx + Math.cos(a) * r, z + cz + Math.sin(a) * r]; pts.push(prev); }
    });
    if (step) { const first = pts[0], n = Math.floor(Math.hypot(first[0] - prev[0], first[1] - prev[1]) / step); for (let i = 1; i < n; i++) pts.push([prev[0] + (first[0] - prev[0]) * i / n, prev[1] + (first[1] - prev[1]) * i / n]); }
    return pts;
  }
  /** Walls along an outline, from y0 up to tops[i]; normals are smoothed round the corners. */
  function walls(B, pts, y0, tops, col, h, inward) {
    const n = pts.length, c = C(col), en = [];
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; en.push([-dz / l, 0, dx / l]); }
    const vn = i => { const a = en[(i + n - 1) % n], b = en[i % n]; const x = a[0] + b[0], z = a[2] + b[2], l = Math.hypot(x, z) || 1; return a[0] * b[0] + a[2] * b[2] < 0.3 ? null : [x / l, 0, z / l]; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = pts[i], b = pts[j], f = inward ? -1 : 1, na = (vn(i) || en[i]).map(v => v * f), nb = (vn(j) || en[i]).map(v => v * f);
      const q = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], tops[j], b[1]], [a[0], tops[i], a[1]]], N = [na, nb, nb, na];
      for (const k of inward ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) B.v(q[k], N[k], c, h);
    }
  }
  function cap(B, pts, y, col) {
    let x = 0, z = 0; pts.forEach(p => { x += p[0]; z += p[1]; }); x /= pts.length; z /= pts.length; const c = C(col);
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; B.tri([x, y, z], [a[0], y, a[1]], [b[0], y, b[1]], c); }
  }

  function build(K, P, named) {
    const { hash, groundY, scene, leaves, jarGeo } = K;
    const chunks = new Map(), props = [], trees = [], vines = [];
    const chunk = (x, z) => { const k = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK); let c = chunks.get(k); if (!c) chunks.set(k, c = { wall: new Buf(), trim: new Buf(), leaf: new Buf() }); return c; };
    const jars = [jarGeo('#c98d5a', '#7a3a2a'), jarGeo('#dcab74', '#4a3a30'), jarGeo('#b9744a'), jarGeo('#d8b98a', '#8a3a28')];
    // a clump of small leaves, reused for herbs in pots, capers in cracks and vine leaves
    const herb = leaves([[0, 0, 0, 0.3, 0.8]], 46, 0.14, '#4c6b30', '#9bb05c', 11), caper = leaves([[0, 0, 0, 0.32, 0.55]], 34, 0.13, '#54733a', '#a3b86a', 23),
      vineLeaf = leaves([[0, 0, 0, 0.42, 0.3]], 30, 0.24, '#47702a', '#a9bf54', 31), dry = leaves([[0, 0, 0, 0.3, 0.6]], 30, 0.14, '#8d8a55', '#c9bb7c', 41);
    const all = named.concat(P.houses);
    const grid = new Map(), cellKey = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12);
    all.forEach(b => {
      b.y = groundY(b.x, b.z); b.fh = b.name ? 3.1 : 2.7 + 0.25 * hash(b.z, b.x); b.top = b.y - 0.6 + b.f * b.fh + 0.5 + (b.name ? 0 : (hash(b.x, b.z + 3) - 0.5) * 0.7);
      for (let x = Math.floor((b.x - b.w / 2) / 12); x <= Math.floor((b.x + b.w / 2) / 12); x++) for (let z = Math.floor((b.z - b.d / 2) / 12); z <= Math.floor((b.z + b.d / 2) / 12); z++) { const k = x + ',' + z; (grid.get(k) || grid.set(k, []).get(k)).push(b); }
    });
    const houseAt = (x, z, skip) => (grid.get(cellKey(x, z)) || []).find(o => o !== skip && Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2);
    // sides: 0 south (+z), 1 north, 2 east (+x), 3 west. at(a, out) = point at distance a along the side and out from the wall
    const side = (b, s) => {
      const len = s < 2 ? b.w : b.d, nx = s === 2 ? 1 : s === 3 ? -1 : 0, nz = s === 0 ? 1 : s === 1 ? -1 : 0, ox = b.x + nx * b.w / 2, oz = b.z + nz * b.d / 2;
      return { len, nx, nz, ry: Math.atan2(nx, nz), at: (a, out) => [ox + Math.abs(nz) * a + nx * (out || 0), oz + Math.abs(nx) * a + nz * (out || 0)] };
    };
    /** Is the wall open to the air at this point and height? */
    const open = (b, S, a, y) => { const [x, z] = S.at(a, 0.35), o = houseAt(x, z, b); return !o || o.top < y - 0.2; };
    const facade = (B, S, a, y, w, h, out, t, col) => { const [x, z] = S.at(a, out); box(B, x, y, z, w, h, t, col, S.ry); };

    function opening(ch, S, a, y, ww, wh, shutter, seed) {
      const B = ch.trim, wood = WOOD[Math.floor(hash(seed, 3) * 4)];
      facade(B, S, a, y, ww, wh, 0.015, 0.05, DARK);
      for (const s of [-1, 1]) facade(B, S, a + s * (ww / 2 + 0.035), y - 0.02, 0.09, wh + 0.04, 0.05, 0.11, wood);
      facade(B, S, a, y + wh, ww + 0.34, 0.14, 0.07, 0.15, TUFF); facade(B, S, a, y - 0.1, ww + 0.26, 0.1, 0.09, 0.2, TUFF);
      if (ww > 0.6) facade(B, S, a, y, 0.05, wh, 0.05, 0.05, wood);
      if (shutter) {
        const col = ['#8b3b28', '#6a4a30', '#7d5a3c', '#44607a', '#8a6a3a'][Math.floor(hash(seed, 9) * 5)], sd = hash(seed, 11) < 0.5 ? -1 : 1, sw = ww / 2 + 0.06, [x, z] = S.at(a + sd * (ww / 2 + 0.07 + sw / 2), 0.09);
        box(B, x, y, z, sw, wh, 0.05, col, S.ry); for (const k of [0.18, 0.75]) facade(B, S, a + sd * (ww / 2 + 0.07 + sw / 2), y + wh * k, sw * 0.9, 0.06, 0.12, 0.03, '#3a2a1c');
      }
    }
    function door(ch, S, a, y, closed, seed) {
      const B = ch.trim, wood = WOOD[Math.floor(hash(seed, 5) * 4)];
      facade(B, S, a, y, 1.05, 1.95, 0.015, 0.05, DARK);
      for (const s of [-1, 1]) facade(B, S, a + s * 0.6, y, 0.15, 2.0, 0.05, 0.12, wood);
      facade(B, S, a, y + 1.95, 1.62, 0.2, 0.08, 0.18, wood); facade(B, S, a, y - 0.12, 1.5, 0.16, 0.2, 0.5, '#b9ab90');
      if (closed) planks(B, S, a, y, seed);
    }
    function planks(B, S, a, y, seed) {
      for (let i = 0; i < 4; i++) facade(B, S, a - 0.39 + i * 0.26, y + 0.02, 0.245, 1.9, 0.05 + 0.006 * (i % 2), 0.05, ['#8a6544', '#7f5c3d', '#936d4b'][(i + Math.floor(seed)) % 3 < 0 ? 0 : (i + Math.floor(Math.abs(seed))) % 3]);
      for (const h of [0.35, 1.45]) facade(B, S, a, y + h, 1.0, 0.09, 0.09, 0.03, '#543a26');
    }

    /** One house. o.damaged: broken walls; o.closed: boarded door. Returns where its door is. */
    function house(b, ch, o) {
      o = o || {};
      const seed = b.x * 3.1 + b.z * 1.7, col = b.ashlar ? '#eee4cd' : b.name ? '#e9d9b8' : PLASTER[Math.floor(hash(b.x, b.z) * PLASTER.length)];
      const y = b.y, top = b.top, base = y - (b.name ? 2.4 : 1.8), H = [y, top];
      const pts = outline(b.x, b.z, b.w, b.d, b.name ? 0.35 : 0.2, o.damaged ? 0.7 : 0);
      // the sides that face a lane, the south one first
      const sides = [0, 2, 3, 1].map(s => ({ s, S: side(b, s) })).filter(({ S }) => [-0.3, 0, 0.3].some(k => open(b, S, k * S.len, y + 1.2)));
      let bite = null, tops = pts.map(() => top);
      if (o.damaged) {
        const corner = [hash(seed, 1) < 0.5 ? -1 : 1, 1], cx = b.x + corner[0] * b.w / 2, cz = b.z + corner[1] * b.d / 2;
        bite = { x: cx, z: cz, sx: corner[0] };
        tops = pts.map((p, i) => { const q = Math.hypot(p[0] - cx, p[1] - cz) / Math.min(b.w, b.d), j = hash(i * 1.7, seed); return Math.max(y + 0.7 + j * 0.5, top - Math.max(0, 1 - q * q * 0.9) * (top - y - 0.9) - j * 0.55 - (j > 0.8 ? 0.6 : 0)); });
      }
      walls(ch.wall, pts, base, tops, col, H);
      if (!o.damaged) {
        const roof = ['#b3987a', '#a98d70', '#bda688', '#a5876c'][Math.floor(hash(b.z, seed) * 4)];
        cap(ch.trim, pts, top - 0.02, roof);
        // parapet with a pale coping
        const pc = b.ashlar || hash(seed, 2) < 0.4 ? TUFF : col, ph = 0.22 + 0.22 * hash(seed, 4);
        for (const [dx, dz, w, d] of [[0, b.d / 2 - 0.14, b.w - 0.16, 0.26], [0, -b.d / 2 + 0.14, b.w - 0.16, 0.26], [b.w / 2 - 0.14, 0, 0.26, b.d - 0.66], [-b.w / 2 + 0.14, 0, 0.26, b.d - 0.66]]) {
          box(ch.wall, b.x + dx, top - 0.05, b.z + dz, w, ph, d, col); box(ch.trim, b.x + dx, top - 0.05 + ph, b.z + dz, w + 0.08, 0.08, d + 0.08, pc);
        }
      } else {
        // thick walls: an inner face, the broken rim between, and fallen stone inside and at the corner
        const inner = pts.map(p => [b.x + (p[0] - b.x) * (1 - 0.9 / b.w), b.z + (p[1] - b.z) * (1 - 0.9 / b.d)]), it = tops.map(t => t - 0.08);
        walls(ch.wall, inner, base, it, '#b59c7c', H, true);
        for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; ch.wall.quad([pts[i][0], tops[i], pts[i][1]], [pts[j][0], tops[j], pts[j][1]], [inner[j][0], it[j], inner[j][1]], [inner[i][0], it[i], inner[i][1]], C('#a68c6e'), H); }
        cap(ch.trim, inner, y + 0.4, '#8d7860');
        for (let i = 0; i < 40; i++) stamp(ch.trim, K.stone(i % 6), b.x + (hash(i, seed) - 0.5) * (b.w - 1.4), y + 0.4 + hash(seed, i) * 0.25, b.z + (hash(i + 7, seed) - 0.5) * (b.d - 1.4), i, 0.2 + 0.35 * hash(i, 3), 0.18 + 0.2 * hash(i, 5), 0.2 + 0.3 * hash(i, 8));
        for (let i = 0; i < 4; i++) beam(ch.trim, [b.x + (i - 1.5) * 0.9, y + 0.5, b.z + (hash(i, seed) - 0.5) * 2], [b.x + (i - 1.5) * 1.3, y + 1.6 + hash(i, 9), b.z + b.d / 2 - 0.3], 0.09, '#5b4030');
      }
      const topAt = (S, a) => { if (!o.damaged) return top; const [x, z] = S.at(a, 0); let m = top, d = 1e9; pts.forEach((p, i) => { const q = (p[0] - x) * (p[0] - x) + (p[1] - z) * (p[1] - z); if (q < d) { d = q; m = tops[i]; } }); return m; };
      // door: in the middle of the south side for the named houses, else on the first free side
      let dS = null, da = 0;
      if (b.name) { dS = side(b, 0); da = 0; } else if (sides.length) { dS = sides[0].S; da = (hash(seed, 6) - 0.5) * Math.max(0, dS.len - 2.6); }
      if (dS) door(ch, dS, da, y, o.closed || (!b.name && hash(seed, 8) < 0.45), seed);
      if (b.stair) { const S = side(b, 0); door(ch, S, b.stair, y + 2.55, false, seed); }
      // windows, beams, floor courses
      sides.forEach(({ s, S }) => {
        const n = Math.max(1, Math.floor(S.len / 2.9));
        for (let f = 0; f < b.f; f++) for (let i = 0; i < n; i++) {
          const a = -S.len / 2 + (i + 0.5) * S.len / n + (hash(seed + i, f + s) - 0.5) * 0.5, up = f > 0, wy = y - 0.6 + f * b.fh + (up ? 1.45 : 1.95), ww = up ? 0.75 : 0.42, wh = up ? 1.0 : 0.46;
          if (hash(b.x + i * 3 + f, b.z + s * 7) < (up ? 0.3 : 0.55)) continue;
          if (b.stair && s === 0 && Math.abs(a - b.stair) < 3) continue;
          if (dS === S && f === 0 && Math.abs(a - da) < 1.25) continue;
          if (!open(b, S, a, wy) || wy + wh > topAt(S, a) - 0.25) continue;
          opening(ch, S, a, wy, ww, wh, up && hash(seed + i * 5, s + f) < 0.55, seed + i * 11 + s * 3 + f);
        }
        if (o.damaged) return;
        for (let i = 0; i < Math.floor(S.len / 1.5); i++) { const a = -S.len / 2 + 0.9 + i * 1.5; if (!open(b, S, a, top - 0.4)) continue; const p = S.at(a, -0.05), q = S.at(a, 0.24 + 0.1 * hash(i, seed)); beam(ch.trim, [p[0], top - 0.36, p[1]], [q[0], top - 0.36, q[1]], 0.075, '#5b4030'); }
        if (b.name || b.ashlar || hash(seed, 12) < 0.3) for (let f = 1; f < b.f; f++) if (open(b, S, 0, y - 0.6 + f * b.fh)) facade(ch.trim, S, 0, y - 0.6 + f * b.fh, S.len - 0.5, 0.16, 0.03, 0.09, TUFF);
      });
      if (b.name) {   // a painted band and squared stone round the main door (the colours are Theran pigments; the design is invented)
        const S = side(b, 0); facade(ch.trim, S, 0, y + 2.28, 2.3, 0.16, 0.05, 0.08, '#9c3a28'); facade(ch.trim, S, 0, y + 2.44, 2.3, 0.09, 0.05, 0.08, '#2f5d86'); facade(ch.trim, S, 0, y + 2.53, 2.45, 0.08, 0.07, 0.12, TUFF);
        for (let i = 0; i < 11; i++) facade(ch.trim, S, -1.0 + i * 0.2, y + 2.32, 0.09, 0.09, 0.1, 0.01, '#efe2c0');
      }
      return { S: dS, a: da, sides };
    }

    // ----- what stands along the walls and on the roofs -----
    function dressing(b, ch, D) {
      const seed = b.x * 1.3 + b.z * 2.9, y = b.y, top = b.top;
      D.sides.forEach(({ s, S }) => {
        const gy = (x, z) => groundY(x, z);
        for (let i = 0; i < 3; i++) {
          const h = hash(seed + i * 7, s * 3 + 1), a = (hash(seed + i, s + 5) - 0.5) * (S.len - 0.8);
          if (D.S === S && Math.abs(a - D.a) < 1.1) continue;
          if (!open(b, S, a, y + 0.8)) continue;
          const [x, z] = S.at(a, 0.24), y0 = gy(x, z) - 0.02;
          if (h < 0.14) { const q = 0.34 + 0.2 * hash(i, seed); stamp(ch.trim, jars[Math.floor(h * 28) % 4], x, y0, z, a, q); if (h < 0.06) stamp(ch.trim, jars[2], x + Math.abs(S.nz) * 0.34, y0, z + Math.abs(S.nx) * 0.34, a, 0.24); }
          else if (h < 0.27) { const q = 0.34 + 0.14 * hash(i, seed); stamp(ch.trim, jars[2], x, y0, z, a, q, q * 0.62, q); stamp(ch.leaf, herb, x, y0 + q * 1.0, z, h * 40, 0.75 + h); }
          else if (h < 0.4) stamp(ch.leaf, caper, x - S.nx * 0.18, y0 + 0.12 + (h < 0.33 ? hash(seed, i) * 1.6 : 0), z - S.nz * 0.18, h * 30, 0.7 + hash(i, 2) * 0.7);
          else if (h < 0.46) { const [bx, bz] = S.at(a, 0.17); box(ch.wall, bx, y0 - 0.2, bz, 1.3, 0.62, 0.34, '#c9b595', S.ry); box(ch.trim, bx, y0 + 0.42, bz, 1.38, 0.08, 0.4, '#b9ab90', S.ry); }
        }
      });
      if (D.S && hash(seed, 20) < 0.5) {   // pots with herbs or flowers beside the door
        for (const sd of [-1, 1]) { if (hash(seed, 21 + sd) < 0.35) continue; const [x, z] = D.S.at(D.a + sd * 0.92, 0.22), y0 = groundY(x, z) - 0.02; stamp(ch.trim, jars[1], x, y0, z, seed, 0.3, 0.24, 0.3); stamp(ch.leaf, herb, x, y0 + 0.38, z, seed, 0.7); if (hash(seed, 25) < 0.4) for (let k = 0; k < 6; k++) stamp(ch.trim, K.bud, x + (hash(k, seed) - 0.5) * 0.32, y0 + 0.48 + hash(seed, k) * 0.14, z + (hash(k + 3, seed) - 0.5) * 0.32, k, 0.035); }
      }
      // on the roof
      const h = hash(seed, 30), rw = b.w - 1.4, rd = b.d - 1.4, ry = top;
      if (h < 0.17 && rw > 2.4 && rd > 2.4) {   // a shade of reeds on posts
        const w = Math.min(3.6, rw), d = Math.min(2.8, rd), cx = b.x + (hash(seed, 31) - 0.5) * (rw - w), cz = b.z + (rd - d) / 2;
        for (const i of [-1, 1]) for (const k of [-1, 1]) beam(ch.trim, [cx + i * w / 2, ry, cz + k * d / 2], [cx + i * w / 2, ry + 1.9, cz + k * d / 2], 0.06, '#6a4a30');
        for (const k of [-1, 1]) beam(ch.trim, [cx - w / 2 - 0.15, ry + 1.9, cz + k * d / 2], [cx + w / 2 + 0.15, ry + 1.9, cz + k * d / 2], 0.055, '#6a4a30');
        for (let i = 0; i < 22; i++) { const x = cx - w / 2 + i * w / 21; beam(ch.trim, [x, ry + 1.97, cz - d / 2 - 0.25], [x + (hash(i, seed) - 0.5) * 0.14, ry + 1.96, cz + d / 2 + 0.25], 0.032, i % 3 ? '#c2a869' : '#a98f55'); }
      } else if (h < 0.34 && rw > 1.8) {   // a small room over the stair
        const cx = b.x - rw / 2 + 0.9, cz = b.z - rd / 2 + 0.9; box(ch.wall, cx, ry - 0.05, cz, 1.7, 1.35, 1.6, PLASTER[Math.floor(hash(seed, 2) * 10)]); box(ch.trim, cx, ry + 1.3, cz, 1.86, 0.12, 1.76, TUFF); box(ch.trim, cx + 0.1, ry, cz + 0.81, 0.7, 1.0, 0.03, DARK);
      } else if (h < 0.6) for (let i = 0; i < 4; i++) { const q = 0.3 + 0.3 * hash(i, seed); stamp(ch.trim, jars[i % 4], b.x + rw / 2 - 0.3 - i * 0.5, ry - 0.02, b.z - rd / 2 + 0.3 + (i % 2) * 0.2, i, q); }
      else if (h < 0.75) for (let i = 0; i < 2; i++) { const x = b.x + (i - 0.5) * 1.5, z = b.z + (hash(seed, i) - 0.5) * (rd - 1.5); box(ch.trim, x, ry, z, 1.1, 0.04, 1.6, ['#c9a35c', '#a8583a', '#b99a62'][Math.floor(hash(i, seed) * 3)], hash(seed, i + 4) * 0.4); for (let k = 0; k < 18; k++) stamp(ch.trim, K.bud, x + (hash(k, i) - 0.5) * 0.9, ry + 0.06, z + (hash(i, k) - 0.5) * 1.3, k, 0.05); }   // fruit drying on mats
    }

    // ----- across the lanes: cords with cloth, and vines on poles -----
    let spans = 0;
    function span(b, ch, D) {
      D.sides.forEach(({ s, S }) => {
        if (s === 1 || s === 3) return;   // each lane once
        const seed = b.x * 5.3 + b.z * 0.7 + s * 17, h = hash(seed, 2);
        if (h > 0.42) return;
        const a = (hash(seed, 3) - 0.5) * (S.len - 2.4), [x0, z0] = S.at(a, 0.05);
        let gap = 0, o = null; for (let g = 1.2; g < 4.4 && !o; g += 0.2) { const [x, z] = S.at(a, g); o = houseAt(x, z, b); gap = g; }
        if (!o || gap < 1.5) return;
        const hi = Math.min(b.top, o.top) - 0.5, base = Math.max(b.y, o.y); if (hi - base < 2.5) return;
        const along = [Math.abs(S.nz), Math.abs(S.nx)], out = [S.nx, S.nz];
        const P2 = (u, v, y) => [x0 + out[0] * u + along[0] * v, y, z0 + out[1] * u + along[1] * v];
        spans++;
        if (h < 0.17) {   // vine pergola
          const y = Math.min(hi, base + 2.85), len = 2.6 + 1.6 * hash(seed, 4), k = Math.round(len / 0.55);
          for (let i = 0; i <= k; i++) beam(ch.trim, P2(-0.1, -len / 2 + i * len / k, y), P2(gap + 0.05, -len / 2 + i * len / k, y + 0.04), 0.045, '#6a4a30');
          for (const u of [0.25, gap - 0.25]) beam(ch.trim, P2(u, -len / 2 - 0.2, y + 0.09), P2(u, len / 2 + 0.2, y + 0.09), 0.035, '#5e4634');
          for (let i = 0; i < len * gap * 2.6; i++) { const p = P2(hash(i, seed) * gap, (hash(seed, i) - 0.5) * len, y + 0.14 + 0.16 * hash(i, 5)); stamp(ch.leaf, vineLeaf, p[0], p[1], p[2], i * 2.4, 0.6 + 0.6 * hash(i, 7), 0.6); if (i % 7 === 3) for (let g = 0; g < 9; g++) stamp(ch.trim, K.bud, p[0] + (hash(g, i) - 0.5) * 0.11, p[1] - 0.14 - g * 0.022, p[2] + (hash(i, g) - 0.5) * 0.11, g, 0.04, 0.04, 0.04, 0, 0); }
          beam(ch.trim, [x0, base - 0.2, z0], [x0 + out[0] * 0.04, y, z0 + out[1] * 0.04], 0.07, '#5b4332');   // the vine's stem up the wall
          vines.push({ x: x0, z: z0 });
        } else {   // washing and dyed cloth
          const y = Math.min(hi, base + 2.9 + 0.5 * hash(seed, 6)), sag = u => y - Math.sin(Math.PI * Math.min(1, Math.max(0, u / gap))) * 0.16;
          for (let i = 0; i < 5; i++) beam(ch.trim, P2(i * gap / 5, 0, sag(i * gap / 5)), P2((i + 1) * gap / 5, 0, sag((i + 1) * gap / 5)), 0.008, '#8a6a48');
          let u = 0.15; for (let i = 0; u < gap - 0.45; i++) {
            const w = 0.34 + 0.4 * hash(i, seed), l = 0.5 + 0.7 * hash(seed, i + 9), col = C(CLOTH[Math.floor(hash(i + seed, 4) * CLOTH.length)]), u1 = Math.min(gap - 0.15, u + w), sway = (hash(i, 9) - 0.5) * 0.14;
            for (let k = 0; k < 3; k++) { const ua = u + (u1 - u) * k / 3, ub = u + (u1 - u) * (k + 1) / 3, wa = Math.sin(k * 2.2) * 0.04, wb = Math.sin((k + 1) * 2.2) * 0.04; ch.leaf.quad(P2(ua, sway + wa * 2, sag(ua) - l), P2(ub, sway + wb * 2, sag(ub) - l), P2(ub, wb * 0.3, sag(ub)), P2(ua, wa * 0.3, sag(ua)), col); }
            u = u1 + 0.08 + 0.2 * hash(i, 2);
          }
        }
      });
    }

    // ----- courtyards: a low wall of field stones, a tree, an oven -----
    P.courts.forEach(c => {
      const ch = chunk(c.x, c.z), y = groundY(c.x, c.z), seed = c.x + c.z * 3, hw = c.w / 2 - 0.25, hd = c.d / 2 - 0.25;
      const run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.42); for (let i = 0; i <= n; i++) for (let l = 0; l < 3; l++) { const t = (i + (l % 2) * 0.5) / n; if (t > 1) continue; const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; stamp(ch.trim, K.stone((i + l) % 6), x, groundY(x, z) + 0.1 + l * 0.27, z, i * 1.7 + l, 0.27, 0.17, 0.25); } };
      run(c.x - hw, c.z - hd, c.x + hw, c.z - hd); run(c.x - hw, c.z - hd, c.x - hw, c.z + hd); run(c.x + hw, c.z - hd, c.x + hw, c.z + hd);
      run(c.x - hw, c.z + hd, c.x - 0.8, c.z + hd); run(c.x + 0.8, c.z + hd, c.x + hw, c.z + hd);
      trees.push({ x: c.x + (hash(seed, 1) - 0.5) * (c.w - 3), z: c.z - 0.4, kind: hash(seed, 2) < 0.6 ? 'fig' : 'pomegranate', s: 0.8 + 0.25 * hash(seed, 3) });
      const ox = c.x - hw + 0.9, oz = c.z - hd + 0.9; stamp(ch.trim, K.oven, ox, groundY(ox, oz), oz, 0.5, 1);
      for (let i = 0; i < 3; i++) stamp(ch.trim, jars[i], c.x + hw - 0.5 - i * 0.55, y, c.z - hd + 0.5, i, 0.5 + 0.1 * i);
      for (let i = 0; i < 14; i++) { const x = c.x + (hash(i, seed) - 0.5) * (c.w - 1), z = c.z + (hash(seed, i) - 0.5) * (c.d - 1); stamp(ch.leaf, i % 3 ? herb : dry, x, groundY(x, z) + 0.05, z, i, 0.5 + 0.6 * hash(i, 4)); }
    });

    // the square by the West House: a fig tree with a stone seat in one corner
    { const x = -13.2, z = 214, y = groundY(x, z), ch = chunk(x, z); trees.push({ x, z, kind: 'fig', s: 1.05 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; box(ch.wall, x + Math.cos(a) * 0.95, y - 0.1, z + Math.sin(a) * 0.95, 0.56, 0.52, 0.34, '#c2ad8a', -a + Math.PI / 2); } }

    // ----- which houses the earthquake breaks: ordinary ones along the player's ways -----
    const routes = [[-3, 186], [8, 186], [20, 181], [34, 172], [-3, 205], [48, 205], [-38, 170], [-40, 232], [-23, 252], [-114, 230]];
    const broken = [];
    routes.forEach(([x, z]) => { const best = P.houses.filter(b => !broken.some(o => Math.hypot(o.x - b.x, o.z - b.z) < 16) && b.f > 1 && Math.min(b.w, b.d) > 4).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]; if (best) broken.push(best); });

    named.forEach(b => { const ch = chunk(b.x, b.z); const D = house(b, ch); b.door = { x: b.x, z: b.z + b.d / 2 + 1.1 }; D.sides = D.sides.filter(q => q.s !== 0); dressing(b, ch, D); });
    const doors = [];
    P.houses.forEach(b => {
      const ch = chunk(b.x, b.z);
      if (broken.includes(b)) return;
      const D = house(b, ch); dressing(b, ch, D); span(b, ch, D);
      if (D.S) doors.push({ b, D });
    });

    // ----- meshes -----
    const mesh = (buf, mat) => { if (!buf.p.length) return null; const m = new THREE.Mesh(buf.geometry(), mat); scene.add(m); return m; };
    const staged = (from, to, fill, mat) => { const B = new Buf(); fill(B); const m = mesh(B, mat || K.matTrim); if (m) props.push({ m, from, to }); };
    broken.forEach((b, i) => {
      // until the repairs: the broken house with shores and heaps of stone; afterwards whole, with patches of new plaster
      const hurt = { wall: new Buf(), trim: new Buf(), leaf: new Buf() }, whole = { wall: new Buf(), trim: new Buf(), leaf: new Buf() };
      const D = house(b, hurt, { damaged: true }); const W = house(b, whole); dressing(b, whole, W);
      (D.sides.length ? D.sides : []).forEach(({ S }, k) => {
        for (let n = 0; n < 34; n++) { const a = (hash(n, b.x + k) - 0.5) * S.len * 0.95, out = 0.05 + hash(b.z + k, n) * hash(n, 3) * 0.75, [x, z] = S.at(a, out), q = 0.1 + 0.24 * hash(n, 7) * (1 - out); stamp(hurt.trim, K.stone(n % 6), x, groundY(x, z) + q * 0.35, z, n, q * 1.3, q, q); }
        for (const a of [-S.len * 0.22, S.len * 0.26]) { const [x, z] = S.at(a, 0.75), [x2, z2] = S.at(a, 0.04); if (houseAt(x, z, b)) continue; beam(hurt.trim, [x, groundY(x, z) - 0.05, z], [x2, b.y + 2.1, z2], 0.09, '#8a6442'); box(hurt.trim, x, groundY(x, z), z, 0.34, 0.12, 0.34, '#7a5636'); box(hurt.trim, x2, b.y + 2.0, z2, 0.3, 0.3, 0.1, '#8a6442', S.ry); }
        for (let n = 0; n < 3; n++) { const a = (hash(n + k, b.z) - 0.5) * S.len * 0.8, [x, z] = S.at(a, 0.3); beam(hurt.trim, [x - 0.8, groundY(x, z) + 0.12 + n * 0.1, z - 0.3 * S.nz], [x + 0.6 * Math.abs(S.nz), groundY(x, z) + 0.3, z + 0.6 * Math.abs(S.nx)], 0.08, '#5b4030'); }
      });
      for (const [key, mat] of [['wall', K.matWall], ['trim', K.matTrim], ['leaf', K.matLeaf]]) { let m = mesh(hurt[key], mat); if (m) props.push({ m, from: 0, to: 0 }); m = mesh(whole[key], mat); if (m) props.push({ m, from: 1, to: 99 }); }
      // the second stop: fresh plaster, a scaffold of poles and jars of lime
      if (W.sides.length) {
        const S = W.sides[0].S;
        staged(1, 1, B => {
          const u = S.len * 0.2;
          for (const a of [u - 1.1, u + 1.1]) { const [x, z] = S.at(a, 0.6); beam(B, [x, groundY(x, z), z], [x, b.y + 3.6, z], 0.06, '#8a6442'); }
          for (const hh of [1.5, 3.1]) { const [x, z] = S.at(u, 0.34); box(B, x, b.y + hh, z, 2.5, 0.07, 0.55, '#9a764e', S.ry); }
          for (let n = 0; n < 3; n++) { const [x, z] = S.at(u - 1.4 - n * 0.45, 0.3); stamp(B, jars[3], x, groundY(x, z), z, n, 0.38); stamp(B, K.lime, x, groundY(x, z) + 0.47, z, n, 0.38); }
        });
        staged(1, 2, B => patch(B, S, b.y + 1.9, S.len * 0.2, 2.3, 2.2, '#f7efdd', i), K.matTrim);
      }
    });
    /** An irregular patch lying on a wall. */
    function patch(B, S, y, a, w, h, col, seed) {
      const c = C(col), pts = []; for (let k = 0; k < 14; k++) { const t = k / 14 * TAU, r = 0.75 + 0.3 * hash(k, seed); const [x, z] = S.at(a + Math.cos(t) * w / 2 * r, 0.03); pts.push([x, y + Math.sin(t) * h / 2 * r, z]); }
      const [x, z] = S.at(a, 0.035), m = [x, y, z], flip = S.nx + S.nz < 0 ? false : true;
      for (let k = 0; k < 14; k++) { const p = pts[k], q = pts[(k + 1) % 14]; const nx = (p[1] - m[1]) * (q[2] - m[2]) - (p[2] - m[2]) * (q[1] - m[1]), nz = (p[0] - m[0]) * (q[1] - m[1]) - (p[1] - m[1]) * (q[0] - m[0]); if (nx * S.nx + nz * S.nz > 0) B.tri(m, p, q, c); else B.tri(m, q, p, c); }
    }
    // some families leave: boarded doors from the third stop, most of them on the last morning
    staged(2, 5, B => doors.forEach(({ b, D }) => { if (hash(b.x, b.z + 40) < 0.22) planks(B, D.S, D.a, b.y, b.x); }));
    staged(6, 6, B => doors.forEach(({ b, D }) => { if (hash(b.x, b.z + 40) < 0.75) planks(B, D.S, D.a, b.y, b.x); }));
    // after the first fall of pumice the dust is swept into heaps against the walls
    staged(4, 4, B => P.houses.forEach(b => { if (broken.includes(b) || hash(b.x + 9, b.z) > 0.4) return; for (const s of [0, 2, 3]) { const S = side(b, s), a = (hash(b.z, s) - 0.5) * S.len * 0.6; if (!open(b, S, a, b.y + 0.5) || hash(s, b.x) < 0.5) continue; const [x, z] = S.at(a, 0.22); stamp(B, K.heap, x, groundY(x, z) - 0.02, z, s + b.x, 0.45 + 0.3 * hash(s, b.z), 0.26, 0.42); if (hash(b.z, b.x + s) < 0.3) { const [u, v] = S.at(a + 0.75, 0.2); beam(B, [u, groundY(u, v), v], [u - S.nx * 0.17, b.y + 1.25, v - S.nz * 0.17], 0.022, '#8a6442'); for (let k = 0; k < 9; k++) beam(B, [u, groundY(u, v) + 0.26, v], [u + (k - 4) * 0.035, groundY(u, v) + 0.01, v + (hash(k, 2) - 0.5) * 0.08], 0.01, '#b59a5c'); } } }));
    // the last tremors: new cracks and fallen plaster
    staged(5, 99, B => P.houses.concat(named).forEach(b => {
      if (broken.includes(b) || hash(b.x + 21, b.z) > 0.3) return;
      for (const s of [0, 2, 3]) {
        const S = side(b, s); if (!open(b, S, 0, b.y + 1.4) || hash(s + b.z, b.x) < 0.45) continue;
        let a = (hash(b.x, s + 3) - 0.5) * S.len * 0.6, y = b.top - 0.4;
        for (let k = 0; k < 11 && y > b.y + 0.4; k++) { const a2 = a + (hash(k, b.x + s) - 0.5) * 0.45, y2 = y - 0.2 - 0.2 * hash(b.z, k), w = 0.055 * (1 - k / 14), p = S.at(a, 0.04), q = S.at(a2, 0.04), e = [Math.abs(S.nz) * w, Math.abs(S.nx) * w]; const Qd = [[p[0] - e[0], y, p[1] - e[1]], [q[0] - e[0], y2, q[1] - e[1]], [q[0] + e[0], y2, q[1] + e[1]], [p[0] + e[0], y, p[1] + e[1]]]; if (S.nz > 0 || S.nx < 0) B.quad(Qd[0], Qd[1], Qd[2], Qd[3], C('#2b1d14')); else B.quad(Qd[3], Qd[2], Qd[1], Qd[0], C('#2b1d14')); a = a2; y = y2; }
        for (let n = 0; n < 12; n++) { const [x, z] = S.at(a + (hash(n, s) - 0.5) * 1.2, 0.06 + hash(n, b.x) * 0.45); stamp(B, K.stone(n % 6), x, groundY(x, z) + 0.03, z, n, 0.12 + 0.1 * hash(n, 4), 0.04, 0.1); }
      }
    }));

    chunks.forEach(c => { mesh(c.wall, K.matWall); mesh(c.trim, K.matTrim); mesh(c.leaf, K.matLeaf); });
    return { props, trees, broken, vines, spans };
  }
  return { build, Buf, box, beam, stamp };
})();
