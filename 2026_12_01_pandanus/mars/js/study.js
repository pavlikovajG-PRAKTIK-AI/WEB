/* Mesa Station — study with I: observe, measure, explain (as I studies a plant in Pandanus Shore).
   Each topic: where it can be studied (place kinds), what you measure, 3 multiple-choice questions
   with an explanation for every answer, and the instrument you gain when you master it.
   Every statement here must agree with the physics notes (js/notes.js), which were checked against
   sources: see 2026_12_11_RevizniProtokolFyziky.md. */
window.MS = window.MS || {};

MS.study = (function () {
  const U = MS.util, f = U.f, D = MS.data;
  const avgDust = s => s.base.dust.slice(0, s.base.rows).reduce((a, c) => a + c, 0) / Math.max(1, s.base.rows);

  const topics = [
    {
      id: 'dust', note: 'dust', kinds: ['row'], icon: '☀️', title: 'Why do the panels give less power?',
      sight: 'Rows of solar panels, tilted towards the Sun. A thin reddish film lies on the glass.',
      measure: (s, e) => `Sunlight reaching the panels: <b>${f(e.panelG)} W/m²</b>. Dust on your rows: <b>${s.base.dust.slice(0, s.base.rows).map(d => f(d * 100) + ' %').join(', ')}</b>. The array now gives <b>${f(MS.sim.last().solar || 0, 2)} kW</b>.`,
      questions: [
        { q: 'The sky is clear. Row 1, which you brushed yesterday, gives more power than row 3 next to it. Why?', a: [
          { t: 'Dust has settled on row 3.', ok: true, why: 'Fine dust settles out of the air all the time. On landed missions a loss of about 0.2 % of panel output per sol is typical.' },
          { t: 'Row 3 has turned away from the Sun.', why: 'The rows do not move. They are fixed and tilted 30° to the south.' },
          { t: 'Row 3 is further from the battery.', why: 'The battery only stores energy. It does not change how much power a panel makes.' } ] },
        { q: 'Dust costs about 0.2 % of the output each sol. Roughly how much is lost after 100 sols if nobody cleans the panels?', a: [
          { t: 'About 2 %', why: '0.2 % a sol for 100 sols is 100 × 0.2 % = 20 %, not 2 %.' },
          { t: 'About 20 %', ok: true, why: '100 × 0.2 % = 20 %, so a fifth of the power could be lost.' },
          { t: 'About 50 %', why: 'That would need 0.5 % a sol. Observed rates range from 0.05 % to 2 %, but 0.2 % is typical.' } ] },
        { q: 'What can clean the panels without your help?', a: [
          { t: 'A strong gust or a dust devil.', ok: true, why: 'Such ‘cleaning events’ helped the rovers Spirit and Opportunity keep working for years.' },
          { t: 'Rain.', why: 'It does not rain on Mars.' },
          { t: 'Nothing: dust only ever builds up.', why: 'Wind sometimes sweeps the panels clean. Spirit and Opportunity recorded such cleaning events.' } ] },
      ],
      reward: { name: 'Dust meter', desc: 'In the base console (H) → Mission: how dusty the panels are and how much power brushing them would bring now.',
        live: (s, e) => { const L = MS.sim.last(), d = avgDust(s); const gain = d < 0.99 ? (L.solar || 0) * d / (1 - d) : 0; return `Average dust ${f(d * 100)} %. Brushing all rows now would add about <b>${f(gain, 2)} kW</b>. Worst row: ${f(Math.max(...s.base.dust.slice(0, s.base.rows)) * 100)} %.`; } },
    },
    {
      id: 'heat', note: 'heat', kinds: ['airlock', 'greenhouse'], icon: '🌡️', title: 'Where does the habitat heat go?',
      sight: 'The habitat wall, wrapped in shiny insulation. Outside it is bitterly cold, and the air is extremely thin.',
      measure: (s, e) => { const ua = MS.sim.habUA(s); return `Inside <b>${f(s.base.habT, 1)} °C</b>, outside <b>${f(e.tOut)} °C</b>. The habitat is losing heat at <b>${f(ua * (s.base.habT - e.tOut))} W</b>: ${f(ua, 1)} W for every degree of difference.`; },
      questions: [
        { q: 'The air on Mars is very thin. How does most of the heat leave the habitat?', a: [
          { t: 'The walls radiate it away as infrared.', ok: true, why: 'Every surface radiates in the infrared. In such thin air this is the main way heat leaves.' },
          { t: 'The wind blowing past the walls carries it away.', why: 'The air is so thin that it carries little heat away by convection.' },
          { t: 'It does not leave: there is almost no air outside to take it.', why: 'Radiation needs no air at all. A bare surface at 294 K (21 °C) radiates up to 424 W per m².' } ] },
        { q: 'Why do regolith bags stacked against the walls keep you warmer?', a: [
          { t: 'They cut the heat lost through the walls.', ok: true, why: 'Like the shiny insulation, a layer of bags reduces the heat loss per degree of difference.' },
          { t: 'They stop the wind from cooling the walls.', why: 'The thin air takes little heat by convection anyway. The bags help because they insulate.' },
          { t: 'They make the air inside the habitat thicker.', why: 'The bags are outside the wall. They do not change the air inside.' } ] },
        { q: 'On a sunny afternoon the heater is off, but the cooling loop is running. Why?', a: [
          { t: 'Equipment and your body add heat that must be removed.', ok: true, why: 'Electrical equipment turns most of the energy it uses into heat, and your body gives off heat too. On a sunny afternoon this can be more than the walls lose.' },
          { t: 'It is warmer outside than inside.', why: 'Even in the afternoon it stays far below zero here. At the Viking 1 site the air reached only about −31 °C.' },
          { t: 'The thermostat is broken.', why: 'It works as it should: when the habitat is warmer than the setting, the cooling loop takes heat to the radiator.' } ] },
      ],
      reward: { name: 'Heat-loss meter', desc: 'In the base console (H) → Mission: the heat loss now and what one degree on the thermostat costs.',
        live: (s, e) => { const ua = MS.sim.habUA(s); return `Loss now <b>${f(ua * (s.base.habT - e.tOut))} W</b>. While the heater is running, one degree more on the thermostat costs about <b>${f(ua, 1)} W</b> more (up to ${f(ua * 24.66 / 1000, 2)} kWh per sol).`; } },
    },
    {
      id: 'pressure', note: 'pressure', kinds: ['scarp', 'hopper'], icon: '🧊', title: 'Ice, water and thin air',
      sight: 'Bright ice under a thin layer of dark soil. There is no puddle anywhere, even in the sun.',
      measure: (s, e) => `Pressure <b>${f(e.pres, 2)} kPa</b> (Earth: 101 kPa), air temperature <b>${f(e.tOut)} °C</b>.`,
      questions: [
        { q: 'The pressure here is about 0.8 kPa, just above the triple point of water (0.61 kPa). At about what temperature does water boil?', a: [
          { t: 'A few degrees above zero.', ok: true, why: 'At pressures just above the triple point, water boils a few degrees above 0 °C.' },
          { t: '100 °C, as always.', why: '100 °C is the boiling point at Earth\'s sea-level pressure, 101 kPa. The lower the pressure, the lower the boiling point.' },
          { t: 'Water cannot boil at such low pressure.', why: 'It boils more easily, not less: at low pressure the boiling point drops.' } ] },
        { q: 'Why do you need a pressure suit rather than just an oxygen mask?', a: [
          { t: 'Because saliva, tears and the moisture in your lungs would boil.', ok: true, why: 'Below 6.3 kPa exposed body fluids boil away. That is the Armstrong limit: the vapour pressure of water at 37 °C. Mars is far below it.' },
          { t: 'Because your blood would boil.', why: 'Blood in the vessels stays liquid because it is under pressure. The danger is the fluids exposed to the outside.' },
          { t: 'Because the air is too cold to breathe.', why: 'Cold is a danger too, but warm clothes and a mask would not help: the pressure is far too low.' } ] },
        { q: 'Why does the glacier by the mesas survive at all?', a: [
          { t: 'It lies under a cover of rock and dust.', ok: true, why: 'Exposed ice slowly turns into vapour (sublimates). The cover protects the ice below.' },
          { t: 'It is made of frozen carbon dioxide.', why: 'Orbital radar shows that the debris aprons in Deuteronilus Mensae are mostly water ice.' },
          { t: 'It is too cold for ice to change at all.', why: 'Even in the cold, exposed ice slowly turns into vapour. The cover of rock and dust protects the ice below.' } ] },
      ],
      reward: { name: 'Barometer', desc: 'In the base console (H) → Mission: the outside pressure and where it is heading with the seasons.',
        live: (s, e) => { const p2 = 0.78 + 0.07 * Math.cos(U.rad(MS.sim.lsAt({ sol: s.sol + 30, minute: s.minute }) - 250)); return `Now <b>${f(e.pres, 2)} kPa</b>; in 30 sols about <b>${f(p2, 2)} kPa</b> (${p2 > e.pres ? 'rising: CO₂ is turning from ice into gas at a polar cap' : 'falling: CO₂ is freezing onto a polar cap'}).`; } },
    },
    {
      id: 'weight', note: 'weight', kinds: ['rock', 'pit', 'padcentre'], icon: '🪨', title: 'Heavy or not?',
      sight: 'A rock as big as a suitcase. On Earth you could barely move it.',
      measure: (s, e) => { const m = MS.items.mass(s.carry); return m ? `You are carrying <b>${m} kg</b>: it weighs <b>${f(m * D.G)} N</b> here and would weigh ${f(m * D.G_EARTH)} N on Earth.` : `g on Mars: <b>${D.G} m/s²</b>; on Earth ${D.G_EARTH} m/s².`; },
      questions: [
        { q: 'How heavy does a 60 kg rock feel to lift here, compared with Earth?', a: [
          { t: 'About 38 % of its weight on Earth.', ok: true, why: 'Weight is mass × g: 60 kg × 3.73 m/s² ≈ 224 N here, 589 N on Earth.' },
          { t: 'The same as on Earth.', why: 'The mass is the same, but the weight (the pull of gravity) is much smaller here.' },
          { t: 'About a tenth of its weight on Earth.', why: 'Gravity on Mars is still 3.73 m/s², more than a third of Earth\'s.' } ] },
        { q: 'You are carrying the rock and turn quickly. How hard is it to stop it swinging?', a: [
          { t: 'As hard as on Earth.', ok: true, why: 'Inertia depends on mass, and the mass has not changed: stopping it in the same time needs the same force (F = m·a).' },
          { t: 'Much easier than on Earth.', why: 'Only the weight is smaller. Setting the rock moving or stopping it takes the same force as on Earth.' },
          { t: 'Impossible: it keeps swinging.', why: 'It stops like any load, but you need the same force as on Earth to stop it.' } ] },
        { q: 'Why is your carrying limit still 60 kg, even though everything weighs less?', a: [
          { t: 'Loads swing, and in the suit you easily lose your balance.', ok: true, why: 'The low weight makes lifting easy, but the inertia is unchanged.' },
          { t: 'The suit would tear.', why: 'The suit is not the limit here. The problem is controlling the mass you carry.' },
          { t: 'Mass grows in low gravity.', why: 'Mass does not change with gravity. Only weight does.' } ] },
      ],
      reward: { name: 'Load scale', desc: 'In the base console (H) → Mission: the mass of every rock still lying on the landing pad.', live: s => `Rocks on the pad: ${s.pad.rocks.filter(r => !r.carried && Math.hypot(r.x - D.PAD.x, r.z - D.PAD.z) < D.PAD.r).map(r => r.kg + ' kg').join(', ') || 'none'}.` },
    },
    {
      id: 'radiation', note: 'radiation', kinds: ['berm'], icon: '☢️', title: 'Why stack bags around the habitat?',
      sight: 'A wall of regolith bags around the habitat. Your dosimeter ticks quietly.',
      measure: (s, e) => `Your dose so far: <b>${f(s.dose.total, 1)} mSv</b> (today ${f(s.dose.today, 2)}). The habitat now lets through <b>${f(MS.sim.shieldFactor(s) * 100)} %</b> of the outside dose (${s.base.berm}/30 layers).`,
      questions: [
        { q: 'Why does so much cosmic radiation reach the ground on Mars?', a: [
          { t: 'Mars has no global magnetic field and only a thin atmosphere.', ok: true, why: 'With so little protection, galactic cosmic rays (very fast atomic nuclei) reach the surface. On Earth the magnetic field and the thick atmosphere shield us.' },
          { t: 'Mars is closer to the Sun than Earth.', why: 'Mars is farther from the Sun, about 1.5 times as far. And cosmic rays come mostly from outside the Solar System.' },
          { t: 'The dust storms produce it.', why: 'Galactic cosmic rays come from deep space. Dust does not create them.' } ] },
        { q: 'Kilogram for kilogram, which shields best against cosmic rays?', a: [
          { t: 'Water.', ok: true, why: 'Materials rich in hydrogen, like water and polyethylene, shield better per kilogram.' },
          { t: 'Iron or lead.', why: 'Heavy metals produce more secondary particles when cosmic rays break up their nuclei.' },
          { t: 'They all shield the same.', why: 'They do not: materials rich in hydrogen work better per kilogram than metals.' } ] },
        { q: 'Mission Control warns of a solar particle event. What do you do?', a: [
          { t: 'Go inside and stay there.', ok: true, why: 'These bursts of protons from the Sun are easier to stop than cosmic rays, so walls and bags cut the dose.' },
          { t: 'Finish the work outside quickly.', why: 'During the event the dose outside rises. Walls stop these protons more easily than cosmic rays, so go in.' },
          { t: 'Nothing: they cannot be stopped.', why: 'Solar protons are easier to stop than galactic cosmic rays: shelter works.' } ] },
      ],
      reward: { name: 'Dose budget', desc: 'In the base console (H) → Mission: where your dose is heading by sol 355 compared with NASA\'s career limit of 600 mSv.',
        live: s => { const rate = s.sol > 1 ? s.dose.total / (s.sol - 1 + s.minute / 1480) : 0.5; const end = s.dose.total + rate * (D.TOTAL_SOLS - s.sol); return `So far ${f(rate, 2)} mSv per sol on average → about <b>${f(end)} mSv</b> by sol ${D.TOTAL_SOLS}, ${f(end / 600 * 100)} % of the 600 mSv career limit.`; } },
    },
    {
      id: 'electrolysis', note: 'electrolysis', kinds: ['plant'], icon: '⚡', title: 'Oxygen from water',
      sight: 'The electrolyser hums next to the Sabatier reactor. Bubbles rise in a small window.',
      measure: (s, e) => `Water in the tank: <b>${f(s.base.water)} kg</b>. Oxygen gas stored: <b>${f(s.base.o2gas)} kg</b>. The electrolyser draws <b>3 kW</b>.`,
      questions: [
        { q: 'You split 9 kg of water. About how much oxygen do you get?', a: [
          { t: 'About 8 kg', ok: true, why: 'Water is 16 parts oxygen to 2 parts hydrogen by mass, so each kilogram of water gives 0.889 kg O₂ and 0.111 kg H₂.' },
          { t: 'About 4.5 kg', why: 'The molecule has two hydrogen atoms but they are light: almost 90 % of the mass of water is oxygen.' },
          { t: 'About 1 kg', why: 'That is the hydrogen. The oxygen is the heavy part: about 8 kg.' } ] },
        { q: 'At the very least, how much energy does splitting water need?', a: [
          { t: 'As much as is released when hydrogen burns back to water.', ok: true, why: 'Energy is conserved: 286 kJ per mole, 4.4 kWh per kg of water.' },
          { t: 'As much as is needed to boil the water.', why: 'Boiling only turns water into vapour. Splitting the molecules takes far more energy.' },
          { t: 'Almost none: the current does the work.', why: 'The current delivers most of the energy, and in total at least 4.4 kWh per kg of water is needed.' } ] },
        { q: 'Your electrolyser uses more than the minimum energy. Where does the rest go?', a: [
          { t: 'It turns into heat.', ok: true, why: 'Real electrolysers lose part of the energy as heat. This game assumes 70 % efficiency.' },
          { t: 'It turns into extra oxygen.', why: 'The amount of oxygen is fixed by the mass of water split. Extra energy cannot make more.' },
          { t: 'It is stored in the water.', why: 'The water is used up. The energy that does not go into splitting the molecules ends up as heat.' } ] },
      ],
      reward: { name: 'Production forecast', desc: 'In the base console (H) → Mission: how much oxygen the electrolyser makes per sol at today\'s power.',
        live: (s, e) => { const L = MS.sim.last(), kw = (L.kw && L.kw.elec) || 0; const o2 = kw / 6.3 * 0.889 * 24.66; return `Electrolyser now ${f(kw, 2)} kW → about <b>${f(o2, 1)} kg O₂ per sol</b> if it kept running at this rate all sol.`; } },
    },
  ];
  const byId = {}; topics.forEach(t => { byId[t.id] = t; });
  function forKind(kind) { return topics.find(t => t.kinds.includes(kind)); }
  function st(s, id) { if (!s.study) s.study = {}; if (!s.study[id]) s.study[id] = { stage: 0, done: [], wrong: {}, order: {} }; return s.study[id]; }
  function mastered(s, id) { return !!(s.study && s.study[id] && s.study[id].stage >= 2); }
  return { topics, byId, forKind, st, mastered };
})();
