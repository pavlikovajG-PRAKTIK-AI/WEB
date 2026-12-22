/* Thera: sound synthesised in the browser (Web Audio, no files): the sea on the shore, wind,
   swallows, the rumble of an earthquake, small interface sounds. On/off and volume follow the state. */
window.TH = window.TH || {};
TH.audio = (function () {
  let ctx = null, master = null, sea = null, seaGain = null, wind = null, windGain = null, started = false;
  function noiseBuffer(sec, brown) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  function loop(buf, freq, type) {
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(master); src.start();
    return { src, f, g };
  }
  function start() {
    if (started) return; started = true;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.connect(ctx.destination);
    const nb = noiseBuffer(4, false), bb = noiseBuffer(6, true);
    sea = loop(bb, 700); seaGain = sea.g; wind = loop(nb, 400, 'bandpass'); windGain = wind.g;
    applySettings();
  }
  function applySettings() {
    if (!ctx) return; const st = TH.state.get();
    master.gain.setTargetAtTime(st && st.sound ? (st.volume || 0.7) : 0, ctx.currentTime, 0.1);
  }
  function update(player, t) {
    if (!ctx) return; const st = TH.state.get(); if (!st) return; const ash = TH.world.ash();
    const near = Math.max(0, Math.min(1, 1 - (360 - player.z) / 260));   // nearer the shore, louder
    const swell = 0.5 + 0.5 * Math.sin(t * 0.55) * Math.sin(t * 0.21 + 1);
    seaGain.gain.setTargetAtTime(0.05 + near * (0.25 + 0.25 * swell), ctx.currentTime, 0.3);
    sea.f.frequency.setTargetAtTime(350 + swell * 600, ctx.currentTime, 0.3);
    windGain.gain.setTargetAtTime(0.03 + 0.05 * (0.5 + 0.5 * Math.sin(t * 0.13)) + (ash > 0 ? 0.06 : 0), ctx.currentTime, 0.5);
    if (Math.random() < 0.004 && !ash) chirp();
  }
  function chirp() {
    if (!ctx) return; const now = ctx.currentTime;
    for (let k = 0; k < 3; k++) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      const t0 = now + k * 0.09; o.frequency.setValueAtTime(3800 + Math.random() * 900, t0); o.frequency.exponentialRampToValueAtTime(2600, t0 + 0.06);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.025, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.07);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.08);
    }
  }
  function rumble(mag) {
    if (!ctx) return; const now = ctx.currentTime, dur = 2 + mag * 4;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(dur + 0.5, true);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 90 + mag * 60;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.6 * mag + 0.2, now + dur * 0.3); g.gain.linearRampToValueAtTime(0, now + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(now); src.stop(now + dur + 0.4);
    for (let k = 0; k < Math.round(3 + mag * 6); k++) {   // clinking jars
      const o = ctx.createOscillator(), gg = ctx.createGain(), t0 = now + 0.3 + Math.random() * dur * 0.6; o.type = 'triangle'; o.frequency.value = 900 + Math.random() * 1400;
      gg.gain.setValueAtTime(0.0001, t0); gg.gain.exponentialRampToValueAtTime(0.04, t0 + 0.005); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
      o.connect(gg); gg.connect(master); o.start(t0); o.stop(t0 + 0.3);
    }
  }
  function play(kind) {
    if (!ctx) return; const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    const f = { ok: 660, deny: 180, discover: 880, splash: 300, equip: 520 }[kind] || 440;
    o.type = kind === 'deny' ? 'square' : 'sine'; o.frequency.setValueAtTime(f, now); if (kind === 'discover') o.frequency.exponentialRampToValueAtTime(f * 1.5, now + 0.18);
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(kind === 'deny' ? 0.03 : 0.06, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.3);
  }
  return { start, applySettings, update, rumble, play, chirp, context: () => ctx };
})();
