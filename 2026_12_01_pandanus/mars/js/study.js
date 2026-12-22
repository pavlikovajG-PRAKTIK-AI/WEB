/* Mesa Station — study with I: observe, measure, explain (as I studies a plant in Pandanus Shore).
   Each topic: where it can be studied (place kinds), what you measure, 3 multiple-choice questions
   with an explanation for every answer, and the instrument you gain when you master it.
   Every statement here must agree with the physics notes (js/notes.js), which were checked against
   sources: see 2026_12_11_RevizniProtokolFyziky.md. */
window.MS = window.MS || {};

MS.study = (function () {
  const U = MS.util, f = U.f, D = MS.data;
  const avgDust = s => s.base.dust.slice(0, s.base.rows).reduce((a, c) => a + c, 0) / Math.max(1, s.base.rows);

  // seq: the order of the questions, from the easiest to the most demanding (indexes; saved games keep the indexes)
  const SEQ = { dust: [0, 2, 1, 3], weight: [0, 1, 2, 3], pressure: [2, 0, 1, 3], heat: [0, 1, 2, 3], radiation: [0, 2, 1, 3], electrolysis: [1, 2, 0, 3] };
  const topics = [
    {
      id: 'dust', note: 'dust', kinds: ['row'], icon: '☀️', title: 'Why do the panels give less power?',
      sight: 'Rows of solar panels, tilted towards the Sun. A thin reddish film lies on the glass.',
      measure: (s, e) => `Sunlight reaching the panels: <b>${f(e.panelG)} W/m²</b>. Dust on your rows: <b>${s.base.dust.slice(0, s.base.rows).map(d => f(d * 100) + ' %').join(', ')}</b>. The array now gives <b>${f(MS.sim.last().solar || 0, 2)} kW</b>.`,
      questions: [
        { q: 'The sky is clear. Row 1, which you brushed yesterday, gives more power than row 3 next to it. Why?', a: [
          { t: 'Dust has settled on row 3.', ok: true, why: 'Fine dust settles out of the air all the time. On landed missions a loss of about 0.2 % of panel output per sol is typical.' },
          { t: 'Row 3 has turned away from the Sun.', why: 'The rows do not move. They are fixed and tilted 30° to the south.' },
          { t: 'Row 3 is farther from the battery.', why: 'The battery only stores energy. It does not change how much power a panel makes.' } ] },
        { q: 'Dust costs about 0.2 % of the output each sol. Roughly how much is lost after 100 sols if nobody cleans the panels?', a: [
          { t: 'About 2 %', why: '0.2 % a sol for 100 sols is 100 × 0.2 % = 20 %, not 2 %.' },
          { t: 'About 20 %', ok: true, why: '100 × 0.2 % = 20 %, so a fifth of the power could be lost.' },
          { t: 'About 50 %', why: 'That would need 0.5 % a sol. Observed rates range from 0.05 % to 2 %, but 0.2 % is typical.' } ] },
        { q: 'What can clean the panels without your help?', a: [
          { t: 'A strong gust or a dust devil.', ok: true, why: 'Such "cleaning events" helped the rovers Spirit and Opportunity keep working for years.' },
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
        { q: 'The air on Mars is very thin. How can the habitat still lose heat through its walls?', a: [
          { t: 'The walls radiate it away as infrared.', ok: true, why: 'Every surface radiates in the infrared, and radiation needs no air at all. In thin air it matters far more than on Earth.' },
          { t: 'The wind blowing past the walls carries it all away.', why: 'Martian air is about 75 times less dense than Earth\'s, so it carries far less heat away by convection. Radiation works even without air.' },
          { t: 'It does not leave: there is almost no air outside to take it.', why: 'Radiation needs no air at all. A bare surface at 294 K (21 °C) radiates up to 424 W per m².' } ] },
        { q: 'Why is the habitat wrapped in many thin, shiny layers?', a: [
          { t: 'Shiny surfaces radiate little heat.', ok: true, why: 'A shiny surface has a low emissivity ε, and every layer sends part of the infrared back. This lowers the heat loss per degree of difference.' },
          { t: 'They stop the wind from cooling the walls.', why: 'The thin air takes little heat by convection anyway. The layers help because they hold back radiation.' },
          { t: 'They make the air inside the habitat thicker.', why: 'The layers are outside the wall. They do not change the air inside.' } ] },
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
          { t: 'Because your blood would boil.', why: 'Blood does not simply boil: the vessel walls keep it under some pressure. The fluids exposed to the outside boil first.' },
          { t: 'Because the air is too cold to breathe.', why: 'Cold is a danger too, but warm clothes and a mask would not be enough: the pressure is far too low.' } ] },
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
      id: 'radiation', note: 'radiation', kinds: ['berm'], icon: '☢️', title: 'Why put bags above the bunk?',
      sight: 'A yellow frame on the roof above your bunk, with places for thirty regolith bags. Your dosimeter ticks quietly.',
      measure: (s, e) => `Your dose so far: <b>${f(s.dose.total, 1)} mSv</b> (today ${f(s.dose.today, 2)}). There are <b>${s.base.berm}/30</b> bags on the roof: <b>${f(MS.sim.shielding(s).areal, 1)} g/cm²</b> above the bunk. In a solar particle event <b>${f(MS.sim.shielding(s).bunk * 100)} %</b> of the outside dose would reach you there.`,
      questions: [
        { q: 'Why does so much cosmic radiation reach the ground on Mars?', a: [
          { t: 'Mars has no global magnetic field and only a thin atmosphere.', ok: true, why: 'With so little protection, galactic cosmic rays (very fast atomic nuclei) reach the surface. On Earth the magnetic field and the thick atmosphere shield us.' },
          { t: 'Mars is closer to the Sun than Earth.', why: 'Mars is farther from the Sun, about 1.5 times as far. And cosmic rays come mostly from outside the Solar System.' },
          { t: 'The dust storms produce it.', why: 'Galactic cosmic rays come from deep space. Dust does not create them.' } ] },
        { q: 'Kilogram for kilogram, which shields best against cosmic rays?', a: [
          { t: 'Water.', ok: true, why: 'Materials rich in hydrogen, like water and polyethylene, shield better per kilogram.' },
          { t: 'Iron or lead.', why: 'Heavy metals produce more secondary particles when cosmic rays break up their nuclei.' },
          { t: 'They all shield equally well.', why: 'They do not: materials rich in hydrogen work better per kilogram than metals.' } ] },
        { q: 'Mission Control warns of a solar particle event. What do you do?', a: [
          { t: 'Go inside and stay at the bunk, under the bags.', ok: true, why: 'These bursts of protons from the Sun are easier to stop than cosmic rays, so the bags cut the dose.' },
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
          { t: 'About 4.5 kg', why: 'The molecule has two hydrogen atoms, but they are light: almost 90 % of the mass of water is oxygen.' },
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
        live: (s, e) => { const L = MS.sim.last(), kw = (L.kw && L.kw.elec) || 0; const o2 = kw / 6.3 * 0.889 * 24.66; return `Electrolyser now ${f(kw, 2)} kW → about <b>${f(o2, 1)} kg O₂ per sol</b> if it kept running at this rate for a whole sol.`; } },
    },
  ];
  // Hints (💡, decision of 18 Dec 2026): every question gets a step-by-step hint; calculations show the formula,
  // the values with units and the order of the steps, but leave the last step to the player.
  const HINTS = {
    dust: [
      ['Both rows face the same sky at the same moment, so the same sunlight reaches them.', 'The rows are fixed. What differs between a row brushed yesterday and one that was not?', 'Panel power: P = G · A · η · (1 − dust). G, A and η are the same for both rows; only the dust term differs.'],
      ['Loss per sol: 0.2 % = 0.002 of the output.', 'Number of sols: 100.', 'While the losses stay small they simply add up: total ≈ 100 × 0.2 %.', 'Compare your result with the three answers.'],
      ['What on Mars moves across the ground and can lift dust?', 'Think of the dust storms and of the whirlwinds you can see on the plain.'],
    ],
    heat: [
      ['Heat travels in three ways: conduction (through matter), convection (carried by a moving gas or liquid) and radiation (infrared light).', 'Which of the three needs no air at all?', 'Stefan–Boltzmann law: P/A = ε σ T⁴, σ = 5.67·10⁻⁸ W/(m²·K⁴). A black surface at T = 294 K radiates about 424 W/m².'],
      ['Heat loss of the habitat: P = U·A · (T<sub>in</sub> − T<sub>out</sub>).', 'Radiation: P/A = ε σ T⁴. Which factor does a shiny surface change: ε, σ or T?', 'A smaller ε means less infrared from every square metre, so U·A (W/K) gets smaller.'],
      ['When the temperature stays steady, heat in = heat out.', 'Heat in: the equipment (most of the electrical energy it uses ends as heat) and your body (roughly 100 W).', 'Heat out through the walls: U·A · (T<sub>in</sub> − T<sub>out</sub>).', 'If the heat coming in is larger than the wall loss, the rest must be pumped out, or the room warms up.'],
    ],
    pressure: [
      ['Water boils when its vapour pressure equals the pressure around it.', 'At 101 kPa that happens at 100 °C; at the triple point, 0.61 kPa, at 0.01 °C.', '0.8 kPa is only a little above 0.61 kPa, so the boiling point is only a little above 0.01 °C.'],
      ['Armstrong limit: 6.3 kPa, the vapour pressure of water at 37 °C.', 'Mars: under 1 kPa, far below 6.3 kPa.', 'Which body fluids are open to the pressure around you, and which are held under pressure inside the body?'],
      ['In thin, dry air, ice far below 0 °C does not melt: it turns straight into vapour (sublimation).', 'What could slow down the vapour escaping from the ice surface?'],
    ],
    weight: [
      ['Weight: W = m · g.', 'Mars: W = 60 kg × 3.73 m/s² ≈ 224 N.', 'Earth: W = 60 kg × 9.81 m/s² ≈ 589 N.', 'Ratio: 224 N ÷ 589 N, or simply 3.73 ÷ 9.81.'],
      ['Newton\'s second law: F = m · a.', 'Does m or a depend on gravity? m is the mass, a is the change of speed you want each second.', 'Same m and same a (stopping in the same time) → the same F.'],
      ['Weight (m · g) is smaller here; inertia (m) is not.', 'What makes a swinging 60 kg load dangerous: its weight or its mass?'],
    ],
    radiation: [
      ['What shields us from cosmic rays on Earth? Think of two things around the planet.', 'Mars: no global magnetic field, and a surface pressure under 1 kPa (Earth: 101 kPa).'],
      ['A cosmic-ray nucleus that hits a heavy nucleus (iron, lead) can break it into many secondary particles.', 'A hydrogen nucleus is a single proton: it cannot break into fragments.', 'Which of the answers holds the most hydrogen per kilogram?'],
      ['Solar particle events are mostly protons, easier to stop than galactic cosmic rays.', 'Particles that are easier to stop need less material.', 'Where is there the most material between you and space?'],
    ],
    electrolysis: [
      ['Molar masses: H₂O 18 g/mol, H₂ 2 g/mol, O₂ 32 g/mol.', '2 H₂O → 2 H₂ + O₂: 36 g of water give 32 g of O₂.', 'Share of oxygen: 32 ÷ 36 = 0.889.', 'm(O₂) = 9 kg × 0.889 = ?'],
      ['Energy is conserved: splitting water and burning hydrogen back to water are the same process run in opposite directions.', 'Burning hydrogen releases 286 kJ per mole of water formed.', 'Per kilogram: 1000 g ÷ 18 g/mol = 55.6 mol; 55.6 mol × 286 kJ/mol ≈ 15.9 MJ; 15.9 MJ ÷ 3.6 MJ/kWh ≈ 4.4 kWh.'],
      ['Efficiency: η = useful energy ÷ energy supplied = 4.4 kWh ÷ 6.3 kWh ≈ 0.70.', 'The other 30 % is not destroyed: energy is conserved.', 'In what form do electrical machines usually lose energy?'],
    ],
  };
  // ◆ Hard difficulty (decision of 18 Dec 2026): one extra multi-step calculation per topic. All are upper-secondary
  // physics (no calculus); they are "hard" because they need several steps and unit care. They count towards
  // mastering a topic only in hard difficulty.
  const HARD = {
    dust: { q: 'One row has A = 10 m² of panels with an efficiency η = 24 %. G = 400 W/m² of sunlight reaches it, and dust dims it by 20 %. What power does the row give?',
      hint: ['P = G · A · η · (1 − dust)', 'G = 400 W/m², A = 10 m², η = 0.24, dust = 0.20', 'P = 400 W/m² × 10 m² × 0.24 × (1 − 0.20)', 'Check the unit: W/m² × m² = W.'],
      a: [
        { t: 'About 770 W', ok: true, why: '400 W/m² × 10 m² = 4,000 W of sunlight; × 0.24 = 960 W; × (1 − 0.20) = 768 W.' },
        { t: 'About 960 W', why: 'That is the clean row. The dust takes away 20 % of it: 960 W × 0.80 = 768 W.' },
        { t: 'About 190 W', why: 'Dust dims the light by 20 %, so 80 % of it still counts: multiply by (1 − 0.20) = 0.80, not by 0.20.' },
        { t: 'About 3.2 kW', why: 'The panels turn only η = 24 % of the light into electricity: multiply by 0.24 as well.' } ] },
    heat: { q: 'A surface radiates P/A = ε σ T⁴. If its absolute temperature fell by half, from 294 K to 147 K, how much would it radiate per square metre?',
      hint: ['P/A = ε σ T⁴: the temperature appears to the fourth power.', 'Use kelvin, not °C: 294 K → 147 K is exactly half.', 'ε and σ stay the same, so P/A changes by the factor (1/2)⁴ = 1/2 × 1/2 × 1/2 × 1/2 = ?'],
      a: [
        { t: 'A sixteenth as much', ok: true, why: '(147/294)⁴ = (1/2)⁴ = 1/16. A colder surface radiates far less: about 424 W/m² at 294 K, only about 26 W/m² at 147 K (for ε = 1).' },
        { t: 'Half as much', why: 'That would be true if P/A grew in proportion to T. In the Stefan–Boltzmann law T is raised to the fourth power.' },
        { t: 'A quarter as much', why: 'That is (1/2)², the square. The law has T⁴: (1/2)⁴ = 1/16.' },
        { t: 'The same, because ε and σ do not change', why: 'ε and σ stay the same, but T⁴ changes: (1/2)⁴ = 1/16.' } ] },
    pressure: { q: 'Inside the habitat the pressure is 70 kPa, outside 0.7 kPa. What is the net outward force on a window measuring 0.50 m × 0.50 m?',
      hint: ['Pressure is force per area: p = F / A, so F = Δp · A.', 'Δp = 70 kPa − 0.7 kPa = 69.3 kPa = 69,300 Pa.', 'A = 0.50 m × 0.50 m = 0.25 m².', 'F = 69,300 Pa × 0.25 m² (1 Pa × 1 m² = 1 N).'],
      a: [
        { t: 'About 17 kN', ok: true, why: 'F = 69,300 Pa × 0.25 m² ≈ 17,300 N, as much as the weight of about 1.8 tonnes on Earth. Habitat windows must be thick and well supported.' },
        { t: 'About 17 N', why: 'The pressure must be in pascals: 69.3 kPa = 69,300 Pa. With kPa in the formula the force comes out 1000 times too small.' },
        { t: 'About 35 kN', why: 'The area is 0.50 m × 0.50 m = 0.25 m², not 0.50 m².' },
        { t: 'About 69 kN', why: 'That is the force on a whole square metre. Multiply by the window\'s area, 0.25 m².' } ] },
    weight: { q: 'You drop a wrench from a height of 1.5 m. How long does it take to reach the ground on Mars? (Ignore air resistance.)',
      hint: ['Free fall from rest: h = ½ g t², so t = √(2h / g).', 'h = 1.5 m, g = 3.73 m/s².', '2h / g = 3.0 m ÷ 3.73 m/s² ≈ 0.80 s².', 't = √(0.80 s²) = ?'],
      a: [
        { t: 'About 0.9 s', ok: true, why: 't = √(2 × 1.5 m / 3.73 m/s²) = √0.80 s² ≈ 0.90 s. On Earth it would take √(3.0 / 9.81) ≈ 0.55 s: things fall more slowly here, so you have more time to catch them.' },
        { t: 'About 0.55 s', why: 'That is the time on Earth, with g = 9.81 m/s². On Mars g = 3.73 m/s².' },
        { t: 'About 0.8 s', why: '0.80 s² is t², not t. Take the square root: √0.80 ≈ 0.90 s.' },
        { t: 'About 0.63 s', why: 'The factor 2 is missing: from h = ½ g t² you get t = √(2h / g), not √(h / g).' } ] },
    radiation: { q: 'Outside, the dose rate is 0.67 mSv per day (24 h). The habitat lets through half of it. In one sol (24.66 h) you spend 4 h outside and the rest inside. What dose do you get in that sol?',
      hint: ['Dose rate outside: 0.67 mSv ÷ 24 h ≈ 0.028 mSv per hour.', 'Outside: 4 h × 0.028 mSv/h.', 'Inside: (24.66 h − 4 h) × 0.028 mSv/h × 0.5.', 'Add the two parts.'],
      a: [
        { t: 'About 0.40 mSv', ok: true, why: 'Outside 4 h × 0.0279 mSv/h ≈ 0.11 mSv; inside 20.66 h × 0.0279 mSv/h × 0.5 ≈ 0.29 mSv; together about 0.40 mSv.' },
        { t: 'About 0.69 mSv', why: 'That is a whole sol outside: 24.66 h × 0.0279 mSv/h. Inside, the habitat halves the dose.' },
        { t: 'About 0.34 mSv', why: 'That is a whole sol inside. For the 4 hours outside you get the full rate.' },
        { t: 'About 0.11 mSv', why: 'That is only the time outside. You also get a dose inside, half the outside rate, for the other 20.66 hours.' } ] },
    electrolysis: { q: 'The electrolyser draws 3 kW for 6 hours and needs 6.3 kWh per kilogram of water. How much oxygen does it make?',
      hint: ['Energy: E = P · t = 3 kW × 6 h = 18 kWh.', 'Water split: 18 kWh ÷ 6.3 kWh/kg ≈ 2.86 kg.', 'Oxygen is 0.889 of the mass of water: 2.86 kg × 0.889 = ?'],
      a: [
        { t: 'About 2.5 kg', ok: true, why: '18 kWh ÷ 6.3 kWh/kg = 2.86 kg of water; × 0.889 = 2.54 kg of O₂ (and 0.32 kg of H₂).' },
        { t: 'About 2.9 kg', why: 'That is the water split. Only 0.889 of its mass is oxygen.' },
        { t: 'About 0.32 kg', why: 'That is the hydrogen, 0.111 of the water. The oxygen is the heavy part.' },
        { t: 'About 16 kg', why: 'Kilowatt-hours are not kilograms: first divide the energy by 6.3 kWh per kg to get the water.' } ] },
  };
  topics.forEach(T => {
    T.questions.forEach((Q, i) => { Q.hint = HINTS[T.id][i]; });
    const H = HARD[T.id]; if (H) T.questions.push(Object.assign({ hard: true }, H));
  });
  topics.sort((a, b) => Object.keys(SEQ).indexOf(a.id) - Object.keys(SEQ).indexOf(b.id));      // simple topics first (F1 suggests the first one open)
  const hardOn = s => !!s && s.difficulty === 'hard';
  // the questions that count in the current difficulty (indexes into T.questions)
  function visible(s, T) { return SEQ[T.id].filter(i => !T.questions[i].hard || hardOn(s)); }

  const byId = {}; topics.forEach(t => { byId[t.id] = t; });
  function forKind(kind) { return topics.find(t => t.kinds.includes(kind)); }
  function st(s, id) { if (!s.study) s.study = {}; if (!s.study[id]) s.study[id] = { stage: 0, done: [], wrong: {}, order: {} }; return s.study[id]; }
  function mastered(s, id) { return !!(s.study && s.study[id] && s.study[id].stage >= 2); }
  return { topics, byId, forKind, st, mastered, visible, hardOn, HINTS, HARD };
})();
