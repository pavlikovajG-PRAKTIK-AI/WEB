/* ============================================================================
   js/ui-homestead.js — Homestead menu (H), building sites, structure panels and their actions, sowing, drying, lying down
   (part of the interface; ui.js creates it and passes the shared helpers in K)
   ============================================================================ */
window.PS = window.PS || {};
PS.uiParts = PS.uiParts || {};

PS.uiParts.homestead = function (K) {
  const V = K.V;   // panel state shared with ui.js (open tabs, filters, active pile)
  const { esc, ic, snd, costChips, haveShare, byPossibility, showToast, setMiniLog, openModal, closeModal, closeAllModals, updateHUD } = K;
  const GEAR_LABEL = K.GEAR_LABEL;
  const reqChip = K.reqChip;

  function renderHomesteadModal() {
    const s = PS.state.get(), eco = PS.state.computeEcologyPressure();
    let html = `<div class="tab-bar">
      <button class="btn btn-sm ${V.homeTab === 'ecology' ? 'btn-active' : ''}" onclick="PS.ui.setHomeTab('ecology')">🛡️ Pest ecology &amp; farms</button>
      <button class="btn btn-sm ${V.homeTab === 'build' ? 'btn-active' : ''}" onclick="PS.ui.setHomeTab('build')">🏗️ Build (place in 3D)</button>
    </div>`;

    if (V.homeTab === 'ecology') {
      const pBar = (lbl, val, def) => `<div class="card"><div class="card-title"><span>${lbl}</span><span class="tag ${val > 45 ? 'tag-warn' : 'tag-good'}">${val}% pressure</span></div><div class="v-track" style="height:8px;"><div class="v-fill" style="width:${val}%;background:${val > 45 ? '#e97a60' : '#68c980'}"></div></div><div class="card-desc">${def}</div></div>`;
      html += `<div class="card-grid" style="margin-bottom:12px;">
        ${pBar('🦟 Mosquitoes', eco.mosquitoes, `Active: ${s.fire.lit ? 'Campfire Smoke (-28%)' : 'Fire Out'} • ${eco.borderCount}× Lemongrass Border • ${eco.geckos} Camp Geckos`)}
        ${pBar('🐛 Crop Insects', eco.cropInsects, `Active: ${eco.borderCount}× Marigold • ${eco.geckos} Geckos • ${s.pests.sprayHours > 0 ? `Chili Spray (${Math.ceil(s.pests.sprayHours)}h)` : 'No Spray'}`)}
        ${pBar('🦀 Food Raiders (Crabs/Rodents)', eco.raiders, `Active: ${eco.hasStorage ? 'Elevated Storage Rack' : 'No Storage Rack'} • ${eco.snareCount}× Snares ${eco.sugarExposed ? '• ⚠️ Sugarcane in the pack' : ''}`)}
      </div><h3 style="color:var(--gold);font-size:0.95rem;margin-bottom:8px;">🌱 Built Structures &amp; Garden Beds (${s.built.length})</h3>`;
      if (!s.built.length) html += `<p class="card-desc">No homestead structures built yet. Open the <strong>Build</strong> tab to project a green/red 3D placement ghost in the world.</p>`;
      else {
        html += `<div class="card-grid">` + s.built.map((b, i) => {
          let info = `Tier ${b.tier}`;
          if (b.type === 'garden') info = b.plantId ? `${PS.DATA.PLANTS[b.plantId].name} (${b.ready ? 'Ready' : Math.round(b.growth) + '%'}) • 💧${Math.round(b.moisture || 0)}%` : `Empty • 💧${Math.round(b.moisture || 0)}% • N:${Math.round(b.fertility)}%`;
          else if (b.type === 'campfire') info = s.fire.lit ? `Burning ${s.fire.hoursLeft.toFixed(1)}h` : (s.fire.embersHours > 0 ? `Embers ${s.fire.embersHours.toFixed(1)}h` : 'Cold');
          else if (b.type === 'rain_collector') info = `${Math.floor(b.storedWater || 0)}/6 portions${b.covered ? ', covered' : ', open'}`;
          else if (b.type === 'drying_rack') info = b.dryingItem ? (b.dryingHours <= 0 ? 'Ready' : `${b.dryingHours.toFixed(1)}h left`) : 'Empty';
          else if (b.type === 'fish_trap' || b.type === 'rodent_snare') info = `${b.catchReady || 0} Catch Ready`;
          else if (b.type === 'compost') info = b.compostReady ? `${b.compostReady}× Ripe` : (b.compostDays > 0 ? `Ripening ${b.compostDays.toFixed(1)}d` : `${b.compostUnits || 0}/4 loads`);
          else if (b.type === 'storage') info = `${s.storageInv.length} Stacks Protected`;
          return `<div class="card"><div class="card-title"><span class="ic-name">${PS.icons.html('struct_' + (b.type === 'site' ? b.siteType : b.type), 26)} ${esc(structName(b))}</span><span class="tag">${info}</span></div><button class="btn btn-sm btn-gold" onclick="PS.ui.closeModal('homesteadModal');PS.ui.openStructurePanel(${i})">Manage</button></div>`;
        }).join('') + `</div>`;
      }
    } else {
      const structOk = p => Object.entries(p.cost).every(([k, v]) => PS.state.countUsable(k, 'pack') >= v) && (!p.needGear || s.gear[p.needGear]);
      html += `<p class="card-desc" style="margin-bottom:9px;">Choose a structure, aim where you want it (<strong>R</strong> rotates) and <strong>Left-Click</strong> when green. That marks out a <strong>building site</strong>: bring the materials whenever you have them (aim at the site, <strong>H</strong>), then build.</p><div class="card-grid">`;
      const cards = byPossibility(PS.DATA.STRUCTURES, p => ({ ok: structOk(p) })).map(({ r: p, i, rank }) => ({ i, rank, html: (() => {
        const ok = structOk(p);   // all at hand: highlighted; otherwise the site waits for the materials
        const ruleLbl = p.placementRule === 'water' ? '💧 Shallow Water Only' : (p.placementRule === 'flat' ? '⛰️ Flat Dry Ground' : '🌴 Dry Land');
        return `<div class="card"><div class="inv-head">${PS.icons.tile('struct_' + p.type, 34, false)}<div class="inv-info"><div class="card-title"><span>${p.name}</span><span class="tag">${p.mins}m</span></div><div class="card-desc">${p.desc}${p.stages ? '<br>' + hutStageList(null, false) : ''}<br><span class="tag tag-gold">${ruleLbl}</span></div></div></div><div class="cost-row">${costChips(p.cost)}${p.needGear ? reqChip(s.gear[p.needGear], 'tool_' + p.needGear, GEAR_LABEL[p.needGear]) : ''}</div><button class="btn btn-sm ${ok ? 'btn-active' : 'btn-gold'}" onclick="PS.ui.beginGhostBuild('${p.type}')">${ok ? 'Place in 3D' : '🚧 Mark out the site'}</button></div>`;
      })() }));
      html += cards.sort((a, b) => b.rank - a.rank || a.i - b.i).map(c => c.html).join('') + `</div>`;
    }
    document.getElementById('homesteadBody').innerHTML = html;
  }

  /** A fire with no roof over it: offer the rain cover right here (it is marked out over this fire, materials can follow). */
  function coverOffer(b, bIdx) {
    const s = PS.state.get(), near = x => Math.hypot(x.x - b.x, x.z - b.z) < 1.6;
    const over = s.built.findIndex(x => (x.type === 'fire_cover' || (x.type === 'site' && x.siteType === 'fire_cover')) && near(x));
    if (over >= 0) {   // the cover stands on the same spot as the fire, so aiming often picks the fire: reach the cover (or its site) from here
      const c = s.built[over], site = c.type === 'site', sc = site ? siteCost(c) : null;
      const got = site ? Object.entries(sc).map(([id, n]) => `${Math.min(n, (c.delivered || {})[id] || 0)}/${n} ${esc(PS.state.itemName(id))}`).join(', ') : '';
      return `<div class="card" style="margin:10px 0;"><div class="card-title"><span>☂️ ${site ? 'Rain Cover building site over this fire' : (c.tier || 1) >= 2 ? 'Kitchen Hut over this fire' : 'Rain Cover over this fire'}</span></div>${site ? `<div class="card-desc">Brought so far: ${got}.</div>` : ''}<button class="btn btn-gold" onclick="PS.ui.openStructurePanel(${over})">${site ? '🚧 Open the building site' : '☂️ Open the cover'}</button></div>`;
    }
    const sp = PS.DATA.STRUCTURES.find(x => x.type === 'fire_cover');
    return `<div class="card" style="margin:10px 0;"><div class="card-title"><span>☂️ No roof over this fire</span><span class="tag tag-warn">Rain puts it out</span></div><div class="card-desc">Build a Rain Cover over it: four posts and a high thatched roof (2.4 m), so rain cannot reach the fire and the flames cannot reach the roof. The site is marked out right over this fire; bring the materials all at once or a few at a time.</div><div class="cost-row">${costChips(sp.cost)}</div><button class="btn btn-gold" onclick="PS.ui.structAction('coverFire',${bIdx})">☂️ Mark out a Rain Cover over this fire</button></div>`;
  }

  /* ---------- Building sites: mark out now, bring the materials a bit at a time, build when all is there ---------- */
  const nearPiles = b => (PS.state.get().piles || []).filter(p => Math.hypot(p.x - b.x, p.z - b.z) < 5);
  const subsOf = id => [id, ...((PS.DATA.SUBSTITUTES || {})[id] || [])];   // rattan stands in for bamboo
  const available = (b, id) => PS.state.countUsable(id, 'pack') + nearPiles(b).reduce((t, p) => t + p.items.filter(i => subsOf(id).includes(i.id)).reduce((a, i) => a + i.qty, 0), 0);
  /** What a site still works towards: a staged site (the hut) one stage at a time, others all at once. */
  function siteStage(b) { const sp = PS.DATA.STRUCTURES.find(x => x.type === b.siteType); return sp && sp.stages ? PS.DATA.HUT_STAGES[b.hutStage || 0] : null; }
  function siteCost(b) { const st = siteStage(b), sp = PS.DATA.STRUCTURES.find(x => x.type === b.siteType); return st ? st.cost : (sp ? sp.cost : {}); }
  function sitePanel(b, idx) {
    const sp = PS.DATA.STRUCTURES.find(x => x.type === b.siteType), s = PS.state.get(); if (!sp) return '';
    const stg = siteStage(b), cost = siteCost(b), mins = stg ? stg.mins : sp.mins;
    const del = b.delivered || {}, rows = Object.entries(cost).map(([id, need]) => {
      const have = Math.min(need, del[id] || 0), carry = available(b, id);
      return `<div class="site-row">${ic(id, 22)}<span class="site-name">${esc(PS.state.costName(id))}</span><span class="site-bar"><i style="width:${Math.round(have / need * 100)}%"></i></span><b>${have} / ${need}</b>${have < need && carry ? `<span class="tag tag-good">${carry} at hand</span>` : ''}</div>`;
    }).join('');
    const done = Object.entries(cost).every(([id, need]) => (del[id] || 0) >= need), canBring = Object.entries(cost).some(([id, need]) => (del[id] || 0) < need && available(b, id) > 0);
    const gearOk = !sp.needGear || s.gear[sp.needGear] || (sp.needGear === 'axe' && s.gear.adze);
    const head = stg ? `${hutStageList(b, false)}<br><strong>Stage ${(b.hutStage || 0) + 1} of 4: ${stg.name}.</strong> ${stg.desc}` : sp.desc;
    return `<div class="card" style="margin-bottom:8px;"><div class="card-desc" style="margin-bottom:6px;">${head}</div>${rows}
      <div class="row" style="margin-top:8px;"><button class="btn ${canBring ? 'btn-gold' : ''}" ${canBring ? '' : 'disabled'} onclick="PS.ui.siteAction('bring',${idx})">📦 Bring what I carry</button>
      ${done ? `<button class="btn btn-active" ${gearOk ? '' : 'disabled'} onclick="PS.ui.siteAction('build',${idx})">${stg ? `${stg.icon} Build: ${stg.name}` : '🔨 Build it'} (${mins} min)</button>` : ''}
      <button class="btn btn-sm btn-coral" onclick="PS.ui.siteAction('dismantle',${idx})">✖ Give up the site</button></div>
      ${done && !gearOk ? `<div class="card-desc" style="margin-top:6px;color:#8a2a17;">Needs the ${GEAR_LABEL[sp.needGear] || sp.needGear} in the Backpack to build.${PS.state.toolHint(sp.needGear)}</div>` : ''}
      <div class="card-desc" style="margin-top:6px;">Materials come from your Backpack and from ground piles within 5 m. Come back with more any time: aim at the site and press H (or LMB).</div></div>`;
  }
  function siteAction(act, idx) {
    const s = PS.state.get(), b = s.built[idx]; if (!b || b.type !== 'site') return;
    const sp = PS.DATA.STRUCTURES.find(x => x.type === b.siteType), stg = siteStage(b), cost = siteCost(b); b.delivered = b.delivered || {};
    if (act === 'bring') {
      let moved = 0, kinds = 0;
      Object.entries(cost).forEach(([id, need]) => {
        let want = need - (b.delivered[id] || 0); if (want <= 0) return;
        const isThatch = id === (PS.DATA.BIOME.THATCH || {}).item;
        if (isThatch) {   // roofs: the most durable thatch first; remember the mix (it decides how long the roof lasts)
          b.roofMix = b.roofMix || {};
          let t0 = 0;
          PS.DATA.THATCH_ORDER.forEach(tid => { const k = Math.min(want, PS.state.countItem(tid, 'pack')); if (k > 0) { PS.state.removeItem(tid, k, 'pack'); want -= k; t0 += k; b.roofMix[tid] = (b.roofMix[tid] || 0) + k; } });
          if (t0) { b.delivered[id] = (b.delivered[id] || 0) + t0; moved += t0; kinds++; }
          if (want <= 0) return;
        }
        const fromPack = isThatch ? 0 : Math.min(want, PS.state.countUsable(id, 'pack')); if (fromPack) { PS.state.removeUsable(id, fromPack, 'pack'); want -= fromPack; }
        let fromPiles = 0;
        nearPiles(b).forEach(p => p.items.forEach(i => { if (subsOf(id).includes(i.id) && want > 0) { const k = Math.min(want, i.qty); i.qty -= k; want -= k; fromPiles += k; if (isThatch) { b.roofMix = b.roofMix || {}; b.roofMix[i.id] = (b.roofMix[i.id] || 0) + k; } } }));
        const got = fromPack + fromPiles; if (got) { b.delivered[id] = (b.delivered[id] || 0) + got; moved += got; kinds++; }
      });
      PS.state.cleanupPiles(); PS.world.rebuildPiles();
      if (!moved) { snd('deny'); showToast('You carry nothing this site still needs.'); return; }
      PS.sim.advanceMinutes(3 * kinds, { exertion: 0.15 }); snd('collect'); showToast(`📦 Brought ${moved} items to the site.`);
    } else if (act === 'build') {
      const phys = PS.sim.getPhysiologyMods(); if (!phys.canDoHeavyWork) { snd('deny'); showToast(`⚠️ ${phys.heavyWorkReason}`); return; }
      if (Object.entries(cost).some(([id, need]) => (b.delivered[id] || 0) < need)) return;
      if (stg) {   // the hut: one stage at a time; after the door it is a finished hut (a tier-2 shelter)
        PS.sim.advanceMinutes(stg.mins, { exertion: 0.44 });
        b.hutStage = (b.hutStage || 0) + 1; b.delivered = {};
        if (b.hutStage >= PS.DATA.HUT_STAGES.length) {
          Object.assign(b, { type: 'shelter', tier: 2 }); delete b.siteType; delete b.hutStage; delete b.delivered;
          snd('build'); showToast('🏡 The Timber & Clay Hut is finished. Left-click it to lie down or furnish it.');
        } else { snd('build'); const nx = PS.DATA.HUT_STAGES[b.hutStage]; showToast(`${stg.icon} ${stg.name} done (${b.hutStage}/4). Next: ${nx.name}.`, Object.keys(nx.cost)[0]); }
        PS.state.saveGame(); PS.world.rebuildBuiltStructures(); updateHUD(); openStructurePanel(idx); return;
      }
      PS.sim.advanceMinutes(sp.mins || 45, { exertion: 0.4 });
      Object.assign(b, { type: sp.type, tier: 1, plantId: null, established: false, growth: 0, fertility: 85, moisture: 55, watered: true, ready: false, storedWater: 0, catchReady: 0, dryingItem: null, dryingHours: 0, stage: 0 });
      if (sp.type === 'shelter' || sp.type === 'fire_cover') { b.roofDay = PS.state.getCurrentTotalDays(); b.roofLife = PS.DATA.roofLife(b.roofMix || { palm_fronds: 4 }) || 26; }
      if (sp.type === 'raft_log') { b.type = 'raft'; b.logs = true; }   // sails by the same rules as the bamboo raft
      Object.entries(b.delivered).forEach(([id, q]) => { const over = q - (cost[id] || 0); if (over > 0) PS.state.addToPileAt(b.x + 0.8, b.z + 0.8, id, over); });   // brought when the site still asked for more
      PS.world.rebuildPiles();
      delete b.siteType; delete b.delivered;
      snd('build'); showToast(`🏗️ Built: ${sp.name}! Left-click it to manage.`);
    } else if (act === 'dismantle') {
      Object.entries(b.delivered).forEach(([id, q]) => { if (q) PS.state.addToPileAt(b.x + 0.8, b.z + 0.8, id, q); });
      s.built.splice(idx, 1); closeModal('structModal'); PS.world.rebuildBuiltStructures(); PS.world.rebuildPiles(); PS.state.saveGame(); updateHUD(); showToast('Site given up: the materials lie in a pile there.'); return;
    }
    PS.state.saveGame(); PS.world.rebuildBuiltStructures(); updateHUD();
    if (s.built[idx]) openStructurePanel(idx);
  }
  function hutStageList(b, done) {
    const n = done ? 4 : (b ? b.hutStage || 0 : 0);   // b: a hut building site (or null for the menu card)
    return PS.DATA.HUT_STAGES.map((st, i) => `<span class="tag ${i < n ? 'tag-good' : ''}">${i < n ? '✓' : i + 1 + '.'} ${st.name}</span>`).join(' ');
  }

  function beginGhostBuild(type) { closeAllModals(); snd('equip'); PS.world.startGhostBuild(type); }

  /** The lean-to's thatch: what it is made of, how long it will last, and a new roof when it leaks. */
  function roofCard(b, bIdx) {
    if (b.type === 'shelter' && (b.tier || 1) >= 2) {
      const ok = PS.state.roofTight(b), left = Math.max(0, Math.round(b.roofDay + b.roofLife - PS.state.getCurrentTotalDays()));
      return `<div class="card" style="margin-bottom:8px;border-left:3px solid ${ok ? 'var(--leaf)' : 'var(--coral)'}"><div class="card-title"><span>🎋 Bamboo roof</span><span class="tag ${ok ? (left < 10 ? 'tag-warn' : 'tag-good') : 'tag-warn'}">${ok ? `about ${left} d left` : 'rotten: it leaks'}</span></div>
        <div class="card-desc">Half-canes laid like gutters, alternately up and down. Bamboo in sun and rain lasts several years (in reality 5 to 10), then rots and splits.</div>
        <div class="row" style="margin-top:6px;"><button class="btn ${ok ? '' : 'btn-gold'}" onclick="PS.ui.structAction('reroofHut',${bIdx})">🎋 Lay a new bamboo roof (6× bamboo, 2× cordage, 90 min)</button></div></div>`;
    }
    const tight = PS.state.roofTight(b), T = PS.DATA.BIOME.THATCH, R = T.roof, now = PS.state.getCurrentTotalDays();
    const left = Math.max(0, Math.round(b.roofDay + b.roofLife - now)), mix = Object.entries(b.roofMix || {}).filter(([, q]) => q > 0);
    const what = mix.map(([id, q]) => `${q}× ${esc(PS.state.getDisplayName(id))}`).join(', ');
    const kinds = PS.DATA.THATCH_ORDER.map(id => `<li><strong>${esc(PS.state.getDisplayName(id))}</strong> (≈${PS.DATA.scaleDays(R[id][0], PS.state.get().difficulty)} d here): ${R[id][1]}</li>`).join('');
    return `<div class="card" style="margin-bottom:8px;border-left:3px solid ${tight ? 'var(--leaf)' : 'var(--coral)'}"><div class="card-title"><span>🛖 Thatched roof</span><span class="tag ${tight ? (left < 5 ? 'tag-warn' : 'tag-good') : 'tag-warn'}">${tight ? `keeps the rain out • about ${left} d left` : 'leaks: no shelter from rain'}</span></div>
      <div class="card-desc">Made of: ${what || 'leaves'}. A thatched roof wears out: sun, rain and insects break the leaves down. The tighter and tougher the material, the longer it lasts:</div>
      <ul class="card-desc" style="margin:4px 0 6px 16px;">${kinds}</ul>
      <div class="row"><button class="btn ${tight ? '' : 'btn-gold'}" onclick="PS.ui.structAction('rethatch',${bIdx})">🛖 Re-thatch the roof (4× thatch, 45 min)</button></div></div>`;
  }

  /** Display name of a built structure (with its emoji when asked). */
  function structName(b, withIcon) {
    const N = {
      campfire: b.tier >= 2 ? ['🔥', 'Stone Fire Pit (banks embers)'] : ['🔥', 'Campfire'],
      shelter: b.tier >= 2 ? ['🏡', 'Timber & Clay Hut'] : ['⛺', 'Lean-To of Branches & Banana Leaves'], fire_cover: b.tier >= 2 ? ['🍲', 'Kitchen Hut'] : ['☂️', 'Rain Cover over the Fire'],
      garden: b.pit ? ['🕳️', 'Planting Pit'] : ['🌱', 'Tilled Garden Bed'], rain_collector: ['🌧️', 'Bamboo Rainwater Collector'],
      compost: ['🍂', 'Compost Heap'], oven: ['🍞', 'Clay Bread Oven'],
      storage: ['📦', 'Elevated Food Storage Rack'], drying_rack: ['🥩', 'Drying & Smoking Rack'], well: ['🪣', 'Dug Well'], raft: ['🛶', b.logs ? 'Log Raft' : 'Bamboo Raft'],
      canoe: [['🪵', 'Log for a Dugout'], ['🪵', 'Log for a Dugout (one third hollowed)'], ['🪵', 'Log for a Dugout (two thirds hollowed)'], ['🛶', 'Dugout Canoe'], ['🛶', 'Outrigger Canoe'], ['⛵', 'Sailing Canoe']][b.stage || 0],
      fish_trap: ['🐟', 'Woven Fish Trap'], rodent_snare: ['🪤', 'Rodent Snare'], pest_border: ['🌼', 'Companion Pest Border']
    };
    let n = N[b.type];
    if (b.type === 'site') { const sp = PS.DATA.STRUCTURES.find(x => x.type === b.siteType); n = ['🚧', `Building site: ${sp ? sp.name : b.siteType}`]; }
    if (!n) n = ['', b.type.replace(/_/g, ' ')];
    return withIcon && n[0] ? `${n[0]} ${n[1]}` : n[1];
  }

  function openStructurePanel(bIdx) {
    const s = PS.state.get(), b = s.built[bIdx]; if (!b) return;
    document.getElementById('structTitle').textContent = structName(b, true);
    let html = '';

    if (b.type === 'site') { const sp = PS.DATA.STRUCTURES.find(x => x.type === b.siteType); document.getElementById('structTitle').textContent = `🚧 Building site: ${sp ? sp.name : b.siteType}`; html = sitePanel(b, bIdx); }
    else if (b.type === 'raft' || b.type === 'canoe') html = PS.story.boatPanel(b, bIdx);
    else if (b.type === 'campfire') {
      const diff = PS.state.getDiffConfig(), sheltered = PS.state.isFireSheltered();
      html = `<div class="card" style="margin-bottom:10px;"><div class="card-title"><span>Fire Status (${sheltered ? '⛱️ Sheltered from Rain' : '☁️ Exposed to Rain'})</span><span class="tag ${s.fire.lit ? 'tag-good' : 'tag-gold'}">${s.fire.lit ? `🔥 Burning (${s.fire.hoursLeft.toFixed(1)}h)` : (s.fire.embersHours > 0 ? `🟠 Banked Embers (${s.fire.embersHours.toFixed(1)}h)` : 'Cold')}</span></div>
      <div class="card-desc">Smoke lowers mosquitoes (-28%). ${b.tier >= 2 ? 'Stone Fire Pit banks hot embers for 18h.' : 'Upgrade with 4 Black Basalt (beaches, lava field on the seaward side of the volcano) to bank embers.'}</div>
      <div class="row" style="margin-top:7px;">
        ${s.fire.lit ? `<button class="btn btn-gold" onclick="PS.ui.structAction('stoke',${bIdx})">🪵 Add Driftwood (+5h)</button>` : `
          ${s.fire.embersHours > 0 ? `<button class="btn btn-active" onclick="PS.ui.structAction('lightEmbers',${bIdx})">🟠 Relight Embers (0% Fuel)</button>` : ''}
          <button class="btn btn-gold" onclick="PS.ui.structAction('lightLighter',${bIdx})">🔥 Strike Lighter (-${diff.lighterCost}% Gas)</button>
          ${PS.state.countItem('flint', 'pack') > 0 ? `<button class="btn" onclick="PS.ui.structAction('lightFlint',${bIdx})">✨ Strike Chalcedony on Knife (12m)</button>` : ''}
          ${PS.state.countItem('flint', 'pack') > 0 ? '' : '<span class="card-desc">No chalcedony in the pack. Other ways: the lighter, or a branch lit at a volcano vent (hold it, press E at the fire).</span>'}`}
        ${b.tier < 2 ? `<button class="btn" onclick="PS.ui.structAction('upgrade',${bIdx})">🪨 ${b.basaltLaid ? `Lay more Black Basalt (${b.basaltLaid}/4 laid)` : 'Upgrade to Basalt Fire Pit (4 Black Basalt, one at a time is fine)'}</button>` : ''}
      </div></div>${coverOffer(b, bIdx)}<button class="btn btn-active" onclick="PS.ui.closeModal('structModal');PS.ui.openModal('invModal','cook')">🍳 Open Cooking &amp; Water Boiling</button>` +
        ((s.minuteOfDay >= 1080 || s.minuteOfDay < 300) && s.fire.lit && PS.notebook.wordCount() >= 4 ? `<div class="card" style="margin-top:10px;"><div class="card-title"><span>🌙 Evening at the fire</span>${PS.notebook.dueCount() ? `<span class="tag tag-gold">${PS.notebook.dueCount()} words due</span>` : ''}</div><div class="card-desc">Optional: go over the words in your Field Notebook while the fire crackles (15 min, calms the mind).</div><button class="btn btn-gold" style="margin-top:6px;" onclick="PS.ui.closeModal('structModal');PS.notebook.startReview(6,true)">📖 Review words</button></div>` : '');
    } else if (b.type === 'fire_cover') {
      const kitchen = (b.tier || 1) >= 2, fire = s.built.find(x => x.type === 'campfire' && Math.hypot(x.x - b.x, x.z - b.z) <= 1.6);
      html = roofCard(b, bIdx) + `<div class="card"><div class="card-title"><span>${kitchen ? '🍲 Kitchen Hut (kaz kwizin)' : '☂️ Rain Cover over the Fire'}</span><span class="tag ${fire ? 'tag-good' : 'tag-warn'}">${fire ? 'over your fire' : 'no fire place under it'}</span></div>
        <div class="card-desc">The roof is 2.4 m above the fire: high enough that the flames cannot reach the thatch, and the smoke escapes under the eaves. While the roof is tight, rain cannot put out the fire or soak the embers.${kitchen ? ' The woven half-walls break the wind: the wood burns 20% longer and the roof wears half as fast.' : ''}</div></div>
        ${kitchen ? '' : `<div class="card" style="margin-top:10px;"><div class="card-title"><span>🍲 Make it a kitchen hut (kaz kwizin)</span><span class="tag">90m</span></div><div class="card-desc">On the islands the kitchen was a separate hut, away from the house where people slept, so that a cooking fire could never set the home alight. Woven mat walls on the windward sides, a bench and a shelf for the pots.</div>
          <div class="cost-row" style="margin-top:6px;">${costChips({ woven_mat: 3, firewood: 2, cordage: 2 })}</div><button class="btn btn-gold" onclick="PS.ui.structAction('kitchen',${bIdx})">🍲 Build the kitchen hut</button></div>`}`;
    } else if (b.type === 'shelter') {
      html = roofCard(b, bIdx) + `<div class="card"><div class="card-title"><span>Shelter Tier ${b.tier}</span><span class="tag tag-good">${b.tier >= 2 ? 'Full Storm/Sun Shield & Best Sleep' : 'Shade & Rest Bonus'}</span></div>
      <div class="card-desc">Protects you against rainstorm chill and midday sun and gives better rest; attracts helpful Camp Geckos. It does not keep rain off your fire: never light a fire under this low leaf roof. Build a Rain Cover over the Fire instead.</div>
      <div class="row" style="margin-top:7px;"><button class="btn btn-active" onclick="PS.ui.lieDownAt(${bIdx})">🛌 Lie down ${b.tier >= 2 ? 'in the hut' : 'under the Lean-To'}</button>
      </div></div>${b.tier >= 2 ? (b.bed ? '<div class="card" style="margin-top:10px;"><div class="card-title"><span>🛏️ Bamboo bed</span><span class="tag tag-good">Built</span></div><div class="card-desc">A frame of bamboo lashed with cordage, a thick layer of leaves on top: off the damp floor, you sleep deeper.</div></div>'
        : `<div class="card" style="margin-top:10px;"><div class="card-title"><span>🛏️ Build a bamboo bed</span><span class="tag">60m</span></div><div class="card-desc">A raised frame of bamboo canes lashed with cordage, padded with leaves (palm, banana or green leaves). Off the damp floor you sleep deeper.</div>
          <div class="cost-row" style="margin-top:6px;">${costChips({ bamboo: 4, cordage: 1 })} + 4× leaves</div><button class="btn btn-gold" onclick="PS.ui.structAction('bed',${bIdx})">🛏️ Build the Bed</button></div>`) : ''}${b.tier >= 2 ? (b.plastered ? '<div class="card" style="margin-top:10px;"><div class="card-title"><span>🧱 Walls plastered with clay</span><span class="tag tag-good">Sealed</span></div><div class="card-desc">Smooth clay seals the gaps: deeper sleep and half the mosquito bites at night.</div></div>'
        : `<div class="card" style="margin-top:10px;"><div class="card-title"><span>🧱 Plaster the walls with clay</span><span class="tag">90m</span></div><div class="card-desc">Clay mixed with water and smoothed over the walls seals the gaps: deeper sleep and half the mosquito bites at night.</div>
          <div class="cost-row" style="margin-top:6px;">${costChips({ clay: 4, raw_water: 1 })}</div><button class="btn btn-gold" onclick="PS.ui.structAction('plaster',${bIdx})">🧱 Plaster Walls</button></div>`) : ''}${b.tier < 2 ? '<div class="card-desc" style="margin-top:8px;">A proper hut is built on its own site, anywhere on flat ground: Homestead (H) → Build → Timber &amp; Clay Hut.</div>' : ''}`;
    } else if (b.type === 'garden') {
      const fert = Math.round(b.fertility || 80), moist = Math.round(b.moisture || 0);
      const compostBtn = (PS.state.countItem('compost', 'pack') > 0 && fert < 100 ? `<button class="btn btn-gold" onclick="PS.ui.structAction('fertilize',${bIdx})">${ic('compost', 18)} Spread Compost (+30% soil, 10m)</button>` : '')
        + (PS.state.countItem('rich_compost', 'pack') > 0 && fert < 100 ? `<button class="btn btn-gold" onclick="PS.ui.structAction('fertilizeRich',${bIdx})">${ic('rich_compost', 18)} Spread Latrine Compost (+45% soil, 10m)</button>` : '');
      const nearStream = PS.sim.isGardenNearStream(b), bedBiome = PS.world.getBiomeAt(b.x, b.z);
      if (b.plantId) {
        const p = PS.DATA.PLANTS[b.plantId], micro = p.preferredBiomes && p.preferredBiomes.includes(bedBiome);
        const stageTxt = b.ready ? '🌾 Stage 3: Fruiting (Ready!)' : (b.growth >= 45 || b.established ? `🌿 Stage 2: Growing (${Math.round(b.growth)}%)` : `🌱 Stage 1: Seedling (${Math.round(b.growth)}%)`);
        html = `<div class="card"><div class="card-title"><span class="ic-name">${ic(p.id, 24)} ${p.name} (${p.lifecycle})</span><span class="tag ${b.ready ? 'tag-good' : 'tag-gold'}">${stageTxt}</span></div>
        <div class="card-desc">Soil Moisture: <strong>${moist}%</strong> • Soil Fertility: <strong>${fert}%</strong>${fert < 50 ? ' <span class="tag tag-warn">Tired soil: spread compost</span>' : ''} • Biome: <strong>${bedBiome}</strong> ${micro ? '<span class="tag tag-good">+20% microclimate match</span>' : ''}</div>
        <div class="row" style="margin-top:8px;">
          ${compostBtn}
          ${b.ready ? `<button class="btn btn-active" onclick="PS.ui.structAction('harvest',${bIdx})">🌾 Harvest (3–5× Yield, 20m)</button>` : ''}
          ${s.weather === 'Tropical Rainstorm' ? '<span class="tag tag-good">🌧️ It is raining: the rain waters the bed, no need to water</span>' : (b.moisture || 0) >= 80 ? '<span class="tag tag-good">💧 The soil is wet enough</span>' : `<button class="btn btn-gold" onclick="PS.ui.structAction('water',${bIdx})">💧 Water Bed (${nearStream ? 'Free via Stream' : '1× Water'}, 15m)</button>`}
          ${p.lifecycle === 'perennial' ? `<button class="btn btn-coral btn-sm" onclick="PS.ui.structAction('clearBed',${bIdx})">Clear Perennial</button>` : ''}
        </div></div>`;
      } else {
        const want = b.pit ? 'pit' : 'bed';
        const plantable = Object.values(PS.DATA.PLANTS).filter(p => p.plantIn === want && PS.state.canPlant(p.id) && PS.state.countItem(p.id, 'pack') > 0);
        html = `<div class="card"><div class="card-title"><span>${b.pit ? 'Empty Planting Pit' : 'Empty Tilled Garden Bed'} (${bedBiome})</span><span class="tag">💧${moist}% • Soil ${fert}%</span></div>
        <div class="card-desc">${b.pit ? '<strong>For trees, shrubs &amp; bamboo:</strong> coconut (a sprouting nut), banana (a sucker), papaya, mango, breadfruit, citrus, hibiscus cuttings…' : '<strong>For root crops, herbs, vines &amp; grasses:</strong> sweet potato, cassava, taro, pineapple, peanuts, rice, ginger, chili…'}<br><strong>How to plant:</strong> Backpack (B) → <strong>🌱 Take in hand</strong> on a mastered plant, aim here and press <strong>E</strong>. <strong>Winged Bean</strong> &amp; <strong>Peanuts</strong> restore +35% soil nitrogen; other crops tire the soil, compost restores it.</div>
        <div class="row" style="margin-top:8px;">${compostBtn}
          ${plantable.length ? `<span class="card-desc">Ready to plant from your Backpack:</span> ` + plantable.map(p => `<button class="btn btn-sm" onclick="PS.ui.holdSeed('${p.id}')" title="Take in hand">${ic(p.id, 18)} ${p.name}${p.preferredBiomes && p.preferredBiomes.includes(bedBiome) ? ' ★' : ''}</button>`).join('') : '<span class="tag tag-warn">To plant a species: identify it ([I] + key), harvest it once in the wild, and carry 1× in the Backpack.</span>'}
        </div></div>`;
      }
    } else if (b.type === 'well') {
      const amt = Math.floor(b.storedWater || 0), brackish = PS.world.isNearSea(b.x, b.z, 25);
      html = `<div class="card"><div class="card-title"><span>${brackish ? 'Brackish well (too near the sea)' : 'Fresh groundwater'}</span><span class="tag ${brackish ? 'tag-warn' : 'tag-good'}">${amt} / 10 buckets</span></div>
      <div class="card-desc">Rain soaks into the sand and floats as a fresh lens on the heavier sea water beneath the island. The sand filters it: safer than stream water, but boil it to be sure. It refills ${PS.sim.getSeason().wet ? 'quickly in the wet season' : 'slowly in the dry season'}.${brackish ? ' This one is too close to the sea: the water tastes of salt.' : ''}</div>
      <div class="row" style="margin-top:8px;"><button class="btn btn-active" ${amt < 1 ? 'disabled' : ''} onclick="PS.ui.structAction('wellDrink',${bIdx})">💧 Drink (10 min)</button><button class="btn" ${amt < 1 || PS.input.waterRoom() < 1 ? 'disabled' : ''} onclick="PS.ui.structAction('wellFill',${bIdx})">${ic('raw_water', 18)} Fill your containers (${Math.min(Math.floor(amt), PS.input.waterRoom())}×: coconut shell, canteen, bottle)</button></div></div>`;
    } else if (b.type === 'rain_collector') {
      const amt = Math.floor(b.storedWater || 0);
      const safe = b.covered || PS.state.getDiffConfig().id === 'easy';
      html = `<div class="card"><div class="card-title"><span>Rainwater barrel ${b.covered ? '(covered)' : '(open)'}</span><span class="tag ${safe ? 'tag-good' : 'tag-warn'}">${amt} / 6 portions</span></div>
      <div class="card-desc">Rain is clean when it falls; what runs off the leaves and stands in an open barrel is not, and mosquitoes lay their eggs in it within days. ${b.covered ? 'The barrel is covered with a woven mat: the water stays clean and no mosquitoes breed in it.' : 'Cover it with a woven mat: until then it raises mosquitoes around the camp' + (PS.state.getDiffConfig().id === 'easy' ? '.' : ' and its water must be boiled.')} You need containers to take water (canteen, bottle, coconut shells).</div>
      <div class="row" style="margin-top:8px;"><button class="btn btn-active" ${amt < 1 ? 'disabled' : ''} onclick="PS.ui.structAction('collectRain',${bIdx})">${ic(safe ? 'clean_water' : 'raw_water', 18)} Take the water</button>
      ${b.covered ? '' : `<button class="btn" onclick="PS.ui.structAction('coverBarrel',${bIdx})">${ic('woven_mat', 18)} Cover the barrel (1× woven mat)</button>`}</div></div>`;
    } else if (b.type === 'storage') {
      html = `<div class="card"><div class="card-title"><span>Elevated Food Storage Rack</span><span class="tag tag-good">${s.storageInv.length} Stacks Protected</span></div>
      <div class="card-desc">Transfer heavy materials and perishable rations here to stay under your ${PS.state.getMaxCarry()} kg carry limit, cut spoilage by 45%, and stop crab &amp; rodent raids.</div>
      <div class="row" style="margin-top:8px;"><button class="btn btn-active" onclick="PS.ui.closeModal('structModal');PS.ui.openModal('invModal','storage')">📦 Open Storage Transfer</button></div></div>`;
    } else if (b.type === 'drying_rack') {
      if (b.dryingItem) {
        const done = b.dryingHours <= 0;
        html = `<div class="card"><div class="card-title"><span class="ic-name">${ic(b.dryingItem, 24)} Preserving: ${PS.state.getItemDef(b.dryingItem).name}</span><span class="tag ${done ? 'tag-good' : 'tag-gold'}">${done ? '✅ Ready' : `${b.dryingHours.toFixed(1)}h left`}</span></div>
        <div class="card-desc">Removes moisture so rations weigh less and last 28–38 days without spoiling.</div>
        <div class="row" style="margin-top:8px;"><button class="btn btn-active" ${!done ? 'disabled' : ''} onclick="PS.ui.structAction('collectDried',${bIdx})">Collect Preserved Food</button></div></div>`;
      } else {
        const opts = [
          { inId: 'raw_fish', outId: 'smoked_fish', label: 'Smoke Fish (6.5h)' },
          { inId: 'raw_rodent', outId: 'smoked_meat', label: 'Smoke Game Jerky (6h)' },
          { inId: 'banana', outId: 'dried_fruit', label: 'Sun-Dry 2 Bananas (6h)' },
          { inId: 'mango', outId: 'dried_fruit', label: 'Sun-Dry Mango Leather (6h)' }
        ];
        html = `<div class="card"><div class="card-title"><span>Drying &amp; Smoking Rack</span><span class="tag">Empty</span></div>
        <div class="card-desc">Preserve fish, meat, or fruit for lightweight long-term rations. Carrying Sea Salt speeds curing.</div>
        <div class="row" style="margin-top:8px;">${opts.map(o => `<button class="btn btn-sm ${PS.state.countItem(o.inId, 'pack') > 0 ? 'btn-gold' : ''}" ${PS.state.countItem(o.inId, 'pack') < 1 ? 'disabled' : ''} onclick="PS.ui.startDrying(${bIdx},'${o.inId}','${o.outId}')">${ic(o.inId, 18)} ${o.label}</button>`).join('')}</div></div>`;
      }
    } else if (b.type === 'fish_trap' || b.type === 'rodent_snare') {
      const ready = b.catchReady || 0, lbl = b.type === 'fish_trap' ? 'Reef Fish' : 'Small Game';
      html = `<div class="card"><div class="card-title"><span>Passive trap</span><span class="tag ${ready > 0 ? 'tag-good' : 'tag-gold'}">${ready > 0 ? `${ready} Caught.` : 'Waiting...'}</span></div>
      <div class="card-desc">Works passively while you explore, farm, or sleep — zero repetitive clicking.</div>
      <div class="row" style="margin-top:8px;"><button class="btn btn-active" ${ready < 1 ? 'disabled' : ''} onclick="PS.ui.structAction('collectTrap',${bIdx})">${ic(b.type === 'fish_trap' ? 'raw_fish' : 'raw_rodent', 18)} Collect ${ready}× ${lbl}</button></div></div>`;
    } else if (b.type === 'compost') {
      const units = b.compostUnits || 0, ripening = b.compostDays > 0, scraps = compostScraps(), L = b.latrine, full = L && L.batches >= 4 && !ripening && !b.compostReady;
      const today = Math.floor(PS.state.getCurrentTotalDays ? PS.state.getCurrentTotalDays() : s.day), outId = b.richReady ? 'rich_compost' : 'compost';
      html = `<div class="card"><div class="card-title"><span>${L ? 'Compost Latrine' : 'Compost Heap'}</span><span class="tag ${b.compostReady ? 'tag-good' : 'tag-gold'}">${b.compostReady ? `${b.compostReady}× ${PS.state.itemName(outId)}` : full ? 'Pit full' : ripening ? `Ripening: ${b.compostDays.toFixed(1)} days left` : `${units}/4 loads`}</span></div>
      <div class="card-desc">${L ? `A pit with a seat and a leaf screen beside the heap. Cover every use with leaves, ash or palm fronds: 4 loads of cover start a batch, which ripens in <strong>7 days</strong> into 2× Ripe Latrine Compost (+45% soil). <strong>Never turn it or touch it with your hands</strong>: human waste carries worm eggs and germs. Batches in this pit: <strong>${L.batches}/4</strong> (about 28 days); then the pit is full and must be filled in and a new one dug elsewhere.` : 'Peels, leaves, spare plants and palm fronds rot down into dark crumbly compost. 4 loads start a batch; it ripens in about 3 days (rain speeds it a little). Turning the heap once a day airs it and saves ¾ day.'}</div>
      <div class="row" style="margin-top:8px;">
        ${b.compostReady ? `<button class="btn btn-active" onclick="PS.ui.structAction('compostTake',${bIdx})">${ic(outId, 18)} Take ${b.compostReady}× ${PS.state.itemName(outId)}</button>` : ''}
        ${full ? `<button class="btn btn-gold" onclick="PS.ui.structAction('latrineClose',${bIdx})">🕳️ Fill in the full pit and dig a new one elsewhere (90m)</button>` : ''}
        ${!full && !ripening && units < 4 ? (scraps.length ? scraps.slice(0, 8).map(id => `<button class="btn btn-sm" onclick="PS.ui.structAction('compostAdd:${id}',${bIdx})">${ic(id, 18)} ${L ? 'Cover with' : 'Add'} ${PS.state.itemName(id)}</button>`).join('') : '<span class="card-desc">Carry plant scraps or palm fronds to add.</span>') : ''}
        ${ripening && !L ? `<button class="btn btn-gold" ${b.lastTurned === today ? 'disabled' : ''} onclick="PS.ui.structAction('compostTurn',${bIdx})">🔄 Turn the Heap (20m)${b.lastTurned === today ? ' • done today' : ''}</button>` : ''}
      </div></div>${L ? '' : `<div class="card" style="margin-top:10px;"><div class="card-title"><span>🚽 Upgrade: Compost Latrine</span><span class="tag">2× Dry Wood, 2× ${PS.state.itemName('palm_fronds')}</span></div>
      <div class="card-desc">Dig a pit beside the heap, lay a seat of poles over it and screen it with leaves. Waste and cover ripen 7 days into richer compost (+45% soil). It must never be turned by hand. One pit takes 4 batches (about 28 days), then it is filled in and a new one dug elsewhere. Keep it downhill and well away from the stream and the well.</div>
      <div class="row" style="margin-top:8px;"><button class="btn" onclick="PS.ui.structAction('latrineBuild',${bIdx})">🚽 Dig the Latrine (60m)</button></div></div>`}`;
    } else if (b.type === 'oven') {
      html = `<div class="card"><div class="card-title"><span>Clay Bread Oven</span><span class="tag tag-good">Ready to bake</span></div>
      <div class="card-desc">Fire it with 1 Dry Wood per bake. Cassava Flatbread = Cassava Flour + Purified Water + Sea Salt. Flour: grate cassava (Spiny Root Grater), soak, squeeze and toast it at the campfire.</div>
      <div class="row" style="margin-top:8px;"><button class="btn btn-active" onclick="PS.ui.closeModal('structModal');PS.ui.openModal('invModal','cook')">🍞 Open Cooking</button></div></div>`;
    } else if (b.type === 'pest_border') {
      html = `<div class="card"><div class="card-title"><span>Living Companion Pest Border</span><span class="tag tag-good">Active ecological shield</span></div><div class="card-desc">Lemongrass (-24% mosquitoes), Marigold (-35% crop insects), and Chili (-16% raiders) protect your homestead organically.</div></div>`;
    }
    document.getElementById('structBody').innerHTML = html;
    openModal('structModal');
  }

  /** Target-card lines for a tree, palm or shrub that can be felled (key L): hint while standing, action once felled. */
  function fellLine(d, s) {
    const fi = PS.DATA.FELL_INFO[d.id]; if (!fi) return null;
    const fs = PS.world.getFelledState(d.nodeId);
    if (!fs) return { hint: s.gear.axe ? ` • L: Fell with the axe (${fi.fell}m)` : ' • L: fell (needs Basalt Axe)' };
    if (fs === 'stump') { const sp = PS.world.getStumpSprout(d.nodeId, d.id); return { action: !sp ? 'Dead stump • it will not sprout again' : sp.leafy ? `Stump with leafy shoots • E: cut ${PS.state.getDisplayName(fi.sproutLeaf)} (10m)` : `Stump • leafy shoots in ~${sp.days.toFixed(1)}d (no fruit ever again)` }; }
    const leaves = fs === 'down' || fs === 'nobranches', branches = fi.fw > 0 && (fs === 'down' || fs === 'noleaves');
    return { action: `🪵 Felled • L ${[leaves && `+ knife: strip leaves (${fi.leafMins}m)`, branches && `+ axe or machete: cut branches (${fi.branchMins}m)`, PS.input.canDragLog(d) && `E: drag a log away (${PS.input.trunkLogs(d)} left)`, PS.input.trunkLogs(d) > 0 && `T: chop the trunk into ${fi.greenFuel ? 'firewood' : 'Wet Wood'} (${PS.input.CHOP_MINS}m, axe)`].filter(Boolean).join(' • ')}` };
  }

  /** Plant matter in the pack that can go on the compost heap (palm leaves, green leaves, any plant item). */
  function compostScraps() {
    return PS.state.get().inventory.filter(i => i.qty > 0 && (i.id === 'palm_fronds' || i.id === 'green_leaves' || PS.DATA.PLANTS[i.id])).map(i => i.id).filter((v, i, a) => a.indexOf(v) === i);
  }

  function structAction(act, bIdx) {
    const s = PS.state.get(), b = s.built[bIdx]; if (!b) return;
    if (['hollow', 'hew', 'outrigger', 'sail', 'cross', 'voyage', 'toShip'].includes(act)) { PS.story.boatAction(act, bIdx); return; }
    if (act === 'wellDrink' || act === 'wellFill') {
      if ((b.storedWater || 0) < 1) return;
      const brackish = PS.world.isNearSea(b.x, b.z, 25);
      if (act === 'wellFill') {   // any container takes well water: coconut shell bowls, the canteen, bottles
        const n = Math.min(Math.floor(b.storedWater), PS.input.waterRoom());
        if (n < 1) { snd('deny'); showToast('🥥 Nothing free to carry water in: a coconut shell bowl, the bamboo canteen or a bottle.', 'coconut_shell'); return; }
        b.storedWater -= n; PS.state.addItem('raw_water', n, 0, 'pack'); PS.sim.advanceMinutes(5 + n * 2, { exertion: 0.1 }); snd('splash'); showToast(`Filled ${n}× water from the well. Boil it at the fire to be safe.`, 'raw_water');
      }
      else {
        b.storedWater -= 1; PS.sim.advanceMinutes(10, { exertion: 0.08 }); snd('splash');
        s.vitals.water = Math.min(100, s.vitals.water + (brackish ? 12 : 30));
        if (brackish) s.vitals.morale = Math.max(0, s.vitals.morale - 2);
        if (Math.random() < PS.state.getDiffConfig().rawWaterRisk * 0.35) { s.ailments.giUpset = Math.min(100, s.ailments.giUpset + 35); showToast('⚠️ The well water upset your stomach. Boil it next time.'); }
        else showToast(brackish ? '💧 Salty, but wet (+12% hydration). Dig the next well further inland.' : '💧 Cool groundwater from the well (+30% hydration).');
      }
      PS.world.rebuildBuiltStructures(); PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act.indexOf('compostAdd:') === 0) {
      if (b.latrine && b.latrine.batches >= 4) { snd('deny'); showToast('🕳️ The latrine pit is full: fill it in and dig a new one first.'); return; }
      const id = act.slice(11);
      if (!PS.state.removeItem(id, 1, 'pack').ok) { snd('deny'); return; }
      b.compostUnits = (b.compostUnits || 0) + 1; PS.sim.advanceMinutes(5, { exertion: 0.08 }); snd('collect');
      if (b.compostUnits >= 4) { b.compostDays = b.latrine ? 7 : 3; showToast(b.latrine ? '🚽 The batch is covered: it ripens in 7 days. Do not turn it by hand.' : '🍂 The heap is full: compost ripens in about 3 days. Turn it daily to speed it up.', 'compost'); }
      else showToast(`🍂 Added ${PS.state.itemName(id)} to the heap (${b.compostUnits}/4).`, id);
      PS.world.rebuildBuiltStructures(); PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'compostTurn') {
      const today = Math.floor(PS.state.getCurrentTotalDays ? PS.state.getCurrentTotalDays() : s.day);
      if (!(b.compostDays > 0) || b.lastTurned === today || b.latrine) return;
      b.lastTurned = today; b.compostDays = Math.max(0.05, b.compostDays - 0.75);
      PS.sim.advanceMinutes(20, { exertion: 0.3 }); snd('chop'); showToast(`🔄 Turned the heap: ${b.compostDays.toFixed(1)} days left.`, 'compost');
      PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'compostTake') {
      if (!b.compostReady) return;
      const outId = b.richReady ? 'rich_compost' : 'compost';
      PS.state.addItem(outId, b.compostReady, 0, 'pack'); showToast(`${b.compostReady}× ${PS.state.itemName(outId)} taken. Spread it on a bed or pit (+${b.richReady ? 45 : 30}% soil).`, outId);
      if (b.richReady && b.latrine) { b.latrine.batches = (b.latrine.batches || 0) + 1; if (b.latrine.batches >= 4) showToast('🕳️ The latrine pit is full after 4 batches: fill it in and dig a new one elsewhere (Compost panel).'); }
      b.compostReady = 0; b.richReady = false; PS.sim.advanceMinutes(10, { exertion: 0.2 }); snd('collect');
      PS.world.rebuildBuiltStructures(); PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'latrineBuild') {
      if (b.type !== 'compost' || b.latrine) return;
      if (PS.state.countItem('firewood', 'pack') < 2 || PS.state.countItem('palm_fronds', 'pack') < 2) { snd('deny'); showToast(`🚽 The latrine needs 2× Dry Wood and 2× ${PS.state.itemName('palm_fronds')} in the Backpack.`, 'firewood'); return; }
      PS.state.removeItem('firewood', 2, 'pack'); PS.state.removeItem('palm_fronds', 2, 'pack');
      PS.sim.advanceMinutes(60, { exertion: 0.45 }); b.latrine = { batches: 0 }; snd('chop');
      showToast('🚽 Latrine dug beside the compost heap. Cover every use with leaves or ash; a full batch ripens in 7 days. Never turn it by hand.');
      PS.world.rebuildBuiltStructures(); PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'latrineClose') {
      if (!b.latrine || b.latrine.batches < 4) return;
      PS.sim.advanceMinutes(90, { exertion: 0.5 }); b.latrine = { batches: 0 }; b.compostUnits = 0; snd('chop');
      showToast('🕳️ You filled the full pit with soil and dug a new one a few metres away. The latrine is ready again for 4 batches (about 28 days).');
      PS.world.rebuildBuiltStructures(); PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'fertilize' || act === 'fertilizeRich') {
      const rich = act === 'fertilizeRich';
      if (!PS.state.removeItem(rich ? 'rich_compost' : 'compost', 1, 'pack').ok) { snd('deny'); return; }
      b.fertility = Math.min(100, (b.fertility || 80) + (rich ? 45 : 30)); PS.sim.advanceMinutes(10, { exertion: 0.18 }); snd('collect');
      showToast(`🌱 Spread compost: soil fertility ${Math.round(b.fertility)}%.`, 'compost');
      PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'reroofHut') {
      if (b.type !== 'shelter' || (b.tier || 1) < 2) return;
      if (PS.state.countUsable('bamboo', 'pack') < 6 || PS.state.countItem('cordage', 'pack') < 2) { snd('deny'); showToast('A new roof needs 6× Bamboo (or Rattan) and 2× Cordage in the Backpack.', 'bamboo'); return; }
      PS.state.removeUsable('bamboo', 6, 'pack'); PS.state.removeItem('cordage', 2, 'pack'); PS.sim.advanceMinutes(90, { exertion: 0.4 });
      b.roofDay = PS.state.getCurrentTotalDays(); delete b.roofLeakSaid;
      snd('build'); showToast(`🎋 New bamboo roof: good for about ${b.roofLife} days.`); PS.state.saveGame(); PS.world.rebuildBuiltStructures(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'kitchen') {
      if (b.type !== 'fire_cover' || (b.tier || 1) >= 2) return;
      const cost = { woven_mat: 3, firewood: 2, cordage: 2 };
      const miss = Object.entries(cost).find(([k, v]) => PS.state.countItem(k, 'pack') < v);
      if (miss) { snd('deny'); showToast(`The kitchen hut needs ${miss[1]}× ${PS.state.itemName(miss[0])} in the Backpack (woven mats: Craft → Woven Leaf Mat).`, miss[0]); return; }
      Object.entries(cost).forEach(([k, v]) => PS.state.removeItem(k, v, 'pack'));
      PS.sim.advanceMinutes(90, { exertion: 0.35 }); b.tier = 2;
      snd('build'); showToast('🍲 The kitchen hut is ready: the fire stays dry, burns longer, and the roof lasts twice as long.'); PS.state.saveGame(); PS.world.rebuildBuiltStructures(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'rethatch') {   // a new roof: four bundles of thatch, the most durable you carry first
      if (!((b.type === 'shelter' && (b.tier || 1) < 2) || b.type === 'fire_cover')) return;
      const T = PS.DATA.BIOME.THATCH;
      if (PS.state.countUsable(T.item, 'pack') < 4) { snd('deny'); showToast('A new roof needs 4× thatch in the Backpack: loose leaves, woven mats, thatch grass, pandanus or fan palm leaves.', T.item); return; }
      const mix = {}; let need = 4;
      PS.DATA.THATCH_ORDER.forEach(id => { const k = Math.min(need, PS.state.countItem(id, 'pack')); if (k > 0) { PS.state.removeItem(id, k, 'pack'); need -= k; mix[id] = k; } });
      PS.sim.advanceMinutes(45, { exertion: 0.3 });
      b.roofMix = mix; b.roofDay = PS.state.getCurrentTotalDays(); b.roofLife = PS.DATA.roofLife(mix) || 26; delete b.roofLeakSaid;
      snd('build'); showToast(`🛖 New roof: it should keep the rain out for about ${b.roofLife} days.`); PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'bed') {
      if (b.type !== 'shelter' || b.tier < 2 || b.bed) return;
      const leaves = PS.state.countItem('palm_fronds', 'pack') + PS.state.countItem('green_leaves', 'pack');
      if (PS.state.countUsable('bamboo', 'pack') < 4 || PS.state.countItem('cordage', 'pack') < 1 || leaves < 4) { snd('deny'); showToast('The bed needs 4× Bamboo (or Rattan), 1× Cordage and 4× leaves (palm, banana or green) in the Backpack.', 'bamboo'); return; }
      PS.state.removeUsable('bamboo', 4, 'pack'); PS.state.removeItem('cordage', 1, 'pack');
      let need = 4; ['green_leaves', 'palm_fronds'].forEach(id => { const k = Math.min(need, PS.state.countItem(id, 'pack')); if (k) { PS.state.removeItem(id, k, 'pack'); need -= k; } });
      b.bed = true; PS.sim.advanceMinutes(60, { exertion: 0.3 }); PS.audio.play('build'); PS.world.rebuildBuiltStructures();
      showToast('🛏️ Bamboo bed built: deeper sleep in the hut.'); PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'plaster') {
      if (b.type !== 'shelter' || b.tier < 2 || b.plastered) return;
      const water = PS.state.countItem('raw_water', 'pack') ? 'raw_water' : (PS.state.countItem('clean_water', 'pack') ? 'clean_water' : null);
      if (PS.state.countItem('clay', 'pack') < 4 || !water) { snd('deny'); showToast('Plastering needs 4× Clay and 1× Water in the Backpack.', 'clay'); return; }
      const phys = PS.sim.getPhysiologyMods(); if (!phys.canDoHeavyWork) { snd('deny'); showToast(`⚠️ ${phys.heavyWorkReason}`); return; }
      PS.state.removeItem('clay', 4, 'pack'); PS.state.removeItem(water, 1, 'pack'); b.plastered = true;
      PS.sim.advanceMinutes(90, { exertion: 0.4 }); PS.audio.play('build'); PS.world.rebuildBuiltStructures();
      showToast('🧱 Walls plastered with clay: deeper sleep, fewer mosquito bites.'); PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); return;
    }
    if (act === 'stoke') {
      if (!PS.state.removeItem('firewood', 1, 'pack').ok) { snd('deny'); showToast('Need 1× Dry Driftwood.', 'firewood'); return; }
      s.fire.hoursLeft = Math.min(20, s.fire.hoursLeft + 5); snd('chop'); showToast('🔥 Stoked fire (+5h).', 'firewood');
    } else if (act === 'lightEmbers' || act === 'lightLighter' || act === 'lightFlint') {
      const r = PS.sim.lightCampfire(bIdx, { lightEmbers: 'embers', lightFlint: 'flint' }[act] || 'lighter');
      if (!r.ok) snd('deny'); showToast(r.msg);
    } else if (act === 'coverFire') {
      const phys = PS.sim.getPhysiologyMods();
      if (!phys.canDoHeavyWork) { snd('deny'); showToast(`⚠️ ${phys.heavyWorkReason}`); return; }
      s.built.push({ id: Date.now(), type: 'site', siteType: 'fire_cover', delivered: {}, tier: 1, x: b.x, y: b.y, z: b.z, rotY: b.rotY || 0 });
      PS.sim.advanceMinutes(5, { exertion: 0.1 }); PS.audio.play('build'); PS.world.rebuildBuiltStructures(); PS.state.saveGame();
      PS.ui.updateHUD(); PS.ui.openStructurePanel(s.built.length - 1); return;
    } else if (act === 'upgrade') {
      if (b.type === 'campfire') {
        const laid = b.basaltLaid || 0, n = Math.min(4 - laid, PS.state.countItem('basalt', 'pack'));   // lay what you carry; the rest can come later
        if (n <= 0) { snd('deny'); showToast(`Need Black Basalt in the Backpack (${laid}/4 laid so far).`, 'basalt'); return; }
        PS.state.removeItem('basalt', n, 'pack'); b.basaltLaid = laid + n; PS.sim.advanceMinutes(10 * n, { exertion: 0.34 });
        if (b.basaltLaid >= 4) { b.tier = 2; delete b.basaltLaid; showToast('🪨 Upgraded to Basalt Fire Pit (banks embers 18h).'); }
        else showToast(`🪨 Laid ${n}× Black Basalt on the fire ring: ${b.basaltLaid}/4. Bring ${4 - b.basaltLaid} more to finish the Basalt Fire Pit.`, 'basalt');
      }
      PS.audio.play('build'); PS.world.rebuildBuiltStructures();
    } else if (act === 'water') { const r = PS.sim.waterGardenBed(bIdx); if (!r.ok) snd('deny'); showToast(r.msg); }
    else if (act === 'harvest') { const pid = b.plantId, r = PS.sim.harvestGardenBed(bIdx); if (!r.ok) snd('deny'); showToast(r.msg, r.ok ? pid : null); }
    else if (act === 'clearBed') { b.plantId = null; b.established = false; b.growth = 0; b.ready = false; snd('chop'); PS.world.rebuildBuiltStructures(); showToast('Cleared garden bed.'); }
    else if (act === 'collectRain') {
      const cap = (s.gear.canteen ? 2 : 0) + PS.state.countItem('bottle', 'pack') * 2 + PS.state.countItem('coconut_shell', 'pack'), held = ['raw_water', 'clean_water', 'seawater'].reduce((t, id) => t + PS.state.countItem(id, 'pack'), 0);
      const take = Math.min(Math.floor(b.storedWater || 0), cap - held); if (take < 1) { snd('deny'); showToast(cap ? 'Your containers are full.' : 'You have nothing to carry water in: keep a coconut shell after eating a coconut, or craft a canteen.', 'coconut_shell'); return; }
      const safe = b.covered || PS.state.getDiffConfig().id === 'easy', id = safe ? 'clean_water' : 'raw_water';
      b.storedWater -= take; PS.state.addItem(id, take, 0, 'pack'); PS.audio.play('splash'); PS.world.rebuildBuiltStructures();
      showToast(safe ? `Took ${take}× clean rainwater.` : `Took ${take}× water from the open barrel: boil it before drinking.`, id);
    } else if (act === 'coverBarrel') {
      if (PS.state.countItem('woven_mat', 'pack') < 1) { snd('deny'); showToast('You need 1× Woven Leaf Mat (Craft → Woven Leaf Mat).', 'woven_mat'); return; }
      PS.state.removeItem('woven_mat', 1, 'pack'); b.covered = true; PS.sim.advanceMinutes(10, { exertion: 0.05 }); snd('build');
      showToast('The barrel is covered: clean water, and no mosquitoes breed in it.', 'woven_mat');
    } else if (act === 'collectDried') {
      if (!b.dryingItem || b.dryingHours > 0) return;
      const out = b.dryingItem; b.dryingItem = null; b.dryingHours = 0;
      PS.state.addItem(out, 1, 0, 'pack'); PS.audio.play('discover'); PS.world.rebuildBuiltStructures();
      showToast(`Collected ${PS.state.getItemDef(out).name}!`, out);
    } else if (act === 'collectTrap') {
      if (!b.catchReady || b.catchReady < 1) return;
      const item = b.type === 'fish_trap' ? 'raw_fish' : 'raw_rodent', c = b.catchReady;
      PS.state.addItem(item, c, 0, 'pack'); b.catchReady = 0; PS.sim.advanceMinutes(15, { exertion: 0.10 }); PS.audio.play('collect');
      showToast(`Collected ${c}× ${PS.state.getItemDef(item).name}!`, item);
    }
    PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx);
  }

  /** Take one mastered plant from the Backpack into the hand (sowing is then E / Left-Click on an empty garden bed). */
  function holdSeed(plantId) {
    if (plantId === 'firewood') {
      if (PS.state.countItem('firewood', 'pack') < 1) { snd('deny'); return; }
      PS.state.dropTorch(); PS.state.setHeldSeed('firewood'); snd('equip'); closeAllModals(); updateHUD();
      showToast('✋ Branch in hand. Stand over a volcano vent (🌋 on the compass) and press E to light it. Q puts it away.', 'firewood'); return;
    }
    if (!PS.state.canPlant(plantId)) { snd('deny'); showToast(PS.state.isPlantMastered(plantId) ? 'Harvest it once in the wild first: then you know how it is propagated.' : 'Identify this plant first ([I] → field notes → identification key).', plantId); return; }
    if (PS.state.countItem(plantId, 'pack') < 1) { snd('deny'); return; }
    PS.state.setHeldSeed(plantId); snd('equip'); closeAllModals(); updateHUD();
    showToast(`🌱 In hand: ${PS.DATA.PLANTS[plantId].name}. Aim at an empty garden bed and press E. Q puts it away.`, plantId);
  }
  function putAwaySeed() {
    if (PS.state.getTorchMinutes() > 0) { PS.state.dropTorch(); snd('splash'); updateHUD(); setMiniLog('Put out the burning branch.'); return true; }
    if (!PS.state.getHeldSeed()) return false;
    PS.state.setHeldSeed(null); snd('equip'); updateHUD(); setMiniLog('Put it back into the Backpack.'); return true;
  }
  /** E over a vent: light the branch held in hand (burns 30 min; 15 min in open rain). */
  function lightBranchAtVent(vent) {
    const s = PS.state.get();
    if (PS.state.getTorchMinutes() > 0) { setMiniLog(`🔥 Your branch is already burning (${Math.ceil(PS.state.getTorchMinutes() - 0.05)} min left).`); return; }
    if (PS.state.getHeldSeed() !== 'firewood') {
      snd('deny'); setMiniLog(PS.state.countItem('firewood', 'pack') ? '🌋 Hot gases rise here. Take a branch in hand first: Backpack (B) → ✋ Take branch in hand.' : '🌋 Hot gases rise here. Bring Dry Wood (T on fruit trees, or driftwood on the beach) to light a branch.', 'firewood');
      return;
    }
    if (!PS.state.removeItem('firewood', 1, 'pack').ok) { PS.state.setHeldSeed(null); updateHUD(); return; }
    const mins = s.weather === 'Tropical Rainstorm' ? 15 : 30;
    PS.sim.advanceMinutes(2, { exertion: 0.05 }); PS.state.lightTorch(mins); snd('discover');
    setMiniLog(`🔥 The branch caught fire at the ${vent.name}. It burns ${mins} min: light a campfire (E on the fire place with Dry Wood in the Backpack).${mins < 30 ? ' Rain makes it burn faster.' : ''}`, 'firewood');
    PS.state.saveGame(); updateHUD();
  }

  /** Sow the plant held in the hand into garden bed bIdx. Returns true when it was sown. */
  function sowHeldSeed(bIdx) {
    const s = PS.state.get(), plantId = PS.state.getHeldSeed(), b = s.built[bIdx];
    if (!plantId || !PS.DATA.PLANTS[plantId] || !b || b.type !== 'garden') return false;
    if (b.plantId) return false;   // occupied bed: open its panel as usual (harvest, water)
    const p = PS.DATA.PLANTS[plantId];
    if ((p.plantIn === 'pit') !== !!b.pit) {
      snd('deny');
      setMiniLog(p.plantIn === 'pit' ? `🕳️ ${p.name} is a tree or shrub: dig a planting pit for it (knife or machete, E against the ground).` : `🌱 ${p.name} belongs in a tilled Garden Bed (Flint Hoe + 4 Dry Wood), not in a tree pit.`, plantId);
      return true;
    }
    if (!PS.state.removeItem(plantId, 1, 'pack').ok) { PS.state.setHeldSeed(null); updateHUD(); return false; }
    b.plantId = plantId; b.established = false; b.growth = 0; b.ready = false;
    PS.sim.advanceMinutes(15, { exertion: 0.20 }); PS.audio.play('collect'); PS.world.rebuildBuiltStructures();
    const left = PS.state.countItem(plantId, 'pack');
    if (!left) PS.state.setHeldSeed(null);
    PS.state.saveGame(); updateHUD();
    setMiniLog(`🌱 Sowed ${PS.DATA.PLANTS[plantId].name} (15m).${left ? ` ${left}× left in hand • Q puts it away.` : ' Hand is empty now.'}`, plantId);
    return true;
  }

  function startDrying(bIdx, inId, outId) {
    const n = inId === 'banana' ? 2 : 1;   // two bananas make one portion of dried fruit
    if (PS.state.countItem(inId, 'pack') < n) { snd('deny'); showToast(`Needs ${n}× ${PS.state.itemName(inId)} in the Backpack.`, inId); return; }
    if (!PS.state.removeItem(inId, n, 'pack').ok) return;
    const b = PS.state.get().built[bIdx], salted = PS.state.removeItem('sea_salt', 1, 'pack').ok;
    b.dryingItem = outId; b.dryingHours = salted ? 4 : 6.5;
    PS.sim.advanceMinutes(15, { exertion: 0.10 }); PS.audio.play('collect'); PS.world.rebuildBuiltStructures();
    PS.state.saveGame(); updateHUD(); openStructurePanel(bIdx); showToast(`Hung on Drying Rack (${b.dryingHours}h${salted ? ' — salted.' : ''}).`, inId);
  }

  /** Walk to a shelter and lie down there (opens the sleep panel). */
  function lieDownAt(bIdx) {
    const s = PS.state.get(), b = s.built[bIdx]; if (!b || b.type !== 'shelter') return;
    s.player.x = b.x; s.player.z = b.z; if (PS.world.syncFromState) PS.world.syncFromState();
    PS.world.setLying(bIdx); s.player.yaw = (b.rotY || 0) + ((b.tier || 1) >= 2 ? 0 : Math.PI); s.player.pitch = 1.0; PS.input.syncCameraTargets();   // on your back, looking up at the roof where the gecko lives
    closeModal('structModal'); openModal('sleepModal');
  }

  return { structName, renderHomesteadModal, nearPiles, available, siteStage, siteCost, sitePanel, siteAction, hutStageList, beginGhostBuild, structName, openStructurePanel, fellLine, compostScraps, structAction, holdSeed, putAwaySeed, lightBranchAtVent, sowHeldSeed, startDrying, lieDownAt };
};
