/* ============================================================================
   js/guidekit.js — Drawing kit for the field-guide close-ups (inline SVG helpers).
   Part of the engine: a biome pack draws its plants with these helpers.
   ============================================================================ */
window.PS = window.PS || {};

PS.guideKit = (function () {
  const OL = '#2a2118';
  const P = v => +(+v).toFixed(1);
  const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const seedOf = s => [...s].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);

  /* ---------- drawing helpers ---------- */
  const tr = (cx, cy, a, x, y) => { const c = Math.cos(a), s = Math.sin(a); return [cx + c * x - s * y, cy + s * x + c * y]; };
  const PROF = {
    ell: t => Math.sin(Math.PI * t),
    ovate: t => Math.sin(Math.PI * Math.pow(t, 0.7)),
    obovate: t => Math.sin(Math.PI * Math.pow(t, 1.45)),
    lance: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 1.15),
    linear: t => Math.min(1, t * 10) * Math.pow(1 - t, 0.45),
    sword: t => Math.min(1, t * 14) * Math.pow(1 - t, 0.85),
    round: t => Math.pow(Math.sin(Math.PI * t), 0.6)
  };
  /** Leaf blade: base at (x, y), pointing at angle a (degrees), length L, width W. */
  function leaf(o) {
    const { x, y, L, W, a = 0, prof = 'ell', fill = '#4f8f45', vein = '#cfe3a8', veins = 6, serr = 0, amp = 0.06, mid = true, op = 1, sw = 1.1 } = o;
    const A = a * Math.PI / 180, f = PROF[prof] || PROF.ell, n = 48, up = [], dn = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n; let w = f(t) * W / 2;
      if (serr && i > 1 && i < n - 1) w += (Math.floor(t * serr * 2) % 2 ? -1 : 0.4) * amp * W * f(t);
      up.push(tr(x, y, A, t * L, -w)); dn.unshift(tr(x, y, A, t * L, w));
    }
    let s = `<path d="M${up.concat(dn).map(p => P(p[0]) + ' ' + P(p[1])).join(' L')}Z" fill="${fill}" stroke="${OL}" stroke-width="${sw}" opacity="${op}"/>`;
    if (mid) { const b = tr(x, y, A, 0, 0), e = tr(x, y, A, L * 0.97, 0); s += `<path d="M${P(b[0])} ${P(b[1])} L${P(e[0])} ${P(e[1])}" stroke="${vein}" stroke-width="${Math.max(0.8, W / 22)}" fill="none"/>`; }
    for (let i = 1; i <= veins; i++) {
      const t = i / (veins + 1), t2 = Math.min(0.98, t + 0.13), w2 = f(t2) * W / 2 * 0.82;
      [-1, 1].forEach(sd => { const p0 = tr(x, y, A, t * L, 0), p1 = tr(x, y, A, t2 * L, sd * w2); s += `<path d="M${P(p0[0])} ${P(p0[1])} L${P(p1[0])} ${P(p1[1])}" stroke="${vein}" stroke-width="0.7" fill="none" opacity="0.9"/>`; });
    }
    return s;
  }
  /** Heart-shaped blade, tip pointing down (a = rotation in degrees), sx/sy stretch. */
  function heart(o) {
    const { x, y, s, a = 0, fill = '#4f8f45', vein = '#cfe3a8', sx = 1, sy = 1, veins = true, peltate = false } = o;
    const A = a * Math.PI / 180, pts = [];
    for (let i = 0; i <= 64; i++) {
      const u = i / 64 * Math.PI * 2, hx = 16 * Math.pow(Math.sin(u), 3), hy = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u));
      pts.push(tr(x, y, A, hx * s * sx / 16, hy * s * sy / 16));
    }
    let out = `<path d="M${pts.map(p => P(p[0]) + ' ' + P(p[1])).join(' L')}Z" fill="${fill}" stroke="${OL}" stroke-width="1.1"/>`;
    if (veins) {
      const o0 = tr(x, y, A, 0, peltate ? -s * 0.15 : -s * 0.55);
      [[-0.9, 0.2], [-0.6, 0.8], [0, 1.05], [0.6, 0.8], [0.9, 0.2], [-0.4, -0.45], [0.4, -0.45]].forEach(([vx, vy]) => {
        const e = tr(x, y, A, vx * s * sx * 0.85, vy * s * sy * 0.9);
        out += `<path d="M${P(o0[0])} ${P(o0[1])} Q${P((o0[0] + e[0]) / 2 + 2)} ${P((o0[1] + e[1]) / 2)} ${P(e[0])} ${P(e[1])}" stroke="${vein}" stroke-width="1" fill="none"/>`;
      });
      if (peltate) out += `<circle cx="${P(o0[0])}" cy="${P(o0[1])}" r="${P(s * 0.07)}" fill="${vein}"/>`;
    }
    return out;
  }
  const line = (x1, y1, x2, y2, c = OL, w = 1.2, extra = '') => `<path d="M${P(x1)} ${P(y1)} L${P(x2)} ${P(y2)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" ${extra}/>`;
  const path = (d, fill = 'none', stroke = OL, w = 1.2, extra = '') => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
  const ell = (cx, cy, rx, ry, fill, a = 0, stroke = OL, w = 1.1) => `<ellipse cx="${P(cx)}" cy="${P(cy)}" rx="${P(rx)}" ry="${P(ry)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" transform="rotate(${a} ${P(cx)} ${P(cy)})"/>`;
  const circ = (cx, cy, r, fill, stroke = OL, w = 1.1) => `<circle cx="${P(cx)}" cy="${P(cy)}" r="${P(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const gloss = (cx, cy, rx, ry, a = -25) => `<ellipse cx="${P(cx)}" cy="${P(cy)}" rx="${P(rx)}" ry="${P(ry)}" fill="#fff" opacity=".35" transform="rotate(${a} ${P(cx)} ${P(cy)})"/>`;

  /** Trunk band filling the middle of the picture. */
  function trunk(col, x0 = 55, x1 = 145) {
    return `<rect x="${x0}" y="-2" width="${x1 - x0}" height="144" fill="${col}" stroke="${OL}" stroke-width="1.2"/>` +
      `<rect x="${x0}" y="-2" width="${(x1 - x0) * 0.14}" height="144" fill="#000" opacity=".16"/><rect x="${x1 - (x1 - x0) * 0.2}" y="-2" width="${(x1 - x0) * 0.2}" height="144" fill="#000" opacity=".22"/>`;
  }
  function fissures(r, col, n, x0 = 58, x1 = 142, op = 0.7) {
    let s = '';
    for (let i = 0; i < n; i++) {
      let x = x0 + r() * (x1 - x0), y = -2 + r() * 40, d = `M${P(x)} ${P(y)}`;
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 7; y += 10 + r() * 14; d += ` L${P(Math.max(x0, Math.min(x1, x)))} ${P(y)}`; }
      s += path(d, 'none', col, 1.4 + r() * 1.6, `opacity="${op}" stroke-linecap="round"`);
    }
    return s;
  }
  function dotsOn(r, n, col, rr, x0 = 58, x1 = 142, y0 = 4, y1 = 136, rx = 1.6) {
    let s = ''; for (let i = 0; i < n; i++) s += `<ellipse cx="${P(x0 + r() * (x1 - x0))}" cy="${P(y0 + r() * (y1 - y0))}" rx="${P(rr * rx)}" ry="${P(rr)}" fill="${col}"/>`; return s;
  }
  const latex = (x, y, s = 1) => `<path d="M${x} ${y} q${-3 * s} ${6 * s} 0 ${9 * s} q${3 * s} ${-3 * s} 0 ${-9 * s}Z" fill="#fbfaf3" stroke="#bdb8a6" stroke-width=".8"/>`;
  const thorn = (x, y, a, L = 9, col = '#6b7a3a') => { const p = tr(x, y, a * Math.PI / 180, L, 0), b1 = tr(x, y, a * Math.PI / 180, 0, -2), b2 = tr(x, y, a * Math.PI / 180, 0, 2); return `<path d="M${P(b1[0])} ${P(b1[1])} L${P(p[0])} ${P(p[1])} L${P(b2[0])} ${P(b2[1])}Z" fill="${col}" stroke="${OL}" stroke-width=".9"/>`; };
  /** Hollow jointed cane, vertical, with nodes. */
  function cane(x, w, col, nodeCol, gap = 36, off = 10, extra = '') {
    let s = `<rect x="${x - w / 2}" y="-2" width="${w}" height="144" fill="${col}" stroke="${OL}" stroke-width="1.2"/><rect x="${x + w * 0.18}" y="-2" width="${w * 0.14}" height="144" fill="#fff" opacity=".28"/><rect x="${x - w / 2}" y="-2" width="${w * 0.16}" height="144" fill="#000" opacity=".15"/>`;
    for (let y = off; y < 142; y += gap) s += `<rect x="${x - w / 2 - 2}" y="${y - 2.5}" width="${w + 4}" height="5" rx="2" fill="${nodeCol}" stroke="${OL}" stroke-width="1"/>` + extra.replace(/YY/g, y);
    return s;
  }
  /** Scale pattern (diamond eyes) inside an ellipse. */
  function scales(cx, cy, rx, ry, col, eye, n = 6) {
    let s = '';
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x = cx + (i + (j % 2 ? 0.5 : 0)) * rx * 2 / n * 0.55, y = cy + j * ry * 2 / n * 0.42;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 0.8) continue;
      s += `<path d="M${P(x)} ${P(y - 5)} L${P(x + 5)} ${P(y)} L${P(x)} ${P(y + 5)} L${P(x - 5)} ${P(y)}Z" fill="${col}" stroke="${eye}" stroke-width=".9"/>`;
    }
    return s;
  }
  const soil = `<rect x="0" y="92" width="200" height="50" fill="#8a6a48"/><path d="M0 92 Q50 86 100 92 T200 90" fill="none" stroke="#5d4630" stroke-width="2"/>` +
    [[20, 110], [60, 125], [150, 118], [185, 104], [110, 133]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#6b5036"/>`).join('');

  function drop(x, y) { return `<path d="M${x} ${y} c0 0 -6 9 -6 13 a6 6 0 0 0 12 0 c0 -4 -6 -13 -6 -13z" fill="#bfe6f6" stroke="#5a9ab8"/>`; }
  const H = (h, ...w) => ({ h, w });
  const T = (taste, tFlag, touch, xFlag) => ({ taste, tFlag, touch, xFlag });
  return { OL, P, rnd, seedOf, tr, PROF, leaf, heart, line, path, ell, circ, gloss, trunk, fissures, dotsOn, latex, thorn, cane, scales, soil, drop, H, T };
})();
