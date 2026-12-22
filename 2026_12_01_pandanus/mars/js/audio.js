/* Mesa Station — sound. Everything is synthesised live with the Web Audio API (no sound files), so it runs offline.
   Inside HAB-01: cabin fans (they slow with the life-support power), the CO₂ scrubber's valves switching beds, the water
   processor's pump, the suit charger, footsteps on the floor plates. Controls beep; alarms sound the caution tone.
   The airlock: the pump fades as the gas thins (sound needs a medium; at Mars pressure, about 1 % of the habitat's, it is
   some 40 dB quieter), and the inflow hisses louder as the pressure comes back.
   Outside: Mars' air is thin and mostly CO₂, so you hear chiefly your own suit: its fan, your breathing, and what reaches
   you through your boots and gloves (digging, the rover's motor), muffled. A storm is a low, faint rumble. */
window.MS = window.MS || {};

MS.audio = (function () {
  let ctx = null, master = null, fxBus = null, worldBus = null, muffle = null, noiseBuf = null, brownBuf = null;
  const bed = {};
  let ready = false, stepAcc = 0, scrubAcc = 12, pumpAcc = 20, breathAcc = 0, cautionAcc = 99, wasIndoor = null;

  function ctl() { return MS.ui && MS.ui.controls ? MS.ui.controls() : { sound: true, volume: 0.7 }; }
  function apply() {
    if (!ctx) return;
    const c = ctl(), v = c.sound ? (c.volume == null ? 0.7 : c.volume) : 0;
    master.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
    if (c.sound && ctx.state === 'suspended') ctx.resume();
  }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    fxBus = ctx.createGain(); fxBus.gain.value = 0.9; fxBus.connect(master);
    // sounds of the world: straight through inside; outside, filtered as if heard through the suit
    muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; muffle.Q.value = 0.3;
    worldBus = ctx.createGain(); worldBus.connect(muffle).connect(master);
    const sr = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, sr * 2, sr); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    brownBuf = ctx.createBuffer(1, sr * 3, sr); const bd = brownBuf.getChannelData(0); let last = 0;
    for (let i = 0; i < bd.length; i++) { last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; bd[i] = last * 3; }
    // continuous beds, each with its own gain set every frame in update()
    const loop = (buf, type, f, q, dest) => {
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
      const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (q) fl.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(dest || master); s.start(); return { g, fl };
    };
    const hum = (f, type, amp, g) => { const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = f; const a = ctx.createGain(); a.gain.value = amp; o.connect(a).connect(g); o.start(); return o; };
    // room: helmet filter between the room and your ears when the suit is on
    bed.helmet = ctx.createBiquadFilter(); bed.helmet.type = 'lowpass'; bed.helmet.frequency.value = 20000; bed.helmet.connect(master);
    bed.room = ctx.createGain(); bed.room.gain.value = 0; bed.room.connect(bed.helmet);
    bed.fan = loop(brownBuf, 'lowpass', 520, 0.5, bed.room);
    bed.fanHum = ctx.createGain(); bed.fanHum.gain.value = 0; bed.fanHum.connect(bed.room);
    bed.fanOsc = [hum(118, 'sine', 0.5, bed.fanHum), hum(236, 'triangle', 0.18, bed.fanHum), hum(59, 'sine', 0.35, bed.fanHum)];
    bed.charger = ctx.createGain(); bed.charger.gain.value = 0; bed.charger.connect(bed.room); hum(7800, 'sine', 0.05, bed.charger);
    // suit: fan and air flow inside the helmet
    bed.suit = loop(noiseBuf, 'bandpass', 760, 0.7);
    bed.suitHum = ctx.createGain(); bed.suitHum.gain.value = 0; bed.suitHum.connect(master); hum(182, 'triangle', 0.4, bed.suitHum); hum(364, 'sine', 0.1, bed.suitHum);
    // outside: wind of a storm, low and faint in the thin air
    bed.wind = loop(brownBuf, 'lowpass', 140, 0.7);
    // rover motor, felt through the seat
    bed.rover = ctx.createGain(); bed.rover.gain.value = 0;
    const rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 700; bed.rover.connect(rl).connect(master);
    bed.roverOsc = ctx.createOscillator(); bed.roverOsc.type = 'sawtooth'; bed.roverOsc.frequency.value = 60; bed.roverOsc.connect(bed.rover); bed.roverOsc.start();
    bed.roverWhine = ctx.createOscillator(); bed.roverWhine.type = 'sine'; bed.roverWhine.frequency.value = 900; const rw = ctx.createGain(); rw.gain.value = 0.15; bed.roverWhine.connect(rw).connect(bed.rover); bed.roverWhine.start();
    ready = true; apply();
  }
  // sound may start only after a click or a key press (browser rule)
  const unlock = () => { init(); if (ctx && ctx.state === 'suspended' && ctl().sound) ctx.resume(); };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);

  // ---- building blocks for short sounds
  function tone(f, dur, o) {
    if (!ready) return; o = o || {};
    const t0 = ctx.currentTime + (o.at || 0), osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    const v = o.vol == null ? 0.2 : o.vol, a = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(o.dest || fxBus); osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function noise(dur, o) {
    if (!ready) return; o = o || {};
    const t0 = ctx.currentTime + (o.at || 0), src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = o.brown ? brownBuf : noiseBuf; src.loop = true;
    fl.type = o.filter || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1000, t0); if (o.q) fl.Q.value = o.q;
    if (o.fTo) fl.frequency.exponentialRampToValueAtTime(o.fTo, t0 + dur);
    const v = o.vol == null ? 0.2 : o.vol, a = o.attack || 0.005;
    if (o.curve) { g.gain.setValueAtTime(0, t0); g.gain.setValueCurveAtTime(o.curve.map(x => x * v), t0, dur); }
    else { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); }
    src.connect(fl).connect(g).connect(o.dest || fxBus); src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
  }
  const outdoors = () => { const s = MS.state.get(); return s && !s.player.indoor; };

  // ---- named sounds
  function sfx(name) {
    if (!ready || !ctl().sound) return;
    const W = worldBus;
    switch (name) {
      // controls (heard through the console speaker or the suit radio, so never muffled)
      case 'key': tone(1650, 0.05, { vol: 0.07 }); break;
      case 'open': tone(1250, 0.04, { vol: 0.06 }); tone(1650, 0.05, { vol: 0.05, at: 0.04 }); break;
      case 'console': [880, 1175, 1480].forEach((f, i) => tone(f, 0.07, { vol: 0.07, at: i * 0.06 })); break;
      case 'on': tone(880, 0.07, { vol: 0.09, type: 'square' }); tone(1320, 0.09, { vol: 0.08, type: 'square', at: 0.08 }); break;
      case 'off': tone(1320, 0.07, { vol: 0.08, type: 'square' }); tone(880, 0.09, { vol: 0.08, type: 'square', at: 0.08 }); break;
      case 'tool': noise(0.03, { f: 3500, q: 2, vol: 0.12 }); tone(2400, 0.03, { vol: 0.05 }); break;
      case 'scan': tone(600, 0.5, { to: 2400, vol: 0.06, type: 'triangle' }); tone(2400, 0.08, { vol: 0.08, at: 0.55 }); tone(2400, 0.08, { vol: 0.08, at: 0.7 }); break;
      case 'chime': tone(1046, 0.6, { vol: 0.07 }); tone(1568, 0.5, { vol: 0.04, at: 0.06 }); break;
      case 'good': [660, 880, 1320].forEach((f, i) => tone(f, 0.16, { vol: 0.08, at: i * 0.09 })); break;
      case 'warn': tone(660, 0.14, { vol: 0.1, type: 'square' }); tone(660, 0.14, { vol: 0.1, type: 'square', at: 0.2 }); break;
      case 'klaxon': for (let i = 0; i < 4; i++) { tone(960, 0.22, { vol: 0.12, type: 'square', at: i * 0.5 }); tone(770, 0.22, { vol: 0.12, type: 'square', at: i * 0.5 + 0.25 }); } break;
      case 'zap': tone(3200, 0.25, { to: 6000, vol: 0.05, type: 'sawtooth' }); noise(0.4, { filter: 'highpass', f: 5000, vol: 0.06, at: 0.05 }); tone(1500, 0.06, { vol: 0.07, at: 0.45 }); break;
      case 'caution': [0, 0.18, 0.36].forEach(a => tone(1400, 0.12, { vol: 0.06, type: 'square', at: a })); break;
      case 'warmer': [0, 0.35, 0.7].forEach(a => tone(2000, 0.22, { vol: 0.07, at: a })); noise(1.2, { brown: true, filter: 'lowpass', f: 300, vol: 0.12, attack: 0.2 }); break;
      case 'sleep': tone(523, 1.4, { vol: 0.06, attack: 0.3 }); tone(392, 1.6, { vol: 0.05, attack: 0.3, at: 0.5 }); break;
      // things in the world
      case 'water': for (let i = 0; i < 9; i++) noise(0.12, { f: 500 + Math.random() * 900, q: 6, vol: 0.1, at: i * 0.11, dest: W }); break;
      case 'clunk': tone(70, 0.35, { vol: 0.35, dest: W }); noise(0.25, { filter: 'lowpass', f: 400, vol: 0.25, dest: W }); tone(1900, 0.05, { vol: 0.05, at: 0.3 }); break;
      case 'suitOn': noise(0.7, { f: 1800, fTo: 3800, q: 2, vol: 0.09 }); tone(2600, 0.03, { vol: 0.1, at: 0.8 }); tone(2600, 0.03, { vol: 0.1, at: 0.95 }); tone(100, 1.2, { to: 182, vol: 0.06, type: 'triangle', at: 1.0, attack: 0.4 }); break;
      case 'suitOff': noise(0.9, { filter: 'highpass', f: 2500, vol: 0.12, attack: 0.02 }); tone(2600, 0.03, { vol: 0.08 }); break;
      case 'swing': noise(0.22, { f: 500, fTo: 1500, q: 1.5, vol: 0.12, dest: W }); break;
      case 'dig': for (let i = 0; i < 3; i++) noise(0.18, { filter: 'lowpass', f: 900, vol: 0.3, at: i * 0.32, brown: true, dest: W }); break;
      case 'brush': for (let i = 0; i < 4; i++) noise(0.2, { f: 3000, q: 0.8, vol: 0.08, at: i * 0.22, dest: W }); break;
      case 'hammer': for (let i = 0; i < 3; i++) { tone(1800, 0.06, { vol: 0.15, at: i * 0.35, dest: W }); noise(0.08, { f: 2500, q: 1, vol: 0.2, at: i * 0.35, dest: W }); } break;
      case 'roverOn': tone(40, 1.0, { to: 90, vol: 0.12, type: 'sawtooth', attack: 0.3, dest: W }); break;
      case 'crash': tone(55, 0.5, { vol: 0.5, dest: W }); noise(0.5, { filter: 'lowpass', f: 700, vol: 0.5, brown: true, dest: W }); break;
      case 'step': if (outdoors()) noise(0.09, { filter: 'lowpass', f: 380, vol: 0.18, brown: true, dest: W });
        else { noise(0.05, { f: 2600, q: 1.2, vol: 0.05, dest: W }); tone(95, 0.08, { vol: 0.12, dest: W }); } break;
    }
  }

  // The airlock: depressurising, the pump starts loud and fades with the gas; pressurising, the inflow hiss grows with it.
  // You hear it fully only inside the tube; through the closed inner door from the room it is quieter.
  function airlock(toMars, dur) {
    if (!ready || !ctl().sound) return;
    const s = MS.state.get(), inTube = s && s.player.indoor && s.player.z > MS.interior.TUBE0 - 0.1;
    const N = 48, curve = [], k0 = inTube ? 1 : 0.35;
    for (let i = 0; i < N; i++) { const k = i / (N - 1), p = Math.exp(-5 * k) * (1 - k); curve.push(k0 * (toMars ? Math.max(0.02, p) : Math.max(0.02, 1 - p)) * Math.min(1, k * 12) * Math.min(1, (1 - k) * 12)); }
    tone(1900, 0.08, { vol: 0.08 }); tone(1900, 0.08, { vol: 0.08, at: 0.15 });
    noise(dur, { f: toMars ? 260 : 2200, fTo: toMars ? 420 : 1400, q: toMars ? 0.9 : 0.5, vol: 0.35, curve, dest: worldBus });
    // the pump motor
    const t0 = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(toMars ? 95 : 70, t0); o.frequency.linearRampToValueAtTime(toMars ? 150 : 95, t0 + dur);
    fl.type = 'lowpass'; fl.frequency.value = 900;
    g.gain.setValueAtTime(0, t0); g.gain.setValueCurveAtTime(curve.map(x => x * 0.12), t0, dur);
    o.connect(fl).connect(g).connect(worldBus); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // the caution lamp's tone: three short beeps every 10 s while something is out of limits and you are inside
  function caution(on) {
    if (!ready || !on) { cautionAcc = 99; return; }
    const now = ctx.currentTime;
    if (now - cautionAcc > 10 || cautionAcc === 99) { cautionAcc = now; sfx('caution'); }
  }

  // Every frame: the beds follow where you are and what runs
  function update(s, dt, moved, running) {
    if (!ready || !s) return;
    const p = s.player, t = ctx.currentTime, set = (g, v, tc) => { if (Number.isFinite(v)) g.gain.setTargetAtTime(v, t, tc || 0.25); };   // a missing reading must not stop the sound
    const L = MS.sim.last() || {}, fr = L.fr || {}, kw = L.kw || {};
    const indoor = !!p.indoor, inTube = indoor && p.z > MS.interior.TUBE0 - 0.1;
    // the air around you carries the room's sound: full at habitat pressure, ~1 % of it at Mars pressure
    let air = 1;
    if (inTube) air = Math.max(0.01, MS.interior.airlockPressure(s) / Math.max(1, s.base.habP)) || 1;
    const life = (Number.isFinite(fr.life) ? fr.life : 1) * (MS.faults && MS.faults.is(s, 'fan') ? 0 : 1);   // a failed cabin fan falls silent
    set(bed.room, indoor ? air * (inTube ? 0.5 : 1) : 0);
    set(bed.fan.g, 0.22 * life); set(bed.fanHum, 0.05 * life);
    bed.fanOsc[0].frequency.setTargetAtTime(80 + 38 * life, t, 0.8); bed.fanOsc[1].frequency.setTargetAtTime(160 + 76 * life, t, 0.8); bed.fanOsc[2].frequency.setTargetAtTime(40 + 19 * life, t, 0.8);
    set(bed.charger, (kw.suit || 0) > 0.01 ? 0.25 : 0);
    bed.helmet.frequency.setTargetAtTime(p.suit ? 900 : 20000, t, 0.2);
    // in the suit: fan, breathing
    set(bed.suit.g, p.suit ? 0.07 : 0); set(bed.suitHum, p.suit ? 0.02 : 0);
    muffle.frequency.setTargetAtTime(indoor && !p.suit ? 20000 : indoor ? 1400 : 650, t, 0.2);
    worldBus.gain.setTargetAtTime(indoor ? air : 0.8, t, 0.2);
    const env = MS.sim.env(s);
    set(bed.wind.g, !indoor ? Math.min(0.12, 0.012 + 0.025 * Math.max(0, env.tau - 0.6)) : 0, 1);
    // rover
    const v = Math.abs((s.rover && s.rover.v) || 0);
    set(bed.rover, p.driving ? 0.03 + 0.02 * v : 0, 0.15);
    bed.roverOsc.frequency.setTargetAtTime(38 + v * 14, t, 0.2); bed.roverWhine.frequency.setTargetAtTime(500 + v * 220, t, 0.2);
    if (!ctl().sound) return;
    // footsteps
    if (moved && !p.driving) { stepAcc += dt * (running ? 1.6 : 1); if (stepAcc > (indoor ? 0.48 : 0.55)) { stepAcc = 0; sfx('step'); } } else stepAcc = 0.3;
    // breathing in the suit: faster when you lope or are tired
    if (p.suit) {
      breathAcc -= dt;
      if (breathAcc <= 0) {
        const per = running ? 2.2 : s.vit.fatigue > 70 ? 3.0 : 4.2; breathAcc = per;
        noise(per * 0.38, { f: 900, q: 0.8, vol: running ? 0.05 : 0.03, attack: per * 0.15 });
        noise(per * 0.45, { f: 600, q: 0.8, vol: running ? 0.045 : 0.025, attack: per * 0.1, at: per * 0.45 });
      }
    }
    // the habitat's machinery: CO₂ scrubber beds switch every ~40 s, the water processor pump runs now and then
    if (indoor && (fr.life == null ? 1 : fr.life) > 0.3) {
      scrubAcc -= dt; if (scrubAcc <= 0) { scrubAcc = 35 + Math.random() * 15; tone(2400, 0.02, { vol: 0.03 * air, dest: bed.room }); noise(0.9, { filter: 'highpass', f: 2200, vol: 0.05, attack: 0.05, dest: bed.room, at: 0.05 }); }
      pumpAcc -= dt; if (pumpAcc <= 0) { pumpAcc = 50 + Math.random() * 30; tone(82, 6, { vol: 0.05, attack: 0.8, type: 'triangle', dest: bed.room }); noise(6, { f: 320, q: 2, vol: 0.03, attack: 0.8, dest: bed.room }); }
    }
    wasIndoor = indoor;
  }

  return { sfx, airlock, caution, update, apply };
})();
