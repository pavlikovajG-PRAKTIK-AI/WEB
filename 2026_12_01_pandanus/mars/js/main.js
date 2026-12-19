/* Mesa Station — start-up, input, main loop */
window.MS = window.MS || {};

MS.main = (function () {
  const D = MS.data, U = MS.util;
  const keys = {};
  let canvas, last = 0, t = 0, target = null, saveAcc = 0;
  const look = { nx: 0, ny: 0, inView: false, drag: null, touch: null };
  const colliders = [
    { x: 0, z: 0, r: 7.6 }, { x: 0, z: 8, r: 1.7 }, { x: -15, z: -3, r: 5 }, { x: 18, z: -2, r: 6.8 },
    { x: -28.5, z: -23, r: 5 }, { x: -28, z: -16.5, r: 2.8 }, { x: -22.5, z: -18.5, r: 2 }, { x: -6, z: -26, r: 1.2 },
    { x: 232, z: -168, r: 1.4 },
  ];
  const SPEEDS_OUT = [0.5, 1, 2], SPEEDS_IN = [1, 10, 60];
  // Panel rows and the charging post block the way too; tag = what a rover crash would damage
  [[0, 'hab'], [1, 'hab'], [2, 'hab'], [3, 'gh'], [4, 'plant'], [5, 'plant'], [6, 'plant'], [7, null], [8, null]].forEach(([i, tag]) => { colliders[i].tag = tag; });
  MS.data.panelRows.forEach((r, i) => colliders.push({ x: r.x, z: r.z, r: 2.6, tag: 'row' + i }));
  colliders.push({ x: 13, z: 17, r: 0.5, tag: null });
  // Looking around: on foot it turns you; in the rover it only turns your head (the rover is steered with A / D)
  function turnView(p, d) { if (p.driving) p.lookOff = U.clamp((p.lookOff || 0) + d, -1.7, 1.7); else p.yaw += d; }

  function boot() {
    canvas = MS.world.init(document.getElementById('viewport'));
    MS.ui.init();
    const loaded = MS.state.load();
    if (!loaded) MS.state.set(MS.state.createInitial());
    const s = MS.state.get();
    const start = () => {
      const p = s.player;
      if (p.indoor) MS.ui.toast(p.suit ? 'You are in HAB-01, in your suit.' : 'You are inside HAB-01. Console on the desk, suit rack by the airlock: walk up and press E.');
      MS.ui.handleEvents(MS.sim.advance(0.01, {}));
    };
    MS.ui.showIntro(start);

    // ---- looking around: works with a mouse, a touchpad or a touchscreen
    // Free mouse (default): move the cursor towards an edge of the view to turn, the further the faster.
    // Hold the button and drag to look; two-finger swipe on a touchpad (or the wheel) turns too.
    // Double-click or P locks the pointer for classic mouse look.
    const vp = document.getElementById('viewport');
    const lockedNow = () => document.pointerLockElement === canvas;
    const blocked = () => MS.ui.isModalOpen() || document.getElementById('intro').classList.contains('open');
    const P = () => MS.state.get().player;
    const ySign = () => (MS.ui.controls().invertY ? -1 : 1);
    const pitchBy = d => { const p = P(); p.pitch = U.clamp(p.pitch + d, -1.35, 1.2); };
    let lastClick = 0, dragMoved = 0;
    vp.addEventListener('pointerdown', ev => {
      if (blocked()) return;
      if (ev.pointerType === 'touch') { look.touch = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, t: performance.now() }; return; }
      if (ev.button !== 0) return;
      if (!lockedNow()) { look.drag = { x: ev.clientX, y: ev.clientY }; dragMoved = 0; }
      else useTarget();
    });
    window.addEventListener('pointerup', ev => {
      if (look.touch && ev.pointerId === look.touch.id) {
        const tap = Math.hypot(ev.clientX - look.touch.sx, ev.clientY - look.touch.sy) < 12 && performance.now() - look.touch.t < 350;
        look.touch = null; if (tap && !blocked()) useTarget(); return;
      }
      if (look.drag) { const click = dragMoved < 6; look.drag = null; if (click && !blocked()) { const now = performance.now(); if (now - lastClick > 260) useTarget(); lastClick = now; } }
    });
    window.addEventListener('pointercancel', () => { look.drag = null; look.touch = null; });
    vp.addEventListener('contextmenu', ev => ev.preventDefault());
    vp.addEventListener('dblclick', () => { if (!blocked()) togglePointerLock(); });
    vp.addEventListener('mouseleave', () => { look.nx = 0; look.ny = 0; look.inView = false; });
    window.addEventListener('pointermove', ev => {
      const s = MS.state.get(); if (!s) return;
      const c = MS.ui.controls();
      if (blocked()) { look.nx = 0; look.ny = 0; return; }
      if (lockedNow()) {
        turnView(s.player, -ev.movementX * 0.0022 * c.sensitivity);
        pitchBy(-ev.movementY * 0.0022 * c.sensitivity * ySign());
        return;
      }
      const tch = look.touch && ev.pointerId === look.touch.id ? look.touch : null;
      const drag = tch || (look.drag && ev.pointerType !== 'touch' ? look.drag : null);
      if (drag) {
        const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; drag.x = ev.clientX; drag.y = ev.clientY;
        dragMoved += Math.abs(dx) + Math.abs(dy);
        const k = (tch ? 0.0055 : 0.0042) * c.sensitivity;
        turnView(s.player, -dx * k); pitchBy(-dy * k * ySign());
        look.nx = 0; look.ny = 0; return;
      }
      const overUI = ev.target && ev.target.closest && ev.target.closest('button, #help-bar, .hud, #toasts');
      if (ev.pointerType === 'touch' || overUI) { look.nx = 0; look.ny = 0; return; }
      const r = vp.getBoundingClientRect();
      look.inView = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
      look.nx = look.inView ? ((ev.clientX - r.left) / r.width) * 2 - 1 : 0;
      look.ny = look.inView ? ((ev.clientY - r.top) / r.height) * 2 - 1 : 0;
    });
    // two-finger sideways swipe on a touchpad arrives as horizontal wheel events: it turns the view (same in Pandanus Shore)
    vp.addEventListener('wheel', ev => {
      if (blocked()) return;
      ev.preventDefault();
      if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) { if (Math.abs(ev.deltaY) > 2) MS.ui.selectTool(null, ev.deltaY > 0 ? 1 : -1); return; }      // vertical wheel: next / previous tool, as in Pandanus Shore
      const c = MS.ui.controls(), k = (ev.deltaMode === 1 ? 16 : 1) * 0.0026 * c.sensitivity;
      turnView(P(), -ev.deltaX * k);
    }, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', ev => { keys[ev.code] = false; keys['k_' + (ev.key || '').toLowerCase()] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    const saveNow = () => MS.state.save();
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
    last = performance.now();
    requestAnimationFrame(loop);
  }

  function togglePointerLock() {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    else if (canvas.requestPointerLock) canvas.requestPointerLock();
  }
  function useTarget() {
    const s = MS.state.get(); if (!s) return;
    if (target) MS.ui.swingTool();
    MS.act.interact(target);
    MS.world.forceSync(s);
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  }

  // Keys follow Pandanus Shore: F1 decisions, E / click use, I study (spectrometer), R rest, B backpack (Drop there),
  // H base (homestead), G guide (physics notes), J journal (messages), M map, O where am I, N new game, U about,
  // V clear view, F fullscreen, P pointer lock, + / − time speed. Mars only: X rover. Tab, Q, 1–8, C, L, T, K
  // are Pandanus keys for things Mars does not have, so they do nothing here.
  function onKey(ev) {
    const s = MS.state.get(); if (!s) return;
    if (document.getElementById('intro').classList.contains('open')) return;
    if (ev.target && /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return;
    keys[ev.code] = true; keys['k_' + (ev.key || '').toLowerCase()] = true;
    if (ev.key === 'F1') {
      ev.preventDefault();
      if (document.getElementById('advice').classList.contains('open')) MS.ui.closeModal('advice'); else MS.ui.openAdvice();
      return;
    }
    // F2: all keys (no Shift needed; the same in Pandanus Shore)
    if (ev.key === 'F2') { ev.preventDefault(); const h = document.getElementById('help'); if (h.classList.contains('open')) MS.ui.closeModal('help'); else MS.ui.open('help'); return; }
    if (ev.code === 'Escape') { MS.ui.closeAll(); return; }
    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
    const k = (ev.key || '').toLowerCase();
    const toggle = (id, openFn) => { if (document.getElementById(id).classList.contains('open')) MS.ui.closeModal(id); else openFn(); };
    const consoleTab = tab => { const c = document.getElementById('console'); if (c.classList.contains('open') && MS.ui.consoleTab() === tab) MS.ui.closeModal('console'); else MS.ui.openConsole(tab); };
    if (k === 'm') { toggle('map', MS.ui.openMap); return; }
    if (k === 'b') { toggle('pack', MS.ui.openPack); return; }
    if (k === 'h') { consoleTab('power'); return; }
    if (k === 'g') { consoleTab('notes'); return; }
    if (k === 'j') { consoleTab('earth'); return; }
    if (k === 'n') { if (!ev.repeat) MS.ui.requestNewGame(); return; }
    if (k === 'u') { MS.ui.closeAll(); MS.ui.showIntro(); return; }
    if (k === 'f') { ev.preventDefault(); toggleFullscreen(); return; }
    if (k === 'v') { MS.ui.toggleHud(); return; }
    if (k === 'y') { MS.ui.toggleVisor(); return; }
    if (k === 'o') { MS.ui.whereAmI(); return; }
    if (k === '+' || k === '=' || ev.code === 'NumpadAdd') { MS.ui.setSpeedStep(1); return; }
    if (k === '-' || ev.code === 'NumpadSubtract') { MS.ui.setSpeedStep(-1); return; }
    if (ev.code === 'Tab') { ev.preventDefault(); return; }   // Pandanus: take a plant in hand; nothing to hold here
    if (k === 'r') {
      if (ev.repeat) return;
      if (s.player.inHab) MS.act.sleep(); else MS.ui.toast('You can sleep only inside the habitat: go in through the airlock (E).');
      return;
    }
    if (MS.ui.isModalOpen()) return;
    if (k >= '1' && k <= '9') { MS.ui.selectTool(+k - 1); return; }
    if (k === 'p') { togglePointerLock(); return; }
    if (k === 'e') { if (!ev.repeat) useTarget(); return; }
    if (k === 'i') { if (!ev.repeat) MS.act.inspect(target); return; }
    if (k === 'x') { if (!ev.repeat) { if (s.player.indoor) MS.ui.toast('The rover is parked outside.'); else roverKey(s); } return; }
    if (ev.code === 'Space') ev.preventDefault();
  }
  // X (Mars only): get into the rover when it is near, get out when driving
  function roverKey(s) {
    if (s.player.driving) { MS.act.toggleRover(); MS.world.forceSync(s); return; }
    if (Math.hypot(s.rover.x - s.player.x, s.rover.z - s.player.z) < 6) { MS.act.interact({ kind: 'rover' }); MS.world.forceSync(s); }
    else MS.ui.toast('The rover is not here. Find it on the map (M).');
  }

  // free-mouse turning: runs every frame while the cursor sits outside the central dead zone
  function freeLook(s, dt) {
    const c = MS.ui.controls();
    if (!c.freeMouse || look.drag || look.touch || !look.inView || document.pointerLockElement === canvas) return;
    const dz = c.deadzone;
    if (Math.abs(look.nx) > dz) { const m = (Math.abs(look.nx) - dz) / (1 - dz); turnView(s.player, -Math.sign(look.nx) * m * m * 2.3 * c.sensitivity * dt); }
    const dzy = dz + 0.08;
    if (Math.abs(look.ny) > dzy) { const m = (Math.abs(look.ny) - dzy) / (1 - dzy); s.player.pitch = U.clamp(s.player.pitch - Math.sign(look.ny) * m * m * 1.45 * c.sensitivity * (c.invertY ? -1 : 1) * dt, -1.35, 1.2); }
  }

  function move(s, dt) {
    const p = s.player;
    const kturn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0);
    if (p.driving) return drive(s, dt, kturn);
    p.yaw += kturn * dt * 1.8;
    if (p.indoor) {
      const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.k_z || keys.ArrowDown ? 1 : 0), sd = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      if (!f && !sd) return { moved: false, running: false };
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), l = Math.hypot(f, sd), v = (p.suit ? 1.4 : 2.0) * dt;
      if (MS.interior.move(s, (fx * f - fz * sd) / l * v, (fz * f + fx * sd) / l * v) === 'exit') { MS.act.leaveHab(); MS.world.forceSync(s); }
      return { moved: true, running: false };
    }
    const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.k_z || keys.ArrowDown ? 1 : 0);
    const side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (!fwd && !side) return { moved: false, running: false };
    const running = !!keys.Space;
    const mass = MS.items.mass(s.carry);
    let v;
    if (p.driving) {
      v = s.rover.bat > 0.05 ? (running ? 9 : 6) : 1.2;
    } else {
      // In the suit a loping gait is fastest; load and fatigue slow you down. Paces are raised for play (as in Pandanus Shore) so the base is quicker to cross
      v = (running ? 6.0 : 3.4) * (1 - 0.45 * mass / D.CARRY_CAP) * (s.vit.fatigue > 85 ? 0.6 : 1);
    }
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let dx = (fx * fwd + -fz * side), dz = (fz * fwd + fx * side);
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    const h0 = MS.world.height(p.x, p.z);
    const step = v * dt;
    let nx = p.x + dx * step, nz = p.z + dz * step;
    const grade = (MS.world.height(nx, nz) - h0) / Math.max(step, 1e-4);
    if (grade > 0.9) return { moved: false, running };        // too steep
    if (grade > 0.15) { nx = p.x + dx * step * 0.6; nz = p.z + dz * step * 0.6; }
    for (const c of colliders) {
      const r = c.r + (p.driving ? 1.6 : 0.4), ddx = nx - c.x, ddz = nz - c.z, d = Math.hypot(ddx, ddz);
      if (d < r) { nx = c.x + ddx / (d || 1) * r; nz = c.z + ddz / (d || 1) * r; }
    }
    nx = U.clamp(nx, -1150, 1150); nz = U.clamp(nz, -1150, 1150);
    const dist = Math.hypot(nx - p.x, nz - p.z);
    p.x = nx; p.z = nz;
    if (p.driving) s.rover.bat = Math.max(0, s.rover.bat - dist * 0.00025);   // ~0.25 kWh per km
    return { moved: dist > 0, running };
  }

  // Driving: W throttle, S brake and reverse, A / D (or arrows) steer, Space faster. The rover has momentum:
  // hitting something faster than about 2 m/s damages the rover, above 3 m/s also what it hits.
  function drive(s, dt, kturn) {
    const p = s.player, r = s.rover;
    if (r.v == null) r.v = 0; if (r.hp == null) r.hp = 100;
    const thr = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.k_z || keys.ArrowDown ? 1 : 0);
    const steer = ((keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0)) || kturn;
    r.steer = steer;                                                             // for the front and rear wheels on the model
    const running = !!keys.Space;
    if (r.hp <= 0) { r.v = 0; return { moved: false, running: false }; }
    const vmax = (running ? 9 : 6) * (r.hp < 40 ? 0.5 : 1) * (r.bat > 0.05 ? 1 : 0.2);
    if (thr > 0) r.v = r.v < 0 ? Math.min(0, r.v + 4 * dt) : Math.min(vmax, r.v + 2.2 * dt);
    else if (thr < 0) r.v = r.v > 0 ? Math.max(0, r.v - 4 * dt) : Math.max(-2, r.v - 1.2 * dt);
    else r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), 0.9 * dt);              // rolls to a stop
    if (r.v > vmax) r.v = Math.max(vmax, r.v - 3 * dt);
    p.yaw += steer * r.v * 0.12 * dt;                                            // turns faster the faster it goes
    if (Math.abs(r.v) < 0.01) return { moved: false, running: false };
    const step = r.v * dt, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let nx = p.x + fx * step, nz = p.z + fz * step;
    const grade = (MS.world.height(nx, nz) - MS.world.height(p.x, p.z)) / Math.max(Math.abs(step), 1e-4);
    if (grade > 0.5) { r.v *= 0.3; return { moved: false, running }; }
    if (grade > 0.15) r.v *= 1 - 0.8 * dt;
    const obstacles = colliders.concat(s.pad.rocks.filter(k => !k.carried).map(k => ({ x: k.x, z: k.z, r: 0.35 + Math.cbrt(k.kg) * 0.12, tag: null, rock: true })));
    for (const c of obstacles) {
      if (Math.hypot(nx - c.x, nz - c.z) < c.r + 1.6) { crash(s, Math.abs(r.v), c); r.v *= -0.25; return { moved: false, running }; }
    }
    nx = U.clamp(nx, -1150, 1150); nz = U.clamp(nz, -1150, 1150);
    const dist = Math.hypot(nx - p.x, nz - p.z);
    p.x = nx; p.z = nz;
    r.bat = Math.max(0, r.bat - dist * 0.00025);                                  // ~0.25 kWh per km
    return { moved: dist > 0, running };
  }
  MS.driveStep = (dt, held) => { Object.assign(keys, held || {}); const s = MS.state.get(); const r = drive(s, dt, 0); MS.world.forceSync(s); return r; };   // for testing without frames
  const NAMES = { hab: 'the habitat hull', gh: 'the greenhouse', plant: 'the propellant plant' };
  function crash(s, v, c) {
    const r = s.rover;
    if (v < 2) { if (v > 0.6) MS.ui.toast('Bump. Careful: drive slowly near the base.'); return; }
    r.hp = Math.max(0, r.hp - (v - 1.6) * 14);
    if (MS.audio) MS.audio.sfx('crash');
    let what = c.rock ? 'a rock' : c.tag && c.tag.startsWith('row') ? `solar panel row ${+c.tag.slice(3) + 1}` : NAMES[c.tag] || 'something';
    let broke = '';
    if (c.tag && v >= 3 && !(c.tag.startsWith('row') && +c.tag.slice(3) >= s.base.rows)) {
      s.base.broken = s.base.broken || {}; s.base.broken[c.tag] = true;
      broke = ` ${what[0].toUpperCase() + what.slice(1)} is damaged: aim at it and press E to repair.`;
    }
    MS.ui.toast(`Crash at ${U.f(v * 3.6)} km/h into ${what}! Rover ${U.f(r.hp)} %.${broke}${r.hp <= 0 ? ' The rover is wrecked: get out (X) and repair it (E).' : ''}`, 'warn');
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.25, Math.max(0.001, (now - last) / 1000)); last = now;   // up to 0.25 s, so walking keeps its pace on slow computers (4 fps and more)
    t += dt;
    const s = MS.state.get(); if (!s) return;
    const introOpen = document.getElementById('intro').classList.contains('open');
    const paused = introOpen || s.over || (MS.ui.isModalOpen() && !s.player.inHab);
    let mv = { moved: false, running: false };
    if (!introOpen && !s.over && MS.act.busy()) {
      freeLook(s, dt);                                   // working: you can look round, but not walk; the clock runs fast
      MS.act.stepTask(dt);
    } else if (!paused) {
      freeLook(s, dt);
      mv = move(s, dt);
      if (!s.player.inHab && s.speed > SPEEDS_OUT[SPEEDS_OUT.length - 1]) s.speed = 1;
      const ev = MS.sim.advance(dt * s.speed, { running: mv.running && !s.player.driving, stopOn: false });
      if (ev.length) MS.ui.handleEvents(ev);
      if (ev.some(e => e.type === 'storm' || e.type === 'alarm') && s.speed > 1) { s.speed = 1; MS.ui.toast('Time slowed down to 1 s = 1 min.'); }
      if (!s.player.inHab) {
        if (s.suit.o2 < 0.12 && !s.flags.o2warn) { s.flags.o2warn = true; MS.ui.toast('Suit oxygen low: about an hour left. Head for the airlock!', 'warn'); }
        if (s.suit.o2 > 0.2) s.flags.o2warn = false;
      }
    }
    if (s.over) MS.ui.showEnd();
    const env = MS.sim.env(s);
    MS.world.update(s, env, dt, t);
    target = !MS.ui.isModalOpen() ? MS.world.pickTarget(s) : null;
    MS.ui.updateTargetLine(target);
    MS.ui.tick(dt, mv.moved);
    if (MS.audio) MS.audio.update(s, dt, mv.moved && !paused, mv.running);
    saveAcc += dt; if (saveAcc > 10) { saveAcc = 0; MS.state.save(); }
  }

  return { boot };
})();

window.addEventListener('DOMContentLoaded', () => MS.main.boot());
