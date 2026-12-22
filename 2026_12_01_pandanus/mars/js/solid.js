/* Mesa Station — solid things: what blocks the way on foot and in the rover.
   Every solid is a rectangle with rounded corners seen from above: half-lengths hx, hz (0 = a circle), corner radius r,
   turned by yaw, height h above the ground. You step over what is lower than STEP; the rover clears CLEAR
   (✓ the Apollo rover had 36 cm of ground clearance, NSSDC). The boulders come from the terrain as it is drawn. */
window.MS = window.MS || {};

MS.solid = (function () {
  const D = MS.data, STEP = 0.3, CLEAR = 0.36, CELL = 10;
  const list = [], grid = new Map();
  const mk = (x, z, r, o) => Object.assign({ x, z, r, hx: 0, hz: 0, yaw: 0, h: 9, tag: null }, o);
  const add = (x, z, r, o) => list.push(mk(x, z, r, o));
  function pipe(x1, z1, x2, z2, r, o) { add((x1 + x2) / 2, (z1 + z2) / 2, r, Object.assign({ hx: Math.hypot(x2 - x1, z2 - z1) / 2, yaw: -Math.atan2(z2 - z1, x2 - x1), big: true }, o)); }

  // the base (sizes as built in js/world.js)
  add(0, 0, 6.3, { tag: 'hab', big: true }); add(-6.75, 1.95, 0.3); add(-9.9, 1.5, 0.08);   // hull; ladder and sign of the bunk shelter
  add(0, 7.85, 1.65, { hz: 1.2, tag: 'hab', big: true });
  add(-15, -3, 4.8, { tag: 'hab', big: true }); pipe(-10.5, -2, -5.5, -1, 1.4, { tag: 'hab' }); pipe(5.8, 1, 12.2, 1, 1.45, { tag: 'gh' });
  add(18, 1, 6.9, { tag: 'gh', big: true });
  for (const x of [-32, -28.5, -25]) add(x, -24, 1.4, { tag: 'plant' });
  add(-28.5, -20.2, 1.1, { hx: 1.6, tag: 'plant' }); add(-28, -16.5, 0.2, { hx: 2.1, hz: 1.3, tag: 'plant' });
  add(-22, -18.5, 0.2, { hx: 1.6, hz: 1, tag: 'plant' }); add(-18, -13.5, 0.3, { hx: 0.95, hz: 0.95, tag: 'plant' });
  add(-6, -26, 0.2); add(8, -12, 0.15); add(13, 17, 0.25); add(-43, 17, 0.15, { hx: 3.65, hz: 0.45 });
  D.panelRows.forEach((r, i) => add(r.x, r.z, 0.15, { hx: 2.4, hz: 0.75, tag: 'row' + i }));
  add(D.PAD.x, D.PAD.z, 0.15, { when: s => s.pad.beacon });
  // the wreck of the cargo lander (js/wreck.js): hull, descent stage, heat shield, crates still there
  add(-262, 186, 2.6, { hx: 1.9, yaw: 0.5, big: true }); add(-269.5, 177.5, 2.9, { big: true }); add(-258.5, 173.5, 3.4, { big: true });
  for (let i = 0; i < 10; i++) add(-258 + (i % 4) * 1.4, 191 + Math.floor(i / 4) * 1.2, 0.1, { hx: 0.4, hz: 0.3, yaw: i * 0.8, h: 0.7, when: s => i < Object.values(s.lander).reduce((a, b) => a + b, 0) });
  // the reactor, the ice blocks and the outcrops
  add(232, -168, 0.95); add(235, -166.5, 0.75, { when: s => s.reactor.cable }); add(229.8, -166.8, 0.1, { hx: 0.3, hz: 0.15, when: s => s.reactor.controller });
  for (let i = 0; i < 14; i++) { const a = i * 2.39, d = 5.5 + (i % 5) * 1.6, k = 0.25 + (i % 3) * 0.15; add(-150 + Math.cos(a) * d, -316 + Math.sin(a) * d, k, { h: 0.35 + k * 0.8, rock: true }); }
  add(-122, -148, 4.6, { big: true, rock: true }); add(34, 76, 1.4, { rock: true }); add(312, 38, 0.6, { rock: true }); add(-188, 302, 0.6, { rock: true });

  // boulders on the plain, put here by world.js as it draws them
  function addRock(x, z, a, b, yaw, h) {
    if (h < STEP) return;
    const r = Math.min(a, b), k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(mk(x, z, r, { hx: a - r, hz: b - r, yaw, h, rock: true }));
  }
  // no boulder where the player works
  const clear = (x, z) => D.places.some(p => Math.hypot(x - p.x, z - p.z) < (p.kind === 'lander' ? 18 : p.r + 3)) || (x > -74 && x < -10 && z > 12 && z < 42);

  // the ways the first crew drove from the base: no boulder lies in them
  const TRACKS = ['lander', 'scarp', 'reactor', 'padcentre', 'gypsum'].map(id => D.places.find(p => p.id === id)).filter(Boolean);
  const track = (x, z) => TRACKS.some(t => { const k = Math.max(0, Math.min(1, (x * t.x + z * t.z) / (t.x * t.x + t.z * t.z))); return Math.hypot(x - t.x * k, z - t.z * k) < 11; });

  function near(s, x, z, minH, rover) {
    const out = [];
    const take = c => { if (c.h >= minH && Math.hypot(c.x - x, c.z - z) < c.r + c.hx + c.hz + 4 && (!c.when || c.when(s))) out.push(c); };
    list.forEach(take);
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) (grid.get((gx + i) + ',' + (gz + j)) || []).forEach(take);
    for (const r of s.pad.rocks) if (!r.carried) { const k = Math.cbrt(r.kg / 2900 * 3 / (4 * Math.PI)) * 1.15; take(mk(r.x, r.z, k * 1.1, { h: k * 1.6, rock: true })); }
    for (const g of s.ground) if (g) take(mk(g.x, g.z, 0.32, { h: 0.45 }));
    if (!rover) take(mk(s.rover.x, s.rover.z, 0.3, { hx: 1.1, hz: 1.6, yaw: s.rover.yaw, h: 1.5 }));
    return out;
  }
  // How deep a circle of radius pr at x, z sits in the solid, and the way out (nx, nz); null when they do not touch
  function touch(c, x, z, pr) {
    const dx = x - c.x, dz = z - c.z, co = Math.cos(c.yaw), si = Math.sin(c.yaw), R = c.r + pr;
    const lx = dx * co - dz * si, lz = dx * si + dz * co;                      // into the solid's own axes
    let ex = lx - Math.max(-c.hx, Math.min(c.hx, lx)), ez = lz - Math.max(-c.hz, Math.min(c.hz, lz));
    const d = Math.hypot(ex, ez);
    if (d >= R) return null;
    let depth;
    if (d > 1e-6) { ex /= d; ez /= d; depth = R - d; }
    else if (c.hx - Math.abs(lx) < c.hz - Math.abs(lz)) { ex = lx < 0 ? -1 : 1; ez = 0; depth = c.hx - Math.abs(lx) + R; }
    else { ex = 0; ez = lz < 0 ? -1 : 1; depth = c.hz - Math.abs(lz) + R; }
    return { c, depth, nx: ex * co + ez * si, nz: -ex * si + ez * co };
  }
  function resolve(near, x, z, pr) {
    let hit = null;
    for (let k = 0; k < 10; k++) {
      let any = false;
      for (const c of near) { const t = touch(c, x, z, pr); if (t) { x += t.nx * t.depth; z += t.nz * t.depth; hit = t; any = true; } }
      if (!any) break;
    }
    return { x, z, hit };
  }
  // One step on foot from x, z along the unit vector dx, dz. Straight into a boulder, you walk round it on the nearer side.
  // The side stays the same until you are clear, so that a group of boulders does not turn you back and forth.
  let way = 0, clearSteps = 0;
  function walk(s, x, z, dx, dz, step) {
    const pr = 0.35, N = near(s, x, z, STEP, false);
    let q = resolve(N, x + dx * step, z + dz * step, pr);
    const gain = (q.x - x) * dx + (q.z - z) * dz;
    if (q.hit && !q.hit.c.big && gain < step * 0.6) {
      const c = q.hit.c, side = way || ((c.x - x) * -dz + (c.z - z) * dx > 0 ? -1 : 1);    // the boulder lies to the right: pass it on the left
      way = side; clearSteps = 0;
      q = resolve(N, x + dx * step * 0.2 - dz * side * step * 0.85, z + dz * step * 0.2 + dx * side * step * 0.85, pr);
      if (Math.hypot(q.x - x, q.z - z) < step * 0.2) {                              // a corner between two boulders: try the other side
        way = -side; q = resolve(N, x - dx * step * 0.5 + dz * side * step * 0.85, z - dz * step * 0.5 - dx * side * step * 0.85, pr);
      }
    } else if (++clearSteps > 6) way = 0;
    // wedged between boulders that stand close together: do not take the step
    const deep = (X, Z) => N.reduce((m, c) => { const t = touch(c, X, Z, pr); return t ? Math.max(m, t.depth) : m; }, 0);
    if (q.hit) { const d = deep(q.x, q.z); if (d > 0.03 && d > deep(x, z)) { way = -way; return { x, z, hit: q.hit }; } }
    return q;
  }
  const rover = (s, x, z) => { let worst = null; for (const c of near(s, x, z, CLEAR, true)) { const t = touch(c, x, z, 1.5); if (t && (!worst || t.depth > worst.depth)) worst = t; } return worst; };
  const count = () => { let n = 0; grid.forEach(a => { n += a.length; }); return n; };
  const rocks = () => { const o = []; grid.forEach(a => o.push(...a)); return o; };
  return { addRock, clear, track, walk, rover, resolve, near, touch, count, rocks, STEP, CLEAR };
})();
