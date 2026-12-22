/* Thera: keyboard, mouse, touchpad and touch, with the same keys and mouse behaviour as Pandanus Shore
   (shore/js/input.js). Keys for things Thera does not have (Tab, Q, C, H, L, T, K and the numbers) only say so.
   No shortcut needs Shift. F2 = controls page. */
window.TH = window.TH || {};
TH.input = (function () {
  const keys = {};
  let targetYaw = 0, targetPitch = 0, isPointerLocked = false, isDragging = false, lastDragX = 0, lastDragY = 0;
  let mouseNormX = 0, mouseNormY = 0, mouseInViewport = false, mouseOverHUD = false, lastClickMs = 0, touchLook = null;
  const NOT_HERE = { tab: 'Tab', q: 'Q', c: 'C (craft)', h: 'H (homestead)', l: 'L (fell)', t: 'T (cut)', k: 'K (resin)' };
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT'); };

  function init() {
    const st = TH.state.get(); targetYaw = st.player.yaw; targetPitch = st.player.pitch;
    const vp = document.getElementById('viewport');
    window.addEventListener('keydown', e => {
      if (typing() || e.ctrlKey || e.metaKey) return;
      const k = e.key.toLowerCase(), open = TH.ui.openModalId();
      if (open) {
        if (e.code === 'Escape') { TH.ui.escape(open); return; }
        if (e.key === 'F1') { e.preventDefault(); if (open === 'advice') TH.ui.close('advice'); return; }
        if (e.key === 'F2') { e.preventDefault(); if (open === 'help') TH.ui.close('help'); return; }
        if (open === 'stage' && (e.key === 'Enter' || k === 'e')) { e.preventDefault(); if (!e.repeat) TH.ui.startStage(); return; }
        const closeMap = { u: 'intro', m: 'map', g: 'guide', j: 'journal', b: 'pack' };
        if (closeMap[k] === open && open !== 'intro' && open !== 'stage') { TH.ui.close(open); return; }
        return;
      }
      if (e.key === 'F1') { e.preventDefault(); TH.ui.open('advice'); return; }
      if (e.key === 'F2') { e.preventDefault(); TH.ui.open('help'); return; }
      keys[k] = true; keys[e.code] = true;
      if (e.code === 'Space') { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); return; }
      if (k === 'e') { e.preventDefault(); if (!e.repeat) TH.act.use(TH.act.target(), 'key'); }
      else if (k === 'i') { e.preventDefault(); if (!e.repeat) TH.act.study(TH.act.target()); }
      else if (k === 'f') { e.preventDefault(); toggleFullscreen(); }
      else if (k === 'p') { e.preventDefault(); togglePointerLock(); }
      else if (k === 'r') { e.preventDefault(); if (!e.repeat) TH.act.passTime(); }
      else if (k === 'b') { e.preventDefault(); TH.ui.open('pack'); }
      else if (k === 'g') { e.preventDefault(); TH.ui.open('guide'); }
      else if (k === 'j') { e.preventDefault(); TH.ui.open('journal'); }
      else if (k === 'm') { e.preventDefault(); TH.ui.open('map'); }
      else if (k === 'o') { e.preventDefault(); if (!e.repeat) TH.ui.whereAmI(); }
      else if (k === 'n') { e.preventDefault(); if (!e.repeat) TH.ui.requestNewGame(); }
      else if (k === 'u') { e.preventDefault(); if (!e.repeat) TH.ui.open('intro'); }
      else if (k === 'v') { e.preventDefault(); if (!e.repeat) TH.ui.toggleHud(); }
      else if (NOT_HERE[e.code === 'Tab' ? 'tab' : k]) { e.preventDefault(); TH.ui.toast(`${NOT_HERE[e.code === 'Tab' ? 'tab' : k]} is a Pandanus Shore key; Thera has nothing for it yet.`); }
    });
    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; keys[e.code] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

    vp.addEventListener('contextmenu', e => { e.preventDefault(); });
    vp.addEventListener('wheel', e => {
      if (TH.ui.openModalId()) return; e.preventDefault();
      // two-finger sideways swipe on a touchpad turns the view; there are no tools to switch here
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { targetYaw -= e.deltaX * (e.deltaMode === 1 ? 16 : 1) * 0.0026 * TH.state.get().controls.sensitivity; return; }
    }, { passive: false });
    vp.addEventListener('dblclick', () => { if (!TH.ui.openModalId()) togglePointerLock(); });
    vp.addEventListener('pointerdown', e => {
      if (TH.ui.openModalId()) return;
      if (e.pointerType === 'touch') { touchLook = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; return; }
      if (e.button !== 0) return;
      const now = performance.now(); if (now - lastClickMs < 240) return; lastClickMs = now;
      if (!isPointerLocked && !TH.state.get().controls.freeMouse) { isDragging = true; lastDragX = e.clientX; lastDragY = e.clientY; }
      let t = TH.act.target();
      if (!isPointerLocked && !t) { const r = vp.getBoundingClientRect(); t = TH.world.pick(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }
      TH.act.use(t, 'click');
    });
    window.addEventListener('pointermove', e => {
      if (!touchLook || e.pointerId !== touchLook.id) return;
      const s = TH.state.get().controls.sensitivity; targetYaw -= (e.clientX - touchLook.x) * 0.005 * s; targetPitch = clampPitch(targetPitch - (e.clientY - touchLook.y) * 0.005 * s);
      touchLook.x = e.clientX; touchLook.y = e.clientY;
    });
    const endTouch = e => {
      if (!touchLook || e.pointerId !== touchLook.id) return;
      const tap = Math.hypot(e.clientX - touchLook.sx, e.clientY - touchLook.sy) < 12 && performance.now() - touchLook.t < 350; touchLook = null;
      if (tap && !TH.ui.openModalId()) { const r = vp.getBoundingClientRect(); TH.act.use(TH.world.pick(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1) || TH.act.target(), 'click'); }
    };
    window.addEventListener('pointerup', e => { isDragging = false; endTouch(e); });
    window.addEventListener('pointercancel', e => { isDragging = false; endTouch(e); });
    vp.addEventListener('mouseenter', () => { mouseInViewport = true; });
    vp.addEventListener('mouseleave', () => { mouseInViewport = false; mouseNormX = 0; mouseNormY = 0; });
    window.addEventListener('mousemove', e => {
      mouseOverHUD = !!(e.target && e.target.closest && e.target.closest('.hud-interactive, .modal'));
      if (TH.ui.openModalId()) { mouseNormX = 0; mouseNormY = 0; return; }
      const cfg = TH.state.get().controls, ySign = cfg.invertY ? -1 : 1;
      if (isPointerLocked) { const s = 0.0023 * cfg.sensitivity; targetYaw -= e.movementX * s; targetPitch = clampPitch(targetPitch - e.movementY * s * ySign); }
      else if (isDragging) { const dx = e.clientX - lastDragX, dy = e.clientY - lastDragY; lastDragX = e.clientX; lastDragY = e.clientY; const s = 0.0042 * cfg.sensitivity; targetYaw -= dx * s; targetPitch = clampPitch(targetPitch - dy * s * ySign); }
      else if (mouseOverHUD || !cfg.freeMouse) { mouseNormX = 0; mouseNormY = 0; }
      else {
        const r = vp.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { mouseInViewport = true; mouseNormX = ((e.clientX - r.left) / r.width) * 2 - 1; mouseNormY = ((e.clientY - r.top) / r.height) * 2 - 1; }
        else { mouseInViewport = false; mouseNormX = 0; mouseNormY = 0; }
      }
    });
    document.addEventListener('pointerlockchange', () => { isPointerLocked = document.pointerLockElement === vp; if (!isPointerLocked) { mouseNormX = 0; mouseNormY = 0; } });
  }
  const clampPitch = p => Math.max(-1.3, Math.min(1.3, p));
  function updateCamera(dt) {
    const st = TH.state.get(), cfg = st.controls, ySign = cfg.invertY ? -1 : 1;
    const keyTurn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); if (keyTurn) targetYaw += keyTurn * 2.15 * dt;
    if (!isPointerLocked && !isDragging && cfg.freeMouse && mouseInViewport && !mouseOverHUD && !touchLook) {
      const dz = typeof cfg.deadzone === 'number' ? cfg.deadzone : 0.28;
      if (Math.abs(mouseNormX) > dz) { const m = (Math.abs(mouseNormX) - dz) / (1 - dz); targetYaw -= Math.sign(mouseNormX) * m * m * 2.3 * cfg.sensitivity * dt; }
      if (Math.abs(mouseNormY) > dz + 0.08) { const m = (Math.abs(mouseNormY) - (dz + 0.08)) / (1 - (dz + 0.08)); targetPitch = Math.max(-1.25, Math.min(1.25, targetPitch - Math.sign(mouseNormY) * m * m * 1.45 * cfg.sensitivity * ySign * dt)); }
    }
    const a = 1 - Math.exp(-(24 - (cfg.smoothness || 0.72) * 18) * dt);
    st.player.yaw += (targetYaw - st.player.yaw) * a; st.player.pitch += (targetPitch - st.player.pitch) * a;
  }
  function moveVector() {
    let f = 0, s = 0;
    if (keys.w || keys.ArrowUp) f += 1; if (keys.s || keys.z || keys.ArrowDown) f -= 1;
    if (keys.a) s -= 1; if (keys.d) s += 1;
    return { f, s, run: !!keys.Space };
  }
  function togglePointerLock() { const vp = document.getElementById('viewport'); if (document.pointerLockElement) document.exitPointerLock(); else if (vp.requestPointerLock) vp.requestPointerLock(); }
  function toggleFullscreen() { const r = document.documentElement; if (!document.fullscreenElement) { if (r.requestFullscreen) r.requestFullscreen().catch(() => {}); } else document.exitFullscreen().catch(() => {}); }
  function syncView() { const st = TH.state.get(); targetYaw = st.player.yaw; targetPitch = st.player.pitch; }
  return { init, updateCamera, moveVector, syncView, keys };
})();
