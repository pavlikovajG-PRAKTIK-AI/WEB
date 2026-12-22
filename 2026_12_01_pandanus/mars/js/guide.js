/* Mesa Station — F1 decision trees: for each activity, the checks in the order they matter.
   Each check is answered from the live game state: met checks are ticked, the first unmet one says what to do,
   how and why; the checks after it are shown as what comes next. A check with `when` only applies in that case
   (the branches of the tree); a check with `tip` does not block, it only says what would make the work easier. */
window.MS = window.MS || {};

MS.guide = (function () {
  const U = MS.util, D = MS.data, f = (v, d) => U.f(v, d);
  const place = id => D.places.find(p => p.id === id);
  const dist = (s, id) => { const p = place(id); return Math.round(Math.hypot(p.x - s.player.x, p.z - s.player.z)); };
  const far = (s, id) => `${dist(s, id)} m from you`;
  const o2h = s => s.suit.o2 / 0.086;
  const out = s => !s.player.inHab;
  const dirt = s => s.base.dust.slice(0, s.base.rows).reduce((a, x) => a + x, 0) / Math.max(1, s.base.rows);
  const reactorOn = s => s.sw.reactor && MS.sim.reactorReady(s);
  const sunDeg = e => U.deg(Math.asin(U.clamp(e.sinEl, -1, 1)));
  const keepOf = s => s.base.keep ?? 0.3, keepPc = s => `${f(keepOf(s) * 100)} %`;
  const prodOff = s => !s.sw.elec && !s.sw.ext;           // what “save electricity” asks for: once done, the check is met
  const spare = (s, e) => reactorOn(s) || (e.sinEl > 0.1 && s.base.battery > s.base.batCap * keepOf(s));
  const carrying = (s, types) => s.carry.some(it => types.includes(it.type));
  const hasPart = (s, p) => s.carry.some(it => it.type === 'part' && it.part === p);
  const TOOL = { brush: 'key 2', shovel: 'key 3', hammer: 'key 4', wrench: 'key 5' };
  // how to fetch a part from the wreck and fit it
  const fetchPart = (s, p, where) => hasPart(s, p)
    ? `You are carrying it. ${where}: take the wrench (${TOOL.wrench}) and press E.`
    : !s.lander[p] && MS.items.where(s, p) ? `You have already taken it from the wreck (${MS.items.where(s, p)}). Carry it over. ${where}: wrench (${TOOL.wrench}), E.`
    : `Walk or drive to the wreck (${far(s, 'lander')}), E → take the ${D.parts[p].name} (${D.parts[p].kg} kg). ${where}: wrench (${TOOL.wrench}), E.`;

  const activities = [
    {
      id: 'eva', icon: '🧑‍🚀', title: 'Go outside safely',
      why: 'Every walk outside costs suit oxygen, battery, water and radiation dose. Check these before you leave.',
      steps: [
        { q: 'Is the Sun up?', when: s => !out(s), ok: (s, e) => e.sinEl >= 0.02, yes: (s, e) => `Yes, ${f(sunDeg(e))}° above the horizon.`,
          act: 'Wait for sunrise', how: 'Take the suit off and sleep at the bunk (E, or R). You wake at about 06:30.', why: (s, e) => `Mission rule: no work outside at night. It is ${f(e.tOut)} °C; the suit heaters would drain the battery.` },
        { q: 'Have you eaten and drunk?', when: s => !out(s), ok: s => (s.vit.food ?? 75) >= 65 && (s.vit.drink ?? 70) >= 45, yes: s => `Food ${f(s.vit.food ?? 75)} %, drink ${f(s.vit.drink ?? 70)} %.`,
          act: 'Eat and drink first', how: 'Without the suit: walk to the galley and press E.', why: 'When you work outside, you need about 0.24 L of water and 254 kcal an hour. The suit carries 1.9 L of water, enough for 8 hours, but only 400 kcal of food.' },
        { q: 'Are you rested?', when: s => !out(s), ok: s => s.vit.fatigue <= 85, yes: s => `Fatigue ${f(s.vit.fatigue)} %.`,
          act: 'Sleep first', how: 'Bunk, E (without the suit).', why: 'Above 85 % fatigue you walk at only 60 % of your pace.' },
        { q: 'Is your suit on?', when: s => !out(s), ok: s => s.player.suit, yes: 'Yes.',
          act: 'Put on the suit', how: 'Suit rack by the airlock: E (15 minutes).', why: 'The airlock goes down to Mars pressure, less than 1 kPa: you cannot breathe or keep warm without the suit.' },
        { q: 'Is the suit oxygen full enough?', when: s => !out(s), ok: s => o2h(s) >= 5, yes: s => `${f(o2h(s), 1)} hours of oxygen.`,
          act: 'Refill the suit oxygen', how: 'Take the suit off at the rack (E) and put it on again: taking it off refills the oxygen, the drink bag and the food pouches from the base stores.', why: s => `Only ${f(o2h(s), 1)} h left; you need the way there, the work and the way back.` },
        { q: 'Is the suit battery charged?', when: s => !out(s), ok: s => s.suit.bat >= 2, yes: s => `${f(s.suit.bat, 1)} of 4 kWh.`,
          act: 'Let the suit charge', how: 'Stay in the habitat a while: the suit charges at 0.4 kW.', why: 'The battery runs the suit fans, pumps, radio and heaters.' },
        { q: 'Is the airlock pumped down?', when: s => !out(s), ok: s => s.airlock === 'mars', yes: 'Yes, the outer door opens.',
          act: 'Cycle the airlock', how: 'Step into the airlock, then E on the panel on the left (10 minutes).', why: 'pV = nRT: the pump recovers 90 % of the airlock air; the rest is lost to Mars at every cycle.' },
        { q: 'Are you outside?', ok: s => out(s), yes: 'Yes.', act: 'Walk out', how: 'Walk through the open outer door.' },
        { q: 'Do you have the oxygen to get back?', when: s => out(s), ok: s => o2h(s) >= 1 + dist(s, 'airlock') / 3.4 / 3600 * 2, yes: s => `${f(o2h(s), 1)} h left, the airlock is ${far(s, 'airlock')}.`,
          act: 'Head back now', how: s => `Walk to the airlock (${far(s, 'airlock')}) and press E; put bags and rocks down outside first.`, why: 'Keep at least an hour of oxygen in hand for the unexpected.' },
        { q: 'Is the Sun still up?', when: s => out(s), ok: (s, e) => e.sinEl > 0.06 || e.hour < 12, yes: 'Yes.',
          act: 'Go in before dark', how: 'Airlock, E.', why: 'Mission rule: no work outside at night.' },
      ],
    },
    {
      id: 'fuel', icon: '⛽', title: 'Make propellant',
      why: 'Meridian-2 needs 700 kg of liquid methane and 2,520 kg of liquid oxygen for its ascent. The chain: water → electrolysis (hydrogen + oxygen) → Sabatier reaction (hydrogen + CO₂ → methane + water) → liquefier.',
      goal: s => `Liquid methane ${f(s.base.lch4)} / ${D.TARGET_CH4} kg · liquid oxygen ${f(s.base.lox)} / ${D.TARGET_LOX} kg`,
      steps: [
        { q: 'Is the Sabatier catalyst installed?', ok: s => s.plant.catalyst, yes: 'Yes.',
          act: 'Fit the catalyst cartridge', how: s => fetchPart(s, 'catalyst', 'Sabatier reactor at the base'), why: 'Without the catalyst, hydrogen and CO₂ do not react to form methane.' },
        { q: 'Is there water above the reserve?', ok: s => s.base.water > s.base.reserve + 20, yes: s => `${f(s.base.water)} kg, ${f(s.base.reserve)} kg of it kept in reserve.`,
          act: 'Get water (see “Get water”)', how: 'Bring ice from the crater to the hopper.', why: 'The electrolyser splits water and never touches the reserve you keep for drinking.' },
        { q: 'Is the propellant plant undamaged?', when: s => (s.base.broken || {}).plant, ok: () => false,
          act: 'Repair the plant', how: `Wrench (${TOOL.wrench}), E on the Sabatier reactor (1 hour).`, why: 'The rover hit its pipes.' },
        { q: 'Is the electrolyser on?', ok: s => s.sw.elec, yes: 'Yes.', act: 'Switch on the electrolyser', how: 'Base console (H) → Power → Electrolyser ON.', why: '3 kW: 6.3 kWh for every kg of water split.' },
        { q: 'Is the Sabatier reactor on?', ok: s => s.sw.sab, yes: 'Yes.', act: 'Switch on the Sabatier reactor', how: 'Base console (H) → Power → Sabatier reactor ON.' },
        { q: 'Is the liquefier on?', ok: s => s.sw.liq, yes: 'Yes.', act: 'Switch on the liquefier', how: 'Base console (H) → Power → Liquefier and cryocooler ON.', why: 'Without the cryocooler the liquids boil off.' },
        { q: 'Is there power to spare for production?', ok: spare, yes: s => reactorOn(s) ? 'Yes, the reactor runs day and night.' : `Yes: sunlight, battery ${f(s.base.battery)} of ${s.base.batCap} kWh.`,
          act: (s, e) => e.sinEl <= 0.1 ? 'Wait for the Sun (or repair the reactor)' : 'Free up power', how: (s, e) => e.sinEl <= 0.1 ? 'Production resumes when sunlight reaches the panels.' : 'Brush the panels, switch off what you do not need, add panel rows.',
          why: s => `Production stops when the battery falls to the night reserve (${keepPc(s)}, set in the console), so that the rest carries life support and heating through the night.` },
        { q: 'Does the reactor run at night too?', tip: true, ok: reactorOn, yes: 'Yes: production day and night.', act: 'Repair the reactor (see “Repair the reactor”)', why: '10 kW day and night, dust storm or not: the goal becomes much easier.' },
      ],
    },
    {
      id: 'water', icon: '💧', title: 'Get water',
      why: 'Water is for drinking, for the algae and, once split, for oxygen and propellant. The extractor bakes it out of icy regolith (or, less efficiently, gypsum).',
      goal: s => `Water ${f(s.base.water)} kg (reserve ${f(s.base.reserve)} kg) · in the hopper ${f(s.base.hopper.ice)} kg ice, ${f(s.base.hopper.gyp)} kg gypsum`,
      steps: [
        { q: 'Is there material in the hopper?', ok: s => s.base.hopper.ice + s.base.hopper.gyp > 5, yes: s => `${f(s.base.hopper.ice + s.base.hopper.gyp)} kg waiting.`,
          act: s => carrying(s, ['ice', 'gyp']) ? 'Empty your bags into the hopper' : 'Bring ice from the crater',
          how: s => carrying(s, ['ice', 'gyp']) ? `Hopper by the habitat (${far(s, 'hopper')}): E.` : `Shovel (${TOOL.shovel}). Crater ${far(s, 'scarp')}: E digs 25 kg. Then the hopper by the habitat: E.`,
          why: 'Per kg of water: ice needs 0.25 kWh, gypsum 1.3 kWh. Gypsum (the white outcrop, rock hammer) is the fallback.' },
        { q: 'Is the water extractor on?', ok: s => s.sw.ext, yes: 'Yes.', act: 'Switch on the extractor', how: 'Base console (H) → Power → Water extractor ON.', why: '2 kW while there is material in the hopper.' },
        { q: 'Is there power to spare?', ok: spare, yes: 'Yes.', act: 'Wait for the Sun or free up power', how: s => `Brush the panels; production waits while the battery is under the night reserve (${keepPc(s)}).` },
        { q: 'Can the rover carry the bags?', tip: true, ok: s => s.rover.hasBattery, yes: 'Yes: 250 kg per trip.', act: 'Fit the rover battery (see “Use the rover”)', why: 'On your back 60 kg, two bags; on the rover bed 250 kg.' },
      ],
    },
    {
      id: 'power', icon: '🔋', title: 'Keep the power up',
      why: 'Solar panels give power only by day, and less when dusty; the battery must see the base through the night. Life support and heating always come first.',
      goal: (s, e) => { const L = MS.sim.last(); return `Battery ${f(s.base.battery)} / ${s.base.batCap} kWh · now generating ${f(L.gen || 0, 1)} kW`; },
      steps: [
        { q: 'Are the panels clean?', ok: s => dirt(s) <= 0.12, yes: s => `Dust dims them by about ${f(dirt(s) * 100)} %.`,
          act: 'Brush the panels', how: `Outside, dust brush (${TOOL.brush}): E on each row west of the habitat.`, why: s => `Dust dims the array by about ${f(dirt(s) * 100)} %; each clean row gives more power at once.` },
        { q: s => `Is the battery above the night reserve (${keepPc(s)})?`, ok: s => s.base.battery >= s.base.batCap * keepOf(s) || prodOff(s), yes: s => s.base.battery >= s.base.batCap * keepOf(s) ? `${f(s.base.battery / s.base.batCap * 100)} %.` : `Not yet (${f(s.base.battery / s.base.batCap * 100)} %), but the electrolyser and the extractor are off: you have done what you can, and the panels will recharge it. Switch them on again once it is well above the reserve.`,
          act: 'Save electricity', how: 'Base console (H) → Power: switch off the electrolyser and the extractor for now (keep the liquefier on).', why: 'Below the reserve production stops anyway; the rest is for the night.' },
        { q: 'Do dust shields keep rows clean?', tip: true, ok: s => (s.base.eds || []).filter(Boolean).length >= Math.min(4, s.base.rows) || (!s.lander.eds && !MS.items.where(s, 'eds')), yes: s => `${(s.base.eds || []).filter(Boolean).length} row(s) shielded.`,
          act: 'Fit dust shields', how: s => fetchPart(s, 'eds', 'At a panel row'), why: 'Once a sol an automatic pulse lifts most of the dust off.' },
        { q: 'Are all 10 rows installed?', tip: true, ok: s => s.base.rows >= 10 || (!s.lander.panel && !MS.items.where(s, 'panel')), yes: s => `${s.base.rows} rows.`,
          act: 'Install spare panels', how: s => fetchPart(s, 'panel', `The next empty frame (row ${s.base.rows + 1})`), why: 'More power on every sunny day.' },
        { q: 'Does the reactor run?', tip: true, ok: reactorOn, yes: 'Yes: 10 kW day and night.', act: 'Repair the reactor (see “Repair the reactor”)' },
      ],
    },
    {
      id: 'food', icon: '🍽', title: 'Food until the crew lands',
      why: 'The stores alone do not last the whole year; the algae culture makes up the rest from sunlight.',
      goal: s => `Stores ${f(s.base.food / Math.max(1, s.base.ration))} sols of food · ${D.TOTAL_SOLS - s.sol} sols to go`,
      steps: [
        { q: 'Have you eaten?', ok: s => (s.vit.food ?? 75) >= 65, yes: s => `Food ${f(s.vit.food ?? 75)} %.`,
          act: 'Eat a meal', how: s => out(s) ? 'Go in, take off the suit at the rack, then E at the galley.' : (s.player.suit ? 'Take off the suit at the rack, then E at the galley.' : 'Galley, E.'), why: 'You tire faster when you are hungry.' },
        { q: 'Is the algae culture running?', ok: s => s.base.gh.active, yes: s => `Yes, ${f(s.base.gh.health * 100)} % healthy.`,
          act: 'Start the algae culture', how: s => `${out(s) ? 'Go in through the airlock. ' : ''}Take the tunnel in the east wall of the habitat, by the galley, to the greenhouse. At the photobioreactor: E.`, why: s => s.base.water < 40 + s.base.reserve * 0.3 ? 'It needs 40 kg of water first: get water.' : 'It fills its tubes with 40 kg of water.' },
        { q: 'Is the greenhouse heating on?', when: s => s.base.gh.active, ok: s => s.sw.gh, yes: 'Yes.', act: 'Switch on the greenhouse heating', how: 'Base console (H) → Power → Greenhouse heating ON.', why: 'The culture dies in the cold.' },
        { q: 'Is the culture healthy?', when: s => s.base.gh.active, ok: s => s.base.gh.health >= 0.5, yes: 'Yes.',
          act: 'Give it warmth and light', how: 'Keep the heating on and the power up; it recovers in sunny weather.', why: 'Algae need light and warmth; dust storms and power cuts hurt them.' },
        { q: 'Is the greenhouse undamaged?', when: s => (s.base.broken || {}).gh, ok: () => false, act: 'Repair the greenhouse', how: `Wrench (${TOOL.wrench}), E on the greenhouse from outside.` },
      ],
    },
    {
      id: 'shield', icon: '☢️', title: 'Protect yourself from radiation',
      why: 'Mars has no global magnetic field and only a thin atmosphere: cosmic rays reach the ground all the time, and only metres of regolith would stop them. What you can do something about is a solar particle event: a burst of protons that lasts hours. Regolith bags on the roof above your bunk make a small storm shelter.',
      goal: s => `Dose so far ${f(s.dose.total, 1)} mSv · bunk shelter ${s.base.berm} / 30 bags`,
      steps: [
        { q: 'Does the bunk shelter have at least 12 bags?', ok: s => s.base.berm >= 12, yes: s => `${s.base.berm} bags.`,
          act: s => carrying(s, ['reg']) ? 'Take your bags to the bunk shelter' : 'Fill regolith bags',
          how: s => carrying(s, ['reg']) ? `Striped ring with the sign “Bunk shelter” beside the habitat (${far(s, 'berm')}): aim at it and press E. Dropped bags do not count until you press E there.` : `Shovel (${TOOL.shovel}), regolith pit (${far(s, 'pit')}): E fills a bag with 40 kg. Carry it to the striped ring with the sign “Bunk shelter” beside the habitat and press E.`,
          why: 'Each bag adds about 0.7 g of regolith to every square centimetre above your bunk. The protons of a solar event lose energy in it.' },
        { q: 'Is the shelter complete (30 bags)?', tip: true, ok: s => s.base.berm >= 30, yes: 'Yes.', act: 'Keep adding bags', how: 'On foot one bag at a time from the pit; the rover carries six. Park it within 6 m of the sign and E takes the bags from its bed.' },
        { q: 'Is there no solar particle event now?', ok: s => !(s.weather.spe > 0), yes: 'Quiet.', act: s => s.player.inHab ? 'Stay at your bunk until it is over' : 'Go inside at once, to your bunk', how: s => `About ${f(s.weather.spe / 60, 1)} hours to go. The shelter works within two steps of the bunk; sleep (R) if you are tired.`, why: 'Walls and bags stop solar protons far better than cosmic rays.' },
      ],
    },
    {
      id: 'rover', icon: '🚙', title: 'Use the rover',
      why: 'The rover carries 250 kg and covers ground quickly: the wreck, the ice crater and the reactor are hundreds of metres away.',
      goal: s => s.rover.hasBattery ? `Rover battery ${f(s.rover.bat, 1)} / 20 kWh · body ${f(s.rover.hp ?? 100)} %` : 'The rover has no battery yet.',
      steps: [
        { q: 'Does the rover have a battery?', ok: s => s.rover.hasBattery, yes: 'Yes.',
          act: 'Fit the battery pack', how: s => hasPart(s, 'roverBattery') ? 'You are carrying it. At the rover by the charging post: wrench (key 5), E.' : `Walk to the wreck (${far(s, 'lander')}), E → Rover battery pack (40 kg). Carry it to the rover by the charging post: wrench (${TOOL.wrench}), E.`,
          why: 'The pack was on your cargo lander.' },
        { q: 'Is the rover in working order?', ok: s => (s.rover.hp ?? 100) >= 60, yes: s => `Body ${f(s.rover.hp ?? 100)} %.`, act: 'Repair the rover', how: `Get out (X), wrench (${TOOL.wrench}), E on the rover. The damage shows on it: scratches and dents first, then a smashed headlamp and torn side panel, a bent fender, a buckled roll bar.`, why: 'Crashes damage it; below 40 % it drives at half speed.' },
        { q: 'Is it charged?', ok: s => s.rover.bat >= 3, yes: s => `${f(s.rover.bat, 1)} kWh: about ${f(s.rover.bat / 0.25)} km.`, act: 'Charge it', how: 'Drive to within 8 m of the charging post and let go of the keys: it docks by itself and charges at 1.5 kW from the base.', why: 'About 0.25 kWh per km.' },
        { q: 'Are you in the rover?', ok: s => s.player.driving, yes: 'You are driving.', act: 'Get in and drive', how: 'X beside the rover. W drives, let go of W and it stops by itself, S brakes and reverses, A / D steer, Space faster. X again to get out. B beside it moves things to or from the bed.', why: 'Crashes damage it and what it hits.' },
        { q: 'Do you know how to park it for charging?', tip: true, ok: s => !!s.rover.docked, yes: 'Docked and charging.', act: 'Let it dock by itself', how: 'Drive to within 8 m of the charging post by the habitat and let go of the keys (or press E): it turns, rolls up to the post and connects. W, A, S or D takes over again.', why: 'It charges at 1.5 kW from the base while it stands at the post.' },
      ],
    },
    {
      id: 'reactor', icon: '⚛️', title: 'Repair the reactor',
      why: 'The old Meridian-1 fission reactor gives 10 kW day and night, dust storm or not. Three parts are missing; they were on your cargo lander.',
      goal: s => `Reactor ${['radiator', 'cable', 'controller'].filter(p => s.reactor[p]).length} of 3 parts · ${reactorOn(s) ? 'running' : 'off'}`,
      steps: [
        { q: 'Can you carry the heavy parts?', tip: true, ok: s => s.rover.hasBattery, yes: 'Yes, by rover.', act: 'Fit the rover battery first', why: 'The radiator (35 kg) and the cable reel (30 kg) together are more than the 60 kg you can carry.' },
        { q: 'Is the radiator panel fitted?', ok: s => s.reactor.radiator, yes: 'Yes.', act: 'Fit the radiator panel', how: s => fetchPart(s, 'radiator', `The reactor (${far(s, 'reactor')})`), why: 'The reactor must reject its waste heat.' },
        { q: 'Is the power cable laid?', ok: s => s.reactor.cable, yes: 'Yes.', act: 'Fit the cable reel', how: s => fetchPart(s, 'cable', `The reactor (${far(s, 'reactor')})`), why: '400 m of cable to the base.' },
        { q: 'Is the control unit fitted?', ok: s => s.reactor.controller, yes: 'Yes.', act: 'Fit the control unit', how: s => fetchPart(s, 'controller', `The reactor (${far(s, 'reactor')})`) },
        { q: 'Is it switched on?', ok: s => s.sw.reactor, yes: 'Yes: 10 kW.', act: 'Switch it on', how: 'Base console (H) → Power → reactor switch.' },
      ],
    },
    {
      id: 'storm', icon: '🌪️', title: 'Get through a dust storm',
      why: 'In a dust storm little sunlight reaches the panels for days or weeks. The storm season starts at about sol 150; a planet-wide storm is possible.',
      goal: (s, e) => MS.sim.inStorm(s) ? `Storm now: optical depth τ ${f(e.tau, 1)}` : s.weather.storm ? `A dust front is on its way: it arrives at about ${MS.sim.hhmm(s.weather.storm.at)}.` : `No storm now (τ ${f(e.tau, 2)}). Prepare before the season.`,
      steps: [
        { q: 'Does the reactor run?', tip: true, ok: reactorOn, yes: 'Yes: the storm hardly matters.', act: 'Repair the reactor before the season', why: 'It is the only power source a storm does not touch.' },
        { q: 'Is the battery above half?', when: s => s.weather.storm, ok: s => s.base.battery >= s.base.batCap * 0.5 || prodOff(s), yes: s => s.base.battery >= s.base.batCap * 0.5 ? 'Yes.' : 'No, but production is off: the rest goes to life support and heating.', act: 'Cut the loads', how: 'Base console (H) → Power: electrolyser and extractor off; keep the liquefier and life support on.', why: 'The battery alone must last through the night.' },
        { q: 'Is production off?', when: s => s.weather.storm && !reactorOn(s), ok: s => !s.sw.elec && !s.sw.ext, yes: 'Yes.', act: 'Switch off production', how: 'Base console (H) → Power: Electrolyser OFF, Water extractor OFF.' },
        { q: 'Are you inside?', when: s => s.weather.storm, ok: s => !out(s), yes: 'Yes.', act: 'Go inside', how: 'Airlock, E.', why: 'Going outside gains you nothing while so little light reaches the panels.' },
        { q: 'Are the panels clean after the storm?', tip: true, ok: s => MS.sim.inStorm(s) || dirt(s) <= 0.12, yes: 'Nothing to do now.', act: 'Brush the panels', how: `Dust brush (${TOOL.brush}), E on each row; the dust shields pulse once a sol.` },
      ],
    },
    {
      id: 'landing', icon: '🛬', title: 'Prepare the landing',
      why: 'For a full success on sol 355: propellant in the tanks, a clear landing pad and the beacon transmitting.',
      goal: s => `Sol ${s.sol} of ${D.TOTAL_SOLS} · rocks on the pad ${MS.sim.rocksOnPad(s)} · beacon ${s.pad.beacon ? 'on' : 'missing'}`,
      steps: [
        { q: 'Are the propellant tanks full?', ok: s => s.base.lch4 >= D.TARGET_CH4 && s.base.lox >= D.TARGET_LOX, yes: 'Yes.', act: 'Make propellant (see “Make propellant”)', how: s => `Methane ${f(s.base.lch4)} / ${D.TARGET_CH4} kg, oxygen ${f(s.base.lox)} / ${D.TARGET_LOX} kg.` },
        { q: 'Is the pad clear of rocks?', ok: s => MS.sim.rocksOnPad(s) === 0, yes: 'Yes.', act: 'Carry the rocks off the pad',
          how: 'Pad east of the base: E lifts a rock; carry it out of the 25 m circle, then Backpack (B) → Drop. Rocks over 60 kg: drive up in the rover and press E, then drop them outside the circle.', why: 'A rock weighs 38 % of its Earth weight here, but its mass and inertia are the same.' },
        { q: 'Is the landing beacon transmitting?', ok: s => s.pad.beacon, yes: 'Yes.', act: 'Set up the beacon', how: s => fetchPart(s, 'beacon', 'The pad centre'), why: 'The crew then lands precisely beside the base.' },
      ],
    },
  ];
  const byId = Object.fromEntries(activities.map(a => [a.id, a]));
  const val = (x, s, e) => typeof x === 'function' ? x(s, e) : x;

  // Walk the tree: which checks apply, which are met, which is the first unmet one
  function evaluate(a, s, e) {
    const rows = []; let next = null;
    for (const st of a.steps) {
      if (st.when && !st.when(s, e)) continue;
      const ok = !!st.ok(s, e);
      const row = { st, ok, state: ok ? 'ok' : st.tip ? 'tip' : next ? 'later' : 'now' };
      if (!ok && !st.tip && !next) next = row;
      rows.push(row);
    }
    return { rows, next, done: !next };
  }

  function listHTML(s, e) {
    return `<div class="guide-list">${activities.map(a => {
      const r = evaluate(a, s, e);
      return `<button class="guide-act ${r.done ? 'done' : ''}" data-guide="${a.id}"><span class="g-icon">${a.icon}</span><span class="g-title">${a.title}</span>
        <span class="g-next">${r.done ? '✓ all checks met' : '→ ' + val(r.next.st.act, s, e)}</span></button>`;
    }).join('')}</div>`;
  }

  function treeHTML(id, s, e) {
    const a = byId[id], r = evaluate(a, s, e);
    const row = x => {
      const st = x.st;
      if (x.state === 'ok') return `<div class="g-step ok"><span class="g-mark">✓</span><div><b>${val(st.q, s, e)}</b> <span class="muted">${val(st.yes, s, e) || 'Yes.'}</span></div></div>`;
      if (x.state === 'now') return `<div class="g-step now"><span class="g-mark">✗</span><div><b>${val(st.q, s, e)}</b> No.
          <div class="g-do"><div class="g-do-title">Do this now: ${val(st.act, s, e)}</div>${st.how ? `<div>🛠️ ${val(st.how, s, e)}</div>` : ''}${st.why ? `<div class="muted">Why: ${val(st.why, s, e)}</div>` : ''}</div></div></div>`;
      if (x.state === 'tip') return `<div class="g-step tip"><span class="g-mark">○</span><div><b>${val(st.q, s, e)}</b> Not yet: it would help. <span class="muted">${val(st.act, s, e)}${st.how ? '. ' + val(st.how, s, e) : ''}${st.why ? (st.how ? ' ' : '. ') + val(st.why, s, e) : ''}</span></div></div>`;
      return `<div class="g-step later"><span class="g-mark">·</span><div><b>${val(st.q, s, e)}</b> <span class="muted">Then: ${val(st.act, s, e)}</span></div></div>`;
    };
    return `<div class="row"><button data-guide="">← All activities</button></div>
      <h3>${a.icon} ${a.title}</h3><p class="muted">${a.why}</p>${a.goal ? `<div class="card">${val(a.goal, s, e)}</div>` : ''}
      <div class="g-tree">${r.rows.map(row).join('<div class="g-arrow">↓</div>')}</div>
      ${r.done ? '<div class="card g-done">✓ All checks are met for this activity.</div>' : ''}`;
  }

  return { activities, evaluate, listHTML, treeHTML };
})();
