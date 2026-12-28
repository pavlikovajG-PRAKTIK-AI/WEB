/* ============================================================================
   js/simulation.js — 15-Min Physiology, Ecology, Farming, Fire & Safety Engine
   ============================================================================ */
window.PS = window.PS || {};

PS.sim = (function () {
  function formatClock(minuteOfDay) {
    const s = PS.state.get();
    const m = Math.floor(((typeof minuteOfDay === 'number' ? minuteOfDay : s.minuteOfDay) % 1440 + 1440) % 1440);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  function getPhysiologyMods() {
    const s = PS.state.get();
    const v = s.vitals, a = s.ailments;
    const diff = PS.state.getDiffConfig();
    const enc = PS.state.getEncumbrance();

    let walkSpeedMult = enc.speedMult;
    let staminaRegenMult = 1.0, coldResistBonus = 0.0, ailmentRecoveryMult = 1.0;
    const penalties = [];

    if (v.water < 25) { walkSpeedMult *= 0.72; staminaRegenMult *= 0.65; penalties.push('Dehydrated (-28% speed)'); }
    if (v.stamina < 18) { walkSpeedMult *= 0.74; penalties.push('Exhausted (-26% speed)'); }
    if (v.sleep < 18) { walkSpeedMult *= 0.84; staminaRegenMult *= 0.72; penalties.push('Sleep deprived'); }
    if (v.kcal < 320) { walkSpeedMult *= 0.80; staminaRegenMult *= 0.68; penalties.push('Starving'); }

    if (v.carbs >= 55 && v.protein >= 50) staminaRegenMult *= 1.15;
    if (v.carbs < 22) { staminaRegenMult *= 0.70; walkSpeedMult *= 0.90; penalties.push('Low Carbs'); }
    if (v.protein < 22) { ailmentRecoveryMult *= 0.65; staminaRegenMult *= 0.85; penalties.push('Low Protein'); }
    else if (v.protein >= 55) ailmentRecoveryMult *= 1.25;
    if (v.fat >= 45) coldResistBonus = 0.35;
    else if (v.fat < 20) { coldResistBonus = -0.30; penalties.push('Low Fats'); }

    if (diff.trackMicros) {
      if (v.vitC < 20) { ailmentRecoveryMult *= 0.55; walkSpeedMult *= 0.86; penalties.push('Scurvy Risk'); }
      if (v.elec < 20) { walkSpeedMult *= 0.82; staminaRegenMult *= 0.65; penalties.push('Electrolyte Cramps'); }
    }
    if (a.nausea > 25 || a.giUpset > 25) { walkSpeedMult *= 0.84; staminaRegenMult *= 0.70; }
    if (PS.state.draggedLogs() > 0) { walkSpeedMult *= 0.4; staminaRegenMult *= 0.6; penalties.push('Dragging a log (slow)'); }
    if ((a.sting || 0) > 15) { walkSpeedMult *= 0.7; staminaRegenMult *= 0.75; penalties.push('Stonefish sting: swollen foot'); }
    const clim = getLocalClimate();
    if (clim.humidFatigue > 0.2) { staminaRegenMult *= 1 - 0.35 * clim.humidFatigue; penalties.push(`Humid air ${Math.round(clim.hum)}% (tiring)`); }
    if (clim.temp > 33) penalties.push(`Heat ${Math.round(clim.temp)}°C: seek shade`);

    // Spirits: low morale saps strength and slows healing, high morale carries you.
    if (v.morale < 25) { staminaRegenMult *= 0.8; ailmentRecoveryMult *= 0.85; penalties.push('Low spirits'); }
    if (v.morale < 10) { walkSpeedMult *= 0.9; penalties.push('Despairing (slow)'); }
    else if (v.morale >= 75) staminaRegenMult *= 1.08;
    // Body temperature: wet and cold in a storm, or overheated in the open.
    if (v.bodyTemp < 36.0) { staminaRegenMult *= 0.8; penalties.push(`Chilled ${v.bodyTemp.toFixed(1)}°C: get dry by a fire or under a roof`); }
    if (v.bodyTemp < 35.5) { walkSpeedMult *= 0.85; staminaRegenMult *= 0.75; penalties.push('Shivering (mild hypothermia)'); }
    if (v.bodyTemp > 37.6) { staminaRegenMult *= 0.8; penalties.push(`Overheating ${v.bodyTemp.toFixed(1)}°C: rest in the shade, drink`); }
    // Weak after fainting.
    if ((s.weakUntil || 0) > PS.state.getCurrentTotalDays()) { walkSpeedMult *= 0.8; staminaRegenMult *= 0.6; penalties.push('Weak after fainting'); }

    let canDoHeavyWork = true, heavyWorkReason = '';
    if ((a.sting || 0) > 55) { canDoHeavyWork = false; heavyWorkReason = 'Your stung foot hurts too much for heavy work. Soak it in hot water (right-click → Soak the foot).'; }
    if (v.stamina < 12) { canDoHeavyWork = false; heavyWorkReason = 'Too exhausted for heavy work — rest or eat fast carbohydrates first.'; }
    else if (v.water < 10) { canDoHeavyWork = false; heavyWorkReason = 'Severely dehydrated — drink water or coconut before heavy exertion.'; }
    else if (v.kcal < 120) { canDoHeavyWork = false; heavyWorkReason = 'Too faint from hunger for heavy labor — eat first.'; }
    else if (a.nausea > 65 || a.giUpset > 65) { canDoHeavyWork = false; heavyWorkReason = 'Too ill from GI distress — rest and brew Ginger Tea.'; }
    else if (v.bodyTemp < 35.5) { canDoHeavyWork = false; heavyWorkReason = 'You are shivering too hard for heavy work. Get dry and warm by a fire or under a roof first.'; }

    return {
      walkSpeedMult: Math.max(0.32, Math.min(1.15, walkSpeedMult)),
      staminaRegenMult: Math.max(0.35, staminaRegenMult),
      coldResistBonus,
      ailmentRecoveryMult: Math.max(0.4, ailmentRecoveryMult),
      encumbrance: enc, canDoHeavyWork, heavyWorkReason, penalties
    };
  }

  /** Felt temperature and humidity where the player stands, modelled on an equatorial island at sea level:
      12 h of daylight all year (sun up 06:00–18:00), coolest just before sunrise (~25 °C), warmest at 14:00 (~31–32 °C in the shade),
      humidity ~94 % at dawn falling to ~60–65 % in the afternoon. Day values (d) apply in daylight, night values (n) after dark.
      Direct sun adds up to +4 °C in the open; trees, roofs and walls block it; walls keep some warmth at night. */
  const CLIMATE_ZONES = {
    open: { sun: 4, d: 0, n: 0, hum: 0, label: 'Open sun' },
    tree: { sun: 1.5, d: 0, n: 0.3, hum: 3, label: 'Under a tree' },
    grove: { sun: 0, d: -1, n: 0.5, hum: 6, label: 'Shade of a grove' },
    rainforest: { sun: 0, d: -2.5, n: 0.5, hum: 0, label: 'Rainforest' },
    leanto: { sun: 1, d: 0, n: 0.5, hum: 0, label: 'Under the lean-to' },
    hut: { sun: 0, d: -0.5, n: 1.5, hum: 0, label: 'Inside the hut' },
    hutClay: { sun: 0, d: -1.5, n: 2, hum: 0, label: 'Inside the clay-plastered hut' }
  };
  function getLocalClimate() {
    const s = PS.state.get(), hr = s.minuteOfDay / 60, w = s.weather;
    const ph = (hr - 14 + 24) % 24;   // fast cooling after the afternoon peak, slowest just before dawn; quick warming after sunrise
    const k = ph < 16 ? Math.pow(1 - ph / 16, 1.6) : Math.sin((ph - 16) / 8 * Math.PI / 2), y = PS.world && PS.world.getTerrainHeight ? PS.world.getTerrainHeight(s.player.x, s.player.z) : 1;
    const tMax = s.ambientTemp || 31, tMin = w === 'Tropical Rainstorm' ? 24 : 25;
    const air = tMin + (tMax - tMin) * k - Math.max(0, y - 2) * 0.0065;
    const day = hr >= 6 && hr < 18, sun = (w === 'Sunny' ? 1 : w === 'Breezy' ? 0.6 : 0) * Math.max(0, Math.sin(Math.PI * (hr - 6) / 12));
    const mc = PS.world && PS.world.getMicroclimate ? PS.world.getMicroclimate(s.player.x, s.player.z) : { zone: 'open', nearWater: false };
    const zc = CLIMATE_ZONES[mc.zone] || CLIMATE_ZONES.open;
    const temp = air + (day ? zc.d : zc.n) + zc.sun * sun;
    const hMin = w === 'Tropical Rainstorm' ? 88 : w === 'Breezy' ? 66 : 62, hMax = w === 'Tropical Rainstorm' ? 97 : 94;
    let hum = hMax - (hMax - hMin) * k + zc.hum + (mc.nearWater ? 4 : 0);
    if (mc.zone === 'rainforest') hum = Math.max(hum, 93);
    hum = Math.min(99, hum);
    return { temp, air, hum, sun, zone: mc.zone, label: zc.label, humidFatigue: Math.max(0, Math.min(1, (hum - 82) / 14)) };
  }

  /** Where the player lies: in the open, by a lit fire, under the fire's rain cover, under the lean-to, in the hut (plastered or not), on a bamboo bed. */
  function getSleepSpot() {
    const s = PS.state.get(), p = s.player;
    const b = s.built.find(x => x.type === 'shelter' && Math.hypot(x.x - p.x, x.z - p.z) < (x.tier >= 2 ? 2.4 : 2.0));
    if (!b) {
      const cover = s.built.find(x => x.type === 'fire_cover' && PS.state.roofTight(x) && Math.hypot(x.x - p.x, x.z - p.z) <= ((x.tier || 1) >= 2 ? 2.4 : 1.9));
      const fire = s.fire.lit && s.built.some(x => x.type === 'campfire' && Math.hypot(x.x - p.x, x.z - p.z) <= 3.5);
      if (cover) return fire ? { kind: 'firecover', label: 'By the fire under its rain cover (warm and dry)', mult: 1.1, roof: true, warm: true } : { kind: 'firecover', label: 'Under the rain cover of the fire (dry, the fire is out)', mult: 0.95, roof: true };
      if (fire) return { kind: 'fire', label: 'By the fire, under the open sky (warm)', mult: 0.9, warm: true };
      return { kind: 'open', label: 'Open sky', mult: 0.8 };
    }
    if (b.tier < 2) return PS.state.roofTight(b) ? { kind: 'leanto', label: 'Under the Lean-To', mult: 1.12, b } : { kind: 'leanto', label: 'Under the Lean-To (the roof leaks)', mult: s.weather === 'Tropical Rainstorm' ? 0.85 : 1.0, b };
    const mult = (b.plastered ? 1.35 : 1.25) + (b.bed ? 0.15 : 0);
    return { kind: 'hut', label: `In the hut${b.plastered ? ' (clay walls)' : ''}${b.bed ? ', on the bamboo bed' : ', on the floor'}`, mult, b, plastered: !!b.plastered, bed: !!b.bed };
  }

  /** During a flood and for one day after it the stream is too muddy to drink or to fill a canteen. */
  function isStreamMuddy() {
    const s = PS.state.get();
    return (s.streamLevel || 0) >= 0.75 || (!!s.muddyUntil && PS.state.getCurrentTotalDays() < s.muddyUntil);
  }

  /** Two seasons: the wet north-west monsoon and the dry south-east trade-wind season. Which one a game begins with follows from its island number;
      games from before the islands had their own shape began with the wet one. */
  function startsDry(s) { return !!s && s.islandPlan === 2 && (s.worldSeed * 16807 % 2147483647) % 2 === 1; }
  function getSeason(day) {
    const s = PS.state.get(), d = day || (s ? s.day : 1), len = s && s.difficulty === 'extreme' ? 60 : 20, wet = (Math.floor((d - 1) / len) + (startsDry(s) ? 1 : 0)) % 2 === 0;
    return { wet, len, dayIn: (d - 1) % len + 1, name: wet ? 'Wet season' : 'Dry season', icon: wet ? '🌧️' : '☀️' };
  }
  /** The weather of a day. 'Afternoon Showers': a sunny morning, a downpour after midday, a fresh evening. */
  function rollWeather(diff) {
    const r = Math.random(), wet = getSeason().wet, storm = diff.stormProb * (wet ? 1.6 : 0.35), shower = wet ? 0.22 : 0.1;
    return r < storm ? 'Tropical Rainstorm' : r < storm + shower ? 'Afternoon Showers' : r < storm + shower + 0.26 ? 'Breezy' : 'Sunny';
  }
  const RAINY = w => w === 'Tropical Rainstorm' || w === 'Afternoon Showers';
  /** It never rains more than 3 days in a row: after three rainy days the next one is sunny. */
  function nextAfter(s, diff) { const w = rollWeather(diff); return (s.rainRun || 0) >= 3 ? 'Sunny' : w; }
  /** The weather right now: on a day of afternoon showers the rain comes after midday and stops before evening. */
  function weatherNow(s) {
    const day = s.dayWeather || s.weather;
    if (day !== 'Afternoon Showers') return day;
    const sh = s.shower || (s.shower = { from: 13 * 60, to: 15.5 * 60 });
    return s.minuteOfDay >= sh.from && s.minuteOfDay < sh.to ? 'Tropical Rainstorm' : s.minuteOfDay >= sh.to ? 'Breezy' : 'Sunny';
  }
  /** Tomorrow's weather (rolled one day ahead so the player can prepare). */
  function getForecast() {
    const s = PS.state.get(); if (!s) return 'Sunny';
    if (!s.nextWeather) s.nextWeather = rollWeather(PS.state.getDiffConfig());
    return s.nextWeather;
  }

  /** You faint: eight hours pass where you fell, crabs and rats take part of the food you carry. Nothing is given back:
      you wake as thirsty and hungry as you were, and weak for a day (half a day on Easy). */
  function collapse(cause) {
    const s = PS.state.get(), v = s.vitals, camp = s.built.find(b => b.type === 'shelter') || s.built.find(b => b.type === 'campfire');
    advanceMinutes(8 * 60, { exertion: 0.02, sleeping: true, noCollapse: true });
    let lost = 0;
    s.inventory.forEach(i => { const d = PS.state.getItemDef(i.id); if (d.kcal > 0 && d.cat !== 'Drink' && i.qty > 0) { const k = Math.ceil(i.qty * 0.4); i.qty -= k; lost += k; } });
    s.inventory = s.inventory.filter(i => i.qty > 0);
    v.stamina = Math.max(v.stamina, 20); v.morale = Math.max(0, v.morale - 15);   // just enough strength to stand up; no water or food from nowhere
    const nowD = PS.state.getCurrentTotalDays();
    s.weakUntil = Math.max(s.weakUntil || 0, nowD) + (s.difficulty === 'easy' ? 0.5 : 1);   // repeated fainting adds up
    s.crit = { water: 0, food: 0, exhaust: 0 }; s.speed = 0;
    PS.state.saveGame();
    if (PS.world && PS.world.syncFromState) PS.world.syncFromState();
    if (PS.ui && PS.ui.showCollapse) PS.ui.showCollapse(cause, lost, false);
  }

  function advanceMinutes(totalMins, act = {}) {
    const s = PS.state.get();
    const summary = {
      minutesElapsed: 0, rainAdded: 0, spoiledPack: 0, spoiledStorage: 0, spoiledPile: 0, raids: 0, pilesDirty: false, woodSoaked: 0, woodDried: 0, logsDried: 0, potsDried: 0, potsSoftened: 0,
      fireDousedByRain: false, autoPausedReason: null, structuresDirty: false, nodesDirty: false, washedAway: 0
    };
    if (!s || totalMins <= 0 || s.dead) return summary;

    const exertion = typeof act.exertion === 'number' ? act.exertion : 0.08;
    const sleeping = !!act.sleeping;
    const allowAutoPause = !!act.allowAutoPause && !!s.autoPauseDanger;
    const diff = PS.state.getDiffConfig();

    let remaining = totalMins;
    while (remaining > 0.0001) {
      const step = Math.min(15, remaining);
      remaining -= step;
      summary.minutesElapsed += step;

      const hrs = step / 60, days = hrs / 24;
      if (PS.ship) PS.ship.tick();   // a passing ship (after day 180)
      const eco = PS.state.computeEcologyPressure();
      const phys = getPhysiologyMods();
      const hasHut = s.built.some(b => b.type === 'shelter' && b.tier >= 2);
      const hutPlastered = s.built.some(b => b.type === 'shelter' && b.tier >= 2 && b.plastered);
      const hasShelter = eco.hasShelter;
      const prevWeather = s.weather;

      s.minuteOfDay += step;
      if (s.minuteOfDay < 1440) s.weather = weatherNow(s);   // afternoon showers come and go within the day
      if (s.minuteOfDay >= 1440) {
        s.minuteOfDay -= 1440;
        s.day++; summary.nodesDirty = true;   // flowers open and close with the days
        { const now = PS.state.getCurrentTotalDays();   // a thatched roof that has just worn out
          s.built.forEach(b => { if ((b.type === 'shelter' || b.type === 'fire_cover') && b.roofLife && !b.roofLeakSaid && !PS.state.roofTight(b)) { b.roofLeakSaid = true; const nm = b.type === 'fire_cover' ? 'the cover over your fire' : (b.tier || 1) >= 2 ? 'your hut' : 'your Lean-To'; if (PS.ui) setTimeout(() => PS.ui.showToast(`🛖 The roof of ${nm} has rotted through and leaks. Open it (H) and lay a new one.`), 900); } }); }
        if (PS.world && PS.world.batMorningDrop) {   // fruit bats leave bitten fruit with its seeds under a tree
          const drop = PS.world.batMorningDrop();
          if (drop && PS.ui && Math.hypot(drop.x - s.player.x, drop.z - s.player.z) < 120 && !s.batDropSeen) { s.batDropSeen = true; setTimeout(() => PS.ui.setMiniLog(`🦇 Under a ${PS.state.getDisplayName(drop.id)} lie fruits bitten by flying foxes in the night. Bats carry fruit away and drop the seeds far from the tree: that is how fruit trees spread.`, 'fauna_flying_fox'), 600); }
        }
        if (getSeason(s.day).wet !== getSeason(s.day - 1).wet) {   // the season turns
          summary.nodesDirty = true;
          if (PS.ui) PS.ui.showToast(getSeason(s.day).wet ? '🌧️ The north-west monsoon arrives: the wet season begins. More storms, the stream runs full, rambutans and avocados ripen.' : '☀️ The south-east trade wind sets in: the dry season begins. Few storms, the lower stream sinks into the sand, mangoes ripen. Store water.');
        }
        s.dayWeather = s.nextWeather || rollWeather(diff);
        s.rainRun = RAINY(s.dayWeather) ? (s.rainRun || 0) + 1 : 0;
        if (s.dayWeather === 'Afternoon Showers') { const from = (12.5 + Math.random() * 2) * 60; s.shower = { from, to: from + (1.5 + Math.random() * 2) * 60 }; }
        s.nextWeather = nextAfter(s, diff);
        s.ambientTemp = s.dayWeather === 'Sunny' ? 32 : (s.dayWeather === 'Breezy' ? 31 : s.dayWeather === 'Afternoon Showers' ? 31 : 27);
        s.weather = weatherNow(s);   // day maximum in the shade (equator, sea level)
        if (s.tortoise.befriended) s.vitals.morale = Math.min(100, s.vitals.morale + 7);
        const rats = s.pets ? s.pets.tamed.filter(p => p.species === 'rodent') : [], camp = s.built.find(b => b.type === 'shelter' || b.type === 'campfire');
        if (rats.length && camp) {   // tame rats forage at night: each brings one fallen fruit or nut to the camp
          const finds = ['tropical_almond', 'coconut', 'guava', 'banana', 'papaya', 'mango', 'breadfruit', 'calamansi'], got = [], who = [];
          rats.forEach(r => { if (Math.random() < 0.7) { const id = finds[Math.floor(Math.random() * finds.length)]; PS.state.addToPileAt(camp.x + 1.4, camp.z + 1.4, id, 1); got.push(PS.state.itemName(id)); if (r.name) who.push(r.name); } });
          if (got.length && PS.ui) PS.ui.setMiniLog(`🐀 ${who.length === got.length ? who.join(' and ') : `Your rat${rats.length > 1 ? 's' : ''}`} brought ${got.join(', ')} to the pile by the camp. Identify it before you eat it.`);
          s.vitals.morale = Math.min(100, s.vitals.morale + 2 * rats.length);
        }
        if (eco.geckos > 0) s.vitals.morale = Math.min(100, s.vitals.morale + 2);

        if (Math.random() < (eco.raiders / 100) * 0.72) {
          const targetFood = s.inventory.find(i => {
            const def = PS.state.getItemDef(i.id);
            return (def.edibleRaw || i.id === 'sugarcane') && i.id !== 'clean_water' && i.id !== 'raw_water' && i.qty > 0;
          });
          if (targetFood) {
            targetFood.qty--;
            s.inventory = s.inventory.filter(i => i.qty > 0);
            summary.raids++;
            if (PS.ui) PS.ui.setMiniLog('🦀 Crabs/rodents raided 1 food item from your pack overnight. Transfer surplus into an Elevated Storage Rack.');
          }
        }
        (s.piles || []).forEach(pile => {
          if (Math.random() >= (eco.raiders / 100) * 0.85) return;
          const food = pile.items.find(i => {
            const def = PS.state.getItemDef(i.id);
            return (def.edibleRaw || i.id === 'sugarcane') && def.cat !== 'Drink' && i.qty > 0;
          });
          if (food) {
            food.qty--; pile.items = pile.items.filter(i => i.qty > 0);
            summary.raids++; summary.pilesDirty = true;
            if (PS.ui) PS.ui.setMiniLog('🦀 Crabs/rodents raided food from a ground pile overnight. Keep food in an Elevated Storage Rack.');
          }
        });
      }

      const v = s.vitals, hr = s.minuteOfDay / 60;
      const isNight = hr < 5.5 || hr > 20.0;
      const effExertion = sleeping ? 0 : exertion * phys.encumbrance.staminaMult;
      const clim = getLocalClimate();
      const heatMult = sleeping ? 1.0 : Math.max(1, 1 + (clim.temp - 28) * 0.06) * (effExertion > 0.15 && clim.temp > 30 ? 1.2 : 1);

      v.kcal = Math.max(0, v.kcal - (68 + effExertion * 165) * hrs * diff.decayMult);
      v.water = Math.max(0, v.water - (1.95 + effExertion * 3.3) * hrs * diff.decayMult * heatMult);
      v.carbs = Math.max(0, v.carbs - (1.55 + effExertion * 1.4) * hrs * diff.decayMult);
      v.protein = Math.max(0, v.protein - (0.95 + effExertion * 0.45) * hrs * diff.decayMult);
      v.fat = Math.max(0, v.fat - 0.88 * hrs * diff.decayMult);

      if (diff.trackMicros) {
        v.vitC = Math.max(0, v.vitC - 0.45 * hrs);
        v.elec = Math.max(0, v.elec - (1.15 + effExertion * 2.4) * hrs * heatMult);
      }

      let targetTemp = 36.8;
      if (!sleeping && clim.temp > 31) targetTemp = Math.min(37.9, 36.8 + (clim.temp - 31) * 0.3 + clim.humidFatigue * 0.3);
      if (s.weather === 'Tropical Rainstorm' && !hasShelter && !s.fire.lit && !(sleeping && getSleepSpot().roof)) targetTemp = 35.6 + phys.coldResistBonus;
      if (s.fire.lit && targetTemp < 36.8) targetTemp = 36.8;
      v.bodyTemp += (targetTemp - v.bodyTemp) * Math.min(1, hrs * 0.48);

      if (clim.zone === 'open' && clim.sun > 0.75 && !sleeping && effExertion > 0.14) s.ailments.sunburn = Math.min(100, s.ailments.sunburn + 5.2 * hrs * diff.decayMult);
      else s.ailments.sunburn = Math.max(0, s.ailments.sunburn - 2.6 * hrs * phys.ailmentRecoveryMult);

      if ((hr >= 18 || hr <= 6) && eco.mosquitoes > 12) s.ailments.bites = Math.min(100, s.ailments.bites + (eco.mosquitoes * 0.075) * hrs * diff.decayMult * (sleeping && getSleepSpot().plastered ? 0.5 : 1));
      else s.ailments.bites = Math.max(0, s.ailments.bites - 3.0 * hrs * phys.ailmentRecoveryMult);

      s.ailments.nausea = Math.max(0, s.ailments.nausea - 7.5 * hrs * phys.ailmentRecoveryMult);
      if (s.ailments.sting) s.ailments.sting = Math.max(0, s.ailments.sting - 9 * hrs * phys.ailmentRecoveryMult);   // stonefish pain fades over hours (faster after a hot soak)
      s.ailments.giUpset = Math.max(0, s.ailments.giUpset - 5.5 * hrs * phys.ailmentRecoveryMult);
      if (s.pests.sprayHours > 0) s.pests.sprayHours = Math.max(0, s.pests.sprayHours - hrs);

      if (sleeping) {
        const circ = isNight ? 1.28 : 0.84;
        const sh = getSleepSpot().mult;   // the spot where you actually lie down
        v.sleep = Math.min(100, v.sleep + 13.5 * hrs * circ * sh * (v.bodyTemp < 36.0 ? 0.7 : 1));   // cold, wet sleep is shallow
        v.stamina = Math.min(100, v.stamina + 20 * hrs * phys.staminaRegenMult);
      } else {
        v.sleep = Math.max(0, v.sleep - 3.2 * hrs * diff.decayMult);
        const drain = effExertion * 9.5 * hrs * (1 + 0.6 * clim.humidFatigue);   // humid air tires you faster
        const regen = effExertion < 0.16 ? 6.5 * hrs * phys.staminaRegenMult : 0;
        v.stamina = Math.max(0, Math.min(100, v.stamina - drain + regen));
      }

      if (v.water < 10 || v.kcal < 150) v.stamina = Math.min(v.stamina, 50);   // no rest gives full strength without water and food

      let md = 0;
      if (v.kcal < 420 || v.water < 25) md -= 2.4;
      if (s.ailments.sunburn > 35 || s.ailments.bites > 35 || s.ailments.nausea > 15 || s.ailments.giUpset > 15) md -= 2.0;
      if (diff.trackMicros && (v.vitC < 20 || v.elec < 20)) md -= 2.5;
      if (v.bodyTemp < 36.0) md -= 1.5;
      if (v.kcal > 1400 && v.water > 65 && hasShelter) md += 0.85;
      v.morale = Math.max(0, Math.min(100, v.morale + md * hrs));

      if (!s.fireCoverNote && s.built.some(b => b.type === 'campfire') && !s.built.some(b => b.type === 'fire_cover')) {   // saves from before the rain cover: the lean-to no longer shelters the fire
        const f = s.built.find(b => b.type === 'campfire');
        if (s.built.some(b => b.type === 'shelter' && Math.hypot(b.x - f.x, b.z - f.z) <= 5.5)) { s.fireCoverNote = true; if (PS.ui) setTimeout(() => PS.ui.showToast('☂️ A lean-to does not keep rain off a fire, and a fire under its low leaf roof would set it alight. Build a Rain Cover over the Fire (Homestead → Build): high thatch on four posts right over the fire place.'), 1200); }
      }
      if (s.fire.lit) {
        const inOpenRain = s.weather === 'Tropical Rainstorm' && diff.rainExtinguishes && !PS.state.isFireSheltered();
        const kitchen = s.built.some(b => b.type === 'fire_cover' && (b.tier || 1) >= 2 && PS.state.roofTight(b));   // the kitchen hut's walls break the wind: the wood lasts longer
        s.fire.hoursLeft -= hrs * (inOpenRain ? 3.2 : 1.0) * (kitchen ? 0.8 : 1.0);
        if (s.fire.hoursLeft <= 0) {
          s.fire.lit = false; s.fire.hoursLeft = 0;
          const hasStonePit = s.built.some(b => b.type === 'campfire' && b.tier >= 2);
          s.fire.embersHours = inOpenRain ? (hasStonePit ? 6 : 0) : (hasStonePit ? 18 : 3);
          if (inOpenRain) summary.fireDousedByRain = true;
          summary.structuresDirty = true;
        }
      } else if (s.fire.embersHours > 0) {
        const rainCool = (s.weather === 'Tropical Rainstorm' && !PS.state.isFireSheltered()) ? 2.2 : 1.0;
        s.fire.embersHours = Math.max(0, s.fire.embersHours - hrs * rainCool);
        if (s.fire.embersHours === 0) summary.structuresDirty = true;
      }

      s.built.forEach(b => {
        if (b.type === 'garden') {
          if (typeof b.moisture !== 'number') b.moisture = 40;
          if (s.weather === 'Tropical Rainstorm') {
            const wasDry = b.moisture < 35;
            b.moisture = Math.min(100, b.moisture + 28 * hrs);
            if (wasDry && b.moisture >= 35) summary.structuresDirty = true;
          } else {
            const evap = (s.weather === 'Sunny' ? (clim.sun > 0.75 ? 4.4 : 2.8) : 1.8) * hrs * (getSeason().wet ? 0.75 : 1.35);
            const wasWet = b.moisture >= 35;
            b.moisture = Math.max(0, b.moisture - evap);
            if (wasWet && b.moisture < 35) summary.structuresDirty = true;
          }
          b.watered = b.moisture >= 35;

          if (b.plantId && !b.ready) {
            const p = PS.DATA.PLANTS[b.plantId];
            if (p) {
              const targetDays = (p.lifecycle === 'perennial' && b.established) ? p.regrowDays : p.growDays;
              let waterFactor = 0.95;
              if (b.moisture >= 45) waterFactor = 1.32;
              else if (b.moisture < 15) waterFactor = p.waterNeed === 'High' ? 0.50 : (p.waterNeed === 'Moderate' ? 0.72 : 0.85);

              let microFactor = 1.0;
              if (PS.world && typeof PS.world.getBiomeAt === 'function') {
                const bedBiome = PS.world.getBiomeAt(b.x, b.z);
                if (p.preferredBiomes && p.preferredBiomes.includes(bedBiome)) microFactor = 1.20;
              }
              const fertFactor = (0.62 + ((b.fertility || 80) / 100) * 0.52) * (PS.state.getSpeciesLevel(p.id) >= 5 ? 1.2 : 1);
              const insectFactor = 1.0 - (eco.cropInsects / 100) * 0.35;
              const prevMid = b.growth >= 45;
              b.growth = Math.min(100, b.growth + (100 / targetDays) * days * waterFactor * fertFactor * insectFactor * microFactor);
              if (b.growth >= 100) { b.ready = true; summary.structuresDirty = true; }
              else if (!prevMid && b.growth >= 45) summary.structuresDirty = true;
            }
          }
        } else if (b.type === 'well') {   // groundwater seeps in: faster in the wet season
          const wasDryWell = (b.storedWater || 0) < 1;
          b.storedWater = Math.min(10, (b.storedWater || 0) + (getSeason().wet ? 0.55 : 0.28) * hrs);
          if (wasDryWell && b.storedWater >= 1) summary.structuresDirty = true;   // water shows in the shaft again
        } else if (b.type === 'rain_collector') {
          const fill = (s.weather === 'Tropical Rainstorm' ? 1.35 : 0.14) * hrs;
          const prevFloor = Math.floor(b.storedWater || 0), before = b.storedWater || 0;
          b.storedWater = Math.min(6, before + fill);
          summary.rainAdded += (b.storedWater - before);
          if (Math.floor(b.storedWater) !== prevFloor) summary.structuresDirty = true;
        } else if (b.type === 'drying_rack' && b.dryingItem && b.dryingHours > 0) {
          const spd = s.weather === 'Tropical Rainstorm' ? (s.fire.lit ? 1.15 : 0.25) : (s.weather === 'Sunny' ? 1.25 : 0.95);
          b.dryingHours = Math.max(0, b.dryingHours - hrs * spd);
          if (b.dryingHours === 0) summary.structuresDirty = true;
        } else if (b.type === 'compost' && b.compostDays > 0) {
          b.compostDays = Math.max(0, b.compostDays - days * (s.weather === 'Tropical Rainstorm' ? 1.15 : 1));
          if (b.compostDays === 0) { b.compostReady = (b.compostReady || 0) + 2; b.compostUnits = 0; summary.structuresDirty = true; if (b.latrine) b.richReady = true; }
        } else if (b.type === 'fish_trap' || b.type === 'rodent_snare') {
          if ((b.catchReady || 0) < 3 && Math.random() < hrs * 0.18) b.catchReady = (b.catchReady || 0) + 1;
        }
      });

      if (s.potShapedDay != null) {   // older saves: pots shaped at least 2 days ago count as dried, wherever they are
        if (PS.state.getCurrentTotalDays() - s.potShapedDay >= 2) [s.inventory, s.storageInv, ...(s.piles || []).map(p => p.items)].forEach(l => l.forEach(i => { if (i.id === 'raw_pot') { i.id = 'dry_pot'; i.age = 0; } }));
        delete s.potShapedDay;
      }
      s.storageInv.forEach(i => { if (i.id === 'raw_pot') { i.age += days; if (i.age >= 2) { i.id = 'dry_pot'; i.age = 0; summary.potsDried += i.qty; } } });   // the storage rack is shaded and roofed
      if (s.gear.sandals) {   // coir sandals wear through in 28 days (older saves: the 28 days start now)
        if (!s.gear.sandalsUntil) s.gear.sandalsUntil = PS.state.getCurrentTotalDays() + 28;
        else if (PS.state.getCurrentTotalDays() >= s.gear.sandalsUntil) { s.gear.sandals = false; delete s.gear.sandalsUntil; if (PS.ui) PS.ui.showToast('🩴 Your Coir Sandals have worn through after 28 days. Make a new pair (Craft: 2 coconuts, 2 cord).', 'tool_sandals'); }
      }
      const dryLog = i => { if (i.id !== 'log') return false; i.age += days; if (i.age < PS.DATA.EXTRA_ITEMS.log.driesDays) return false; i.id = 'dry_log'; i.age = 0; summary.logsDried += i.qty; return true; };   // a fresh trunk dries in a week
      const dryWet = i => { if (i.id === 'wet_wood') { i.age += days; if (i.age >= 2) { i.id = 'firewood'; i.age = 0; summary.woodDried += i.qty; } } else dryLog(i); };   // wet wood out of the rain is dry again in 2 days
      const mergeWood = list => { ['firewood', 'dry_log'].forEach(id => { let first = null; list.forEach(i => { if (i.id === id) { if (first) { first.qty += i.qty; i.qty = 0; } else first = i; } }); }); };
      if ([...s.inventory, ...s.storageInv].some(i => i.id === 'wet_wood' || i.id === 'log')) { s.inventory.forEach(dryWet); s.storageInv.forEach(dryWet); mergeWood(s.inventory); mergeWood(s.storageInv); }
      s.inventory.forEach(i => {
        const d = PS.state.getItemDef(i.id);
        if (d.spoilDays < 900) { i.age += days * diff.spoilMult; if (i.age >= d.spoilDays) { summary.spoiledPack += i.qty; i.qty = 0; } }
      });
      s.inventory = s.inventory.filter(i => i.qty > 0);

      s.storageInv.forEach(i => {
        const d = PS.state.getItemDef(i.id);
        if (d.spoilDays < 900) { i.age += days * diff.spoilMult * 0.55; if (i.age >= d.spoilDays) { summary.spoiledStorage += i.qty; i.qty = 0; } }
      });
      s.storageInv = s.storageInv.filter(i => i.qty > 0);

      // Storm surge: heavy rain and high water wash stacks off low-lying ground piles near the shore.
      if (s.weather === 'Tropical Rainstorm' && PS.world && PS.world.getTerrainHeight) {
        (s.piles || []).forEach(pile => {
          if (!pile.items.length || PS.world.getTerrainHeight(pile.x, pile.z) > 1.3) return;
          if (Math.random() < hrs * 0.12) {
            const lost = pile.items.splice(Math.floor(Math.random() * pile.items.length), 1)[0];
            summary.washedAway += lost.qty; summary.pilesDirty = true;
            if (PS.ui) PS.ui.setMiniLog(`🌊 Storm surge washed ${lost.qty}× ${PS.state.itemName(lost.id)} off a low ground pile. Keep piles on higher ground or use storage.`);
          }
        });
      }
      // Stream level (-1 dry … 0 normal … +1 flood): a rainstorm raises it (flood after ~15 h of rain), afterwards it falls back
      // within about a day; a run of dry days lowers it slowly (low water after ~5–6 sunny days).
      {
        const lv0 = s.streamLevel || 0; let lv = lv0;
        if (s.weather === 'Tropical Rainstorm') lv += 0.05 * hrs;
        else if (lv > 0) lv = Math.max(0, lv - 0.035 * hrs);
        else lv -= (s.weather === 'Sunny' ? 0.0045 : 0.002) * hrs * (getSeason().wet ? 0.6 : 2.4);   // in the dry season the stream falls fast
        lv = Math.max(-1, Math.min(1, lv)); s.streamLevel = lv;
        const say = (msg, warn) => { if (PS.ui) { PS.ui.setMiniLog(msg); PS.ui.showToast(msg); } if (warn && PS.audio) PS.audio.play('warn'); };
        if (lv0 < 0.5 && lv >= 0.5) say('🌧️ The stream is rising fast and turning brown. Carry your ground piles away from the banks.', true);
        if (lv0 < 0.75 && lv >= 0.75) say('🌊 Flood. The stream and the brook have burst their banks: whatever lies near the water may be swept away. The muddy water is not fit to drink until a day after the flood.', true);
        if (lv0 >= 0.75 && lv < 0.75) { s.muddyUntil = PS.state.getCurrentTotalDays() + 1; say('The flood is going down, but the stream stays brown with mud for a day: do not drink from it until tomorrow. Use rainwater or water you stored.'); }
        if (s.muddyUntil && lv < 0.75 && PS.state.getCurrentTotalDays() >= s.muddyUntil) { s.muddyUntil = 0; say('💧 The stream has cleared: you can drink from it again.'); }
        if (lv0 > -0.6 && lv <= -0.6) say('☀️ Long dry spell: the stream is low and warm, the waterfalls are thin. Fish crowd into the pool under the lower waterfall.');
        if (lv0 <= -0.6 && lv > -0.6) say('💧 The stream is filling up again.');
        if (lv >= 0.75 && PS.world && PS.world.isNearStream) (s.piles || []).forEach(pile => {
          if (!pile.items.length || !PS.world.isNearStream(pile.x, pile.z, 4)) return;
          if (Math.random() < hrs * 0.5) {
            const lost = pile.items.splice(Math.floor(Math.random() * pile.items.length), 1)[0];
            summary.washedAway += lost.qty; summary.pilesDirty = true;
            if (PS.ui) PS.ui.setMiniLog(`🌊 The flood swept ${lost.qty}× ${PS.state.itemName(lost.id)} off a pile by the water. Keep piles on higher ground.`);
          }
        });
      }
      // A rainstorm can uproot one tree a day: free timber and windfall fruit, but the tree is lost for weeks.
      if (s.weather === 'Tropical Rainstorm' && s.lastUprootDay !== s.day && PS.world && PS.world.uprootRandomTree && Math.random() < hrs * 0.035) {
        const t = PS.world.uprootRandomTree();
        if (t) {
          s.lastUprootDay = s.day; summary.pilesDirty = true;
          const dx = t.x - s.player.x, dz = t.z - s.player.z, dist = Math.round(Math.hypot(dx, dz));
          const dir = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360) / 45) % 8];
          const msg = `🌪️ The storm uprooted a ${t.name} ${dist} m to the ${dir}. Its timber is yours (L: knife for leaves, machete for branches; T: chop the trunk into Wet Wood)${t.fruit ? `, and ${t.fruit}× windfall fruit lie beside it` : ''}.`;
          if (PS.ui) { PS.ui.setMiniLog(msg); PS.ui.showToast(msg); }
          if (PS.audio) PS.audio.play('chop');
        }
      }
      const pouring = s.weather === 'Tropical Rainstorm';
      (s.piles || []).forEach(pile => {
        const n = pile.items.length, open = !PS.state.isUnderRoof(pile.x, pile.z);
        pile.items.forEach(i => {   // clay pots dry only under a roof; rain on an open pile softens them back into clay
          if (i.id === 'raw_pot' || i.id === 'dry_pot') {
            if (pouring && open) { summary.potsSoftened += i.qty; i.id = 'clay'; i.qty *= 2; i.age = 0; summary.pilesDirty = true; }
            else if (i.id === 'raw_pot' && !open) { i.age += days; if (i.age >= 2) { i.id = 'dry_pot'; i.age = 0; summary.potsDried += i.qty; summary.pilesDirty = true; } }
          }
        });
        const fireB = s.built.find(b => b.type === 'campfire'), byFire = s.fire.lit && fireB && Math.hypot(fireB.x - pile.x, fireB.z - pile.z) <= 3, wetOpen = open && !byFire;   // wood stacked beside a burning fire stays dry and dries in a day
        pile.items.forEach(i => {   // rain soaks dry wood in an open pile; stones, logs and the rest take no harm (rain wets a log only on the surface: it goes on drying)
          if (i.id === 'log' && dryLog(i)) summary.pilesDirty = true;
          if (i.id === 'firewood' && pouring && wetOpen) { i.id = 'wet_wood'; i.age = 0; summary.woodSoaked += i.qty; summary.pilesDirty = true; }
          else if (i.id === 'wet_wood') {
            if (pouring && wetOpen) i.age = 0;
            else { i.age += days * (byFire ? 2 : 1); if (i.age >= 2) { i.id = 'firewood'; i.age = 0; summary.woodDried += i.qty; summary.pilesDirty = true; } }
          }
        });
        const byId = {}; pile.items.forEach(i => { if (i.id === 'firewood' || i.id === 'dry_log' || (i.id === 'wet_wood' && pouring && wetOpen)) { if (byId[i.id]) { byId[i.id].qty += i.qty; i.qty = 0; } else byId[i.id] = i; } });   // one stack per kind
        pile.items.forEach(i => {
          const d = PS.state.getItemDef(i.id);
          if (d.spoilDays < 900) { i.age += days * diff.spoilMult; if (i.age >= d.spoilDays) { summary.spoiledPile += i.qty; i.qty = 0; } }
        });
        pile.items = pile.items.filter(i => i.qty > 0);
        if (pile.items.length !== n) summary.pilesDirty = true;
      });

      // Collapse: long without water, food or rest. Extremely Hard: it can end in death; other levels: you faint and wake up weakened.
      const C = s.crit || (s.crit = { water: 0, food: 0, exhaust: 0 });
      C.water = v.water <= 0.5 ? C.water + step : 0;
      C.food = v.kcal <= 1 ? C.food + step : 0;
      C.exhaust = (v.stamina <= 1 && v.sleep <= 3) ? C.exhaust + step : 0;
      if (!act.noCollapse) {
        if (s.difficulty === 'extreme' && (C.water >= 2880 || C.food >= 10080 || (C.exhaust >= 720 && (v.water < 10 || v.kcal < 150)))) {
          s.dead = { day: s.day, cause: C.water >= 2880 ? 'thirst' : C.food >= 10080 ? 'hunger' : 'exhaustion' }; s.speed = 0; summary.died = s.dead; break;
        }
        if (s.difficulty !== 'extreme' && (C.water >= 360 || C.food >= 1440 || C.exhaust >= 180)) { summary.collapsed = C.water >= 360 ? 'thirst' : C.food >= 1440 ? 'hunger' : 'exhaustion'; break; }
      }

      if (allowAutoPause) {
        let reason = null;
        if (v.water < 20) reason = 'Hydration dropped below 20%.';
        else if (v.kcal < 300) reason = 'Calories dropped critically low (<300 kcal).';
        else if (v.sleep < 15 && !sleeping) reason = 'Severe sleep deprivation (<15%).';
        else if (diff.trackMicros && v.vitC < 18) reason = 'Vitamin C critically low (scurvy warning).';
        else if (diff.trackMicros && v.elec < 18) reason = 'Electrolytes critically low.';
        else if (summary.fireDousedByRain) reason = 'Tropical Rainstorm extinguished your unsheltered fire.';
        else if (prevWeather !== 'Tropical Rainstorm' && s.weather === 'Tropical Rainstorm' && !hasShelter) {
          reason = 'A Tropical Rainstorm just began while you have no shelter.';
        }
        if (reason) { s.speed = 0; summary.autoPausedReason = reason; break; }
      }
    }

    if (summary.collapsed) collapse(summary.collapsed);
    if (summary.died && PS.ui && PS.ui.showDeath) PS.ui.showDeath(summary.died);
    if (PS.state.pruneRegrownNodes()) summary.nodesDirty = true;
    if (PS.world && PS.world.sproutsDue && PS.world.sproutsDue()) summary.nodesDirty = true;   // a stump has put out leafy shoots
    if (summary.structuresDirty && PS.world && PS.world.rebuildBuiltStructures) PS.world.rebuildBuiltStructures();
    if (summary.nodesDirty && PS.world && PS.world.refreshNodeStates) PS.world.refreshNodeStates();
    if (summary.pilesDirty) { PS.state.cleanupPiles(); if (PS.world && PS.world.rebuildPiles) PS.world.rebuildPiles(); }

    const totalSpoiled = summary.spoiledPack + summary.spoiledStorage + summary.spoiledPile;
    if (totalSpoiled > 0 && PS.ui) PS.ui.setMiniLog(`🍂 ${totalSpoiled} perishable item(s) spoiled. Store surplus in an Elevated Storage Rack or preserve on a Drying Rack.`);
    if (summary.woodSoaked && PS.ui && s.woodSoakNoteDay !== s.day) { s.woodSoakNoteDay = s.day; PS.ui.showToast(`🌧️ The rain soaked ${summary.woodSoaked}× Dry Wood in an open ground pile: it is Wet Wood now and needs 2 days out of the rain to dry. Pile wood under the lean-to, the hut or the rain cover.`, 'wet_wood'); }
    if (summary.potsDried && PS.ui) PS.ui.showToast(`🏺 ${summary.potsDried}× Wet Clay Pot has dried in the shade: it is a Dried Clay Pot, ready to be fired.`, 'dry_pot');
    if (summary.potsSoftened && PS.ui) PS.ui.showToast(`🌧️ The rain fell on ${summary.potsSoftened}× clay pot in an open ground pile: it softened back into ${summary.potsSoftened * 2}× Clay. Dry pots in the storage rack or under a roof.`, 'clay');
    if (summary.woodDried && PS.ui) PS.ui.setMiniLog(`🪵 ${summary.woodDried}× Wet Wood has dried: it is Dry Wood again.`);
    if (summary.logsDried && PS.ui) PS.ui.showToast(`🪵 ${summary.logsDried}× Timber Log has dried for a week: dry enough to float a raft.`, 'dry_log');
    if (summary.fireDousedByRain && PS.ui) PS.ui.setMiniLog('🌧️ Heavy rain doused your exposed campfire. Build your Campfire near a Shelter.');
    return summary;
  }

  function consumeSlot(sIdx, container = 'pack') {
    const s = PS.state.get();
    const list = container === 'storage' ? s.storageInv : s.inventory;
    const slot = list[sIdx]; if (!slot || slot.qty < 1) return { ok: false };

    const d = PS.state.getItemDef(slot.id), diff = PS.state.getDiffConfig();
    const itemId = slot.id, plantDef = PS.DATA.PLANTS[itemId];
    slot.qty--;
    if (container === 'storage') s.storageInv = list.filter(i => i.qty > 0);
    else s.inventory = list.filter(i => i.qty > 0);

    if (d.poison) {   // a poisonous look-alike: taste did not warn you, the key would have
      const deadly = d.poison === 'deadly', diffId = PS.state.get().difficulty;
      s.ailments.nausea = 100; s.ailments.giUpset = Math.min(100, s.ailments.giUpset + (deadly ? 90 : 70));
      s.vitals.water = Math.max(0, s.vitals.water - (deadly ? 40 : 30)); s.vitals.stamina = Math.max(0, s.vitals.stamina - (deadly ? 70 : 50));
      s.vitals.morale = Math.max(0, s.vitals.morale - 30); s.vitals.kcal = Math.max(0, s.vitals.kcal - (deadly ? 500 : 300));
      if (deadly && diffId !== 'easy') { s.vitals.sleep = Math.max(0, s.vitals.sleep - 40); s.vitals.bodyTemp = Math.min(39.5, s.vitals.bodyTemp + 1.2); }
      if (plantDef && PS.state.getBotanyStage(itemId) < 1) PS.state.setBotanyStage(itemId, 1);
      PS.state.saveGame();
      const real = { cerbera: 'cerberin stops the heart', gloriosa: 'colchicine poisons every cell', abrus: 'abrin is one of the strongest plant poisons', jatropha: 'curcin and phorbol esters burn the gut', alocasia: 'oxalate needles swell the throat' }[itemId] || 'its toxins attack the body';
      return { ok: true, warn: true, msg: `☠️ POISONED by ${PS.state.itemName(itemId)}! Violent vomiting, cramps, a racing heart. In reality ${real}: ${deadly ? 'this is often fatal' : 'this needs a hospital'}. The game lets you live, badly weakened. Drink, rest, Ginger Brew helps. Identify before you eat.` };
    }
    if (d.toxicRaw) {
      s.ailments.nausea = Math.min(100, s.ailments.nausea + 55);
      s.vitals.water = Math.max(0, s.vitals.water - 12);
      s.vitals.morale = Math.max(0, s.vitals.morale - 15);
      if (plantDef && PS.state.getBotanyStage(itemId) < 1) PS.state.setBotanyStage(itemId, 1);
      PS.state.saveGame();
      return { ok: true, warn: true, msg: `⚠️ Eating raw ${PS.state.itemName(itemId)} caused acute toxin distress. Cook thoroughly over fire and drink Ginger Brew.` };
    }

    const v = s.vitals;
    v.kcal = Math.min(v.maxKcal, v.kcal + (d.kcal || 0));
    v.water = Math.max(0, Math.min(100, v.water + (d.water || 0)));
    v.carbs = Math.min(100, v.carbs + (d.carbs || 0) * 0.55);
    v.protein = Math.min(100, v.protein + (d.protein || 0) * 0.85);
    v.fat = Math.min(100, v.fat + (d.fat || 0) * 0.85);
    v.vitC = Math.min(100, v.vitC + (d.vitC || 0) * 0.65);
    v.elec = Math.min(100, v.elec + (d.elec || 0) * 0.65);
    if (d.morale) v.morale = Math.min(100, v.morale + d.morale);
    if (d.sleep) v.sleep = Math.min(100, v.sleep + d.sleep);

    if (d.easesNausea || itemId === 'ginger') {   // ginger calms nausea a little; it does not cure an infection
      s.ailments.nausea = Math.max(0, s.ailments.nausea - 30);
      v.bodyTemp = Math.min(36.9, v.bodyTemp + 0.3);
    }
    if (d.easesGut) s.ailments.giUpset = Math.max(0, s.ailments.giUpset - 35);   // cooked green banana: the gut settles sooner
    if (itemId === 'coconut') PS.state.addItem('coconut_shell', 1, 0, 'pack');   // drink the water, scrape the meat, keep half the shell as a bowl

    const masteredNow = false;   // tasting no longer identifies a plant: that is the job of the identification key
    if (plantDef) PS.state.journalAdd('plant', itemId, 'used');

    const eatAs = (PS.DATA.BIOME && PS.DATA.BIOME.EAT_AS) || {};
    const what = plantDef
      ? (PS.state.getBotanyStage(itemId) >= 2 ? (eatAs[itemId] || 'one ' + plantDef.name.replace(/\s*\(.*\)$/, '').toLowerCase()) : `a piece of an unknown plant (${plantDef.unknownName})`)
      : d.name;
    let msg = `${d.cat === 'Drink' ? 'You drank' : 'You ate'} ${what}.${itemId === 'coconut' ? ' The half shell goes into your pack: a bowl or a cup.' : ''}${d.easesGut ? ' Your stomach settles a little (GI Upset eases). Keep drinking clean water.' : ''}`, warn = false;
    if (d.unpurified && Math.random() < diff.rawWaterRisk) {
      s.ailments.giUpset = Math.min(100, s.ailments.giUpset + 45);
      msg = '⚠️ Unboiled stream water caused GI Upset. Boil water or use Rainwater Collector.'; warn = true;
    } else if (d.rawSeafood && Math.random() < diff.rawSeafoodRisk) {
      s.ailments.giUpset = Math.min(100, s.ailments.giUpset + 40);
      v.morale = Math.max(0, v.morale - 8);
      msg = '⚠️ Raw seafood caused GI distress. Grill or smoke it: lime-cured ceviche is still raw fish.'; warn = true;
    } else if (masteredNow) {
      msg = `🌿 Safe tasting confirmed ${plantDef.name} — Botanical Guide Mastered.`;
      if (PS.audio) setTimeout(() => PS.audio.play('discover'), 300);
    }

    PS.state.saveGame();
    return { ok: true, warn, msg };
  }

  function applyAloe(sIdx, container = 'pack') {
    const s = PS.state.get();
    const list = container === 'storage' ? s.storageInv : s.inventory;
    const slot = list[sIdx]; if (!slot || slot.qty < 1) return false;
    slot.qty--;
    if (container === 'storage') s.storageInv = list.filter(i => i.qty > 0);
    else s.inventory = list.filter(i => i.qty > 0);

    s.ailments.sunburn = Math.max(0, s.ailments.sunburn - 70);
    s.ailments.bites = Math.max(0, s.ailments.bites - 70);
    s.vitals.morale = Math.min(100, s.vitals.morale + 6);
    PS.state.journalAdd('plant', 'aloe', 'used');
    if (PS.audio) PS.audio.play('discover');
    PS.state.saveGame();
    return true;
  }

  const GEAR_NAMES = { tongs: 'Bamboo Tongs', sandals: 'Coir Sandals', spear: 'Bamboo Spear', hoe: 'Chalcedony Hoe', grater: 'Spiny Root Grater', pot: 'Clay Cooking Pot', axe: 'Basalt Axe' };
  /** Why this recipe cannot be made right now, or null. The craft menu and runRecipe use the same check, so a ready card always works. */
  function recipeProblem(recipe) {
    const r = runChecks(recipe); return r ? r.msg : null;
  }
  function runChecks(recipe) {
    const s = PS.state.get();
    if (!recipe) return { ok: false, msg: 'Unknown recipe.' };
    if (recipe.tool && PS.state.ownsTool(recipe.tool)) return { ok: false, msg: 'You already have it.' + PS.state.toolHint(recipe.tool) };
    if (recipe.needFire && !s.fire.lit) return { ok: false, msg: 'Requires a lit Campfire or Stone Fire Pit.' };
    if (recipe.needFire && !PS.state.isNearLitFire()) return { ok: false, msg: `Walk within ${PS.state.NEAR_RANGE} m of your lit Campfire to cook.` };
    if (recipe.needGear && !s.gear[recipe.needGear]) return { ok: false, msg: `Needs: ${GEAR_NAMES[recipe.needGear] || recipe.needGear} in the Backpack.${PS.state.toolHint(recipe.needGear)}` };
    if (recipe.needOven && !(PS.state.getNearestBuiltDist('oven') <= PS.state.NEAR_RANGE)) return { ok: false, msg: `Walk within ${PS.state.NEAR_RANGE} m of a Clay Bread Oven.` };

    for (const [k, qty] of Object.entries(recipe.needItems || {})) {   // tools of the moment that are not used up (a shell, a stone)
      if (PS.state.countItem(k, 'pack') < qty) return { ok: false, msg: `Needs ${PS.state.itemName(k)} in the Backpack (not used up).` };
    }
    if (recipe.id === 'pot' && PS.state.countItem('dry_pot', 'pack') < 1 && (PS.state.countItem('raw_pot', 'all') > 0 || (s.piles || []).some(p => p.items.some(i => i.id === 'raw_pot')))) {   // a pot fired before it has dried cracks
      const st = s.storageInv.find(i => i.id === 'raw_pot'), pl = (s.piles || []).find(p => p.items.some(i => i.id === 'raw_pot') && PS.state.isUnderRoof(p.x, p.z));
      const left = st || (pl && pl.items.find(i => i.id === 'raw_pot'));
      return { ok: false, msg: left ? `🏺 The pot is still drying: about ${Math.ceil((2 - left.age) * 24)} h more, or the steam will crack it in the fire.` : '🏺 The pot is still wet. Put it in the Elevated Storage rack, or in a ground pile under a roof (lean-to, hut, the rain cover of the fire), for 2 days. In the Backpack it does not dry.' };
    }
    for (const [k, qty] of Object.entries(recipe.cost)) {
      if ((recipe.noSubs ? PS.state.countItem(k, 'pack') : PS.state.countUsable(k, 'pack')) < qty) return { ok: false, msg: `Missing ${recipe.noSubs ? PS.state.itemName(k) : PS.state.costName(k)} in Backpack.` };
    }
    return null;
  }
  function runRecipe(recipe) {
    const s = PS.state.get(), bad = runChecks(recipe);
    if (bad) return bad;

    let inheritedFreshness = 1.0;
    for (const [k, qty] of Object.entries(recipe.cost)) {
      const res = recipe.noSubs ? PS.state.removeItem(k, qty, 'pack') : PS.state.removeUsable(k, qty, 'pack');
      if (recipe.inheritFresh === k) inheritedFreshness = res.freshnessRatio;
    }

    if (recipe.knap && Math.random() < 0.2) {   // obsidian flakes are glass: a slip cuts the fingers
      s.vitals.morale = Math.max(0, s.vitals.morale - 4); s.vitals.stamina = Math.max(0, s.vitals.stamina - 5);
      if (PS.ui) setTimeout(() => PS.ui.showToast('🩸 A glass flake slipped and cut your finger. Wash it with boiled water.'), 400);
    }
    if (recipe.tool) s.gear[recipe.tool] = true;
    if (recipe.tool === 'hooks') { PS.state.giveHooks(false); s.equippedIdx = Math.max(0, PS.state.getAvailableTools().findIndex(t => t.id === 'hooks')); }   // straight into the hand
    if (recipe.tool === 'sandals') s.gear.sandalsUntil = PS.state.getCurrentTotalDays() + 28;   // put on at once; worn through in 28 days
    if (recipe.addSpray) s.gear.chiliSpray = (s.gear.chiliSpray || 0) + recipe.addSpray;
    if (recipe.out) {
      Object.entries(recipe.out).forEach(([outId, qty]) => {
        const outDef = PS.state.getItemDef(outId);
        const startAge = (recipe.inheritFresh && outDef.spoilDays < 900) ? (1 - inheritedFreshness) * 0.5 * outDef.spoilDays : 0;
        PS.state.addItem(outId, qty, startAge, 'pack');
      });
    }

    const masteredMsg = '';
    if (recipe.learnPlant) PS.state.journalAdd('plant', recipe.learnPlant, 'used');

    advanceMinutes(recipe.mins || 20, { exertion: 0.20 });
    PS.state.saveGame();
    return { ok: true, msg: `✅ Prepared ${recipe.name} (${recipe.mins || 20} min)${masteredMsg}${recipe.tool === 'hooks' ? `. They are in your hand (key ${s.equippedIdx + 1}): good for ${s.gear.hooksLeft} catches.` : ''}` };
  }

  function lightCampfire(bIdx, method) {
    const s = PS.state.get(), diff = PS.state.getDiffConfig();
    const sheltered = PS.state.isFireSheltered();
    const inRain = s.weather === 'Tropical Rainstorm' && diff.rainExtinguishes && !sheltered;

    if (method === 'flint') {
      if (!s.gear.knife) return { ok: false, msg: `You need the steel knife in the Backpack to strike sparks.${PS.state.toolHint('knife')}` };
      if (PS.state.countItem('flint', 'pack') < 1) return { ok: false, msg: 'Need 1× Chalcedony in the Backpack (translucent nodules on the ridge and in the stream gravel).' };
      if (inRain) return { ok: false, msg: '🌧️ Sparks will not catch wet tinder in open rain. Build a Rain Cover over the fire, light it under a rock overhang, or wait.' };
    }
    if (method === 'lighter' && !s.gear.lighter) return { ok: false, msg: `The lighter is not in your Backpack.${PS.state.toolHint('lighter')}` };
    if (method === 'lighter' && s.gear.lighterFuel < diff.lighterCost) return { ok: false, msg: '⚠️ Lighter gas used up. Strike chalcedony on the knife or bring a branch lit at the volcano.' };
    if (method === 'embers' && s.fire.embersHours <= 0) return { ok: false, msg: 'No hot embers left to reignite.' };
    if (!PS.state.removeItem('firewood', 1, 'pack').ok) return { ok: false, msg: 'Need 1× Dry Wood in the Backpack as fresh fuel for the fire.' };

    let msg = '';
    if (method === 'embers') {
      s.fire.embersHours = 0; s.fire.lit = true; s.fire.hoursLeft = 6;
      msg = '🔥 Reignited fire from banked embers (0% lighter fuel used).';
    } else if (method === 'torch') {
      s.fire.lit = true; s.fire.hoursLeft = inRain ? 2.5 : 6;
      msg = `🔥 Lit the fire with the burning branch from the volcano (no lighter fuel used).${inRain ? ' (Open rain will burn it down fast!)' : ''}`;
    } else if (method === 'flint') {
      advanceMinutes(12, { exertion: 0.18 });
      s.fire.lit = true; s.fire.hoursLeft = 6;
      msg = '✨ Struck the chalcedony on the back of the steel knife: the sparks caught the dry tinder (12 min, no lighter fuel). The stone stays in your pack.';
    } else {   // lighter
      s.gear.lighterFuel = Math.max(0, s.gear.lighterFuel - diff.lighterCost);
      s.fire.lit = true; s.fire.hoursLeft = inRain ? 2.5 : 6;
      msg = `🔥 Fire lit. Lighter gas: ${Math.round(s.gear.lighterFuel)}%.${inRain ? ' (Open rain will burn it down fast!)' : ''}`;
    }

    if (PS.audio) PS.audio.play('discover');
    if (PS.world) PS.world.rebuildBuiltStructures();
    PS.state.saveGame();
    return { ok: true, msg };
  }

  function isGardenNearStream(b) {
    if (!PS.world || typeof PS.world.streamAt !== 'function') return false;
    const q = PS.world.streamAt(b.x, b.z); return q.v > PS.world.STREAM_Z0 - 3 && q.v < PS.world.STREAM_Z1 + 3 && Math.abs(q.lat) <= PS.world.getStreamHalfWidth(q.v) + 12;
  }

  function waterGardenBed(bIdx) {
    const s = PS.state.get(), b = s.built[bIdx];
    if (!b || b.type !== 'garden') return { ok: false, msg: 'Invalid garden bed.' };
    if (s.weather === 'Tropical Rainstorm') return { ok: false, msg: '🌧️ It is raining: the rain waters the bed. No need to water.' };
    if ((b.moisture || 0) >= 80) return { ok: false, msg: '💧 The soil is wet enough. Water it when it dries out.' };
    const nearStream = isGardenNearStream(b);
    let sourceLabel = 'Freshwater Stream (free)';
    if (!nearStream) {
      if (PS.state.removeItem('raw_water', 1, 'pack').ok) sourceLabel = '1× Stream Water';
      else if (PS.state.removeItem('clean_water', 1, 'pack').ok) sourceLabel = '1× Purified Water';
      else return { ok: false, msg: '💧 Need 1× Water in Backpack (fill Bamboo Canteen at stream), or build beds near the Freshwater Stream.' };
    }
    b.moisture = 100; b.watered = true;
    advanceMinutes(15, { exertion: 0.14 });
    if (PS.audio) PS.audio.play('splash');
    if (PS.world) PS.world.rebuildBuiltStructures();
    PS.state.saveGame();
    return { ok: true, msg: `💧 Watered bed to 100% moisture using ${sourceLabel} (15 min).` };
  }

  function harvestGardenBed(bIdx) {
    const s = PS.state.get(), b = s.built[bIdx];
    if (!b || b.type !== 'garden' || !b.plantId || !b.ready) return { ok: false, msg: 'Crop is not ready.' };

    const p = PS.DATA.PLANTS[b.plantId];
    const bedBiome = (PS.world && PS.world.getBiomeAt) ? PS.world.getBiomeAt(b.x, b.z) : '';
    const microMatch = p.preferredBiomes && p.preferredBiomes.includes(bedBiome);
    let qty = (b.fertility || 80) >= 80 ? 4 : 3;
    if (microMatch) qty += 1;
    const lvBefore = PS.state.getSpeciesLevel(p.id);
    if (lvBefore >= 4) qty += 1;
    PS.state.journalAdd('plant', p.id, 'grown');
    const lvAfter = PS.state.getSpeciesLevel(p.id);
    const lvNote = lvAfter > lvBefore ? ` ⭐ ${p.name}: ${PS.state.SPECIES_LEVELS[lvAfter].n}!` : '';

    PS.state.addItem(p.id, qty, 0, 'pack');
    b.fertility = p.nFix ? Math.min(100, (b.fertility || 80) + 35) : Math.max(20, (b.fertility || 80) - (p.lifecycle === 'perennial' ? 8 : 16));

    if (s.quests) s.quests.gardenHarvest = true;
    let lifecycleNote = '';
    if (p.lifecycle === 'perennial') {
      b.established = true; b.growth = 0; b.ready = false;
      lifecycleNote = ` Perennial stays established — next harvest in ~${p.regrowDays}d.`;
    } else {
      b.plantId = null; b.established = false; b.growth = 0; b.ready = false;
    }

    advanceMinutes(20, { exertion: 0.20 });
    if (PS.audio) PS.audio.play('discover');
    if (PS.world) PS.world.rebuildBuiltStructures();
    PS.state.saveGame();
    const tired = !p.nFix && b.fertility < 50 ? ` Soil is tiring (${Math.round(b.fertility)}%): spread Ripe Compost.` : '';
    return { ok: true, msg: `🌾 Harvested ${qty}× ${p.name}!${p.nFix ? ' Soil nitrogen +35%.' : ''}${microMatch ? ' (+1 microclimate bonus)' : ''}${lifecycleNote}${tired}${lvNote}` };
  }

  return {
    getSeason, formatClock, weatherNow, getPhysiologyMods, advanceMinutes, getForecast, getLocalClimate, getSleepSpot, isStreamMuddy, consumeSlot, applyAloe, runRecipe, recipeProblem,
    lightCampfire, isGardenNearStream, waterGardenBed, harvestGardenBed
  };
})();
