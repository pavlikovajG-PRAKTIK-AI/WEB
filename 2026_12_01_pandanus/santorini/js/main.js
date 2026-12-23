/* Thera: start-up and the main loop. Time does not run by itself: it moves on from stop to stop (R). */
window.TH = window.TH || {};
TH.main = (function () {
  let last = performance.now(), hudT = 0, pickT = 0, saveT = 0, t = 0;
  function boot() {
    if (!TH.state.load()) TH.state.set(TH.state.createInitial());
    TH.world.init(document.getElementById('viewport'));
    TH.ui.init(); TH.input.init(); TH.state.initFile();
    const s = TH.state.get(); TH.act.applyStage();
    // a game saved before the town was rebuilt may stand where a wall is now
    const why = TH.world.blocked(s.player.x, s.player.z); if (why) { const sp = TH.STAGES[s.stage].spawn; s.player.x = sp[0]; s.player.z = sp[1]; s.player.yaw = sp[2]; }
    // any key or click skips the closing view
    const skip = e => { if (!TH.world.cineActive()) return; e.preventDefault(); e.stopImmediatePropagation(); TH.world.endCine(); };
    window.addEventListener('keydown', skip, true); window.addEventListener('pointerdown', skip, true);
    if (s.over) TH.ui.showEnd(); else TH.ui.open('intro');
    TH.ui.refresh(); requestAnimationFrame(loop);
  }
  function move(dt) {
    const p = TH.state.get().player, mv = TH.input.moveVector(); if (!mv.f && !mv.s) return;
    let speed = mv.run ? 6.3 : 3.5;                               // as in Pandanus Shore
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    let dx = -sin * mv.f + cos * mv.s, dz = -cos * mv.f - sin * mv.s; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const up = TH.H(p.x + dx, p.z + dz) - TH.H(p.x, p.z); if (up > 0.9) return;
    speed *= up > 0 ? Math.max(0.35, 1 - up * 0.9) : 1;
    const nx = p.x + dx * speed * dt, nz = p.z + dz * speed * dt;
    if (!TH.world.blocked(nx, nz)) { p.x = nx; p.z = nz; } else if (!TH.world.blocked(nx, p.z)) p.x = nx; else if (!TH.world.blocked(p.x, nz)) p.z = nz;
  }
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
    const s = TH.state.get(), playing = !s.over && !TH.ui.openModalId();
    if (playing) { TH.input.updateCamera(dt); move(dt); TH.act.tick(dt); }
    pickT += dt; if (pickT > 0.12) { pickT = 0; TH.act.setTarget(playing ? TH.world.pick(0, 0) : null); }
    saveT += dt; if (saveT > 15) { saveT = 0; if (!s.over) TH.state.save(); }
    TH.world.setTimeOfDay(s.minute); TH.world.update(dt, s.player); TH.audio.update(s.player, t);
    hudT += dt; if (hudT > 0.2) { hudT = 0; TH.ui.refresh(); }
    requestAnimationFrame(loop);
  }
  return { boot };
})();
window.addEventListener('load', () => TH.main.boot());
