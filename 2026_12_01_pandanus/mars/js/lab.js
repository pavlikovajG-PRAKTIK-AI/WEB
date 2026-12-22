/* Mesa Station — optional experiments in the sealed glovebox of the laboratory LAB-02 (E at the glovebox or the microscope).
   1. Water bears (tardigrades) in Martian soil   2. Beans and perchlorate
   What the animals and the seeds do follows two experiments made on Earth with SIMULANTS of Martian soil:
     Bakermans, Vecchi & Pearce 2025, Int. J. Astrobiology 24, e28, doi:10.1017/S1473550425100220 (active tardigrades, days 0, 2, 4)
     Oze et al. 2021, Soil Systems 5, 37, doi:10.3390/soilsystems5030037 (beans, perchlorate, rinsing)
   The numbers below are rounded from their figures (Fig. 1 and Fig. 2A); nobody has done this in real Martian soil, and the game says so.
   In the first study one simulant (MGS-1) was much harsher than the other (OUCM-1): every new game has one of the two kinds of soil. */
window.MS = window.MS || {};

MS.lab = (function () {
  const D = MS.data, U = MS.util, f = U.f;
  const S = () => MS.state.get(), el = id => document.getElementById(id);
  const now = s => (s.sol - 1) * D.SOL_MIN + s.minute;
  const N = 20, BEANS = 15;                                     // animals on a slide; beans in each soil (5 pots × 3)
  const SOILS = { control: 'clean sand from Earth', washed: 'rinsed Martian soil', raw: 'raw Martian soil' };
  const POTS = { earth: 'potting soil from Earth', washed: 'rinsed Martian soil', raw: 'raw Martian soil' };
  const RINSE_L = 12, KEEP = 0.15;                              // water for rinsing the soil of the pots, L; share of the dissolved salt left in the wet soil after one rinse (game value)
  const DAYS = { bears: [0, 2, 4], beans: [4, 8] };

  const initial = () => ({ soil: false, bears: { stage: 0, tried: {}, t0: 0, counts: [], slide: {}, told: 0 }, beans: { stage: 0, tried: {}, t0: 0, counts: [], told: 0 } });
  const harsh = s => (s.seed >>> 3) % 2 === 0;
  const age = (s, x) => (now(s) - x.t0) / D.SOL_MIN;            // sols since the experiment began (it begins when the animals are awake)
  const next = (k, x) => DAYS[k][x.counts.length];
  const due = (s, k) => { const x = s.lab[k]; return x.stage === 1 && next(k, x) != null && age(s, x) >= next(k, x) - 1e-6; };
  const box = it => it && it.type === 'soilbox';
  const carried = s => s.carry.some(box), boxOut = s => carried(s) || s.rover.cargo.some(box) || s.ground.some(box);
  const wantsSoil = s => !s.lab.soil && !boxOut(s) && (s.lab.bears.stage < 1 || s.lab.beans.stage < 1);

  // ---- how many are active, how many have come up
  function wobble(s, key) { const r = U.rng((s.seed ^ [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) >>> 0); r(); return Math.floor(r() * 3) - 1; }
  function active(s, soil, d, key) {
    if (soil !== 'raw') return Math.min(N - 2, Math.max(12, (soil === 'control' ? 15 : 14) + wobble(s, key)));   // little change over four days
    const n = 14 * Math.exp(-(harsh(s) ? 0.55 : 0.21) * d);
    return Math.max(d < 9 ? 1 : 0, Math.round(n) + (d < 1 ? wobble(s, key) : 0));          // in the study some Ramazzottius still moved after eight days
  }
  function sprouted(s, soil, d) {
    if (soil === 'raw') return 0;                                // with perchlorate no seed came up in the simulant
    const full = (soil === 'earth' ? 12 : 11) + wobble(s, 'bean' + soil);
    return Math.round(full * U.clamp((d - 2) / 5, 0, 1));
  }

  // ---- questions: the first answer of every list is the right one; the order is shuffled on the screen
  const Q = {
    bears0: { q: 'You will put the animals in raw Martian soil and count how many still move. Which other tubes do you need, so that the result means something?', a: [
      ['One with rinsed Martian soil and one with clean sand', 'Right. The sand shows how the animals do without any Martian soil: that is the control. The rinsed soil has the same grains, but what dissolves in water is gone.'],
      ['Two more tubes of raw soil', 'Repeating a test is good practice, but without a control you cannot tell whether the soil did the harm or the journey, the cold or the handling.'],
      ['None: what happens in the raw soil is all that matters', 'If the animals die, you will not know why. Perhaps they would have died in any tube.'] ] },
    bears1: { q: 'In the raw soil fewer and fewer animals moved; in the rinsed soil most of them stayed active. What do your counts show?', a: [
      ['Something harmful in the soil can be rinsed out with water', 'Right, and that is as far as the counts go. The team on Earth came to the same conclusion and could not say which substance it was.'],
      ['Perchlorate kills water bears', 'It may be perchlorate, but the counts cannot show it: rinsing takes out everything that dissolves, not only one salt.'],
      ['The sharp grains hurt them', 'The rinsed soil has the same grains, and there most animals stay active. The grains may do some harm, but they do not explain the difference.'],
      ['Water with any dissolved salts is too much for them', 'In the experiment on Earth the soil water held less dissolved material than these animals can stand. The authors suspect particular poisonous substances, not saltiness as such.'] ] },
    bears2: { q: 'So could you let water bears loose on Mars without worrying?', a: [
      ['No: dried up, they might lie dormant for a very long time', 'Right. In an experiment on Earth, dried water bears came through 28 days in a simulated Martian atmosphere with no loss. From their data the researchers estimate survival for more than 1,000 years, if something shields the animals from ultraviolet light.'],
      ['Yes: the soil kills them within a few days', 'Your animals were awake and wet. Dried up, they are far tougher, and outside they would dry up.'],
      ['No: they would soon breed all over the plain', 'To move, feed and breed they need at least a film of water round the body. On the plain there is none. The worry is a different one: animals that lie dormant.'] ] },
    bears3: { q: 'The counting is over. What do you do with the tubes?', a: [
      ['Sterilise everything with steam, seal it and store it', 'Right. Nothing that has lived in the glovebox leaves it alive, and the Martian soil stays under seal as well.'],
      ['Leave them outside: the cold and the thin air will kill what is left', 'Those are the conditions dried water bears survived for four weeks in an experiment. Later nobody could be sure whether life found out there came from Mars or from your tube.'],
      ['Empty them into the water recovery system', 'Then the animals and whatever is poisonous in the soil would go into your drinking water system.'] ] },
    beans0: { q: 'The raw soil contains 0.5 % of perchlorate by mass. After each rinse 15 % of the salt stays behind in the wet soil. How many rinses bring it below 0.01 %?', hint: 'After n rinses the soil holds 0.5 % × 0.15ⁿ. Work out one rinse after another: 0.5 × 0.15 = 0.075 …', a: [
      ['Three', 'Right: 0.5 % → 0.075 % → 0.011 % → 0.0017 %. You rinse a fourth time to be on the safe side. Real soil holds on to more: in an experiment on Earth, water that trickled slowly through the soil still brought out perchlorate at the end.'],
      ['One', 'After one rinse there is still 0.5 % × 0.15 = 0.075 %.'],
      ['Two', 'Very nearly: 0.5 % × 0.15 × 0.15 = 0.011 %, a little more than 0.01 %.'],
      ['Fifty', 'The salt does not go down by a fixed amount but by a fixed share: each rinse leaves 15 % of what was there before.'] ] },
    beans1: { q: 'No bean came up in the raw soil, but most did in the rinsed soil. What have you found out?', a: [
      ['Rinsing makes the soil fit for beans to germinate', 'Right. Perchlorate is the main suspect: in an experiment on Earth beans came up in a Mars-like soil, but not one did when perchlorate had been added. Your pots alone cannot prove which salt it was.'],
      ['Beans cannot live in Martian gravity', 'All the pots stand in the same gravity, and in two of the three soils beans came up.'],
      ['Martian soil is as good as garden soil once it is rinsed', 'Germinating is only the start: at first a seedling lives on what is stored in the seed. Later it needs nitrogen and other nutrients, and wet Martian soil may set hard.'] ] },
    beans2: { q: 'May you eat the beans from the rinsed soil?', a: [
      ['Not before the plants have been tested', 'Right. Plants take up perchlorate into their tissues, and it can also set metals free from the soil. Whether plants from cleaned Martian soil are safe to eat is an open question.'],
      ['Yes: the soil has been rinsed', 'Rinsing leaves a little behind, and plants take perchlorate up into their tissues.'],
      ['Yes, if they are boiled', 'Boiling does not break down perchlorate: it needs several hundred degrees Celsius.'] ] },
  };

  // ---- drawing: a water bear from above, about half a millimetre long
  function bear(g, x, y, len, ang, o, t) {
    const L = len, W = len * (o.on ? 0.2 : 0.25), ph = o.ph;
    g.save(); g.translate(x + (o.on ? Math.sin(t * 0.5 * o.v + ph) * L * 0.1 * o.v : 0), y + (o.on ? Math.cos(t * 0.37 * o.v + ph) * L * 0.06 * o.v : 0)); g.rotate(ang + (o.on ? Math.sin(t * 0.8 * o.v + ph) * 0.14 * o.v : 0));
    const bend = u => o.on ? Math.sin(u * 3.2 + t * 1.7 * o.v + ph) * L * 0.03 * o.v : u * u * L * o.curl;
    // four pairs of legs with claws; a sleepy animal only twitches one of them
    for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) {
      const u = -0.3 + k * 0.215, bx = u * L, by = bend(u) + sd * W * 0.82, lone = o.v < 0.5 && !(k === o.leg && sd === 1);
      const sw = o.on && !lone ? Math.sin(t * 5.2 * Math.max(0.6, o.v) + k * 1.6 + (sd > 0 ? 0 : Math.PI) + ph) * 0.5 : 0, a = sd * (Math.PI / 2) + (k === 3 ? -sd * 0.7 : 0.12 * sd) + sw, l = W * (o.on ? 0.85 : 0.6);
      const ex = bx + Math.cos(a) * l * (k === 3 ? 1.1 : 1), ey = by + Math.sin(a) * l;
      g.strokeStyle = o.on ? '#c9b48e' : '#b9b0a0'; g.lineCap = 'round'; g.lineWidth = W * 0.55; g.beginPath(); g.moveTo(bx, by - sd * W * 0.3); g.quadraticCurveTo(bx + Math.cos(a) * l * 0.4, by, ex, ey); g.stroke();
      g.strokeStyle = '#5b4a34'; g.lineWidth = Math.max(0.8, L * 0.013); for (const c of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(ex, ey); g.quadraticCurveTo(ex + Math.cos(a + c) * W * 0.24, ey + Math.sin(a + c) * W * 0.24, ex + Math.cos(a + c * 1.7) * W * 0.34, ey + Math.sin(a + c * 1.7) * W * 0.34); g.stroke(); }
    }
    // the body: plump, one smooth outline with shallow folds
    const half = u => W * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u) / 0.53, 3.2)), 0.5) * (1 + 0.055 * Math.cos(u * 29)) * (u > 0.33 ? 0.86 : 1);
    g.beginPath(); for (let i = 0; i <= 44; i++) { const u = -0.52 + i / 44 * 1.04; g.lineTo(u * L, bend(u) - half(u)); } for (let i = 44; i >= 0; i--) { const u = -0.52 + i / 44 * 1.04; g.lineTo(u * L, bend(u) + half(u)); } g.closePath();
    const gr = g.createRadialGradient(-L * 0.05, -W * 0.3, W * 0.1, 0, 0, L * 0.55); if (o.on) { gr.addColorStop(0, '#f6ead0'); gr.addColorStop(0.6, '#dcc79f'); gr.addColorStop(1, '#a88f66'); } else { gr.addColorStop(0, '#e6e1d6'); gr.addColorStop(0.7, '#c4bcad'); gr.addColorStop(1, '#8f8779'); }
    g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(80,62,38,0.65)'; g.lineWidth = Math.max(0.8, L * 0.012); g.stroke();
    g.save(); g.clip();
    g.fillStyle = o.on ? 'rgba(96,122,48,0.5)' : 'rgba(96,100,70,0.3)'; g.beginPath(); g.ellipse(-L * 0.04, bend(0), L * 0.24, W * 0.42, 0, 0, 7); g.fill();          // the gut, green with algae
    g.strokeStyle = 'rgba(80,62,38,0.28)'; for (const u of [-0.3, -0.1, 0.1, 0.29]) { g.beginPath(); g.moveTo(u * L, bend(u) - W); g.quadraticCurveTo(u * L + L * 0.025, bend(u), u * L, bend(u) + W); g.stroke(); }
    if (o.coat) { const r = U.rng(o.id * 97 + 5); for (let i = 0; i < 46; i++) { g.fillStyle = ['rgba(120,62,34,0.85)', 'rgba(70,52,44,0.8)', 'rgba(176,104,62,0.85)'][Math.floor(r() * 3)]; g.beginPath(); g.ellipse((r() - 0.5) * L, (r() - 0.5) * W * 2, L * (0.008 + r() * 0.014), L * (0.006 + r() * 0.01), r() * 3, 0, 7); g.fill(); } }
    g.restore();
    g.fillStyle = '#3a2a1c'; for (const sd of [-1, 1]) { g.beginPath(); g.arc(L * 0.415, bend(0.42) + sd * W * 0.3, L * 0.017, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(80,62,38,0.6)'; g.beginPath(); g.arc(L * 0.5, bend(0.5), L * 0.02, 0, 7); g.stroke();
    g.restore();
  }
  // one microscope slide: the same animals in the same places each time you look at it
  function slide(s, soil, c) {
    const key = soil + c.i, r = U.rng((s.seed + c.i * 101 + soil.length * 977) >>> 0), on = active(s, soil, c.d, key), order = [...Array(N).keys()].sort(() => r() - 0.5), list = [];
    for (let i = 0; i < N; i++) {
      const act = order.indexOf(i) < on, weak = soil === 'raw' && harsh(s) && c.d > 1;
      list.push({ id: i + 1, x: 82 + (i % 5) * 149 + (r() - 0.5) * 42, y: 74 + Math.floor(i / 5) * 116 + (r() - 0.5) * 30, len: 78 + r() * 20, ang: r() * 6.28, on: act, v: act ? (weak ? 0.25 : 0.8 + r() * 0.5) : 0, ph: r() * 6, leg: Math.floor(r() * 4), curl: (r() - 0.5) * 0.5, coat: soil === 'raw' || (soil === 'washed' && r() < 0.12) });
    }
    return { on, list };
  }
  function drawSlide(cv, sl, soil, t) {
    const g = cv.getContext('2d'), W = 760, H = 500; g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    const bg = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.6); bg.addColorStop(0, '#fbfaf0'); bg.addColorStop(0.75, '#eeecd9'); bg.addColorStop(1, '#cfcbb2'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const r = U.rng(soil.length * 13 + 3);
    for (let i = 0; i < 150; i++) { g.fillStyle = 'rgba(94,136,52,0.4)'; g.beginPath(); g.arc(r() * W + Math.sin(t * 0.3 + i) * 1.5, r() * H, 1.6 + r() * 1.6, 0, 7); g.fill(); }        // the green alga they feed on
    for (let i = 0; i < (soil === 'control' ? 14 : 70); i++) { const x = r() * W, y = r() * H, q = 1.5 + r() * 4; g.fillStyle = soil === 'control' ? 'rgba(200,190,165,0.8)' : ['rgba(150,82,48,0.7)', 'rgba(84,66,58,0.6)', 'rgba(190,122,78,0.7)'][i % 3]; g.beginPath(); g.ellipse(x, y, q, q * 0.7, r() * 3, 0, 7); g.fill(); }
    for (const b of sl.list) bear(g, b.x, b.y, b.len, b.ang, b, t);
    g.strokeStyle = '#1d1a18'; g.fillStyle = '#1d1a18'; g.lineWidth = 3; g.beginPath(); g.moveTo(W - 130, H - 16); g.lineTo(W - 40, H - 16); g.stroke(); g.font = 'bold 18px Segoe UI, Arial'; g.textAlign = 'center'; g.fillText('0.4 mm', W - 85, H - 24);
  }

  // ---- drawing: pots with bean seedlings. n: how many of the 15 beans are up, grow 0–1
  function seedling(g, x, y, h, lean, grow) {
    const tx = x + lean * h * 0.35, ty = y - h;
    g.lineCap = 'round'; g.strokeStyle = '#8fae58'; g.lineWidth = Math.max(1.6, h * 0.075); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x, y - h * 0.5, tx - lean * h * 0.2, ty + h * 0.3, tx, ty); g.stroke();
    const leaf = (dir, l, col, up) => { g.save(); g.translate(tx, ty); g.rotate(dir > 0 ? -up : Math.PI + up); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.15, -l * 0.5, l * 0.75, -l * 0.42, l, 0); g.bezierCurveTo(l * 0.7, l * 0.34, l * 0.2, l * 0.36, 0, 0); g.fill(); g.strokeStyle = 'rgba(50,80,30,0.55)'; g.lineWidth = Math.max(0.7, l * 0.035); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.05, l * 0.92, 0); g.stroke(); g.restore(); };
    for (const d of [-1, 1]) leaf(d, h * 0.3, '#c5cf8a', -0.5);                               // the two seed leaves
    if (grow > 0.35) for (const d of [-1, 1]) leaf(d, h * 0.62 * grow, d > 0 ? '#5d8f3e' : '#6b9d48', 0.35);
  }
  function pot(g, x, y, w, col, ups, grow, seed) {
    const h = w * 0.82, r = U.rng(seed), b = g.createLinearGradient(x, 0, x + w, 0); b.addColorStop(0, '#d9d5ca'); b.addColorStop(0.35, '#f7f5ee'); b.addColorStop(1, '#b8b3a6');
    g.fillStyle = col; g.beginPath(); g.ellipse(x + w / 2, y, w * 0.47, w * 0.13, 0, 0, 7); g.fill();
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = Math.sqrt(r()); g.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.2)'; g.beginPath(); g.arc(x + w / 2 + Math.cos(a) * q * w * 0.44, y + Math.sin(a) * q * w * 0.11, w * 0.012 + r() * w * 0.012, 0, 7); g.fill(); }
    ups.forEach((u, i) => { if (u) seedling(g, x + w * (0.25 + i * 0.25), y + (i === 1 ? w * 0.05 : -w * 0.01), w * (0.4 + 0.4 * grow) * (0.85 + r() * 0.3), (r() - 0.5) * 1.4, grow); });
    g.fillStyle = b; g.beginPath(); g.moveTo(x + w * 0.02, y); g.bezierCurveTo(x + w * 0.04, y + h * 0.5, x + w * 0.1, y + h * 0.9, x + w * 0.16, y + h); g.quadraticCurveTo(x + w / 2, y + h * 1.12, x + w * 0.84, y + h); g.bezierCurveTo(x + w * 0.9, y + h * 0.9, x + w * 0.96, y + h * 0.5, x + w * 0.98, y); g.quadraticCurveTo(x + w / 2, y + w * 0.27, x + w * 0.02, y); g.fill();
    g.strokeStyle = '#8e897c'; g.lineWidth = Math.max(1, w * 0.018); g.beginPath(); g.ellipse(x + w / 2, y, w * 0.48, w * 0.135, 0, 0, 7); g.stroke();
  }
  const EARTH = { earth: '#4b3424', washed: '#a5633f', raw: '#b4552c' };
  function ups(s, soil, d) { const n = sprouted(s, soil, d), r = U.rng((s.seed + soil.length * 31) >>> 0), o = [...Array(BEANS).keys()].sort(() => r() - 0.5); return i => o.indexOf(i) < n; }
  function drawPots(cv, s, d) {
    const g = cv.getContext('2d'), W = 760, H = 520; g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, W, H);
    Object.keys(POTS).forEach((soil, k) => {
      const y = k * 172, up = ups(s, soil, d); g.fillStyle = k % 2 ? '#f1ece0' : '#faf7f0'; g.fillRect(0, y, W, 172);
      g.fillStyle = '#1d1a18'; g.font = 'bold 20px Segoe UI, Arial'; g.textAlign = 'left'; { const w = POTS[soil].split(' '), m = Math.ceil(w.length / 2); [w.slice(0, m).join(' '), w.slice(m).join(' ')].forEach((q, i) => g.fillText(q, 14, y + 118 + i * 26, 132)); }
      for (let i = 0; i < 5; i++) pot(g, 162 + i * 119, y + 102, 66, EARTH[soil], [0, 1, 2].map(j => up(i * 3 + j)), U.clamp((d - 3) / 6, 0.05, 1), i * 7 + k + 1);
    });
  }
  // the view through the window of the glovebox on the rack; redrawn when something in it has changed
  const signature = s => { const L = s.lab; return [L.soil, L.bears.stage, L.beans.stage, L.beans.stage === 1 ? Math.floor(age(s, L.beans) * 2) : 0].join(); };
  function drawChamber(g, W, H, s) {
    const L = s.lab, bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fdfefe'); bg.addColorStop(0.6, '#dfe8ea'); bg.addColorStop(0.62, '#c3ccce'); bg.addColorStop(1, '#a9b3b5'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; MSround(g, W * 0.1, H * 0.03, W * 0.8, H * 0.05, H * 0.02); g.fill();
    if (L.bears.stage > 0 && L.bears.stage < 5) {                          // a rack of three tubes
      g.fillStyle = '#6f8794'; MSround(g, W * 0.07, H * 0.62, W * 0.26, H * 0.16, H * 0.03); g.fill();
      ['#e6dcc0', '#a5633f', '#b4552c'].forEach((c, i) => { const x = W * (0.105 + i * 0.075); g.fillStyle = 'rgba(235,245,248,0.9)'; MSround(g, x, H * 0.36, W * 0.045, H * 0.36, W * 0.02); g.fill(); g.strokeStyle = '#7d8b90'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = c; MSround(g, x + 2, H * 0.55, W * 0.045 - 4, H * 0.16, W * 0.016); g.fill(); g.fillStyle = '#2a62b0'; MSround(g, x - 1, H * 0.32, W * 0.045 + 2, H * 0.06, 3); g.fill(); });
    }
    if (L.beans.stage > 0 && L.beans.stage < 4) { const d = L.beans.stage === 1 ? age(s, L.beans) : 8; Object.keys(POTS).forEach((soil, k) => { const up = ups(s, soil, d); pot(g, W * (0.4 + k * 0.19), H * 0.68, W * 0.16, EARTH[soil], [0, 1, 2].map(up), U.clamp((d - 3) / 6, 0.05, 1), k + 2); }); }
    if (L.soil) { g.fillStyle = '#d8d2c4'; MSround(g, W * 0.08, H * 0.84, W * 0.2, H * 0.13, 5); g.fill(); g.fillStyle = '#b4552c'; MSround(g, W * 0.1, H * 0.86, W * 0.16, H * 0.04, 3); g.fill(); }
  }
  function MSround(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---- the panel
  let tab = 'bears', msg = '', shot = null;
  const order = {};
  function quiz(k, id, cost) {
    const x = S().lab[k], q = Q[id], tried = x.tried[id] || [];
    if (!order[id]) order[id] = q.a.map((_, i) => i).sort(() => Math.random() - 0.5);
    return `<div class="card q-open"><b>${q.q}</b><div class="q-answers">${order[id].map(i => tried.includes(i) ? `<div class="q-wait">✗ <b>${q.a[i][0]}</b><br>${q.a[i][1]}</div>` : `<button data-lab="ans:${k}:${id}:${i}">${q.a[i][0]}</button>`).join('')}</div>${q.hint ? `<details><summary>💡 Hint</summary><p>${q.hint}</p></details>` : ''}</div>`;
  }
  const solved = id => `<div class="card q-done"><b>✓ ${Q[id].q}</b><br>${Q[id].a[0][0]}. <span class="muted">${Q[id].a[0][1]}</span></div>`;
  const when = (s, k) => { const x = s.lab[k], h = (next(k, x) - age(s, x)) * D.SOL_MIN / 60; return h > 30 ? `in about ${f(h / (D.SOL_MIN / 60), 1)} sols` : `in about ${f(Math.max(1, h))} hours`; };
  function table(k, x) {
    if (!x.counts.length) return '';
    const names = k === 'bears' ? SOILS : POTS;
    return `<table class="panel-now lab-table"><tr><th>${k === 'bears' ? `Active animals out of ${N}` : `Beans that have come up, out of ${BEANS}`}</th>${x.counts.map(c => `<th>sol ${f(c.d)}</th>`).join('')}</tr>${Object.keys(names).map(n => `<tr><td>${names[n]}</td>${x.counts.map(c => `<td><b>${c.n[n]}</b></td>`).join('')}</tr>`).join('')}</table>`;
  }
  const soilCard = s => s.lab.soil ? '' : `<div class="card"><b>First you need soil.</b> ${s.scanned.perchlorate ? '' : 'Take its spectrum first. '}The bright soil under the crust lies about 65 m south-west of the habitat, by the solar array. With the shovel (3) press E there: the soil goes straight into a sealed 5 kg box. Bring the box here; it is the one kind of soil that may come in. One box is enough for both experiments.</div>`;
  const SOURCE = {
    bears: '<p class="muted">The numbers follow an experiment made on Earth with two imitations of Martian soil (Bakermans and others, International Journal of Astrobiology, 2025). Nobody has tried it with real Martian soil. One imitation was much harsher than the other; which of the two your soil resembles is different in every new game.</p>',
    beans: '<p class="muted">The numbers follow an experiment made on Earth with an imitation of Martian soil, with and without perchlorate (Oze and others, Soil Systems, 2021). The team did not plant anything in rinsed soil: the game assumes that it behaves like their soil without perchlorate.</p>',
  };
  function bearsHTML(s) {
    const x = s.lab.bears; let h = `<h3>🐻 Can water bears live in Martian soil?</h3>`;
    if (x.stage === 0) {
      h += `<div class="card">Water bears, or tardigrades, are animals about half a millimetre long. When they dry up, they curl into a ball and almost stop living; in that state they survive frost, vacuum and strong radiation. You have a vial of dried ones, kept at −20 °C. But how do they do when they are awake, in wet Martian soil?<br><b>You need:</b> a box of soil, 2 hours, and later three short counts, on sols 0, 2 and 4 of the experiment.</div>`;
      h += s.lab.soil ? (x.ok0 ? solved('bears0') + `<button class="primary" data-lab="start:bears">Rinse a portion of soil four times, fill the tubes and wake the animals (2 h)</button>` : quiz('bears', 'bears0')) : soilCard(s);
      return h + SOURCE.bears;
    }
    if (x.stage === 1) {
      const d = age(s, x), i = x.counts.length;
      h += table('bears', x);
      if (!due(s, 'bears')) return h + `<div class="card">${i ? `The tubes stay at 15 °C, with twelve hours of light. The next count is due <b>${when(s, 'bears')}</b>.` : `The dried animals are lying in water at 15 °C. It takes them about a day to wake: the first count is due <b>${when(s, 'bears')}</b>.`} You can go on with other work.</div>` + SOURCE.bears;
      const soil = Object.keys(SOILS).find(k => x.slide[k] == null), k = Object.keys(SOILS).indexOf(soil);
      shot = { kind: 'bears', soil, sl: slide(s, soil, { i, d: x.at == null ? d : x.at }) };
      return h + `<div class="card"><b>Count ${i + 1} of 3, slide ${k + 1} of 3: ${SOILS[soil]}</b><br>There are ${N} animals. How many are active? Watch each one for a while: a tired animal may move a single leg.<canvas id="lab-view" width="1520" height="1000"></canvas>
        <div class="row lab-count"><label>Active animals: <input id="lab-n" type="number" min="0" max="${N}"></label><button class="primary" data-lab="count:bears">Write it down</button><span class="bad">${msg}</span></div></div>`;
    }
    h += table('bears', x) + solved('bears0');
    if (x.stage === 2) return h + quiz('bears', 'bears1');
    h += solved('bears1'); if (x.stage === 3) return h + quiz('bears', 'bears2');
    h += solved('bears2'); if (x.stage === 4) return h + (x.ok3 ? solved('bears3') + steril('bears') : quiz('bears', 'bears3'));
    return h + solved('bears3') + `<div class="card q-reward"><b>🎓 Experiment finished.</b> The tubes are sterilised and sealed, and your counts have gone to Earth.<br><button data-read="waterbears">Read the note</button> <button data-read="protection">Read about planetary protection</button></div>` + SOURCE.bears;
  }
  const steril = k => `<button class="primary" data-lab="end:${k}">Sterilise with steam at 121 °C, seal and store (1 h, 0.5 kWh)</button>`;
  function beansHTML(s) {
    const x = s.lab.beans; let h = `<h3>🌱 Will beans come up in Martian soil?</h3>`;
    if (x.stage === 0) {
      h += `<div class="card">Martian soil contains perchlorate, a salt that is harmful to plants. It dissolves very well in water, so perhaps it can be rinsed out. You plant ${BEANS} beans in each of three soils: raw Martian soil, rinsed Martian soil and potting soil from Earth.<br><b>You need:</b> a box of soil, ${RINSE_L} litres of water (water recovery gets most of it back), 3 hours, and later two short counts, on sols 4 and 8 of the experiment.</div>`;
      h += s.lab.soil ? (x.ok0 ? solved('beans0') + `<button class="primary" data-lab="start:beans">Rinse the soil four times and plant the beans (3 h)</button>` : quiz('beans', 'beans0')) : soilCard(s);
      return h + SOURCE.beans;
    }
    if (x.stage === 1) {
      const d = age(s, x), i = x.counts.length; h += table('beans', x);
      if (!due(s, 'beans')) { shot = { kind: 'beans', d }; return h + `<div class="card">The pots stand in light and warmth inside the glovebox. The next count is due <b>${when(s, 'beans')}</b>. You can go on with other work.<canvas id="lab-view" width="1520" height="1040"></canvas></div>` + SOURCE.beans; }
      if (x.at == null) x.at = d;
      shot = { kind: 'beans', d: x.at };
      return h + `<div class="card"><b>Count ${i + 1} of 2.</b> There are three beans in each pot. In each soil, how many have pushed their seed leaves above the ground?<canvas id="lab-view" width="1520" height="1040"></canvas>
        <div class="row lab-count">${Object.keys(POTS).map(k => `<label>${POTS[k]}: <input type="number" min="0" max="${BEANS}" data-pot="${k}"></label>`).join('')}<button class="primary" data-lab="count:beans">Write it down</button><span class="bad">${msg}</span></div></div>`;
    }
    h += table('beans', x) + solved('beans0');
    if (x.stage === 2) return h + (x.ok1 ? solved('beans1') + quiz('beans', 'beans2') : quiz('beans', 'beans1'));
    h += solved('beans1') + solved('beans2');
    if (x.stage === 3) return h + `<div class="card">The plants and the soil are waste now. Like everything that has been in the glovebox, they are sterilised before they are stored.</div>` + steril('beans');
    return h + `<div class="card q-reward"><b>🎓 Experiment finished.</b> The pots are sterilised and sealed, and your counts have gone to Earth.<br><button data-read="soilfarm">Read the note</button> <button data-read="protection">Read about planetary protection</button></div>` + SOURCE.beans;
  }
  function render() {
    const s = S(); if (!s || !el('lab-body')) return; shot = null;
    const t = (id, name) => `<button class="tab ${tab === id ? 'active' : ''}" data-lab="tab:${id}">${name}${due(s, id) ? ' ●' : ''}</button>`;
    el('lab-body').innerHTML = `<p class="muted">Both experiments are optional: they do not count towards the mission. Everything stays inside the sealed chamber; you reach in through the gloves.</p><div class="row">${t('bears', 'Water bears')}${t('beans', 'Beans')}</div>${tab === 'bears' ? bearsHTML(s) : beansHTML(s)}`;
    const cv = el('lab-view'); if (cv && shot && shot.kind === 'beans') drawPots(cv, s, shot.d); if (cv && shot && shot.kind === 'bears') loop();
  }
  let running = false;
  function loop() {
    if (running) return; running = true;
    const go = ms => { const cv = el('lab-view'), m = el('lab'); if (!cv || !shot || shot.kind !== 'bears' || !m.classList.contains('open')) { running = false; return; } drawSlide(cv, shot.sl, shot.soil, ms / 1000); requestAnimationFrame(go); };
    requestAnimationFrame(go);
  }

  function open() {
    const s = S(), i = s.carry.findIndex(box);
    if (i >= 0) { s.carry.splice(i, 1); s.lab.soil = true; MS.ui.toast('You wipe the box, pass it into the glovebox through its small airlock and open it only in there.', 'good'); }
    if (due(s, 'beans') && !due(s, 'bears')) tab = 'beans'; else if (due(s, 'bears')) tab = 'bears';
    msg = ''; MS.ui.open('lab'); render();
  }
  function finish(s, k, note) {
    const ev = []; MS.sim.unlock(s, note, ev); MS.sim.unlock(s, 'protection', ev); MS.ui.handleEvents(ev);
    const e = MS.sim.env(s), c = s.lab[k].counts;
    s.inbox.unshift({ sol: s.sol, min: Math.round(s.minute), from: 'Life science team', delay: e.delayMin, unread: true,
      text: k === 'bears' ? `Your counts have arrived: ${c.map(q => q.n.raw).join(', ')} active animals in raw soil, ${c.map(q => q.n.washed).join(', ')} in rinsed soil. That agrees with what we saw in imitation soil on Earth, and now we know it for one place on Mars. Thank you for keeping the tubes sealed.`
        : `Your counts have arrived: no bean in raw soil, ${c[c.length - 1].n.washed} of ${BEANS} in rinsed soil. So rinsing is worth the water. Please do not eat the plants: we do not know yet what they have taken up.` });
  }
  function act(cmd) {
    const s = S(), [c, k, id, ai] = cmd.split(':'), x = s.lab[k]; msg = '';
    if (c === 'tab') { tab = k; render(); return; }
    if (MS.act.busy()) { MS.ui.toast('One thing at a time: wait until the work is done.'); return; }
    if (c === 'ans') {
      const i = +ai, fin = id.slice(-1); (x.tried[id] = x.tried[id] || []);
      if (i !== 0) { x.tried[id].push(i); MS.act.wait(2); render(); return; }
      if (fin === '0') x.ok0 = true; else if (id === 'bears3') x.ok3 = true; else if (id === 'beans1') x.ok1 = true; else x.stage++;
      MS.act.wait(2);
    } else if (c === 'start' && x.stage === 0 && x.ok0 && s.lab.soil) {
      const min = k === 'bears' ? 120 : 180, lost = RINSE_L * (1 - MS.sim.P.RECYCLE);
      if (k === 'beans') { if (s.base.water < RINSE_L + 20) { MS.ui.toast('There is too little water in the tank for this.', 'warn'); return; } s.base.water -= lost; }
      x.stage = 1; x.t0 = now(s) + min + (k === 'bears' ? 24 * 60 : 0);
      MS.act.work(min, k === 'bears' ? 'Rinsed the soil, filled the tubes and put the dried animals in water' : 'Rinsed the soil and planted 45 beans');
    } else if (c === 'count' && due(s, k)) {
      if (k === 'bears') {
        const n = parseInt(el('lab-n').value, 10); if (isNaN(n)) return;
        if (x.at == null) x.at = age(s, x);
        if (Math.abs(n - shot.sl.on) > 1) { msg = 'That does not agree with the slide. Watch the animals longer and count again.'; el('lab-n').value = ''; el('lab-n').parentNode.parentNode.querySelector('.bad').textContent = msg; return; }
        x.slide[shot.soil] = shot.sl.on;                        // one more or one less is within the error of counting; the exact number is written down
        if (Object.keys(x.slide).length === 3) { x.counts.push({ d: x.at, n: x.slide }); x.slide = {}; x.at = null; }
      } else {
        const inp = [...document.querySelectorAll('#lab [data-pot]')], n = {}; if (inp.some(q => q.value === '')) { inp[0].closest('.row').querySelector('.bad').textContent = 'Fill in all three numbers.'; return; }
        const wrong = inp.filter(q => { n[q.dataset.pot] = sprouted(s, q.dataset.pot, x.at); return Math.abs(+q.value - n[q.dataset.pot]) > 1; });
        if (wrong.length) { inp[0].closest('.row').querySelector('.bad').textContent = `Count again: ${wrong.map(q => POTS[q.dataset.pot]).join(', ')}.`; return; }
        x.counts.push({ d: x.at, n }); x.at = null;
      }
      if (x.counts.length === DAYS[k].length) x.stage = 2;
      MS.act.wait(k === 'bears' ? 4 : 3);
    } else if (c === 'end' && x.stage === (k === 'bears' ? 4 : 3)) {
      if (s.base.battery < 1) { MS.ui.toast('The base battery is too low for the steriliser. Try again when it has charged.', 'warn'); return; }
      s.base.battery -= 0.5; x.stage++; finish(s, k, k === 'bears' ? 'waterbears' : 'soilfarm');
      MS.act.work(60, 'Sterilised and sealed the waste of the experiment');
    }
    render(); MS.state.save();
  }
  document.addEventListener('click', ev => { if (!ev.target.closest) return;
    if (ev.target.closest('#lab [data-read]')) { MS.ui.openConsole('notes'); return; }            // js/ui.js then picks the note
    const b = ev.target.closest('[data-lab]'); if (b) act(b.dataset.lab);
  });
  document.addEventListener('keydown', ev => { if (!ev.target.closest || !ev.target.closest('#lab input')) return; if (ev.key === 'Enter') act(ev.target.id === 'lab-n' ? 'count:bears' : 'count:beans'); if (ev.key === 'Escape') MS.ui.closeModal('lab'); });

  // the open panel follows the clock, but is drawn again only when something in it changes (you may be typing a number)
  let seen = '';
  function refresh() {
    const s = S(), m = el('lab'); if (!s || !m || !m.classList.contains('open')) return;
    const x = s.lab[tab], k = [tab, x.stage, x.counts.length, due(s, tab), x.stage === 1 && !due(s, tab) ? when(s, tab) : ''].join();
    if (k !== seen) { seen = k; render(); }
  }
  // a line on the screen when a count falls due (called by the simulation)
  function tick(s) {
    for (const k of ['bears', 'beans']) { const x = s.lab && s.lab[k]; if (x && due(s, k) && x.told <= x.counts.length) { x.told = x.counts.length + 1; if (MS.ui && MS.ui.toast) MS.ui.toast(`Glovebox: ${k === 'bears' ? 'the water bears are' : 'the beans are'} ready to be counted (laboratory, E).`); } }
  }
  function status(s) {
    const one = k => { const x = s.lab[k], end = k === 'bears' ? 5 : 4; return x.stage === 0 ? 'not started' : x.stage === end ? 'finished' : x.stage > 1 ? 'counted; the questions are still open' : due(s, k) ? 'a count is due' : `running, next count ${when(s, k)}`; };
    return [['Water bears', one('bears')], ['Beans', one('beans')], ['Box of Martian soil', s.lab.soil ? 'in the glovebox' : boxOut(s) ? 'on its way: bring it here' : 'not collected yet']];
  }
  const done = (s, k) => s.lab[k].stage === (k === 'bears' ? 5 : 4);
  return { initial, open, render, refresh, act, tick, status, due, done, wantsSoil, carried, active, sprouted, slide, harsh, drawChamber, drawSlide, drawPots, signature, Q, SOILS, POTS, N, BEANS };
})();
