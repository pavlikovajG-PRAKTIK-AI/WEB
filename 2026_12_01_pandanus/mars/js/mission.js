/* Mesa Station — the first days: one clear task at a time (decision of 22 Dec 2026).
   Phase 1 leads the player through what really threatens the base first: energy. Each task says what to do now
   (with an arrow and a distance), why it comes first, and shows a worked example with the live numbers of the game
   and the quantities and units it uses. Tasks are ticked off from the game state, in any order; nothing is locked.
   After phase 1 the card on the screen shows the most urgent option of the F1 decision sheet. */
window.MS = window.MS || {};

MS.mission = (function () {
  const U = MS.util, D = MS.data, f = (v, d) => U.f(v, d);
  const st = s => s.mission || (s.mission = { phase: 1, done: {}, ask: null });
  const active = s => !!s && !s.over && st(s).phase === 1;
  const hourOf = s => s.minute / D.SOL_MIN * 24;
  const meal = s => Math.round(s.base.ration / 3);               // kcal in one standard meal
  const fed = s => !!st(s).ate || s.vit.food >= 90;
  const dirt = s => s.base.dust.slice(0, s.base.rows).reduce((a, x) => a + x, 0) / Math.max(1, s.base.rows);

  // ---- quantities used in the worked examples: symbol, name, unit, one plain sentence
  const Q = {
    P: ['P', 'power', 'watt, W; 1,000 W = 1 kilowatt, kW', 'how fast energy is used or produced'],
    E: ['E', 'energy', 'kilowatt-hour, kWh', 'power multiplied by time: a 1 kW device running for 1 hour uses 1 kWh'],
    t: ['t', 'time', 'hour, h', 'how long something runs or lasts'],
    G: ['G', 'irradiance', 'watts per square metre, W/m²', 'the power of the sunlight falling on each square metre'],
    dust: ['dust', 'dust coverage', 'no unit, or %', 'the share of the sunlight blocked by dust'],
    A: ['A', 'area', 'square metre, m²', 'the size of the surface'],
    eta: ['η (eta)', 'efficiency', 'no unit, or %', 'the share of the sunlight that the panel turns into electricity'],
    p: ['p', 'pressure', 'kilopascal, kPa', 'the force of a gas on each square metre; 1 kPa is 1,000 N on 1 m²'],
    m: ['m', 'mass', 'kilogram, kg', 'how much matter there is; the same on Earth and on Mars'],
    g: ['g', 'gravitational field strength', 'newtons per kilogram, N/kg (the same as m/s²)', 'how strongly gravity pulls on each kilogram'],
    W: ['W', 'weight', 'newton, N', 'the force of gravity on a mass'],
    rate: ['–', 'rate of use', 'kilograms per sol, or kilograms per hour', 'how much is used up in each unit of time'],
    sol: ['sol', 'Martian day', '24 h 39 min 35 s', 'the time from one Martian noon to the next'],
  };

  // ---- the energy budget of one night, with the present panels, dust and thermostat
  let nightMemo = { k: '', v: null };
  function night(s) {
    const b = s.base, P = MS.sim.P, k = [s.sol, b.rows, f(dirt(s), 2), b.setT, b.gh.active && s.sw.gh, s.sw.reactor && MS.sim.reactorReady(s), f(s.weather.tau, 1)].join('|');
    if (nightMemo.k === k) return nightMemo.v;
    const ua = MS.sim.habUA(s), step = 20; let hours = 0, short = 0, load = 0;
    for (let m = 0; m < D.SOL_MIN; m += step) {
      const e = MS.sim.env(Object.assign({}, s, { minute: m }));
      const heat = Math.max(0, ua * (b.setT - e.tOut) / 1000 - P.LIFE_KW - 0.1);
      const gh = b.gh.active && s.sw.gh ? U.clamp(((e.sinEl > 0 ? P.GH_UA_DAY : P.GH_UA_NIGHT) * (20 - e.tOut) - e.horiz * P.GH_AREA * P.GH_GLAZE * 0.8) / 1000, 0, P.GH_MAX) : 0;      // the greenhouse, once the algae grow
      const use = P.LIFE_KW + heat + gh + P.HOLD_KW, gen = e.panelG * 10 * P.PANEL_EFF * (1 - dirt(s)) * b.rows / 1000 + (s.sw.reactor && MS.sim.reactorReady(s) ? P.REACTOR_KW : 0);
      if (gen < use) { hours += step / 60; short += (use - gen) * step / 60; load += use * step / 60; }
    }
    const v = { hours, kwh: short, kw: short / Math.max(0.1, hours), load: load / Math.max(0.1, hours) };
    nightMemo = { k, v }; return v;
  }
  // the reserve (a multiple of 10 %) that covers one night
  const reserveFor = s => Math.min(0.9, Math.ceil(night(s).kwh / s.base.batCap * 10) / 10);

  function stores(s) {
    const b = s.base, P = MS.sim.P, n = night(s), wRate = (P.WATER_SOL + 2.1) * (1 - P.RECYCLE) + 0.5;     // the losses of recycling, and what a few hours in the suit take
    const kw = Math.round((n.kw + P.ELEC_KW) * 10) / 10;
    return { n, air: b.o2gas / P.O2_SOL, wRate, water: b.water / wRate, food: b.food / b.ration,
      kw, hrs: b.battery / kw };
  }

  // ---- how to get there: the next move on the way out, or on the way in
  const IN = { console: { x: 0, z: -4.3 }, bunk: { x: -4.3, z: -1 }, galley: { x: 4.3, z: -1 }, rack: { x: -2.9, z: 4.1 }, panel: { x: 0.8, z: 7.4 }, outer: { x: 0, z: 9 }, inner: { x: 0, z: 3 } };
  const place = id => D.places.find(p => p.id === id);
  function goOut(s) {
    const e = MS.sim.env(s);
    if (e.sinEl < 0.05 && s.player.inHab) return s.player.suit ? { t: 'It is too dark to work outside. Take off the suit at the rack: E.', at: IN.rack } : { t: 'It is too dark to work outside. Sleep until morning: bunk, E.', at: IN.bunk };
    if (!s.player.suit) return { t: 'Put on the suit: suit rack, E.', at: IN.rack };
    if (s.airlock !== 'mars') return { t: 'Step into the airlock and press E on the panel on the left.', at: IN.panel };
    return { t: 'Walk out through the open outer door.', at: IN.outer };
  }
  function goIn(s) {
    if (!s.player.indoor) return { t: `${MS.items.staysOut(s).length ? 'Put down what you carry (B → ⬇ Drop): you can go in only with an empty backpack. Then walk' : 'Walk'} to the airlock: E.`, at: D.AIRLOCK };
    if (s.airlock === 'mars') return { t: 'Press E on the airlock panel and wait until the inner door opens.', at: IN.panel };
    return s.player.suit ? { t: 'Take off the suit: suit rack, E.', at: IN.rack } : null;
  }
  const inside = (s, step) => goIn(s) || step;
  const outside = (s, step) => {
    if (s.player.indoor) return goOut(s);
    const e = MS.sim.env(s);
    if (e.sinEl < 0.06 && e.hour > 12) return { t: 'It is getting dark. Go back in: airlock, E. Finish this tomorrow.', at: D.AIRLOCK };
    if (s.suit.o2 / 0.086 < 1.5) return { t: 'Suit oxygen is low. Go back in and hang the suit on the rack to refill it.', at: D.AIRLOCK };
    return step;
  };
  const eq = t => `<div class="eq">${t}</div>`;

  const tasks = [
    { id: 'stores', icon: '🔎', title: 'Find out what runs out first',
      why: 'You cannot do everything at once. The supply that runs out first is the one to deal with first.',
      now: () => ({ t: 'Press F1, compare your supplies and answer the question.' }),
      done: s => !!st(s).done.stores || !s.sw.elec,
      ask: true,
      ex: s => { const x = stores(s), b = s.base; return { f: 'time left = amount ÷ rate of use', use: ['rate', 't', 'P', 'E', 'sol'], lines: [
        `Oxygen: ${f(b.o2gas)} kg ÷ ${f(MS.sim.P.O2_SOL, 2)} kg per sol ≈ <b>${f(x.air)} sols</b>`,
        `Water: ${f(b.water)} kg ÷ about ${f(x.wRate, 1)} kg per sol lost (the recycler returns the rest; the electrolyser stops at ${f(b.reserve)} kg) ≈ <b>${f(x.water)} sols</b>`,
        `Food: ${Math.round(b.food).toLocaleString('en-GB')} kcal ÷ ${b.ration.toLocaleString('en-GB')} kcal per sol = <b>${f(x.food)} sols</b>`,
        `Energy: the battery holds ${f(b.battery)} kWh. In the dark the base draws about ${f(x.kw, 1)} kW with the electrolyser on: ${f(b.battery)} kWh ÷ ${f(x.kw, 1)} kW ≈ <b>${f(x.hrs)} hours</b>. (The electrolyser stops when the battery is down to ${f((b.keep ?? 0.3) * 100)} %, so the last part lasts a little longer.)`] }; } },

    { id: 'elec', icon: '🔌', title: 'Switch off the electrolyser',
      why: 'It splits water into oxygen and hydrogen, which are used to make the propellant. That can wait: you have a year. It draws more power than all the systems that keep you alive at night put together, and it drains the battery before the night begins.',
      now: s => s.player.inHab ? { t: 'Go to the console, press E, then Power → Electrolyser: OFF.', at: IN.console } : { t: 'Press H, then Power → Electrolyser: OFF.' },
      done: s => !s.sw.elec,
      ex: s => { const n = night(s), P = MS.sim.P; return { f: 'E = P · t', use: ['E', 'P', 't'], lines: [
        `The electrolyser: P = ${f(P.ELEC_KW)} kW. In t = 5 h it uses E = ${f(P.ELEC_KW)} kW × 5 h = <b>${f(P.ELEC_KW * 5)} kWh</b>.`,
        `The battery now holds ${f(s.base.battery)} kWh. One night takes about ${f(n.kwh)} kWh out of it, even without the electrolyser.`] }; } },

    { id: 'drink', icon: '💧', title: 'Have breakfast',
      why: 'You have just woken up, hungry and thirsty. Eat and drink before you go out: in the suit you lose water more than twice as fast as inside. The suit carries 1.9 litres of water, but only 400 kcal of liquid food.',
      note: s => `One meal: <b>${f(meal(s))} kcal</b><br>Ration for a sol: ${f(s.base.ration)} kcal, three meals<br>Work outside: about 254 kcal an hour<br>Food in the suit: ${f(MS.sim.P.SUIT_FOOD)} kcal`,
      now: s => inside(s, { t: fed(s) ? 'Now have a drink: galley, E.' : 'Go to the galley and press E.', at: IN.galley }),
      done: s => fed(s) && (!!st(s).drank || s.vit.drink >= 85),            // one meal and one drink, however hungry you were
      ex: s => ({ f: 'amount = rate × time', use: ['rate', 't'], lines: [
        `One standard meal: ${f(s.base.ration)} kcal ÷ 3 ≈ <b>${f(meal(s))} kcal</b>. It covers ${f(meal(s))} ÷ 254 ≈ <b>${f(meal(s) / 254, 1)} hours</b> of work outside, or about ${f(meal(s) / 100)} hours inside (100 kcal an hour).`,
        'When you work outside, you need about 0.24 litres of water an hour.', 'In 8 hours, the longest walk outside: 0.24 L/h × 8 h = <b>1.92 L</b>, the whole drink bag.', 'You burn about 254 kcal an hour: 254 kcal/h × 8 h ≈ <b>2,030 kcal</b>. The pouches in the suit give 400 kcal, so the rest must come from meals.'] }) },

    { id: 'out', icon: '🧑‍🚀', title: 'Put on the suit and go outside',
      why: 'The solar panels are outside, and they are covered with dust. The air on Mars is far too thin to breathe and is almost all carbon dioxide, so the suit carries its own oxygen.',
      now: s => goOut(s),
      done: s => !s.player.indoor,
      ex: s => { const e = MS.sim.env(s); return { f: 'time left = amount ÷ rate of use', use: ['p', 'm', 'rate', 't'], lines: [
        `Pressure inside: ${f(s.base.habP)} kPa. Outside: ${f(e.pres, 2)} kPa, about one hundredth of that.`,
        `Oxygen in the suit: ${f(s.suit.o2, 2)} kg. You use about 0.086 kg an hour: ${f(s.suit.o2, 2)} kg ÷ 0.086 kg/h ≈ <b>${f(s.suit.o2 / 0.086, 1)} hours</b>.`] }; } },

    { id: 'brush', icon: '🧹', title: 'Brush the dust off the solar panels',
      why: 'The panels are your only source of electricity. Dust blocks part of the sunlight.',
      now: s => { const rows = D.panelRows.slice(0, s.base.rows).map((r, i) => ({ r, i })).filter(o => s.base.dust[o.i] >= 0.05), p = s.player;
        rows.sort((a, b) => Math.hypot(a.r.x - p.x, a.r.z - p.z) - Math.hypot(b.r.x - p.x, b.r.z - p.z));
        const n = rows[0]; return outside(s, { t: `Dust brush in hand (key 2), then E on row ${n ? n.i + 1 : 1}. Rows still dusty: ${rows.length}.`, at: n && n.r }); },
      done: s => Math.max(...s.base.dust.slice(0, 6)) < 0.05,
      ex: s => { const e = MS.sim.env(s), P = MS.sim.P, G = Math.max(50, Math.round(e.panelG / 10) * 10), d = Math.round(Math.max(0.05, dirt(s)) * 100) / 100, c = G * 10 * P.PANEL_EFF; return { f: 'P = G · A · η · (1 − dust)', use: ['P', 'G', 'A', 'eta', 'dust'], lines: [
        `One row: A = 10 m², η = ${f(P.PANEL_EFF * 100)} % = ${f(P.PANEL_EFF, 2)}. Sunlight: G = ${f(G)} W/m².`,
        `Clean: ${f(G)} × 10 × ${f(P.PANEL_EFF, 2)} = <b>${f(c)} W</b>.`,
        `With ${f(d * 100)} % dust: ${f(c)} W × (1 − ${f(d, 2)}) = <b>${f(c * (1 - d))} W</b>.`] }; } },

    { id: 'night', icon: '🌙', title: 'Get through the first night',
      why: 'After sunset the panels give nothing. The battery alone runs the air supply and the heating until morning.',
      now: s => inside(s, s.vit.drink < 70 || s.vit.food < 65 ? { t: 'Eat and drink first, or thirst will wake you: galley, E.', at: IN.galley } : { t: hourOf(s) > 7 && hourOf(s) < 17 ? 'The work outside is done for today. Rest until evening and sleep: bunk, E.' : 'Sleep until morning: bunk, E.', at: IN.bunk }),
      done: s => s.sol >= 2 && (hourOf(s) >= 5 || s.sol > 2),
      ex: s => { const n = night(s), kw = Math.round(n.kw * 10) / 10, h = Math.round(n.hours); return { f: 'E = P · t', use: ['E', 'P', 't'], lines: [
        `For about ${f(h)} hours of each sol the panels give less than the base needs. During those hours they fall short by ${f(kw, 1)} kW on average.`,
        `The battery must supply E = ${f(kw, 1)} kW × ${f(h)} h ≈ <b>${f(kw * h)} kWh</b>.`,
        `Now it holds ${f(s.base.battery)} kWh.`] }; } },

    { id: 'panels', icon: '☀️', title: 'Install two more rows of panels',
      why: 'With six rows the base only just gets by. The spare crates are in the wreck of your cargo lander.',
      now: s => { const have = s.carry.filter(i => i.type === 'part' && i.part === 'panel').length, need = Math.max(0, 8 - s.base.rows), next = D.panelRows[Math.min(9, s.base.rows)];
        return outside(s, have >= Math.min(need, 2) || (have && !s.lander.panel) ? { t: `Wrench in hand (key 5), then E on the empty frame of row ${s.base.rows + 1}.`, at: next }
          : { t: `Walk to the wreck, press E and take ${need > 1 ? 'two panel crates' : 'a panel crate'}.`, at: place('lander') }); },
      done: s => s.base.rows >= 8 || (!s.lander.panel && !s.carry.some(i => i.part === 'panel') && !s.ground.some(i => i && i.part === 'panel') && !s.rover.cargo.some(i => i.part === 'panel')),
      ex: () => { const kg = D.parts.panel.kg * 2; return { f: 'W = m · g', use: ['W', 'm', 'g'], lines: [
        `Two crates: m = ${f(kg)} kg.`, `On Mars: W = ${f(kg)} kg × ${f(D.G, 2)} N/kg ≈ <b>${f(kg * D.G)} N</b>.`, `On Earth: W = ${f(kg)} kg × ${f(D.G_EARTH, 2)} N/kg ≈ <b>${f(kg * D.G_EARTH)} N</b>.`,
        'The crates are light to lift here, but just as hard to start and stop: their mass has not changed.'] }; } },

    { id: 'reserve', icon: '🔋', title: 'Set a night reserve and restart production',
      why: 'The electrolyser can run again, but only on energy you can spare. The night reserve is the charge it must never touch.',
      now: s => { const w = Math.round(reserveFor(s) * 100); return { t: (s.base.keep < reserveFor(s) - 1e-6 ? `Console → Power: raise the night reserve to ${w} %.` : 'Console → Power → Electrolyser: ON.'), at: s.player.inHab ? IN.console : null }; },
      done: s => s.sw.elec && s.base.keep >= reserveFor(s) - 1e-6 && !!st(s).done.elec,
      ex: s => { const n = night(s), c = s.base.batCap; return { f: 'share = part ÷ whole', use: ['E'], lines: [
        `One night takes about ${f(n.kwh)} kWh out of the battery; a full battery holds ${f(c)} kWh.`, `${f(n.kwh)} ÷ ${f(c)} ≈ ${f(Math.round(n.kwh) / c, 2)} = <b>${f(Math.round(n.kwh) / c * 100)} %</b>.`,
        `Round up to the next step, to be on the safe side: <b>${f(reserveFor(s) * 100)} %</b>.`] }; } },
  ];
  // the order in which they are shown: breakfast, think, act inside, then outside, then the night
  const ORDER = ['drink', 'stores', 'elec', 'out', 'brush', 'panels', 'night', 'reserve'], EARLY = ['drink', 'stores'];
  tasks.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  const byId = Object.fromEntries(tasks.map(t => [t.id, t]));
  const NOTES = ['energy', 'solar', 'dust', 'pressure', 'airlock', 'heat', 'weight', 'body', 'temperature', 'sky', 'storm', 'radiation'];

  const current = s => active(s) ? tasks.find(t => !st(s).done[t.id]) || null : null;
  // tick off what is done; tasks after the current one count too, if the player does them early
  function check(s) {
    if (!active(s)) return;
    const M = st(s);
    for (const t of tasks) {
      if (M.done[t.id]) continue;
      const cur = current(s);
      if (t.id === 'reserve' && cur !== t) continue;
      if (t.done(s)) { M.done[t.id] = true; MS.ui.toast(`✓ Done: ${t.title}`, 'good'); }
    }
    if (tasks.every(t => M.done[t.id])) {
      M.phase = 2;
      MS.ui.toast('The base is safe: the power balance holds. From now on the card shows what is most useful next.', 'good');
    }
  }

  const ANSWERS = [
    ['energy', 'Energy'], ['air', 'Oxygen'], ['water', 'Water'], ['food', 'Food']];
  function answer(s, id) {
    const M = st(s), x = stores(s); M.ask = id;
    if (id === 'energy') { M.done.stores = true; M.ask = null; MS.ui.toast('Right: the battery lasts hours, everything else lasts weeks or months. Power comes first.', 'good'); }
    return x;
  }
  const WHY = {
    air: x => `The oxygen tank lasts about ${f(x.air)} sols. Look for the supply that is measured in hours.`,
    water: x => `The water in the tank lasts about ${f(x.water)} sols. Look for the supply that is measured in hours.`,
    food: x => `The food lasts about ${f(x.food)} sols. Look for the supply that is measured in hours.`,
  };

  // ---- display
  function arrow(s, at) {
    if (!at) return '';
    const dx = at.x - s.player.x, dz = at.z - s.player.z, d = Math.hypot(dx, dz);
    // forward is (−sin yaw, −cos yaw); the arrow turns clockwise with the bearing to the right
    const fx = -Math.sin(s.player.yaw), fz = -Math.cos(s.player.yaw), a = Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz);
    return `<span class="mc-dir"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${Math.round(U.deg(a))}deg)"><path d="M12 2 Q17 9 20 13 Q15 12 14.6 12 L14.6 21 Q12 22 9.4 21 L9.4 12 Q9 12 4 13 Q7 9 12 2 Z"/></svg> ${f(d)} m</span>`;
  }
  function urgent() { const o = MS.ui.adviceOptions()[0]; return o && o.pri >= 75 ? o : null; }
  function cardHTML(s) {
    if (s.over) return '';
    const u = urgent(), t = current(s);
    if (u && !(t && EARLY.includes(t.id))) return `<span class="mc-head bad">Urgent</span><b>${u.icon} ${u.title}</b><span>${u.how}</span><span class="mc-more">F1: more</span>`;
    if (t) {
      const n = t.now(s), i = tasks.indexOf(t) + 1;
      return `<span class="mc-head">First days · task ${i} of ${tasks.length}</span><b>${t.icon} ${t.title}</b><span>${n.t}</span>${t.note ? `<span class="mc-note">${t.note(s)}</span>` : ''}<span class="mc-foot">${arrow(s, n.at)}<span class="mc-more">F1: why and how</span></span>`;
    }
    const o = MS.ui.adviceOptions()[0];
    return o ? `<span class="mc-head">Next</span><b>${o.icon} ${o.title}</b><span>${o.how}</span><span class="mc-more">F1: more options</span>` : '';
  }
  function exampleHTML(t, s) {
    const x = t.ex(s);
    return `<div class="card ms-ex"><b>🧮 Worked example</b> <span class="muted">with the numbers of your base</span><br>${eq(x.f)}<ul>${x.lines.map(l => `<li>${l}</li>`).join('')}</ul>
      <table class="ms-q"><tr><th>Symbol</th><th>Quantity</th><th>Unit</th><th>What it means</th></tr>${x.use.map(k => `<tr><td><b>${MS.handbook.term(k, Q[k][0] === '–' ? 'rate' : Q[k][0])}</b></td><td>${Q[k][1]}</td><td>${Q[k][2]}</td><td>${Q[k][3]}</td></tr>`).join('')}</table></div>`;
  }
  // the top of the F1 sheet during phase 1
  function html(s) {
    const M = st(s), t = current(s); if (!t) return '';
    const n = t.now(s), u = urgent();
    let h = u && !EARLY.includes(t.id) ? `<div class="g-step now ms-urgent"><span class="g-mark">!</span><div><b>${u.icon} First: ${u.title}</b><div>🛠️ ${u.how}</div></div></div>` : '';
    h += `<h3>First days: stay alive · task ${tasks.indexOf(t) + 1} of ${tasks.length}</h3><div class="ms-task"><div class="adv-title">${t.icon} ${t.title}</div><p><b>Why now:</b> ${t.why}</p>
      ${t.ask ? '' : `<div class="g-do"><b>Do this now:</b> ${n.t} ${arrow(s, n.at)}</div>`}</div>`;
    if (t.ask) h += `<div class="card q-open"><b>Which supply runs out first?</b> <span class="muted">Compare the four results below.</span><div class="q-answers ms-ans">${ANSWERS.map(([id, name]) => `<button data-mq="${id}">${name}</button>`).join('')}</div>${M.ask && WHY[M.ask] ? `<div class="fault-fb bad">✗ ${WHY[M.ask](stores(s))}</div>` : ''}</div>`;
    h += exampleHTML(t, s);
    h += `<ol class="ms-list">${tasks.map(x => `<li class="${M.done[x.id] ? 'ok' : x === t ? 'cur' : ''}">${M.done[x.id] ? '✓ ' : ''}${x.title}</li>`).join('')}</ol>`;
    return h;
  }

  return { tasks, byId, active, current, check, answer, cardHTML, html, night, reserveFor, stores, NOTES, st };
})();
