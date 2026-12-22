/* Mesa Station — start-up, input, main loop */
window.MS = window.MS || {};

MS.main = (function () {
  const D = MS.data, U = MS.util;
  const keys = {};
  let canvas, last = 0, t = 0, target = null, saveAcc = 0;
  const look = { nx: 0, ny: 0, inView: false, drag: null, touch: null };
  // Looking around: on foot it turns you; in the rover it only turns your head (the rover is steered with A / D)
  function turnView(p, d) { if (p.driving) p.lookOff = U.clamp((p.lookOff || 0) + d, -1.7, 1.7); else p.yaw += d; }

  function boot() {
    canvas = MS.world.init(document.getElementById('viewport'));
    MS.ui.init();
    SaveFile.init({
      name: () => { const s = MS.state.get(), d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}_${z(d.getMonth() + 1)}_${z(d.getDate())}_MesaStation_Sol${s.sol}`; },
      id: () => MS.state.get().seed, data: () => JSON.stringify(MS.state.get()), toast: m => MS.ui.toast(m),
      load: f => f.text().then(x => { if (MS.state.importText(x)) location.reload(); else MS.ui.toast(`⚠️ "${f.name}" is not a Mesa Station saved game.`, 'warn'); }),
    });
    const loaded = MS.state.load();
    if (!loaded) MS.state.set(MS.state.createInitial());
    const s = MS.state.get();
    const start = () => {
      const p = s.player;
      if (MS.interior.inGreenhouse(s)) MS.ui.toast('You are in the greenhouse. The tunnel at the west end leads back to HAB-01.');
      else if (p.indoor) MS.ui.toast(p.suit ? 'You are in HAB-01, in your suit.' : 'You are inside HAB-01. Console on the desk, suit rack by the airlock: walk up and press E.');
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
      const overUI = ev.target && ev.target.closest && ev.target.closest('button, #help-bar, .hud, #toasts, #mission-card');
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
    if (s.player.driving && (!target || target.kind === 'charger') && postDist(s) < 14) { startDock(s); return; }
    if (target) MS.ui.swingTool();
    MS.act.interact(target);
    MS.world.forceSync(s);
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  }

  // Keys follow Pandanus Shore: F1 decisions, E / click use, I study (spectrometer), R rest, B backpack (Drop there),
  // H base (homestead), G guide (physics notes), J journal (messages), M map, O where am I, N new game, U about,
  // V clear view, F fullscreen, P pointer lock, + / − time speed. Mars only: X rover, K physics handbook. Tab, Q, C, L, T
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
    if (k === 'k') { consoleTab('handbook'); return; }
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
    if (k === 'q') { if (!ev.repeat) MS.act.suitDrink(); return; }      // helmet tubes: water and food, never on E
    if (k === 't') { if (!ev.repeat) MS.act.suitEat(); return; }
    if (k === 'i') { if (!ev.repeat) MS.act.inspect(target); return; }
    if (k === 'x') { if (!ev.repeat) { if (s.player.indoor) MS.ui.toast('The rover is parked outside.'); else roverKey(s); } return; }
    if (ev.code === 'Space') ev.preventDefault();
  }
  // X (Mars only): get into the rover when it is near, get out when driving
  function roverKey(s) {
    if (MS.act.busy()) { MS.ui.toast('Finish what you are doing first.'); return; }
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

  // On a long way with nothing to do, the clock and your steps speed up together (cruise 1 → D.CRUISE on foot, D.CRUISE_ROVER at the wheel) and ease off again
  // before a place of work, so the pace in km/h and the oxygen used per metre stay true. With a load or tired you walk
  // slower by the clock, not on the screen: the clock runs faster instead.
  let cruise = 1;
  const slow = s => (1 - 0.45 * Math.min(1, MS.items.mass(s.carry) / D.CARRY_CAP)) * (s.vit.fatigue > 85 ? 0.6 : 1);
  const footClock = s => Math.max(D.WALK_CLOCK, s.speed);
  function openGround(s) {
    const p = s.player, back = keys.KeyS || keys.k_z || keys.ArrowDown ? -1 : 1, fx = -Math.sin(p.yaw) * back, fz = -Math.cos(p.yaw) * back; let d = 1e9;
    // what lies ahead counts in full, what you pass or leave behind much less
    const see = (x, z, r) => { const q = Math.hypot(x - p.x, z - p.z), c = ((x - p.x) * fx + (z - p.z) * fz) / (q || 1); d = Math.min(d, (q - r) * (c > 0.8 ? 1 : 4)); };
    for (const q of D.places) see(q.x, q.z, q.r);
    for (const q of D.panelRows) see(q.x, q.z, 2);
    for (const g of s.ground) if (g) see(g.x, g.z, 0);
    if (!p.driving) see(s.rover.x, s.rover.z, 2);
    return U.smooth(4, 26, d);
  }
  // ---- Docking: within DOCK_FROM metres of the charging post, let go of the keys and the rover turns on the spot (all its
  // wheels steer), rolls up to the post and connects. Any driving key takes over again. After you drive off, it waits until
  // you have been away, so that it does not pull you back.
  const DOCK_FROM = 8, DOCK_AT = 3;
  let dock = false, armed = false, wasDriving = false;
  const POST = D.places.find(q => q.id === 'charger');
  const postDist = s => Math.hypot(s.player.x - POST.x, s.player.z - POST.z);
  const driveKeys = () => !!(keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.k_z || keys.ArrowUp || keys.ArrowDown || keys.ArrowLeft || keys.ArrowRight);
  function startDock(s) {
    if (s.rover.docked) { MS.ui.toast('The rover is docked and charging. X to get out, W to drive off.'); return; }
    if (postDist(s) > 14) { MS.ui.toast('Too far from the charging post to dock.'); return; }
    dock = true; armed = false; MS.ui.toast('Docking at the charging post. Any driving key takes over.');
  }
  function dockStep(s, dt) {
    const p = s.player, r = s.rover, d = postDist(s), want = Math.atan2(-(POST.x - p.x), -(POST.z - p.z));
    let turn = want - p.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); r.steer = 0;
    if (Math.abs(r.v) > 0.05 && Math.abs(turn) > 0.05) { r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), 10 * dt); }
    else if (Math.abs(turn) > 0.02) { r.v = 0; p.yaw += Math.sign(turn) * Math.min(Math.abs(turn), 1.3 * dt); return { moved: true, running: false }; }
    else {
      const rest = d - DOCK_AT;
      if (Math.abs(rest) < 0.06) {
        r.v = 0; r.docked = true; dock = false; r.x = p.x; r.z = p.z; r.yaw = p.yaw; if (MS.audio) MS.audio.sfx('roverOn');
        MS.ui.toast(`Docked: the rover is charging (${U.f(r.bat, 1)} / 20 kWh). X to get out, W to drive off.`, 'good'); return { moved: false, running: false };
      }
      r.v = Math.sign(rest) * Math.min(3, 0.3 + Math.abs(rest) * 1.5);
    }
    const step = r.v * dt, nx = p.x - Math.sin(p.yaw) * step, nz = p.z - Math.cos(p.yaw) * step;
    if (MS.solid.rover(s, nx, nz)) { dock = false; r.v = 0; MS.ui.toast('Docking stopped: something is in the way. Drive round it and try again (E near the post).', 'warn'); return { moved: false, running: false }; }
    p.x = nx; p.z = nz; r.bat = Math.max(0, r.bat - Math.abs(step) * 0.00025);
    return { moved: true, running: false };
  }
  function setCruise(s, dt, on) {
    const top = s.player.driving ? D.CRUISE_ROVER : Math.max(1, D.CRUISE * D.WALK_CLOCK / footClock(s));
    let to = on ? 1 + (top - 1) * openGround(s) : 1;
    if (to > 1 && s.player.driving) {                                            // the rover also slows down for whatever stands in its way
      const p = s.player, k = Math.sign(s.rover.v || 1), fx = -Math.sin(p.yaw) * k, fz = -Math.cos(p.yaw) * k;
      for (let a = 3; a <= 36; a += 3) if (MS.solid.rover(s, p.x + fx * a, p.z + fz * a)) { to = Math.min(to, 1 + (D.CRUISE_ROVER - 1) * U.smooth(12, 36, a)); break; }
    }
    cruise = to < cruise ? Math.max(to, cruise - dt * 12) : Math.min(to, cruise + dt * 1.6);
    return cruise;
  }
  function move(s, dt) {
    const p = s.player;
    const kturn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0);
    if (!p.driving) { wasDriving = false; dock = false; }
    if (p.driving) {
      if (!wasDriving) { wasDriving = true; armed = postDist(s) > 14; }
      if (postDist(s) > 14) armed = true;
      if (driveKeys()) { if (dock) { dock = false; MS.ui.toast('Docking cancelled: you have the controls.'); } s.rover.docked = false; }
      else if (!dock && armed && s.rover.hasBattery && s.rover.hp > 0 && Math.abs(s.rover.v || 0) < 3 && postDist(s) < DOCK_FROM) startDock(s);
      if (dock) { cruise = 1; return dockStep(s, dt); }
      const thr = keys.KeyW || keys.ArrowUp || keys.KeyS || keys.k_z || keys.ArrowDown;      // let go of the pedal and the clock eases off at once, too
      const c = setCruise(s, dt, thr && Math.abs(s.rover.v || 0) > 1), n = Math.max(1, Math.ceil(Math.abs(s.rover.v || 0) * c * dt / 0.4));
      let r = { moved: false, running: false }; for (let i = 0; i < n && p.driving; i++) { r = drive(s, dt / n, kturn, cruise); if (!r.moved) cruise = 1; }
      return r;
    }
    p.yaw += kturn * dt * 1.8;
    if (p.indoor) {
      if (p.shelter) return { moved: false, running: false };      // in the crawl space you can only look round
      cruise = 1;
      const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.k_z || keys.ArrowDown ? 1 : 0), sd = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      if (!f && !sd) return { moved: false, running: false };
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), l = Math.hypot(f, sd), v = D.WALK_IN * D.CLOCK_IN * (p.suit ? 0.8 : 1) * dt;
      if (MS.interior.move(s, (fx * f - fz * sd) / l * v, (fz * f + fx * sd) / l * v) === 'exit') { MS.act.leaveHab(); MS.world.forceSync(s); }
      return { moved: true, running: false };
    }
    const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.k_z || keys.ArrowDown ? 1 : 0);
    const side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (!fwd && !side) { cruise = 1; return { moved: false, running: false }; }
    setCruise(s, dt, true);
    const running = !!keys.Space;
    // The real pace in the suit times the speed of the clock; load and fatigue slow you down
    const v = (running ? D.LOPE : D.WALK) * footClock(s) * cruise;                       // on the screen; clock() adds the time that load and fatigue cost
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let dx = (fx * fwd + -fz * side), dz = (fz * fwd + fx * side);
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    const n = Math.max(1, Math.ceil(v * dt / 0.35)), step = v * dt / n; let dist = 0;      // short steps, so that no boulder is jumped over
    for (let i = 0; i < n; i++) {
    const h0 = MS.world.height(p.x, p.z);
    const grade = (MS.world.height(p.x + dx * step, p.z + dz * step) - h0) / Math.max(step, 1e-4);
    if (grade > 0.9) break;                                   // too steep
    const q = MS.solid.walk(s, p.x, p.z, dx, dz, grade > 0.15 ? step * 0.6 : step);   // round boulders and other solid things
    const nx = U.clamp(q.x, -1150, 1150), nz = U.clamp(q.z, -1150, 1150);
    dist += Math.hypot(nx - p.x, nz - p.z); p.x = nx; p.z = nz;
    }
    return { moved: dist > 0.02 * v * dt, running };
  }
  let walking = false;
  MS.clockNow = () => clock(MS.state.get(), walking);                              // cruise is 1 whenever you stand still
  MS.walkStep = (dt, held) => { const old = Object.assign({}, keys); Object.assign(keys, held || {}); const r = move(MS.state.get(), dt); walking = r.moved; for (const k in keys) keys[k] = old[k]; return r; };   // for testing without frames

  // Driving: W throttle, S brake and reverse, A / D (or arrows) steer, Space faster. Without W or S it brakes by itself and stands within
  // about a second. The rover has momentum:
  // hitting something faster than about 2 m/s damages the rover, above 3 m/s also what it hits.
  function drive(s, dt, kturn, fast) {
    const p = s.player, r = s.rover;
    if (r.v == null) r.v = 0; if (r.hp == null) r.hp = 100;
    const thr = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.k_z || keys.ArrowDown ? 1 : 0);
    const steer = ((keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0)) || kturn;
    r.steer = steer;                                                             // for the front and rear wheels on the model
    const running = !!keys.Space;
    if (r.hp <= 0) { r.v = 0; return { moved: false, running: false }; }
    const vmax = (running ? D.ROVER_FAST : D.ROVER_V) * (r.hp < 40 ? 0.5 : 1) * (r.bat > 0.05 ? 1 : 0.2);
    if (thr > 0) r.v = r.v < 0 ? Math.min(0, r.v + 12 * dt) : Math.min(vmax, r.v + 5 * dt);
    else if (thr < 0) r.v = r.v > 0 ? Math.max(0, r.v - 12 * dt) : Math.max(-3, r.v - 3 * dt);
    else r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), 10 * dt);              // brakes by itself (✓ about 1 m/s² by the game clock)
    if (r.v > vmax) r.v = Math.max(vmax, r.v - 3 * dt);
    p.yaw += steer * U.clamp(r.v, -9, 9) * 0.12 * dt * Math.sqrt(fast || 1);                                            // turns faster the faster it goes
    if (Math.abs(r.v) < 0.01) return { moved: false, running: false };
    const step = r.v * dt * (fast || 1), fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let nx = p.x + fx * step, nz = p.z + fz * step;
    const grade = (MS.world.height(nx, nz) - MS.world.height(p.x, p.z)) / Math.max(Math.abs(step), 1e-4);
    if (grade > 0.5) { r.v *= 0.3; return { moved: false, running }; }
    if (grade > 0.15) r.v *= 1 - 0.8 * dt;
    const hit = MS.solid.rover(s, nx, nz);
    if (hit) {
      const into = -(fx * hit.nx + fz * hit.nz) * Math.sign(r.v);                  // 1 = head-on, 0 = just brushing past
      if (into > 0.45) { crash(s, Math.abs(r.v) * into / D.ROVER_CLOCK, hit.c); r.v *= -0.25; return { moved: false, running }; }
      nx += hit.nx * hit.depth; nz += hit.nz * hit.depth; r.v *= 1 - Math.min(1, 1.5 * dt);
    }
    nx = U.clamp(nx, -1150, 1150); nz = U.clamp(nz, -1150, 1150);
    const dist = Math.hypot(nx - p.x, nz - p.z);
    p.x = nx; p.z = nz;
    r.bat = Math.max(0, r.bat - dist * 0.00025);                                  // ~0.25 kWh per km
    return { moved: dist > 0, running };
  }
  MS.dockState = () => ({ dock, armed });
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
      broke = ` ${what[0].toUpperCase() + what.slice(1)} is damaged: take the wrench (5), aim at it and press E to repair it.`;
    }
    MS.ui.toast(`You crashed into ${what} at ${U.f(v * 3.6)} km/h! Rover body ${U.f(r.hp)} %.${broke}${r.hp <= 0 ? ' The rover is wrecked: get out (X), take the wrench (5) and repair it (E).' : ''}`, 'warn');
  }

  // How many times faster than real time the clock runs now: the same factor as the steps on the screen
  const clock = (s, moved) => s.player.driving ? D.ROVER_CLOCK * cruise : s.player.indoor && moved ? D.CLOCK_IN : moved ? footClock(s) * cruise / slow(s) : s.speed;

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(1, Math.max(0.001, (now - last) / 1000)); last = now;   // up to 1 s, so walking keeps its pace on slow computers too
    if (!document.hidden) MS.world.ease(dt);
    t += dt;
    const s = MS.state.get(); if (!s) return;
    const introOpen = document.getElementById('intro').classList.contains('open');
    const paused = introOpen || s.over || (MS.ui.isModalOpen() && !s.player.inHab);
    let mv = { moved: false, running: false };
    const cycling = s.player.indoor && MS.interior.cycling();        // the airlock pumps run: you wait for the doors
    if (!introOpen && !s.over && MS.act.busy()) {
      freeLook(s, dt);                                   // working: you can look round, but not walk; the clock runs fast
      MS.act.stepTask(dt);
    } else if (!paused) {
      freeLook(s, dt);
      mv = cycling ? { moved: false, running: false } : move(s, dt); walking = mv.moved;
      if (!s.player.inHab && s.speed > D.SPEEDS_OUT[D.SPEEDS_OUT.length - 1]) s.speed = 4;
      const ev = MS.sim.advance(dt * clock(s, mv.moved) / 60, { running: mv.running && !s.player.driving, still: !mv.moved && !s.player.driving, stopOn: false });
      if (ev.length) MS.ui.handleEvents(ev);
      if (ev.some(e => e.type === 'storm' || e.type === 'alarm') && s.speed > 4) { s.speed = 4; MS.ui.toast('The clock slowed down to 4× real time.'); }
      if (!s.player.inHab) {
        if (s.suit.o2 < 0.12 && !s.flags.o2warn) { s.flags.o2warn = true; MS.ui.toast('Suit oxygen low: about an hour left. Head for the airlock!', 'warn'); }
        if (s.suit.o2 > 0.2) s.flags.o2warn = false;
      }
    }
    if (s.over) MS.ui.showEnd();
    const env = MS.sim.env(s);
    MS.world.update(s, env, dt, t);
    target = !MS.ui.isModalOpen() ? MS.world.pickTarget(s) : null;
    MS.ui.updateTargetLine(target); MS.devices.watch(target);
    MS.ui.tick(dt, mv.moved);
    if (MS.audio) MS.audio.update(s, dt, mv.moved && !paused, mv.running);
    saveAcc += dt; if (saveAcc > 10) { saveAcc = 0; MS.state.save(); }
  }

  return { boot };
})();

window.addEventListener('DOMContentLoaded', () => MS.main.boot());
