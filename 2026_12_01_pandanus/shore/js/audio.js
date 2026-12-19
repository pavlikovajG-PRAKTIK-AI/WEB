/* ============================================================================
   js/audio.js — 100% Offline Procedural Web Audio Soundscape & Interaction Foley
   Every sound is synthesised live (oscillators + filtered noise), no audio files.
   ============================================================================ */
window.PS = window.PS || {};

PS.audio = (function () {
  const PREF_ON = 'ps_sound_on', PREF_VOL = 'ps_sound_vol';
  let ctx = null, master = null, whiteBuf = null, enabled = false;
  let surfGain = null, rainGain = null, fireGain = null, mozGain = null, lastChirpTime = 0, lastFaunaTime = 0;
  let prefOn = readPref(PREF_ON, '1') === '1';
  // Separate volume channels: interface & actions, island ambience, animals (each 0–1, under the master volume)
  const BUS_PREF = { sfx: 'ps_vol_sfx', amb: 'ps_vol_amb', animal: 'ps_vol_animal' };
  const busVol = {}, bus = {};
  Object.keys(BUS_PREF).forEach(k => { const v = parseFloat(readPref(BUS_PREF[k], '1')); busVol[k] = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; });
  let outBus = null;   // where tone()/noise() send their sound; defaults to the sfx channel
  let volume = Math.max(0, Math.min(1, parseFloat(readPref(PREF_VOL, '0.8')) || 0.8));

  function readPref(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : v; } catch (e) { return def; } }
  function writePref(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    Object.keys(BUS_PREF).forEach(k => { bus[k] = ctx.createGain(); bus[k].gain.value = busVol[k]; bus[k].connect(master); });

    const sr = ctx.sampleRate, len = sr * 3, buf = ctx.createBuffer(1, len, sr), data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; data[i] = last * 2.4; }
    whiteBuf = ctx.createBuffer(1, sr * 2, sr);
    const wd = whiteBuf.getChannelData(0);
    for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;

    const makeLoop = (type, freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = freq; if (q) flt.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(flt).connect(g).connect(bus.amb); src.start();
      return g;
    };
    surfGain = makeLoop('lowpass', 320);
    rainGain = makeLoop('bandpass', 1450, 0.7);
    fireGain = makeLoop('lowpass', 210);

    // Mosquito swarm: two detuned buzzing oscillators wobbling in pitch, silent until pressure is high.
    mozGain = ctx.createGain(); mozGain.gain.value = 0;
    const mozFlt = ctx.createBiquadFilter(); mozFlt.type = 'bandpass'; mozFlt.frequency.value = 620; mozFlt.Q.value = 1.4;
    mozFlt.connect(mozGain).connect(bus.amb);
    [560, 604].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 3.1 + i * 1.7; lg.gain.value = 22;
      lfo.connect(lg).connect(o.frequency); lfo.start(); o.connect(mozFlt); o.start();
    });
  }

  function refreshButton() {
    const btn = document.getElementById('btnSound');
    if (!btn) return;
    const on = enabled || (prefOn && !ctx);
    btn.textContent = on ? '🔊' : '🔇';
    btn.classList.toggle('btn-active', enabled);
    btn.title = enabled ? 'Sound on (click to mute)' : (prefOn ? 'Sound starts with your first click or key press' : 'Sound off (click to unmute)');
  }

  function setEnabled(on) {
    prefOn = !!on; writePref(PREF_ON, prefOn ? '1' : '0');
    if (prefOn) {
      if (!ctx) init();
      if (!ctx) return;
      enabled = true;
      if (ctx.state === 'suspended') ctx.resume();
    } else {
      enabled = false;
      if (ctx && surfGain) {
        const t = ctx.currentTime;
        surfGain.gain.setTargetAtTime(0, t, 0.2); rainGain.gain.setTargetAtTime(0, t, 0.2); fireGain.gain.setTargetAtTime(0, t, 0.2); mozGain.gain.setTargetAtTime(0, t, 0.2);
      }
    }
    refreshButton();
  }

  function toggle() { setEnabled(!enabled); if (enabled) play('discover'); }

  function setBusVolume(k, v) {
    if (!(k in BUS_PREF)) return;
    busVol[k] = Math.max(0, Math.min(1, v)); writePref(BUS_PREF[k], String(busVol[k]));
    if (bus[k]) bus[k].gain.setTargetAtTime(busVol[k], ctx.currentTime, 0.05);
  }
  function withBus(k, fn) { const prev = outBus; outBus = bus[k]; try { fn(); } finally { outBus = prev; } }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v)); writePref(PREF_VOL, String(volume));
    if (master) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
  }

  // Browsers only allow audio after a user gesture: start on the first click / key press.
  function unlockOnGesture() {
    if (prefOn && !enabled) setEnabled(true);
    else if (ctx && ctx.state === 'suspended' && enabled) ctx.resume();
  }

  function updateAmbient(animTime) {
    if (!enabled || !ctx || !surfGain) return;
    const s = PS.state.get(); if (!s) return;
    const t = ctx.currentTime;
    const coastFactor = Math.max(0.18, Math.min(1.0, Math.hypot(s.player.x, s.player.z) / 52));
    surfGain.gain.setTargetAtTime(0.08 * coastFactor * (0.75 + 0.25 * Math.sin(animTime * 0.55)), t, 0.3);
    rainGain.gain.setTargetAtTime(s.weather === 'Tropical Rainstorm' ? 0.11 : 0, t, 0.4);
    const fireObj = s.built.find(b => b.type === 'campfire');
    let fv = 0;
    if (fireObj && s.fire.lit) {
      const fd = Math.hypot(s.player.x - fireObj.x, s.player.z - fireObj.z);
      if (fd < 18) fv = 0.075 * (1 - fd / 18);
    }
    fireGain.gain.setTargetAtTime(fv, t, 0.2);

    // Mosquito swarm: dusk/night or near the stream, scaled by the ecology pressure (fire, borders, geckos lower it).
    const hr0 = s.minuteOfDay / 60, dusk = hr0 >= 17.5 || hr0 < 6.5;
    const eco = PS.state.computeEcologyPressure ? PS.state.computeEcologyPressure() : { mosquitoes: 0 };
    const nearStream = PS.world.isInStreamChannel && Math.abs(s.player.x - PS.world.getStreamCenterX(s.player.z)) < 9 && s.player.z > -32 && s.player.z < 46;
    const mozLevel = Math.max(0, (eco.mosquitoes - 30) / 70) * (dusk ? 1 : (nearStream ? 0.45 : 0)) * (s.weather === 'Breezy' ? 0.5 : 1);
    mozGain.gain.setTargetAtTime(0.022 * mozLevel * (0.6 + 0.4 * Math.sin(animTime * 0.9)), t, 0.5);

    // Wildlife close by makes its own noises now and then.
    if (PS.world.getNearbyFauna && animTime - lastFaunaTime > 1.6 + Math.random() * 2.2) {
      lastFaunaTime = animTime;
      const near = PS.world.getNearbyFauna(9);
      if (near.length) { const n = near[Math.floor(Math.random() * near.length)]; faunaSound(n.id, Math.max(0.15, 1 - n.dist / 9)); }
    }

    if (animTime - lastChirpTime > 5 + Math.random() * 4) {
      lastChirpTime = animTime;
      const hr = s.minuteOfDay / 60, isDay = hr >= 6 && hr <= 19;
      const f = isDay ? 1850 + Math.random() * 900 : 3700 + Math.random() * 360;
      withBus('amb', () => tone(isDay ? 'sine' : 'triangle', f, isDay ? f * 1.24 : f * 0.96, 0.14, 0.015));
    }
  }

  /* ---------- synthesis helpers ---------- */
  function tone(type, f0, f1, dur, vol, delay = 0) {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(outBus || bus.sfx || master); o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, freq, q, vol, delay = 0, type = 'bandpass') {
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = whiteBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.008, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(outBus || bus.sfx || master); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.03);
  }

  /* ---------- wildlife ---------- */
  function faunaSound(id, k = 1) {
    if (!enabled || !ctx) return;
    withBus('animal', () => faunaSoundRaw(id, k));
  }
  function faunaSoundRaw(id, k) {
    if (id === 'crab') { const n = 4 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) noise(0.018, 3800 + Math.random() * 1500, 6, 0.05 * k, i * (0.045 + Math.random() * 0.03)); }
    else if (id === 'tortoise') { noise(0.35, 380, 0.9, 0.06 * k, 0, 'lowpass'); noise(0.25, 1100, 1.2, 0.025 * k, 0.28); noise(0.3, 420, 0.9, 0.05 * k, 0.55, 'lowpass'); }
    else if (id === 'rodent') { const f = 3200 + Math.random() * 700; tone('sine', f, f * 1.25, 0.07, 0.035 * k); tone('sine', f * 1.1, f * 0.9, 0.06, 0.03 * k, 0.11); }
    else if (id === 'gecko') { [0, 0.16, 0.32].forEach(d => { tone('square', 1500, 1150, 0.05, 0.012 * k, d); }); }
    else if (id === 'fish') { noise(0.12, 1500, 0.8, 0.03 * k); tone('sine', 420, 760, 0.07, 0.015 * k, 0.02); }
  }

  /* ---------- footsteps & harvesting ---------- */
  function playStep(surface, depth = 0) {
    if (!enabled || !ctx) return;
    if (surface === 'water') {   // a splash: a wash of water as the leg goes in, droplets falling back; deeper water sounds fuller and heavier
      const k = Math.min(1, 0.45 + depth * 0.9);
      noise(0.22 + depth * 0.25, 700 - Math.min(400, depth * 380), 0.6, 0.09 * k);
      noise(0.12, 2400, 0.9, 0.05 * k, 0.05);
      for (let i = 0; i < 4; i++) { const f = 900 + Math.random() * 1300; tone('sine', f, f * 1.6, 0.04, 0.012 * k, 0.08 + i * 0.05 + Math.random() * 0.03); }
    }
    else if (surface === 'sand') noise(0.11, 2600, 0.6, 0.03, 0, 'highpass');
    else if (surface === 'rock') { tone('triangle', 180 + Math.random() * 40, 90, 0.045, 0.03); noise(0.03, 3000, 2, 0.025); }
    else if (surface === 'leaves') { noise(0.09, 3400, 0.9, 0.035); noise(0.05, 1800, 1, 0.025, 0.04); }
    else { noise(0.09, 1300, 0.8, 0.025); tone('triangle', 102 + Math.random() * 26, 50, 0.05, 0.016); }
  }
  const HARVEST = {
    dig: ['sweet_potato', 'taro', 'cassava', 'peanuts', 'ginger'],
    cane: ['bamboo', 'sugarcane'],
    thunk: ['coconut', 'breadfruit', 'jackfruit'],
    swish: ['rice', 'lemongrass', 'aloe', 'marigold'],
    tear: ['sisal']
  };
  function playHarvest(plantId) {
    if (!enabled || !ctx) return;
    const kind = Object.keys(HARVEST).find(k => HARVEST[k].includes(plantId)) || 'pluck';
    if (kind === 'dig') { [0, 0.16, 0.32].forEach(d => { noise(0.12, 500, 0.8, 0.07, d, 'lowpass'); noise(0.05, 1800, 1, 0.02, d + 0.03); }); tone('sine', 440, 700, 0.11, 0.035, 0.5); }
    else if (kind === 'cane') { noise(0.05, 2400, 1.5, 0.07); tone('triangle', 330, 140, 0.12, 0.05); noise(0.05, 2600, 1.5, 0.06, 0.2); tone('triangle', 300, 130, 0.12, 0.045, 0.2); }
    else if (kind === 'thunk') { noise(0.2, 1800, 0.7, 0.03); tone('sine', 120, 55, 0.22, 0.11, 0.18); noise(0.12, 300, 1, 0.06, 0.18, 'lowpass'); }
    else if (kind === 'swish') { noise(0.16, 4200, 0.7, 0.045); noise(0.14, 3600, 0.7, 0.035, 0.18); }
    else if (kind === 'tear') { for (let i = 0; i < 6; i++) noise(0.03, 1500 + i * 220, 2, 0.04, i * 0.04); tone('sine', 440, 700, 0.1, 0.03, 0.32); }
    else { noise(0.05, 1900, 1, 0.05); tone('sine', 620, 980, 0.08, 0.04, 0.04); tone('sine', 880, 880, 0.08, 0.02, 0.12); }
  }

  /* ---------- sound catalogue ---------- */
  const SOUNDS = {
    step: () => tone('triangle', 102 + Math.random() * 26, 50, 0.06, 0.024),
    tap: () => tone('sine', 1250, 1100, 0.025, 0.012),                          // any button press
    click: () => tone('sine', 520, 500, 0.045, 0.028),
    tab: () => { tone('triangle', 660, 660, 0.035, 0.022); tone('triangle', 880, 880, 0.04, 0.02, 0.035); },
    open: () => { tone('sine', 380, 640, 0.1, 0.03); noise(0.08, 2600, 0.7, 0.01); },
    close: () => tone('sine', 600, 340, 0.09, 0.026),
    equip: () => { noise(0.06, 3200, 1.2, 0.03); tone('triangle', 900, 1250, 0.06, 0.018, 0.02); },
    collect: () => { tone('sine', 440, 700, 0.11, 0.045); tone('sine', 880, 880, 0.09, 0.025, 0.07); },
    take: () => { tone('sine', 420, 660, 0.09, 0.04); noise(0.05, 1400, 1, 0.02); },
    store: () => { tone('triangle', 230, 160, 0.08, 0.06); noise(0.05, 900, 1.5, 0.035); },
    drop: () => { tone('sine', 150, 55, 0.18, 0.09); noise(0.14, 420, 0.8, 0.07, 0, 'lowpass'); noise(0.05, 1800, 1.2, 0.02, 0.05); },
    eat: () => { [0, 0.1, 0.2].forEach(d => noise(0.055, 1700 + Math.random() * 600, 0.9, 0.07, d)); },
    drink: () => { [0, 0.16].forEach(d => { tone('sine', 320, 170, 0.09, 0.06, d); tone('sine', 700, 900, 0.03, 0.015, d + 0.06); }); },
    deny: () => { tone('square', 220, 220, 0.07, 0.022); tone('square', 175, 175, 0.1, 0.022, 0.09); },
    warn: () => tone('sawtooth', 210, 155, 0.25, 0.04),
    craft: () => {
      [0, 0.12, 0.24].forEach(d => { noise(0.03, 2600, 1.5, 0.05, d); tone('triangle', 300, 190, 0.05, 0.04, d); });
      tone('sine', 880, 880, 0.22, 0.035, 0.36); tone('sine', 1320, 1320, 0.2, 0.02, 0.4);
    },
    cook: () => { noise(0.5, 5200, 0.5, 0.035, 0, 'highpass'); noise(0.35, 2400, 1, 0.02, 0.15); tone('sine', 660, 990, 0.18, 0.025, 0.45); },
    study: () => { noise(0.12, 4200, 2, 0.02); noise(0.1, 3600, 2, 0.018, 0.13); tone('sine', 700, 940, 0.12, 0.025, 0.22); },
    chop: () => { noise(0.07, 1500, 1, 0.06); tone('triangle', 185, 78, 0.12, 0.06); },
    splash: () => { noise(0.22, 1200, 0.6, 0.06); tone('sine', 280, 520, 0.14, 0.03, 0.03); },
    discover: () => { [523, 659, 784].forEach((f, i) => tone('sine', f, f, 0.16, 0.05, i * 0.08)); },
    build: () => { SOUNDS.chop(); setTimeout(() => enabled && SOUNDS.chop(), 140); [523, 659, 784, 1046].forEach((f, i) => tone('sine', f, f, 0.16, 0.04, 0.3 + i * 0.07)); },
    sleep: () => { [660, 550, 440].forEach((f, i) => tone('sine', f, f, 0.3, 0.035, i * 0.2)); }
  };

  function play(kind) {
    if (!enabled || !ctx) return;
    (SOUNDS[kind] || SOUNDS.click)();
  }

  // Global wiring: gesture unlock + a subtle tap for every button press.
  window.addEventListener('pointerdown', e => {
    if (!(e.target && e.target.closest && e.target.closest('#btnSound'))) unlockOnGesture();
    const b = e.target && e.target.closest ? e.target.closest('.btn, .tool-slot, .diff-card') : null;
    if (b && !b.disabled) play('tap');
  }, true);
  window.addEventListener('keydown', unlockOnGesture, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refreshButton);
  else refreshButton();

  return {
    toggle, setEnabled, setVolume, setBusVolume, getBusVolume: k => busVol[k], updateAmbient, play, playStep, playHarvest, faunaSound,
    isEnabled: () => enabled, isPreferred: () => prefOn, getVolume: () => volume
  };
})();
