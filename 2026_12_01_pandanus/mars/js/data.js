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
  G: 3.73, G_EARTH: 9.81,    // ✓ NASA fact sheet (mean surface gravity)
  TARGET_CH4: 500,           // kg liquid methane for Meridian-2's ascent stage
  TARGET_LOX: 1800,          // kg liquid oxygen (O/F 3.6)
  PAD: { x: 150, z: 70, r: 25 },
  HAB: { x: 0, z: 0 },
  AIRLOCK: { x: 0, z: 11 },
  CARRY_CAP: 60, ROVER_CAP: 250,

  // Places with an E action. kind decides the action; r = reach radius.
  places: [
    { id: 'airlock', kind: 'airlock', name: 'Habitat airlock', x: 0, z: 11.2, r: 2.2 },
    { id: 'hopper', kind: 'hopper', name: 'Water extractor hopper', x: -18, z: -12, r: 3 },
    { id: 'plant', kind: 'plant', name: 'Sabatier reactor (propellant plant)', x: -28, z: -16, r: 3.5 },
    { id: 'greenhouse', kind: 'greenhouse', name: 'Greenhouse: algae photobioreactor', x: 17, z: 4.5, r: 3 },
    { id: 'pit', kind: 'pit', name: 'Regolith pit', x: -9, z: 19, r: 3.5 },
    { id: 'berm', kind: 'berm', name: 'Habitat shield wall (regolith bags)', x: -8.6, z: 4, r: 2.6 },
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
      text: 'Spectrum: strong bands of bound water and of sulphate. Gypsum is calcium sulphate with water locked inside the crystal: 2 × 18 g of water in every 172 g, that is 20.9 % by mass. Curiosity found white calcium sulphate veins in Gale crater, left by water flowing through cracks long ago; most of them turned out to be bassanite, gypsum that has lost part of its water. Heating gypsum to roughly 100–150 °C drives most of the water out, so it is a second water source, closer than the glacier, but it costs far more energy per kilogram of water.',
    },
    hematite: {
      name: 'Hematite concretions, Fe₂O₃',
      text: 'Spectrum: iron oxide, crystalline (grey hematite). Small round concretions like the "blueberries" Opportunity found at Meridiani Planum. They grow from iron-rich groundwater, so they are another sign of water in the past. Fine reddish iron oxide in the dust is what makes Mars look red.',
    },
    clay: {
      name: 'Smectite clay',
      text: 'Spectrum: Fe/Mg smectite, with bands at 1.4, 1.9 and 2.3 µm from water and OH in the mineral. Clay minerals form when liquid water alters rock. Orbiters have found clays mainly in the oldest (Noachian) terrains of Mars, a record of a wetter past.',
    },
    basalt: {
      name: 'Basalt (olivine and pyroxene)',
      text: 'Spectrum: pyroxene and plagioclase feldspar, a little olivine. Basalt is cooled lava. Orbital spectrometers show that volcanic minerals of this kind dominate the dust-free surface of Mars. It holds no useful water, but crushed it is good building material.',
    },
    perchlorate: {
      name: 'Soil with perchlorate salts',
      text: 'Spectrum: chlorine salts. The Phoenix lander found perchlorate (ClO₄⁻) in the soil, roughly 0.5–0.6 % by mass. Perchlorate blocks the uptake of iodine by the thyroid gland, so water from ice or soil must be purified, and soil for growing anything must be washed first. Perchlorate also releases oxygen when strongly heated (Phoenix saw this at about 465 °C). Oxygen candles on spacecraft work in a similar way with a related salt, sodium chlorate.',
    },
    meteorite: {
      name: 'Iron–nickel meteorite',
      text: 'Spectrum: metallic iron with a few per cent of nickel and no silicates. Rovers have found iron meteorites lying on the surface of Mars: Opportunity measured "Heat Shield Rock" at about 93 % iron and 7 % nickel, Curiosity photographed "Lebanon" in 2014. You chip off a sample for Earth.',
    },
  },

  // Messages from Earth: `sol` = sent; they arrive after the light-time delay.
  messages: [
    { sol: 1, min: 452, from: 'Mission Control', text: 'Good morning, Mesa Station. Telemetry confirms: your cargo lander broke up on landing, so your return vehicle is lost. You are not alone for long: Meridian-2 will launch in the next window and land beside you in one Earth year, on sol 355. Their ascent stage needs 500 kg of liquid methane and 1,800 kg of liquid oxygen from the Meridian-1 plant. Keep yourself alive, make the propellant, clear the pad and set up the landing beacon.' },
    { sol: 1, min: 600, from: 'Mission Control', text: 'Power is your first problem. The array is under a layer of dust and the habitat heater is eating your battery. Clean the panels, think about the thermostat, and salvage the four spare panel crates from the wreck. The Meridian-1 reactor next to the ridge has never been connected: its radiator, cable and control unit were on your lander.' },
    { sol: 3, min: 700, from: 'Mission Control', text: 'The Sabatier reactor will not run without a fresh catalyst cartridge — also in the wreck. Without it the electrolyser still makes oxygen and hydrogen, but no methane.' },
    { sol: 6, min: 900, from: 'Flight Surgeon', text: 'Your daily radiation dose on the surface is about 0.64 mSv. Inside the habitat it is lower, and lower still with regolith bags on the walls. Keep EVAs purposeful. Your food stores hold about 255 sols at 2,500 kcal: the algae culture in the greenhouse has to make up the rest.' },
    { sol: 40, min: 600, from: 'Mission Control', text: 'Orbiter weather: northern summer is calm at your latitude, dust devils may clean your panels now and then. The dust storm season starts around Ls 180°, about sol 150. Get your power independent of the Sun before then.' },
    { sol: 107, min: 300, from: 'Mission Control', text: 'Meridian-2 has launched! Trajectory nominal. Flight time 255 days. They are counting on your propellant.' },
    { sol: 150, min: 600, from: 'Mission Control', text: 'Ls 180°: southern spring has begun and with it the dust storm season. Regional storms are likely, a planet-wide storm possible.' },
    { sol: 170, min: 600, from: 'Mission Control', text: 'Earth and Mars are at opposition today: the Sun, Earth and Mars stand in a line and we are as close as we get this time, about 78 million km. Your messages reach us in under five minutes.' },
    { sol: 300, min: 600, from: 'Meridian-2 crew', text: 'Mesa Station, this is Meridian-2. Fifty-five sols to go. Mars outshines everything else in our windows now. Hang on.' },
    { sol: 345, min: 600, from: 'Meridian-2 crew', text: 'Ten sols out. We will land at local noon on sol 355. Please confirm the pad is clear of rocks within 25 m and the beacon is on.' },
  ],
};
