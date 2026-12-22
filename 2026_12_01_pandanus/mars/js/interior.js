/* Mesa Station — inside HAB-01: a room you walk through, with the suit rack, the console, the bunk, the galley,
   the tool board, the life-support racks and the airlock (inner door, pressure panel, outer door). Its own small scene, lit by its own lamps.
   Local coordinates: the room is a circle of radius 5.6 m around (0, 0); the airlock tube runs south (+z) from 5.6 to 9.8 m.
   Live parts: the three console screens and the airlock panel show values from the simulation; the windows show the
   Murray Buttes horizon (NASA/JPL-Caltech/MSSS) under the sky of the hour and the dust; the lights follow the power
   (red emergency lighting when life support is short of power) and the time of day (warmer in the evening, as on the ISS);
   a caution lamp flashes when the air, the heat or the battery are out of limits; the airlock takes a few seconds to cycle. */
window.MS = window.MS || {};

MS.interior = (function () {
  const R = 5.6, TUBE0 = 5.6, TUBE1 = 9.8, ROOM_H = 3.0, CYCLE_S = 4.0;
  const U = () => MS.util;
  let scene = null, screenAcc = 9, winAcc = 99, horizonImg = null;
  const dyn = { blink: [], fans: [] };
  let cyc = null;   // airlock cycling: { t0, toMars, from, to }

  const X = MS.models;
  function lam(color, extra) { return new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {})); }   // cheap light for the large surfaces; the things in the room use js/models.js
  function basic(color, extra) { return new THREE.MeshBasicMaterial(Object.assign({ color }, extra || {})); }
  // rounded edges on every box (graphics rule of 19 Dec 2026); very thin strips and stencils stay plain
  const rgeo = (w, h, d, r) => { const m = Math.min(w, h, d); return m < 0.03 ? new THREE.BoxGeometry(w, h, d) : MS.util.roundedBoxGeo(w, h, d, r == null ? Math.min(0.035, 0.22 * m) : r, 3); };
  function box(w, h, d, color, extra) { return new THREE.Mesh(rgeo(w, h, d), lam(color, extra)); }
  function cyl(rt, rb, h, color, seg) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 32), lam(color)); }
  function add(m, x, y, z) { m.position.set(x, y, z); scene.add(m); return m; }
  function put(parent, m, x, y, z) { m.position.set(x, y, z); parent.add(m); return m; }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'), k = w <= 1024 ? 3 : 2; c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); draw(g, w, h);   // drawn finer than the design units
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  function liveCanvas(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); return { c, g: c.getContext('2d'), t };
  }
  const FONT = 'Segoe UI, Arial, sans-serif';
  function label(text) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 72;
    const g = c.getContext('2d'); g.fillStyle = 'rgba(250,248,242,0.92)'; g.fillRect(0, 0, 256, 72);
    let fs = 40; g.font = `bold ${fs}px ${FONT}`;
    while (g.measureText(text).width > 240 && fs > 16) { fs -= 2; g.font = `bold ${fs}px ${FONT}`; }
    g.fillStyle = '#1d1a18'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 38);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false })); sp.layers.set(1);
    sp.scale.set(0.95, 0.27, 1); return sp;
  }
  // a soft dark patch on the floor under furniture, so things stand on the floor instead of floating over it
  let shadowTex = null;
  function contactShadow(w, d, x, z, rotY) {
    if (!shadowTex) shadowTex = canvasTex(128, 128, (g, W, H) => {
      const r = g.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2);
      r.addColorStop(0, 'rgba(0,0,0,0.45)'); r.addColorStop(0.6, 'rgba(0,0,0,0.22)'); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, W, H);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rotY || 0; add(m, x, 0.012, z); return m;
  }
  // max: the widest the text may be; longer text is set smaller, so that it never runs over the edge
  function stencil(g, text, x, y, size, color, align, max) {
    g.font = `bold ${size}px ${FONT}`; if (max) { const w = g.measureText(text).width; if (w > max) g.font = `bold ${size * max / w}px ${FONT}`; } g.fillStyle = color || '#6b665c'; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(text, x, y);
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // something standing against the round wall at angle a (0 = south, the airlock; π = north, the console), facing the room
  function atWall(obj, a, inset, y, room) {                       // room: the laboratory, or HAB-01 when left out
    const o = room || { CX: 0, CZ: 0, R }, r = o.R - inset; obj.position.set(o.CX + Math.sin(a) * r, y || 0, o.CZ + Math.cos(a) * r); obj.rotation.y = a + Math.PI; scene.add(obj); return obj;
  }

  // ---- rack faces: drawn once on canvases, as on the ISS (labels in capitals, LEDs, grilles, valves)
  function rackFace(kind) {
    return canvasTex(kind === 'glove' ? 384 : 256, 512, (g, w, h) => {
      g.fillStyle = '#dcd8cf'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#a9a499'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
      const panel = (y, ph, title, color) => {
        g.fillStyle = color || '#e9e6de'; g.fillRect(14, y, w - 28, ph); g.strokeStyle = '#a9a499'; g.lineWidth = 2; g.strokeRect(14, y, w - 28, ph);
        g.fillStyle = '#8f8a7f'; for (const [px, py] of [[20, y + 6], [w - 24, y + 6], [20, y + ph - 10], [w - 24, y + ph - 10]]) g.fillRect(px, py, 4, 4);
        if (title) stencil(g, title, 26, y + 18, 16, '#2c2a26', 'left', w - 52);
      };
      const grille = (x, y, ww, hh) => { g.fillStyle = '#3c3e43'; g.fillRect(x, y, ww, hh); g.strokeStyle = '#6b6e75'; g.lineWidth = 2; for (let yy = y + 5; yy < y + hh; yy += 7) { g.beginPath(); g.moveTo(x + 3, yy); g.lineTo(x + ww - 3, yy); g.stroke(); } };
      const led = (x, y, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); };
      if (kind === 'eclss') {
        stencil(g, 'LIFE SUPPORT · ECLSS', w / 2, 26, 17, '#b5532b', 'center');
        panel(44, 130, 'CO₂ REMOVAL');
        stencil(g, 'amine swing bed A / B', 26, 82, 13, '#5a524b', 'left', 122); stencil(g, 'RUN', 54, 112, 13, '#5a524b');
        panel(184, 120, 'O₂ SUPPLY · N₂ / Ar MAKE-UP');
        panel(314, 70, 'TRACE CONTAMINANT CONTROL');
        led(40, 360, '#3fd06a'); stencil(g, 'CHARCOAL BED  ·  CATALYTIC OXIDISER', 52, 360, 13, '#5a524b', 'left', 178);
        panel(394, 106, 'CABIN FAN', '#d0ccc2'); grille(28, 424, 118, 66);
      } else if (kind === 'water') {
        stencil(g, 'WATER RECOVERY', w / 2, 26, 18, '#2a62b0', 'center');
        panel(44, 96, 'URINE PROCESSOR'); stencil(g, 'vapour compression distillation', 26, 84, 12, '#5a524b'); stencil(g, 'RUN', 54, 116, 13, '#5a524b');
        panel(150, 120, 'WATER PROCESSOR');
        panel(280, 92, 'RECOVERY RATE'); stencil(g, 'share of the', 26, 326, 13, '#5a524b'); stencil(g, 'used water', 26, 342, 13, '#5a524b'); stencil(g, 'made clean', 26, 358, 13, '#5a524b');
        panel(382, 118, 'PUMPS', '#d0ccc2'); grille(40, 410, 80, 76); grille(136, 410, 80, 76);
      } else if (kind === 'stow') {
        stencil(g, 'STOWAGE', w / 2, 26, 18, '#2c2a26', 'center');
        const bags = [['FAN MOTOR', '#e9e2cf'], ['HEATER RELAYS', '#e9e2cf'], ['LEAK PATCHES', '#e9e2cf'], ['CLOTHING', '#dbe3e9'], ['HYGIENE', '#dbe3e9'], ['BEDDING', '#dbe3e9']];
        bags.forEach(([t, c], i) => {
          const x = 18 + (i % 2) * 112, y = 48 + Math.floor(i / 2) * 150;
          g.fillStyle = c; rrect(g, x, y, 104, 140, 12); g.fill(); g.strokeStyle = '#a49c8b'; g.lineWidth = 2; g.stroke();
          g.strokeStyle = '#8a8270'; g.setLineDash([5, 4]); rrect(g, x + 6, y + 6, 92, 128, 9); g.stroke(); g.setLineDash([]);
          g.fillStyle = '#f7f5ef'; g.fillRect(x + 12, y + 50, 80, 28); stencil(g, t, x + 52, y + 64, 15, '#2c2a26', 'center', 74);
          g.fillStyle = '#3c3e43'; g.fillRect(x + 42, y + 12, 20, 6);
        });
      } else if (kind === 'med') {
        stencil(g, 'MEDICAL · EMERGENCY', w / 2, 26, 16, '#2f7a45', 'center');
        panel(44, 150, 'MEDICAL KIT'); g.fillStyle = '#2f7a45'; g.fillRect(108, 96, 40, 12); g.fillRect(122, 82, 12, 40);
        stencil(g, 'defibrillator · drugs · dosimeters', 26, 175, 14, '#5a524b', 'left', 204);
        panel(204, 120, 'PORTABLE BREATHING APPARATUS'); g.fillStyle = '#e0a030'; rrect(g, 40, 236, 70, 74, 10); g.fill(); rrect(g, 146, 236, 70, 74, 10); g.fill();
        stencil(g, 'PBA', 75, 274, 14, '#2c2a26', 'center'); stencil(g, 'PBA', 181, 274, 14, '#2c2a26', 'center');
        panel(334, 160, 'FIRE PORT · SMOKE DETECTOR'); g.fillStyle = '#b23a2a'; g.beginPath(); g.arc(70, 420, 22, 0, Math.PI * 2); g.fill();
        stencil(g, 'insert the extinguisher', 104, 410, 14, '#5a524b', 'left', 126); stencil(g, 'nozzle here', 104, 430, 12.5, '#5a524b');
      } else if (kind === 'glove') {
        stencil(g, 'GLOVEBOX · LIFE SCIENCE', w / 2, 26, 19, '#2c6e9b', 'center');
        panel(44, 340, '', '#dfe6e6'); stencil(g, 'KEEP SEALED · NOTHING ALIVE LEAVES THIS BOX', w / 2, 370, 13, '#b5532b', 'center', w - 50);
        panel(394, 106, 'AIR FILTERS', '#d0ccc2'); grille(28, 426, 150, 64); led(200, 440, '#3fd06a'); stencil(g, 'pressure below', 214, 440, 14, '#5a524b'); stencil(g, 'that of the room', 214, 460, 14, '#5a524b');
      } else if (kind === 'cold') {
        stencil(g, 'SAMPLE FREEZER', w / 2, 26, 18, '#2a62b0', 'center');
        panel(44, 60, 'TEMPERATURE'); stencil(g, '−20 °C', w - 34, 82, 24, '#2a62b0', 'right');
        ['DRIED TARDIGRADES', 'SEEDS', 'STARTER CULTURES', 'MARTIAN SAMPLES'].forEach((t, i) => { const y = 114 + i * 97; g.fillStyle = '#eef3f6'; rrect(g, 18, y, w - 36, 88, 12); g.fill(); g.strokeStyle = '#93a4ae'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#5d6066'; rrect(g, w / 2 - 34, y + 14, 68, 12, 6); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(40, y + 40, w - 80, 32); stencil(g, t, w / 2, y + 57, 17, '#2c2a26', 'center', w - 92); });
      } else if (kind === 'steril') {
        stencil(g, 'STEAM STERILISER', w / 2, 26, 18, '#b5532b', 'center');
        panel(44, 250, '', '#d5d2ca'); g.fillStyle = '#8d9096'; g.beginPath(); g.arc(w / 2, 168, 100, 0, 7); g.fill(); const q = g.createRadialGradient(w / 2 - 30, 135, 10, w / 2, 168, 92); q.addColorStop(0, '#f4f5f6'); q.addColorStop(1, '#a5a9ae'); g.fillStyle = q; g.beginPath(); g.arc(w / 2, 168, 88, 0, 7); g.fill();
        g.fillStyle = '#6b6e75'; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 94, 168 + Math.sin(a) * 94, 5, 0, 7); g.fill(); }
        panel(304, 84, '121 °C · 30 min'); led(40, 360, '#3fd06a'); stencil(g, 'DOOR LOCKED WHILE HOT', 52, 360, 13, '#5a524b', 'left', 176);
        panel(398, 102, 'SEALED WASTE'); g.fillStyle = '#d7a32c'; rrect(g, 40, 430, w - 80, 56, 12); g.fill(); stencil(g, 'STERILE', w / 2, 458, 20, '#2c2a26', 'center');
      }
    });
  }
  function rack(kind, a, w, h, depth, room) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(rgeo(w, h, depth), [lam(0xb9b4a9), lam(0xb9b4a9), lam(0xc9c4b8), lam(0xb9b4a9), lam(0xffffff, { map: rackFace(kind) }), lam(0xb9b4a9)]);
    body.position.y = h / 2; g.add(body);
    const trim = box(w + 0.04, 0.05, depth + 0.04, 0x8d8a84); trim.position.y = h + 0.02; g.add(trim);
    for (const sx of [-1, 1]) { const hd = X.handle(0.5, 0.045, 0.011, X.metal(0x3565a0), true); hd.position.set(sx * (w / 2 - 0.018), 1.15, depth / 2 - 0.004); g.add(hd); }
    const kick = X.M(X.rb(w - 0.06, 0.07, 0.03, 0.013), X.rubber(0x4b4e54), 0, 0.05, depth / 2 + 0.004); g.add(kick);
    g.userData.size = [w, h, depth]; atWall(g, a, depth / 2 + 0.08, 0.0, room);
    contactShadow(w * 1.25, depth * 1.8, g.position.x - Math.sin(a) * 0.1, g.position.z - Math.cos(a) * 0.1, -a);
    return g;
  }

  // ---- a round dial with a needle that follows the simulation. at: centre on the rack face in the units of rackFace, r: radius in the same units
  const DIAL0 = -Math.PI * 0.75, DIAL = -Math.PI * 1.5;          // the needle runs clockwise from lower left to lower right
  function dial(rk, at, r, o) {
    const [w, h, depth] = rk.userData.size, rm = r * w / 256, g = new THREE.Group();
    const face = canvasTex(256, 256, (c, W) => {
      const m = W / 2; c.fillStyle = '#fbf9f2'; c.beginPath(); c.arc(m, m, m, 0, 7); c.fill();
      const ang = v => Math.PI * (0.75 + 1.5 * (v - o.min) / (o.max - o.min));
      for (const [a, b, col] of o.zones || []) { c.strokeStyle = col; c.lineWidth = 13; c.beginPath(); c.arc(m, m, 113, ang(a), ang(b)); c.stroke(); }
      c.strokeStyle = '#1d1a18'; const n = o.steps * (o.minor || 5);
      for (let i = 0; i <= n; i++) { const a = Math.PI * (0.75 + 1.5 * i / n), big = i % (o.minor || 5) === 0; c.lineWidth = big ? 5 : 2; c.beginPath(); c.moveTo(m + Math.cos(a) * 119, m + Math.sin(a) * 119); c.lineTo(m + Math.cos(a) * (big ? 97 : 106), m + Math.sin(a) * (big ? 97 : 106)); c.stroke(); }
      for (let i = 0; i <= o.steps; i++) { const a = Math.PI * (0.75 + 1.5 * i / o.steps), v = o.min + (o.max - o.min) * i / o.steps; stencil(c, v.toFixed(o.dec || 0), m + Math.cos(a) * 76, m + Math.sin(a) * 76, 25, '#1d1a18', 'center'); }
      stencil(c, o.name, m, 211, 25, '#1d1a18', 'center', 116); stencil(c, o.unit, m, 236, 19, '#5a524b', 'center', 80);
    });
    const f = new THREE.Mesh(new THREE.CircleGeometry(rm, 64), basic(0xf2efe8, { map: face })); g.add(f);
    const bezel = X.ring(rm * 1.03, rm * 0.085, X.metal(0x55585e), 0, 0, 0.004); bezel.rotation.x = 0; g.add(bezel);
    const needle = new THREE.Group(); needle.position.z = rm * 0.07; g.add(needle);
    const hand = X.M(X.plate(s => { s.moveTo(-0.22, -0.045); s.lineTo(0.5, -0.03); s.lineTo(0.8, 0); s.lineTo(0.5, 0.03); s.lineTo(-0.22, 0.045); }, 0.02, 0.006), basic(0xb3261a)); hand.scale.setScalar(rm); needle.add(hand);
    const hub = cyl(rm * 0.1, rm * 0.1, rm * 0.09, 0x2c2e33, 24); hub.rotation.x = Math.PI / 2; hub.position.z = rm * 0.08; g.add(hub);
    needle.rotation.z = DIAL0 + Math.PI * 2;
    g.position.set((at[0] / 256 - 0.5) * w, h * (1 - at[1] / 512), depth / 2 + 0.006); rk.add(g);
    dyn.dials.push({ needle, o });
  }
  // a small lamp on a rack: green while the device runs, red when it has stopped
  function runLamp(rk, at, ok) {
    const [w, h, depth] = rk.userData.size, m = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), basic(0x3fd06a));
    m.position.set((at[0] / 256 - 0.5) * w, h * (1 - at[1] / 512), depth / 2 + 0.004); rk.add(m); dyn.lamps.push({ m, ok });
  }
  const lifeOn = () => { const L = MS.sim.last() || {}; return L.fr && L.fr.life != null ? L.fr.life : 1; };          // share of its power that life support gets
  const fanOn = s => MS.faults && MS.faults.is(s, 'fan') ? 0 : lifeOn();
  function buildDials(ec, wa) {
    const G = '#3a9a55', Y = '#e0a030', B = '#c0392b';
    dial(ec, [198, 114], 41, { name: 'CO₂', unit: 'kPa', min: 0, max: 2, steps: 4, dec: 1, zones: [[0, 0.53, G], [0.53, 1, Y], [1, 2, B]], get: s => s.base.pCO2 });
    dial(ec, [74, 254], 43, { name: 'O₂', unit: 'kPa', min: 0, max: 30, steps: 3, zones: [[0, 16, B], [16, 17, Y], [17, 25, G], [25, 30, Y]], get: s => s.base.pO2 });
    dial(ec, [182, 254], 43, { name: 'BUFFER', unit: 'kg N₂ / Ar', min: 0, max: 60, steps: 3, minor: 4, zones: [[0, 3, B], [3, 10, Y], [10, 60, G]], get: s => s.base.buffer });
    dial(ec, [198, 452], 39, { name: 'AIR FLOW', unit: '%', min: 0, max: 100, steps: 4, zones: [[0, 30, B], [30, 80, Y], [80, 100, G]], get: s => fanOn(s) * 100 });
    dial(wa, [74, 222], 41, { name: 'WATER', unit: 'kg', min: 0, max: 600, steps: 3, zones: [[0, 50, B], [50, 100, Y], [100, 600, G]], get: s => s.base.water });
    dial(wa, [182, 222], 41, { name: 'POWER', unit: 'kW', min: 0, max: 1.5, steps: 3, dec: 1, get: () => ((MS.sim.last() || {}).kw || {}).life || 0 });
    dial(wa, [194, 330], 37, { name: 'CLEAN', unit: '%', min: 0, max: 100, steps: 4, zones: [[80, 100, G]], get: () => lifeOn() > 0.05 ? MS.sim.P.RECYCLE * 100 : 0 });
    runLamp(ec, [40, 112], s => fanOn(s) > 0.3); runLamp(ec, [40, 360], s => fanOn(s) > 0.3); runLamp(wa, [40, 116], () => lifeOn() > 0.3);
  }
  function moveDials(s, dt) {
    for (const d of dyn.dials) {
      const v = Math.max(0, Math.min(1, ((d.o.get(s) || 0) - d.o.min) / (d.o.max - d.o.min))), to = Math.PI * 2 + DIAL0 + DIAL * v;
      d.needle.rotation.z = d.set ? d.needle.rotation.z + (to - d.needle.rotation.z) * Math.min(1, dt * 3) : to; d.set = true;          // the needle swings over, it does not jump
    }
    for (const l of dyn.lamps) l.m.material.color.setHex(l.ok(s) ? 0x3fd06a : 0xd03a28);
  }

  // ---- the glovebox in the laboratory: a lit chamber behind glass and two ports with gloves (js/lab.js draws what is inside)
  function buildGlovebox(rk) {
    const z = rk.userData.size[2] / 2, y = 1.42, W = 1.16, Hh = 0.58, fr = X.metal(0x8d9096), g = new THREE.Group(); g.position.set(0, 0, z); rk.add(g);
    dyn.gbox = liveCanvas(1024, 544);
    put(g, new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), basic(0xffffff, { map: dyn.gbox.t })), 0, y, 0.008);
    for (const s of [-1, 1]) { put(g, new THREE.Mesh(X.rb(W + 0.07, 0.036, 0.04, 0.016), fr), 0, y + s * (Hh / 2 + 0.012), 0.012); put(g, new THREE.Mesh(X.rb(0.036, Hh + 0.05, 0.04, 0.016), fr), s * (W / 2 + 0.014), y, 0.012); }
    for (const s of [-1, 1]) {
      const c = new THREE.Group(); put(g, c, s * 0.27, 0.92, 0.006); c.scale.setScalar(1.25);
      const rim = X.ring(0.09, 0.013, fr, 0, 0, 0.006); rim.rotation.x = 0; c.add(rim);
      put(c, new THREE.Mesh(new THREE.CircleGeometry(0.086, 40), basic(0x23211f)), 0, 0, 0.002);
      const cuff = X.M(X.turned([[0.0001, -0.001], [0.02, 0], [0.045, 0.006], [0.06, 0.016], [0.07, 0.02], [0.079, 0.012], [0.084, 0]], 40), X.rubber(0xb0683a)); cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.005; c.add(cuff);          // the glove, pulled in by the lower pressure inside
    }
  }
  function drawGlovebox(s) { const k = MS.lab.signature(s); if (dyn.gboxKey === k) return; dyn.gboxKey = k; MS.lab.drawChamber(dyn.gbox.g, 1024, 544, s); dyn.gbox.t.needsUpdate = true; }

  // ---- the radiation shelter: a crawl space under the floor, 2.0 × 0.9 × 0.9 m, with water tanks in the walls and above it
  const SHL = { x: -1.0, z: 1.6, l: 2.0, w: 0.9, h: 0.9, y: -1.45 };       // y: its floor
  function buildShelter() {
    const g = new THREE.Group(); g.position.set(SHL.x, SHL.y, SHL.z); scene.add(g); dyn.shelter = g; g.visible = false;
    const shell = new THREE.Mesh(new THREE.BoxGeometry(SHL.l + 0.12, SHL.h + 0.12, SHL.w + 0.12), lam(0x8f9aa3, { side: THREE.BackSide })); shell.position.y = SHL.h / 2; g.add(shell);
    const tankTex = canvasTex(512, 480, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e6edf1'); gr.addColorStop(1, '#c3d0d8'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#4f8fc0'; rrect(c, 40, 70, 34, 340, 16); c.fill(); c.fillStyle = 'rgba(255,255,255,0.45)'; rrect(c, 47, 80, 8, 320, 4); c.fill();
      c.strokeStyle = '#59646c'; c.lineWidth = 4; rrect(c, 40, 70, 34, 340, 16); c.stroke(); stencil(c, 'FULL', 57, 48, 20, '#2c3a44', 'center');
      stencil(c, 'WATER JACKET', 290, 200, 42, '#2a5b86', 'center', 380); stencil(c, 'radiation shield · do not drain', 290, 246, 23, '#4a5a66', 'center', 380);
    });
    const tank = (w, h) => new THREE.Mesh(rgeo(w, h, 0.06, 0.028), [lam(0xd4dee4), lam(0xd4dee4), lam(0xd4dee4), lam(0xd4dee4), lam(0xffffff, { map: tankTex }), lam(0xd4dee4)]);
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) { const q = tank(0.97, 0.86); q.position.set(sx * 0.5, SHL.h / 2, sz * SHL.w / 2); q.rotation.y = sz > 0 ? Math.PI : 0; g.add(q); }
    for (const sx of [-1, 1]) { const q = X.M(X.rb(0.62, 0.06, 0.86, 0.028), X.plastic(0xd4dee4), sx * 0.68, SHL.h, 0); g.add(q); }
    g.add(X.M(X.rb(0.66, 0.05, 0.8, 0.02), X.metal(0x8e8b85), 0, SHL.h + 0.01, 0));                                  // the hatch from below, with its wheel
    g.add(X.ring(0.15, 0.014, X.metal(0xd7832b), 0, SHL.h - 0.06, 0)); g.add(X.M(X.sweep([X.V(-0.15, 0, 0), X.V(0, -0.006, 0), X.V(0.15, 0, 0)], 0.011, { n: 16, m: 10 }), X.metal(0xd7832b), 0, SHL.h - 0.06, 0));
    for (const sx of [-1, 1]) g.add(X.M(X.rb(0.05, 0.86, 0.86, 0.02), X.plastic(0xcfd8dd), sx * SHL.l / 2, SHL.h / 2, 0));
    g.add(X.M(X.rb(1.9, 0.09, 0.82, 0.04), X.fabric(0x3f5f78), 0, 0.045, 0)); g.add(X.M(X.rb(0.34, 0.1, 0.52, 0.05), X.fabric(0xe9e6de), -0.74, 0.12, 0));   // mattress and pillow
    for (const sz of [-1, 1]) { const l = new THREE.Mesh(rgeo(1.6, 0.03, 0.04, 0.012), basic(0xfff3dc)); l.position.set(0, SHL.h - 0.075, sz * 0.4); g.add(l); }
    const lamp = new THREE.PointLight(0xfff0dc, 0.75, 3, 1.4); lamp.position.set(0, SHL.h - 0.18, 0); g.add(lamp);
    const live = liveCanvas(768, 480); live.g.scale(2, 2); dyn.dose = live;
    const box2 = X.M(X.rb(0.03, 0.4, 0.62, 0.012), X.plastic(0x2c2e33), SHL.l / 2 - 0.035, 0.5, 0); g.add(box2);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.35), basic(0xffffff, { map: live.t })); face.rotation.y = -Math.PI / 2; face.position.set(SHL.l / 2 - 0.052, 0.5, 0); g.add(face);
  }
  function drawDose(s) {
    const { g, t } = dyn.dose, w = 384, h = 240, f = U().f, P = MS.sim.P, sh = MS.sim.shielding(s), spe = s.weather.spe > 0, r = s.weather.speRate || 1;
    screenFrame(g, w, h, 'DOSIMETER · SHELTER', spe ? 'SOLAR EVENT' : 'QUIET', spe);
    const gcr = P.DOSE_DAY / 24;
    [['Outside', gcr + (spe ? r : 0), spe ? C_BAD : C_TXT], ['In the habitat', gcr * sh.gcr + (spe ? r * sh.hull : 0), spe ? C_WARN : C_TXT], ['In the shelter', gcr * sh.gcr + (spe ? r * sh.shelter : 0), C_OK]].forEach(([n, v, c], i) => { stencil(g, n, 16, 74 + i * 38, 20, C_TXT); stencil(g, `${f(v, 3)} mSv/h`, w - 16, 74 + i * 38, 22, c, 'right'); });
    stencil(g, spe ? `Event: about ${f(s.weather.spe / 60, 1)} h to go` : 'No solar particle event', 16, 194, 18, spe ? C_WARN : C_DIM); stencil(g, `Your dose today: ${f(s.dose.today, 2)} mSv`, 16, 220, 18, C_DIM);
    t.needsUpdate = true;
  }

  // ---- the views through the windows: the land outside, drawn from the place of the window (one window at a time)
  function pane(a) { const rt = new THREE.WebGLRenderTarget(512, 512); rt.texture.generateMipmaps = false; rt.texture.minFilter = THREE.LinearFilter; return { a, rt }; }

  function windowAt(a, room) {
    const o = room || { CX: 0, CZ: 0, R }, X0 = o.CX, Z0 = o.CZ, at = (m, r) => { m.position.set(X0 + Math.sin(a) * r, 1.6, Z0 + Math.cos(a) * r); m.lookAt(X0, 1.6, Z0); scene.add(m); return m; };
    const live = pane(a); if (room) live.from = room.OUT;                          // the picture is taken from beside the module itself
    at(new THREE.Mesh(new THREE.CircleGeometry(0.43, 64), basic(0xffffff, { map: live.rt.texture })), o.R - 0.02);
    at(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 64, 1, true), lam(0x6f6b64, { side: THREE.DoubleSide })), o.R - 0.08).rotateX(Math.PI / 2);
    const rim = at(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 20, 64), lam(0x8d8a84)), o.R - 0.16);
    for (let k = 0; k < 8; k++) { const bolt = cyl(0.018, 0.018, 0.03, 0x55524c, 6), b = k / 8 * Math.PI * 2; bolt.position.set(Math.cos(b) * 0.5, Math.sin(b) * 0.5, 0.06); bolt.rotation.x = Math.PI / 2; rim.add(bolt); }
    const shutter = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), basic(0x3c3e43)); shutter.position.set(0, -0.62, 0.04); rim.add(shutter);
    dyn.windows.push(live);
  }

  // ---- the laboratory LAB-02, west of the habitat: the same scene, behind a tunnel like the one to the greenhouse
  function microscope() {
    const g = new THREE.Group(), white = X.plastic(0xeceae3), dark = X.plastic(0x34373c), alu = X.metal(0xa9adb2), m = (geo, mt, x, y, z) => { const o = X.M(geo, mt, x, y, z); g.add(o); return o; };
    m(X.rb(0.2, 0.045, 0.27, 0.02), white, 0, 0.0225, 0);
    m(X.sweep([X.V(0, 0.04, -0.09), X.V(0, 0.17, -0.115), X.V(0, 0.29, -0.09), X.V(0, 0.33, -0.01)], 0.03, { n: 40, m: 18, cap: true }), white);
    m(X.rb(0.15, 0.014, 0.14, 0.006), dark, 0, 0.145, 0.03); m(X.rb(0.075, 0.003, 0.025, 0.001), basic(0xcfe6ee), 0, 0.154, 0.03);
    m(X.rb(0.11, 0.07, 0.12, 0.026), white, 0, 0.335, 0.02);
    const nose = m(X.turned([[0.0001, -0.02], [0.03, -0.018], [0.036, 0], [0.03, 0.02], [0.0001, 0.021]], 32), alu, 0, 0.285, 0.03);
    for (const [a, l] of [[0, 0.06], [2.1, 0.045], [4.2, 0.05]]) { const o = X.M(X.turned([[0.005, -l], [0.009, -l * 0.8], [0.011, 0]], 24), a ? dark : alu, Math.sin(a) * 0.018, -0.012, Math.cos(a) * 0.018); o.rotation.set(Math.cos(a) * -0.25, 0, Math.sin(a) * 0.25); nose.add(o); }
    for (const s of [-1, 1]) { const e = m(new THREE.CylinderGeometry(0.014, 0.016, 0.1, 24), dark, s * 0.032, 0.395, 0.07); e.rotation.x = 0.85; const k = m(X.turned([[0.0001, 0.012], [0.024, 0.011], [0.027, 0], [0.024, -0.011], [0.0001, -0.012]], 28), dark, s * 0.05, 0.12, -0.1); k.rotation.z = Math.PI / 2; }
    m(new THREE.SphereGeometry(0.022, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), basic(0xfff6d8), 0, 0.045, 0.04);
    return g;
  }
  function labBench() {
    const g = new THREE.Group(), body = X.plastic(0xd3cfc5), front = X.plastic(0xe8e5dc), alu = X.metal(0xa9adb2), m = (geo, mt, x, y, z) => { const o = X.M(geo, mt, x, y, z); g.add(o); return o; };
    for (const s of [-1, 1]) { m(X.rb(0.62, 0.8, 0.56, 0.03), body, s * 0.62, 0.45, 0); for (let i = 0; i < 3; i++) { m(X.rb(0.56, 0.23, 0.024, 0.011), front, s * 0.62, 0.7 - i * 0.25, 0.284); const h = X.handle(0.18, 0.028, 0.008, alu); h.rotation.z = Math.PI / 2; h.position.set(s * 0.62, 0.76 - i * 0.25, 0.294); g.add(h); } }
    m(X.rb(2.0, 0.045, 0.68, 0.02), X.plastic(0x54636b), 0, 0.875, 0);
    const mic = microscope(); mic.scale.setScalar(1.25); mic.position.set(0, 0.897, 0.02); g.add(mic);
    // a rack of tubes, a pipette on its stand, a notebook with a pencil
    m(X.rb(0.3, 0.05, 0.1, 0.018), X.plastic(0x2a62b0), -0.62, 0.925, 0.05);
    for (let i = 0; i < 6; i++) { m(new THREE.CylinderGeometry(0.014, 0.012, 0.12, 20), new THREE.MeshPhongMaterial({ color: 0xe6f1f4, transparent: true, opacity: 0.55, shininess: 90 }), -0.745 + i * 0.05, 0.985, 0.05); m(new THREE.CylinderGeometry(0.0115, 0.0105, 0.045, 18), X.plastic([0xe6dcc0, 0xa5633f, 0xb4552c][i % 3]), -0.745 + i * 0.05, 0.955, 0.05); m(X.turned([[0.0001, 0.02], [0.013, 0.018], [0.016, 0.01], [0.016, 0]], 20), X.plastic(0x2a62b0), -0.745 + i * 0.05, 1.045, 0.05); }
    m(X.rb(0.24, 0.018, 0.17, 0.007), X.plastic(0xf4f1e6), 0.6, 0.907, 0.12).rotation.y = 0.2; const pen = m(new THREE.CylinderGeometry(0.005, 0.005, 0.17, 12), X.plastic(0xd7832b), 0.62, 0.922, 0.12); pen.rotation.set(Math.PI / 2, 0, 0.7);
    m(X.turned([[0.0001, 0.012], [0.05, 0.01], [0.058, 0]], 32), alu, 0.36, 0.898, -0.12); m(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 14), alu, 0.36, 1.05, -0.12); m(X.sweep([X.V(0.39, 1.21, -0.1), X.V(0.39, 1.1, -0.1), X.V(0.39, 0.96, -0.1)], u => [0.016 - 0.012 * u, 0.016 - 0.012 * u], { n: 30, m: 14, cap: true }), front);
    return g;
  }
  function buildLab(floorTex, wallMat) {
    const { CX, CZ } = LB, r = LB.R, edgeA = Math.asin(0.66 / r);
    for (const [x, z, i] of [[CX, CZ, 0.55], [CX - 2.2, CZ, 0.3]]) { const l = new THREE.PointLight(0xfff4e6, i, 7.5, 1.4); l.position.set(x, 2.7, z); scene.add(l); dyn.lights.push({ l, base: i }); }
    const fl = new THREE.Mesh(new THREE.CircleGeometry(r, 64), lam(0xe8eef0, { map: floorTex })); fl.rotation.x = -Math.PI / 2; add(fl, CX, 0, CZ);
    const mat = new THREE.Mesh(new THREE.RingGeometry(r - 1.0, r, 96, 1), lam(0x55656d)); mat.rotation.x = -Math.PI / 2; add(mat, CX, 0.005, CZ);
    const edge = new THREE.Mesh(new THREE.RingGeometry(r - 1.03, r - 0.99, 96, 1), lam(0x2c6e9b)); edge.rotation.x = -Math.PI / 2; add(edge, CX, 0.007, CZ);
    add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, ROOM_H, 96, 1, true, Math.PI / 2 + edgeA, Math.PI * 2 - 2 * edgeA), wallMat), CX, ROOM_H / 2, CZ);
    // both doorways: deep frames, lintels, a sign on the side of the habitat
    for (const [x, w] of [[-(R - 0.1), 0.5], [CX + r - 0.02, 0.5]]) { for (const s of [-1, 1]) add(box(w, 2.1, 0.12, 0x8d8a84), x, 1.05, CZ + s * 0.63); add(box(w, ROOM_H - 2.05, 1.38, 0xd9d5cb), x, 2.05 + (ROOM_H - 2.05) / 2, CZ); }
    const sign = (text, x, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.2), lam(0xffffff, { map: canvasTex(500, 100, (g, w, h) => { g.fillStyle = '#2c6e9b'; g.fillRect(0, 0, w, h); stencil(g, text, w / 2, h / 2 + 3, 58, '#ffffff', 'center', w - 40); }) })); m.rotation.y = ry; add(m, x, 2.2, CZ); };
    sign('LABORATORY', -(R - 0.36), Math.PI / 2); sign('TO HAB-01', CX + r - 0.28, -Math.PI / 2);
    dyn.labTunnel = tunnel('LAB-02', 'LABORATORY'); dyn.labTunnel.g.rotation.y = Math.PI; add(dyn.labTunnel.g, -R, 0, CZ);
    add(box(0.3, 0.02, 1.1, 0x8f8c84), CX + r + 0.03, 0.008, CZ);
    // ceiling lights, a ring duct
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2, x = CX + Math.sin(a) * 2.1, z = CZ + Math.cos(a) * 2.1, fr = box(1.3, 0.05, 0.5, 0xb9b4a9); fr.rotation.y = a; add(fr, x, ROOM_H - 0.03, z); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.38), basic(0xfffbee)); p.rotation.x = Math.PI / 2; p.rotation.z = -a; add(p, x, ROOM_H - 0.06, z); dyn.panels.push(p); }
    const duct = new THREE.Mesh(new THREE.TorusGeometry(r - 0.4, 0.12, 16, 96), lam(0xd0ccc2)); duct.rotation.x = Math.PI / 2; add(duct, CX, ROOM_H - 0.18, CZ);
    const pts = []; for (let i = 0; i <= 80; i++) { const a = Math.PI / 2 + edgeA + 0.05 + (Math.PI * 2 - 2 * edgeA - 0.1) * i / 80; pts.push(X.V(CX + Math.sin(a) * (r - 0.1), 1.0, CZ + Math.cos(a) * (r - 0.1))); } scene.add(X.M(X.sweep(pts, 0.022, { n: 200, m: 10 }), lam(0x9a968c)));
    for (const a of LB.WINDOWS) windowAt(a, LB);
    // the glovebox opposite the door, the freezer and the steriliser to the south, the bench with the microscope to the north
    buildGlovebox(rack('glove', -Math.PI / 2, 1.5, 2.0, 0.7, LB)); rack('cold', 0.42, 0.9, 1.95, 0.6, LB); rack('steril', -0.42, 0.9, 1.95, 0.6, LB);
    const b = labBench(); atWall(b, Math.PI, 0.5, 0, LB); contactShadow(2.5, 1.2, b.position.x, b.position.z);
    const ch = add(X.chair(), CX + 0.75, 0, CZ - 2.5); ch.rotation.y = Math.PI - 0.5; contactShadow(0.95, 0.95, CX + 0.75, CZ - 2.5);
  }

  function build() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a2724);
    dyn.amb = new THREE.AmbientLight(0xfff6ea, 0.3); scene.add(dyn.amb);
    dyn.hemi = new THREE.HemisphereLight(0xfff8f0, 0x6e675f, 0.3); scene.add(dyn.hemi);
    dyn.lights = [];
    for (const [x, z, i] of [[0, 0, 0.5], [0, -3, 0.35], [-2.6, 1.6, 0.3], [2.6, 1.6, 0.3]]) { const l = new THREE.PointLight(0xfff4e6, i, 9, 1.4); l.position.set(x, 2.75, z); scene.add(l); dyn.lights.push({ l, base: i }); }
    const la = new THREE.PointLight(0xfff4e6, 0.5, 6, 1.2); la.position.set(0, 2.2, 7.7); scene.add(la); dyn.lights.push({ l: la, base: 0.5, lock: true });
    dyn.redLight = new THREE.PointLight(0xff3020, 0, 12, 1.2); dyn.redLight.position.set(0, 2.6, 0); scene.add(dyn.redLight);

    // ---- floor: diamond-tread plates in the middle, a dark rubber ring, the hatch to the radiation shelter below
    const floorTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#9d9a93'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#b3b0a8'; for (let y = 6; y < h; y += 16) for (let x = (y / 16 % 2) * 8 + 4; x < w; x += 16) { g.save(); g.translate(x, y); g.rotate(0.7); g.fillRect(-4, -1.2, 8, 2.4); g.restore(); }
      g.strokeStyle = '#6e6b65'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2);
      g.fillStyle = '#75726c'; for (const [x, y] of [[8, 8], [w - 12, 8], [8, h - 12], [w - 12, h - 12]]) g.fillRect(x, y, 4, 4);
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(5, 5);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 48), lam(0xffffff, { map: floorTex }));
    floor.rotation.x = -Math.PI / 2; add(floor, 0, 0, 0);
    const mat = new THREE.Mesh(new THREE.RingGeometry(R - 1.3, R, 96, 1), lam(0x4f5257)); mat.rotation.x = -Math.PI / 2; add(mat, 0, 0.005, 0);
    const edge = new THREE.Mesh(new THREE.RingGeometry(R - 1.33, R - 1.29, 96, 1), lam(0xd7832b)); edge.rotation.x = -Math.PI / 2; add(edge, 0, 0.007, 0);
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, sm = box(1.28, 0.004, 0.02, 0x3e4045); sm.rotation.y = -a + Math.PI / 2; add(sm, Math.sin(a) * (R - 0.65), 0.008, Math.cos(a) * (R - 0.65)); }
    const hatchTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#8e8b85'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c2a26'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#222' : '#e1b52c'; g.save(); g.beginPath(); g.rect(12, 12, w - 24, 18); g.clip(); g.translate(12 + i * 22, 12); g.transform(1, 0, -0.8, 1, 0, 0); g.fillRect(0, 0, 11, 18); g.restore(); }
      stencil(g, 'RADIATION', w / 2, 100, 32, '#1d1a18', 'center'); stencil(g, 'SHELTER', w / 2, 138, 32, '#1d1a18', 'center'); stencil(g, 'water jacket · 1,200 L', w / 2, 180, 16, '#3c3a36', 'center');
      g.fillStyle = '#55524c'; g.fillRect(w / 2 - 30, 206, 60, 12);
    });
    const lid = X.rb(1.1, 0.035, 1.1, 0.016), hatch = X.M(lid, X.metal(0x8e8b85), -1.0, 0.012, 1.6); scene.add(hatch);      // a flat lid with a wheel sunk into it
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.04), lam(0xffffff, { map: hatchTex })); top.rotation.x = -Math.PI / 2; add(top, -1.0, 0.031, 1.6);
    scene.add(X.ring(0.13, 0.013, X.metal(0xd7832b), -1.0, 0.045, 1.98)); scene.add(X.M(X.sweep([X.V(-0.13, 0, 0), X.V(0, 0.004, 0), X.V(0.13, 0, 0)], 0.01, { n: 16, m: 10 }), X.metal(0xd7832b), -1.0, 0.045, 1.98));

    // ---- wall: off-white panels with seams, fasteners and stencils, a dark kick strip, the orange handrail stripe, shading at top and bottom
    const wallTex = canvasTex(2048, 512, (g, w, h) => {
      const base = g.createLinearGradient(0, 0, 0, h);
      base.addColorStop(0, '#cfccc4'); base.addColorStop(0.12, '#ebe8e0'); base.addColorStop(0.7, '#efece5'); base.addColorStop(0.85, '#dcd8cf'); base.addColorStop(0.86, '#5d6066'); base.addColorStop(1, '#3f4247');
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c2bdb1'; g.lineWidth = 3;
      for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.85); g.stroke(); }
      for (const y of [0.12, 0.45]) { g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke(); }
      g.fillStyle = '#aaa597'; for (let x = 10; x < w; x += 128) for (const y of [h * 0.12 + 8, h * 0.45 + 8, h * 0.8]) { g.fillRect(x, y, 5, 5); g.fillRect(x + 110, y, 5, 5); }
      g.fillStyle = '#d7832b'; g.fillRect(0, h * 0.6, w, 7);
      const labels = ['HAB-01', 'P-12', 'HANDHOLD', 'O₂ ISOL VALVE BEHIND', 'P-13', 'CABLE TRAY ↑', 'P-14', 'NO STOWAGE', 'P-15', 'MLI · DO NOT PUNCTURE', 'P-16', 'PWR BUS B'];
      labels.forEach((t, i) => stencil(g, t, 18 + i * 171, h * 0.53, 15, '#8f897d', 'left', 128));
      g.fillStyle = 'rgba(0,0,0,0.05)'; for (let x = 0; x < w; x += 128) g.fillRect(x + 2, 0, 6, h * 0.85);
    });
    wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(-2, 1);   // negative: the wall is seen from inside, so the stencils read the right way round
    const gap = 0.16;
    // three arcs: open at the airlock (south), at the tunnel to the greenhouse (east) and at the one to the laboratory (west)
    const full = Math.PI * 2 - 2 * gap, e0 = Math.acos((GH.Z + 0.66) / R), e1 = Math.acos((GH.Z - 0.66) / R), wallMat = lam(0xffffff, { map: wallTex, side: THREE.BackSide });
    for (const [a0, a1] of [[gap, e0], [e1, Math.PI * 2 - e1], [Math.PI * 2 - e0, Math.PI * 2 - gap]]) {
      const wg = new THREE.CylinderGeometry(R, R, ROOM_H, 96, 1, true, a0, a1 - a0), uv = wg.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (a0 - gap + uv.getX(i) * (a1 - a0)) / full);
      add(new THREE.Mesh(wg, wallMat), 0, ROOM_H / 2, 0);
    }
    // the way to the greenhouse: a deep frame with a green lintel sign, the tunnel behind it
    for (const sz of [-1, 1]) add(box(0.5, 2.1, 0.12, 0x8d8a84), R - 0.1, 1.05, GH.Z + sz * 0.63);
    add(box(0.5, ROOM_H - 2.05, 1.38, 0xd9d5cb), R - 0.1, 2.05 + (ROOM_H - 2.05) / 2, GH.Z);
    const ghSign = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.2), lam(0xffffff, { map: canvasTex(500, 100, (g, w, h) => { g.fillStyle = '#2f7a45'; g.fillRect(0, 0, w, h); stencil(g, 'GREENHOUSE', w / 2, h / 2 + 3, 58, '#ffffff', 'center', w - 40); }) }));
    ghSign.rotation.y = -Math.PI / 2; add(ghSign, R - 0.36, 2.2, GH.Z);
    dyn.tunnel = tunnel(); add(dyn.tunnel.g, GH.X0, 0, GH.Z);
    dyn.panels = []; dyn.windows = []; buildLab(floorTex, wallMat);
    // handrail all round, except at the door
    for (const [a0, a1] of [[gap + 0.06, e0 - 0.02], [e1 + 0.02, Math.PI * 2 - e1 - 0.02], [Math.PI * 2 - e0 + 0.02, Math.PI * 2 - gap - 0.06]]) {
      const pts = []; for (let i = 0; i <= 80; i++) { const a = a0 + (a1 - a0) * i / 80; pts.push(X.V(Math.sin(a) * (R - 0.1), 1.0, Math.cos(a) * (R - 0.1))); }
      scene.add(X.M(X.sweep(pts, 0.022, { n: 200, m: 10 }), lam(0x9a968c)));
    }
    // door frame and lintel
    add(box(1.9, ROOM_H - 2.15, 0.14, 0xd9d5cb), 0, 2.15 + (ROOM_H - 2.15) / 2, R - 0.06);
    for (const sx of [-1, 1]) add(box(0.12, 2.15, 0.2, 0x8d8a84), sx * 0.86, 1.075, R - 0.04);
    add(box(1.84, 0.1, 0.2, 0x8d8a84), 0, 2.15, R - 0.04);
    const thr = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#222' : '#e1b52c'; g.save(); g.translate(i * 18, 0); g.transform(1, 0, -0.6, 1, 0, 0); g.fillRect(0, 0, 9, h); g.restore(); } });
    const thrM = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.25), lam(0xffffff, { map: thr })); thrM.rotation.x = -Math.PI / 2; add(thrM, 0, 0.015, R - 0.2);

    // ---- ceiling: panels between radial ribs, light panels, the round air diffuser with its fan, a ring duct and cable trays
    const ceilTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#e3e0d8'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c5c0b5'; g.lineWidth = 4;
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * w, h / 2 + Math.sin(a) * h); g.stroke(); }
      for (const r of [0.18, 0.62]) { g.beginPath(); g.arc(w / 2, h / 2, r * w / 2, 0, Math.PI * 2); g.stroke(); }
      const r = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(0.85, 'rgba(0,0,0,0.04)'); r.addColorStop(1, 'rgba(0,0,0,0.25)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
    const ceilL = new THREE.Mesh(new THREE.CircleGeometry(LB.R, 64), lam(0xffffff, { map: ceilTex })); ceilL.rotation.x = Math.PI / 2; add(ceilL, LB.CX, ROOM_H, LB.CZ);
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 64), lam(0xffffff, { map: ceilTex })); ceil.rotation.x = Math.PI / 2; add(ceil, 0, ROOM_H, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) / 6 * Math.PI * 2;
      const fr = box(1.3, 0.05, 0.5, 0xb9b4a9); fr.rotation.y = -a; add(fr, Math.sin(a) * 2.9, ROOM_H - 0.03, Math.cos(a) * 2.9);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.38), basic(0xfffbee)); p.rotation.x = Math.PI / 2; p.rotation.z = a; add(p, Math.sin(a) * 2.9, ROOM_H - 0.06, Math.cos(a) * 2.9);
      dyn.panels.push(p);
    }
    const diff = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.18, 72, 1, true), lam(0xb9b4a9, { side: THREE.DoubleSide })); add(diff, 0, ROOM_H - 0.09, 0);
    for (let r = 0.1; r < 0.62; r += 0.1) { const o = X.ring(r, 0.008, X.metal(0x9d988c), 0, ROOM_H - 0.18, 0); scene.add(o); }
    for (let i = 0; i < 3; i++) { const o = X.M(X.sweep([X.V(-0.62, 0, 0), X.V(0, -0.012, 0), X.V(0.62, 0, 0)], 0.009, { n: 20, m: 10 }), X.metal(0x9d988c), 0, ROOM_H - 0.175, 0); o.rotation.y = i * Math.PI / 3; scene.add(o); }
    scene.add(X.ring(0.665, 0.035, lam(0xc9c4b8), 0, ROOM_H - 0.17, 0));
    const fan = new THREE.Group(); add(fan, 0, ROOM_H - 0.08, 0);
    for (let i = 0; i < 5; i++) { const b = X.M(X.plate(s => { s.moveTo(0.05, -0.03); s.bezierCurveTo(0.2, -0.1, 0.45, -0.12, 0.54, -0.03); s.bezierCurveTo(0.56, 0.05, 0.3, 0.09, 0.05, 0.03); }, 0.004, 0.003), X.plastic(0x5d6066, { side: THREE.DoubleSide })); b.rotation.x = Math.PI / 2 + 0.35; const arm = new THREE.Group(); arm.rotation.y = i / 5 * Math.PI * 2; arm.add(b); fan.add(arm); }
    put(fan, cyl(0.08, 0.08, 0.06, 0x3c3e43, 12), 0, 0, 0);
    const fanBack = new THREE.Mesh(new THREE.CircleGeometry(0.64, 72), basic(0x1d1c1a)); fanBack.rotation.x = Math.PI / 2; add(fanBack, 0, ROOM_H - 0.005, 0);
    dyn.fans.push({ m: fan, k: 9 });
    const duct = new THREE.Mesh(new THREE.TorusGeometry(R - 0.45, 0.13, 16, 120), lam(0xd0ccc2)); duct.rotation.x = Math.PI / 2; add(duct, 0, ROOM_H - 0.2, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; const v = box(0.3, 0.06, 0.12, 0x6b6e75); v.rotation.y = -a; add(v, Math.sin(a) * (R - 0.45), ROOM_H - 0.36, Math.cos(a) * (R - 0.45)); }
    const tray = new THREE.Mesh(new THREE.TorusGeometry(R - 0.15, 0.05, 8, 120), lam(0x6b6e75)); tray.rotation.x = Math.PI / 2; add(tray, 0, ROOM_H - 0.08, 0);
    // caution lamp over the door: flashes when the air, the heat or the battery are out of limits
    dyn.caution = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), basic(0x4a1a14)); dyn.caution.rotation.x = Math.PI; add(dyn.caution, 0, ROOM_H - 0.25, R - 0.25);
    add(box(0.26, 0.05, 0.16, 0x3c3e43), 0, ROOM_H - 0.22, R - 0.25);

    // ---- windows: small, thick, set in deep frames (as habitat windows must be, against pressure and radiation)
    for (const a of [Math.PI / 2 + 0.55, -Math.PI / 2 - 0.62, Math.PI * 0.8]) windowAt(a);

    // ---- airlock tube: ribs, floor grating, bench, handrails, a dust brush on the wall, the outer hatch
    const tubeTex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#e3e0d8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c2bdb1'; g.lineWidth = 3;
      for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, TUBE1 - TUBE0, 64, 1, true), lam(0xffffff, { map: tubeTex, side: THREE.BackSide }));
    tube.rotation.x = Math.PI / 2; add(tube, 0, 1.25, (TUBE0 + TUBE1) / 2);
    const gtex = floorTex.clone(); gtex.needsUpdate = true; gtex.repeat.set(1.5, 3.5);
    add(box(1.8, 0.04, TUBE1 - TUBE0, 0xffffff, { map: gtex }), 0, 0.02, (TUBE0 + TUBE1) / 2);
    for (const z of [6.2, 7.2, 8.2, 9.2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.05, 16, 64), lam(0xb7b2a6)); add(ring, 0, 1.25, z); }
    add(box(0.4, 0.06, 1.6, 0x8d8a84), -0.85, 0.48, 7.9);                     // bench
    for (const z of [7.3, 8.5]) add(box(0.06, 0.45, 0.06, 0x6b6e75), -0.85, 0.24, z);
    for (const sx of [-1, 1]) { const hr = box(0.04, 0.04, 2.6, 0x9a968c); add(hr, sx * 1.0, 1.55, 7.7); }
    const signTex = canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b5532b'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
      stencil(g, 'AIRLOCK A1 · CHECK SUIT SEALS BEFORE DEPRESS', w / 2, 40, 22, '#2c2a26', 'center');
      stencil(g, 'BRUSH DUST OFF BEFORE YOU PRESSURISE: PERCHLORATE', w / 2, 86, 20, '#b5532b', 'center');
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), lam(0xffffff, { map: signTex })); sign.rotation.y = Math.PI / 2; add(sign, -1.04, 1.85, 7.6);
    const brush = new THREE.Group(); put(brush, box(0.04, 0.5, 0.04, 0x8a5a2e), 0, 0, 0); put(brush, box(0.12, 0.08, 0.18, 0x5b3a1f), 0, 0.28, 0); add(brush, -1.05, 1.1, 8.9);
    for (let i = 0; i < 6; i++) { const st = box(0.3, 0.02, 0.1, i % 2 ? 0x222222 : 0xe1b52c); st.rotation.y = 0.6; add(st, -0.7 + i * 0.28, 0.05, 9.55); }
    // inner door: a rectangular hatch with a window and handles, slides aside when the airlock holds habitat pressure
    dyn.inner = add(box(1.5, 2.05, 0.1, 0xc9c4b8), 0, 1.04, TUBE0 + 0.02);
    for (const sz of [0.06, -0.06]) {
      const port = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), basic(0x8aa0ad)); port.position.set(0, 0.5, sz); if (sz < 0) port.rotation.y = Math.PI; dyn.inner.add(port);
      const pr = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 20), lam(0x6b6e75)); pr.position.set(0, 0.5, sz); dyn.inner.add(pr);
      const h1 = box(0.05, 0.3, 0.05, 0x3c3e43); h1.position.set(0.55, 0, sz * 1.5); dyn.inner.add(h1);
      const st = box(1.3, 0.06, 0.01, 0xe1b52c); st.position.set(0, -0.85, sz * 1.1); dyn.inner.add(st);
    }
    // outer door: round hatch with a dogging wheel and a port; at Mars pressure it opens on the plain
    dyn.outer = add(new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), lam(0xb9b4a8, { side: THREE.DoubleSide })), 0, 1.25, TUBE1 - 0.02);
    dyn.outer.rotation.y = Math.PI;
    const dome = X.M(X.turned([[0.0001, 0.12], [0.4, 0.105], [0.8, 0.07], [1.05, 0.02], [1.12, 0]], 72), X.plastic(0xc9c5ba)); dome.rotation.x = Math.PI / 2; dyn.outer.add(dome);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, rib = X.M(X.sweep([0.36, 0.6, 0.85, 1.06].map((r, i) => X.V(Math.cos(a) * r, Math.sin(a) * r, [0.108, 0.093, 0.062, 0.02][i])), () => [0.02, 0.028], { n: 24, m: 12, cap: true }), X.plastic(0xaeaaa0)); dyn.outer.add(rib); }
    { const o = X.M(new THREE.TorusGeometry(1.14, 0.05, 18, 72), X.metal(0x8d9096)); dyn.outer.add(o); }
    const wheel = X.M(new THREE.TorusGeometry(0.25, 0.02, 16, 56), X.metal(0xc25a24)); wheel.position.z = 0.21; dyn.outer.add(wheel);
    { const hub = X.M(X.turned([[0.0001, 0.1], [0.04, 0.095], [0.055, 0.06], [0.05, -0.02]]), X.metal(0x8d9096), 0, 0, -0.06); hub.rotation.x = Math.PI / 2; wheel.add(hub); }
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; wheel.add(X.M(X.sweep([X.V(0, 0, 0), X.V(Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.015), X.V(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0)], 0.012, { n: 20, m: 12 }), X.metal(0xc25a24))); }
    const oport = new THREE.Mesh(new THREE.CircleGeometry(0.13, 48), basic(0xc89a70)); oport.position.set(0, 0.62, 0.104); dyn.outer.add(oport); dyn.outer.add(X.M(new THREE.TorusGeometry(0.14, 0.022, 16, 48), X.metal(0x8d9096), 0, 0.62, 0.1));
    const op = pane(0);
    dyn.outside = add(new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), basic(0xffffff, { map: op.rt.texture })), 0, 1.25, TUBE1 + 0.05);
    dyn.outside.rotation.y = Math.PI;
    dyn.windows.push(op);
    // pressure panel: screen with the pressure, a status lamp, a rotating amber light over the tube while it cycles
    const panel = add(box(0.07, 0.62, 0.48, 0x3e4046), 1.05, 1.35, 7.4);
    dyn.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), basic(0x3fd06a)); dyn.lamp.position.set(-0.05, 0.23, 0.15); panel.add(dyn.lamp);
    dyn.alScreen = liveCanvas(768, 480); dyn.alScreen.g.scale(3, 3); dyn.alScreen.c = { width: 256, height: 160 };
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.25), basic(0xffffff, { map: dyn.alScreen.t })); scr.position.set(-0.04, -0.02, 0); scr.rotation.y = -Math.PI / 2; panel.add(scr);
    for (const [y, c] of [[-0.24, 0xb23a2a], [-0.24, 0x2f7a45]]) { const b = cyl(0.03, 0.03, 0.03, c, 10); b.rotation.z = Math.PI / 2; b.position.set(-0.05, y, c === 0xb23a2a ? -0.1 : 0.1); panel.add(b); }
    dyn.beacon = add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), basic(0x5a3c10)), 0, 2.42, 7.0); dyn.beacon.rotation.x = Math.PI;
    dyn.beaconLight = new THREE.PointLight(0xffa020, 0, 5, 1.2); dyn.beaconLight.position.set(0, 2.2, 7.0); scene.add(dyn.beaconLight);

    // ---- console desk (north): three live screens, keyboard, headset, mug, chair
    const dk = X.desk(); add(dk.g, 0, 0, -4.62); contactShadow(3.2, 1.4, 0, -4.6);
    dyn.screens = [];
    [-0.86, 0, 0.86].forEach(x => {
      const sc = add(X.monitor(0.82, 0.54), x, 1.27, -4.84 + dk.bendZ(x)); sc.rotation.y = x * -0.3;
      const live = liveCanvas(1024, 640); live.g.scale(2, 2); live.c = { width: 512, height: 320 };       // drawn at double resolution
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.475), basic(0xffffff, { map: live.t })); face.position.z = 0.0165; sc.add(face);
      dyn.screens.push(live);
    });
    const ch = add(X.chair(), 0.12, 0, -3.72); ch.rotation.y = 0.35; contactShadow(0.95, 0.95, 0.12, -3.72);

    // ---- bunk (west) and galley (east)
    add(X.bunk(), -4.42, 0, -1.0); contactShadow(1.5, 2.6, -4.4, -1.0);
    const gal = X.galley(); add(gal.g, 4.47, 0, -1.0); dyn.blink.push({ m: gal.led, f: 0.25, on: 0xe0a030, off: 0x553a10 }); contactShadow(1.3, 2.6, 4.45, -1.0);

    // ---- life-support and storage racks along the wall
    const ecl = rack('eclss', -2.35, 1.05, 2.05, 0.62);     // north-west
    const wat = rack('water', -1.12, 0.95, 1.95, 0.58);     // west-south-west, by the suit rack
    dyn.dials = []; dyn.lamps = []; buildDials(ecl, wat); buildShelter();
    rack('stow', 2.2, 0.95, 1.9, 0.55);         // north-east, by the window
    rack('med', 1.08, 0.85, 1.95, 0.45);        // east-south-east, beside the tunnel
    // status LEDs on the racks
    for (const [a, y, c, f, side] of [[-2.35, 1.95, 0x3fd06a, 1.3, 0.47], [-2.35, 1.95, 0xe0a030, 0.37, 0.42], [-1.12, 1.855, 0x3fd06a, 0.9, 0.42], [1.08, 1.855, 0x3fd06a, 0.5, 0.375]]) {
      const r = R - 0.08 - (a === -2.35 ? 0.62 : a === -1.12 ? 0.58 : 0.45) - 0.004;
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), basic(c)); l.position.set(Math.sin(a) * r + Math.cos(a) * side, y, Math.cos(a) * r - Math.sin(a) * side); l.rotation.y = a + Math.PI; scene.add(l);
      dyn.blink.push({ m: l, f, on: c, off: 0x222222 });
    }
    // fire extinguisher by the medical rack
    const ext = add(X.extinguisher(), Math.sin(0.82) * (R - 0.2), 0.32, Math.cos(0.82) * (R - 0.2)); ext.rotation.y = 0.82 + Math.PI;

    // ---- suit rack (south-west, by the inner door) with the suit, turned to the room
    const face2 = Math.atan2(2.9, -4.3), rk = X.suitRack(), st = X.suit(); add(rk.g, -2.9, 0, 4.25); rk.g.rotation.y = face2; dyn.chargeLed = rk.led;
    dyn.suit = add(st.g, -2.9 + Math.sin(face2) * 0.04, 0.08, 4.25 + Math.cos(face2) * 0.04); dyn.suit.rotation.y = face2; dyn.blink.push({ m: st.led, f: 0.7, on: 0x3fd06a, off: 0x1d4a2a });
    contactShadow(1.6, 1.2, -2.9, 4.25, -0.6);

    // ---- tool board and bench (south-east), turned to the room
    const face3 = Math.atan2(-3.0, -4.45); add(X.toolBoard(), 2.98, 1.5, 4.43).rotation.y = face3; add(X.bench(), 2.8, 0, 4.16).rotation.y = face3; contactShadow(1.8, 1.0, 2.8, 4.16, 0.6);

    // cable bundle along the wall between the racks, held by clips
    [[-0.04, 0xd7832b], [0, 0x3c4046], [0.035, 0x3565a0]].forEach(([dy, col], k) => { const pts = []; for (let i = 0; i <= 60; i++) { const a = 0.35 + (Math.PI * 2 - 0.7) * i / 60; pts.push(X.V(Math.sin(a) * (R - 0.055), 2.42 + dy - 0.028 * Math.abs(Math.sin(a * 6 + k * 0.12)), Math.cos(a) * (R - 0.055))); } scene.add(X.M(X.sweep(pts, 0.014, { n: 260, m: 8 }), X.rubber(col))); });
    for (const a of [0.35, -0.35]) { const q = R - 0.07, j = X.M(X.rb(0.22, 0.26, 0.1, 0.03), X.plastic(0xb9b5ab), Math.sin(a) * q, 2.42, Math.cos(a) * q); j.rotation.y = a; scene.add(j); scene.add(X.M(X.sweep([X.V(Math.sin(a) * q, 2.5, Math.cos(a) * q), X.V(Math.sin(a) * q, 2.7, Math.cos(a) * q), X.V(Math.sin(a) * (q - 0.06), ROOM_H, Math.cos(a) * (q - 0.06))], 0.03, { n: 24, m: 18 }), X.metal(0x9a9da2))); }
    { const br = X.M(X.rb(0.12, 0.42, 0.13, 0.025), X.plastic(0x55585e), Math.sin(0.82) * (R - 0.065), 0.56, Math.cos(0.82) * (R - 0.065)); br.rotation.y = 0.82; scene.add(br); }
    for (let i = 0; i < 12; i++) { const a = Math.PI / 6 * i; if (Math.cos(a) > 0.92) continue; const cl = X.M(X.rb(0.05, 0.15, 0.05, 0.015), X.plastic(0x8d9096), Math.sin(a) * (R - 0.05), 2.42, Math.cos(a) * (R - 0.05)); cl.rotation.y = a; scene.add(cl); }

    // labels
    for (const [t, x, y, z] of [['Console', 0, 2.05, -4.5], ['Bunk', -4.3, 2.45, -1.0], ['Galley', 4.3, 2.75, -1.0], ['Suit rack', -2.6, 2.62, 3.85], ['Tool board', 2.6, 2.25, 3.9], ['Airlock', 0, 2.4, 5.3], ['Shelter', -1.0, 0.75, 1.6], ['Laboratory', -5.0, 2.45, 1.0], ['Glovebox', LB.CX - 3.4, 2.3, LB.CZ], ['Microscope', LB.CX, 1.95, LB.CZ - 3.3], ['Greenhouse', 5.0, 2.55, 1.0]]) {
      const l = label(t); l.position.set(x, y, z); scene.add(l);
    }
  }

  // ---- the tunnel to the greenhouse: a short pressurised tube with a hatch at either end; only the hatch you stand by is open.
  // The same tube stands in this scene and in the one outside (js/world.js), drawn in unlit colours so that it looks alike in
  // both; the game changes from one scene to the other half-way, while both hatches are shut. Local x: 0 = habitat, L = greenhouse.
  function tunnel(far, sign) {
    far = far || 'GREENHOUSE'; sign = sign || far;
    const g = new THREE.Group(), L = GH.L, r = 1.25, cy = 1.05, unlit = (c, e) => basic(c, Object.assign({ fog: false }, e || {}));
    const wallT = canvasTex(1024, 1024, (c, w, h) => {                         // u runs round the tube, v along it
      c.fillStyle = '#d9d5cb'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) { c.fillStyle = 'rgba(0,0,0,0.05)'; c.fillRect(0, y, w, 5); }
      for (let i = 0; i <= 5; i++) { const y = i * h / 5, q = c.createLinearGradient(0, y - 22, 0, y + 22); q.addColorStop(0, '#8d897f'); q.addColorStop(0.35, '#f4f1ea'); q.addColorStop(0.7, '#b9b4a8'); q.addColorStop(1, '#7f7b72'); c.fillStyle = q; c.fillRect(0, y - 22, w, 44); }
      const pipe = (u, d, a, b) => { const x = u * w, q = c.createLinearGradient(x - d, 0, x + d, 0); q.addColorStop(0, 'rgba(0,0,0,0.35)'); q.addColorStop(0.15, a); q.addColorStop(0.45, b); q.addColorStop(0.85, a); q.addColorStop(1, 'rgba(0,0,0,0.35)'); c.fillStyle = q; c.fillRect(x - d, 0, 2 * d, h); };
      for (const m of [0, 1]) { const at = u => m ? 1 - u : u; pipe(at(0.18), 12, '#a9adb2', '#eef0f2'); pipe(at(0.225), 9, m ? '#2f5f96' : '#a8662a', m ? '#7fb0e0' : '#e8a860'); }
      const top = c.createLinearGradient(0, 0, w, 0);                          // light from the strip overhead (u = 0.5), shade at the floor (u = 0 and 1)
      top.addColorStop(0, 'rgba(40,36,30,0.6)'); top.addColorStop(0.25, 'rgba(40,36,30,0.22)'); top.addColorStop(0.5, 'rgba(255,255,255,0.25)'); top.addColorStop(0.75, 'rgba(40,36,30,0.22)'); top.addColorStop(1, 'rgba(40,36,30,0.6)');
      c.fillStyle = top; c.fillRect(0, 0, w, h);
    });
    const tg = new THREE.CylinderGeometry(r, r, L, 72, 1, true);
    const wall = new THREE.Mesh(tg, unlit(0xffffff, { map: wallT, side: THREE.BackSide })); wall.rotation.z = -Math.PI / 2; wall.position.set(L / 2, cy, 0);
    tg.rotateY(Math.PI / 2); g.add(wall);                                       // the seam (u = 0) lies under the floor
    const floorT = canvasTex(1024, 256, (c, w, h) => {
      c.fillStyle = '#77746d'; c.fillRect(0, 0, w, h); c.fillStyle = '#8f8c84';
      for (let y = 8; y < h; y += 16) for (let x = (y / 8 % 4) * 4 + 6; x < w; x += 18) { c.save(); c.translate(x, y); c.rotate(0.7); c.fillRect(-5, -1.3, 10, 2.6); c.restore(); }
      const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(0,0,0,0.5)'); q.addColorStop(0.2, 'rgba(0,0,0,0)'); q.addColorStop(0.8, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,0.5)'); c.fillStyle = q; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d7a32c'; c.fillRect(0, 26, w, 5); c.fillRect(0, h - 31, w, 5);
    });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.42), unlit(0xffffff, { map: floorT })); fl.rotation.x = -Math.PI / 2; fl.position.set(L / 2, 0.01, 0); g.add(fl);
    const strip = new THREE.Mesh(rgeo(L - 0.5, 0.05, 0.2, 0.02), unlit(0xfffbee)); strip.position.set(L / 2, cy + r - 0.05, 0); g.add(strip);
    for (const z of [-1, 1]) {                                                  // handrails
      const y = 1.02, zz = z * (r - 0.12), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L - 0.5, 16), unlit(0xd7832b)); bar.rotation.z = Math.PI / 2; bar.position.set(L / 2, y, zz); g.add(bar);
      for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 10), unlit(0x77736a)); p.rotation.x = Math.PI / 2; p.position.set(0.5 + i * (L - 1) / 3, y, z * (r - 0.06)); g.add(p); }
    }
    const DW = 1.1, DH = 2.0, rr = 0.16, holes = [];
    const outline = (P, w, h, q) => { P.moveTo(-w / 2 + q, 0); P.lineTo(w / 2 - q, 0); P.quadraticCurveTo(w / 2, 0, w / 2, q); P.lineTo(w / 2, h - q); P.quadraticCurveTo(w / 2, h, w / 2 - q, h); P.lineTo(-w / 2 + q, h); P.quadraticCurveTo(-w / 2, h, -w / 2, h - q); P.lineTo(-w / 2, q); P.quadraticCurveTo(-w / 2, 0, -w / 2 + q, 0); return P; };
    const face = text => canvasTex(512, 930, (c, w, h) => {                     // the hatch as seen from inside the tunnel
      const q = c.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#d8d4ca'); q.addColorStop(1, '#aeaa9f'); c.fillStyle = q; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#77736a'; c.lineWidth = 14; rrect(c, 16, 16, w - 32, h - 32, 60); c.stroke(); c.strokeStyle = '#f2efe8'; c.lineWidth = 4; rrect(c, 28, 28, w - 56, h - 56, 50); c.stroke();
      const p = c.createRadialGradient(w / 2 - 25, 215, 10, w / 2, 235, 95); p.addColorStop(0, '#a9c0c8'); p.addColorStop(1, '#4b5d66'); c.fillStyle = '#5d6066'; c.beginPath(); c.arc(w / 2, 235, 106, 0, 7); c.fill(); c.fillStyle = p; c.beginPath(); c.arc(w / 2, 235, 84, 0, 7); c.fill();
      c.fillStyle = '#e9e5dc'; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; c.beginPath(); c.arc(w / 2 + Math.cos(a) * 95, 235 + Math.sin(a) * 95, 5, 0, 7); c.fill(); }
      stencil(c, text, w / 2, 420, 50, '#2c2a26', 'center', w - 100); stencil(c, 'KEEP CLOSED', w / 2, 468, 26, '#b5532b', 'center');
      c.fillStyle = '#4b4e54'; rrect(c, w - 150, 540, 90, 34, 17); c.fill(); c.fillStyle = '#c25a24'; rrect(c, w - 145, 543, 80, 16, 8); c.fill();
    });
    [[0, 'HAB-01', 1], [L, far, -1]].forEach(([x, text, dir]) => {
      const sh = new THREE.Shape(); sh.absarc(0, cy, r + 0.12, 0, Math.PI * 2); sh.holes.push(outline(new THREE.Path(), DW, DH, rr));
      const plate = new THREE.ShapeGeometry(sh, 48);
      for (const [side, mat] of [[dir, unlit(0xb7b2a6)], [-dir, lam(0xcac6bc)]]) { const m = new THREE.Mesh(plate, mat); m.rotation.y = side * Math.PI / 2; m.position.x = x + side * 0.03; if (side === dir || x) g.add(m); }       // in the room the wall stands there
      const fs = outline(new THREE.Shape(), DW + 0.2, DH + 0.1, rr + 0.08); fs.holes.push(outline(new THREE.Path(), DW - 0.02, DH - 0.01, rr));      // raised frame with rounded edges
      const frame = new THREE.ExtrudeGeometry(fs, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 4, curveSegments: 16 });
      for (const [side, mat] of [[dir, unlit(0x8a867c)], [-dir, lam(0x8d8a84)]]) { const m = new THREE.Mesh(frame, mat); m.rotation.y = side * Math.PI / 2; m.position.x = x + side * 0.03; if (side === dir || x) g.add(m); }
      const piv = new THREE.Group(); piv.position.set(x, 0, DW / 2); g.add(piv);
      const leaf = new THREE.Mesh(rgeo(0.07, DH - 0.04, DW - 0.04, 0.03), lam(0xc9c4b8)); leaf.position.set(0, DH / 2, -DW / 2); piv.add(leaf);
      const outl = new THREE.ShapeGeometry(outline(new THREE.Shape(), DW - 0.06, DH - 0.06, rr), 20), uv = outl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (DW - 0.06) + 0.5, uv.getY(i) / (DH - 0.06));
      for (const [side, mat] of [[dir, unlit(0xffffff, { map: face(text) })], [-dir, lam(0xffffff, { map: face(x ? 'TO HAB-01' : sign) })]]) { const m = new THREE.Mesh(outl, mat); m.rotation.y = side * Math.PI / 2; m.position.set(side * 0.039, 0.03, -DW / 2); piv.add(m); }
      holes.push({ piv, dir });
    });
    const k = [0, 0];
    // open: which hatch should stand open (0 habitat, 1 greenhouse, -1 none); dt = 0 puts them there at once
    const swing = (open, dt) => holes.forEach((h, i) => { const to = open === i ? 1 : 0; k[i] = dt ? k[i] + (to - k[i]) * Math.min(1, dt * 9) : to; h.piv.rotation.y = h.dir * 1.7 * k[i]; });
    return { g, swing };
  }
  // The greenhouse is in the scene outside, at its true place; past the middle of the tunnel you walk there
  const GH = { L: 4.4, X0: R, Z: 1, W0: 7.7, CX: 18, CZ: 1 }; GH.SHIFT = GH.W0 - GH.X0;     // X0 / W0: where the tunnel starts in the room's scene / outside
  // The laboratory: centre and radius in this scene; OUT is the centre of the module outside (js/world.js), WINDOWS as on its shell
  const LB = { CX: -(R + 4.4 + 4.4), CZ: 1, R: 4.3, X1: -(R + 4.4), OUT: { x: -15, z: 1, d: 8 }, WINDOWS: [0.4 * Math.PI * 2, 0.6 * Math.PI * 2] };
  const inLab = s => !!s.player.indoor && s.player.x < -(R + 2.2);
  const LAB_BLOCKS = [[-3.75, 0, 0.75], [-3.75, 0.55, 0.45], [-3.75, -0.55, 0.45], [1.6, 3.5, 0.55], [-1.6, 3.5, 0.55], [0, -3.8, 0.55], [0.7, -3.8, 0.5], [-0.7, -3.8, 0.5]];       // glovebox, freezer, steriliser, bench
  function moveLab(s, nx, nz) {
    const p = s.player;
    if (p.x > LB.X1 - 0.2) { p.x = nx; p.z = Math.max(LB.CZ - 0.3, Math.min(LB.CZ + 0.3, nz)); return null; }        // in the tunnel or its hatch
    let lx = nx - LB.CX, lz = nz - LB.CZ;
    for (const [bx, bz, br] of LAB_BLOCKS) { const ex = lx - bx, ez = lz - bz, d = Math.hypot(ex, ez) || 1, q = br + 0.3; if (d < q) { lx = bx + ex / d * q; lz = bz + ez / d * q; } }
    const r = Math.hypot(lx, lz), lim = LB.R - 0.35; if (r > lim && !(lx > 0 && Math.abs(lz) < 0.4)) { lx *= lim / r; lz *= lim / r; }
    p.x = lx + LB.CX; p.z = lz + LB.CZ; return null;
  }
  function labHatch(s) { const p = s.player; return Math.abs(p.z - LB.CZ) > 1.5 ? -1 : p.x < -(R - 2) && p.x > -(R + 1.4) ? 0 : p.x < LB.X1 + 1.4 && p.x > LB.X1 - 2 ? 1 : -1; }
  const inGreenhouse = s => !!s.player.indoor && s.player.x > (GH.X0 + GH.W0 + GH.L) / 2;
  // Why the greenhouse hatch stays shut, or null
  function sealed(s) {
    if ((s.base.broken || {}).gh) return 'The greenhouse hatch is locked: the rover damaged the frame and the glazing, and the air has escaped. Repair the greenhouse from outside with the wrench (5).';
    if (!s.player.suit && !(s.base.gh.active && s.sw.gh) && MS.sim.env(s).sinEl < 0.02) return 'The greenhouse is not heated and the night cold has got in. Come back by day, or put on the suit.';
    return null;
  }
  let toldAt = -1e9, wasIn = null;
  function moveGreenhouse(s, dx, dz) {
    const p = s.player, end = GH.W0 + GH.L; let nx = p.x + dx, nz = p.z + dz;
    if (p.x < end + 0.15) {                                                     // in the tunnel or in its hatch
      nz = Math.max(GH.Z - 0.3, Math.min(GH.Z + 0.3, nz));
      if (nx < GH.W0 + GH.L / 2) { p.x = nx - GH.SHIFT; p.z = nz; return null; }
      if (p.x <= end - 0.4 && nx > end - 0.4) { const why = sealed(s); if (why) { nx = end - 0.4; if (performance.now() - toldAt > 6000) { toldAt = performance.now(); MS.ui.toast(why, 'warn'); } } }
      p.x = nx; p.z = nz; return null;
    }
    let lx = nx - GH.CX, lz = nz - GH.CZ; const ox = p.x - GH.CX, oz = p.z - GH.CZ, was = Math.hypot(ox, oz);
    for (const [bx, bz, br] of [[0, -1.6, 0.9], [1.26, -1.75, 0.4], [-1.45, -1.7, 0.45], [1.5, -0.95, 0.15]]) {      // tank, pump, heater, control panel
      const ex = lx - bx, ez = lz - bz, d = Math.hypot(ex, ez) || 1, q = br + 0.3; if (d < q) { lx = bx + ex / d * q; lz = bz + ez / d * q; }
    }
    let r = Math.hypot(lx, lz);
    for (const ring of [3.2, 4.6]) if (Math.abs(r - ring) < 0.4 && Math.abs(lz) > 0.5) {      // the rings of tubes, open at the walkway
      if (Math.abs(was - ring) < 0.4 && Math.abs(oz) <= 0.5) lz = Math.sign(lz) * 0.5;
      else { const to = was < ring ? ring - 0.4 : ring + 0.4; lx *= to / r; lz *= to / r; }
      r = Math.hypot(lx, lz);
    }
    if (r > 5.65 && !(lx < 0 && Math.abs(lz) < 0.4)) { lx *= 5.65 / r; lz *= 5.65 / r; }
    p.x = lx + GH.CX; p.z = lz + GH.CZ; return null;
  }
  // which hatch stands open for a player at this place
  function hatch(s) {
    const p = s.player; if (Math.abs(p.z - GH.Z) > 1.5) return -1;
    if (!inGreenhouse(s)) return p.x > GH.X0 - 2 && p.x < GH.X0 + 1.4 ? 0 : -1;
    const end = GH.W0 + GH.L; return p.x > end - 1.4 && p.x < end + 2 && (p.x > end - 0.4 || !sealed(s)) ? 1 : -1;
  }

  // ---- live screens
  const C_OK = '#7ee09a', C_WARN = '#f0c050', C_BAD = '#ff6a50', C_TXT = '#d8e6dc', C_DIM = '#7c8f84';
  function lim(v, okLo, okHi, warnLo, warnHi) { return v >= okLo && v <= okHi ? C_OK : v >= warnLo && v <= warnHi ? C_WARN : C_BAD; }
  function screenFrame(g, w, h, title, right, alarm) {
    g.fillStyle = '#0d1a14'; g.fillRect(0, 0, w, h);
    g.fillStyle = alarm ? '#5a1a12' : '#173327'; g.fillRect(0, 0, w, 40);
    stencil(g, title, 14, 21, 20, alarm ? '#ffd0c0' : C_TXT); if (right) stencil(g, right, w - 14, 21, 16, C_DIM, 'right');
  }
  function hbar(g, x, y, w, h, frac, color) { g.fillStyle = '#20352b'; g.fillRect(x, y, w, h); g.fillStyle = color; g.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h); }
  function drawScreens(s) {
    const D = MS.data, Ut = U(), b = s.base, L = MS.sim.last() || {}, kw = L.kw || {}, e = MS.sim.env(s), f = Ut.f;
    const hh = s.minute / D.SOL_MIN * 24, clock = String(Math.floor(hh)).padStart(2, '0') + ':' + String(Math.floor((hh % 1) * 60)).padStart(2, '0');
    // left: power
    let { g, c, t } = dyn.screens[0], w = c.width, h = c.height;
    screenFrame(g, w, h, 'POWER · EPS', `SOL ${s.sol} ${clock}`);
    stencil(g, `Solar ${f(L.solar || 0, 1)} kW${L.reactor ? `  ·  Reactor ${f(L.reactor, 1)} kW` : ''}`, 14, 62, 18, C_TXT);
    stencil(g, `Battery ${f(b.battery)} / ${b.batCap} kWh`, 14, 92, 18, C_TXT); hbar(g, 280, 84, 210, 16, b.battery / b.batCap, b.battery / b.batCap < 0.15 ? C_BAD : b.battery / b.batCap < 0.3 ? C_WARN : C_OK);
    const net = L.net || 0; stencil(g, `${net >= 0 ? 'Charging' : 'Draining'} ${f(Math.abs(net), 2)} kW`, 14, 120, 15, net >= 0 ? C_OK : C_WARN);
    const names = { life: 'Life support', heat: 'Heating', suit: 'Suit charger', hold: 'Cryo hold', gh: 'Greenhouse', ext: 'Water extractor', elec: 'Electrolysis', sab: 'Sabatier', liq: 'Liquefier', rover: 'Rover charger' };
    let y = 150;
    for (const k of Object.keys(names)) { const v = kw[k] || 0; if (v < 0.005) continue; stencil(g, names[k], 14, y, 14, C_DIM); hbar(g, 170, y - 6, 220, 11, v / 4, (L.fr && L.fr[k] < 0.99) ? C_WARN : '#5fb0d0'); stencil(g, `${f(v, 2)} kW`, w - 14, y, 14, C_TXT, 'right'); y += 21; if (y > h - 10) break; }
    t.needsUpdate = true;
    // centre: atmosphere
    ({ g, c, t } = dyn.screens[1]);
    const alarm = cautionState(s);
    screenFrame(g, w, h, 'HAB-01 · ATMOSPHERE', alarm ? '⚠ CAUTION' : 'NOMINAL', alarm);
    const rows = [
      ['Temperature', `${f(b.habT, 1)} °C`, `set ${b.setT} °C`, lim(b.habT, 18, 27, 12, 30)],
      ['Pressure', `${f(b.habP, 1)} kPa`, 'Earth 101', lim(b.habP, 60, 75, 50, 80)],
      ['O₂ partial', `${f(b.pO2, 1)} kPa`, 'need ≥ 16', lim(b.pO2, 17, 25, 15, 25)],
      ['CO₂ partial', `${f(b.pCO2, 2)} kPa`, 'limit 0.53', lim(b.pCO2, 0, 0.53, 0, 1.0)],
      ['Water', `${f(b.water)} kg`, `reserve ${b.reserve}`, b.water > b.reserve ? C_OK : b.water > b.reserve * 0.5 ? C_WARN : C_BAD],
      ['Buffer gas', `${f(b.buffer, 1)} kg`, 'N₂ / Ar', b.buffer > 10 ? C_OK : b.buffer > 3 ? C_WARN : C_BAD],
      ['Outside', `${f(e.tOut)} °C · ${f(e.pres, 2)} kPa`, `τ ${f(e.tau, 2)}`, C_DIM],
    ];
    rows.forEach(([n, v, note, col], i) => { const yy = 66 + i * 36; g.fillStyle = col; g.beginPath(); g.arc(22, yy, 6, 0, Math.PI * 2); g.fill(); stencil(g, n, 38, yy, 17, C_TXT); stencil(g, v, 340, yy, 19, col, 'right'); stencil(g, note, w - 12, yy, 13, C_DIM, 'right'); });
    t.needsUpdate = true;
    // right: propellant and Earth link
    ({ g, c, t } = dyn.screens[2]);
    screenFrame(g, w, h, 'ISRU · PROPELLANT', `Meridian-2: sol ${D.TOTAL_SOLS}`);
    stencil(g, `Liquid CH₄  ${f(b.lch4)} / ${D.TARGET_CH4} kg`, 14, 66, 17, C_TXT); hbar(g, 14, 80, w - 28, 14, b.lch4 / D.TARGET_CH4, '#5fb0d0');
    stencil(g, `Liquid O₂  ${f(b.lox)} / ${D.TARGET_LOX} kg`, 14, 120, 17, C_TXT); hbar(g, 14, 134, w - 28, 14, b.lox / D.TARGET_LOX, '#5fb0d0');
    const on = k => (kw[k] || 0) > 0.01;
    [['ELEC', 'elec'], ['SABATIER', 'sab'], ['LIQUEFY', 'liq'], ['EXTRACT', 'ext']].forEach(([n, k], i) => { const x = 14 + i * 124; g.fillStyle = on(k) ? '#1e5a38' : '#26302b'; g.fillRect(x, 166, 114, 30); stencil(g, n, x + 57, 181, 14, on(k) ? C_OK : C_DIM, 'center'); });
    stencil(g, `Pad: ${MS.sim.rocksOnPad(s)} rocks left · beacon ${s.pad.beacon ? 'ON' : 'not set'}`, 14, 222, 15, C_TXT);
    stencil(g, `Earth link: ${f(e.delayMin, 1)} min one way at light speed`, 14, 250, 15, C_TXT);
    const unread = s.inbox.filter(x => x.unread).length; stencil(g, unread ? `${unread} new message${unread > 1 ? 's' : ''} (J)` : 'No new messages', 14, 280, 15, unread ? C_WARN : C_DIM);
    t.needsUpdate = true;
  }
  function cautionState(s) {
    const b = s.base, L = MS.sim.last() || {};
    return b.pO2 < 16 || b.pCO2 > 1.0 || b.habT < 12 || b.habT > 30 || b.battery < 2 || (L.fr && L.fr.life < 0.5) || !!(MS.faults && MS.faults.act(s));
  }
  // pressure in the airlock, including while it cycles (the pumps slow down as the gas thins: roughly exponential)
  function airlockPressure(s) {
    const pm = MS.sim.env(s).pres, ph = s.base.habP;
    if (!cyc) return s.airlock === 'mars' ? pm : ph;
    const k = Math.min(1, (performance.now() - cyc.t0) / 1000 / CYCLE_S);
    if (cyc.toMars) return pm + (ph - pm) * Math.exp(-5 * k) * (1 - k);
    return ph - (ph - pm) * Math.exp(-5 * k) * (1 - k);
  }
  function drawAirlockScreen(s) {
    const { g, c, t } = dyn.alScreen, w = c.width, h = c.height, p = airlockPressure(s);
    g.fillStyle = '#0d1a14'; g.fillRect(0, 0, w, h);
    const st = cyc ? (cyc.toMars ? 'DEPRESS…' : 'REPRESS…') : s.airlock === 'mars' ? 'AT MARS P' : 'AT HAB P';
    stencil(g, 'AIRLOCK A1', 10, 18, 16, C_DIM); stencil(g, st, w - 10, 18, 16, cyc ? C_WARN : s.airlock === 'mars' ? '#f09a50' : C_OK, 'right');
    stencil(g, `${U().f(p, p < 5 ? 2 : 1)} kPa`, w / 2, 70, 40, C_TXT, 'center');
    hbar(g, 12, 104, w - 24, 16, p / Math.max(1, s.base.habP), cyc ? C_WARN : C_OK);
    stencil(g, 'E: ' + (s.airlock === 'mars' ? 'pressurise' : 'depressurise'), w / 2, 140, 15, C_DIM, 'center');
    t.needsUpdate = true;
  }

  function targets(s) {
    if (inGreenhouse(s)) return [{ id: 'gh-reactor', kind: 'bioreactor', name: s.base.gh.active ? 'Algae photobioreactor' : 'Algae photobioreactor: start the culture', x: GH.CX + 0.6, z: GH.CZ - 1.3, r: 1.3 }];
    const p = s.player;
    if (inLab(s)) return [
      { id: 'lab-glovebox', kind: 'glovebox', name: 'Glovebox: experiments', x: LB.CX - 3.6, z: LB.CZ, r: 1.0 }, { id: 'lab-microscope', kind: 'glovebox', name: 'Microscope: experiments', x: LB.CX, z: LB.CZ - 3.6, r: 0.9 },
    ];
    if (p.shelter) return [{ id: 'in-shelter', kind: 'shelter', name: 'Climb out of the shelter', x: p.x, z: p.z, r: 1 }];
    const list = [
      { id: 'in-shelter', kind: 'shelter', name: 'Radiation shelter: climb in', x: SHL.x, z: SHL.z, r: 0.6 },
      { id: 'in-console', kind: 'console', name: 'Base console', x: 0, z: -4.3, r: 1.2 },
      { id: 'in-bunk', kind: 'bunk', name: 'Bunk: sleep', x: -4.3, z: -1.0, r: 1.1 },
      { id: 'in-galley', kind: 'galley', name: 'Galley: eat and drink', x: 4.3, z: -1.0, r: 1.1 },
      { id: 'in-suit', kind: 'suitrack', name: p.suit ? 'Suit rack: take off the suit' : 'Suit rack: put on the suit', x: -2.9, z: 4.1, r: 0.9 },
      { id: 'in-tools', kind: 'toolboard', name: 'Tool board', x: 2.9, z: 4.3, r: 0.9 },
      { id: 'in-panel', kind: 'airpanel', name: cyc ? 'Airlock panel: cycling…' : s.airlock === 'mars' ? 'Airlock panel: pressurise' : 'Airlock panel: depressurise', x: 0.8, z: 7.4, r: 0.7 },
    ];
    for (const [kind, name, a] of [['waterrack', 'Water recovery rack', -1.12], ['stowrack', 'Stowage: spares and parts', 2.2], ['medrack', 'Medical and emergency rack', 1.08]]) list.push({ id: 'in-' + kind, kind, name, x: Math.sin(a) * 4.65, z: Math.cos(a) * 4.65, r: 0.8 });
    if (MS.faults) list.push(...MS.faults.targets(s));
    if ((s.airlock === 'mars' || cyc) && p.z < TUBE0) list.push({ id: 'in-door', kind: 'innerdoor', name: 'Inner airlock door (closed)', x: 0, z: TUBE0 - 0.3, r: 0.8 });
    return list;
  }

  // Walking inside: the round wall, the furniture and racks, and the airlock doors, which open only at the right pressure
  const RACKS = [[-2.35, 0.62], [-1.12, 0.58], [2.2, 0.55], [1.08, 0.45]];
  const blocks = [[0, -4.6, 1.3], [-4.4, -1.0, 1.0], [4.45, -1.0, 1.0], [-2.9, 4.3, 0.55], [3.0, 4.4, 0.7]]
    .concat(RACKS.map(([a, d]) => [Math.sin(a) * (R - 0.2), Math.cos(a) * (R - 0.2), d + 0.15]));
  function move(s, dx, dz) {
    if (inGreenhouse(s)) return moveGreenhouse(s, dx, dz);
    if (inLab(s) || (s.player.x < -(R - 0.45) && Math.abs(s.player.z - LB.CZ) < 0.5)) return moveLab(s, s.player.x + dx, s.player.z + dz);
    const p = s.player, innerOpen = s.airlock !== 'mars' && !cyc, outerOpen = s.airlock === 'mars' && !cyc;
    let nx = p.x + dx, nz = p.z + dz;
    if (p.x > R - 0.45 && Math.abs(p.z - GH.Z) < 0.5) {                          // in the tunnel to the greenhouse
      nz = Math.max(GH.Z - 0.3, Math.min(GH.Z + 0.3, nz));
      p.x = nx > GH.X0 + GH.L / 2 ? nx + GH.SHIFT : nx; p.z = nz; return null;
    }
    if (p.z < TUBE0) {
      // in the room: the round wall, with a passage through the door when it is open
      const r = Math.hypot(nx, nz), lim = R - 0.35;
      const passage = innerOpen && Math.abs(nx) < 0.55 && nz > 4.0;
      const east = nx > 4.6 && Math.abs(nz - GH.Z) < 0.42;                       // the hatch of the tunnel opens as you come near
      const west = nx < -4.6 && Math.abs(nz - LB.CZ) < 0.42;
      if (!passage && !east && !west && r > lim) { nx *= lim / r; nz *= lim / r; }
    } else {
      // in the airlock tube
      nx = Math.max(-0.8, Math.min(0.8, nx));
      if (nz < TUBE0) { if (!innerOpen) nz = TUBE0 + 0.05; else nx = Math.max(-0.55, Math.min(0.55, nx)); }
      if (nz > TUBE1 - 0.3) { if (outerOpen) return 'exit'; nz = TUBE1 - 0.3; }
    }
    for (const [bx, bz, br] of blocks) {
      const ddx = nx - bx, ddz = nz - bz, d = Math.hypot(ddx, ddz), rr = br + 0.3;
      if (d < rr) { nx = bx + ddx / (d || 1) * rr; nz = bz + ddz / (d || 1) * rr; }
    }
    p.x = nx; p.z = nz;
    return null;
  }

  // The airlock panel starts a cycle: the doors stay shut and the panel counts the pressure down (or up) for a few seconds
  function startCycle(toMars, s) {
    cyc = { t0: performance.now(), toMars };
    if (MS.audio) MS.audio.airlock(toMars, CYCLE_S);
  }
  function cycling() { return !!cyc; }

  function render(renderer, camera, s, t, dt) {
    if (!scene) build();
    const p = s.player, Ut = U(), now = performance.now() / 1000;
    if (cyc && (performance.now() - cyc.t0) / 1000 >= CYCLE_S) { cyc = null; if (MS.audio) MS.audio.sfx('clunk'); }
    const innerOpen = s.airlock !== 'mars' && !cyc, outerOpen = s.airlock === 'mars' && !cyc;
    if (wasIn !== false) dyn.tunnel.swing(wasIn == null ? hatch(s) : -1, 0);
    wasIn = false; dyn.tunnel.swing(hatch(s), dt || 0.016); dyn.labTunnel.swing(labHatch(s), dt || 0.016);
    dyn.suit.visible = !p.suit;
    dyn.inner.position.x += ((innerOpen ? 1.6 : 0) - dyn.inner.position.x) * Math.min(1, (dt || 0.016) * 6);
    dyn.outer.visible = !outerOpen;
    dyn.lamp.material.color.setHex(cyc ? (Math.floor(now * 4) % 2 ? 0xe0a030 : 0x553a10) : innerOpen ? 0x3fd06a : 0xe0a030);
    const spin = cyc ? 1 : 0;
    dyn.beacon.material.color.setHex(spin && Math.floor(now * 3) % 2 ? 0xffb030 : 0x5a3c10);
    dyn.beaconLight.intensity = spin ? 0.6 + 0.6 * Math.sin(now * 12) : 0;
    // lights: life support short of power → red emergency lighting; otherwise circadian (cooler by day, warmer in the evening)
    const L = MS.sim.last() || {}, emergency = L.fr && L.fr.life < 0.5 && s.base.battery < 1;
    const hh = s.minute / MS.data.SOL_MIN * 24, eve = hh >= 19 || hh < 6.5 ? 1 : hh >= 17 ? (hh - 17) / 2 : 0;
    const col = new THREE.Color().setRGB(1, 0.95 - 0.07 * eve, 0.9 - 0.25 * eve);
    for (const { l, base, lock } of dyn.lights) { l.color.copy(col); l.intensity = emergency ? (lock ? 0.15 : 0.05) : base * (1 - 0.25 * eve); }
    dyn.amb.intensity = emergency ? 0.08 : 0.3 - 0.06 * eve; dyn.hemi.intensity = emergency ? 0.05 : 0.3 - 0.06 * eve;
    dyn.redLight.intensity = emergency ? 0.55 + 0.15 * Math.sin(now * 2) : 0;
    for (const pnl of dyn.panels) pnl.material.color.copy(emergency ? new THREE.Color(0x3a3530) : col);
    const caution = cautionState(s);
    dyn.caution.material.color.setHex(caution && Math.floor(now * 2.5) % 2 ? 0xff5030 : 0x4a1a14);
    if (MS.audio) MS.audio.caution(caution);
    for (const b of dyn.blink) b.m.material.color.setHex(Math.floor(now * b.f * 2 + b.f * 7) % 2 ? b.on : b.off);
    dyn.chargeLed.material.color.setHex(!p.suit && s.suit.bat < MS.sim.P.SUIT_BAT - 0.01 ? (Math.floor(now * 1.5) % 2 ? 0xe0a030 : 0x553a10) : 0x3fd06a);
    const fanSpeed = emergency || (MS.faults && MS.faults.is(s, 'fan')) ? 0 : Math.max(0.2, (L.fr && L.fr.life) || 1);
    for (const fn of dyn.fans) fn.m.rotation.y += fn.k * fanSpeed * (dt || 0.016);
    screenAcc += dt || 0.016;
    if (screenAcc > 1) { screenAcc = 0; drawScreens(s); drawGlovebox(s); }
    if (cyc || !dyn.alDrawn || screenAcc === 0) { drawAirlockScreen(s); dyn.alDrawn = true; }
    winAcc += dt || 0.016;
    if (winAcc > 0.7) { winAcc = 0; const w = dyn.windows[dyn.win = ((dyn.win || 0) + 1) % dyn.windows.length]; MS.world.windowView(renderer, s, w.a, w.rt, w.from); }
    moveDials(s, dt || 0.016);
    dyn.shelter.visible = !!p.shelter;
    if (p.shelter) { if (screenAcc === 0 || !dyn.dosed) { drawDose(s); dyn.dosed = true; } camera.position.set(SHL.x - 0.5, SHL.y + 0.56, SHL.z); } else { dyn.dosed = false; camera.position.set(p.x, 1.62, p.z); }
    renderer.render(scene, camera);
  }

  // js/world.js keeps the second copy of the tunnel and tells when the player is on that side
  function greenhouseHatch(s, tun, dt) { if (wasIn !== true) tun.swing(wasIn == null ? hatch(s) : -1, 0); wasIn = true; tun.swing(hatch(s), dt); }

  return { LB, inLab, away: s => inGreenhouse(s) || inLab(s), GH, tunnel, inGreenhouse, sealed, greenhouseHatch, build: () => { if (!scene) build(); return scene; }, render, targets, move, startCycle, cycling, airlockPressure, TUBE0, TUBE1, R };
})();
