/* ============================================================================
   js/main.js — Boot Sequence, Offline Sprite Restore & 60 FPS Simulation Loop
   ============================================================================ */
window.PS = window.PS || {};

PS.main = (function () {
  let animTime = 0, lastFrameMs = 0, walkBob = 0, lastStepPhase = 0, hudTickAcc = 0, saveTickAcc = 0, booted = false;

  /* A game with another island number needs another world: the page saves, reloads and goes on where it was, without the intro page. */
  let next = null;
  const AFTER = 'ps_after_reload';
  function after(what) { next = what; }
  /** Reload for the island of game s. False when the browser cannot keep the game over a reload (storage off or full). */
  function rebuildFor(s) {
    PS.state.saveGame();
    if (PS.state.getSavedSeed() !== `${s.worldSeed || 8423}/${s.islandPlan || 1}`) return false;
    try { sessionStorage.setItem(AFTER, JSON.stringify(next || { kind: 'loaded', text: '' })); } catch (e) { /* only the message is lost */ }
    location.reload(); return true;
  }
  function takeAfter() { try { const t = sessionStorage.getItem(AFTER); sessionStorage.removeItem(AFTER); return t ? JSON.parse(t) : null; } catch (e) { return null; } }

  async function boot() {
    if (booted) return;
    booted = true;
    // Autosave whenever the tab is hidden, closed or reloaded (the regular autosave runs every 12 s).
    const saveNow = () => { if (PS.state.get()) PS.state.saveGame(); };
    window.addEventListener('pagehide', saveNow);
    window.addEventListener('beforeunload', saveNow);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });

    const loaded = PS.state.loadGame();
    let awaySummary = null; const came = takeAfter();
    if (!loaded) PS.state.set(PS.state.createInitial('hard'));
    { const g = PS.state.get(); PS.terrain.build(g.islandPlan === 2 ? g.worldSeed : PS.terrain.FIRST); }   // the shape of the land, before anything asks about it
    if (!loaded || (came && came.kind === 'new')) {
      PS.state.keepSeed(PS.state.get().worldSeed);
    } else {
      const s = PS.state.get();
      if (s.offlineAdvance && s.lastSavedEpoch) {
        const mins = Math.min(1440 * 3, (Date.now() - s.lastSavedEpoch) / 60000);
        if (mins > 10) {
          const beforeDay = s.day, beforeWater = Math.round(s.vitals.water), beforeKcal = Math.round(s.vitals.kcal);
          const res = PS.sim.advanceMinutes(mins, { exertion: 0.05 });
          awaySummary = { mins, beforeDay, beforeWater, beforeKcal, res };
        }
      }
    }

    PS.world.init();
    PS.input.init();
    PS.input.syncCameraTargets();
    PS.ui.updateHUD();

    try {
      const entries = await PS.state.loadAllCustomSprites();
      entries.forEach(([id, dataUrl]) => PS.tex.applyCustomDataUrl(id, dataUrl));
    } catch (e) {}
    PS.tex.probeLocalAssetsFolder();

    // Every start opens with the intro page; the new-game choice or the 'while you were away' report follows it
    const afterIntro = () => {
    if (!loaded) {
      PS.ui.openModal('newGameModal');
    } else if (awaySummary) {
      const s = PS.state.get();
      document.getElementById('awayTitle').textContent = '⏱️ While You Were Away';
      document.getElementById('awayBody').innerHTML = `
        <p class="card-desc" style="color:var(--text);margin-bottom:10px;">
          Real-time island progression ran while your tab was closed for <strong>${(awaySummary.mins / 60).toFixed(1)} hours</strong> (Day ${awaySummary.beforeDay} → Day ${s.day}).
        </p>
        <div class="card"><div class="card-desc">
          Calories: ${awaySummary.beforeKcal} → <strong>${Math.round(s.vitals.kcal)} kcal</strong><br>
          Hydration: ${awaySummary.beforeWater}% → <strong>${Math.round(s.vitals.water)}%</strong><br>
          Rain collected: <strong>+${awaySummary.res.rainAdded.toFixed(1)} flasks</strong> • Spoiled: <strong>${awaySummary.res.spoiledPack + awaySummary.res.spoiledStorage}</strong> • Raids: <strong>${awaySummary.res.raids}</strong>
        </div></div>`;
      PS.ui.openModal('awayModal');
    }
    };
    if (came && loaded) {
      if (came.kind === 'new') PS.ui.openModal('newGameModal'); else if (came.kind === 'shipwreck') PS.ui.showShipwreck();
      if (came.text) PS.ui.showToast(came.text);
    } else PS.ui.showIntro(afterIntro);

    lastFrameMs = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(nowMs) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    animTime += dt;

    const s = PS.state.get(); if (!s) return;
    const modalOpen = !!document.querySelector('.modal-backdrop.open');
    const phys = PS.sim.getPhysiologyMods();
    let moved = false, sprinting = false;

    if (!modalOpen) {
      PS.input.updateCamera(dt);
      // Space = run: 1.8× speed while stamina lasts, costs much more exertion
      sprinting = PS.input.isSprinting() && s.vitals.stamina > 8;
      const movePhys = sprinting ? Object.assign({}, phys, { walkSpeedMult: phys.walkSpeedMult * 1.8 }) : phys;
      moved = PS.world.movePlayer(dt, PS.input.getKeys(), movePhys);
      if (moved) {
        walkBob += dt * 8.5 * movePhys.walkSpeedMult * PS.world.getSlopeFactor();
        const stepPhase = Math.floor(walkBob / Math.PI);
        if (stepPhase !== lastStepPhase) { lastStepPhase = stepPhase; PS.audio.playStep(PS.world.getSurfaceAt(s.player.x, s.player.z), PS.world.waterDepthAt(s.player.x, s.player.z)); }
      }
    }

    if (!modalOpen && s.speed > 0) {
      const res = PS.sim.advanceMinutes((dt / 60) * (moved ? Math.max(s.speed, PS.world.WALK_CLOCK) : s.speed), { exertion: moved ? (sprinting ? 0.45 : 0.16) + Math.max(0, Math.min(0.4, PS.world.getLastGrade() * 0.5)) : 0.05, allowAutoPause: s.speed >= 60 });
      if (res.autoPausedReason) {
        PS.audio.play('warn'); PS.ui.showAutoPauseNotice(res.autoPausedReason, res.minutesElapsed); PS.ui.updateHUD();
      }
    }

    PS.world.update(dt, animTime, walkBob);
    if (PS.ship) PS.ship.update(dt);
    PS.audio.updateAmbient(animTime);
    PS.ui.updateCompass();
    PS.ui.updateTargetCard();
    PS.ui.drawHandItem(animTime, walkBob);

    hudTickAcc += dt; if (hudTickAcc >= 0.35) { hudTickAcc = 0; PS.ui.updateHUD(); }
    saveTickAcc += dt; if (saveTickAcc >= 12) { saveTickAcc = 0; PS.state.saveGame(); }
  }

  return { boot, after, rebuildFor };
})();
