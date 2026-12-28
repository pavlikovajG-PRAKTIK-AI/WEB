/* ============================================================================
   js/data.js — Game rules catalog: difficulties, items, recipes, structures; applies the active biome pack
   ============================================================================ */
window.PS = window.PS || {};

PS.DATA = (function () {
  const DIFFICULTIES = {
    easy: {
      id: 'easy', label: 'Easy', badgeClass: 'badge-easy',
      decayMult: 0.65, spoilMult: 0.55, pestMult: 0.65, stormProb: 0.20,
      lighterCost: 2, rawWaterRisk: 0.0, rawSeafoodRisk: 0.08,
      trackMicros: false, rainExtinguishes: false, carryKg: 50
    },
    hard: {
      id: 'hard', label: 'Hard', badgeClass: 'badge-hard',
      decayMult: 1.0, spoilMult: 1.0, pestMult: 1.0, stormProb: 0.26,
      lighterCost: 5, rawWaterRisk: 0.12, rawSeafoodRisk: 0.26,
      trackMicros: false, rainExtinguishes: true, carryKg: 40
    },
    extreme: {
      id: 'extreme', label: 'Extremely Hard', badgeClass: 'badge-extreme',
      decayMult: 1.25, spoilMult: 1.32, pestMult: 1.25, stormProb: 0.34,
      lighterCost: 10, rawWaterRisk: 0.48, rawSeafoodRisk: 0.45,
      trackMicros: true, rainExtinguishes: true, carryKg: 30
    }
  };

  /* The living world comes from the active biome pack (js/biomes/<id>/): this file only applies the rules. */
  const B = PS.BIOME;
  if (!B || !B.PLANTS) throw new Error('No biome pack loaded: include js/biomes/<id>/species.js and set PS.BIOME_ID.');
  const { PLANTS, PIT_PLANTS, PLANT_INFO, REAL_TIME, FAMILY, FAMILY_INFO, FAMILY_NOTES, MIMICS, MIMIC_NOTE, STEM, KEY_TRAITS, JUNGLE_PLANTS, FELL_INFO, FAUNA } = B;
  const SUBSTITUTES = B.SUBSTITUTES || {};
  Object.values(PLANTS).forEach(p => { p.plantIn = PIT_PLANTS.includes(p.id) ? 'pit' : 'bed'; });
  Object.entries(PLANT_INFO).forEach(([id, inf]) => Object.assign(PLANTS[id], inf));
  function scaleDays(real, diff) {
    if (diff === 'easy') return Math.max(1, Math.round(Math.sqrt(real) * 2) / 2);
    if (diff === 'extreme') return Math.round(real <= 365 ? real : 365 + (real - 365) / 3);
    return Math.max(1, Math.round(0.9 * Math.pow(real, 0.65)));
  }
  const curDiff = () => (window.PS && PS.state && PS.state.get && PS.state.get() && PS.state.get().difficulty) || 'hard';
  /** "2 months", "about 6 years" for a number of real days. */
  function realLabel(d) {
    if (d < 45) return `${d} days`; if (d < 540) return `${Math.round(d / 30)} months`;
    const y = d / 365; return `about ${y < 3 ? y.toFixed(1).replace('.0', '') : Math.round(y)} years`;
  }
  Object.entries(REAL_TIME).forEach(([id, [g, r]]) => {
    const p = PLANTS[id]; p.realGrow = g; p.realRegrow = r;
    // old fixed day counts in the texts would contradict the difficulty: the card shows the real numbers separately
    p.growGuide = p.growGuide.replace(/\s*\((?:\d[\d.]*d establish, )?[\d.]+d(?: regrow)?\)/g, '').replace(/\(\d+d establish, regrows every [\d.]+d\)/g, '').replace(/\(regrows every [\d.]+d\)/g, '')
      .replace(/ every [\d.]+ days?/g, ' again and again').replace(/\b[\d.]+-day /g, '').replace(/ +\./g, '.');
    Object.defineProperty(p, 'growDays', { get: () => scaleDays(g, curDiff()), configurable: true });
    Object.defineProperty(p, 'regrowDays', { get: () => scaleDays(r, curDiff()), configurable: true });
  });
  /** One line for the player: the game time against the real time. */
  function timeNote(p, diff = curDiff()) {
    const g = scaleDays(p.realGrow, diff), r = scaleDays(p.realRegrow, diff);
    const unsure = (B.TIME_UNSURE || {})[p.id]; if (unsure) return `⏳ Time in the game: ${g} d to the first crop, then every ${r} d. ${unsure}.`;
    return `⏳ Time is compressed: here ${g} d to the first harvest (in reality ${realLabel(p.realGrow)}), then every ${r} d (in reality every ${realLabel(p.realRegrow)}).`;
  }
  Object.entries(FAMILY).forEach(([id, f]) => { if (PLANTS[id]) PLANTS[id].family = f; });
  Object.entries(B.FLOWERS || {}).forEach(([id, f]) => { if (PLANTS[id]) { PLANTS[id].flower = f; PLANTS[id].key.flower = [f.group]; } });
  /** Open flowers now? Seasonal flowerers only in their season; the others flower most of the year, with short rests. */
  /** Roof life in game days for a mix of thatch materials {id: count}; null if none of them is a thatch. */
  function roofLife(mix, diff = curDiff()) {
    const R = (B.THATCH && B.THATCH.roof) || {}; let n = 0, sum = 0;
    Object.entries(mix || {}).forEach(([id, q]) => { if (R[id] && q > 0) { n += q; sum += q * scaleDays(R[id][0], diff); } });
    return n ? Math.round(sum / n) : null;
  }
  /** Thatch materials, best roof first. */
  const THATCH_ORDER = Object.keys((B.THATCH && B.THATCH.roof) || {});
  function isFlowering(p, day) {
    const f = p && p.flower; if (!f || f.group === 'none') return false;
    const wet = PS.sim && PS.sim.getSeason ? PS.sim.getSeason(day).wet : true;
    if (f.season !== 'all') return (f.season === 'wet') === wet;
    const d = day != null ? day : ((PS.state && PS.state.get && PS.state.get()) ? PS.state.get().day : 1), h = [...p.id].reduce((a, c) => a + c.charCodeAt(0), 0);
    return (d + h) % 40 < 30;
  }
  function flowerNote(p) {
    const f = p.flower; if (!f) return '';
    const when = f.group === 'none' ? '' : f.season === 'all' ? ' It flowers most of the year, so flowers and fruit are often on the plant together.' : ` It flowers in the ${f.season} season${f.months ? ` and the fruit ripens about ${f.months} months later, in the ${f.season === 'wet' ? 'dry' : 'wet'} season` : ''}.`;
    const fruit = f.months ? ` From flower to ripe fruit: about ${f.months} month${f.months > 1 ? 's' : ''}.` : ' What you harvest is not a fruit but a root, stem, leaf or flower: it does not need pollination.';
    return `<strong>Flowers:</strong> ${f.desc}. <strong>Pollinated by:</strong> ${f.by}.${when}${fruit}`;
  }
  Object.entries(B.FRUIT_SEASON || {}).forEach(([id, sz]) => { if (PLANTS[id]) PLANTS[id].fruitSeason = sz; });
  (B.ISLAND2 || []).forEach(id => { if (PLANTS[id]) PLANTS[id].island = 2; });
  Object.entries(STEM).forEach(([id, v]) => { PLANTS[id].key.stem = [v]; });
  const FELLABLE = Object.keys(FELL_INFO);

  const EXTRA_ITEMS = {
    raw_fish: { name: 'Raw Reef Fish', cat: 'Food', weight: 0.55, kcal: 180, water: 8, carbs: 0, protein: 34, fat: 6, vitC: 0, elec: 16, spoilDays: 1.5, edibleRaw: true, rawSeafood: true },
    raw_crab: { name: 'Raw Island Crab', cat: 'Food', weight: 0.5, kcal: 155, water: 6, carbs: 0, protein: 30, fat: 4, vitC: 0, elec: 22, spoilDays: 1.5, edibleRaw: true, rawSeafood: true },
    raw_rodent: { name: 'Raw Small Game (wild mouse)', cat: 'Food', weight: 0.45, kcal: 210, water: 5, carbs: 0, protein: 32, fat: 9, vitC: 0, elec: 12, spoilDays: 1.5, edibleRaw: false },
    firewood: { name: 'Dry Wood', cat: 'Material', weight: 1.2, spoilDays: 999, note: 'Keep it off the ground in the rain: in an open ground pile a rainstorm soaks it into Wet Wood, and driftwood picked up in the rain is wet. Dead branches cut from a standing tree are dry even in the rain. Stones, logs and other materials take no harm from rain.' },
    wet_wood: { name: 'Wet Wood', cat: 'Material', weight: 1.5, spoilDays: 999, driesDays: 2, note: 'Dry Wood soaked by rain, or fresh wood from the branches (L, machete) or the trunk (T, axe) of a felled or storm-thrown tree. It only smokes and hisses in the fire. Out of the rain (in your pack, in the Elevated Storage rack, or in a pile under a roof) it dries in 2 days and is Dry Wood again; in a pile right beside the burning campfire (within 3 m) it stays dry even in the rain and dries in 1 day; a new storm over an open pile soaks it from the start. (The game shortens this: real green wood needs months to season.)' },
    stones: { name: 'Granite Stones', cat: 'Material', weight: 1.5, spoilDays: 999, note: 'Fist-sized granite: boulders over the lowland, rounded pebbles on the stream banks. Granite holds heat well: the stones for boiling water in a coconut shell. Let stones from the water dry first: wet stone can crack and burst in the fire.' },
    basalt: { name: 'Black Basalt', cat: 'Material', weight: 1.7, spoilDays: 999 },
    flint: { name: 'Chalcedony', cat: 'Material', weight: 0.3, spoilDays: 999, note: 'Hard translucent quartz (agate) from gas bubbles in old lava: it throws sparks against steel and makes a tough edge.' },
    obsidian: { name: 'Obsidian', cat: 'Material', weight: 0.4, spoilDays: 999, note: 'Black volcanic glass: the sharpest edge there is, but brittle.' },
    shellfish: { name: 'Raw Shellfish', cat: 'Food', weight: 0.3, kcal: 80, water: 4, carbs: 2, protein: 14, fat: 1, vitC: 1, elec: 14, spoilDays: 1, edibleRaw: true, rawSeafood: true, note: 'Cockles, clams and top snails gleaned from the reef flat at low water. Cook them.' },
    octopus: { name: 'Raw Octopus', cat: 'Food', weight: 0.6, kcal: 160, water: 6, carbs: 2, protein: 30, fat: 2, vitC: 0, elec: 16, spoilDays: 1, edibleRaw: true, rawSeafood: true, note: 'Caught in a hole of the reef flat at low tide.' },
    cooked_seafood: { name: 'Steamed Seafood', cat: 'Food', weight: 0.3, kcal: 150, water: 4, carbs: 2, protein: 26, fat: 2, vitC: 1, elec: 16, spoilDays: 1.5, edibleRaw: true, morale: 4 },
    sailcloth: { name: 'Old Sailcloth', cat: 'Material', weight: 2.0, spoilDays: 999, note: 'Heavy canvas from the settlers\' crate: enough for one small sail.' },
    bottle: { name: 'Water Bottle', cat: 'Material', weight: 0.4, spoilDays: 999, note: 'Holds two portions of water.' },
    obsidian_flake: { name: 'Obsidian Flake', cat: 'Material', weight: 0.05, spoilDays: 999, note: 'A razor-sharp sliver of volcanic glass.' },
    clay: { name: 'Clay', cat: 'Material', weight: 1.4, spoilDays: 999 },
    palm_fronds: { name: 'Palm & Banana Leaves', cat: 'Material', weight: 0.5, spoilDays: 999 },
    woven_mat: { name: 'Woven Leaf Mat (cadjan)', cat: 'Material', weight: 0.8, spoilDays: 999, note: 'Coconut leaflets plaited into a mat: a tighter roof than loose leaves.' },
    straw: { name: 'Thatch Grass & Straw', cat: 'Material', weight: 0.4, spoilDays: 999, note: 'Bundled thatch grass, cane leaves or rice straw: a thick roof that lasts years.' },
    pandan_leaves: { name: 'Pandanus Thatch Leaves', cat: 'Material', weight: 0.5, spoilDays: 999, note: 'Long screw-pine leaves with the spiny edges stripped: dried, they make a durable roof.' },
    latanier: { name: 'Fan Palm Leaves (latanier)', cat: 'Material', weight: 0.7, spoilDays: 999, note: 'Stiff pleated fans laid like scales: the longest-lasting roof of the islands.' },
    cordage: { name: 'Plant Cordage', cat: 'Material', weight: 0.2, spoilDays: 999 },
    sea_salt: { name: 'Coastal Sea Salt', cat: 'Material', weight: 0.25, spoilDays: 999 },
    driftwood_log: { name: 'Driftwood Log', cat: 'Material', weight: 0, spoilDays: 999, dragged: true, note: 'A trunk washed ashore, dried out by sun and wind, so it floats high in the water. Three dry logs make a raft; it also serves wherever a timber log is needed. You drag it, one at a time, slowly.' },
    log: { name: 'Fresh Timber Log', cat: 'Material', weight: 0, spoilDays: 999, dragged: true, driesDays: 7, note: 'A trunk too heavy for any backpack (a hundred kilos and more): you drag it, one at a time, slowly. Fresh timber is good for posts, walls and a dugout, but full of sap it lies too deep in the water for a raft. It dries in 7 days wherever it lies: rain wets only its surface. (The game shortens this: a real trunk needs many months.)' },
    dry_log: { name: 'Dry Timber Log', cat: 'Material', weight: 0, spoilDays: 999, dragged: true, note: 'A felled trunk that has dried for a week: lighter in the water than a fresh one. Three dry logs, felled or washed ashore, make a raft; it also serves wherever timber is needed. You drag it, one at a time, slowly.' },
    green_leaves: { name: 'Green Leaves', cat: 'Material', weight: 0.4, spoilDays: 999 },
    resin: { name: 'Elemi Resin', cat: 'Material', weight: 0.2, spoilDays: 999 },
    glue: { name: 'Hafting Glue', cat: 'Material', weight: 0.15, spoilDays: 999 },
    rattan: { name: 'Rattan Cane', cat: 'Material', weight: 0.6, spoilDays: 999 },
    thorns: { name: 'Rattan Thorns', cat: 'Material', weight: 0.05, spoilDays: 999 },
    chonta: { name: 'Peach Palm Wood', cat: 'Material', weight: 1.0, spoilDays: 999 },
    spiny_root: { name: 'Spiny Stilt Root', cat: 'Material', weight: 0.5, spoilDays: 999 },
    compost: { name: 'Ripe Compost', cat: 'Material', weight: 1.5, spoilDays: 999 },
    rich_compost: { name: 'Ripe Latrine Compost', cat: 'Material', weight: 1.5, spoilDays: 999, note: 'From the compost latrine, ripened 7 days under leaves and ash: richer than plant compost. +45% soil fertility. Spread it with a stick or a shell, then wash your hands.' },
    cassava_flour: { name: 'Cassava Flour', cat: 'Material', weight: 0.4, spoilDays: 90 },
    cassava_bread: { name: 'Cassava Flatbread', cat: 'Cooked', weight: 0.35, kcal: 390, water: -2, carbs: 88, protein: 3, fat: 1, vitC: 4, elec: 22, spoilDays: 5, edibleRaw: true, morale: 12, state: 'Baked' },
    roast_sweet_potato: { name: 'Ember-Roasted Sweet Potato', cat: 'Cooked', weight: 0.55, kcal: 320, water: 8, carbs: 72, protein: 5, fat: 0, vitC: 20, elec: 16, spoilDays: 3, edibleRaw: true, morale: 8, state: 'Cooked' },
    fish_soup: { name: 'Salted Fish Soup', cat: 'Cooked', weight: 0.8, kcal: 270, water: 34, carbs: 2, protein: 38, fat: 7, vitC: 4, elec: 40, spoilDays: 2, edibleRaw: true, morale: 13, state: 'Cooked' },
    coconut_milk: { name: 'Fresh Coconut Milk', cat: 'Drink', weight: 0.5, kcal: 230, water: 22, carbs: 6, protein: 2, fat: 24, vitC: 3, elec: 30, spoilDays: 1.5, edibleRaw: true, morale: 7 },
    fruit_mash: { name: 'Banana-Papaya Mash', cat: 'Cooked', weight: 0.6, kcal: 330, water: 22, carbs: 80, protein: 3, fat: 1, vitC: 82, elec: 30, spoilDays: 2, edibleRaw: true, morale: 10, state: 'Cooked' },
    raw_water: { name: 'Unboiled Stream Water', cat: 'Drink', weight: 0.65, kcal: 0, water: 38, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 4, spoilDays: 10, edibleRaw: true, unpurified: true },
    clean_water: { name: 'Purified Water', cat: 'Drink', weight: 0.65, kcal: 0, water: 44, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 8, spoilDays: 45, edibleRaw: true },
    cooked_rice: { name: 'Boiled Rice Bowl', cat: 'Cooked', weight: 0.5, kcal: 410, water: 15, carbs: 85, protein: 8, fat: 1, vitC: 0, elec: 6, spoilDays: 3.5, edibleRaw: true, morale: 7, state: 'Cooked' },
    cooked_taro: { name: 'Roasted Safe Taro', cat: 'Cooked', weight: 0.65, kcal: 340, water: 6, carbs: 76, protein: 4, fat: 0, vitC: 8, elec: 14, spoilDays: 4, edibleRaw: true, morale: 5, state: 'Cooked' },
    cooked_cassava: { name: 'Safe Cooked Cassava', cat: 'Cooked', weight: 0.7, kcal: 420, water: 6, carbs: 94, protein: 3, fat: 1, vitC: 12, elec: 8, spoilDays: 5, edibleRaw: true, morale: 5, state: 'Cooked' },
    cooked_breadfruit: { name: 'Baked Breadfruit', cat: 'Cooked', weight: 1.1, kcal: 365, water: 8, carbs: 84, protein: 4, fat: 1, vitC: 20, elec: 16, spoilDays: 4, edibleRaw: true, morale: 8, state: 'Cooked' },
    bamboo_shoot: { name: 'Raw Bamboo Shoot', cat: 'Food', weight: 0.5, kcal: 30, water: 10, carbs: 5, protein: 3, fat: 0, vitC: 4, elec: 6, spoilDays: 3, edibleRaw: false, toxicRaw: true, note: 'Young shoot dug at the foot of a bamboo clump in the wet season. Raw it is bitter and poisonous (taxiphyllin releases cyanide): peel and boil it.' },
    // Tools (28 December 2026). Weights are estimates from what each is made of; the axe is the heaviest at 3 kg.
    tool_knife: { name: 'Survival Knife', cat: 'Tool', weight: 0.2, spoilDays: 999 },
    tool_lighter: { name: 'Lighter', cat: 'Tool', weight: 0.02, spoilDays: 999 },
    tool_spear: { name: 'Bamboo Spear', cat: 'Tool', weight: 1.0, spoilDays: 999 },
    tool_flintSpear: { name: 'Obsidian-Tipped Spear', cat: 'Tool', weight: 1.2, spoilDays: 999 },
    tool_bow: { name: 'Peach Palm Bow & Arrows', cat: 'Tool', weight: 1.0, spoilDays: 999 },
    tool_canteen: { name: 'Bamboo Canteen', cat: 'Tool', weight: 0.5, spoilDays: 999 },
    tool_machete: { name: 'Obsidian Chopper', cat: 'Tool', weight: 1.5, spoilDays: 999 },
    tool_steelMachete: { name: 'Steel Machete', cat: 'Tool', weight: 0.6, spoilDays: 999 },
    tool_chiliSpray: { name: 'Chili Pest Spray', cat: 'Tool', weight: 0.1, spoilDays: 999 },
    tool_axe: { name: 'Basalt Axe', cat: 'Tool', weight: 3.0, spoilDays: 999 },
    tool_adze: { name: 'Iron Adze', cat: 'Tool', weight: 1.5, spoilDays: 999 },
    tool_hoe: { name: 'Chalcedony Hoe', cat: 'Tool', weight: 1.8, spoilDays: 999 },
    tool_pot: { name: 'Clay Cooking Pot', cat: 'Tool', weight: 1.1, spoilDays: 999 },
    tool_grater: { name: 'Spiny Root Grater', cat: 'Tool', weight: 0.5, spoilDays: 999 },
    tool_tongs: { name: 'Bamboo Tongs', cat: 'Tool', weight: 0.3, spoilDays: 999 },
    tool_hooks: { name: 'Thorn Hooks & Line', cat: 'Tool', weight: 0.1, spoilDays: 999 },
    tool_ironHooks: { name: 'Iron Fish Hooks & Line', cat: 'Tool', weight: 0.15, spoilDays: 999 },
    moths: { name: 'Moths', cat: 'Bait', weight: 0.02, spoilDays: 0.5, edibleRaw: false, kcal: 0, water: 0, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 0, note: 'Caught at the firelight at night: food for a spider or a gecko, not for you.' },
    coconut_shell: { name: 'Coconut Shell Bowl', cat: 'Material', weight: 0.2, spoilDays: 999, note: 'Half a coconut shell: holds one portion of water. With hot stones you can boil water in it.' },
    seawater: { name: 'Sea Water', cat: 'Drink', weight: 0.5, spoilDays: 999, edibleRaw: true, kcal: 0, water: -20, carbs: 0, protein: 0, fat: 0, vitC: 0, elec: 20, note: 'Salt water: never drink it (it dehydrates you). Boil it down in the clay pot for salt.' },
    raw_pot: { name: 'Wet Clay Pot', cat: 'Material', weight: 1.4, spoilDays: 999, note: 'Freshly shaped from clay: it must dry for 2 days in the shade and out of the rain before it can be fired, or the steam inside cracks it. It dries only in the Elevated Storage rack or in a ground pile under a roof (lean-to, hut, the rain cover of the fire). It does not dry in the Backpack. Rain on an open pile softens it back into clay.' },
    dry_pot: { name: 'Dried Clay Pot', cat: 'Material', weight: 1.2, spoilDays: 999, note: 'Air-dried, still unfired clay: ready to be fired in the fire. Keep it out of the rain until then.' },
    cooked_shoots: { name: 'Simmered Bamboo Shoots', cat: 'Cooked', weight: 0.45, kcal: 120, water: 14, carbs: 20, protein: 7, fat: 1, vitC: 10, elec: 12, spoilDays: 3.5, edibleRaw: true, morale: 5, state: 'Cooked' },
    cooked_fish: { name: 'Grilled Reef Fish', cat: 'Cooked', weight: 0.45, kcal: 255, water: 6, carbs: 0, protein: 39, fat: 8, vitC: 0, elec: 18, spoilDays: 3, edibleRaw: true, morale: 8, state: 'Cooked' },
    cured_fish: { name: 'Calamansi-Cured Ceviche', cat: 'Cured', weight: 0.45, kcal: 245, water: 16, carbs: 10, protein: 36, fat: 7, vitC: 68, elec: 34, spoilDays: 1, edibleRaw: true, rawSeafood: true, morale: 11, state: 'Cured', note: 'The lime juice firms the fish but does not kill parasites: it is still raw fish.' },
    cooked_crab: { name: 'Roasted Island Crab', cat: 'Cooked', weight: 0.4, kcal: 215, water: 5, carbs: 0, protein: 34, fat: 5, vitC: 0, elec: 24, spoilDays: 3, edibleRaw: true, morale: 8, state: 'Cooked' },
    cooked_meat: { name: 'Roasted Island Meat', cat: 'Cooked', weight: 0.65, kcal: 350, water: 4, carbs: 0, protein: 48, fat: 15, vitC: 0, elec: 16, spoilDays: 3, edibleRaw: true, morale: 9, state: 'Cooked' },
    smoked_fish: { name: 'Smoked Reef Fish', cat: 'Preserved', weight: 0.3, kcal: 270, water: -3, carbs: 0, protein: 42, fat: 9, vitC: 0, elec: 22, spoilDays: 28, edibleRaw: true, morale: 6, state: 'Smoked' },
    smoked_meat: { name: 'Smoked & Salted Jerky', cat: 'Preserved', weight: 0.35, kcal: 360, water: -5, carbs: 0, protein: 50, fat: 14, vitC: 0, elec: 26, spoilDays: 34, edibleRaw: true, morale: 6, state: 'Smoked' },
    dried_fruit: { name: 'Sun-Dried Tropical Fruit', cat: 'Preserved', weight: 0.2, kcal: 245, water: -2, carbs: 58, protein: 2, fat: 1, vitC: 26, elec: 16, spoilDays: 38, edibleRaw: true, morale: 8, state: 'Dried' },
    sugared_fruit: { name: 'Sugarcane-Preserved Fruit', cat: 'Preserved', weight: 0.35, kcal: 340, water: 4, carbs: 82, protein: 1, fat: 0, vitC: 34, elec: 14, spoilDays: 45, edibleRaw: true, morale: 11, state: 'Sugared' },
    electrolyte_drink: { name: 'Calamansi-Coconut Tonic', cat: 'Drink', weight: 0.6, kcal: 130, water: 48, carbs: 24, protein: 1, fat: 2, vitC: 84, elec: 64, spoilDays: 4, edibleRaw: true, morale: 11 },
    lemongrass_tea: { name: 'Aromatic Lemongrass Tea', cat: 'Drink', weight: 0.55, kcal: 15, water: 32, carbs: 3, protein: 0, fat: 0, vitC: 10, elec: 6, spoilDays: 3, edibleRaw: true, morale: 14 },
    green_banana: { name: 'Boiled Green Banana', cat: 'Cooked', weight: 0.5, kcal: 240, water: 25, carbs: 58, protein: 3, fat: 0, vitC: 12, elec: 25, spoilDays: 2, edibleRaw: true, morale: 2, state: 'Cooked', easesGut: true, note: 'Hard green bananas boiled soft: a bland, starchy meal for an upset stomach. In trials in Bangladesh, cooked green banana in the diet sped recovery from diarrhoea in children (Rabbani et al. 2001; 2010). Keep drinking clean water.' },
    ginger_tonic: { name: 'Warming Ginger Brew', cat: 'Drink', weight: 0.55, kcal: 35, water: 30, carbs: 8, protein: 0, fat: 0, vitC: 10, elec: 10, spoilDays: 4, edibleRaw: true, morale: 10, easesNausea: true }
  };

  const TOOL_RECIPES = [
    { id: 'cordage', name: 'Plant Cordage (×2)', desc: 'Twisted Sea Hibiscus inner-bark fibre (bast) for tools, shelters & traps. Sea Hibiscus: beach shrub with heart-shaped leaves and yellow flowers, marked 🧵 in the world.', cost: { sisal: 1 }, out: { cordage: 2 }, mins: 15 },
    { id: 'portia_cord', name: 'Portia Bast Cordage (×2)', desc: 'Inner-bark fibre of the Portia Tree (the glossy-leaved look-alike of Sea Hibiscus), twisted into cord. Just as strong.', cost: { thespesia: 1 }, out: { cordage: 2 }, mins: 15 },
    { id: 'pandan_cord', name: 'Pandanus Leaf Cord (×1)', desc: 'Strip the spiny edges and midrib off long screw-pine leaves, split them into strands and twist. Careful: the spines cut.', cost: { pandanus: 1 }, out: { cordage: 1 }, mins: 30 },
    { id: 'cadjan', name: 'Woven Leaf Mat (×1)', desc: 'Split a palm frond down the midrib and plait the leaflets into a mat (cadjan). Mats shed rain far better than loose leaves and last a year or two on a roof.', cost: { palm_fronds: 3 }, out: { woven_mat: 1 }, mins: 40, noSubs: true },
    { id: 'coir', name: 'Coir Cordage (×1)', desc: 'Pull the stringy fibre (coir) out of two coconut husks and twist it into a cord. Slower and weaker than hibiscus bast, but coconuts are everywhere on the beach.', cost: { coconut: 2 }, out: { cordage: 1 }, mins: 35 },
    { id: 'glue', name: 'Hafting Glue (×2)', desc: 'Elemi resin melted at the fire and stiffened with crushed charcoal. Fixes stone heads to handles.', cost: { resin: 2, firewood: 1 }, needFire: true, out: { glue: 2 }, mins: 20 },
    { id: 'hoe', name: 'Chalcedony Hoe', desc: 'A chipped chalcedony blade set in hafting glue on a branch and lashed tight. Needed to till a Garden Bed.', cost: { flint: 1, firewood: 1, glue: 1, cordage: 1 }, tool: 'hoe', mins: 40 },
    { id: 'axe', name: 'Basalt Axe', desc: 'Ground basalt head glued into a wooden haft and bound with rattan. T on trees: +1 Dry Wood, faster.', cost: { basalt: 1, firewood: 1, glue: 1, rattan: 1 }, tool: 'axe', mins: 60 },
    { id: 'flintSpear', name: 'Obsidian-Tipped Spear', desc: 'Upgrades the Bamboo Spear: an obsidian point knapped from volcanic glass, set in resin and bound with rattan. Razor sharp but brittle. It still takes one animal per thrust, but it goes in more easily: 10 minutes less per catch. Knapping can cut your fingers.', cost: { obsidian: 1, glue: 1, rattan: 1 }, tool: 'flintSpear', needGear: 'spear', mins: 30, knap: true },
    { id: 'obsidianBlades', name: 'Obsidian Flakes (×3)', desc: 'Strike flakes off an obsidian core with a basalt hammerstone: three razor-sharp blades for fine cutting and scraping (they blunt and break quickly). Knapping can cut your fingers.', cost: { obsidian: 1, basalt: 1 }, out: { obsidian_flake: 3 }, mins: 20, knap: true },
    { id: 'bow', name: 'Peach Palm Bow & Arrows', desc: 'Bow of hard, springy peach palm wood, bamboo arrows with sharpened palm-wood points. Hunts small game from cover: +1 meat, quicker.', cost: { chonta: 2, bamboo: 1, cordage: 2 }, tool: 'bow', mins: 90 },
    { id: 'hooks', name: 'Thorn Hooks & Line', desc: 'Hooked rattan thorns on a cordage line. Take them in your hand and fish from the shore or stream bank: 2 fish per catch. Thorns grow blunt and snap: the set lasts for 10 catches.', cost: { thorns: 3, cordage: 2 }, tool: 'hooks', mins: 25 },
    { id: 'grater', name: 'Spiny Root Grater', desc: 'The spiny stilt root of the Walking Palm is a ready-made rasp. Needed to grate cassava into flour.', cost: { spiny_root: 1 }, tool: 'grater', mins: 15 },
    { id: 'shape_pot', name: 'Shape a Clay Pot', desc: 'Coil stream clay mixed with sand into a pot. It must then dry for two days in the shade and out of the rain (Elevated Storage rack, or a ground pile under a roof) before firing, or the steam inside the clay cracks it.', cost: { clay: 2 }, out: { raw_pot: 1 }, mins: 50 },
    { id: 'pot', name: 'Fire the Clay Pot', desc: 'Warm the dry pot slowly at the edge of the fire, then bury it in the embers for hours (open firing). Needed for soups, salt and mashes.', cost: { dry_pot: 1, firewood: 3 }, needFire: true, tool: 'pot', mins: 180 },
    { id: 'tongs', name: 'Bamboo Tongs', desc: 'A bamboo cane split half way and bent: tongs for lifting hot stones out of the fire. With them you can boil water in a coconut shell.', cost: { bamboo: 1 }, tool: 'tongs', mins: 10 },
    { id: 'sandals', name: 'Coir Sandals', desc: 'Soles of layered coconut husk fibre tied on with cord. You put them on at once: you walk 30% faster, 20% on the volcano, 10% in water. On the reef flat they protect your feet from coral cuts and most stonefish spines. They wear through in 28 days.', cost: { coconut: 2, cordage: 2 }, tool: 'sandals', mins: 50 },
    { id: 'spear', name: 'Bamboo Spear', desc: 'Spear reef fish, crabs and small game: one animal per thrust. Fishing line and hooks catch more fish at a time.', cost: { bamboo: 2, cordage: 1 }, tool: 'spear', mins: 35 },
    { id: 'canteen', name: 'Bamboo Water Canteen', desc: 'Collect stream water to boil over your fire or water garden beds.', cost: { bamboo: 2, cordage: 1 }, tool: 'canteen', mins: 25 },
    { id: 'machete', name: 'Obsidian Chopper', desc: 'A heavy obsidian blade knapped to a long edge, set in resin glue in a hardwood handle and lashed. Chops cane, coconuts and wood fast, but volcanic glass is brittle. (A real steel machete lies in the settlers\' crate.)', cost: { obsidian: 1, firewood: 1, glue: 1, cordage: 1 }, tool: 'machete', mins: 45, knap: true },
    { id: 'chiliSpray', name: 'Chili Pest Spray (×3)', desc: 'Organic capsaicin spray deterring crop insects & raiders for 36h.', cost: { chili: 2, clean_water: 1 }, addSpray: 3, mins: 15 }
  ];

  const COOK_RECIPES = [
    { id: 'steam_shellfish', name: 'Steamed Shellfish', desc: 'Shellfish from the reef flat, steamed in wet leaves over the fire until they open.', cost: { shellfish: 3 }, needFire: true, out: { cooked_seafood: 1 }, mins: 15, inheritFresh: 'shellfish' },
    { id: 'grill_octopus', name: 'Grilled Octopus', desc: 'Beaten tender on a rock, then grilled.', cost: { octopus: 1 }, needFire: true, out: { cooked_seafood: 2 }, mins: 20, inheritFresh: 'octopus' },
    { id: 'stone_boil', name: 'Stone-Boil Water in a Coconut Shell (×1)', desc: 'Heat fist-sized stones in the fire, lift them with bamboo tongs into a coconut shell of water, one after another, until it boils for a minute. No pot needed: the oldest way to boil water. Granite pebbles from the stream bank are ideal, once they are dry.', cost: { raw_water: 1, firewood: 1 }, needFire: true, needGear: 'tongs', needItems: { coconut_shell: 1, stones: 1 }, out: { clean_water: 1 }, mins: 30 },
    { id: 'boil_water', name: 'Boil Stream Water in the Pot (×2)', desc: 'Purifies stream or well water: a rolling boil for a minute kills germs.', cost: { raw_water: 2 }, needFire: true, needGear: 'pot', out: { clean_water: 2 }, mins: 20 },
    { id: 'sea_salt', name: 'Boil Down Sea Salt (×1)', desc: 'Boil sea water in the clay pot until only salt crystals are left: about a tenth of a kilo of salt from three litres. For curing fish and meat, soups and bread.', cost: { seawater: 3, firewood: 2 }, needFire: true, needGear: 'pot', out: { sea_salt: 1 }, mins: 120 },
    { id: 'cooked_rice', name: 'Boil Rice Bowl', desc: '410 kcal staple carbs.', cost: { rice: 1, clean_water: 1 }, needFire: true, out: { cooked_rice: 1 }, mins: 25, learnPlant: 'rice' },
    { id: 'cooked_taro', name: 'Roast Safe Taro', desc: 'Neutralizes raw oxalates (340 kcal).', cost: { taro: 1 }, needFire: true, out: { cooked_taro: 1 }, mins: 25, learnPlant: 'taro' },
    { id: 'cooked_cassava', name: 'Cook Safe Cassava', desc: 'Neutralizes raw cyanogens (420 kcal).', cost: { cassava: 1 }, needFire: true, out: { cooked_cassava: 1 }, mins: 30, learnPlant: 'cassava' },
    { id: 'cassava_flour', name: 'Cassava Flour (×2)', desc: 'Grate, soak, squeeze out the bitter juice and toast dry over the fire: removes the cyanogens.', cost: { cassava: 2, raw_water: 1 }, needFire: true, needGear: 'grater', out: { cassava_flour: 2 }, mins: 60, learnPlant: 'cassava' },
    { id: 'cassava_bread', name: 'Bake Cassava Flatbread (×2)', desc: 'Flour, water and sea salt baked in the clay oven (1 Dry Wood fires it). Keeps 5 days.', cost: { cassava_flour: 1, clean_water: 1, sea_salt: 1, firewood: 1 }, needOven: true, out: { cassava_bread: 2 }, mins: 40 },
    { id: 'roast_sweet_potato', name: 'Roast Sweet Potato in Embers', desc: 'Buried in hot ash until soft and sweet.', cost: { sweet_potato: 1 }, needFire: true, out: { roast_sweet_potato: 1 }, mins: 25, learnPlant: 'sweet_potato' },
    { id: 'fish_soup', name: 'Salted Fish Soup', desc: 'Fish simmered in the clay pot with water and sea salt: protein, fluid & electrolytes.', cost: { raw_fish: 1, clean_water: 1, sea_salt: 1 }, needFire: true, needGear: 'pot', out: { fish_soup: 1 }, mins: 30, inheritFresh: 'raw_fish' },
    { id: 'coconut_milk', name: 'Press Coconut Milk', desc: 'No fire. Grated coconut meat squeezed through fibre: rich fats. The half shell goes into your pack as a bowl.', cost: { coconut: 1 }, needFire: false, out: { coconut_milk: 1, coconut_shell: 1 }, mins: 15 },
    { id: 'fruit_mash', name: 'Banana-Papaya Mash', desc: 'No fire. Mashed in the clay pot: quick energy & Vitamin C.', cost: { banana: 2, papaya: 1 }, needFire: false, needGear: 'pot', out: { fruit_mash: 1 }, mins: 10 },
    { id: 'cooked_breadfruit', name: 'Bake Breadfruit', desc: 'Hearty roasted starch (365 kcal).', cost: { breadfruit: 1 }, needFire: true, out: { cooked_breadfruit: 1 }, mins: 25, learnPlant: 'breadfruit' },
    { id: 'cooked_shoots', name: 'Boil Bamboo Shoots', desc: 'Peel the young shoot, slice it and boil it in fresh water for 20 minutes or more: the boiling drives off the cyanide.', cost: { bamboo_shoot: 1, clean_water: 1 }, needFire: true, needGear: 'pot', out: { cooked_shoots: 1 }, mins: 30, learnPlant: 'bamboo' },
    { id: 'cooked_fish', name: 'Grill Reef Fish', desc: 'Eliminates raw parasite risk; clean protein.', cost: { raw_fish: 1 }, needFire: true, out: { cooked_fish: 1 }, mins: 20, inheritFresh: 'raw_fish' },
    { id: 'cured_fish', name: 'Calamansi-Cured Ceviche', desc: 'No fire. Lime juice firms and whitens the fish, but it is still raw: parasites survive. Eat it fresh and accept the raw-fish risk.', cost: { raw_fish: 1, calamansi: 1 }, needFire: false, out: { cured_fish: 1 }, mins: 15, inheritFresh: 'raw_fish', learnPlant: 'calamansi' },
    { id: 'cooked_crab', name: 'Roast Island Crab', desc: 'Safe roasted protein & electrolytes.', cost: { raw_crab: 1 }, needFire: true, out: { cooked_crab: 1 }, mins: 20, inheritFresh: 'raw_crab' },
    { id: 'cooked_rodent', name: 'Roast Small Game', desc: 'Wild mice from the snare, roasted through.', cost: { raw_rodent: 1 }, needFire: true, out: { cooked_meat: 1 }, mins: 20, inheritFresh: 'raw_rodent' },
    { id: 'sugared_fruit', name: 'Sugarcane-Preserved Mango', desc: 'Lasts 45 days. Sweet morale ration.', cost: { mango: 1, sugarcane: 1 }, needFire: true, out: { sugared_fruit: 1 }, mins: 25, learnPlant: 'sugarcane' },
    { id: 'electrolyte_drink', name: 'Calamansi-Coconut Tonic', desc: 'No fire. Restores Hydration, Vit C & Electrolytes.', cost: { coconut: 1, calamansi: 1 }, needFire: false, out: { electrolyte_drink: 1 }, mins: 10 },
    { id: 'lemongrass_tea', name: 'Lemongrass Herbal Tea', desc: 'Refreshing morale boost.', cost: { lemongrass: 1, clean_water: 1 }, needFire: true, out: { lemongrass_tea: 1 }, mins: 15, learnPlant: 'lemongrass' },
    { id: 'green_banana', name: 'Boil Green Bananas', desc: 'Pick the hard, still green fingers of the bunch, peel them and boil them soft in the clay pot. Eases an upset stomach (GI Upset): in trials in Bangladesh, cooked green banana sped recovery from diarrhoea in children.', cost: { banana: 2, clean_water: 1 }, needFire: true, needGear: 'pot', out: { green_banana: 1 }, mins: 30 },
    { id: 'ginger_tonic', name: 'Warming Ginger Brew', desc: 'Fresh ginger simmered in water: eases nausea and warms you. It does not cure an infection.', cost: { ginger: 1, clean_water: 1 }, needFire: true, out: { ginger_tonic: 1 }, mins: 15, learnPlant: 'ginger' }
  ];

  const STRUCTURES = [
    {
      type: 'campfire', name: 'Campfire (→ Basalt Fire Pit)',
      desc: 'Cook, boil water, deter mosquitoes. Three ways to light it: the lighter (limited gas), chalcedony struck on the back of the steel knife, or a branch lit at a volcano vent. Keep rain off with a Rain Cover over the Fire (or lay it under a rock overhang), never under the low roof of your sleeping shelter; upgrade with Black Basalt to bank embers 18h.',
      cost: { basalt: 3, firewood: 2 }, mins: 35,
      placementRule: 'land', colliderRadius: 0.95, footprint: 1.8
    },
    {
      type: 'shelter', name: 'Lean-To of Branches & Banana Leaves',
      desc: 'Branch frame thatched with leaves (any thatch: the tougher, the longer the roof lasts). Shields you from midday sun & rainstorms, boosts sleep & attracts Camp Geckos. Never light a fire under its low leaf roof.',
      cost: { firewood: 4, palm_fronds: 4, cordage: 1 }, mins: 65,
      placementRule: 'flat', colliderRadius: 1.85, footprint: 3.4
    },
    {
      type: 'hut', name: 'Timber & Clay Hut (4 stages)', stages: true,
      desc: 'Its own building site, anywhere on flat ground: basalt foundation, timber and clay walls, bamboo roof, bamboo door. Each stage needs its own materials, and you see the hut grow. Full storm and sun shield and the best sleep.',
      cost: { basalt: 8 }, mins: 60,   // what the first stage (the foundation) needs; the later stages are in HUT_STAGES
      placementRule: 'flat', colliderRadius: 2.0, footprint: 4.2
    },
    {
      type: 'garden', name: 'Tilled Garden Bed',
      desc: 'Soil tilled with the Chalcedony Hoe and edged with wood, for root crops, herbs, vines & grasses. Trees and shrubs go into a Planting Pit: E against the ground with the knife or machete. Matching biome +20%.',
      cost: { log: 1, firewood: 2 }, needGear: 'hoe', mins: 45,
      placementRule: 'land', colliderRadius: 1.35, footprint: 2.6
    },
    {
      type: 'rain_collector', name: 'Bamboo Rainwater Collector',
      desc: 'A leaf funnel draining into a bamboo barrel. Rain is clean when it falls, but what runs off leaves and stands in an open barrel is not: mosquitoes breed in it within days. Cover the barrel; on Hard and Extremely Hard boil the water.',
      cost: { bamboo: 3, cordage: 1, palm_fronds: 2 }, mins: 45,
      placementRule: 'land', colliderRadius: 0.95, footprint: 2.0
    },
    {
      type: 'fire_cover', name: 'Rain Cover over the Fire',
      desc: 'Four posts and a thatched roof high above your fire place (2.4 m), so the flames cannot reach it and the smoke escapes under the eaves. It keeps rain off the fire. Build it right over a campfire. Never cook under the low roof of your sleeping shelter: dry thatch catches fire. Later it can become a kitchen hut.',
      cost: { firewood: 4, cordage: 2, palm_fronds: 4 }, mins: 60,
      placementRule: 'overfire', colliderRadius: 0.2, footprint: 2.6
    },
    {
      type: 'storage', name: 'Elevated Food Storage Rack',
      desc: 'Unlocks camp storage inventory: sheds carry weight, cuts stored spoilage by 45%, and blocks crab/rodent raids.',
      cost: { bamboo: 3, cordage: 2 }, mins: 55,
      placementRule: 'land', colliderRadius: 1.05, footprint: 2.2
    },
    {
      type: 'drying_rack', name: 'Drying & Smoking Rack',
      desc: 'Preserve fish, meat & fruit into lightweight 28–38 day rations.',
      cost: { bamboo: 3, cordage: 2, firewood: 1 }, mins: 45,
      placementRule: 'land', colliderRadius: 1.0, footprint: 2.2
    },
    {
      type: 'fish_trap', name: 'Woven Fish Trap',
      desc: 'MUST be placed in shallow reef or Freshwater Stream water for passive Reef Fish catches.',
      cost: { bamboo: 2, cordage: 2 }, mins: 40,
      placementRule: 'water', colliderRadius: 0.7, footprint: 1.5
    },
    {
      type: 'rodent_snare', name: 'Rodent Snare',
      desc: 'A spring snare baited with grain: catches the small wild mice that raid your stores (your tame hooded rats know the camp and never go near it).',
      cost: { firewood: 1, cordage: 2 }, mins: 25,
      placementRule: 'land', colliderRadius: 0.55, footprint: 1.3
    },
    {
      type: 'compost', name: 'Compost Heap',
      desc: 'Wood-framed heap for peels, leaves and scraps. 4 loads ripen in about 3 days (turning speeds it up) into 2× Ripe Compost: +30% soil fertility. Upgrade: a compost latrine beside it.',
      cost: { firewood: 3 }, mins: 30,
      placementRule: 'land', colliderRadius: 0.9, footprint: 1.8
    },
    {
      type: 'oven', name: 'Clay Bread Oven',
      desc: 'Domed oven of stream clay on a basalt base. Bakes cassava flatbread.',
      cost: { clay: 10, basalt: 4, firewood: 2 }, mins: 120,
      placementRule: 'flat', colliderRadius: 1.0, footprint: 2.0
    },
    {
      type: 'well', name: 'Dug Well',
      desc: 'Dig down to the fresh groundwater that floats on the salt water under the island, and line the shaft with stones. Dig at least 25 m from the sea, or the water turns brackish. It keeps giving water in the dry season, when the lower stream sinks into the sand.',
      cost: { stones: 6, firewood: 2 }, mins: 300,
      placementRule: 'land', colliderRadius: 0.9, footprint: 1.8
    },
    {
      type: 'raft', name: 'Bamboo Raft',
      desc: 'Eleven bamboo canes lashed side by side, with a paddle. Carries you across a calm strait: slow, and it can capsize in a breeze. Build it on the beach.',
      cost: { bamboo: 12, cordage: 6, firewood: 2 }, mins: 240,
      placementRule: 'shore', colliderRadius: 1.2, footprint: 3.0
    },
    {
      type: 'raft_log', name: 'Log Raft',
      desc: 'Three dry logs, driftwood or felled timber that has dried for a week, lashed side by side under two cross-poles, with a paddle. Dry wood floats well; a freshly felled trunk is full of sap and lies deep in the water. As slow as the bamboo raft, and it can capsize in a breeze too. Build it on the beach.',
      cost: { driftwood_log: 3, cordage: 6, firewood: 2 }, mins: 240,
      placementRule: 'shore', colliderRadius: 1.2, footprint: 3.0
    },
    {
      type: 'canoe', name: 'Dugout Canoe (log on the beach)',
      desc: 'One log makes one canoe. Fell a tree and drag a single log to the beach: then hollow it, either with the axe or adze alone or with glowing embers, fit an outrigger, and one day a sail. Takamaka is the canoe wood of these islands.',
      cost: { log: 1, firewood: 2 }, needGear: 'axe', mins: 120,
      placementRule: 'shore', colliderRadius: 1.4, footprint: 3.4
    },
    {
      type: 'pest_border', name: 'Companion Pest Border',
      desc: 'Lemongrass + Marigold + Chili living shield lowering mosquitoes, crop insects & raiders organically.',
      cost: { lemongrass: 1, marigold: 1, chili: 1 }, mins: 30,
      placementRule: 'land', colliderRadius: 0.8, footprint: 2.2
    }
  ];

  return {
    BIOME: B, SUBSTITUTES, isFlowering, flowerNote, roofLife, THATCH_ORDER, scaleDays, realLabel, timeNote, REAL_TIME, FAMILY_INFO, FAMILY_NOTES, MIMICS, MIMIC_NOTE,
    DIFFICULTIES, PLANTS, FAUNA, EXTRA_ITEMS, TOOL_RECIPES, COOK_RECIPES, STRUCTURES, KEY_TRAITS, JUNGLE_PLANTS, FELLABLE, FELL_INFO,
    // Timber & Clay Hut, built in stages on its own building site
    HUT_STAGES: [
      { id: 'foundation', name: 'Basalt Foundation', icon: '🪨', cost: { basalt: 8 }, mins: 60, desc: 'Level the ground and lay a raised base of black basalt that keeps the floor dry.' },
      { id: 'walls', name: 'Timber & Clay Walls', icon: '🧱', cost: { log: 2, firewood: 2, clay: 6, cordage: 1 }, mins: 120, desc: 'Corner posts of timber (felled trees or big driftwood logs from the beach) and a lashed frame, daubed with clay from the stream banks.' },
      { id: 'roof', name: 'Bamboo Roof', icon: '🎋', cost: { bamboo: 6, cordage: 2 }, mins: 90, desc: 'Bamboo rafters covered with overlapping half-canes, lashed with cordage.' },
      { id: 'door', name: 'Bamboo Door', icon: '🚪', cost: { bamboo: 2, cordage: 1 }, mins: 30, desc: 'Canes lashed side by side with cordage and hung in the doorway.' }
    ],
    MAX_CARRY_KG: 40.0   // fallback; each difficulty sets its own (carryKg)
  };
})();
