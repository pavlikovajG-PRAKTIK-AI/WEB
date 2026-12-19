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

  function lam(color, extra) { return new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {})); }
  function basic(color, extra) { return new THREE.MeshBasicMaterial(Object.assign({ color }, extra || {})); }
  function box(w, h, d, color, extra) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color, extra)); }
  function cyl(rt, rb, h, color, seg) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 16), lam(color)); }
  function add(m, x, y, z) { m.position.set(x, y, z); scene.add(m); return m; }
  function put(parent, m, x, y, z) { m.position.set(x, y, z); parent.add(m); return m; }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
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
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false }));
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
  function stencil(g, text, x, y, size, color, align) {
    g.font = `bold ${size}px ${FONT}`; g.fillStyle = color || '#6b665c'; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(text, x, y);
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // something standing against the round wall at angle a (0 = south, the airlock; π = north, the console), facing the room
  function atWall(obj, a, inset, y) {
    const r = R - inset; obj.position.set(Math.sin(a) * r, y || 0, Math.cos(a) * r); obj.rotation.y = a + Math.PI; scene.add(obj); return obj;
  }

  // ---- the space suit on its rack: soft fabric limbs, joints, a life-support backpack, a helmet with a gold visor
  function suitFigure() {
    const g = new THREE.Group(), W = 0xeeede8, J = 0xc9c6bd;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.7, 14), lam(W)); torso.scale.z = 0.7; torso.position.y = 1.25; g.add(torso);
    const hut = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), lam(W)); hut.scale.set(1, 0.45, 0.72); hut.position.y = 1.58; g.add(hut);
    const pack = box(0.52, 0.7, 0.24, 0xd4d2cb); pack.position.set(0, 1.3, -0.3); g.add(pack);
    for (const y of [1.08, 1.5]) { const v = box(0.4, 0.04, 0.02, 0x8a877f); v.position.set(0, y, -0.43); g.add(v); }
    const dcm = box(0.26, 0.14, 0.12, 0x5d6066); dcm.position.set(0, 1.32, 0.24); g.add(dcm);                    // chest display and controls
    const ledS = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), basic(0x3fd06a)); ledS.position.set(0.07, 1.34, 0.301); g.add(ledS); dyn.blink.push({ m: ledS, f: 0.7, on: 0x3fd06a, off: 0x1d4a2a });
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), lam(0xf4f3ef, { transparent: true, opacity: 0.55 })); helm.position.y = 1.86; g.add(helm);
    const vis = new THREE.Mesh(new THREE.SphereGeometry(0.215, 20, 12, -1.15, 2.3, 0.75, 1.2), lam(0xc89a40, { emissive: 0x3a2808 })); vis.position.set(0, 1.86, 0.01); g.add(vis);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 24), lam(0x9a978f)); ring.rotation.x = Math.PI / 2; ring.position.y = 1.66; g.add(ring);
    for (const sx of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lam(J)); sh.position.set(sx * 0.33, 1.52, 0); g.add(sh);
      const up = cyl(0.085, 0.08, 0.34, W, 10); up.position.set(sx * 0.37, 1.32, 0); g.add(up);
      const el = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), lam(J)); el.position.set(sx * 0.38, 1.13, 0); g.add(el);
      const lo = cyl(0.075, 0.07, 0.3, W, 10); lo.position.set(sx * 0.38, 0.96, 0.02); g.add(lo);
      const glove = box(0.11, 0.15, 0.09, 0x8a8a86); glove.position.set(sx * 0.38, 0.75, 0.03); g.add(glove);
      const th = cyl(0.11, 0.1, 0.4, W, 10); th.position.set(sx * 0.14, 0.7, 0); g.add(th);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lam(J)); kn.position.set(sx * 0.14, 0.48, 0.01); g.add(kn);
      const sk = cyl(0.095, 0.09, 0.34, W, 10); sk.position.set(sx * 0.14, 0.3, 0); g.add(sk);
      const boot = box(0.16, 0.14, 0.3, 0x6c6a66); boot.position.set(sx * 0.14, 0.07, 0.04); g.add(boot);
    }
    const stripe = box(0.57, 0.05, 0.4, 0xb5532b); stripe.position.set(0, 1.0, 0); stripe.scale.z = 0.75; g.add(stripe);     // commander's band on the legs' top
    const patch = box(0.12, 0.08, 0.01, 0x2a62b0); patch.position.set(-0.18, 1.48, 0.2); g.add(patch);
    return g;
  }

  // ---- rack faces: drawn once on canvases, as on the ISS (labels in capitals, LEDs, grilles, valves)
  function rackFace(kind) {
    return canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#dcd8cf'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#a9a499'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
      const panel = (y, ph, title, color) => {
        g.fillStyle = color || '#e9e6de'; g.fillRect(14, y, w - 28, ph); g.strokeStyle = '#a9a499'; g.lineWidth = 2; g.strokeRect(14, y, w - 28, ph);
        g.fillStyle = '#8f8a7f'; for (const [px, py] of [[20, y + 6], [w - 24, y + 6], [20, y + ph - 10], [w - 24, y + ph - 10]]) g.fillRect(px, py, 4, 4);
        if (title) stencil(g, title, 26, y + 18, 15, '#2c2a26');
      };
      const grille = (x, y, ww, hh) => { g.fillStyle = '#3c3e43'; g.fillRect(x, y, ww, hh); g.strokeStyle = '#6b6e75'; g.lineWidth = 2; for (let yy = y + 5; yy < y + hh; yy += 7) { g.beginPath(); g.moveTo(x + 3, yy); g.lineTo(x + ww - 3, yy); g.stroke(); } };
      const led = (x, y, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); };
      const gauge = (x, y, r, frac) => { g.fillStyle = '#f7f5ef'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#3c3e43'; g.lineWidth = 2; g.stroke(); const a = Math.PI * (0.75 + 1.5 * frac); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.strokeStyle = '#b23a2a'; g.stroke(); };
      if (kind === 'eclss') {
        stencil(g, 'LIFE SUPPORT · ECLSS', w / 2, 26, 17, '#b5532b', 'center');
        panel(44, 130, 'CO₂ REMOVAL');
        stencil(g, 'amine swing bed A / B', 26, 82, 13, '#5a524b'); led(40, 112, '#3fd06a'); led(60, 112, '#e0a030'); stencil(g, 'BED A ADSORB', 74, 112, 12, '#5a524b');
        gauge(190, 130, 26, 0.3);
        panel(184, 120, 'O₂ SUPPLY · N₂ / Ar MAKE-UP');
        gauge(70, 250, 28, 0.62); gauge(170, 250, 28, 0.45); stencil(g, 'O₂', 62, 290, 12, '#2c2a26'); stencil(g, 'BUFFER', 150, 290, 12, '#2c2a26');
        panel(314, 70, 'TRACE CONTAMINANT CONTROL');
        led(40, 360, '#3fd06a'); stencil(g, 'CHARCOAL BED  ·  CATALYTIC OXIDISER', 52, 360, 11, '#5a524b');
        panel(394, 106, 'CABIN FAN', '#d0ccc2'); grille(40, 420, 176, 70);
      } else if (kind === 'water') {
        stencil(g, 'WATER RECOVERY', w / 2, 26, 18, '#2a62b0', 'center');
        panel(44, 96, 'URINE PROCESSOR'); stencil(g, 'vapour compression distillation', 26, 84, 12, '#5a524b'); led(40, 116, '#3fd06a'); stencil(g, 'RUN', 52, 116, 12, '#5a524b');
        panel(150, 120, 'WATER PROCESSOR'); stencil(g, 'filters · catalytic reactor', 26, 190, 12, '#5a524b');
        g.fillStyle = '#bcd4e6'; g.fillRect(40, 205, 60, 52); g.fillRect(150, 205, 60, 52); g.strokeStyle = '#3c3e43'; g.strokeRect(40, 205, 60, 52); g.strokeRect(150, 205, 60, 52);
        g.fillStyle = '#5d8ab8'; g.fillRect(40, 225, 60, 32); g.fillRect(150, 240, 60, 17);
        stencil(g, 'WASTE', 48, 266, 11, '#2c2a26'); stencil(g, 'POTABLE', 152, 266, 11, '#2c2a26');
        panel(280, 92, 'RECOVERY RATE'); stencil(g, '92 %', w / 2, 340, 34, '#2f7a45', 'center');
        panel(382, 118, 'PUMPS', '#d0ccc2'); grille(40, 410, 80, 76); grille(136, 410, 80, 76);
      } else if (kind === 'stow') {
        stencil(g, 'STOWAGE', w / 2, 26, 18, '#2c2a26', 'center');
        const bags = [['FILTERS', '#e9e2cf'], ['SPARES · EPS', '#e9e2cf'], ['CLOTHING', '#dbe3e9'], ['HYGIENE', '#dbe3e9'], ['CO₂ CANISTERS', '#e9e2cf'], ['TOOLS · IVA', '#e9e2cf']];
        bags.forEach(([t, c], i) => {
          const x = 18 + (i % 2) * 112, y = 48 + Math.floor(i / 2) * 150;
          g.fillStyle = c; rrect(g, x, y, 104, 140, 12); g.fill(); g.strokeStyle = '#a49c8b'; g.lineWidth = 2; g.stroke();
          g.strokeStyle = '#8a8270'; g.setLineDash([5, 4]); rrect(g, x + 6, y + 6, 92, 128, 9); g.stroke(); g.setLineDash([]);
          g.fillStyle = '#f7f5ef'; g.fillRect(x + 12, y + 50, 80, 28); stencil(g, t, x + 52, y + 64, 11, '#2c2a26', 'center');
          g.fillStyle = '#3c3e43'; g.fillRect(x + 42, y + 12, 20, 6);
        });
      } else if (kind === 'med') {
        stencil(g, 'MEDICAL · EMERGENCY', w / 2, 26, 16, '#2f7a45', 'center');
        panel(44, 150, 'MEDICAL KIT'); g.fillStyle = '#2f7a45'; g.fillRect(108, 96, 40, 12); g.fillRect(122, 82, 12, 40);
        stencil(g, 'defibrillator · drugs · dosimeters', 26, 175, 11, '#5a524b');
        panel(204, 120, 'PORTABLE BREATHING APPARATUS'); g.fillStyle = '#e0a030'; rrect(g, 40, 236, 70, 74, 10); g.fill(); rrect(g, 146, 236, 70, 74, 10); g.fill();
        stencil(g, 'PBA', 75, 274, 14, '#2c2a26', 'center'); stencil(g, 'PBA', 181, 274, 14, '#2c2a26', 'center');
        panel(334, 160, 'FIRE PORT · SMOKE DETECTOR'); g.fillStyle = '#b23a2a'; g.beginPath(); g.arc(70, 420, 22, 0, Math.PI * 2); g.fill();
        stencil(g, 'insert the extinguisher', 104, 410, 11, '#5a524b'); stencil(g, 'nozzle here', 104, 428, 11, '#5a524b');
      }
    });
  }
  function rack(kind, a, w, h, depth) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), [lam(0xb9b4a9), lam(0xb9b4a9), lam(0xc9c4b8), lam(0xb9b4a9), lam(0xffffff, { map: rackFace(kind) }), lam(0xb9b4a9)]);
    body.position.y = h / 2; g.add(body);
    const trim = box(w + 0.04, 0.05, depth + 0.04, 0x8d8a84); trim.position.y = h + 0.02; g.add(trim);
    atWall(g, a, depth / 2 + 0.08, 0.0);
    contactShadow(w * 1.25, depth * 1.8, g.position.x * 0.98, g.position.z * 0.98, -a);
    return g;
  }

  // ---- the views through the windows: real horizon under the game's sky
  function drawWindow(win, s, env) {
    const { g, c, t } = win, W = c.width, H = c.height, Ut = U();
    const day = Ut.smooth(-0.12, 0.12, env.sinEl), dim = Math.exp(-env.tau * 0.22), storm = Ut.clamp((env.tau - 1) / 3, 0, 1);
    const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
    const rgb = a => `rgb(${a[0]},${a[1]},${a[2]})`;
    let top = mix([8, 8, 14], [176, 132, 98], day * dim), hor = mix([16, 14, 20], [226, 186, 146], day * dim);
    top = mix(top, [120, 78, 48], storm * day); hor = mix(hor, [150, 96, 60], storm * day);
    const sky = g.createLinearGradient(0, 0, 0, H * 0.62); sky.addColorStop(0, rgb(top)); sky.addColorStop(1, rgb(hor));
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    if (day < 0.3) {   // stars, fewer through dust
      const n = Math.round(60 * (1 - day / 0.3) * Math.exp(-env.tau * 0.6));
      g.fillStyle = '#f2efe6'; for (let i = 0; i < n; i++) { const x = Ut.hash(i, win.seed) * W, y = Ut.hash(win.seed, i + 7) * H * 0.6; g.fillRect(x, y, 1.6, 1.6); }
    }
    const light = 0.12 + 0.88 * day * (0.45 + 0.55 * dim);
    g.fillStyle = rgb(mix([20, 12, 8], [140, 86, 56], light)); g.fillRect(0, H * 0.62, W, H);
    if (horizonImg && horizonImg.complete && horizonImg.naturalWidth) {
      // horizon line of the panorama sits 12° from its top and 5.5° from its bottom (as on the ring outside)
      const iw = horizonImg.naturalWidth, ih = horizonImg.naturalHeight, sw = iw / 7;
      const u = (((win.a / (Math.PI * 2)) % 1) + 1) % 1, sx = Math.min(iw - sw, Math.max(0, u * iw - sw / 2));
      const dh = H * 0.42, dy = H * 0.62 - dh * (12 / 17.5);
      win.tmp.g.clearRect(0, 0, W, H);
      win.tmp.g.globalCompositeOperation = 'source-over'; win.tmp.g.drawImage(horizonImg, sx, 0, sw, ih, 0, dy, W, dh);
      win.tmp.g.globalCompositeOperation = 'source-atop'; win.tmp.g.fillStyle = `rgba(0,0,0,${1 - light})`; win.tmp.g.fillRect(0, 0, W, H);
      if (storm > 0) { win.tmp.g.fillStyle = `rgba(150,96,60,${storm * 0.55})`; win.tmp.g.fillRect(0, 0, W, H); }
      g.drawImage(win.tmp.c, 0, 0);
    }
    // the inner pane: a faint reflection of the room lights
    const ref = g.createLinearGradient(0, 0, W, H); ref.addColorStop(0, 'rgba(255,250,240,0.12)'); ref.addColorStop(0.4, 'rgba(255,250,240,0)'); ref.addColorStop(1, 'rgba(255,250,240,0.05)');
    g.fillStyle = ref; g.fillRect(0, 0, W, H);
    t.needsUpdate = true;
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

    // ---- floor: diamond-tread plates in the middle, a dark rubber ring, the hatch to the water tanks below (water is also the radiation shield)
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
      stencil(g, 'WATER STORE', w / 2, 110, 26, '#1d1a18', 'center'); stencil(g, 'RADIATION SHELTER', w / 2, 146, 19, '#1d1a18', 'center'); stencil(g, 'below floor · 1 200 L', w / 2, 180, 16, '#3c3a36', 'center');
      g.fillStyle = '#55524c'; g.fillRect(w / 2 - 30, 206, 60, 12);
    });
    const hatch = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), lam(0xffffff, { map: hatchTex })); hatch.rotation.x = -Math.PI / 2; add(hatch, -1.0, 0.008, 1.6);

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
      labels.forEach((t, i) => stencil(g, t, 18 + i * 171, h * 0.53, 15, '#8f897d'));
      g.fillStyle = 'rgba(0,0,0,0.05)'; for (let x = 0; x < w; x += 128) g.fillRect(x + 2, 0, 6, h * 0.85);
    });
    wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(-2, 1);   // negative: the wall is seen from inside, so the stencils read the right way round
    const gap = 0.16;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, ROOM_H, 96, 1, true, gap, Math.PI * 2 - 2 * gap), lam(0xffffff, { map: wallTex, side: THREE.BackSide }));
    add(wall, 0, ROOM_H / 2, 0);
    // handrail all round, except at the door
    const rail = new THREE.Mesh(new THREE.TorusGeometry(R - 0.1, 0.022, 6, 120, Math.PI * 2 - 2 * gap - 0.12), lam(0x9a968c));
    rail.rotation.x = Math.PI / 2; rail.rotation.z = -Math.PI / 2 + gap + 0.06; add(rail, 0, 1.0, 0);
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
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 64), lam(0xffffff, { map: ceilTex })); ceil.rotation.x = Math.PI / 2; add(ceil, 0, ROOM_H, 0);
    dyn.panels = [];
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) / 6 * Math.PI * 2;
      const fr = box(1.3, 0.05, 0.5, 0xb9b4a9); fr.rotation.y = -a; add(fr, Math.sin(a) * 2.9, ROOM_H - 0.03, Math.cos(a) * 2.9);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.38), basic(0xfffbee)); p.rotation.x = Math.PI / 2; p.rotation.z = a; add(p, Math.sin(a) * 2.9, ROOM_H - 0.06, Math.cos(a) * 2.9);
      dyn.panels.push(p);
    }
    const diff = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.18, 32, 1, true), lam(0xb9b4a9, { side: THREE.DoubleSide })); add(diff, 0, ROOM_H - 0.09, 0);
    const grilleTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h); g.strokeStyle = '#9d988c'; g.lineWidth = 3; for (let r = 10; r < 64; r += 9) { g.beginPath(); g.arc(64, 64, r, 0, Math.PI * 2); g.stroke(); } for (let i = 0; i < 4; i++) { g.save(); g.translate(64, 64); g.rotate(i * Math.PI / 4); g.fillStyle = '#9d988c'; g.fillRect(-64, -2, 128, 4); g.restore(); } });
    const gr = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), basic(0xffffff, { map: grilleTex, transparent: true, side: THREE.DoubleSide })); gr.rotation.x = Math.PI / 2; add(gr, 0, ROOM_H - 0.17, 0);
    const fan = new THREE.Group(); add(fan, 0, ROOM_H - 0.08, 0);
    for (let i = 0; i < 5; i++) { const b = box(0.5, 0.01, 0.13, 0x55524c); b.position.x = 0.25; b.rotation.x = 0.4; const arm = new THREE.Group(); arm.rotation.y = i / 5 * Math.PI * 2; arm.add(b); fan.add(arm); }
    put(fan, cyl(0.08, 0.08, 0.06, 0x3c3e43, 12), 0, 0, 0);
    const fanBack = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), basic(0x1d1c1a)); fanBack.rotation.x = Math.PI / 2; add(fanBack, 0, ROOM_H - 0.005, 0);
    dyn.fans.push({ m: fan, k: 9 });
    const duct = new THREE.Mesh(new THREE.TorusGeometry(R - 0.45, 0.13, 8, 96), lam(0xd0ccc2)); duct.rotation.x = Math.PI / 2; add(duct, 0, ROOM_H - 0.2, 0);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; const v = box(0.3, 0.06, 0.12, 0x6b6e75); v.rotation.y = -a; add(v, Math.sin(a) * (R - 0.45), ROOM_H - 0.36, Math.cos(a) * (R - 0.45)); }
    const tray = new THREE.Mesh(new THREE.TorusGeometry(R - 0.15, 0.05, 4, 96), lam(0x6b6e75)); tray.rotation.x = Math.PI / 2; add(tray, 0, ROOM_H - 0.08, 0);
    // caution lamp over the door: flashes when the air, the heat or the battery are out of limits
    dyn.caution = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), basic(0x4a1a14)); dyn.caution.rotation.x = Math.PI; add(dyn.caution, 0, ROOM_H - 0.25, R - 0.25);
    add(box(0.26, 0.05, 0.16, 0x3c3e43), 0, ROOM_H - 0.22, R - 0.25);

    // ---- windows: small, thick, set in deep frames (as habitat windows must be, against pressure and radiation)
    if (!horizonImg && MS.img && MS.img.horizon) { horizonImg = new Image(); horizonImg.onload = () => { winAcc = 99; }; horizonImg.src = MS.img.horizon; }
    dyn.windows = [];
    [Math.PI / 2 + 0.55, -Math.PI / 2 - 0.62, Math.PI * 0.8].forEach((a, i) => {
      const live = liveCanvas(256, 256), tmp = liveCanvas(256, 256);
      const win = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), basic(0xffffff, { map: live.t }));
      const rr = R - 0.02; win.position.set(Math.sin(a) * rr, 1.6, Math.cos(a) * rr); win.lookAt(0, 1.6, 0); scene.add(win);
      const well = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 32, 1, true), lam(0x6f6b64, { side: THREE.DoubleSide }));
      well.position.set(Math.sin(a) * (R - 0.08), 1.6, Math.cos(a) * (R - 0.08)); well.lookAt(0, 1.6, 0); well.rotateX(Math.PI / 2); scene.add(well);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 32), lam(0x8d8a84)); rim.position.set(Math.sin(a) * (R - 0.16), 1.6, Math.cos(a) * (R - 0.16)); rim.lookAt(0, 1.6, 0); scene.add(rim);
      for (let k = 0; k < 8; k++) { const bolt = cyl(0.018, 0.018, 0.03, 0x55524c, 6); const b = k / 8 * Math.PI * 2; bolt.position.set(Math.cos(b) * 0.5, Math.sin(b) * 0.5, 0.06); bolt.rotation.x = Math.PI / 2; rim.add(bolt); }
      const shutter = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), basic(0x3c3e43)); shutter.position.set(0, -0.62, 0.04); rim.add(shutter);
      dyn.windows.push(Object.assign(live, { a, tmp, seed: 31 + i * 17 }));
    });

    // ---- airlock tube: ribs, floor grating, bench, handrails, a dust brush on the wall, the outer hatch
    const tubeTex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#e3e0d8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c2bdb1'; g.lineWidth = 3;
      for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, TUBE1 - TUBE0, 32, 1, true), lam(0xffffff, { map: tubeTex, side: THREE.BackSide }));
    tube.rotation.x = Math.PI / 2; add(tube, 0, 1.25, (TUBE0 + TUBE1) / 2);
    const gtex = floorTex.clone(); gtex.needsUpdate = true; gtex.repeat.set(1.5, 3.5);
    add(box(1.8, 0.04, TUBE1 - TUBE0, 0xffffff, { map: gtex }), 0, 0.02, (TUBE0 + TUBE1) / 2);
    for (const z of [6.2, 7.2, 8.2, 9.2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.05, 6, 32), lam(0xb7b2a6)); add(ring, 0, 1.25, z); }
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
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 20), lam(0x55524c)); wheel.position.z = 0.05; dyn.outer.add(wheel);
    for (let k = 0; k < 3; k++) { const sp = box(0.56, 0.03, 0.03, 0x55524c); sp.rotation.z = k * Math.PI / 3; sp.position.z = 0.05; wheel.add(sp); }
    const oport = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), basic(0xc89a70)); oport.position.set(0, 0.7, 0.03); dyn.outer.add(oport);
    dyn.outsideWin = { live: liveCanvas(256, 256), tmp: liveCanvas(256, 256) };
    Object.assign(dyn.outsideWin.live, { a: 0, tmp: dyn.outsideWin.tmp, seed: 5 });
    dyn.outside = add(new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), basic(0xffffff, { map: dyn.outsideWin.live.t })), 0, 1.25, TUBE1 + 0.05);
    dyn.outside.rotation.y = Math.PI;
    dyn.windows.push(dyn.outsideWin.live);
    // pressure panel: screen with the pressure, a status lamp, a rotating amber light over the tube while it cycles
    const panel = add(box(0.07, 0.62, 0.48, 0x3e4046), 1.05, 1.35, 7.4);
    dyn.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), basic(0x3fd06a)); dyn.lamp.position.set(-0.05, 0.23, 0.15); panel.add(dyn.lamp);
    dyn.alScreen = liveCanvas(256, 160);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.25), basic(0xffffff, { map: dyn.alScreen.t })); scr.position.set(-0.04, -0.02, 0); scr.rotation.y = -Math.PI / 2; panel.add(scr);
    for (const [y, c] of [[-0.24, 0xb23a2a], [-0.24, 0x2f7a45]]) { const b = cyl(0.03, 0.03, 0.03, c, 10); b.rotation.z = Math.PI / 2; b.position.set(-0.05, y, c === 0xb23a2a ? -0.1 : 0.1); panel.add(b); }
    dyn.beacon = add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), basic(0x5a3c10)), 0, 2.42, 7.0); dyn.beacon.rotation.x = Math.PI;
    dyn.beaconLight = new THREE.PointLight(0xffa020, 0, 5, 1.2); dyn.beaconLight.position.set(0, 2.2, 7.0); scene.add(dyn.beaconLight);

    // ---- console desk (north): three live screens, keyboard, headset, mug, chair
    add(box(2.6, 0.06, 0.8, 0xd9d5cb), 0, 0.8, -4.55);
    add(box(2.5, 0.76, 0.08, 0x8d8a84), 0, 0.39, -4.92);
    for (const sx of [-1, 1]) add(box(0.06, 0.76, 0.75, 0x8d8a84), sx * 1.24, 0.39, -4.55);
    contactShadow(3.2, 1.4, 0, -4.6);
    dyn.screens = [];
    [-0.86, 0, 0.86].forEach((x, i) => {
      const sc = add(box(0.78, 0.5, 0.04, 0x2c2e33), x, 1.27, -4.82); sc.rotation.y = x * -0.25;
      const live = liveCanvas(512, 320);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), basic(0xffffff, { map: live.t })); face.position.z = 0.022; sc.add(face);
      const st = box(0.06, 0.3, 0.06, 0x3c3e43); st.position.set(0, -0.3, -0.02); sc.add(st);
      dyn.screens.push(live);
    });
    const kb = add(box(0.55, 0.025, 0.18, 0x3c3e43), 0, 0.845, -4.35);
    const keysTex = canvasTex(128, 48, (g, w, h) => { g.fillStyle = '#3c3e43'; g.fillRect(0, 0, w, h); g.fillStyle = '#8d9096'; for (let y = 4; y < h - 4; y += 9) for (let x = 4; x < w - 4; x += 8.5) g.fillRect(x, y, 6.5, 6.5); });
    const kf = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.16), basic(0xffffff, { map: keysTex })); kf.rotation.x = -Math.PI / 2; kf.position.y = 0.014; kb.add(kf);
    const mug = add(cyl(0.045, 0.04, 0.1, 0xb5532b, 12), 0.75, 0.88, -4.3);
    const lid = cyl(0.046, 0.046, 0.015, 0x3c3e43, 12); lid.position.y = 0.055; mug.add(lid);
    const hs = add(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 16, Math.PI), lam(0x2c2e33)), -0.75, 0.85, -4.35); hs.rotation.x = -Math.PI / 2;
    add(box(0.3, 0.01, 0.22, 0xf3f1ea), -0.45, 0.835, -4.3).rotation.y = 0.2;
    // chair
    add(cyl(0.25, 0.25, 0.08, 0x4b4f57, 16), 0, 0.5, -3.7); add(cyl(0.04, 0.04, 0.45, 0x777777, 8), 0, 0.25, -3.7);
    add(box(0.46, 0.4, 0.06, 0x4b4f57), 0, 0.78, -3.45);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, leg = box(0.32, 0.03, 0.04, 0x55524c); leg.rotation.y = a; add(leg, Math.sin(a) * 0.14, 0.03, -3.7 + Math.cos(a) * 0.14); }
    contactShadow(0.8, 0.8, 0, -3.7);

    // ---- bunk (west): frame, mattress, sleeping bag, pillow, a curtain half drawn, reading lamp, a shelf with a photo
    add(box(0.95, 0.42, 2.0, 0x8d8a84), -4.4, 0.21, -1.0);
    add(box(0.9, 0.1, 1.95, 0xd9d5cb), -4.4, 0.47, -1.0);
    const bag = add(box(0.82, 0.12, 1.45, 0x3f6fa8), -4.38, 0.58, -0.72);
    const zip = box(0.02, 0.01, 1.4, 0xc9c4b8); zip.position.set(0.2, 0.065, 0); bag.add(zip);
    add(box(0.62, 0.12, 0.34, 0xf3f1ea), -4.4, 0.6, -1.72);
    add(box(0.95, 0.06, 2.0, 0x8d8a84), -4.4, 2.15, -1.0);                    // canopy
    const curtTex = canvasTex(128, 256, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + 30 * Math.sin(x / w * Math.PI * 7); g.fillStyle = `rgb(${v - 40},${v - 15},${v + 10})`; g.fillRect(x, 0, 1, h); } });
    const curt = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.65), lam(0xffffff, { map: curtTex, side: THREE.DoubleSide })); curt.rotation.y = Math.PI / 2; add(curt, -3.92, 1.3, -1.6);
    add(box(0.04, 0.04, 2.0, 0x6b6e75), -3.92, 2.12, -1.0);
    const rlamp = add(box(0.12, 0.06, 0.08, 0x3c3e43), -4.75, 1.35, -1.6);
    const rglow = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.05), basic(0xfff0c8)); rglow.rotation.x = Math.PI / 2; rglow.position.y = -0.031; rlamp.add(rglow);
    add(box(0.25, 0.04, 0.7, 0xc9c4b8), -4.95, 1.05, -0.3);
    const photoTex = canvasTex(64, 48, (g, w, h) => { g.fillStyle = '#7fa8d0'; g.fillRect(0, 0, w, h * 0.55); g.fillStyle = '#5f8a4a'; g.fillRect(0, h * 0.55, w, h); g.fillStyle = '#f3f1ea'; g.fillRect(w * 0.42, h * 0.25, 7, 20); g.lineWidth = 4; g.strokeStyle = '#3c3a36'; g.strokeRect(0, 0, w, h); });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), basic(0xffffff, { map: photoTex })); photo.rotation.y = Math.PI / 2; add(photo, -4.9, 1.14, -0.4);
    add(box(0.05, 0.18, 0.13, 0x8a2e2a), -4.92, 1.16, -0.1);
    contactShadow(1.4, 2.5, -4.4, -1.0);

    // ---- galley (east): counter with drawers, water dispenser with a display, food warmer, upper lockers with labelled meal packs
    const galTex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#cfcac0'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) { g.strokeStyle = '#a9a499'; g.lineWidth = 3; g.strokeRect(10 + i * 125, 10, 115, h - 20); g.fillStyle = '#8d8a84'; g.fillRect(45 + i * 125, 30, 45, 8); }
      stencil(g, 'DRINK BAGS', 67, 150, 15, '#5a524b', 'center'); stencil(g, 'UTENSILS', 192, 150, 15, '#5a524b', 'center'); stencil(g, 'WIPES', 317, 150, 15, '#5a524b', 'center'); stencil(g, 'TRASH · WET', 442, 150, 15, '#5a524b', 'center');
    });
    add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.88, 2.0), [lam(0xcfcac0), lam(0xffffff, { map: galTex }), lam(0xd9d5cb), lam(0xcfcac0), lam(0xcfcac0), lam(0xcfcac0)]), 4.45, 0.44, -1.0);
    add(box(0.84, 0.04, 2.04, 0x9a968c), 4.45, 0.9, -1.0);
    const lockTex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#b9b4a9'; g.fillRect(0, 0, w, h);
      const t = ['FOOD · SOL 1–90', 'FOOD · SOL 91–180', 'FOOD · SOL 181–270', 'FOOD · SOL 271–355'];
      for (let i = 0; i < 4; i++) { g.strokeStyle = '#8d8a84'; g.lineWidth = 4; g.strokeRect(8 + i * 126, 8, 118, h - 16); g.fillStyle = '#f7f5ef'; g.fillRect(18 + i * 126, 40, 98, 34); stencil(g, t[i], 67 + i * 126, 57, 12, '#2c2a26', 'center'); g.fillStyle = '#5d6066'; g.fillRect(52 + i * 126, 200, 30, 10); }
    });
    add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 2.0), [lam(0xb9b4a9), lam(0xffffff, { map: lockTex }), lam(0xb9b4a9), lam(0xb9b4a9), lam(0xb9b4a9), lam(0xb9b4a9)]), 4.75, 2.05, -1.0);
    // water dispenser: hot and ambient, with a small display
    const disp = add(box(0.3, 0.5, 0.36, 0xe9e6de), 4.6, 1.17, -0.25);
    const dTex = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#10261a'; g.fillRect(0, 0, w, h); stencil(g, 'H₂O  READY', 8, 20, 15, '#7ee09a'); stencil(g, 'HOT 79 °C', 8, 44, 14, '#7ee09a'); });
    const dScr = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), basic(0xffffff, { map: dTex })); dScr.rotation.y = -Math.PI / 2; dScr.position.set(-0.155, 0.12, 0); disp.add(dScr);
    for (const zz of [-0.08, 0.08]) { const n = cyl(0.015, 0.015, 0.08, 0x777777, 6); n.position.set(-0.17, -0.12, zz); disp.add(n); }
    const tap = add(cyl(0.04, 0.04, 0.3, 0x9a9a9a, 8), 4.3, 1.05, -0.5); tap.rotation.z = 0.5;
    // food warmer
    const warm = add(box(0.4, 0.3, 0.55, 0xd9d5cb), 4.55, 1.07, -1.4);
    const wd = box(0.01, 0.24, 0.42, 0x3c3e43); wd.position.set(-0.2, 0, -0.03); warm.add(wd);
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.03), basic(0xe0a030)); wl.rotation.y = -Math.PI / 2; wl.position.set(-0.206, 0.08, 0.23); warm.add(wl); dyn.blink.push({ m: wl, f: 0.25, on: 0xe0a030, off: 0x553a10 });
    for (let i = 0; i < 4; i++) add(box(0.22, 0.14, 0.3, [0xd7832b, 0x5d8a3c, 0xc9a24a, 0xa6493a][i]), 4.35, 0.99, -2.0 + i * 0.12 + (i > 1 ? 0.15 : 0)).rotation.y = 0.2 * (i - 1.5);
    contactShadow(1.3, 2.5, 4.45, -1.0);

    // ---- life-support and storage racks along the wall
    rack('eclss', -2.35, 1.05, 2.05, 0.62);     // north-west
    rack('water', -1.12, 0.95, 1.95, 0.58);     // west-south-west, by the suit rack
    rack('stow', 2.2, 0.95, 1.9, 0.55);         // north-east, by the window
    rack('med', 1.18, 0.85, 1.95, 0.45);        // east-south-east
    // status LEDs on the racks
    for (const [a, y, c, f] of [[-2.35, 1.82, 0x3fd06a, 1.3], [-2.35, 1.86, 0xe0a030, 0.37], [-1.12, 1.75, 0x3fd06a, 0.9], [1.18, 1.85, 0x3fd06a, 0.5]]) {
      const r = R - 0.08 - (a === -2.35 ? 0.62 : a === -1.12 ? 0.58 : 0.45) - 0.012;
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.018, 8), basic(c)); l.position.set(Math.sin(a + 0.12) * r, y, Math.cos(a + 0.12) * r); l.rotation.y = a + Math.PI; scene.add(l);
      dyn.blink.push({ m: l, f, on: c, off: 0x222222 });
    }
    // fire extinguisher by the medical rack
    const ext = add(cyl(0.08, 0.08, 0.5, 0xb23a2a, 12), Math.sin(0.82) * (R - 0.25), 0.55, Math.cos(0.82) * (R - 0.25));
    const nz = cyl(0.02, 0.02, 0.15, 0x2c2a26, 6); nz.position.y = 0.3; ext.add(nz);

    // ---- suit rack (south-west, by the inner door): frame, shelf with the helmet bag, umbilical, the suit itself
    add(box(1.3, 0.06, 0.6, 0x8d8a84), -2.9, 2.2, 4.3); add(box(0.06, 2.2, 0.06, 0x8d8a84), -3.5, 1.1, 4.3); add(box(0.06, 2.2, 0.06, 0x8d8a84), -2.3, 1.1, 4.3);
    add(box(1.3, 0.05, 0.6, 0x6b6e75), -2.9, 0.03, 4.3);
    dyn.suit = suitFigure(); dyn.suit.position.set(-2.9, 0.05, 4.3); dyn.suit.rotation.y = Math.PI * 0.8; scene.add(dyn.suit);
    add(box(0.4, 0.25, 0.3, 0x2a62b0), -2.7, 2.36, 4.3);
    const umb = add(new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 6, 16, Math.PI), lam(0x2c2e33)), -3.35, 1.5, 4.1); umb.rotation.z = Math.PI / 2;
    const chg = add(box(0.18, 0.25, 0.1, 0x3e4046), -3.5, 1.7, 4.15);
    const chgL = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), basic(0x3fd06a)); chgL.position.set(0, 0.06, 0.051); chg.add(chgL); dyn.chargeLed = chgL;
    contactShadow(1.5, 1.0, -2.9, 4.3, -0.3);

    // ---- tool board (south-east): pegboard with painted outlines and the spare tools
    const pegTex = canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = '#d2cdc2'; g.fillRect(0, 0, w, h); g.fillStyle = '#b1ab9f'; for (let y = 8; y < h; y += 14) for (let x = 8; x < w; x += 14) { g.beginPath(); g.arc(x, y, 2, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = '#2c2a26'; g.lineWidth = 2; g.setLineDash([4, 3]);
      [[30, 30, 18, 110], [92, 22, 14, 130], [150, 30, 20, 100], [208, 30, 14, 110]].forEach(([x, y, ww, hh]) => g.strokeRect(x, y, ww, hh));
      g.setLineDash([]); stencil(g, 'SPARE TOOLS · RETURN AFTER USE', w / 2, h - 16, 12, '#2c2a26', 'center');
    });
    const tb = add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.05), [lam(0xd2cdc2), lam(0xd2cdc2), lam(0xd2cdc2), lam(0xd2cdc2), lam(0xffffff, { map: pegTex }), lam(0xd2cdc2)]), 3.0, 1.5, 4.55); tb.rotation.y = -0.55 + Math.PI;
    const tools = [[0x9b6a3a, 0.07, 0.42], [0x8d9399, 0.05, 0.55], [0xb23a2a, 0.08, 0.36], [0x6f7378, 0.05, 0.4]];
    tools.forEach(([c, w, h], i) => { const t = box(w, h, 0.03, c); t.position.set(0.53 - i * 0.35, 0.02, 0.05); tb.add(t); });
    add(box(1.4, 0.5, 0.5, 0x8d8a84), 3.0, 0.25, 4.4).rotation.y = -0.55;
    const tbox = add(box(0.5, 0.2, 0.25, 0xb23a2a), 3.0, 0.6, 4.4); tbox.rotation.y = -0.4;
    contactShadow(1.8, 1.0, 3.0, 4.4, 0.55);

    // labels
    for (const [t, x, y, z] of [['Console', 0, 2.05, -4.5], ['Bunk', -4.3, 2.45, -1.0], ['Galley', 4.3, 2.75, -1.0], ['Suit rack', -2.6, 2.62, 3.85], ['Tool board', 3.0, 2.25, 4.5], ['Airlock', 0, 2.45, 5.7]]) {
      const l = label(t); l.position.set(x, y, z); scene.add(l);
    }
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
    const p = s.player, list = [
      { id: 'in-console', kind: 'console', name: 'Base console', x: 0, z: -4.3, r: 1.2 },
      { id: 'in-bunk', kind: 'bunk', name: 'Bunk: sleep', x: -4.3, z: -1.0, r: 1.1 },
      { id: 'in-galley', kind: 'galley', name: 'Galley: eat and drink', x: 4.3, z: -1.0, r: 1.1 },
      { id: 'in-suit', kind: 'suitrack', name: p.suit ? 'Suit rack: take off the suit' : 'Suit rack: put on the suit', x: -2.9, z: 4.1, r: 0.9 },
      { id: 'in-tools', kind: 'toolboard', name: 'Tool board', x: 2.9, z: 4.3, r: 0.9 },
      { id: 'in-panel', kind: 'airpanel', name: cyc ? 'Airlock panel: cycling…' : s.airlock === 'mars' ? 'Airlock panel: pressurise' : 'Airlock panel: depressurise', x: 0.8, z: 7.4, r: 0.7 },
    ];
    if (MS.faults) list.push(...MS.faults.targets(s));
    if ((s.airlock === 'mars' || cyc) && p.z < TUBE0) list.push({ id: 'in-door', kind: 'innerdoor', name: 'Inner airlock door (closed)', x: 0, z: TUBE0 - 0.3, r: 0.8 });
    return list;
  }

  // Walking inside: the round wall, the furniture and racks, and the airlock doors, which open only at the right pressure
  const RACKS = [[-2.35, 0.62], [-1.12, 0.58], [2.2, 0.55], [1.18, 0.45]];
  const blocks = [[0, -4.6, 1.3], [-4.4, -1.0, 1.0], [4.45, -1.0, 1.0], [-2.9, 4.3, 0.55], [3.0, 4.4, 0.7]]
    .concat(RACKS.map(([a, d]) => [Math.sin(a) * (R - 0.2), Math.cos(a) * (R - 0.2), d + 0.15]));
  function move(s, dx, dz) {
    const p = s.player, innerOpen = s.airlock !== 'mars' && !cyc, outerOpen = s.airlock === 'mars' && !cyc;
    let nx = p.x + dx, nz = p.z + dz;
    if (p.z < TUBE0) {
      // in the room: the round wall, with a passage through the door when it is open
      const r = Math.hypot(nx, nz), lim = R - 0.35;
      const passage = innerOpen && Math.abs(nx) < 0.55 && nz > 4.0;
      if (!passage && r > lim) { nx *= lim / r; nz *= lim / r; }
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
    if (screenAcc > 1) { screenAcc = 0; drawScreens(s); }
    if (cyc || !dyn.alDrawn || screenAcc === 0) { drawAirlockScreen(s); dyn.alDrawn = true; }
    winAcc += dt || 0.016;
    if (winAcc > 2) { winAcc = 0; const env = MS.sim.env(s); for (const w of dyn.windows) drawWindow(w, s, env); }
    camera.position.set(p.x, 1.62, p.z);
    renderer.render(scene, camera);
  }

  return { render, targets, move, startCycle, cycling, airlockPressure, TUBE0, TUBE1, R };
})();
