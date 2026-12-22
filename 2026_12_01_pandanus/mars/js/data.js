/* Mesa Station — constants, places, parts, minerals, messages
   Physical values marked in docs/PHYSICS.md: ✓ measured/established, ~ model or estimate. */
window.MS = window.MS || {};

MS.data = {
  SOL_MIN: 1479.58,          // ✓ 24 h 39 min 35 s
  TOTAL_SOLS: 355,           // ✓ 365.25 Earth days ≈ 355.5 sols
  ARRIVAL_MIN: 1479.58 / 2,  // rescue lands at local noon of sol 355
  LAT: 42,                   // Deuteronilus Mensae region, ~40–48° N
  LS0: 100,                  // start: early northern summer
  LS_PER_SOL: 360 / 668.6,   // ✓ mean rate (eccentricity ignored)
  OBLIQUITY: 25.19,          // ✓
  ECC: 0.0934,               // ✓
  S_MEAN: 586,               // ✓ W/m² at 1.524 AU
  G: 3.73, G_EARTH: 9.81,    // ✓ Mars: NASA fact sheet (mean surface gravity); Earth: standard gravity g₀
  TARGET_CH4: 700,           // kg liquid methane for Meridian-2's ascent stage
  TARGET_LOX: 2520,          // kg liquid oxygen (O/F 3.6)
  PAD: { x: 150, z: 70, r: 25 },
  HAB: { x: 0, z: 0 },
  AIRLOCK: { x: 0, z: 11 },
  CARRY_CAP: 60, ROVER_CAP: 250,
  // Paces and the clock. The clock and your steps are sped up by the same factor (s.speed, 4 by default), so distances,
  // time, oxygen, water and food agree as they would in reality.
  WALK: 1.0, LOPE: 1.6,      // ~ m/s in the suit on level ground (3.6 and 5.8 km/h; NASA suit tests expect nominal walking below 5 km/h)
  WALK_IN: 1.0, ROVER_CLOCK: 3, ROVER_V: 10, ROVER_FAST: 14,   // m/s inside; the rover: 10 and 14 m on the screen each second at 3× = 12 and 17 km/h (Apollo rovers: about 10–18 km/h at best)
  CRUISE: 2, CRUISE_ROVER: 3, WALK_CLOCK: 4,  // in the open, away from the places of work, clock and steps (or wheels) run up to this many times faster still;
                             // on foot the clock never runs slower than WALK_CLOCK while you move, also when it stands at real time
  CLOCK_IN: 2, SPEEDS_OUT: [1, 4, 8], SPEEDS_IN: [4, 60, 600, 3600],

  // Places with an E action. kind decides the action; r = reach radius.
  places: [
    { id: 'airlock', kind: 'airlock', name: 'Habitat airlock', x: 0, z: 11.2, r: 2.2 },
    { id: 'hopper', kind: 'hopper', name: 'Water extractor hopper', x: -18, z: -12, r: 3 },
    { id: 'plant', kind: 'plant', name: 'Sabatier reactor (propellant plant)', x: -28, z: -16, r: 3.5 },
    { id: 'greenhouse', kind: 'greenhouse', name: 'Greenhouse (the way in is through the habitat)', x: 17, z: 7.5, r: 3 },
    { id: 'pit', kind: 'pit', name: 'Regolith pit', x: -9, z: 19, r: 3.5 },
    { id: 'berm', kind: 'berm', name: 'Bunk shelter: stack regolith bags here', x: -8.2, z: 2.6, r: 2.4 },
    { id: 'charger', kind: 'charger', name: 'Rover charging post', x: 13, z: 17, r: 2.5 },
    { id: 'scarp', kind: 'scarp', name: 'Fresh impact crater with exposed ice', x: -150, z: -316, r: 9 },
    { id: 'lander', kind: 'lander', name: 'Wreck of your cargo lander', x: -262, z: 186, r: 8 },
    { id: 'reactor', kind: 'reactor', name: 'Meridian-1 fission reactor', x: 232, z: -168, r: 4 },
    { id: 'padcentre', kind: 'padcentre', name: 'Landing pad centre', x: 150, z: 70, r: 3 },
    { id: 'gypsum', kind: 'gypsum', name: 'White vein outcrop', x: 96, z: -86, r: 4, mineral: 'gypsum' },
    { id: 'hematite', kind: 'mineral', name: 'Field of dark pebbles', x: -62, z: 96, r: 4, mineral: 'hematite' },
    { id: 'clay', kind: 'mineral', name: 'Pale layered mound', x: -122, z: -148, r: 5, mineral: 'clay' },
    { id: 'basalt', kind: 'mineral', name: 'Dark grey boulder', x: 34, z: 76, r: 3, mineral: 'basalt' },
    { id: 'soil', kind: 'mineral', name: 'Bright soil under the crust', x: -36, z: 52, r: 3, mineral: 'perchlorate' },
    { id: 'met1', kind: 'meteorite', name: 'Dark shiny rock', x: 312, z: 38, r: 3, mineral: 'meteorite' },
    { id: 'met2', kind: 'meteorite', name: 'Pitted metallic rock', x: -188, z: 302, r: 3, mineral: 'meteorite' },
  ],

  panelRows: [
    { x: -66, z: 26 }, { x: -54, z: 26 }, { x: -42, z: 26 }, { x: -30, z: 26 }, { x: -18, z: 26 },
    { x: -66, z: 34 }, { x: -54, z: 34 }, { x: -42, z: 34 }, { x: -30, z: 34 }, { x: -18, z: 34 },
  ],

  parts: {
    catalyst:     { name: 'Sabatier catalyst cartridge', kg: 8,  use: 'Install at the Sabatier reactor (propellant plant).' },
    radiator:     { name: 'Reactor radiator panel', kg: 35, use: 'Install at the fission reactor.' },
    cable:        { name: 'Power cable reel (400 m)', kg: 30, use: 'Install at the fission reactor.' },
    controller:   { name: 'Reactor control unit', kg: 6,  use: 'Install at the fission reactor.' },
    roverBattery: { name: 'Rover battery pack', kg: 40, use: 'Install in the utility rover by the charging post.' },
    beacon:       { name: 'Landing beacon', kg: 12, use: 'Install at the landing pad centre.' },
    panel:        { name: 'Solar panel crate (10 m²)', kg: 25, use: 'Install at an empty row of the solar array.' },
    eds:          { name: 'Electrodynamic dust shield (one row)', kg: 9, use: 'Fit to a solar row with the wrench; switch it on in the console (H, Power).' },
  },
  landerStock: { catalyst: 1, radiator: 1, cable: 1, controller: 1, roverBattery: 1, beacon: 1, panel: 4, eds: 4 },

  minerals: {
    gypsum: {
      name: 'Gypsum, CaSO₄·2H₂O',
      text: 'Spectrum: strong bands of bound water and of sulphate. Gypsum is calcium sulphate with water locked inside the crystal: 2 × 18 g of water in every 172 g, that is 20.9 % by mass. Curiosity found white calcium sulphate veins in Gale crater, left by water flowing through cracks long ago; the veins examined so far turned out to be mostly bassanite, gypsum that has lost part of its water. Heating gypsum above roughly 100 °C drives most of the water out, so it is a second water source, closer than the ice crater, but it costs far more energy per kilogram of water.',
    },
    hematite: {
      name: 'Hematite concretions, Fe₂O₃',
      text: 'Spectrum: iron oxide, crystalline (grey hematite). Small round concretions like the “blueberries” Opportunity found at Meridiani Planum. They grow from iron-rich groundwater, so they are another sign of water in the past. Fine reddish iron oxide in the dust is what makes Mars look red.',
    },
    clay: {
      name: 'Smectite clay',
      text: 'Spectrum: Fe/Mg smectite, with absorption bands from water and OH in the mineral. Clay minerals form when liquid water alters rock. Orbiters have found clays mainly in the oldest (Noachian) terrains of Mars, a record of a wetter past.',
    },
    basalt: {
      name: 'Basalt (pyroxene and plagioclase)',
      text: 'Spectrum: pyroxene and plagioclase feldspar, a little olivine. Basalt is cooled lava. Orbital spectrometers have found volcanic minerals of this kind in the dark, dust-poor regions of Mars. It holds no useful water, but when crushed it makes good building material.',
    },
    perchlorate: {
      name: 'Soil with perchlorate salts',
      text: 'Spectrum: chlorine salts. The Phoenix lander found perchlorate (ClO₄⁻) in the soil, roughly 0.4–0.6 % by mass. Perchlorate blocks the uptake of iodine by the thyroid gland, so water from ice or soil must be purified, and soil for growing anything must be washed first. Perchlorate also releases oxygen when heated to several hundred degrees Celsius. The backup oxygen candles on the International Space Station work in a similar way: a chlorate or perchlorate salt releases oxygen as it is heated.',
    },
    meteorite: {
      name: 'Iron–nickel meteorite',
      text: 'Spectrum: metallic iron with some nickel and no silicates. Rovers have found iron meteorites lying on the surface of Mars: Opportunity found “Heat Shield Rock”, mostly iron and nickel, in 2005, and Curiosity photographed “Lebanon” in 2014. To take a sample for Earth, press E again with the rock hammer.',
    },
  },

  // Messages from Earth: `sol` = sent; they arrive after the light-time delay. `if`: sent only when it applies; text may be a function of the state.
  messages: [
    { sol: 1, min: 452, from: 'Mission Control', text: 'Good morning, Mesa Station. Telemetry confirms: your cargo lander broke up on landing, so your return vehicle is lost. You will not be alone for ever: Meridian-2 will launch in the next window and land beside you in one Earth year, on sol 355. First things first: stay alive. The way the base is running now, its battery will not carry you through the coming nights. Deal with the power before anything else. The propellant for their ascent can wait until the base is safe.' },
    { sol: 1, min: 600, from: 'Mission Control', text: 'The solar array is under a layer of dust, so clean the panels while the Sun is up. Four spare panel crates lie in the wreck of your lander, a few minutes’ walk from the base: fetch two of them if your oxygen and the daylight allow. Be back inside before dark.' },
    { sol: 3, min: 700, from: 'Mission Control', text: 'The Sabatier reactor will not run without a fresh catalyst cartridge, which is also in the wreck. Without it the electrolyser still makes oxygen and hydrogen, but no methane.' },
    { sol: 6, min: 900, from: 'Flight Surgeon', text: 'Your daily radiation dose on the surface is about 0.67 mSv. Most of it is galactic cosmic radiation, which the habitat hardly weakens. A solar particle event is different: go inside at once and stay at your bunk. Regolith bags on the roof above it make a small storm shelter. Your food stores hold about 255 sols at 2,500 kcal: the algae culture in the greenhouse has to make up the rest.' },
    { sol: 20, min: 600, from: 'Geology team', if: s => !(s.scanned.hematite && s.scanned.clay), text: 'Two places near the base may show that there was once liquid water here: the field of dark pebbles south-west of the habitat and the pale layered mound to the north-west. When the base is safe and you have an hour to spare, take a spectrum of each (I). They lie about 115 m and 190 m from the habitat, and each appears on your map (M) once you have scanned it.' },
    { sol: 40, min: 600, from: 'Mission Control', text: 'Orbiter weather: northern summer is calm at your latitude, though dust devils may clean your panels now and then. The dust storm season starts around Ls 180°, about sol 150. Get your power independent of the Sun before then.' },
    { sol: 75, min: 600, from: 'Propulsion team', text: s => MS.sim.fuelReview(s) },
    { sol: 107, min: 300, from: 'Mission Control', text: 'Meridian-2 has launched! Trajectory nominal. Flight time 255 days. They are counting on your propellant.' },
    { sol: 130, min: 600, from: 'Mission Control', if: s => !(s.sw.reactor && MS.sim.reactorReady(s)), text: 'The storm season is twenty sols away and your reactor is still not running. In a planet-wide storm the panels give too little to heat the habitat, and your battery lasts about a sol. Fit the radiator, the cable reel and the control unit while the sky is clear.' },
    { sol: 150, min: 600, from: 'Mission Control', text: 'Ls 180°: southern spring has begun and with it the dust storm season. Regional storms are likely, a planet-wide storm possible.' },
    { sol: 170, min: 600, from: 'Mission Control', text: 'Earth and Mars are at opposition today: the Sun, Earth and Mars stand in a line and we are about as close as we get this time, about 78 million km. Your messages reach us in under five minutes.' },
    { sol: 200, min: 600, from: 'Geology team', if: s => s.samples < 2, text: 'Two dark, smooth rocks on the plain look like iron meteorites from orbit: one about 300 m east of the base, one about 350 m to the south-west. If the sky is clear, chip a sample off each with the rock hammer. The crew can take six kilograms home.' },
    { sol: 230, min: 600, from: 'Propulsion team', text: s => MS.sim.fuelReview(s) },
    { sol: 281, min: 600, from: 'Mission Control', text: 'Mars passes the point of its orbit closest to the Sun today. Sunlight at the top of the atmosphere is about 45 % stronger than at the farthest point, and it is this extra heat that helps to raise the dust in the storm season.' },
    { sol: 300, min: 600, from: 'Meridian-2 crew', text: 'Mesa Station, this is Meridian-2. Fifty-five sols to go. Apart from the Sun, Mars outshines everything else in our windows now. Hang on.' },
    { sol: 317, min: 600, from: 'Mission Control', text: 'Northern winter solstice: at your latitude the Sun climbs only about 23° above the horizon at noon, and the daylight is the shortest of the year. From now on the days grow longer again.' },
    { sol: 325, min: 600, from: 'Meridian-2 crew', if: s => !s.pad.beacon || MS.sim.rocksOnPad(s) > 0, text: s => `Thirty sols out, and we are going through the landing. ${[MS.sim.rocksOnPad(s) ? `Your pad still has ${MS.util.n(MS.sim.rocksOnPad(s), 'rock')} inside the 25 m circle` : '', s.pad.beacon ? '' : 'we are still receiving no signal from the beacon'].filter(Boolean).join(', and ').replace(/^w/, 'W')}. Please do not leave it until the last few days: a storm could keep you inside.` },
    { sol: 345, min: 600, from: 'Meridian-2 crew', text: 'Ten sols out. We will land at local noon on sol 355. Please confirm the pad is clear of rocks within 25 m and the beacon is on.' },
  ],
};
