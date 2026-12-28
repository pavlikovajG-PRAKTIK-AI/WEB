/* ============================================================================
   js/state.js — Save schema, Carry Weight, Storage & Offline Saves
   ============================================================================ */
window.PS = window.PS || {};

PS.state = (function () {
  const SAVE_KEY = 'pandanus_shore_save';
  const WORLD_SCALE = Math.sqrt(10);   // island 10x the area of the first version (see world3d.js)
  const IDB_NAME = 'PandanusShoreAssetsDB';
  const IDB_STORE = 'sprites';

  let current = null;
  const SLOT_PREF = 'ps_active_slot', SLOT_COUNT = 3;
  function readLS(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function writeLS(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  let activeSlot = Math.min(SLOT_COUNT, Math.max(1, parseInt(readLS(SLOT_PREF), 10) || 1));
  const slotKey = n => n === 1 ? SAVE_KEY : `${SAVE_KEY}_slot${n}`;
  const backupKey = n => slotKey(n) + '_presleep';
  const customAssets = {};

  function createInitial(difficulty = 'hard') {
    const botanyProgress = {};
    Object.values(PS.DATA.PLANTS).forEach(p => {
      botanyProgress[p.id] = p.startKnown ? 2 : 0;
    });

    return installGear({
      version: 5,
      difficulty,
      location: (PS.BIOME && PS.BIOME.locationLabel) || 'Indian Ocean',
      day: 1,
      minuteOfDay: 480,
      speed: 1,
      weather: 'Sunny',
      ambientTemp: 28,
      offlineAdvance: false,
      autoPauseDanger: true,
      showAdvisor: true,
      lastSavedEpoch: Date.now(),
      player: { x: 4 * WORLD_SCALE, z: 37 * WORLD_SCALE, yaw: 0, pitch: -0.05, ashore: true },   // ashore: not placed yet, see syncFromState
      worldScale: WORLD_SCALE, worldSeed: newSeed(), islandPlan: 2, torchUntil: 0,
      controls: { freeMouse: true, sensitivity: 1.0, smoothness: 0.72, invertY: false, deadzone: 0.28 },
      equippedIdx: 0,
      vitals: {
        kcal: 1980, maxKcal: 2400, water: 88, sleep: 92, stamina: 96, morale: 84,
        bodyTemp: 36.8, carbs: 78, protein: 75, fat: 72, vitC: 84, elec: 86
      },
      ailments: { sunburn: 0, bites: 0, nausea: 0, giUpset: 0, sting: 0 },
      gear: { lighterFuel: 100 },   // the tools themselves are items (tool_…): see installGear
      toolItems: 1,
      fire: { lit: false, hoursLeft: 0, embersHours: 0 },
      tortoise: { befriended: false, trust: 0, name: 'Shelly', atCamp: false },
      pets: { trust: {}, tamed: [], hostile: {} },
      notebook: { words: {}, entries: [] },
      level2: { spot: Math.floor(Math.random() * 4), gaps: {} },
      geckosWelcomed: 0,
      pests: { sprayHours: 0 },
      botanyProgress,
      worldNodes: {},
      inventory: [
        { id: 'coconut', qty: 2, age: 0 },
        { id: 'banana', qty: 2, age: 0 },
        { id: 'clean_water', qty: 2, age: 0 },
        { id: 'bottle', qty: 1, age: 0 },   // the clean water is in it
        { id: 'tool_knife', qty: 1, age: 0 }, { id: 'tool_lighter', qty: 1, age: 0 }
      ],
      storageInv: [],
      piles: [],
      nextPileId: 1,
      startedAt: Date.now(),
      quests: { done: [], seeded: true, collapsed: false },
      built: []
    });
  }

  /** The number a new island grows from; ?seed=123 in the address asks for a certain one. */
  function newSeed() {
    let n = 0; try { n = parseInt(new URLSearchParams(location.search).get('seed'), 10); } catch (e) { /* no URL API */ }
    return n > 0 ? n % 2147483645 : 1 + Math.floor(Math.random() * 999999);   // short enough to pass on to a classmate
  }
  /** The island was built but nobody has played it yet: the next new game may keep it. */
  let unusedSeed = 0;
  function keepSeed(n) { unusedSeed = n; }
  /** want: the island number the player asked for, if any. */
  function takeSeed(want) { const n = want > 0 ? want % 2147483645 : unusedSeed; unusedSeed = 0; if (n && current) current.worldSeed = n; }

  /* ---------- Tools are things: each is an item with its weight, in the Backpack, in storage or on the ground ---------- */
  const TOOLS = ['knife', 'lighter', 'spear', 'bow', 'canteen', 'machete', 'chiliSpray', 'axe', 'adze', 'hoe', 'pot', 'grater', 'tongs', 'hooks'];
  /** gear.axe and the others tell whether the tool is in the Backpack, the only place it can be used from. Setting one puts it in or takes it out.
      The kind of a tool (steel machete, obsidian spear point, iron hooks, catches left) and the sandals on your feet stay plain values. */
  function installGear(s) {
    const g = s.gear, inPack = id => s.inventory.reduce((n, i) => n + (i.id === id ? i.qty : 0), 0);
    TOOLS.forEach(k => {
      const id = 'tool_' + k, many = k === 'chiliSpray'; delete g[k];
      Object.defineProperty(g, k, { enumerable: true, configurable: true, get: () => many ? inPack(id) : inPack(id) > 0,
        set: v => {
          const want = many ? Math.max(0, Number(v) || 0) : v ? 1 : 0, n = inPack(id);
          if (want < n) { s.inventory.forEach(i => { if (i.id === id) i.qty = 0; }); s.inventory = s.inventory.filter(i => i.qty > 0); if (want) s.inventory.push({ id, qty: want, age: 0 }); }
          else if (want > n) { if (s === current) addItem(id, want - n, 0, 'pack'); else s.inventory.push({ id, qty: want - n, age: 0 }); }
        } });
    });
    return s;
  }
  /** Where a tool lies: 'pack', 'storage', 'pile' or null (you do not have it). */
  function whereTool(k) {
    const id = 'tool_' + k;
    return countItem(id, 'pack') ? 'pack' : countItem(id, 'storage') ? 'storage' : (current.piles || []).some(p => p.items.some(i => i.id === id)) ? 'pile' : null;
  }
  function ownsTool(k) { return TOOLS.includes(k) ? !!whereTool(k) : !!current.gear[k]; }
  /** Added to "you need the …" when the tool only lies somewhere else. */
  function toolHint(k) { const w = whereTool(k); return w === 'storage' ? ' It is in your storage rack: take it into the Backpack.' : w === 'pile' ? ' It lies in a pile on the ground: take it into the Backpack.' : ''; }
  /** A better one takes the place of the old one, wherever that lies (steel machete, iron hooks). */
  function replaceTool(k) {
    const id = 'tool_' + k, keep = i => i.id !== id;
    current.inventory = current.inventory.filter(keep); current.storageInv = current.storageInv.filter(keep); (current.piles || []).forEach(p => { p.items = p.items.filter(keep); }); cleanupPiles();
    current.gear[k] = true;
  }
  /** Saves from before 28 December 2026: tools were only marked as owned. They move into the Backpack; what would overload it goes to the storage rack, if there is one. */
  function toolsToItems(m, old) {
    const rack = (m.built || []).some(b => b.type === 'storage'), diff = PS.DATA.DIFFICULTIES[m.difficulty] || PS.DATA.DIFFICULTIES.hard, max = diff.carryKg || PS.DATA.MAX_CARRY_KG;
    let w = m.inventory.reduce((t, i) => t + ((PS.DATA.PLANTS[i.id] || PS.DATA.EXTRA_ITEMS[i.id] || {}).weight ?? 0.3) * i.qty, 0);
    TOOLS.forEach(k => {
      const qty = k === 'knife' || k === 'lighter' ? 1 : k === 'chiliSpray' ? Number(old.chiliSpray) || 0 : old[k] ? 1 : 0; if (!qty) return;
      const id = 'tool_' + k, kg = PS.DATA.EXTRA_ITEMS[k === 'spear' && old.flintSpear ? 'tool_flintSpear' : id].weight * qty, home = rack && w + kg > max && k !== 'knife' && k !== 'lighter';
      (home ? m.storageInv : m.inventory).push({ id, qty, age: 0 }); if (!home) w += kg;
    });
    m.toolItems = 1;
  }

  function get() { return current; }
  function set(s) { current = s; return current; }
  function getDiffConfig() {
    return PS.DATA.DIFFICULTIES[(current && current.difficulty) || 'hard'] || PS.DATA.DIFFICULTIES.hard;
  }

  function getBotanyStage(plantId) {
    if (!current || !PS.DATA.PLANTS[plantId]) return 2;
    return current.botanyProgress[plantId] || 0;
  }
  function setBotanyStage(plantId, stage) {
    if (!current || !PS.DATA.PLANTS[plantId]) return;
    current.botanyProgress[plantId] = Math.max(current.botanyProgress[plantId] || 0, Math.min(2, stage));
    const st = current.botanyProgress[plantId], e = journalSee('plant', plantId);
    if (st >= 1 && e.studied == null) e.studied = current.day;
    if (st >= 2 && e.mastered == null) e.mastered = current.day;
  }

  /* ---------- Discovery journal ---------- */
  function getJournal() {
    if (!current.journal || typeof current.journal !== 'object') current.journal = { plants: {}, fauna: {} };
    return current.journal;
  }
  function journalSee(kind, id) {
    const book = getJournal()[kind === 'fauna' ? 'fauna' : 'plants'];
    if (!book[id]) book[id] = { seen: current.day };
    return book[id];
  }
  function journalAdd(kind, id, field, n = 1) { const e = journalSee(kind, id); e[field] = (e[field] || 0) + n; }
  function isPlantMastered(plantId) { return getBotanyStage(plantId) >= 2; }
  /** English name (Latin name, Czech name) */
  function fullName(id) {
    const p = PS.DATA.PLANTS[id] || PS.DATA.JUNGLE_PLANTS[id]; if (!p) return getDisplayName(id);
    const sci = `${p.scientific}${p.cz ? ', ' + p.cz : ''}`, m = p.name.match(/^(.*?) \((.*)\)$/);
    return m ? `${m[1]} (${m[2]}; ${sci})` : `${p.name} (${sci})`;
  }
  /** Experience with a species, earned by play: 0 unknown, 1 observed, 2 identified, 3 gatherer (knows how to propagate it), 4 grower, 5 expert. */
  const SPECIES_LEVELS = [
    { n: 'Unknown', how: '' },
    { n: 'Observed', how: 'Field observation [I]' },
    { n: 'Identified', how: 'Run the identification key [I]' },
    { n: 'Gatherer', how: 'Harvest it once in the wild: you learn how it is propagated and can plant it' },
    { n: 'Grower', how: 'Harvest it once from your own bed or pit: +1 yield' },
    { n: 'Expert', how: 'Harvest it 3× from your own beds or pits: grows 20% faster' }
  ];
  function getSpeciesLevel(id) {
    const p = PS.DATA.PLANTS[id]; if (!p) return 5;
    const st = getBotanyStage(id); if (st < 1) return 0; if (st < 2) return 1;
    const e = getJournal().plants[id] || {};
    if (!p.startKnown && !(e.harvested > 0)) return 2;
    const g = e.grown || 0; return g >= 3 ? 5 : (g >= 1 ? 4 : 3);
  }
  function canPlant(id) { return getSpeciesLevel(id) >= 3; }
  function getMasteredCount() {
    return Object.keys(PS.DATA.PLANTS).filter(id => getBotanyStage(id) >= 2).length;
  }
  function getObservedCount() {
    return Object.keys(PS.DATA.PLANTS).filter(id => getBotanyStage(id) === 1).length;
  }

  function getItemDef(id) {
    if (id === 'tool_machete' && current && current.gear.steelMachete) return PS.DATA.EXTRA_ITEMS.tool_steelMachete;
    if (id === 'tool_hooks' && current && current.gear.ironHooks) return PS.DATA.EXTRA_ITEMS.tool_ironHooks;
    if (id === 'tool_spear' && current && current.gear.flintSpear) return PS.DATA.EXTRA_ITEMS.tool_flintSpear;
    return PS.DATA.PLANTS[id] || PS.DATA.EXTRA_ITEMS[id] || { name: id, cat: 'Misc', weight: 0.3, spoilDays: 999 };
  }

  function getDisplayName(id) {
    const p = PS.DATA.PLANTS[id];
    if (p) {
      const st = getBotanyStage(id);
      if (st === 0) return `Unknown (${p.unknownName})`;
      if (st === 1) return `Observed: ${p.unknownName}`;
    }
    return getItemDef(id).name;
  }

  function isPileContainer(container) { return typeof container === 'string' && container.indexOf('pile:') === 0; }
  function getPileById(id) { return (current && current.piles || []).find(p => p.id === Number(id)) || null; }
  function getContainerList(container = 'pack') {
    if (isPileContainer(container)) { const p = getPileById(container.slice(5)); return p ? p.items : []; }
    return container === 'storage' ? current.storageInv : current.inventory;
  }
  function setContainerList(container, list) {
    if (isPileContainer(container)) { const p = getPileById(container.slice(5)); if (p) p.items = list; }
    else if (container === 'storage') current.storageInv = list;
    else current.inventory = list;
  }

  function countItem(id, container = 'pack') {
    if (container === 'all') return countItem(id, 'pack') + countItem(id, 'storage');
    return getContainerList(container).filter(i => i.id === id).reduce((sum, i) => sum + i.qty, 0);
  }

  /** Trunks you are dragging (felled timber, fresh or dry, and driftwood). */
  function draggedLogs() { return ['log', 'dry_log', 'driftwood_log'].reduce((t, id) => t + countItem(id, 'pack'), 0); }
  /** How many more of this item fit under the Backpack limit. */
  function roomFor(id) {
    if (getItemDef(id).dragged) return Math.max(0, 1 - draggedLogs());   // a trunk is dragged, one at a time
    const w = getItemDef(id).weight ?? 0.3; return Math.max(0, Math.floor((getMaxCarry() - getCarryWeight()) / w + 1e-6)); }
  function addItem(id, qty = 1, ageDays = 0, container = 'pack') {
    if (qty <= 0) return;
    if (container === 'pack' && current && current.player) {   // over the limit nothing more can be lifted: the rest stays on the ground where you stand
      const fit = Math.min(qty, roomFor(id)), rest = qty - fit, def0 = getItemDef(id);
      if (rest > 0) {
        addToPileAt(current.player.x, current.player.z, id, rest);
        if (PS.world && PS.world.rebuildPiles) PS.world.rebuildPiles();
        if (PS.ui) PS.ui.showToast(def0.dragged ? `🪵 You can drag only one log at a time: ${rest}× ${itemName(id)} stay on the ground here.` : `⚖️ Backpack full (${getMaxCarry()} kg): ${rest}× ${itemName(id)} stay on the ground. Drop or store something to carry more.`);
        if (fit <= 0) return;
        qty = fit;
      }
    }
    const list = getContainerList(container);
    const def = getItemDef(id);
    const clampedAge = def.driesDays ? Math.max(0, Math.min(def.driesDays, ageDays)) : def.spoilDays >= 900 ? 0 : Math.max(0, Math.min(def.spoilDays * 0.95, ageDays));
    const existing = list.find(i => i.id === id && Math.abs(i.age - clampedAge) < 0.35);
    if (existing) {
      existing.age = (existing.age * existing.qty + clampedAge * qty) / (existing.qty + qty);
      existing.qty += qty;
    } else {
      list.push({ id, qty, age: clampedAge });
    }
  }

  function removeItem(id, qty = 1, container = 'pack') {
    if (countItem(id, container) < qty) return { ok: false, freshnessRatio: 1 };
    const list = getContainerList(container);
    const def = getItemDef(id);
    let rem = qty;
    let totalFreshWeighted = 0;

    const matching = list.filter(i => i.id === id).sort((a, b) => b.age - a.age);
    for (const slot of matching) {
      if (rem <= 0) break;
      const take = Math.min(slot.qty, rem);
      const fresh = def.spoilDays >= 900 ? 1 : Math.max(0.05, 1 - slot.age / def.spoilDays);
      totalFreshWeighted += fresh * take;
      slot.qty -= take;
      rem -= take;
    }
    setContainerList(container, list.filter(i => i.qty > 0));
    return { ok: true, freshnessRatio: totalFreshWeighted / qty };
  }

  /* ---------- Costs with stand-ins: the biome pack may let one material replace another (rattan for bamboo) ---------- */
  const subsOf = id => ((PS.DATA && PS.DATA.SUBSTITUTES) || {})[id] || [];
  /** Amount usable for a cost of `id`: the item itself plus its stand-ins. */
  function countUsable(id, container = 'pack') { return subsOf(id).reduce((t, k) => t + countItem(k, container), countItem(id, container)); }
  /** Pays `qty` of `id`, the item itself first, then its stand-ins. */
  function removeUsable(id, qty = 1, container = 'pack') {
    if (countUsable(id, container) < qty) return { ok: false, freshnessRatio: 1, used: {} };
    const used = {}; let rem = qty, fw = 0;
    [id, ...subsOf(id)].forEach(k => { const n = Math.min(rem, countItem(k, container)); if (n > 0) { const r = removeItem(k, n, container); fw += r.freshnessRatio * n; used[k] = n; rem -= n; } });
    return { ok: true, freshnessRatio: fw / qty, used };
  }
  /** "Bamboo (or Rattan)" for cost lists. */
  /** The name of what you carry: the part of the plant, not the whole plant (Coconut, not Coconut Palm). */
  function itemName(id) { const A = PS.DATA && PS.DATA.BIOME && PS.DATA.BIOME.COST_AS; return A && A[id] && getBotanyStage(id) > 0 ? A[id] : getDisplayName(id); }
  function costName(id) {
    const T = PS.DATA && PS.DATA.BIOME && PS.DATA.BIOME.THATCH;
    if (T && id === T.item) return `${T.label} (any: leaves, mats, grass, pandanus, fan palm)`;
    const s = subsOf(id); return itemName(id) + (s.length ? ` (or ${s.map(itemName).join(', ')})` : '');
  }
  /** Does this shelter's roof still keep the rain out? A hut has a bamboo roof; a thatched roof wears out with time. */
  function roofTight(b) {
    if (!b || (b.type !== 'shelter' && b.type !== 'fire_cover')) return false;
    const now = getCurrentTotalDays();
    if (b.type === 'shelter' && (b.tier || 1) >= 2) {   // the hut's roof of split bamboo lasts for years, but it rots in the end too
      if (!b.roofLife) { b.roofMix = { bamboo: 6 }; b.roofDay = now; b.roofLife = PS.DATA.scaleDays(2500, getDiffConfig().id); }
      return now - b.roofDay < b.roofLife;
    }
    if (!b.roofLife) { b.roofMix = b.roofMix || { palm_fronds: 4 }; b.roofDay = now; b.roofLife = PS.DATA.roofLife(b.roofMix) || 26; }   // older saves: the roof starts now
    const wear = b.type === 'fire_cover' && (b.tier || 1) >= 2 ? 0.5 : 1;   // the kitchen hut's walls and deep eaves halve the wear
    return (now - b.roofDay) * wear < b.roofLife;
  }

  /* ---------- Proximity: cook only at a lit fire, store only at the rack ---------- */
  const NEAR_RANGE = 12;
  function getNearestBuiltDist(type) {
    let best = Infinity;
    (current.built || []).forEach(b => { if (b.type === type) best = Math.min(best, Math.hypot(b.x - current.player.x, b.z - current.player.z)); });
    return best;
  }
  function isNearStorage() { return getNearestBuiltDist('storage') <= NEAR_RANGE; }
  function isNearLitFire() { return !!current.fire.lit && getNearestBuiltDist('campfire') <= NEAR_RANGE; }

  function transferItem(fromContainer, toContainer, slotIdx, qty = 1) {
    if (isPileContainer(toContainer) && !getPileById(toContainer.slice(5))) return false;
    if ((fromContainer === 'storage' || toContainer === 'storage') && !isNearStorage()) return false;
    const src = getContainerList(fromContainer);
    const slot = src[slotIdx];
    if (!slot || slot.qty < 1) return false;
    let moveQty = Math.min(slot.qty, qty);
    if (toContainer === 'pack') {   // nothing goes into the Backpack beyond its limit
      moveQty = Math.min(moveQty, roomFor(slot.id));
      if (moveQty < 1) { if (PS.ui) PS.ui.showToast(`⚖️ Too heavy: the Backpack is at its ${getMaxCarry()} kg limit.`); return false; }
    }
    const age = slot.age;
    slot.qty -= moveQty;
    setContainerList(fromContainer, src.filter(i => i.qty > 0));
    addItem(slot.id, moveQty, age, toContainer);
    return true;
  }

  /* ---------- Ground piles (drop anywhere, unprotected) ---------- */
  function getSlotsWeight(list) { return list.reduce((sum, slot) => sum + (getItemDef(slot.id).weight ?? 0.3) * slot.qty, 0); }
  function getPileDistance(pile) { return Math.hypot(pile.x - current.player.x, pile.z - current.player.z); }
  function findNearestPile(maxDist = 4.5) {
    let best = null, bd = maxDist;
    (current.piles || []).forEach(p => { const d = getPileDistance(p); if (d <= bd) { bd = d; best = p; } });
    return best;
  }
  function cleanupPiles() {
    const before = (current.piles || []).length;
    current.piles = (current.piles || []).filter(p => p.items && p.items.length > 0);
    return current.piles.length !== before;
  }
  function dropItem(slotIdx, qty = 1) {
    const slot = current.inventory[slotIdx];
    if (!slot || slot.qty < 1) return { ok: false, msg: 'Nothing to drop.' };
    const W = PS.world, p = current.player;
    const isDry = (x, z) => !W || !W.getTerrainHeight || (W.getTerrainHeight(x, z) >= 0.4 && !(W.isInStreamChannel && W.isInStreamChannel(x, z)));
    let x = p.x - Math.sin(p.yaw) * 1.4, z = p.z - Math.cos(p.yaw) * 1.4;
    if (!isDry(x, z)) { x = p.x; z = p.z; }
    if (!isDry(x, z)) return { ok: false, msg: '⚠️ Items would wash away in the water — step onto dry ground to drop them.' };
    if (!current.piles) current.piles = [];
    let pile = null, bd = 2.4;
    current.piles.forEach(pl => { const d = Math.hypot(pl.x - x, pl.z - z); if (d <= bd) { bd = d; pile = pl; } });
    let created = false;
    if (!pile) {
      pile = { id: current.nextPileId || 1, x, z, items: [] };
      current.nextPileId = pile.id + 1; current.piles.push(pile); created = true;
    }
    const id = slot.id, moveQty = Math.min(slot.qty, qty);
    transferItem('pack', 'pile:' + pile.id, slotIdx, moveQty);
    return { ok: true, created, pile, id, qty: moveQty };
  }

  /** Put items straight onto the ground pile nearest to (x, z), or start a new pile there (felling, limbing). */
  function addToPileAt(x, z, id, qty) {
    if (!current.piles) current.piles = [];
    let pile = null, bd = 2.4;
    current.piles.forEach(pl => { const d = Math.hypot(pl.x - x, pl.z - z); if (d <= bd) { bd = d; pile = pl; } });
    if (!pile) { pile = { id: current.nextPileId || 1, x, z, items: [] }; current.nextPileId = pile.id + 1; current.piles.push(pile); }
    addItem(id, qty, 0, 'pile:' + pile.id);
    return pile;
  }

  function getCarryWeight() {
    if (!current) return 0;
    return current.inventory.reduce((sum, slot) => sum + (getItemDef(slot.id).weight ?? 0.3) * slot.qty, 0);
  }

  /** Backpack limit by difficulty: Easy 50 kg, Hard 40 kg, Extremely Hard 30 kg. */
  function getMaxCarry() { const d = getDiffConfig && getDiffConfig(); return (d && d.carryKg) || PS.DATA.MAX_CARRY_KG; }
  function getEncumbrance() {
    const weight = getCarryWeight();
    const maxWeight = getMaxCarry();
    const ratio = weight / maxWeight;
    let speedMult = 1.0, staminaMult = 1.0, status = 'light';
    if (ratio > 0.75 && ratio <= 1.0) {   // a full pack slows you down; beyond the limit nothing more can be lifted
      const over = (ratio - 0.75) / 0.25;
      speedMult = 1.0 - over * 0.25;
      staminaMult = 1.0 + over * 0.5;
      status = 'heavy';
    } else if (ratio > 1.0 && ratio <= 1.6) {   // only an older save can be over the limit
      const over = (ratio - 1.0) / 0.6;
      speedMult = 0.75 - over * 0.25;
      staminaMult = 1.5 + over * 0.4;
      status = 'over';
    } else if (ratio > 1.6) {
      speedMult = 0.42;
      staminaMult = 2.0;
      status = 'over';
    }
    return { weight, maxWeight, ratio, speedMult, staminaMult, status };
  }

  /** Fish hooks wear out by catches: rattan thorns soon grow blunt and break, the settlers' iron hooks last much longer. */
  const HOOK_CATCHES = { thorn: 10, iron: 60 };
  function hooksName() { return current.gear.ironHooks ? 'Iron Fish Hooks & Line' : 'Thorn Hooks & Line'; }
  function giveHooks(iron) { replaceTool('hooks'); current.gear.ironHooks = !!iron; current.gear.hooksLeft = HOOK_CATCHES[iron ? 'iron' : 'thorn']; }
  /** One catch with the hooks. Returns the catches left; at 0 the hooks are gone. */
  function wearHooks() {
    const left = current.gear.hooksLeft = Math.max(0, current.gear.hooksLeft - 1);
    if (!left) { current.gear.hooks = false; current.gear.ironHooks = false; current.equippedIdx = 0; }
    return left;
  }

  function getAvailableTools() {
    const list = [
      { id: 'hands', name: 'Bare Hands', short: 'Hands', icon: '✋', sub: '' }
    ];   // the rest: only what is in the Backpack
    if (current.gear.knife) list.push({ id: 'knife', name: 'Survival Knife', short: 'Knife', icon: '🔪', sub: 'Sharp' });
    if (current.gear.lighter) list.push({ id: 'lighter', name: 'Functional Lighter', short: 'Lighter', icon: '🔥', sub: `${Math.round(current.gear.lighterFuel)}%` });
    if (current.gear.spear) list.push({ id: 'spear', name: current.gear.flintSpear ? 'Obsidian-Tipped Spear' : 'Bamboo Spear', short: 'Spear', icon: '🔱', sub: current.gear.flintSpear ? 'Obsidian' : 'Hunt' });
    if (current.gear.bow) list.push({ id: 'bow', name: 'Peach Palm Bow', short: 'Bow', icon: '🏹', sub: 'Hunt' });
    if (current.gear.canteen) list.push({ id: 'canteen', name: 'Bamboo Canteen', short: 'Canteen', icon: '🏺', sub: 'Water' });
    if (current.gear.machete) list.push({ id: 'machete', name: current.gear.steelMachete ? 'Steel Machete' : 'Obsidian Chopper', short: current.gear.steelMachete ? 'Machete' : 'Chopper', icon: '🪓', sub: 'Chop' });
    if (current.gear.chiliSpray > 0) list.push({ id: 'chiliSpray', name: 'Chili Pest Spray', short: 'Spray', icon: '🌶️', sub: `${current.gear.chiliSpray}x` });
    if (current.gear.axe) list.push({ id: 'axe', name: 'Basalt Axe', short: 'Axe', icon: '🪓', sub: 'Fell' });
    if (current.gear.adze) list.push({ id: 'adze', name: 'Iron Adze', short: 'Adze', icon: '🪓', sub: 'Hollow logs' });
    if (current.gear.hoe) list.push({ id: 'hoe', name: 'Chalcedony Hoe', short: 'Hoe', icon: '⛏️', sub: 'Till' });
    if (current.gear.hooks) list.push({ id: 'hooks', name: hooksName(), short: 'Hooks', icon: '🎣', sub: `${current.gear.hooksLeft} catches left`, badge: current.gear.hooksLeft });   // last, so the other keys keep their numbers
    return list;
  }

  function getEquippedTool() {
    const list = getAvailableTools();
    let i = current.equippedIdx;
    if (current.equippedAt === i && (!list[i] || list[i].id !== current.equippedId)) i = list.findIndex(t => t.id === current.equippedId);   // tools were put in or taken out: the same one stays in the hand
    if (!list[i]) i = 0;
    current.equippedIdx = current.equippedAt = i; current.equippedId = list[i].id;
    return list[i];
  }

  /** Plant (seed, cutting, tuber) taken from the Backpack into the hand for sowing; null = hand holds the tool. */
  function getHeldSeed() {
    if (!current || !current.heldSeed) return null;
    if (countItem(current.heldSeed, 'pack') < 1) { current.heldSeed = null; return null; }
    return current.heldSeed;
  }
  function setHeldSeed(id) { if (current) current.heldSeed = id || null; }
  /** Burning branch (torch) in hand: minutes of flame left (0 = none). */
  function getTorchMinutes() {
    if (!current || !current.torchUntil) return 0;
    const left = (current.torchUntil - getCurrentTotalDays()) * 1440;
    return left > 0 ? left : 0;
  }
  function lightTorch(minutes) { current.torchUntil = getCurrentTotalDays() + minutes / 1440; current.heldSeed = null; }
  function dropTorch() { current.torchUntil = 0; }

  function selectToolIndex(idx) {
    const list = getAvailableTools();
    if (idx >= 0 && idx < list.length) { current.equippedIdx = idx; current.heldSeed = null; current.torchUntil = 0; return list[idx]; }
    return null;
  }

  function cycleTool(dir = 1) {
    const list = getAvailableTools();
    current.equippedIdx = (current.equippedIdx + dir + list.length) % list.length; current.heldSeed = null; current.torchUntil = 0;
    return list[current.equippedIdx];
  }

  function getCurrentTotalDays() { return current.day + current.minuteOfDay / 1440; }
  function isNodeDepleted(nodeId) {
    const readyAt = current.worldNodes[nodeId];
    return typeof readyAt === 'number' && getCurrentTotalDays() < readyAt;
  }
  function getNodeDaysLeft(nodeId) {
    const readyAt = current.worldNodes[nodeId];
    return typeof readyAt === 'number' ? Math.max(0, readyAt - getCurrentTotalDays()) : 0;
  }
  function depleteNode(nodeId, regrowDays) {
    current.worldNodes[nodeId] = getCurrentTotalDays() + Math.max(0.5, regrowDays);
  }
  function pruneRegrownNodes() {
    const now = getCurrentTotalDays();
    let changed = false;
    Object.keys(current.worldNodes).forEach(k => {
      if (current.worldNodes[k] <= now) { delete current.worldNodes[k]; changed = true; }
    });
    return changed;
  }

  function isFireSheltered() {
    const fire = current.built.find(b => b.type === 'campfire');
    if (!fire) return false;
    // a rain cover (or kitchen hut) right over the fire, or a rock overhang; a sleeping shelter does not shelter a fire
    if (current.built.some(b => b.type === 'fire_cover' && roofTight(b) && Math.hypot(b.x - fire.x, b.z - fire.z) <= 1.6)) return true;
    return !!(PS.world && PS.world.getOverhangs && PS.world.getOverhangs().some(o => Math.hypot(o.x - fire.x, o.z - fire.z) <= o.r));
  }
  /** Is this spot under a tight roof (lean-to, hut, rain cover) or a rock overhang? Rain does not reach a pile there. */
  function isUnderRoof(x, z) {
    if (current.built.some(b => (b.type === 'shelter' || b.type === 'fire_cover') && roofTight(b) && Math.hypot(b.x - x, b.z - z) <= ((b.tier || 1) >= 2 ? 2.4 : 1.9))) return true;
    return !!(PS.world && PS.world.getOverhangs && PS.world.getOverhangs().some(o => Math.hypot(o.x - x, o.z - z) <= o.r));
  }
  function hasElevatedStorage() { return current.built.some(b => b.type === 'storage'); }

  function computeEcologyPressure() {
    const diff = getDiffConfig();
    const hasShelter = current.built.some(b => b.type === 'shelter' && roofTight(b));
    const hasStorage = hasElevatedStorage();
    const borderCount = current.built.filter(b => b.type === 'pest_border').length;
    const snareCount = current.built.filter(b => b.type === 'rodent_snare').length;
    const geckos = Math.min(5, current.geckosWelcomed + (hasShelter ? 1 : 0));
    const sugarExposed = countItem('sugarcane', 'pack') > 0;

    let mosquitoes = 68 * diff.pestMult;
    if (current.fire.lit) mosquitoes -= 28;
    mosquitoes -= borderCount * 24;
    mosquitoes -= geckos * 7;
    if (current.weather === 'Tropical Rainstorm') mosquitoes += 12;
    mosquitoes -= ((current.pets && current.pets.tamed) || []).filter(p => p.species === 'amethyst_spider').length * 12 + current.built.filter(b => b.type === 'shelter' && b.spider).length * 3;   // spiders in their webs catch mosquitoes
    mosquitoes += current.built.filter(b => b.type === 'rain_collector' && !b.covered && (b.storedWater || 0) >= 1).length * 8;   // standing water in an open barrel: a mosquito nursery
    if (current.weather === 'Breezy') mosquitoes -= 18;   // wind disperses mosquito swarms

    let cropInsects = 60 * diff.pestMult;
    cropInsects -= borderCount * 35;
    cropInsects -= geckos * 6;
    if (current.pests.sprayHours > 0) cropInsects -= 30;

    let raiders = (sugarExposed ? 82 : 52) * diff.pestMult;
    if (hasStorage && current.storageInv.length > 0 && countItem('sugarcane', 'pack') === 0) raiders -= 42;
    else if (hasStorage) raiders -= 24;
    raiders -= borderCount * 16;
    raiders -= snareCount * 14;
    if (current.pests.sprayHours > 0) raiders -= 15;

    return {
      mosquitoes: Math.max(0, Math.min(100, Math.round(mosquitoes))),
      cropInsects: Math.max(0, Math.min(100, Math.round(cropInsects))),
      raiders: Math.max(0, Math.min(100, Math.round(raiders))),
      hasShelter, hasStorage, borderCount, snareCount, geckos, sugarExposed
    };
  }

  function validateAndMigrate(raw) {
    if (!raw || typeof raw !== 'object' || !raw.vitals || !raw.player) return null;
    const base = createInitial(raw.difficulty || 'hard');
    const m = Object.assign(base, raw);
    m.version = 5;
    m.worldSeed = raw.worldSeed > 0 ? raw.worldSeed : 8423;   // games from before the numbers keep their island
    m.islandPlan = raw.islandPlan || 1;   // 1: the number only shuffled the plants on the first island; 2: it also shapes the island
    m.vitals = Object.assign(base.vitals, raw.vitals);
    m.ailments = Object.assign(base.ailments, raw.ailments || {});
    m.gear = Object.assign({ lighterFuel: 100 }, raw.gear || {});
    if (m.gear.hooks && !(m.gear.hooksLeft > 0)) { m.gear.ironHooks = !!m.gear.adze; m.gear.hooksLeft = HOOK_CATCHES[m.gear.adze ? 'iron' : 'thorn']; }   // older saves: wear starts now; the adze comes only from the crate, with the iron hooks
    m.controls = Object.assign(base.controls, raw.controls || {});
    m.fire = Object.assign(base.fire, raw.fire || {});
    m.tortoise = Object.assign(base.tortoise, raw.tortoise || {});
    m.notebook = raw.notebook && typeof raw.notebook === 'object' ? { words: raw.notebook.words || {}, entries: Array.isArray(raw.notebook.entries) ? raw.notebook.entries : [] } : base.notebook;
    m.pets = Object.assign(base.pets, raw.pets || {}); ['trust', 'hostile'].forEach(k => { if (!m.pets[k] || typeof m.pets[k] !== 'object') m.pets[k] = {}; }); if (!Array.isArray(m.pets.tamed)) m.pets.tamed = [];
    m.pests = Object.assign(base.pests, raw.pests || {});

    if (raw.knownPlants && !raw.botanyProgress) {
      Object.keys(raw.knownPlants).forEach(pid => {
        if (raw.knownPlants[pid] && PS.DATA.PLANTS[pid]) m.botanyProgress[pid] = 2;
      });
    } else if (raw.botanyProgress) {
      m.botanyProgress = Object.assign(base.botanyProgress, raw.botanyProgress);
    }

    m.worldNodes = (raw.worldNodes && typeof raw.worldNodes === 'object') ? raw.worldNodes : {};
    m.inventory = Array.isArray(raw.inventory) ? raw.inventory : base.inventory;
    m.storageInv = Array.isArray(raw.storageInv) ? raw.storageInv : [];
    m.piles = Array.isArray(raw.piles) ? raw.piles.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.z) && Array.isArray(p.items) && p.items.length) : [];
    const rq = raw.quests && typeof raw.quests === 'object' ? raw.quests : null;
    m.quests = { done: rq && Array.isArray(rq.done) ? rq.done.filter(x => typeof x === 'string') : [], seeded: !!(rq && rq.seeded), collapsed: !!(rq && rq.collapsed), boiled: !!(rq && rq.boiled) };
    m.startedAt = Number(raw.startedAt) || Number(raw.lastSavedEpoch) || Date.now();   // older saves: last save date
    m.journal = raw.journal && typeof raw.journal === 'object' ? { plants: raw.journal.plants || {}, fauna: raw.journal.fauna || {} } : { plants: {}, fauna: {} };
    Object.keys(m.botanyProgress || {}).forEach(pid => { if (m.botanyProgress[pid] >= 1 && !m.journal.plants[pid]) m.journal.plants[pid] = { seen: null }; });
    if (raw.quests && raw.quests.gardenHarvest) m.quests.gardenHarvest = true;
    m.nextPileId = Math.max(Number(raw.nextPileId) || 1, ...m.piles.map(p => (Number(p.id) || 0) + 1));
    m.built = Array.isArray(raw.built) ? raw.built.map(b => {
      if (b.type === 'garden') {
        if (typeof b.moisture !== 'number') b.moisture = b.watered ? 85 : 35;
        if (typeof b.established !== 'boolean') b.established = false;
        if (typeof b.fertility !== 'number') b.fertility = 85;
      }
      if (typeof b.rotY !== 'number') b.rotY = 0;
      return b;
    }) : [];

    // Saves from the small island: move the player, buildings and piles to the same spot on the bigger island
    if (!(Number(raw.worldScale) > 1)) {
      const k = WORLD_SCALE, th = (x, z) => (PS.world && PS.world.getTerrainHeight) ? Math.max(0.25, PS.world.getTerrainHeight(x, z)) : null;
      m.player = Object.assign({}, m.player, { x: m.player.x * k, z: m.player.z * k });
      m.built.forEach(b => { b.x *= k; b.z *= k; const y = th(b.x, b.z); if (y !== null) b.y = y; });
      m.piles.forEach(p => { p.x *= k; p.z *= k; });
      m.worldScale = k;
    }
    // Older saves built the hut beside the Lean-To: move a hut in progress to its own building site, where it stood
    m.built.slice().forEach(b => {
      if (b.type !== 'shelter' || (b.tier || 1) >= 2) return;
      const started = (b.hutStage || 0) > 0 || Object.values(b.hutDel || {}).some(v => v > 0);
      if (started) {
        const r = b.rotY || 0, x = b.x + 4.8 * Math.cos(r), z = b.z - 4.8 * Math.sin(r);
        const y = (PS.world && PS.world.getTerrainHeight) ? Math.max(0.25, PS.world.getTerrainHeight(x, z)) : b.y;
        m.built.push({ id: Date.now() + m.built.length, type: 'site', siteType: 'hut', hutStage: b.hutStage || 0, delivered: Object.assign({}, b.hutDel || {}), tier: 1, x, y, z, rotY: r });
      }
      delete b.hutStage; delete b.hutDel;
    });
    m.torchUntil = Number(raw.torchUntil) || 0;
    Object.keys(m.vitals).forEach(k => { if (!Number.isFinite(m.vitals[k])) m.vitals[k] = base.vitals[k]; });
    { // items that no longer exist in the game (iguana meat, soursop tea) are dropped from old saves
      const known = id => !!(PS.DATA.PLANTS[id] || PS.DATA.EXTRA_ITEMS[id]);
      m.inventory = (m.inventory || []).filter(i => known(i.id)); m.storageInv = (m.storageInv || []).filter(i => known(i.id));
      (m.piles || []).forEach(p => { p.items = (p.items || []).filter(i => known(i.id)); });
    }
    if (!raw.toolItems) toolsToItems(m, raw.gear || {});
    return installGear(m);
  }

  function saveGame() {
    if (!current) return;
    current.lastSavedEpoch = Date.now();
    writeLS(slotKey(activeSlot), JSON.stringify(current));
  }

  /* ---------- Save slots & pre-sleep backup ---------- */
  function getActiveSlot() { return activeSlot; }
  /** Fixed save name: start date + difficulty + location, e.g. 2026_12_05_PandanusShore_Hard_IndianOcean. */
  function getSaveName(d = current) {
    if (!d) return '';
    const t = new Date(d.startedAt || d.lastSavedEpoch || Date.now()), p2 = x => String(x).padStart(2, '0');
    const diff = PS.DATA.DIFFICULTIES[d.difficulty || 'hard'], lvl = (diff ? diff.label : (d.difficulty || 'Hard')).replace(/\s+/g, '');
    const loc = String(d.location || (PS.BIOME && PS.BIOME.locationLabel) || 'Indian Ocean').replace(/\s+/g, '');
    return `${t.getFullYear()}_${p2(t.getMonth() + 1)}_${p2(t.getDate())}_PandanusShore_${lvl}_${loc}`;
  }
  function getSlotInfo(n, backup = false) {
    const raw = readLS(backup ? backupKey(n) : slotKey(n));
    if (!raw) return null;
    try {
      const d = JSON.parse(raw);
      const mastered = d.botanyProgress ? Object.values(d.botanyProgress).filter(v => v >= 2).length : 0;
      return { name: getSaveName(d), day: d.day || 1, difficulty: d.difficulty || 'hard', savedAt: d.lastSavedEpoch || 0, mastered, built: Array.isArray(d.built) ? d.built.length : 0 };
    } catch (e) { return null; }
  }
  /** Switch to another slot: saves the current game first; an empty slot starts a fresh island. */
  function switchSlot(n) {
    if (n === activeSlot || n < 1 || n > SLOT_COUNT) return { ok: false };
    saveGame();
    activeSlot = n; writeLS(SLOT_PREF, String(n));
    if (loadGame()) return { ok: true, fresh: false };
    current = createInitial((current && current.difficulty) || 'hard');
    saveGame();
    return { ok: true, fresh: true };
  }
  /* ---------- Archive: the game that a new game replaces is kept under its fixed name ---------- */
  const ARCHIVE_PREFIX = 'pandanus_shore_archive_';
  /** Keeps a copy of the current game under its save name (a second game with the same name gets _2, _3 ...); returns the name. */
  function archiveCurrent() {
    if (!current) return null;
    saveGame();
    const base = getSaveName(current);
    let name = base, i = 2;
    while (true) {
      const raw = readLS(ARCHIVE_PREFIX + name); if (!raw) break;
      let same = false; try { same = JSON.parse(raw).startedAt === current.startedAt; } catch (e) { same = true; }   // a damaged copy is overwritten
      if (same) break;
      name = `${base}_${i++}`;
    }
    return writeLS(ARCHIVE_PREFIX + name, JSON.stringify(current)) ? name : null;
  }
  function listArchives() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i); if (!k || k.indexOf(ARCHIVE_PREFIX) !== 0) continue;
        try { const d = JSON.parse(localStorage.getItem(k)); out.push({ name: k.slice(ARCHIVE_PREFIX.length), day: d.day || 1, savedAt: d.lastSavedEpoch || 0 }); } catch (e) { /* skip */ }
      }
    } catch (e) { /* storage off */ }
    return out.sort((a, b) => b.savedAt - a.savedAt);
  }
  /** Brings an archived game back into the active slot; the game being played is archived first. */
  function restoreArchive(name) {
    const raw = readLS(ARCHIVE_PREFIX + name); if (!raw) return false;
    try {
      const v = validateAndMigrate(JSON.parse(raw)); if (!v) return false;
      if (!current || current.startedAt !== v.startedAt) archiveCurrent();
      current = v; saveGame(); return true;
    } catch (e) { return false; }
  }
  function backupBeforeSleep() { if (current) { current.lastSavedEpoch = Date.now(); writeLS(backupKey(activeSlot), JSON.stringify(current)); } }
  function restoreSleepBackup() {
    const raw = readLS(backupKey(activeSlot)); if (!raw) return false;
    try { const v = validateAndMigrate(JSON.parse(raw)); if (!v) return false; current = v; saveGame(); return true; } catch (e) { return false; }
  }

  function loadGame() {
    try {
      const rawStr = readLS(slotKey(activeSlot));
      if (!rawStr) return false;
      const parsed = validateAndMigrate(JSON.parse(rawStr));
      if (!parsed) return false;
      current = parsed;
      return true;
    } catch (e) { return false; }
  }

  // Ctrl+S or the button in Settings: a file on any disk (lib/savefile.js)
  SaveFile.init({
    name: () => getSaveName(), id: () => activeSlot + ':' + (current && current.startedAt), data: () => { saveGame(); return JSON.stringify(current, null, 2); },
    load: f => importSaveFile(f), toast: m => { if (PS.ui) PS.ui.showToast(m); },
  });
  function exportSaveFile() {
    saveGame();
    return SaveFile.save(true);
  }

  /** Load a saved game from a file on disk (file picker or drag & drop) into the active slot. */
  function importSaveFile(ev) {
    const file = ev && ev.target && ev.target.files ? ev.target.files[0] : ev;
    if (ev && ev.target && 'value' in ev.target) setTimeout(() => { ev.target.value = ''; }, 0);
    if (!file || !file.name) return;
    const r = new FileReader();
    r.onload = e => {
      try {
        const validated = validateAndMigrate(JSON.parse(String(e.target.result).replace(/^\uFEFF/, '')));
        if (!validated) throw new Error('Invalid save schema');
        current = validated;
        saveGame();
        if (PS.ui && PS.ui.onGameLoaded) PS.ui.onGameLoaded(`📂 Loaded "${file.name}" into slot ${activeSlot}: Day ${current.day} (${String(current.difficulty).toUpperCase()})`);
        else if (PS.world && PS.world.syncFromState) PS.world.syncFromState();
      } catch (err) {
        if (PS.ui) PS.ui.showToast(`⚠️ "${file.name}" is not a Pandanus Shore save file (JSON exported with 💾 Save to disk).`);
      }
    };
    r.onerror = () => { if (PS.ui) PS.ui.showToast('⚠️ The file could not be read.'); };
    r.readAsText(file);
  }

  function openAssetDB() {
    return new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (e) { reject(e); }
    });
  }

  async function saveCustomSprite(id, dataUrl) {
    try { const db = await openAssetDB(); db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(dataUrl, id); } catch (e) {}
  }

  async function deleteCustomSprite(id) {
    try { const db = await openAssetDB(); db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).delete(id); } catch (e) {}
  }

  async function loadAllCustomSprites() {
    try {
      const db = await openAssetDB();
      return new Promise(resolve => {
        const entries = [];
        const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).openCursor();
        req.onsuccess = e => { const c = e.target.result; if (c) { entries.push([c.key, c.value]); c.continue(); } else resolve(entries); };
        req.onerror = () => resolve([]);
      });
    } catch (e) { return []; }
  }

  return {
    createInitial, get, set, getDiffConfig,
    getBotanyStage, setBotanyStage, isPlantMastered, fullName, getSpeciesLevel, canPlant, SPECIES_LEVELS, getMasteredCount, getObservedCount,
    getItemDef, getMaxCarry, roomFor, draggedLogs, roofTight, getDisplayName, countItem, addItem, removeItem, countUsable, removeUsable, costName, transferItem, addToPileAt,
    NEAR_RANGE, getNearestBuiltDist, isNearStorage, isNearLitFire, getContainerList,
    isPileContainer, getPileById, getPileDistance, findNearestPile, cleanupPiles, dropItem, getSlotsWeight,
    getCarryWeight, getEncumbrance,
    getAvailableTools, whereTool, ownsTool, toolHint, replaceTool, HOOK_CATCHES, hooksName, giveHooks, wearHooks, getEquippedTool, selectToolIndex, cycleTool, getHeldSeed, setHeldSeed, getTorchMinutes, lightTorch, dropTorch, WORLD_SCALE,
    getCurrentTotalDays, isNodeDepleted, getNodeDaysLeft, depleteNode, pruneRegrownNodes,
    isFireSheltered, isUnderRoof, itemName, hasElevatedStorage, computeEcologyPressure,
    keepSeed, takeSeed, getSavedSeed: () => { try { const g = JSON.parse(readLS(slotKey(activeSlot))); return `${g.worldSeed || 8423}/${g.islandPlan || 1}`; } catch (e) { return ''; } },
    validateAndMigrate, saveGame, loadGame, exportSaveFile, importSaveFile,
    SLOT_COUNT, getActiveSlot, getSaveName, archiveCurrent, listArchives, restoreArchive, getSlotInfo, switchSlot, backupBeforeSleep, restoreSleepBackup,
    getJournal, journalSee, journalAdd,
    customAssets, saveCustomSprite, deleteCustomSprite, loadAllCustomSprites
  };
})();
