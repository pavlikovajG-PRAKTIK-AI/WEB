/* ============================================================================
   js/input.js — WASDZ/Arrows, 1-9 Hotkeys, Deadzone Mouse Look & Deliberate LMB
   ============================================================================ */
window.PS = window.PS || {};

PS.input = (function () {
  const keys = {};
  let isPointerLocked = false, isDragging = false, lastDragX = 0, lastDragY = 0;
  let targetYaw = 0, targetPitch = -0.05;
  const pMax = d => (PS.world && PS.world.getLying && PS.world.getLying() != null) ? 1.55 : d;   // lying on your back you can look straight up
  let mouseNormX = 0, mouseNormY = 0, mouseInViewport = false, mouseOverHUD = false;
  let lastClickMs = 0, handSwing = 0;
  // Touch / tablet: virtual joystick (move), drag on the scene (look), tap (use), on-screen buttons
  let touchMode = false, touchRun = false, lookTouch = null, joyId = null;
  const touchMove = { x: 0, y: 0 };

  function syncCameraTargets() {
    const s = PS.state.get(); if (!s || !s.player) return;
    targetYaw = s.player.yaw || 0; targetPitch = s.player.pitch || -0.05;
  }

  /** E: only collects / uses what is in sight. Eating and drinking go through the Backpack (B). */
  /** The Backpack is at its limit: the item cannot be lifted (nothing is spent). */
  function packFull(id) {
    if (PS.state.roomFor(id) >= 1) return false;
    if (id === 'log') { PS.audio.play('deny'); PS.ui.setMiniLog('🪵 You are already dragging a log: bring it where you need it (a building site, the beach for a canoe) or drop it first. One at a time.', 'log'); return true; }
    PS.audio.play('deny'); PS.ui.setMiniLog(`⚖️ Too heavy: your Backpack is at its ${PS.state.getMaxCarry()} kg limit. Drop something, eat, or store it in the Storage Rack first.`, id);
    return true;
  }
  /** Climb a coconut palm for the fresh nuts: slow, tiring, and a fall hurts. */
  /** Water you can carry: the bamboo canteen holds 2 portions, a bottle 2, each coconut shell bowl 1. */
  function waterCapacity() { const s = PS.state.get(); return (s.gear.canteen ? 2 : 0) + PS.state.countItem('bottle', 'pack') * 2 + PS.state.countItem('coconut_shell', 'pack'); }
  function waterHeld() { return ['raw_water', 'clean_water', 'seawater'].reduce((t, id) => t + PS.state.countItem(id, 'pack'), 0); }
  function standingInSea() { const p = PS.state.get().player; return PS.world.getTerrainHeight(p.x, p.z) < PS.world.getTideInfo().level - 0.05 && !PS.world.isInStreamChannel(p.x, p.z); }
  /** Fill every free container: fresh water at the stream, sea water in the sea (for salt). */
  function fillContainers() {
    const cap = waterCapacity(), room = cap - waterHeld(), sea = standingInSea();
    if (!cap) { PS.audio.play('deny'); PS.ui.setMiniLog('🥥 You have nothing to carry water in. Eat a coconut and keep the shell as a bowl, or craft a Bamboo Canteen.', 'coconut_shell'); return; }
    if (room <= 0) { PS.audio.play('deny'); PS.ui.setMiniLog(`💧 All your containers are full (${cap} portions).`); return; }
    PS.sim.advanceMinutes(8 + room * 2, { exertion: 0.06 }); PS.audio.play('splash');
    PS.state.addItem(sea ? 'seawater' : 'raw_water', room, 0, 'pack');
    PS.ui.setMiniLog(sea ? `🌊 Filled ${room}× Sea Water. Never drink it: boil it down in the clay pot for salt.` : `💧 Filled ${room}× Stream Water (${cap} portions in all). Boil it before drinking: stone-boil it in a coconut shell with hot stones and bamboo tongs, or boil it in the clay pot.`, sea ? 'seawater' : 'raw_water');
    PS.state.saveGame(); PS.ui.updateHUD();
  }
  let swatWarn = { nodeId: null, until: 0 };
  /** Moths drawn to the firelight at night: bait for spiders and geckos. */
  function catchMoths() {
    const s = PS.state.get(), hr = s.minuteOfDay / 60;
    if (!(hr >= 18.5 || hr < 5)) { PS.audio.play('deny'); PS.ui.setMiniLog('🦋 Moths come to the firelight only at night.'); return; }
    if (!s.fire.lit || !PS.state.isNearLitFire()) { PS.audio.play('deny'); PS.ui.setMiniLog('🦋 You need a lit fire nearby: its light draws the moths.'); return; }
    PS.sim.advanceMinutes(10, { exertion: 0.04 }); const n = 2 + Math.floor(Math.random() * 2); PS.state.addItem('moths', n, 0, 'pack'); PS.audio.play('collect');
    PS.ui.setMiniLog(`🦋 You caught ${n} moths that circled the fire (10 min). They keep only till morning: bait for a spider or a gecko.`, 'moths');
    PS.state.saveGame(); PS.ui.updateHUD();
  }
  /** Ask your tame amethyst spider: it spins a glowing violet thread towards something you do not have yet (see spider.js). */
  function askSpider() {
    const s = PS.state.get();
    if (!s.pets.tamed.some(p => p.species === 'amethyst_spider')) return;
    PS.sim.advanceMinutes(5, { exertion: 0.01 });
    const g = PS.spider.guide();
    if (!g) { PS.ui.setMiniLog('🕷️ The spider sits still: you already have or know everything it could show you on this island.', 'fauna_amethyst_spider'); return; }
    PS.audio.play('discover');
    PS.ui.setMiniLog(`🕷️ The spider's eyes flash violet. It spins a glowing thread from its web towards ${g.label}${g.why ? ': ' + g.why : ''} (about ${g.dist} m). Follow the thread or the 🕷️ on the compass; it fades after a day.`, 'fauna_amethyst_spider');
    PS.state.saveGame(); PS.ui.updateHUD();
  }
  function climbPalm(t) {
    const d = t && t.userData; if (!d || d.id !== 'coconut') return;
    if (PS.world.getFelledState(d.nodeId)) return;
    if (PS.state.isNodeDepleted(d.nodeId + '_climb')) { PS.audio.play('deny'); PS.ui.setMiniLog(`🥥 You already took the ripe nuts from this palm. New ones ripen in ~${PS.state.getNodeDaysLeft(d.nodeId + '_climb').toFixed(1)}d.`, 'coconut'); return; }
    const phys = PS.sim.getPhysiologyMods(), s = PS.state.get();
    if (!phys.canDoHeavyWork || s.vitals.stamina < 35) { PS.audio.play('warn'); PS.ui.setMiniLog('⚠️ Too tired to climb a palm safely: rest and eat first (stamina 35% or more).'); return; }
    if (packFull('coconut')) return;
    PS.sim.advanceMinutes(30, { exertion: 0.7 }); s.vitals.stamina = Math.max(0, s.vitals.stamina - 22);
    const diff = PS.state.getDiffConfig().id, fall = Math.random() < (diff === 'easy' ? 0.02 : diff === 'hard' ? 0.05 : 0.08);
    if (fall) {
      s.vitals.stamina = Math.max(0, s.vitals.stamina - 30); s.vitals.morale = Math.max(0, s.vitals.morale - 20);
      PS.audio.play('warn'); PS.ui.showToast('🤕 Your hands slipped on the smooth trunk and you fell. Bruised and shaken, but nothing broken. Islanders climb with a loop of rope round their feet (and never in the rain).');
    } else {
      const q = 3 + Math.floor(Math.random() * 2);
      PS.state.addItem('coconut', q, 0, 'pack'); PS.state.journalAdd('plant', 'coconut', 'harvested', q);
      PS.state.depleteNode(d.nodeId + '_climb', 6); PS.audio.playHarvest('coconut');
      PS.ui.setMiniLog(`🥥 You climbed the palm and twisted off ${q} fresh green nuts (30 min, tiring): full of sweet water.`, 'coconut');
    }
    PS.state.saveGame(); PS.ui.updateHUD();
  }

  function actionE() {
    if (PS.world.isGhostActive()) return;
    const tgt = PS.world.getCurrentTarget().target;
    if (tgt && tgt.userData && tgt.userData.kind === 'pile') { PS.ui.takeAllFromPileId(tgt.userData.pileId); return; }
    if (tgt && trunkLogs(tgt.userData) > 0) { dragLog(tgt.userData); return; }
    if (tgt) interactWithTarget(tgt);
    else if (canGlean()) glean();
    else if (['knife', 'machete'].includes(PS.state.getEquippedTool().id) && PS.world.getBiomeAt(PS.state.get().player.x, PS.state.get().player.z) !== 'stream') digPlantingPit();
    else { PS.audio.play('deny'); PS.ui.setMiniLog('Nothing in sight to collect. Aim at it with the crosshair • eat & drink: Backpack (B)'); }
  }
  /* ---------- Low water: glean the reef flat for shellfish and octopus ---------- */
  function canGlean() {
    const s = PS.state.get(), W = PS.world, h = W.getTerrainHeight(s.player.x, s.player.z), tide = W.getTideInfo();
    return h < W.HIGH_WATER && h > tide.level - 0.35 && h > -0.6 && tide.frac < 0.35 && !W.isInStreamChannel(s.player.x, s.player.z);
  }
  function glean() {
    const s = PS.state.get(), tide = PS.world.getTideInfo(), G = s.glean && s.glean.cycle === tide.cycle ? s.glean : (s.glean = { cycle: tide.cycle, n: 0 });
    if (G.n >= 3) { PS.audio.play('deny'); PS.ui.setMiniLog('🐚 You have picked this part of the flat clean for this tide. Wait for the next low water.'); return; }
    if (packFull('shellfish')) return;
    G.n++; PS.sim.advanceMinutes(30, { exertion: 0.25 });
    const r = Math.random();
    if (r < 0.06) {   // a stonefish lies hidden like a stone
      s.vitals.stamina = Math.max(0, s.vitals.stamina - 30); s.vitals.morale = Math.max(0, s.vitals.morale - 12); s.ailments.nausea = Math.min(100, s.ailments.nausea + 20);
      PS.audio.play('warn'); PS.ui.showToast('🩸 Ouch! You stepped on a stonefish: burning pain shoots up your leg. Hot water eases the venom. Next time shuffle your feet and wear sandals.'); PS.state.saveGame(); PS.ui.updateHUD(); return;
    }
    const n = 2 + Math.floor(Math.random() * 3), octo = Math.random() < 0.25;
    PS.state.addItem('shellfish', n, 0, 'pack'); if (octo) PS.state.addItem('octopus', 1, 0, 'pack');
    if (Math.random() < 0.12) s.vitals.morale = Math.max(0, s.vitals.morale - 3);
    PS.audio.play('collect');
    PS.ui.setMiniLog(`🐚 Gleaned the reef flat at low water (30 min): ${n}× shellfish${octo ? ' and an octopus from a hole in the coral' : ''}. Cook them. ${tide.rising ? 'The tide is already rising: head back to the beach soon.' : `Low water in ${Math.round(tide.low)} min, then the sea comes back.`}`, 'shellfish');
    PS.state.saveGame(); PS.ui.updateHUD();
  }
  /** E against bare ground with the knife or machete: dig a planting pit for a tree, shrub or bamboo. */
  function digPlantingPit() {
    const s = PS.state.get(), tool = PS.state.getEquippedTool(), phys = PS.sim.getPhysiologyMods();
    if (!phys.canDoHeavyWork) { PS.ui.setMiniLog(`⚠️ ${phys.heavyWorkReason}`); PS.audio.play('warn'); return; }
    const x = s.player.x - Math.sin(s.player.yaw) * 2.2, z = s.player.z - Math.cos(s.player.yaw) * 2.2, site = PS.world.checkPitSite(x, z);
    if (!site.valid) { PS.audio.play('deny'); PS.ui.setMiniLog(`🕳️ ${site.reason}`); return; }
    const mins = tool.id === 'machete' ? 25 : 45;
    handSwing = 1.0;
    s.built.push({ id: Date.now(), type: 'garden', pit: true, tier: 1, x, y: site.y, z, rotY: Math.random() * 6.28,
      plantId: null, established: false, growth: 0, fertility: 75, moisture: 45, watered: true, ready: false });
    PS.sim.advanceMinutes(mins, { exertion: 0.42 }); PS.audio.play('chop'); PS.world.rebuildBuiltStructures();
    PS.ui.setMiniLog(`🕳️ Dug a planting pit with the ${tool.short} (${mins}m). Take a tree, shrub or bamboo in hand (Backpack → 🌱) and press E on the pit.`);
    PS.state.saveGame(); PS.ui.updateHUD();
  }
  // Trees and bushes: break dead dry branches / cut large leaves (key T). Separate from the fruit harvest (E).
  const BRANCH_TREES = ['breadfruit', 'moringa', 'avocado', 'guava', 'mango', 'jackfruit', 'starfruit', 'soursop', 'rambutan'];
  const TWIG_BUSHES = ['cassava', 'calamansi', 'sisal'];
  const LEAF_PLANTS = ['coconut', 'banana'];
  /** What T gives from plant p with the held tool, or null when the plant has nothing to break or cut. */
  function plantMaterialInfo(p, toolId) {
    if (!p) return null;
    const cutter = toolId === 'machete' ? 2 : (toolId === 'knife' ? 1 : 0);
    const leafOut = ((PS.DATA.BIOME && PS.DATA.BIOME.THATCH && PS.DATA.BIOME.THATCH.leafFrom) || {})[p.id] || (LEAF_PLANTS.includes(p.id) ? 'palm_fronds' : null);
    if (leafOut) return { out: leafOut, verb: leafOut === 'straw' ? 'Cut leaves and straw' : 'Cut leaves', qty: 1 + cutter, mins: [30, 20, 15][cutter], heavy: false, exertion: 0.18 };
    if (BRANCH_TREES.includes(p.id)) {
      const axe = !!PS.state.get().gear.axe;
      return { out: 'firewood', verb: axe ? 'Cut dead branches (axe)' : 'Break dead branches', qty: 1 + cutter + (axe ? 1 : 0), mins: axe ? 12 : [30, 20, 15][cutter], heavy: true, exertion: 0.32 };
    }
    if (TWIG_BUSHES.includes(p.id)) return { out: 'firewood', verb: 'Break dry twigs', qty: cutter ? 2 : 1, mins: [20, 15, 15][cutter], heavy: false, exertion: 0.2 };
    return null;
  }
  /* Rainforest leaves for thatch: the understorey is full of small palms, wild bananas and big-leaved herbs.
     T (or the right-click menu) in the rainforest, or on a rattan, peach palm or walking palm, cuts a few big leaves. */
  const LEAFY_RES = ['rattan', 'chonta', 'spiny_root'];
  function canCutJungleLeaves(d) {
    if (d && d.kind === 'resource' && LEAFY_RES.includes(d.id)) return true;
    if (d) return false;
    const p = PS.state.get().player; return PS.world.isJungle(p.x, p.z);
  }
  function jungleLeafSpot(d) {
    if (d) return d.nodeId + '_leaves';
    const p = PS.state.get().player; return `jl_${Math.floor(p.x / 12)}_${Math.floor(p.z / 12)}`;
  }
  /** Rainforest trees differ: about one in three has low dead branches (T: Dry Wood, dry even in the rain), another one in three
      low leafy branches (T: big leaves for thatch). Each tree then rests for some days; the others are out of reach (understorey leaves). */
  function nearJungleTree() {
    const p = PS.state.get().player, t = PS.world.nearestJungleTree && PS.world.nearestJungleTree(p.x, p.z, 3.2);
    if (!t || !(t.low || t.leafy) || PS.state.isNodeDepleted(`jg_${t.i}`)) return null;   // taken: T cuts understorey leaves as before
    return t;
  }
  /** What the rainforest tree beside the player offers right now: 'wood', 'leaves' or null (for the right-click menu). */
  function jungleTreeOffer() { const t = nearJungleTree(); return t ? (t.low ? 'wood' : 'leaves') : null; }
  function jungleTreeHarvest() {
    const t = nearJungleTree();
    if (!t) return false;
    const nid = `jg_${t.i}`;
    const tool = PS.state.getEquippedTool(), cutter = tool.id === 'machete' ? 2 : tool.id === 'knife' ? 1 : 0;
    if (t.low) {
      const wood = 1 + (cutter === 2 ? 1 : 0) + (PS.state.get().gear.axe ? 1 : 0);
      if (packFull('firewood')) return true;
      handSwing = 1.0; PS.sim.advanceMinutes(cutter === 2 ? 15 : 25, { exertion: 0.3 });
      PS.state.addItem('firewood', wood, 0, 'pack'); PS.state.depleteNode(nid, 4); PS.audio.play('chop');
      PS.ui.setMiniLog(`🌳 You broke ${wood}× Dry Wood off the low dead limbs of a rainforest tree (dry even in the rain). This tree has nothing more for about 4 days; other trees here carry leafy branches instead.`, 'firewood');
    } else {
      const B = (PS.DATA.BIOME && PS.DATA.BIOME.THATCH) || { item: 'palm_fronds' }, qty = 1 + cutter;
      if (packFull(B.item)) return true;
      handSwing = 1.0; PS.sim.advanceMinutes([25, 15, 12][cutter], { exertion: 0.18 });
      PS.state.addItem(B.item, qty, 0, 'pack'); PS.state.depleteNode(nid, 3); PS.audio.play('collect');
      PS.ui.setMiniLog(`🌿 You cut ${qty}× ${PS.state.itemName(B.item)} from the low leafy branches of a rainforest tree${cutter ? '' : ' (by hand: a knife or machete gets more)'}. It grows new ones in about 3 days; other trees here have dead branches for firewood.`, B.item);
    }
    PS.state.saveGame(); PS.ui.updateHUD(); return true;
  }
  function cutJungleLeaves(d) {
    if (!d && jungleTreeHarvest()) return;
    const B = (PS.DATA.BIOME && PS.DATA.BIOME.THATCH) || { item: 'palm_fronds', jungleYield: [2, 3], mins: 12, note: '' };
    const tool = PS.state.getEquippedTool(), blade = ['knife', 'machete'].includes(tool.id), nid = jungleLeafSpot(d);
    if (!blade) { PS.audio.play('deny'); PS.ui.setMiniLog('🔪 Take the knife or the machete in hand (mouse wheel) to cut big leaves for thatch.'); return; }
    if (packFull(B.item)) return;
    if (PS.state.isNodeDepleted(nid)) { PS.audio.play('deny'); PS.ui.setMiniLog(`🌿 You have already cut the good leaves ${d ? 'from this plant' : 'around here'}. Walk on ${d ? 'to another one' : 'a little (about 15 m)'}, or come back in ~${PS.state.getNodeDaysLeft(nid).toFixed(1)}d.`, B.item); return; }
    const mach = tool.id === 'machete', qty = mach ? B.jungleYield[1] : B.jungleYield[0], mins = mach ? Math.round(B.mins * 0.75) : B.mins;
    handSwing = 1.0;
    PS.sim.advanceMinutes(mins, { exertion: 0.18 });
    PS.state.addItem(B.item, qty, 0, 'pack'); PS.state.depleteNode(nid, 2);
    PS.audio.play('collect');
    PS.ui.setMiniLog(`🌿 Cut ${qty}× ${PS.state.getDisplayName(B.item)} (${mins}m • ${tool.short}). ${d ? `Big leaves from the ${d.name}.` : B.note}`, B.item);
    PS.state.saveGame(); PS.ui.updateHUD();
  }

  /** First aid for a stonefish sting: water heated at the fire, as hot as the skin can bear, for half an hour. */
  function soakFoot() {
    const s = PS.state.get();
    if (!(s.ailments.sting > 0)) { PS.ui.setMiniLog('Nothing to soak: your feet are fine.'); return; }
    if (!s.fire.lit || !PS.state.isNearLitFire()) { PS.audio.play('deny'); PS.ui.setMiniLog('🔥 You need a lit fire nearby to heat the water.'); return; }
    const w = ['raw_water', 'clean_water'].find(id => PS.state.countItem(id, 'pack') > 0);
    if (!w) { PS.audio.play('deny'); PS.ui.setMiniLog('💧 You need water in the Backpack to heat for the soak.'); return; }
    PS.state.removeItem(w, 1, 'pack'); PS.sim.advanceMinutes(40, { exertion: 0.02 });
    s.ailments.sting = Math.max(0, s.ailments.sting - 70); s.vitals.morale = Math.min(100, s.vitals.morale + 8);
    PS.audio.play('collect');
    PS.ui.setMiniLog('♨️ You soaked the foot in hot water for 40 minutes. The burning eases: heat breaks down the stonefish venom (a protein). The swelling will go down over the next hours.');
    PS.state.saveGame(); PS.ui.updateHUD();
  }

  function actionT() {
    if (PS.world.isGhostActive()) return;
    const tgt = PS.world.getCurrentTarget().target, d = tgt && tgt.userData;
    if (d && trunkLogs(d) > 0) return chopTrunk(d);
    if (canCutJungleLeaves(d)) return cutJungleLeaves(d);
    if (!d || d.kind !== 'plant') { PS.audio.play('deny'); PS.ui.setMiniLog('T: aim at a tree or bush to break dead branches or cut large leaves. In the rainforest, T cuts big understorey leaves for thatch.'); return; }
    if (PS.world.getFelledState(d.nodeId)) { PS.audio.play('deny'); PS.ui.setMiniLog('This plant is felled: press L to cut the branches (axe or machete) and strip the leaves (knife).'); return; }
    const s = PS.state.get(), p = PS.DATA.PLANTS[d.id], tool = PS.state.getEquippedTool(), info = plantMaterialInfo(p, tool.id);
    if (!info) { PS.audio.play('deny'); PS.ui.setMiniLog(`${PS.state.getDisplayName(p.id)} has no branches or large leaves to take. Harvest it with E.`, p.id); return; }
    const nid = d.nodeId + '_mat';
    if (PS.state.isNodeDepleted(nid)) { PS.audio.play('deny'); PS.ui.setMiniLog(`Already stripped. New dry wood / leaves in ~${PS.state.getNodeDaysLeft(nid).toFixed(1)}d.`, info.out); return; }
    if (packFull(info.out)) return;
    const phys = PS.sim.getPhysiologyMods();
    if (info.heavy && !phys.canDoHeavyWork) { PS.ui.setMiniLog(`⚠️ ${phys.heavyWorkReason}`); PS.audio.play('warn'); return; }
    handSwing = 1.0;
    PS.sim.advanceMinutes(info.mins, { exertion: info.exertion });
    PS.state.addItem(info.out, info.qty, 0, 'pack'); PS.state.depleteNode(nid, 3);
    PS.audio.play(info.out === 'firewood' ? 'chop' : 'collect');
    PS.ui.setMiniLog(`${info.verb}: ${info.qty}× ${PS.state.itemName(info.out)} from ${PS.state.getDisplayName(p.id)} (${info.mins}m${tool.id === 'machete' || tool.id === 'knife' ? ' • ' + tool.short : ''}).`, info.out);
    PS.state.saveGame(); PS.ui.updateHUD();
  }

  const WET_PER_LOG = 5, CHOP_MINS = 40;
  /** Logs still in the trunk of a tree that lies on the ground, felled by the axe or thrown by a storm (0: standing, a stump, or no timber). */
  function trunkLogs(d) {
    const fi = d && (d.kind === 'plant' || d.kind === 'resource') && PS.DATA.FELL_INFO[d.id], st = fi && PS.world.getFelledState(d.nodeId);
    return st && st !== 'stump' ? Math.max(0, fi.logs - ((PS.state.get().trunkCut || {})[d.nodeId] || 0)) : 0;
  }
  /** T on a lying tree: the axe chops one log's length of the green trunk into Wet Wood. */
  function chopTrunk(d) {
    const s = PS.state.get(), phys = PS.sim.getPhysiologyMods();
    if (!s.gear.axe) { PS.audio.play('deny'); PS.ui.setMiniLog(`🪓 Chopping up a trunk needs the Basalt Axe in the Backpack.${PS.state.toolHint('axe')}`); return; }
    if (!phys.canDoHeavyWork) { PS.ui.setMiniLog(`⚠️ ${phys.heavyWorkReason}`); PS.audio.play('warn'); return; }
    const green = PS.DATA.FELL_INFO[d.id].greenFuel, wood = green ? 'firewood' : 'wet_wood';   // she-oak burns even when green
    if (packFull(wood)) return;
    handSwing = 1.0; PS.sim.advanceMinutes(CHOP_MINS, { exertion: 0.5 });
    if (!s.trunkCut) s.trunkCut = {}; s.trunkCut[d.nodeId] = (s.trunkCut[d.nodeId] || 0) + 1;
    PS.state.addItem(wood, WET_PER_LOG, 0, 'pack');
    const left = trunkLogs(d);
    PS.world.refreshNodeStates(); PS.audio.play('chop');
    PS.ui.setMiniLog(`🪓 Chopped a length of the trunk into ${WET_PER_LOG}× ${green ? 'firewood' : 'Wet Wood'} (${CHOP_MINS}m). ${green ? 'This wood catches fire even when green: you can burn it at once.' : 'Green wood is full of sap: let it dry out of the rain before you burn it.'} ${left ? `The trunk still holds ${left} log${left > 1 ? 's' : ''}.` : 'The trunk is used up: it gives no more logs.'}`, wood);
    PS.state.saveGame(); PS.ui.updateHUD();
  }

  /** Can a log be dragged off this lying trunk? Only when the branches are off; the leafy twigs beside it do not matter. */
  function canDragLog(d) { return trunkLogs(d) > 0 && !fellLeft(PS.DATA.FELL_INFO[d.id], PS.world.getFelledState(d.nodeId)).branches; }
  /** E on a trunk without branches: take hold of one log's length and drag it away (to a building site, the camp or the beach). */
  const DRAG_MINS = 10;
  function dragLog(d) {
    const s = PS.state.get(), phys = PS.sim.getPhysiologyMods(), deny = m => { PS.audio.play('deny'); PS.ui.setMiniLog(m); };
    if (!canDragLog(d)) { deny('🪵 The branches still hold the trunk fast: cut them off first (L, with the axe or the machete). Then you can drag the logs away.'); return; }
    if (PS.state.roomFor('log') < 1) { deny('🪵 You are already dragging a log. Take it to a building site or drop it (B), then come back for the next one.'); return; }
    if (!phys.canDoHeavyWork) { PS.ui.setMiniLog(`⚠️ ${phys.heavyWorkReason}`); PS.audio.play('warn'); return; }
    handSwing = 1.0; PS.sim.advanceMinutes(DRAG_MINS, { exertion: 0.4 });
    if (!s.trunkCut) s.trunkCut = {}; s.trunkCut[d.nodeId] = (s.trunkCut[d.nodeId] || 0) + 1;
    PS.state.addItem('log', 1, 0, 'pack');
    const left = trunkLogs(d); PS.world.refreshNodeStates(); PS.audio.play('chop');
    PS.ui.setMiniLog(`🪵 You drag a fresh log behind you (${DRAG_MINS}m): it serves at a building site at once; for a raft it must dry for a week. ${left ? `The trunk still holds ${left} log${left > 1 ? 's' : ''}.` : 'That was the last log of this trunk.'}`, 'log');
    PS.state.saveGame(); PS.ui.updateHUD();
  }

  /** What is still left on a felled plant: leaves (knife) and branches (axe or machete). */
  function fellLeft(fi, st) {
    return { leaves: st === 'down' || st === 'nobranches', branches: fi.fw > 0 && (st === 'down' || st === 'noleaves') };
  }
  /** L (log): the axe fells any tree, palm or shrub; then L with the knife strips the leaves and L with the machete cuts the branches.
      When both are off, the clean trunk gives its logs and a stump is left. */
  let fellWarn = { nodeId: null, until: 0 };
  function actionL() {
    if (PS.world.isGhostActive()) return;
    const tgt = PS.world.getCurrentTarget().target, d = tgt && tgt.userData;
    const fi = d && (d.kind === 'plant' || d.kind === 'resource') && PS.DATA.FELL_INFO[d.id];
    if (!fi) { PS.audio.play('deny'); PS.ui.setMiniLog('L (log): aim at a tree, palm or shrub. The axe fells it; then L with the knife strips the leaves and L with the axe or machete cuts the branches.'); return; }
    const s = PS.state.get(), tool = PS.state.getEquippedTool(), phys = PS.sim.getPhysiologyMods(), nm = d.kind === 'plant' ? PS.state.getDisplayName(d.id) : d.name;
    if (!phys.canDoHeavyWork) { PS.ui.setMiniLog(`⚠️ ${phys.heavyWorkReason}`); PS.audio.play('warn'); return; }
    if (!s.felled) s.felled = {};
    const st = PS.world.getFelledState(d.nodeId);
    if (!st) {
      if (!s.gear.axe) { PS.audio.play('deny'); PS.ui.setMiniLog(PS.state.toolHint('axe') ? `🪓 Felling needs the Basalt Axe.${PS.state.toolHint('axe')}` : '🪓 Felling needs the Basalt Axe (Craft: basalt, branch, hafting glue, rattan). T still breaks dead branches.'); return; }
      if (d.kind === 'plant' && (fellWarn.nodeId !== d.nodeId || Date.now() > fellWarn.until)) {
        fellWarn = { nodeId: d.nodeId, until: Date.now() + 8000 }; PS.audio.play('warn');
        PS.ui.setMiniLog(PS.DATA.PLANTS[d.id] && PS.DATA.PLANTS[d.id].shadeOnly
          ? `⚠️ ${nm} gives you shade. A felled palm never grows back: it does not sprout again. Press L again within 8 s to fell it anyway.`
          : `⚠️ ${nm} is a useful ${fi.type === 'shrub' ? 'food plant' : 'fruit tree'}: it feeds you again and again. A felled plant never grows back${fi.sprout ? '; at most its stump puts out leafy shoots' : ''}. Useful trees should not be felled; take timber from driftwood or jungle trees. Press L again within 8 s to fell it anyway.`);
        return;
      }
      fellWarn = { nodeId: null, until: 0 };
      handSwing = 1.0;
      PS.sim.advanceMinutes(fi.fell, { exertion: fi.type === 'shrub' ? 0.35 : 0.6 });
      s.felled[d.nodeId] = 'down'; PS.state.depleteNode(d.nodeId, 1e6);   // felled for good: it never fruits again
      if (!s.sproutFrom) s.sproutFrom = {}; s.sproutFrom[d.nodeId] = PS.state.getCurrentTotalDays();
      PS.world.refreshNodeStates(); PS.audio.play('chop');
      PS.ui.setMiniLog(`🪓 Felled with the axe: ${nm} (${fi.fell}m). Now L ${fi.fw ? 'cuts the branches with the axe; L with the knife in hand strips the leaves' : 'with the knife strips the leaves'}.${fi.logs && fi.fw ? ' Once the branches are off, E drags the logs away.' : ''} ${PS.world.stumpFateText(d.id)}`, 'log');
      PS.state.saveGame(); PS.ui.updateHUD(); return;
    }
    if (st === 'stump') { PS.audio.play('deny'); PS.ui.setMiniLog(PS.world.stumpStatusText(d.nodeId, d.id)); return; }
    const left = fellLeft(fi, st);
    const can = { leaves: left.leaves && s.gear.knife, branches: left.branches && (s.gear.axe || s.gear.machete) };   // the tool in the hand decides; otherwise the right one comes out of the Backpack
    const part = (tool.id === 'knife' && can.leaves) ? 'leaves' : can.branches ? 'branches' : can.leaves ? 'leaves' : null;
    const blade = !part ? '' : part === 'leaves' ? 'Knife' : tool.id === 'machete' || !s.gear.axe ? PS.state.getAvailableTools().find(t => t.id === 'machete').short : 'Axe';
    if (!part) {
      PS.audio.play('deny');
      PS.ui.setMiniLog(`🪵 Felled ${nm}: ${[left.leaves && 'take the knife to strip the leaves', left.branches && 'take the axe or the machete to cut the branches'].filter(Boolean).join(', ')}. The tool must be in your Backpack.`);
      return;
    }
    handSwing = 1.0;
    const mins = part === 'leaves' ? fi.leafMins : fi.branchMins;
    PS.sim.advanceMinutes(mins, { exertion: part === 'leaves' ? 0.22 : 0.5 });
    const got = [part === 'leaves' ? fi.leaves : [fi.greenFuel ? 'firewood' : 'wet_wood', fi.fw]];   // fresh branches are full of sap; she-oak burns even when green
    const done = part === 'leaves' ? !left.branches : !left.leaves;
    const logs = trunkLogs(d);   // what the axe has not chopped into Wet Wood
    if (done) { if (logs) got.push(['log', logs]); fi.extra.forEach(x => got.push(x)); }
    // what is cut off falls to the ground to the side of the trunk (not between you and the tree); pick it up with E
    const bp = d.basePos || { x: s.player.x, z: s.player.z }, pdx = s.player.x - bp.x, pdz = s.player.z - bp.z, pl = Math.hypot(pdx, pdz) || 1;
    let px = bp.x - pdz / pl * 2.6 + pdx / pl * 0.6, pz = bp.z + pdx / pl * 2.6 + pdz / pl * 0.6;
    if (PS.world.getTerrainHeight(px, pz) < 0.4 || PS.world.isInStreamChannel(px, pz)) { px = s.player.x; pz = s.player.z; }
    got.forEach(([id, q]) => PS.state.addToPileAt(px, pz, id, q));
    PS.world.rebuildPiles();
    s.felled[d.nodeId] = done ? 'stump' : (part === 'leaves' ? 'noleaves' : 'nobranches');
    PS.world.refreshNodeStates(); PS.audio.play(part === 'leaves' ? 'collect' : 'chop');
    const list = got.map(([id, q]) => `${q}× ${PS.state.itemName(id)}`).join(' + ');
    const next = done ? `${logs ? 'The clean trunk gives its logs (far too heavy to carry: you drag them one at a time); they dry in a week. ' : ''}${fi.note ? fi.note + ' ' : ''}Only the stump is left.`
      : (part === 'leaves' ? 'Next: the axe or the machete for the branches (L).' : `${logs ? `The trunk is free: press E on it to drag a log away (${logs} in all). ` : ''}The leaves come off with the knife (L).`);
    PS.ui.setMiniLog(`${part === 'leaves' ? '🍃 Stripped the leaves' : '🪓 Cut off the branches'} (${mins}m, ${blade}): ${list} lie on the ground (E on the pile picks them up). ${part === 'branches' ? 'The fresh wood is wet: out of the rain it dries in 2 days. ' : ''}${next}`, got[got.length - 1][0]);
    PS.state.saveGame(); PS.ui.updateHUD();
  }

  /** R: rest. Lie down and sleep right where you stand (while placing a structure: rotate it). */
  function actionR() {
    if (PS.world.isGhostActive()) { PS.world.rotateGhost(); return; }
    PS.ui.sleepNow();
  }

  function enableTouchMode() {
    if (touchMode) return;
    touchMode = true; document.body.classList.add('touch-mode');
    mouseNormX = 0; mouseNormY = 0;
  }

  function initTouch() {
    const base = document.getElementById('joyBase'), knob = document.getElementById('joyKnob');
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) enableTouchMode();
    window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') enableTouchMode(); }, true);
    if (!base) return;
    const R = 48;
    const setJoy = e => {
      const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      touchMove.x = Math.abs(dx) < 6 ? 0 : dx / R; touchMove.y = Math.abs(dy) < 6 ? 0 : dy / R;
    };
    const endJoy = () => { joyId = null; touchMove.x = 0; touchMove.y = 0; knob.style.transform = ''; };
    base.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); joyId = e.pointerId; try { base.setPointerCapture(e.pointerId); } catch (er) {} setJoy(e); });
    base.addEventListener('pointermove', e => { if (e.pointerId === joyId) setJoy(e); });
    base.addEventListener('pointerup', e => { if (e.pointerId === joyId) endJoy(); });
    base.addEventListener('pointercancel', endJoy);
    document.querySelectorAll('#touchBtns .tbtn').forEach(btn => btn.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (document.querySelector('.modal-backdrop.open')) return;
      const act = btn.dataset.act;
      if (act === 'e') actionE();
      else if (act === 'r') actionR();
      else if (act === 't') actionT();
      else if (act === 'run') { touchRun = !touchRun; btn.classList.toggle('on', touchRun); PS.audio.play('click'); }
      else if (act === 'study') PS.ui.inspectTargetInSight();
      else if (act === 'tool') { const next = PS.state.cycleTool(1); PS.audio.play('equip'); PS.ui.showToast(`Held: ${next.icon} ${next.name}`); PS.ui.updateHUD(); }
    }));
  }

  function clearHeldKeys() {
    Object.keys(keys).forEach(k => { keys[k] = false; });
    mouseNormX = 0; mouseNormY = 0; isDragging = false;
  }

  function isTypingInField() {
    const el = document.activeElement;
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
  }

  /* ---------- Taming: never attack the animal, and offer it the food it likes, again and again ---------- */
  const TAME = {
    rodent: { foods: ['peanuts', 'coconut', 'banana', 'rice', 'cooked_rice', 'sweet_potato', 'breadfruit'], gain: 25, max: 3, mins: 10, word: 'rat', icon: '🐀',
      how: 'Rats take nuts, coconut, banana, rice or sweet potato from your hand, at dusk and at night.' },
    amethyst_spider: { foods: ['moths'], gain: 34, max: 4, mins: 10, word: 'spider', icon: '🕷️',
      how: 'The spider takes moths: catch them at your fire at night (right-click the lit fire), then hold one out to its web.' },
    gecko: { foods: ['moths', 'papaya', 'banana', 'mango', 'guava', 'passionfruit', 'sugarcane'], gain: 50, max: 5, mins: 15, word: 'gecko', icon: '🦎',
      how: 'Day geckos (Phelsuma) lick the pulp of ripe sweet fruit and nectar: hold out papaya, banana, mango, guava, passion fruit or sugarcane. They also take moths caught at the firelight.' }
  };
  function feedTortoise() {
    const s = PS.state.get(), treat = ['banana', 'papaya', 'sweet_potato', 'sisal', 'mango'].find(t => PS.state.countItem(t, 'pack') > 0);
    if (s.tortoise.befriended) { PS.ui.setMiniLog(`🐢 ${s.tortoise.name} already lives at your camp.`); return; }
    if (!treat) { PS.audio.play('deny'); PS.ui.setMiniLog('🐢 The tortoise loves bananas; it also takes papaya, sweet potato, mango or Sea Hibiscus leaves. Carry some in the Backpack.'); return; }
    PS.state.removeItem(treat, 1, 'pack'); PS.sim.advanceMinutes(15, { exertion: 0.04 });
    s.tortoise.trust = Math.min(100, s.tortoise.trust + (treat === 'banana' ? 35 : 20)); s.vitals.morale = Math.min(100, s.vitals.morale + 8);
    PS.audio.faunaSound('tortoise'); PS.audio.play('discover');
    if (s.tortoise.trust >= 100 && !s.tortoise.befriended) {
      s.tortoise.befriended = true; s.tortoise.atCamp = true; PS.state.journalAdd('fauna', 'tortoise', 'caught');
      PS.ui.askPetName();
    }
    PS.ui.setMiniLog(`Fed ${PS.state.itemName(treat)} to the tortoise. Trust: ${s.tortoise.trust}%.`, treat);
    PS.state.saveGame(); PS.ui.updateHUD();
  }
  /** Offer food to the animal in sight (or to obj). Taming works only if you have never attacked it. */
  function offerFood(obj) {
    const t = obj || PS.world.getCurrentTarget().target, d = t && t.userData, s = PS.state.get();
    if (!d || d.kind !== 'fauna') return;
    if (d.id === 'tortoise') { feedTortoise(); return; }
    const T = TAME[d.id];
    if (!T) { PS.audio.play('deny'); PS.ui.setMiniLog(d.id === 'fish' ? '🐟 Fish cannot be tamed.' : '🦀 Crabs cannot be tamed: they only want your food store.'); return; }
    const P = s.pets, now = PS.state.getCurrentTotalDays();
    if (P.tamed.some(p => p.nodeId === d.nodeId)) { PS.ui.setMiniLog(`${PS.ui.petTitle(d.nodeId, `${T.icon} Your ${T.word}`)}: it already lives at your camp.`); return; }
    if (P.hostile[d.nodeId] && P.hostile[d.nodeId] > now) { PS.audio.play('deny'); PS.ui.setMiniLog(`${T.icon} It remembers that you went for it and keeps away (another ${Math.ceil((P.hostile[d.nodeId] - now) * 24)} h). Never attack an animal you want to tame.`); return; }
    if (P.tamed.filter(p => p.species === d.id).length >= T.max) { PS.ui.setMiniLog(`${T.icon} You already keep ${T.max} ${T.word}s: enough for one camp.`); return; }
    const food = T.foods.find(f => PS.state.countItem(f, 'pack') > 0);
    if (!food) { PS.audio.play('deny'); PS.ui.setMiniLog(`${T.icon} ${T.how}`); return; }
    PS.state.removeItem(food, 1, 'pack'); PS.sim.advanceMinutes(T.mins, { exertion: 0.03 });
    const tr = Math.min(100, (P.trust[d.nodeId] || 0) + T.gain); P.trust[d.nodeId] = tr;
    PS.audio.faunaSound(d.id);
    if (tr >= 100) {
      P.tamed.push({ nodeId: d.nodeId, species: d.id, since: s.day }); delete P.trust[d.nodeId];
      if (d.id === 'gecko') s.geckosWelcomed = Math.min(5, P.tamed.filter(p => p.species === 'gecko').length);
      s.vitals.morale = Math.min(100, s.vitals.morale + 10); PS.state.journalAdd('fauna', d.id, 'caught'); PS.audio.play('discover');
      PS.ui.setMiniLog(d.id === 'amethyst_spider' ? '🕷️ The spider trusts you. It stays in its web under your roof and catches the mosquitoes at night. Ask it (click it) and it shows you the way to something useful.' : d.id === 'rodent' ? '🐀 The rat is tame. It moves to your camp and each morning brings you something it sniffed out: fallen fruit or nuts (identify before eating!).' : '🦎 The gecko is tame. It lives on your shelter and hunts mosquitoes and crop insects around the camp.');
    } else { PS.audio.play('study'); PS.ui.setMiniLog(`${T.icon} It took ${PS.state.itemName(food)} from your hand. Trust ${tr}%. Come back with more and never attack it.`, food); }
    PS.world.refreshNodeStates(); PS.state.saveGame(); PS.ui.updateHUD();
    if (tr >= 100) PS.ui.askPetName(d.nodeId);
  }
  /** Tab: take the next item from the Backpack into the hand (plants you can sow, a dry branch); after the last one, the hand is empty. */
  function cycleHeld() {
    const s = PS.state.get(), opts = [];
    s.inventory.forEach(i => { if (i.qty > 0 && !opts.includes(i.id) && ((i.id === 'firewood') || (PS.DATA.PLANTS[i.id] && PS.state.canPlant(i.id)))) opts.push(i.id); });
    if (!opts.length) { PS.audio.play('deny'); PS.ui.showToast('Nothing in the Backpack to take in hand (plants you can sow, a dry branch). Mouse wheel switches tools.'); return; }
    const cur = PS.state.getHeldSeed(), i = opts.indexOf(cur);
    if (i === opts.length - 1) { PS.ui.putAwaySeed(); return; }
    PS.ui.holdSeed(opts[i + 1]);
  }

  /** K: pick hardened resin drops (tears) off the bark of an Elemi tree by hand. No cut, no harm to the tree; fewer drops than tapping. */
  function actionK() {
    const t = PS.world.getCurrentTarget().target, d = t && t.userData;
    if (!d || d.kind !== 'resource' || d.id !== 'resin') { PS.audio.play('deny'); PS.ui.setMiniLog('K gathers resin drops: aim at an Elemi tree in the rainforest (amber drops on the bark).'); return; }
    if (PS.world.getFelledState(d.nodeId)) { PS.audio.play('deny'); PS.ui.setMiniLog('The tree is down: no fresh resin drops on it.'); return; }
    const tid = d.nodeId + '_tears';
    if (PS.state.isNodeDepleted(tid)) { PS.audio.play('deny'); PS.ui.setMiniLog(`No hardened drops left on this tree. New ones form in ~${PS.state.getNodeDaysLeft(tid).toFixed(1)}d (or tap the bark with a blade: LMB).`); return; }
    if (packFull('resin')) return;
    PS.sim.advanceMinutes(10, { exertion: 0.06 });
    PS.state.addItem('resin', 1, 0, 'pack'); PS.state.depleteNode(tid, 2);
    PS.audio.play('study');
    PS.ui.setMiniLog('Picked 1× Elemi Resin: hardened amber drops from old bark wounds, the tree unharmed (10m). New drops form in 2 days.', 'resin');
    PS.state.saveGame(); PS.ui.updateHUD();
  }

  function init() {
    window.addEventListener('blur', clearHeldKeys);
    // Drag a saved game (.json) onto the window to load it
    window.addEventListener('dragover', e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
    window.addEventListener('drop', e => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;
      e.preventDefault();
      if (/\.json$|\.txt$/i.test(f.name) || f.type === 'application/json') PS.state.importSaveFile(f);
      else PS.ui.showToast('Drop a saved game (.json) here to load it.');
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearHeldKeys(); });

    window.addEventListener('keydown', e => {
      if (isTypingInField()) return;
      const openBackdrop = document.querySelector('.modal-backdrop.open');
      const k = e.key.toLowerCase();

      if (openBackdrop) {
        if (e.code === 'Escape') { PS.ui.closeAllModals(); return; }
        if (e.key === 'F1') { e.preventDefault(); if (openBackdrop.id === 'adviceModal') PS.ui.closeModal('adviceModal'); return; }
        if (e.key === 'F2') { e.preventDefault(); if (openBackdrop.id === 'helpModal') PS.ui.closeModal('helpModal'); return; }
        const closeMap = { u: 'introModal', m: 'mapModal', g: 'guideModal', j: 'guideModal', h: 'homesteadModal', b: 'invModal', c: 'invModal' };
        if (closeMap[k] && openBackdrop.id === closeMap[k]) { PS.ui.closeModal(closeMap[k]); return; }
        return;
      }
      if (e.code === 'Escape' && !PS.world.isGhostActive() && PS.ui.putAwaySeed()) return;
      if (e.code === 'Escape' && PS.world.isGhostActive()) {
        PS.world.cancelGhostBuild(); PS.ui.showToast('Cancelled structure placement.'); return;
      }

      if (e.key === 'F1') { e.preventDefault(); PS.ui.openModal('adviceModal'); return; }
      // F2: controls & guide (a key without Shift; the same in Mesa Station)
      if (e.key === 'F2') { e.preventDefault(); PS.ui.openModal('helpModal'); return; }
      if (e.code === 'Escape') PS.ui.closeActionMenu();
      keys[k] = true; keys[e.code] = true;
      if (e.code === 'Space' && document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (k === 'f') { e.preventDefault(); toggleFullscreen(); }
      else if (k === 'p') { e.preventDefault(); togglePointerLock(); }
      else if (k === 'l') { e.preventDefault(); if (!e.repeat) actionL(); }
      else if (k === 'r') { e.preventDefault(); if (!e.repeat) actionR(); }
      else if (k === 'q') { e.preventDefault(); PS.ui.putAwaySeed(); }
      else if (k === 't') { e.preventDefault(); if (!e.repeat) actionT(); }
      else if (k === 'k') { e.preventDefault(); if (!e.repeat) actionK(); }
      else if (k === 'i') { e.preventDefault(); PS.ui.inspectTargetInSight(); }
      else if (k === 'e') { e.preventDefault(); if (!e.repeat) actionE(); }
      else if (e.code === 'Space') { e.preventDefault(); }
      else if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) cycleHeld(); }
      else if (k === 'b') { e.preventDefault(); PS.ui.openModal('invModal', 'pack'); }
      else if (k === 'c') { e.preventDefault(); PS.ui.openModal('invModal', 'tools'); }
      else if (k === 'h') {   // at a building site H opens the site, elsewhere the Homestead
        e.preventDefault();
        const st = PS.state.get(), t = PS.world.getCurrentTarget().target, td = t && t.userData;
        let idx = td && td.kind === 'structure' && st.built[td.builtIdx] && st.built[td.builtIdx].type === 'site' ? td.builtIdx : -1;
        if (idx < 0) { let best = 6; st.built.forEach((b, i) => { const d = Math.hypot(b.x - st.player.x, b.z - st.player.z); if (b.type === 'site' && d < best) { best = d; idx = i; } }); }
        if (idx >= 0) PS.ui.openStructurePanel(idx); else PS.ui.openModal('homesteadModal', 'ecology');
      }
      else if (k === 'g') { e.preventDefault(); PS.ui.openModal('guideModal', 'guide'); }
      else if (k === 'j') { e.preventDefault(); PS.ui.openModal('guideModal', 'journal'); }
      else if (k === 'm') { e.preventDefault(); PS.ui.openModal('mapModal'); }
      else if (k === 'o') { e.preventDefault(); if (!e.repeat) PS.ui.whereAmI(); }
      else if (k === 'n') { e.preventDefault(); if (!e.repeat) PS.ui.requestNewGame(); }
      else if (k === 'u') { e.preventDefault(); if (!e.repeat) PS.ui.showIntro(); }
      else if (k === 'v') { e.preventDefault(); if (!e.repeat) PS.ui.toggleHudPart('all'); }
      else if (k === '+' || k === '=' || e.code === 'NumpadAdd' || k === '-' || e.code === 'NumpadSubtract') {   // time speed (same keys in Mesa Station)
        e.preventDefault();
        const SP = [0, 1, 60, 360, 1440], st = PS.state.get(), up = !(k === '-' || e.code === 'NumpadSubtract');
        let i = SP.indexOf(st.speed); if (i < 0) i = 1;
        PS.ui.setSpeed(SP[Math.max(0, Math.min(SP.length - 1, i + (up ? 1 : -1)))]);
        PS.ui.showToast(st.speed ? `Time: ${st.speed}×` : 'Clock paused');
      }
      else if (k >= '1' && k <= '9') {
        const picked = PS.state.selectToolIndex(parseInt(k, 10) - 1);
        if (picked) { PS.audio.play('equip'); PS.ui.showToast(`Held: ${picked.icon} ${picked.name}`); PS.ui.updateHUD(); }
      }
    });

    window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; keys[e.code] = false; });

    const vp = document.getElementById('viewport');
    initTouch();
    // Touch on the scene: drag = look around, short tap = use what you tapped
    vp.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch' || lookTouch || document.querySelector('.modal-backdrop.open')) return;
      lookTouch = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
    });
    window.addEventListener('pointermove', e => {
      if (!lookTouch || e.pointerId !== lookTouch.id) return;
      const cfg = PS.state.get().controls, sens = 0.0055 * cfg.sensitivity, ySign = cfg.invertY ? -1 : 1;
      targetYaw -= (e.clientX - lookTouch.x) * sens;
      targetPitch = Math.max(-1.30, Math.min(pMax(1.30), targetPitch - (e.clientY - lookTouch.y) * sens * ySign));
      lookTouch.x = e.clientX; lookTouch.y = e.clientY;
    });
    const endLook = e => {
      if (!lookTouch || e.pointerId !== lookTouch.id) return;
      const tap = Math.hypot(e.clientX - lookTouch.sx, e.clientY - lookTouch.sy) < 12 && performance.now() - lookTouch.t < 350;
      lookTouch = null;
      if (!tap || e.type === 'pointercancel' || document.querySelector('.modal-backdrop.open')) return;
      if (PS.world.isGhostActive()) { PS.world.confirmGhostBuild(); return; }
      const rect = vp.getBoundingClientRect();
      const hit = PS.world.raycastFromNDC(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      interactWithTarget(hit || PS.world.getCurrentTarget().target, 'click');
    };
    window.addEventListener('pointerup', endLook);
    window.addEventListener('pointercancel', endLook);

    /** What a click means: the target at the crosshair, or what lies under a free mouse pointer when the crosshair is on nothing.
        A gecko or spider right under the pointer comes first: the crosshair behind it is nearly always on the shelter. */
    const clickedTarget = e => {
      const t = PS.world.getCurrentTarget().target; if (isPointerLocked) return t;
      const rect = vp.getBoundingClientRect(), hit = PS.world.raycastFromNDC(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      return hit && ['gecko', 'amethyst_spider'].includes(hit.userData.id) ? hit : t || hit;
    };
    vp.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (document.querySelector('.modal-backdrop.open')) return;
      if (PS.world.isGhostActive()) { PS.world.cancelGhostBuild(); PS.ui.showToast('Cancelled structure placement.'); return; }
      const t = clickedTarget(e);
      const lockedNow = !!document.pointerLockElement; if (lockedNow) document.exitPointerLock();
      clearHeldKeys();
      PS.ui.openActionMenu(t, lockedNow ? window.innerWidth / 2 : e.clientX, lockedNow ? window.innerHeight / 2 : e.clientY);
    });

    vp.addEventListener('wheel', e => {
      if (document.querySelector('.modal-backdrop.open')) return;
      e.preventDefault();
      if (PS.world.isGhostActive()) { PS.world.rotateGhost(); return; }
      // two-finger sideways swipe on a touchpad turns the view (same in Mesa Station); the vertical wheel switches tools
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { targetYaw -= e.deltaX * (e.deltaMode === 1 ? 16 : 1) * 0.0026 * PS.state.get().controls.sensitivity; return; }
      const next = PS.state.cycleTool(e.deltaY > 0 ? 1 : -1); PS.audio.play('equip'); PS.ui.showToast(`Held: ${next.icon} ${next.name}`); PS.ui.updateHUD();
    }, { passive: false });

    vp.addEventListener('dblclick', () => {
      if (document.querySelector('.modal-backdrop.open') || PS.world.isGhostActive()) return;
      togglePointerLock();
    });

    // pointerdown covers mouse, touchpad tap/click, touchscreen and pen alike
    vp.addEventListener('pointerdown', e => {
      if (document.querySelector('.modal-backdrop.open')) return;
      if (e.pointerType === 'touch') return;   // handled by the touch look/tap code above
      if (e.button === 0 || e.pointerType === 'pen') {
        if (PS.world.isGhostActive()) { PS.world.confirmGhostBuild(); return; }
        const now = performance.now();
        if (now - lastClickMs < 240) return;
        lastClickMs = now;
        if (!isPointerLocked && !PS.state.get().controls.freeMouse) {
          isDragging = true; lastDragX = e.clientX; lastDragY = e.clientY;
        }
        interactWithTarget(clickedTarget(e), 'click');
      }
    });

    window.addEventListener('pointerup', () => { isDragging = false; });
    window.addEventListener('pointercancel', () => { isDragging = false; });
    vp.addEventListener('mouseenter', () => { mouseInViewport = true; });
    vp.addEventListener('mouseleave', () => { mouseInViewport = false; mouseNormX = 0; mouseNormY = 0; });

    window.addEventListener('mousemove', e => {
      mouseOverHUD = !!(e.target && e.target.closest && e.target.closest('.hud-interactive, .modal-backdrop'));
      if (document.querySelector('.modal-backdrop.open')) { mouseNormX = 0; mouseNormY = 0; return; }
      const s = PS.state.get();
      const cfg = (s && s.controls) ? s.controls : { freeMouse: true, sensitivity: 1.0, smoothness: 0.72, invertY: false, deadzone: 0.28 };
      const ySign = cfg.invertY ? -1 : 1;

      if (isPointerLocked) {
        const sens = 0.0023 * cfg.sensitivity;
        targetYaw -= e.movementX * sens;
        targetPitch = Math.max(-1.30, Math.min(pMax(1.30), targetPitch - e.movementY * sens * ySign));
      } else if (isDragging) {
        const dx = e.clientX - lastDragX, dy = e.clientY - lastDragY;
        lastDragX = e.clientX; lastDragY = e.clientY;
        const sens = 0.0042 * cfg.sensitivity;
        targetYaw -= dx * sens;
        targetPitch = Math.max(-1.30, Math.min(pMax(1.30), targetPitch - dy * sens * ySign));
      } else if (mouseOverHUD || !cfg.freeMouse) {
        mouseNormX = 0; mouseNormY = 0;
      } else {
        const rect = vp.getBoundingClientRect();
        if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          mouseInViewport = true;
          mouseNormX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          mouseNormY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        } else { mouseInViewport = false; mouseNormX = 0; mouseNormY = 0; }
      }
    });

    document.addEventListener('pointerlockchange', () => {
      isPointerLocked = document.pointerLockElement === vp;
      const btn = document.getElementById('btnMouseLook');
      if (btn) btn.classList.toggle('btn-active', isPointerLocked);
      if (!isPointerLocked) { mouseNormX = 0; mouseNormY = 0; }
    });

    document.addEventListener('fullscreenchange', () => {
      const btn = document.getElementById('btnFs');
      if (btn) btn.textContent = document.fullscreenElement ? '✕ F' : '⛶ F';
    });
  }

  function updateCamera(dt) {
    const s = PS.state.get(); if (!s) return;
    const cfg = s.controls, ySign = cfg.invertY ? -1 : 1;
    const keyTurn = (keys['ArrowLeft'] ? 1 : 0) - (keys['ArrowRight'] ? 1 : 0);
    if (keyTurn !== 0) targetYaw += keyTurn * 2.15 * dt;

    if (!touchMode && !isPointerLocked && !isDragging && cfg.freeMouse && mouseInViewport && !mouseOverHUD) {
      const dz = typeof cfg.deadzone === 'number' ? cfg.deadzone : 0.28;
      if (Math.abs(mouseNormX) > dz) {
        const magX = (Math.abs(mouseNormX) - dz) / (1 - dz);
        targetYaw -= Math.sign(mouseNormX) * magX * magX * 2.3 * cfg.sensitivity * dt;
      }
      if (Math.abs(mouseNormY) > dz + 0.08) {
        const magY = (Math.abs(mouseNormY) - (dz + 0.08)) / (1 - (dz + 0.08));
        targetPitch = Math.max(-1.25, Math.min(pMax(1.25), targetPitch - Math.sign(mouseNormY) * magY * magY * 1.45 * cfg.sensitivity * ySign * dt));
      }
    }

    const dampSpeed = 24 - (cfg.smoothness || 0.72) * 18;
    const alpha = 1 - Math.exp(-dampSpeed * dt);
    s.player.yaw += (targetYaw - s.player.yaw) * alpha;
    s.player.pitch += (targetPitch - s.player.pitch) * alpha;
    if (handSwing > 0) handSwing = Math.max(0, handSwing - dt * 5.2);
  }

  function togglePointerLock() {
    const vp = document.getElementById('viewport');
    if (document.pointerLockElement) document.exitPointerLock();
    else if (vp.requestPointerLock) vp.requestPointerLock();
  }

  function toggleFullscreen() {
    const root = document.getElementById('game-root');
    if (!document.fullscreenElement) { if (root.requestFullscreen) root.requestFullscreen().catch(() => {}); }
    else document.exitFullscreen().catch(() => {});
  }

  /** src 'click' = left mouse button or tap: on a plant you have not identified yet it opens the study (I) instead of harvesting. */
  function interactWithTarget(targetObj, src) {
    const s = PS.state.get();
    handSwing = 1.0;
    const tool = PS.state.getEquippedTool(), phys = PS.sim.getPhysiologyMods();

    if (tool.id === 'chiliSpray' && s.gear.chiliSpray > 0) {
      s.gear.chiliSpray--; s.pests.sprayHours = Math.min(72, (s.pests.sprayHours || 0) + 36);
      PS.sim.advanceMinutes(15, { exertion: 0.14 }); PS.audio.play('discover');
      PS.ui.setMiniLog('🌶️ Applied natural Chili Capsaicin Spray (-30% crop insects & -15% raiders for 36h).');
      PS.state.saveGame(); PS.ui.updateHUD(); return;
    }

    if (!targetObj) {
      const b = PS.world.getBiomeAt(s.player.x, s.player.z);
      if (b === 'stream' && PS.sim.isStreamMuddy()) {
        PS.audio.play('deny');
        PS.ui.setMiniLog(`🟤 The stream is brown with flood mud${(s.streamLevel || 0) >= 0.75 ? '' : ` (clears in ~${Math.max(1, Math.round((s.muddyUntil - PS.state.getCurrentTotalDays()) * 24))}h)`}: not fit to drink or to fill a canteen. Drink rainwater from a collector, stored water or a coconut.`);
        return;
      }
      if (b === 'stream' && !PS.world.isInStreamWater(s.player.x, s.player.z) && !PS.world.streamHasWater(s.player.x, s.player.z) && !PS.world.isOnIsland2(s.player.x, s.player.z) && PS.world.getTerrainHeight(s.player.x, s.player.z) < 20) {
        PS.audio.play('deny'); PS.ui.setMiniLog('🏜️ The dry season: here the stream has sunk into the sand. Walk upstream to the deep pools below the forest, or draw water from a well.'); return;
      }
      if (b === 'stream') {
        if (tool.id === 'canteen' || (s.vitals.water > 90 && waterCapacity() > waterHeld())) { fillContainers(); return; }
        else {
          const lv = s.streamLevel || 0, gain = lv <= -0.6 ? 24 : 36, risk = PS.state.getDiffConfig().rawWaterRisk * (lv >= 0.75 ? 2 : 1);
          PS.sim.advanceMinutes(15, { exertion: 0.05 }); s.vitals.water = Math.min(100, s.vitals.water + gain); PS.audio.play('splash');
          if (Math.random() < risk) {
            s.ailments.giUpset = Math.min(100, s.ailments.giUpset + 45); s.vitals.morale = Math.max(0, s.vitals.morale - 10);
            PS.ui.setMiniLog(lv >= 0.75 ? '⚠️ Muddy flood water caused GI Upset. Boil it or collect Rainwater.' : '⚠️ Unpurified stream water caused GI Upset. Boil water or collect Rainwater.');
          } else PS.ui.setMiniLog(lv >= 0.75 ? `💧 Drank muddy flood water (+${gain}% Hydration). Risky: boil it next time.` : lv <= -0.6 ? `💧 The stream is low: a few warm mouthfuls (+${gain}% Hydration, 15 min).` : '💧 Drank fresh water from the stream (+36% Hydration, 15 min).');
        }
        PS.state.saveGame(); PS.ui.updateHUD();
      }
      return;
    }

    const d = targetObj.userData;
    if ((d.kind === 'plant' || d.kind === 'resource') && PS.world.getFelledState(d.nodeId)) {
      const sp = PS.world.getFelledState(d.nodeId) === 'stump' && PS.world.getStumpSprout(d.nodeId, d.id);
      if (sp && sp.leafy) {   // leafy shoots on the stump: cut them for leaves; they grow again
        const fi = PS.DATA.FELL_INFO[d.id], s = PS.state.get(), qty = fi.type === 'shrub' ? 1 : 2;
        PS.sim.advanceMinutes(10, { exertion: 0.15 }); handSwing = 1.0;
        PS.state.addItem(fi.sproutLeaf, qty); s.sproutFrom[d.nodeId] = PS.state.getCurrentTotalDays();
        PS.world.refreshNodeStates(); PS.audio.play('collect');
        PS.ui.setMiniLog(`🌿 Cut the shoots on the stump (10m): ${qty}× ${PS.state.getDisplayName(fi.sproutLeaf)}. They sprout again in about ${fi.sprout} days.`, fi.sproutLeaf);
        PS.state.saveGame(); PS.ui.updateHUD(); return;
      }
      PS.audio.play('deny'); PS.ui.setMiniLog(PS.world.getFelledState(d.nodeId) !== 'stump' ? '🪵 A felled plant: L with the knife strips the leaves, L with the machete cuts the branches.' : PS.world.stumpStatusText(d.nodeId, d.id)); return;
    }
    if (d.kind === 'plant' && src === 'click' && PS.state.getBotanyStage(d.id) < 2) { PS.ui.inspectTargetInSight(); return; }
    if (d.kind === 'plant') {
      if (PS.state.isNodeDepleted(d.nodeId)) {
        PS.audio.play('deny'); PS.ui.setMiniLog(`🌱 This specimen is regrowing (~${PS.state.getNodeDaysLeft(d.nodeId).toFixed(1)}d left). Explore other patches or cultivate in a Garden Bed.`);
        return;
      }
      const p = PS.DATA.PLANTS[d.id], isWoody = (p.id === 'bamboo' || p.id === 'coconut' || p.id === 'sisal');
      if (packFull(p.id)) return;
      if (p.fruitSeason && (p.fruitSeason === 'wet') !== PS.sim.getSeason().wet) { PS.audio.play('deny'); PS.ui.setMiniLog(`🍂 No ripe fruit now: ${PS.state.getDisplayName(p.id)} fruits in the ${p.fruitSeason} season (now: ${PS.sim.getSeason().name.toLowerCase()}).`); return; }
      if (p.id === 'coconut') {   // nobody picks coconuts from a 6 m palm by hand: gather the fallen ones (climbing is in the right-click menu)
        PS.sim.advanceMinutes(10, { exertion: 0.08 });
        PS.state.addItem('coconut', 1, 0, 'pack'); PS.state.journalAdd('plant', 'coconut', 'harvested', 1);
        PS.state.depleteNode(d.nodeId, Math.max(1, (p.regrowDays || 4) / 2)); PS.world.refreshNodeStates(); PS.audio.playHarvest('coconut');
        PS.ui.setMiniLog('🥥 You picked up a fallen coconut from under the palm (10 min). More fall now and then. For a handful of fresh nuts you must climb: right-click the palm.', 'coconut');
        PS.state.saveGame(); PS.ui.updateHUD(); return;
      }
      if (isWoody && !phys.canDoHeavyWork) { PS.ui.setMiniLog(`⚠️ ${phys.heavyWorkReason}`); PS.audio.play('warn'); return; }
      const boosted = (isWoody && (tool.id === 'machete' || tool.id === 'knife')) || (!isWoody && tool.id === 'knife');
      const mins = boosted ? 15 : 25, qty = p.bunch ? p.bunch : (isWoody && tool.id === 'machete') ? 3 : (boosted ? 2 : 1);   // a banana bunch comes off whole: 8 fruits
      PS.sim.advanceMinutes(mins, { exertion: isWoody ? 0.34 : 0.22 });
      PS.state.addItem(p.id, qty, 0, 'pack'); PS.state.journalAdd('plant', p.id, 'harvested', qty);
      if (p.id === 'bamboo' && PS.sim.getSeason().wet) { PS.state.addItem('bamboo_shoot', 1, 0, 'pack'); setTimeout(() => PS.ui.showToast('🎍 Wet season: you also dug up a young bamboo shoot. Never eat it raw: peel and boil it (cyanide).', 'bamboo_shoot'), 400); }
      PS.state.depleteNode(d.nodeId, p.regrowDays || 4);
      PS.world.refreshNodeStates(); PS.audio.playHarvest(p.id);
      PS.ui.setMiniLog(`Harvested ${qty}× ${PS.state.itemName(p.id)} (${mins}m). Regrows in ${p.regrowDays || 4}d • Press [I] to study.`, p.id);
      PS.state.saveGame(); PS.ui.updateHUD();
    } else if (d.kind === 'resource') {
      if (PS.state.isNodeDepleted(d.nodeId)) return;
      { const outId = { resin: 'resin', rattan: 'rattan', chonta: 'chonta', spiny_root: 'spiny_root' }[d.id] || d.id; if (PS.state.getItemDef(outId) && packFull(outId)) return; }
      const JUNGLE = {
        resin: { cut: true, msg: 'Cut the bark of the Elemi tree (Canarium): fragrant resin oozes out and hardens. Glue for tool heads.', out: [['resin', 2, 3]] },
        rattan: { cut: true, msg: 'Cut a spiny rattan cane and stripped the hooked thorns (careful!). Strong lashing; thorns make fish hooks.', out: [['rattan', 1, 2], ['thorns', 3, 4]] },
        chonta: { cut: true, heavy: true, msg: 'Split hard, springy wood from a spiny Peach Palm (chonta): bows and arrow points.', out: [['chonta', 1, 2]] },
        spiny_root: { cut: true, msg: 'Cut a spiny stilt root of the Walking Palm: a ready-made grater.', out: [['spiny_root', 1, 1]] }
      }[d.id];
      if (JUNGLE) {
        if (JUNGLE.cut && !['knife', 'machete'].includes(tool.id)) { PS.audio.play('deny'); PS.ui.setMiniLog(`Equip the knife or machete to cut ${d.name}. Spines and bark need a blade.`); return; }
        if (JUNGLE.heavy && !phys.canDoHeavyWork) { PS.ui.setMiniLog(`⚠️ ${phys.heavyWorkReason}`); PS.audio.play('warn'); return; }
        const mach = tool.id === 'machete', mins = mach ? 20 : 30, got = JUNGLE.out.map(([id, a, b]) => [id, mach ? b : a]);
        PS.sim.advanceMinutes(mins, { exertion: 0.3 }); got.forEach(([id, q]) => PS.state.addItem(id, q, 0, 'pack'));
        PS.state.depleteNode(d.nodeId, 3.0); PS.world.refreshNodeStates(); PS.audio.play('chop');
        PS.ui.setMiniLog(`${got.map(([id, q]) => `${q}× ${PS.state.itemName(id)}`).join(' + ')} (${mins}m). ${JUNGLE.msg}`, got[0][0]);
        PS.state.saveGame(); PS.ui.updateHUD(); return;
      }
      if ((d.id === 'stones' || d.id === 'basalt' || d.id === 'clay' || d.id === 'log') && !phys.canDoHeavyWork) { PS.ui.setMiniLog(`⚠️ ${phys.heavyWorkReason}`); PS.audio.play('warn'); return; }
      const fast = tool.id === 'machete' && !['stones', 'basalt', 'flint', 'obsidian', 'clay', 'log'].includes(d.id), mins = d.id === 'log' ? 25 : (fast ? 15 : 20), qty = (d.id === 'flint' || d.id === 'obsidian' || d.id === 'log') ? 1 : (fast ? 3 : 2);
      const soaked = d.id === 'firewood' && s.weather === 'Tropical Rainstorm';   // driftwood lying on the ground is wet in the rain; dead branches cut from a standing tree stay dry
      PS.sim.advanceMinutes(mins, { exertion: 0.24 }); PS.state.addItem(soaked ? 'wet_wood' : d.id === 'log' ? 'driftwood_log' : d.id, qty, 0, 'pack');
      if (soaked) { PS.state.depleteNode(d.nodeId, 3.0); PS.world.refreshNodeStates(); PS.audio.play('chop'); PS.ui.setMiniLog(`Collected ${qty}× Wet Wood (${mins}m): driftwood lying in the rain is soaked. It dries in 2 days out of the rain. Dead branches cut from a standing tree stay dry even now.`, 'wet_wood'); PS.state.saveGame(); PS.ui.updateHUD(); return; }
      if (d.id === 'log') {   // driftwood logs wash ashore one at a time: the next one 3 days after the last one queued
        const wn = s.worldNodes || {}, now = PS.state.getCurrentTotalDays();
        const last = Object.keys(wn).filter(k => k.indexOf('res_log_') === 0 && k !== d.nodeId).reduce((m, k) => Math.max(m, wn[k]), now);
        const days = last + 3 - now; PS.state.depleteNode(d.nodeId, days);
        PS.world.refreshNodeStates(); PS.audio.play('chop');
        PS.ui.setMiniLog(`You drag the driftwood log behind you (${mins}m): a hundred kilos of dry timber, one at a time and slowly. Take it to a building site or the beach: three of these make a raft. The sea washes one log ashore every 3 days: this spot gets a new one in ~${days.toFixed(1)}d.`, 'driftwood_log');
        PS.state.saveGame(); PS.ui.updateHUD(); return;
      }
      PS.state.depleteNode(d.nodeId, 3.0); PS.world.refreshNodeStates(); PS.audio.play('chop');
      PS.ui.setMiniLog(`Collected ${qty}× ${d.name} (${mins}m). More washes ashore/resets over time.`, d.id);
      PS.state.saveGame(); PS.ui.updateHUD();
    } else if (d.kind === 'fauna') {
      const f = PS.DATA.FAUNA[d.id];
      PS.state.journalSee('fauna', f.id);
      if (f.id === 'amethyst_spider') {   // LMB is a swat: warn first, the second click within 8 s kills it
        const tame = s.pets.tamed.some(p => p.nodeId === d.nodeId);
        if (tame) { askSpider(); return; }
        if (PS.state.countItem('moths', 'pack') > 0) { offerFood(targetObj); return; }   // you came with moths: hold one out, never swat
        if (swatWarn.nodeId !== d.nodeId || Date.now() > swatWarn.until) {
          swatWarn = { nodeId: d.nodeId, until: Date.now() + 8000 }; PS.audio.play('warn');
          PS.ui.setMiniLog('🕷️ Swat it? It is harmless to you and eats mosquitoes. Right-click → Offer food to win it over. Click again within 8 s to swat it anyway.', 'fauna_amethyst_spider'); return;
        }
        swatWarn = { nodeId: null, until: 0 };
        const b = s.built[d.homeIdx]; if (b) { b.spider = false; b.spiderGone = PS.state.getCurrentTotalDays() + 15; }
        delete s.pets.trust[d.nodeId]; s.vitals.morale = Math.max(0, s.vitals.morale - 6); PS.audio.play('chop');
        PS.ui.setMiniLog('🕷️ You swatted the spider. Its web hangs empty; the mosquitoes will be glad. Another spider may move in after a couple of weeks.', 'fauna_amethyst_spider');
        PS.world.refreshNodeStates(); PS.state.saveGame(); PS.ui.updateHUD(); return;
      }
      if (f.id === 'cone_snail') {
        PS.audio.play('warn'); PS.ui.setMiniLog('🐚 Hands off! A cone snail: it shoots a venom harpoon from its narrow end, and the venom can kill. Look, learn its pattern, never touch. Press I for notes.', 'fauna_cone_snail');
        return;
      }
            if (f.id === 'flying_fox') {
        PS.audio.play('deny'); PS.ui.setMiniLog('🦇 Flying foxes are protected and never food. They pollinate night flowers and spread fruit seeds over the island. Press I for notes on them.', 'fauna_flying_fox');
        return;
      }
      if (f.id === 'gecko') {
        PS.audio.play('deny'); PS.ui.setMiniLog(s.pets.tamed.some(p => p.nodeId === d.nodeId) ? `${PS.ui.petTitle(d.nodeId, '🦎 Your gecko')}. It keeps the mosquitoes down. Right-click to name it.` : '🦎 Geckos are friends, never food. To tame one: right-click → Offer food (ripe sweet fruit).');
        return;
      }
      if (f.id === 'tortoise') {
        if (['knife', 'spear', 'machete', 'bow'].includes(tool.id)) { PS.audio.play('deny'); PS.ui.setMiniLog('🐢 Tortoises are gentle homestead pets, never food. Right-click → Offer food.'); return; }
        feedTortoise(); return;
      }
      const fs = s.gear.flintSpear && tool.id === 'spear' ? 1 : 0;   // the obsidian point goes in more easily: 10 minutes less, still one animal per thrust
      if (f.id === 'fish') {
        const hooks = tool.id === 'hooks';
        const mins = tool.id === 'spear' ? 30 - fs * 10 : (hooks ? 35 : 45), qty = tool.id === 'spear' ? 1 : (hooks ? 2 : 1);   // one thrust of the spear takes one fish
        PS.sim.advanceMinutes(mins, { exertion: 0.34 }); PS.state.addItem('raw_fish', qty, 0, 'pack');
        PS.state.depleteNode(d.nodeId, f.respawnDays); PS.world.refreshNodeStates(); PS.audio.play('splash'); PS.audio.faunaSound('fish'); PS.state.journalAdd('fauna', 'fish', 'caught', qty);
        PS.ui.setMiniLog(`Caught ${qty}× Raw Reef Fish with ${tool.name} (${mins}m). Grill or cure with Calamansi.`, 'raw_fish');
        if (hooks) {
          const iron = s.gear.ironHooks, left = PS.state.wearHooks();
          if (!left) PS.ui.showToast(iron ? '🎣 The last iron hook has rusted through and snapped. Make new hooks from rattan thorns (Craft: 3 thorns, 2 cord).' : '🎣 The last thorn has snapped: the hooks are worn out. Make a new set (Craft: 3 thorns, 2 cord).', 'tool_hooks');
          else if (left === 2) PS.ui.showToast(`🎣 Your ${iron ? 'iron hooks are nearly rusted through' : 'thorn hooks are getting blunt'}: 2 catches left.`, 'tool_hooks');
        }
      } else if (f.id === 'crab') {
        PS.sim.advanceMinutes(tool.id === 'spear' ? 20 - fs * 5 : 20, { exertion: 0.24 }); PS.state.addItem('raw_crab', 1, 0, 'pack');
        PS.state.depleteNode(d.nodeId, f.respawnDays); PS.world.refreshNodeStates(); PS.audio.faunaSound('crab'); PS.audio.play('collect'); PS.state.journalAdd('fauna', 'crab', 'caught');
        PS.ui.setMiniLog('Gathered Edible Island Crab (20m). Roast over fire for safe protein & electrolytes.', 'raw_crab');
      } else if (f.id === 'rodent') {
        if (s.pets.tamed.some(p => p.nodeId === d.nodeId)) { PS.audio.play('deny'); PS.ui.setMiniLog(`${PS.ui.petTitle(d.nodeId, '🐀 This is your tame rat')}. Right-click to name it.`); return; }
        if (src !== 'hunt') {   // a click on a wild rat opens its menu (offer food to tame it, or hunt it): no rat is killed by a stray click
          PS.ui.openActionMenu(targetObj, window.innerWidth / 2, window.innerHeight / 2); return;
        }
        const now = PS.state.getCurrentTotalDays();
        Object.keys(s.pets.trust).forEach(k => { if (k.indexOf('fauna_rodent') === 0) { s.pets.trust[k] = Math.floor(s.pets.trust[k] / 2); s.pets.hostile[k] = now + 1; } });   // the others saw it
        s.pets.hostile[d.nodeId] = now + 3; delete s.pets.trust[d.nodeId];
        const mins = tool.id === 'bow' ? 15 : (tool.id === 'spear' ? 25 - fs * 10 : 40), rq = 1;   // one thrust or one arrow: one animal
        PS.sim.advanceMinutes(mins, { exertion: 0.32 }); PS.state.addItem('raw_rodent', rq, 0, 'pack');
        PS.state.depleteNode(d.nodeId, f.respawnDays); PS.world.refreshNodeStates(); PS.audio.faunaSound('rodent'); PS.audio.play('collect'); PS.state.journalAdd('fauna', 'rodent', 'caught');
        PS.ui.setMiniLog(`Caught ${rq}× Small Game (${mins}m). Build Rodent Snares for effortless passive catching.`, 'raw_rodent');
      }
      PS.state.saveGame(); PS.ui.updateHUD();
    } else if (d.kind === 'structure') {
      const b = s.built[d.builtIdx];
      if (b && b.type === 'garden' && PS.state.getHeldSeed() && PS.ui.sowHeldSeed(d.builtIdx)) return;
      if (b && b.type === 'campfire' && !s.fire.lit && PS.state.getTorchMinutes() > 0) {
        const res = PS.sim.lightCampfire(d.builtIdx, 'torch');
        if (res.ok) PS.state.dropTorch();
        PS.ui.setMiniLog(res.msg); PS.ui.updateHUD(); return;
      }
      if (b && b.type === 'campfire' && !s.fire.lit && tool.id === 'knife' && PS.state.countItem('flint', 'pack') > 0) {
        const res = PS.sim.lightCampfire(d.builtIdx, 'flint');
        PS.ui.setMiniLog(res.msg); PS.ui.updateHUD(); return;
      }
      if (b && b.type === 'campfire' && !s.fire.lit && tool.id === 'lighter') {
        const res = PS.sim.lightCampfire(d.builtIdx, 'lighter');
        PS.ui.setMiniLog(res.msg); PS.ui.updateHUD(); return;
      }
      PS.ui.openStructurePanel(d.builtIdx);
    } else if (d.kind === 'crate') {
      PS.story.openCrate();
    } else if (d.kind === 'vent') {
      PS.ui.lightBranchAtVent(d);
    } else if (d.kind === 'pile') {
      PS.ui.openPile(d.pileId);
    }
  }

  return {
    canCutJungleLeaves, cutJungleLeaves, jungleTreeOffer, waterRoom: () => Math.max(0, waterCapacity() - waterHeld()), soakFoot, climbPalm, fillContainers, catchMoths, askSpider, canDragLog, dragLog, DRAG_MINS,
    init, updateCamera, syncCameraTargets, clearHeldKeys, togglePointerLock, toggleFullscreen,
    getKeys: () => keys, isSprinting: () => !!keys['Space'] || touchRun, getTouchMove: () => touchMove, isTouchMode: () => touchMode, actionE, actionR, actionT, trunkLogs, chopTrunk, WET_PER_LOG, CHOP_MINS, actionL, actionK, offerFood, cycleHeld, interact: (obj, src) => interactWithTarget(obj, src || 'click'), plantMaterialInfo, getHandSwing: () => handSwing
  };
})();
