/* Mesa Station — terrain height: plain, mesas, debris-covered glacier, crater, reactor berm */
window.MS = window.MS || {};

MS.terrain = (function () {
  const U = MS.util;
  const SIZE = 2400, HALF = 1200;

  function mesa(x, z, cx, cz, R, edge, H) {
    if (Math.abs(x - cx) > R + 170 || Math.abs(z - cz) > R + 170) return 0;
    // bays and buttresses in the outline
    const d = Math.hypot(x - cx, z - cz) + (U.fbm(x * 0.012 + 3, z * 0.012 - 5, 3) - 0.5) * 70 + (U.fbm(x * 0.045 - 8, z * 0.045 + 4, 3) - 0.5) * 26;
    const top = 1 - U.smooth(R - edge, R, d);
    // layered cliff: small steps in the slope
    const steps = top > 0.02 && top < 0.98 ? Math.round(top * 6) / 6 * 0.35 + top * 0.65 : top;
    // a slope of fallen rock at the foot, steeper towards the wall
    const foot = 1 - U.smooth(R - edge, R + 75, d);
    return H * (0.74 * steps + 0.26 * foot * foot);
  }
  function crater(x, z, cx, cz, R, Dp) {
    const d = Math.hypot(x - cx, z - cz) / R;
    if (d > 1.7) return 0;
    const bowl = d < 1 ? -Dp * (1 - d * d) : 0;
    const rim = Dp * 0.3 * Math.exp(-((d - 1) * (d - 1)) / 0.04);
    return bowl + rim;
  }
  // Lobate debris apron: ice glacier under a rock-and-dust cover, flowing south from the mesa
  function lobeShape(x, z) {
    const e = Math.pow((x + 150) / 165, 2) + Math.pow((z + 410) / 100, 2);
    return 1 - U.smooth(0.45, 1.0, e);
  }
  function raw(x, z) {
    const r = Math.hypot(x, z);
    let h = (U.fbm(x * 0.004 + 11, z * 0.004 + 7, 4) - 0.5) * 16;
    h += (U.fbm(x * 0.035, z * 0.035, 3) - 0.5) * 1.4;
    // small irregular bumps, hummocks and shallow hollows (a few metres across), also near the base
    h += (U.fbm(x * 0.11 + 5, z * 0.11 - 9, 3) - 0.5) * 0.9;
    h += Math.pow(Math.abs(U.fbm(x * 0.06 - 21, z * 0.06 + 17, 2) - 0.5) * 2, 2) * 0.8;
    h *= 0.2 + 0.8 * U.smooth(40, 280, r);
    h += mesa(x, z, -150, -580, 200, 34, 78);
    h += mesa(x, z, 520, -420, 150, 30, 55);
    h += mesa(x, z, 640, 420, 170, 30, 62);
    h += mesa(x, z, -620, 360, 190, 36, 70);
    const n = U.fbm(x * 0.0021 + 40, z * 0.0021 - 13, 4);
    h += U.smooth(0.57, 0.63, n) * 60 * U.smooth(760, 980, r);
    h += crater(x, z, 330, 290, 85, 16);
    h += crater(x, z, -340, -40, 34, 6);
    const lobe = lobeShape(x, z);
    h += lobe * (9 + Math.sin(x * 0.09 + z * 0.02) * 0.8 + Math.sin(z * 0.11) * 0.6);
    // regolith berm around the reactor
    const dr = Math.hypot(x - 232, z + 168);
    h += 3.2 * Math.exp(-((dr - 15) * (dr - 15)) / 18);
    return h;
  }
  const flats = [];
  function addFlat(x, z, r) { flats.push({ x, z, r, h: raw(x, z) }); }
  addFlat(0, 0, 88); addFlat(150, 70, 32); addFlat(232, -168, 9);
  function height(x, z) {
    let h = raw(x, z);
    for (const f of flats) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < f.r + 40) h = U.lerp(f.h, h, U.smooth(f.r, f.r + 40, d));
    }
    return h;
  }
  return { height, lobeShape, SIZE, HALF };
})();
