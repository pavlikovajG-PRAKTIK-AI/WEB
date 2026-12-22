/* Mesa Station — small helpers: noise, maths, formatting */
window.MS = window.MS || {};

MS.util = (function () {
  function hash(x, z) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, z) {
    const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z, oct) {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, z * f); norm += amp; amp *= 0.5; f *= 2.03; }
    return s / norm;
  }
  function smooth(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rng(seed) {
    let s = seed >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function f(n, d) { return (n == null || isNaN(n)) ? '–' : Number(n).toFixed(d == null ? 0 : d); }
  function deg(r) { return r * 180 / Math.PI; }
  function rad(d) { return d * Math.PI / 180; }
  // A box with rounded edges and corners (graphics rule of 19 Dec 2026: curves and rounded forms, no hard edges).
  // Built from a subdivided BoxGeometry, so face groups (multi-material boxes) and UVs stay as they were: the grid lines
  // are moved towards the edges, then every vertex near an edge is pushed out onto a quarter circle of radius r.
  // Cached by size, because many props share sizes.
  const rbCache = {};
  function roundedBoxGeo(w, h, d, r, seg, mid) {
    seg = seg || 4; mid = mid || 1;                                     // mid: divisions of the flat middle part (for bending)
    r = Math.max(0, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
    const key = [w, h, d, r, seg, mid].join('|');
    if (rbCache[key]) return rbCache[key];
    const n = 2 * seg + mid, g = new THREE.BoxGeometry(w, h, d, n, n, n);
    if (r <= 0) return (rbCache[key] = g);
    const half = [w / 2, h / 2, d / 2], pos = g.attributes.position, nor = g.attributes.normal, v = [0, 0, 0];
    const remap = (x, hw) => { const k = Math.round((x + hw) / (2 * hw) * n); return k <= seg ? -hw + r * k / seg : k >= seg + mid ? hw - r * (n - k) / seg : -hw + r + (k - seg) / mid * 2 * (hw - r); };
    // the texture follows the moved grid lines; otherwise the narrow middle strip of the picture is smeared over the whole face
    const uv = g.attributes.uv, side = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]], per = (n + 1) * (n + 1), at = (k, hw) => (remap(-hw + 2 * hw * k / n, hw) + hw) / (2 * hw);
    for (let i = 0; i < uv.count; i++) { const [a, b] = side[Math.floor(i / per)]; uv.setXY(i, at(Math.round(uv.getX(i) * n), half[a]), at(Math.round(uv.getY(i) * n), half[b])); }
    for (let i = 0; i < pos.count; i++) {
      v[0] = remap(pos.getX(i), half[0]); v[1] = remap(pos.getY(i), half[1]); v[2] = remap(pos.getZ(i), half[2]);
      const c = v.map((x, j) => clamp(x, -(half[j] - r), half[j] - r)), dx = v[0] - c[0], dy = v[1] - c[1], dz = v[2] - c[2], L = Math.hypot(dx, dy, dz);
      if (L > 1e-6) { pos.setXYZ(i, c[0] + dx / L * r, c[1] + dy / L * r, c[2] + dz / L * r); nor.setXYZ(i, dx / L, dy / L, dz / L); }
      else pos.setXYZ(i, v[0], v[1], v[2]);
    }
    pos.needsUpdate = true; nor.needsUpdate = true; g.computeBoundingSphere();
    return (rbCache[key] = g);
  }
  const n = (k, one, many) => `${k} ${k === 1 ? one : many || one + 's'}`;   // 1 rock, 2 rocks
  return { n, hash, vnoise, fbm, smooth, clamp, lerp, rng, f, deg, rad, roundedBoxGeo };
})();
