/* Mesa Station — the physics handbook (K): every quantity the game uses, with symbol, unit, one plain sentence, typical values
   on Earth and on Mars and a worked example; the abbreviations; Czech names, hidden until asked for.
   Open from the first minute, unlike the notes. Symbols on the screen carry data-term="id": a click opens a small card.
   Ids match the quantities of the first days (mission.js, Q) and the notes (notes.js). */
window.MS = window.MS || {};

MS.handbook = (function () {
  const D = MS.data, U = MS.util, f = U.f, k = v => Math.round(v).toLocaleString('en-GB');
  const S = () => MS.state.get(), last = () => MS.sim.last() || {};
  const EARTH_YEAR_DOSE = 3;   // mSv, as in the radiation note

  // id, sym, name, cz, unit, mean, earth, mars, f (formula), ex (worked example), now (s, e), notes (ids), hard (beyond upper-secondary physics)
  const GROUPS = [
    { name: 'Time and distance', list: [
      { id: 't', sym: 't', name: 'time', cz: 'čas', unit: 'second, s; hour, h (1 h = 3,600 s)', mean: 'How long something lasts.', earth: 'One day: 24 h = 86,400 s', mars: 'One sol: 24 h 39 min 35 s = 88,775 s',
        f: 't = amount ÷ rate of use', ex: 'A full suit holds 0.70 kg of oxygen and you use 0.086 kg an hour: t = 0.70 kg ÷ 0.086 kg/h ≈ <b>8.1 h</b>.', notes: ['sol'] },
      { id: 'sol', sym: 'sol', name: 'sol, a Martian solar day', cz: 'sol, marťanský sluneční den', unit: '1 sol = 24 h 39 min 35 s', mean: 'The time from one Martian noon to the next.', earth: 'One solar day: 24 h', mars: '1 sol ≈ 1.027 Earth days',
        f: 'number of sols = time ÷ length of one sol', ex: 'One Earth year: 365.25 × 86,400 s ÷ 88,775 s ≈ <b>355.5 sols</b>.', now: s => `sol ${s.sol} of ${D.TOTAL_SOLS}`, notes: ['sol'] },
      { id: 'Ls', sym: 'L<sub>s</sub>', name: 'solar longitude', cz: 'solární délka (areocentrická délka Slunce)', unit: 'degree, °', mean: 'The position of Mars in its orbit, as an angle. It tells you the season: northern spring starts at 0°, summer at 90°, autumn at 180° and winter at 270°.', earth: 'About 3 months each', mars: 'Roughly 5 to 6½ months each: the year has 687 Earth days, and the elliptical orbit makes the seasons unequal. To keep the calendar simple, this game moves L<sub>s</sub> at a steady rate',
        f: 'average change = 360° ÷ 668.6 sols ≈ 0.54° a sol', ex: 'In 100 sols: 100 × 0.54° ≈ <b>54°</b>, more than half a season.', now: (s, e) => `${f(e.ls)}°, ${MS.sim.season(e.ls)}`, notes: ['sol', 'storm'] },
      { id: 'c', sym: 'c', name: 'speed of light', cz: 'rychlost světla', unit: 'metres per second, m/s', mean: 'How fast light and radio waves travel through space. Nothing travels faster.', earth: '299,792 km/s', mars: 'The same everywhere in empty space',
        f: 't = d ÷ c', ex: 'Earth at a distance of 1.5 AU: 1.5 × 149.6 million km ÷ 299,792 km/s ≈ 749 s ≈ <b>12.5 min</b> one way.', now: (s, e) => `a message takes ${f(e.delayMin, 1)} min one way`, notes: ['light'] },
      { id: 'AU', sym: 'AU', name: 'astronomical unit', cz: 'astronomická jednotka', unit: '1 AU = 149.6 million km', mean: 'The average distance between Earth and the Sun, used as a ruler for the Solar System.', earth: '1 AU from the Sun', mars: '1.524 AU from the Sun on average',
        f: 'sunlight ∝ 1 ÷ distance²', ex: 'Mars gets 1 ÷ 1.524² ≈ <b>0.43</b> of the sunlight that reaches Earth.', now: (s, e) => `Earth is ${f(e.au, 2)} AU away`, notes: ['light', 'solar'] },
    ] },
    { name: 'Mass and force', list: [
      { id: 'm', sym: 'm', name: 'mass', cz: 'hmotnost', unit: 'kilogram, kg', mean: 'How much matter there is, and how hard it is to start or stop it moving.', earth: 'A litre of water: 1 kg', mars: 'A litre of water: 1 kg. Mass does not change.',
        f: 'm = W ÷ g', ex: 'A rock pulls down with 224 N on Mars: m = 224 N ÷ 3.73 N/kg ≈ <b>60 kg</b>, the most you can carry.', now: s => `you are carrying ${MS.items.mass(s.carry)} kg`, notes: ['weight'] },
      { id: 'W', sym: 'W', name: 'weight', cz: 'tíhová síla', unit: 'newton, N', mean: 'The force of gravity on a mass. Do not confuse the symbol W with the unit W (watt).', earth: '60 kg weighs 589 N', mars: '60 kg weighs 224 N',
        f: 'W = m · g', ex: 'A 40 kg bag of regolith: 40 kg × 3.73 N/kg ≈ <b>149 N</b> here; on Earth 40 × 9.81 ≈ 392 N.', now: s => `your load weighs ${f(MS.items.mass(s.carry) * D.G)} N`, notes: ['weight'] },
      { id: 'g', sym: 'g', name: 'gravitational field strength', cz: 'intenzita tíhového pole, tíhové zrychlení', unit: 'newtons per kilogram, N/kg (the same as m/s²)', mean: 'How strongly gravity pulls on each kilogram. It is also the acceleration of a falling body where there is no air drag.', earth: '9.81 N/kg', mars: '3.73 N/kg, 38 % of Earth’s',
        f: 't = √(2h ÷ g)', ex: 'A wrench dropped from 1.5 m takes √(2 × 1.5 ÷ 3.73) ≈ <b>0.90 s</b> to fall; on Earth 0.55 s.', notes: ['weight'] },
      { id: 'rho', sym: 'ρ (rho)', name: 'density', cz: 'hustota', unit: 'kilograms per cubic metre, kg/m³', mean: 'The mass of one cubic metre of a substance.', earth: 'Air at sea level: about 1.2 kg/m³', mars: 'Air: about 0.016 kg/m³, some 75 times less dense',
        f: 'ρ = m ÷ V', ex: 'The habitat holds about 124 kg of air in 150 m³: 124 ÷ 150 ≈ <b>0.83 kg/m³</b>.', notes: ['storm', 'heat'] },
      { id: 'q', sym: '½ρv²', name: 'dynamic pressure', cz: 'dynamický tlak', unit: 'pascal, Pa', mean: 'The push of moving air on each square metre that stands in its way.', earth: 'A 30 m/s storm: about 540 Pa', mars: 'The same wind: about 7 Pa',
        f: '½ · ρ · v²', ex: '½ × 0.016 kg/m³ × (30 m/s)² ≈ <b>7 Pa</b>, as much as a gentle breeze on Earth.', notes: ['storm'] },
    ] },
    { name: 'Gases and pressure', list: [
      { id: 'p', sym: 'p', name: 'pressure', cz: 'tlak', unit: 'pascal, Pa (1 N on 1 m²); 1 kPa = 1,000 Pa', mean: 'The force of a gas on each square metre of a surface.', earth: 'At sea level: about 101 kPa', mars: 'About 0.6 to 0.9 kPa outside, 70 kPa in the habitat',
        f: 'F = p · A', ex: 'The pressure difference on a window of 0.25 m² is about 69,300 Pa: F = 69,300 × 0.25 ≈ <b>17,300 N</b> outwards.', now: (s, e) => `inside ${f(s.base.habP, 1)} kPa, outside ${f(e.pres, 2)} kPa`, notes: ['pressure', 'airlock'] },
      { id: 'pp', sym: 'p<sub>O₂</sub>, p<sub>CO₂</sub>', name: 'partial pressure', cz: 'parciální tlak', unit: 'kilopascal, kPa', mean: 'The part of the pressure that comes from one gas in a mixture. The parts add up to the whole.', earth: 'Oxygen: about 21 kPa; CO₂: about 0.04 kPa', mars: 'Outside, oxygen: about 0.001 kPa; CO₂: 95 % of the total',
        f: 'p = p<sub>O₂</sub> + p<sub>CO₂</sub> + p<sub>N₂</sub> + …', ex: 'Oxygen is 21 % of Earth’s air: 0.21 × 101 kPa ≈ <b>21 kPa</b>.', now: s => `O₂ ${f(s.base.pO2, 1)} kPa, CO₂ ${f(s.base.pCO2, 2)} kPa in the cabin`, notes: ['co2'] },
      { id: 'V', sym: 'V', name: 'volume', cz: 'objem', unit: 'cubic metre, m³; litre, L (1 m³ = 1,000 L)', mean: 'The space something takes up.', earth: 'A litre of water is a cube with 10 cm sides', mars: 'The same; the habitat holds 150 m³ of air, the airlock 6 m³',
        f: 'V = m ÷ ρ', ex: '120 kg of water: 120 kg ÷ 1,000 kg/m³ = <b>0.12 m³</b> = 120 L.', notes: ['airlock'] },
      { id: 'n', sym: 'n', name: 'amount of substance', cz: 'látkové množství', unit: 'mole, mol (6.022·10²³ particles)', mean: 'How many particles there are, counted in moles.', earth: 'One mole of water: 18 g', mars: 'The same everywhere',
        f: 'n = m ÷ M', ex: '1 kg of CO₂ (M = 44 g/mol): 1,000 g ÷ 44 g/mol ≈ <b>22.7 mol</b>, what you breathe out in a sol.', notes: ['airlock', 'co2'] },
      { id: 'M', sym: 'M', name: 'molar mass', cz: 'molární hmotnost', unit: 'grams per mole, g/mol', mean: 'The mass of one mole of a substance.', earth: 'Air: about 29 g/mol', mars: 'Air: about 43 g/mol, because it is nearly all CO₂',
        f: 'M(H₂O) = 2 × 1 + 16 = 18 g/mol', ex: 'Oxygen is 16 of the 18 parts of water, so 1 kg of water gives 16 ÷ 18 ≈ <b>0.889 kg</b> of oxygen.', notes: ['electrolysis', 'sabatier'] },
      { id: 'R', sym: 'R', name: 'molar gas constant', cz: 'molární plynová konstanta', unit: '8.314 J/(mol·K)', mean: 'The constant that links pressure, volume, amount and temperature for a gas.', earth: '8.314 J/(mol·K)', mars: 'The same everywhere',
        f: 'p · V = n · R · T', ex: 'The airlock, 6 m³ at 70,000 Pa and 294 K: n = 70,000 × 6 ÷ (8.314 × 294) ≈ <b>172 mol</b>.', notes: ['airlock', 'leak'] },
    ] },
    { name: 'Energy and electricity', list: [
      { id: 'E', sym: 'E', name: 'energy', cz: 'energie', unit: 'joule, J; kilowatt-hour, kWh (1 kWh = 3.6 MJ)', mean: 'Power multiplied by time. It can be stored, and it is never lost, only passed on or converted.', earth: 'Boiling a litre of tap water: about 0.1 kWh', mars: 'Life support for one sol: about 22 kWh',
        f: 'E = P · t', ex: 'Life support: 0.9 kW × 24.66 h ≈ <b>22 kWh</b> per sol.', now: s => `${f(s.base.battery)} of ${s.base.batCap} kWh in the battery`, notes: ['energy'] },
      { id: 'P', sym: 'P', name: 'power', cz: 'výkon, příkon', unit: 'watt, W (1 J each second); 1 kW = 1,000 W', mean: 'How fast energy is delivered or used.', earth: 'An electric kettle: about 2 kW', mars: 'Life support: 0.9 kW; the electrolyser: 3 kW',
        f: 'P = E ÷ t', ex: 'You eat 10.5 MJ in a sol: 10,500,000 J ÷ 88,775 s ≈ <b>118 W</b>.', now: () => `making ${f(last().gen || 0, 1)} kW, using ${f(Object.values(last().kw || {}).reduce((a, x) => a + x, 0), 1)} kW`, notes: ['energy'] },
      { id: 'eta', sym: 'η (eta)', name: 'efficiency', cz: 'účinnost', unit: 'no unit, or %', mean: 'The useful share of the energy that goes in.', earth: 'A petrol car engine: roughly 20 to 40 %', mars: 'Your solar panels: 24 %; the reactor: 25 %; the electrolyser: 70 %',
        f: 'η = useful output ÷ input', ex: 'The reactor makes 10 kW of electricity from 40 kW of heat: 10 ÷ 40 = <b>0.25</b> = 25 %.', notes: ['solar', 'reactor'] },
      { id: 'rate', sym: 'rate', name: 'rate of use', cz: 'spotřeba za jednotku času', unit: 'kilograms per hour or per sol, kg/h, kg/sol', mean: 'How much is used up in each unit of time.', earth: 'A person with normal activity needs about 0.8 kg of oxygen a day', mars: 'The same inside: 0.84 kg a sol in this game; in the suit 0.086 kg an hour',
        f: 'amount = rate × time', ex: 'Eight hours in the suit: 0.24 kg/h × 8 h = <b>1.92 kg</b> of water, about 1.9 L.', notes: ['body'] },
      { id: 'kcal', sym: 'kcal', name: 'food energy', cz: 'energetická hodnota potravin', unit: 'kilocalorie, kcal (1 kcal = 4.184 kJ)', mean: 'The energy the body gets from food.', earth: 'An adult: roughly 2,000 to 2,500 kcal a day', mars: '2,500 kcal a sol; outside in the suit about 254 kcal an hour',
        f: '1 kcal = 4.184 kJ', ex: '2,500 kcal × 4.184 kJ = 10,460 kJ ≈ <b>10.5 MJ</b>.', notes: ['body'] },
    ] },
    { name: 'Sunlight and dust', list: [
      { id: 'G', sym: 'G', name: 'irradiance', cz: 'intenzita ozáření (hustota dopadajícího zářivého toku)', unit: 'watts per square metre, W/m²', mean: 'The power of the sunlight that falls on each square metre.', earth: 'Above the air: 1,361 W/m²; on the ground at noon on a clear day, about 1,000', mars: 'Above the air: about 490 to 713 W/m²; on the ground less, depending on the dust',
        f: 'P = G · A · η · (1 − dust)', ex: 'One clean row of 10 m² in 400 W/m²: 400 × 10 × 0.24 = <b>960 W</b>.', now: (s, e) => `${f(e.panelG)} W/m² on your panels`, notes: ['solar'] },
      { id: 'A', sym: 'A', name: 'area', cz: 'plocha, obsah', unit: 'square metre, m²', mean: 'The size of a surface.', earth: 'A door: about 2 m²', mars: 'One row of your panels: 10 m²',
        f: 'A = length × width', ex: 'Eight rows of panels: 8 × 10 m² = <b>80 m²</b>.', now: s => `${s.base.rows * 10} m² of panels`, notes: ['solar'] },
      { id: 'dust', sym: 'dust', name: 'dust coverage', cz: 'zaprášení (podíl zastíněného světla)', unit: 'no unit, or %', mean: 'The share of the sunlight that dust on the panels blocks.', earth: 'Rain washes panels clean', mars: 'Grows by about 0.2 % a sol; no rain, only wind and your brush',
        f: 'light that gets through = 1 − dust', ex: 'With 30 % dust, 960 W falls to 960 × (1 − 0.30) = <b>672 W</b>.', now: s => `${f(s.base.dust.slice(0, s.base.rows).reduce((a, x) => a + x, 0) / s.base.rows * 100)} % on average`, notes: ['dust', 'eds'] },
      { id: 'tau', sym: 'τ (tau)', name: 'optical depth of the dust', cz: 'optická tloušťka (optická hloubka)', unit: 'no unit', mean: 'How strongly the dust in the air weakens the light: 0 would be perfectly clear air. The same letter also stands for the time constant.', earth: 'Clean air: about 0.1', mars: 'Clear season: about 0.4; a planet-wide storm: above 5',
        f: 'direct light left = e<sup>−τ</sup> (Sun overhead)', ex: 'At τ = 1: e<sup>−1</sup> ≈ <b>0.37</b>, so 37 % of the direct light gets through; at τ = 5 less than 1 %.', now: (s, e) => `τ = ${f(e.tau, 2)}`, notes: ['solar', 'storm'], hard: true },
    ] },
    { name: 'Heat', list: [
      { id: 'T', sym: 'T', name: 'temperature', cz: 'teplota', unit: 'degree Celsius, °C; kelvin, K (K = °C + 273.15)', mean: 'How hot or cold something is. Gas and radiation formulas need kelvins; a difference is the same number in °C and K.', earth: 'Average near the ground: about 15 °C', mars: 'Average: about −59 °C; at the Viking 1 site from −89 °C at dawn to −31 °C in the afternoon',
        f: 'T(K) = T(°C) + 273.15', ex: 'The cabin at 21 °C: 21 + 273.15 ≈ <b>294 K</b>.', now: (s, e) => `inside ${f(s.base.habT, 1)} °C, outside ${f(e.tOut)} °C`, notes: ['temperature', 'heat'] },
      { id: 'UA', sym: 'U·A', name: 'heat loss per kelvin', cz: 'měrná tepelná ztráta (součinitel prostupu tepla × plocha)', unit: 'watts per kelvin, W/K', mean: 'How many watts escape through all the walls for each kelvin of difference between inside and outside. U alone is the value for one square metre.', earth: 'U of a good triple-glazed window: about 0.8 W/(m²·K)', mars: 'For your habitat see “Now”',
        f: 'P = U·A · (T<sub>in</sub> − T<sub>out</sub>)', ex: 'With U·A = 30 W/K and a temperature difference of 80 K: 30 × 80 = 2,400 W = <b>2.4 kW</b>.', now: s => `U·A = ${f(MS.sim.habUA(s), 1)} W/K`, notes: ['heat', 'balance'] },
      { id: 'C', sym: 'C', name: 'heat capacity', cz: 'tepelná kapacita', unit: 'joules per kelvin, J/K', mean: 'The energy needed to warm a whole object by one kelvin.', earth: 'A litre of water: about 4.2 kJ/K', mars: 'Your habitat with its equipment: 3.0 MJ/K',
        f: 'E = C · ΔT', ex: 'To warm the habitat by 5 K: 3.0 MJ/K × 5 K = 15 MJ ≈ <b>4.2 kWh</b>, plus what the walls lose meanwhile.', notes: ['balance'] },
      { id: 'cs', sym: 'c', name: 'specific heat capacity', cz: 'měrná tepelná kapacita', unit: 'kJ/(kg·K)', mean: 'The energy needed to warm one kilogram of a substance by one kelvin. The same letter also stands for the speed of light.', earth: 'Water: 4.18 kJ/(kg·K)', mars: 'Ice from −60 °C to 0 °C: about 1.9 kJ/(kg·K)',
        f: 'E = m · c · ΔT', ex: 'Ice, 1 kg from −60 °C to 0 °C: 1 × 1.9 × 60 ≈ <b>114 kJ</b>.', notes: ['melt'] },
      { id: 'Lh', sym: 'L', name: 'specific latent heat', cz: 'měrné skupenské teplo', unit: 'kJ/kg', mean: 'The energy needed to melt or boil away one kilogram without changing its temperature.', earth: 'Melting ice: 334 kJ/kg', mars: 'The same; boiling away liquid methane: 510 kJ/kg, oxygen: 213 kJ/kg',
        f: 'E = m · L', ex: '25 kg of ice at 0 °C: 25 × 334 kJ = 8,350 kJ ≈ <b>2.3 kWh</b>.', notes: ['melt', 'cryo'] },
      { id: 'eps', sym: 'ε (epsilon)', name: 'emissivity', cz: 'emisivita', unit: 'no unit, from 0 to 1', mean: 'How well a surface gives off heat radiation, compared with a perfect black body.', earth: 'Human skin: about 0.98; polished aluminium: below 0.1', mars: 'The same materials; the radiator of the reactor: 0.9',
        f: 'P ÷ A = ε · σ · T⁴, σ = 5.67·10⁻⁸ W/(m²·K⁴)', ex: 'A radiator at 400 K: 0.9 × 5.67·10⁻⁸ × 400⁴ ≈ <b>1,300 W</b> from each square metre.', notes: ['heat', 'reactor'] },
      { id: 'tc', sym: 'τ (tau)', name: 'time constant', cz: 'časová konstanta', unit: 'hour, h', mean: 'How long an exponential change takes to go 63 % of the way to its final value. The same letter also stands for optical depth.', earth: 'A cup of tea cooling: roughly half an hour to an hour', mars: 'For your habitat see “Now”',
        f: 'τ = C ÷ (U·A)', ex: 'With 3.0 MJ/K and 30 W/K: 3,000,000 ÷ 30 = 100,000 s ≈ <b>28 h</b>.', now: s => `about ${f(MS.sim.P.HAB_C / MS.sim.habUA(s) / 3600)} h`, notes: ['balance'], hard: true },
    ] },
    { name: 'Radiation', list: [
      { id: 'dose', sym: 'H', name: 'dose equivalent', cz: 'dávkový ekvivalent', unit: 'sievert, Sv; 1 mSv = 0.001 Sv', mean: 'How much radiation the body has received, weighted by how harmful that kind of radiation is.', earth: `Natural background: about ${EARTH_YEAR_DOSE} mSv in a whole year`, mars: `On the surface: about ${f(MS.sim.P.DOSE_DAY, 2)} mSv a day`,
        f: 'dose = dose rate × time', ex: 'Four hours outside: 4 h × 0.028 mSv/h ≈ <b>0.11 mSv</b>.', now: s => `${f(s.dose.total, 1)} mSv so far; NASA’s career limit is 600 mSv`, notes: ['radiation'] },
      { id: 'dr', sym: 'mSv/h', name: 'dose rate', cz: 'dávkový příkon', unit: 'millisieverts per hour, mSv/h', mean: 'How fast you are receiving a dose now.', earth: 'About 0.0003 mSv/h', mars: 'About 0.028 mSv/h outside; much more in a solar particle event',
        f: 'dose rate = dose ÷ time', ex: '0.67 mSv ÷ 24 h ≈ <b>0.028 mSv/h</b>.', now: () => `${f(last().doseRate || 0, 3)} mSv/h where you are`, notes: ['radiation'] },
    ] },
    { name: 'Rockets', list: [
      { id: 'dv', sym: 'Δv', name: 'change in speed (delta-v)', cz: 'změna rychlosti (delta v)', unit: 'metres per second, m/s; km/s', mean: 'How much a rocket can change its speed with the propellant it carries.', earth: 'To a low orbit: roughly 9.4 km/s, with the losses on the way', mars: 'To a low orbit: about 4.1 km/s',
        f: 'Δv = I<sub>sp</sub> · g₀ · ln(m₀ ÷ m<sub>f</sub>)', ex: 'If the full rocket has 3 times the mass of the empty one and I<sub>sp</sub> = 380 s: 380 × 9.81 × ln 3 ≈ <b>4,100 m/s</b>.', notes: ['rocket'], hard: true },
      { id: 'Isp', sym: 'I<sub>sp</sub>', name: 'specific impulse', cz: 'specifický impulz', unit: 'second, s', mean: 'How well an engine uses its propellant: the higher it is, the more speed the rocket gains from each kilogram.', earth: 'Methane–oxygen engine at sea level: roughly 330 to 350 s', mars: 'In near-vacuum: about 380 s for an engine built for it',
        f: 'exhaust speed = I<sub>sp</sub> · g₀', ex: '380 s × 9.81 m/s² ≈ <b>3,700 m/s</b>.', notes: ['rocket'], hard: true },
    ] },
  ];
  const ABBR = [
    ['EVA', 'extravehicular activity: work outside in a space suit', 'výstup, práce mimo stanici ve skafandru'],
    ['HAB-01', 'the habitat, the pressurised home of the base', 'obytný modul'],
    ['O₂, CO₂, H₂', 'oxygen, carbon dioxide, hydrogen', 'kyslík, oxid uhličitý, vodík'],
    ['CH₄', 'methane, the fuel you make', 'metan'],
    ['LOX', 'liquid oxygen, kept at about −183 °C', 'kapalný kyslík'],
    ['EDS', 'electrodynamic dust shield: it moves dust off a panel with an electric field', 'elektrodynamický protiprachový štít'],
    ['KRP-1', 'the name of the fission reactor of the base', 'název štěpného reaktoru základny'],
    ['ISRU', 'in-situ resource utilisation: making what you need from what is there', 'využití místních zdrojů'],
    ['MLI', 'multi-layer insulation: many thin, shiny sheets that keep heat in', 'vícevrstvá izolace'],
    ['%', 'per cent, parts in a hundred: 20 % = 0.20', 'procento'],
    ['k, M, m', 'prefixes of units: kilo = 1,000; mega = 1,000,000; milli = 0.001', 'předpony kilo, mega, mili'],
    ['Δ (delta)', 'a change or difference: ΔT = temperature difference', 'změna, rozdíl'],
    ['≈', 'is about equal to', 'přibližně se rovná'],
    ['∝', 'is proportional to', 'je přímo úměrné'],
  ];
  // Czech names of the glossary terms (report.js), by the English term
  const CZ = { 'power': 'výkon, příkon', 'energy': 'energie', 'sol': 'sol, marťanský den', 'solar longitude (Ls)': 'solární délka', 'irradiance': 'intenzita ozáření', 'optical depth (τ)': 'optická tloušťka', 'dust deposition': 'usazování prachu',
    'electrodynamic dust shield': 'elektrodynamický protiprachový štít', 'metabolic rate': 'rychlost metabolismu, energetický výdej', 'dehydration': 'dehydratace', 'triple point': 'trojný bod', 'sublimation': 'sublimace', 'ideal gas law': 'stavová rovnice ideálního plynu',
    'partial pressure': 'parciální tlak', 'pressure-decay test': 'zkouška těsnosti poklesem tlaku', 'choked flow': 'kritické proudění (aerodynamické ucpání)', "Dalton's law": 'Daltonův zákon', 'CO₂ scrubber': 'pohlcovač oxidu uhličitého', 'energy balance': 'energetická bilance',
    'heat capacity': 'tepelná kapacita', 'time constant': 'časová konstanta', 'U-value': 'součinitel prostupu tepla', 'insulation': 'izolace', 'thermal radiation': 'tepelné záření', 'emissivity': 'emisivita', 'scattering': 'rozptyl', 'mass': 'hmotnost', 'weight': 'tíhová síla', 'inertia': 'setrvačnost',
    'specific heat capacity': 'měrná tepelná kapacita', 'latent heat of fusion': 'měrné skupenské teplo tání', 'electrolysis': 'elektrolýza', 'Sabatier reaction': 'Sabatierova reakce', 'catalyst': 'katalyzátor', 'boil-off': 'odpar zkapalněného plynu', 'cryocooler': 'kryogenní chladič',
    'sievert (Sv)': 'sievert', 'galactic cosmic rays': 'galaktické kosmické záření', 'shielding': 'stínění', 'light-time delay': 'zpoždění signálu', 'astronomical unit (AU)': 'astronomická jednotka', 'nuclear fission': 'jaderné štěpení', 'waste heat': 'odpadní teplo',
    'rocket equation': 'Ciolkovského rovnice', 'propellant': 'pohonná látka', 'perchlorate': 'chloristan', 'photosynthesis': 'fotosyntéza', 'photobioreactor': 'fotobioreaktor', 'dust storm': 'prachová bouře', 'dust devil': 'prachový vír' };

  const byId = {}; GROUPS.forEach(g => g.list.forEach(q => { byId[q.id] = q; }));
  // Czech stays hidden until asked for; a second click hides it again
  const cz = t => `<button class="cz" data-cz="${t}" aria-label="Show the Czech name">Czech?</button>`;
  const eq = t => `<div class="eq">${t}</div>`;
  let sel = 'P';

  function html() {
    const s = S(), e = MS.sim.env(s), q = byId[sel];
    const list = GROUPS.map(g => `<div class="note-level">${g.name}</div>${g.list.map(x => `<button class="${x.id === sel ? 'active' : ''}" data-hb="${x.id}"><b>${x.sym}</b> ${x.name}</button>`).join('')}`).join('')
      + `<div class="note-level">Short forms</div><button class="${sel === 'abbr' ? 'active' : ''}" data-hb="abbr">Abbreviations and signs</button>`;
    const body = !q ? `<h2>Abbreviations and signs</h2><table class="hb-t">${ABBR.map(a => `<tr><th>${a[0]}</th><td>${a[1]}</td><td>${cz(a[2])}</td></tr>`).join('')}</table>`
      : `<h2><span class="hb-sym">${q.sym}</span> ${q.name} ${cz(q.cz)}</h2>${q.hard ? '<div class="hard-head">◆ Beyond upper-secondary physics</div>' : ''}
        <p>${q.mean}</p>
        <table class="hb-t"><tr><th>Unit</th><td>${q.unit}</td></tr><tr><th>On Earth</th><td>${q.earth}</td></tr><tr><th>On Mars</th><td>${q.mars}</td></tr>${q.now ? `<tr><th>Now</th><td><b>${q.now(s, e)}</b></td></tr>` : ''}</table>
        <h3>Worked example</h3>${eq(q.f)}<p>${q.ex}</p>
        <div class="row note-next"><span class="muted">Read more:</span>${q.notes.map(id => s.notes[id] ? `<button data-read="${id}">${MS.notes.byId[id].title}</button>` : `<span class="muted">${MS.notes.byId[id].title} (a note still to discover)</span>`).join('')}</div>`;
    return `<div class="notes"><div class="note-list">${list}</div><div class="note-body">${body}</div></div>`;
  }
  const show = id => { sel = id; };

  // ---- the small card beside a symbol on the screen
  let card = null;
  function closeCard() { if (card) { card.remove(); card = null; return true; } return false; }
  function openCard(id, x, y) {
    const q = byId[id], s = S(); if (!q || !s) return closeCard();
    popCard(`<div class="row"><b>${q.sym}</b> <span>${q.name}</span><span class="spacer"></span>${cz(q.cz)}</div><p>${q.mean}</p><p><b>Unit:</b> ${q.unit}</p>${q.now ? `<p><b>Now:</b> ${q.now(s, MS.sim.env(s))}</p>` : ''}<div class="row"><button data-hbopen="${id}">Open in the handbook (K)</button><span class="spacer"></span><button data-termclose="1">Close</button></div>`, x, y);
  }
  function popCard(content, x, y, kind) {
    closeCard(); if (!content) return;
    card = document.createElement('div'); card.id = 'term-card'; card.className = kind || ''; card.innerHTML = content;
    document.body.appendChild(card);
    const w = card.offsetWidth, h = card.offsetHeight;
    const left = kind !== 'device' ? x + 130 : x - w - 10 >= 8 ? x - w - 10 : x - 10;      // the help of a device stands to the left of the list, so that the other names stay in reach
    card.style.left = Math.max(8, Math.min(left, innerWidth - w - 8)) + 'px'; card.style.top = Math.max(8, Math.min(y + 12, innerHeight - h - 8)) + 'px';
  }
  // pointerdown, not click: the panels are redrawn twice a second and a click could fall between two drawings
  document.addEventListener('pointerdown', ev => {
    const t = ev.target.closest && ev.target.closest('[data-term]');
    if (t) { ev.preventDefault(); openCard(t.dataset.term, ev.clientX, ev.clientY); return; }
    const d = ev.target.closest && ev.target.closest('[data-device]');
    if (d) { ev.preventDefault(); popCard(MS.devices.cardHTML(d.dataset.device), d.getBoundingClientRect().left, ev.clientY, 'device'); return; }
    if (card && !card.contains(ev.target)) closeCard();
  }, true);
  document.addEventListener('click', ev => {
    const c = ev.target.closest && ev.target.closest('[data-cz]');
    if (c) { const on = c.classList.toggle('open'); c.textContent = on ? c.dataset.cz : 'Czech?'; c.lang = on ? 'cs' : 'en'; return; }
    const o = ev.target.closest && ev.target.closest('[data-hbopen]'); if (o) { show(o.dataset.hbopen); closeCard(); MS.ui.openConsole('handbook'); return; }
    if (ev.target.closest && ev.target.closest('[data-termclose], #term-card [data-read]')) closeCard();
  });
  const term = (id, t) => `<span class="term" data-term="${id}" title="What is this?">${t}</span>`;
  return { GROUPS, ABBR, CZ, byId, html, show, term, cz, openCard, popCard, closeCard };
})();
