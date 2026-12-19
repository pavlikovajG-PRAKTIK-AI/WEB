/* Mesa Station — game state: new game, save, load */
window.MS = window.MS || {};

MS.state = (function () {
  const KEY = 'mesaStation.save.v1';   // the key stays; the version inside the save (v) says which migrations it needs
  const VERSION = 4;
  let S = null;

  function createInitial() {
    const D = MS.data;
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    const R = MS.util.rng(seed);
    // Rocks lying on the landing pad: Meridian-2 needs a clear circle of 25 m
    const rocks = [];
    for (let i = 0; i < 12; i++) {
      const a = R() * Math.PI * 2, d = 4 + R() * 20;
      rocks.push({ id: 'rock' + i, x: D.PAD.x + Math.cos(a) * d, z: D.PAD.z + Math.sin(a) * d, kg: Math.round(15 + R() * 70) });
    }
    // Planet-wide dust storm: likely, but not certain, during the storm season
    const globalStorm = R() < 0.65 ? { start: 190 + Math.floor(R() * 70), len: 40 + Math.floor(R() * 25), peak: 5 + R() * 2.5 } : null;
    return {
      v: VERSION, seed, sol: 1, minute: 7 * 60 + 30, over: null, speed: 1,
      player: { x: 0, z: 0.5, yaw: Math.PI, pitch: -0.05, inHab: true, indoor: true, suit: false, tool: 0, driving: false, asleep: false },
      airlock: 'hab',                    // pressure in the airlock: 'hab' (inner door opens) or 'mars' (outer door opens)
      suit: { o2: 0.7, bat: 4.0, water: 1.0 },                    // drink bag in the suit, litres
      vit: { health: 100, fatigue: 15, food: 75, drink: 70, kcalDef: 450, dehyd: 1.2 },   // kcal owed, litres of water lost     // food and drink: how full you are, 0-100 %
      dose: { total: 0, today: 0, eva: 0 },
      carry: [], ground: [],
      rover: { x: 13, z: 21, yaw: Math.PI, hasBattery: false, bat: 0, cargo: [] },
      base: {
        battery: 55, batCap: 80, rows: 6,
        dust: [0.28, 0.31, 0.26, 0.3, 0.27, 0.29, 0, 0, 0, 0],
        habT: 21, setT: 21, habP: 70, pO2: 18.6, pCO2: 0.35,
        buffer: 50, water: 300, reserve: 100,
        o2gas: 120, h2: 0, ch4gas: 0, lch4: 40, lox: 150,
        food: 255 * 2500, ration: 2500, berm: 0,
        hopper: { ice: 0, gyp: 0 },
        gh: { active: false, health: 0, vials: 3, made: 0 },
        airCycles: 0, gasLost: 0,
        eds: [false, false, false, false, false, false, false, false, false, false],   // electrodynamic dust shield fitted on row i
      },
      sw: { elec: true, sab: true, liq: true, ext: true, gh: true, reactor: false, eds: true },
      plant: { catalyst: false },
      reactor: { radiator: false, cable: false, controller: false },
      lander: Object.assign({}, D.landerStock),
      pad: { rocks, beacon: false },
      weather: { tau: 0.45, storm: null, global: globalStorm, spe: 0 },
      scanned: {}, samples: 0,
      notes: { sol: true, energy: true }, newNotes: ['sol', 'energy'],
      inbox: [], msgSent: 0,
      stats: { solarKWh: 0, reactorKWh: 0, evaMin: 0, ice: 0 },
      faults: { active: null, pending: null, next: 10 + Math.floor(R() * 5), log: [] },   // the first fault comes on sol 10–14
      flags: {},
    };
  }

  function get() { return S; }
  function set(s) { S = s; }
  function save() {
    if (!S || wiped) return;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }
  // Saves from older versions are brought up to date step by step; each step fills in what its version added.
  // Add a new step (and raise VERSION) whenever the state gets a new field, instead of patching old saves elsewhere.
  const MIGRATIONS = {
    // v1 → v2: walking inside the habitat, suit and tools, hunger and thirst, rover driving and damage, dust shields
    1(s) {
      const p = s.player, D = MS.data;
      if (p.indoor == null) { p.indoor = !!p.inHab; p.suit = !p.inHab; p.tool = 0; s.airlock = p.inHab ? 'hab' : 'mars'; if (p.inHab) { p.x = 0; p.z = 0.5; } }
      if (p.tool == null) p.tool = 0;
      if (s.airlock == null) s.airlock = p.inHab ? 'hab' : 'mars';
      s.vit.food = s.vit.food ?? 75; s.vit.drink = s.vit.drink ?? 70;
      s.suit.water = s.suit.water ?? 1;
      const r = s.rover; r.v = r.v ?? 0; r.hp = r.hp ?? 100; r.cargo = r.cargo || [];
      s.base.broken = s.base.broken || {};
      s.base.eds = s.base.eds || new Array(10).fill(false);
      if (s.sw.eds == null) s.sw.eds = true;
      if (s.lander.eds == null) s.lander.eds = D.landerStock.eds;
      s.flags = s.flags || {};
    },
    // v2 → v3: hunger and thirst follow the body (kcal owed, litres lost) instead of falling bars
    2(s) {
      const v = s.vit;
      if (v.dehyd == null) v.dehyd = (100 - (v.drink ?? 70)) / 100 * 4;
      if (v.kcalDef == null) v.kcalDef = (100 - (v.food ?? 75)) / 100 * 1800;
    },
    // v3 → v4: faults in the habitat (leak, cabin fan, heating) that the player diagnoses with the physics
    3(s) {
      if (!s.faults) s.faults = { active: null, pending: null, next: s.sol + 5, log: [] };
    },
  };
  function migrate(s) {
    while (s.v < VERSION) { const step = MIGRATIONS[s.v]; if (!step) return false; step(s); s.v++; }
    return s.v === VERSION;
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s || typeof s.v !== 'number' || s.v > VERSION || !migrate(s)) return false;
      S = s; return true;
    } catch (e) { return false; }
  }
  // New game: drop the save and stop saving, or the page would write the old game back while it reloads (pagehide)
  let wiped = false;
  function wipe() { wiped = true; try { localStorage.removeItem(KEY); } catch (e) {} }
  return { createInitial, get, set, save, load, wipe, migrate, VERSION, KEY };
})();
