/* ============================================================================
   js/story.js — Level 2: the settlers' crate, the gnawed diary to complete,
   boats (raft, dugout canoe), the crossing to the neighbouring island and
   the voyage back to civilisation.
   ============================================================================ */
window.PS = window.PS || {};

PS.story = (function () {
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const snd = k => { if (PS.audio) PS.audio.play(k); };

  function L2() {
    const s = PS.state.get(); if (!s) return null;
    if (!s.level2 || typeof s.level2 !== 'object') s.level2 = {};
    const l = s.level2;
    if (typeof l.spot !== 'number') l.spot = Math.floor(Math.random() * 4);
    if (!l.gaps) l.gaps = {};
    return l;
  }

  /* ---------- The diary of the naturalist of the brig Kestrel (1823), torn and gnawed by rats ---------- */
  // [[answer|other|other]] = a gap to fill; ▓ = eaten away
  const PAGES = [
    { id: 'wreck', title: 'Page 1 — The wreck', text: '14th March 1823. The ▓▓▓ of the Kestrel broke on the reef in the night and I alone reached the [[beach|ridge|crater|stream]]. Above the bay stand the walls of an old [[plantation|harbour|church|fort]]; the colonists left long ago, but their crops still grow wild among the ▓▓▓▓ trees.' },
    { id: 'rope', title: 'Page 2 — Fire and rope', text: 'Rope first. The beach [[hibiscus|mango|almond|taro]] gives the best cord: peel the inner bark, the [[bast|pith|husk|resin]], and twist it while it is still wet. In the gravel of the stream lie pale translucent stones that [[spark|melt|float|bend]] against the steel of a knife.' },
    { id: 'poison', title: 'Page 3 — A warning', text: 'To whoever reads this: a tree on the shore bears fruit just like a mango, but every torn leaf bleeds [[milky|clear|yellow|sweet]] sap. Its seed killed my ▓▓▓. The true mango bleeds [[resin|milk|water|oil]]. Trust the sap, not the [[taste|colour|size|smell]].' },
    { id: 'garden', title: 'Page 4 — The other island', text: 'On clear mornings I see a second island to the [[north-east|south-west|north-west|south-east]], perhaps two miles off, with grey [[granite|coral|lava|chalk]] domes. The Company kept its spice [[garden|prison|harbour|mine]] there: avocado, jackfruit, star fruit, soursop, peanuts, ▓▓▓▓▓ and aloe.', unlock: 'island' },
    { id: 'crossing', title: 'Page 5 — The crossing', text: 'The reef breaks every craft at low water. Only off the mouth of the stream is there a gap in the coral, and even there a sand bar closes it at the ebb. Go out only at [[high|low]] water, when the tide stands still; the sailors call it [[slack|neap|spring|ebb]] water. Never in a storm, never after noon, and take water for a whole [[day|week|hour|month]].', unlock: 'route' },
    { id: 'boats', title: 'Page 6 — Boats', text: 'A raft of [[bamboo|pandanus|papaya]] canes lashed with cord carries one man in calm weather. Better a dugout: fell a [[takamaka|banana|noni|papaya]], burn the log hollow and scrape it with an [[adze|awl|oar|net]]. An [[outrigger|anchor|keel|oar]] keeps it from rolling over.' },
    { id: 'home', title: 'Page 7 — Home', text: 'Ships call at the harbour of the main island, three days\' sail to the [[west|east|north|south]] before the trade wind. With a [[sail|anchor|rudder|lamp]], water for every day and food that [[keeps|melts|ripens|grows]] (dried fruit, smoked fish), a good canoe could make it. I am too ▓▓▓ to try.', unlock: 'voyage' }
  ];
  const GAP = /\[\[([^\]]+)\]\]/g;
  function pageGaps(p) { const g = []; let m; GAP.lastIndex = 0; while ((m = GAP.exec(p.text))) g.push(m[1].split('|')); return g; }
  function pageDone(p) { const l = L2(); return pageGaps(p).every((opts, i) => l.gaps[p.id + i] === opts[0]); }
  const unlocked = key => { const l = L2(); return !!l && PAGES.some(p => p.unlock === key && pageDone(p)) && !!l.diary; };

  function renderDiary() {
    const l = L2(); if (!l.diary) return '<div class="card-desc">You have not found any diary yet.</div>';
    const done = PAGES.filter(pageDone).length;
    let h = `<p class="card-desc" style="margin-bottom:8px;">A naturalist\'s diary from the settlers\' crate: soaked, torn and gnawed by rats. Fill the gaps from what you have learned on the island. <strong>${done} / ${PAGES.length} pages restored.</strong></p>`;
    PAGES.forEach(p => {
      let i = 0; const ok = pageDone(p);
      const body = esc(p.text).replace(/\[\[([^\]]+)\]\]/g, (_, grp) => {
        const opts = grp.split('|'), k = p.id + (i++), cur = l.gaps[k] || '', sorted = opts.slice().sort();
        if (cur === opts[0]) return `<b class="dg-ok">${opts[0]}</b>`;
        return `<select class="dg-sel ${cur ? 'dg-bad' : ''}" onchange="PS.story.setGap('${k}',this.value)"><option value="">…</option>${sorted.map(o => `<option ${cur === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
      }).replace(/▓+/g, m => `<span class="dg-eaten">${m}</span>`);
      h += `<div class="diary-page ${ok ? 'dp-done' : ''}"><div class="dp-title">${p.title} ${ok ? '✅' : ''} ${PS.notebook.sayBtn(p.text.replace(GAP, (_, g) => g.split('|')[0]).replace(/▓+/g, '…'), 'Listen to the page')}</div><div class="dp-text">${body}</div>${ok && p.unlock ? `<div class="dp-unlock">${{ island: '🗺️ The neighbouring island is marked on your map.', route: '⛵ You know how to cross the reef: you may sail to the other island.', voyage: '🌅 You know the way home.' }[p.unlock]}</div>` : ''}</div>`;
    });
    return h;
  }
  function setGap(k, v) {
    const l = L2(), pid = PAGES.find(p => k.startsWith(p.id)), was = pid && pageDone(pid);
    l.gaps[k] = v; PS.state.saveGame();
    if (pid && !was && pageDone(pid)) { snd('discover'); const s = PS.state.get(); s.vitals.morale = Math.min(100, s.vitals.morale + 4); if (PS.ui) PS.ui.showToast(`📜 ${pid.title} restored.`); }
    else if (v) snd(pid && pageGaps(pid)[+k.slice(pid.id.length)][0] === v ? 'study' : 'deny');
    const el = document.getElementById('guideBody'); if (el && PS.ui) PS.ui.setGuideTab('diary');
  }

  /* ---------- The crate ---------- */
  function openCrate() {
    const s = PS.state.get(), l = L2(); if (l.crateOpened) return;
    PS.sim.advanceMinutes(20, { exertion: 0.2 });
    l.crateOpened = true; l.map = true; l.diary = true;
    PS.state.addItem('sailcloth', 1, 0, 'pack'); PS.state.addItem('cordage', 4, 0, 'pack'); PS.state.addItem('bottle', 1, 0, 'pack');
    PS.state.giveHooks(true); s.gear.steelMachete = true; PS.state.replaceTool('machete'); s.gear.adze = true;
    s.vitals.morale = Math.min(100, s.vitals.morale + 15);
    PS.state.saveGame(); if (PS.world) PS.world.refreshNodeStates(); snd('discover');
    const at = PS.world.crateSpots()[l.spot].where;
    document.getElementById('awayTitle').textContent = '📦 The settlers\' crate';
    document.getElementById('awayBody').innerHTML = `<div class="card"><div class="card-desc" style="color:var(--text);font-size:0.88rem;line-height:1.5;">You pried open the rotten lid of the crate ${esc(at)}. Inside, wrapped in oiled canvas:<br>
      • <strong>a map of the islands</strong>, drawn by hand<br>• <strong>a diary</strong>, soaked and gnawed by rats<br>• a rusty but sharp <strong>adze</strong> (for hollowing logs) and an old steel <strong>machete</strong><br>• iron <strong>fish hooks</strong>, 4 coils of <strong>rope</strong>, a thick <strong>glass bottle</strong><br>• and the canvas itself: <strong>old sailcloth</strong>, enough for one small sail.</div></div>
      <div class="row" style="margin-top:8px;"><button class="btn btn-gold" onclick="PS.ui.closeModal('awayModal');PS.ui.openModal('guideModal','diary')">📜 Read the diary</button><button class="btn" onclick="PS.ui.closeModal('awayModal');PS.ui.openModal('mapModal')">🗺️ Look at the map</button></div>`;
    PS.ui.openModal('awayModal'); PS.ui.updateHUD();
  }
  /** Where the crate is, for the tame rat's nose and the compass. */
  function cratePos() { const l = L2(); if (!l || l.crateOpened) return null; return PS.world.crateSpots()[l.spot]; }

  /* ---------- Boats ---------- */
  const onIsland2 = () => { const s = PS.state.get(); return PS.world.isOnIsland2(s.player.x, s.player.z); };
  /* Every boat leaves the main island and comes back to it through the gap in the reef off the stream mouth (fresh water and silt
     keep the coral from growing there). From anywhere else on the beach you first paddle along the shore inside the reef. */
  const ang = (x, z) => Math.atan2(z, x), dAng = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
  /** Metres paddled inside the reef from (x, z) to the gap, and out through it. */
  function lagoonLeg(x, z) { const G = PS.ship.gap(), r = Math.hypot(G.mouth.x, G.mouth.z); return r * dAng(ang(x, z), ang(G.mouth.x, G.mouth.z)) + Math.hypot(G.out.x - G.mouth.x, G.out.z - G.mouth.z); }
  /** Metres from just outside the gap round the island to the landing on the neighbouring island. */
  function seaLeg() {
    const G = PS.ship.gap(), Ro = Math.hypot(G.out.x, G.out.z), a2 = ang(PS.world.I2.x, PS.world.I2.z), L2 = PS.world.landingPoint(2);
    const px = Math.cos(a2) * Ro, pz = Math.sin(a2) * Ro;
    return Ro * dAng(ang(G.out.x, G.out.z), a2) + Math.hypot(L2.x - px, L2.z - pz);
  }
  /** Minutes to paddle m metres along the island (raft about 0.5 m/s, dugout about 1.2 m/s). */
  const paddleMins = (m, raft) => Math.round(m / (raft ? 30 : 72));
  /** The crossing: the strait itself (raft 4 h, canoe 2 h; about two miles in the diary), plus the way round the island from the gap. */
  function crossMins(raft) { const A = PS.world.landingPoint(1), B = PS.world.landingPoint(2), D0 = Math.hypot(A.x - B.x, A.z - B.z); return (raft ? 240 : 120) + paddleMins(Math.max(0, seaLeg() - D0), raft); }
  const hm = m => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
  /** Bring a boat (and you) to rest on the beach beside the stream mouth. */
  function landAtGap(b) { const G = PS.ship.gap(), s = PS.state.get(); s.player.x = G.beach.x; s.player.z = G.beach.z; if (b) { const sp = PS.ship.drySpotNear(G.beach.x + 3, G.beach.z + 2, 12) || G.beach; b.x = sp.x; b.z = sp.z; b.y = PS.world.getTerrainHeight(b.x, b.z); } }
  const drinks = () => PS.state.countItem('clean_water', 'pack') + PS.state.countItem('coconut', 'pack') + PS.state.countItem('electrolyte_drink', 'pack');
  const foodKcal = () => PS.state.get().inventory.reduce((t, i) => { const d = PS.state.getItemDef(i.id); return t + (d.cat !== 'Drink' && d.kcal && d.edibleRaw && !d.toxicRaw && !d.poison ? d.kcal * i.qty : 0); }, 0);
  function conditions(kind) {
    const s = PS.state.get(), l = L2(), hr = s.minuteOfDay / 60, tide = PS.world.getTideInfo(), C = [];
    const c = (ok, txt) => C.push({ ok, txt });
    if (kind === 'cross') {
      c(!!l.map && unlocked('island'), 'The map, and the diary page on the other island restored (page 4)');
      c(unlocked('route'), 'You know how to cross the reef (diary page 5)');
    } else if (kind === 'ship') {
      c(!!(PS.ship && PS.ship.waiting()), 'A ship waits at anchor beyond the reef');
    } else {
      c(unlocked('voyage'), 'You know the way home (diary page 7)');
      c(drinks() >= 8, `Water for three days: 8 drinks (water, coconuts) in the Backpack (you have ${drinks()})`);
      c(foodKcal() >= 6000, `Food for the voyage: 6,000 kcal in the Backpack (you have ${Math.round(foodKcal())})`);
    }
    if (kind !== 'ship') c(hr >= 5.5 && hr <= 12, 'Set out in the morning (05:30–12:00)');
    c(tide.frac > 0.7, `High water: the sand bar in the gap off the stream mouth can be passed (now ${Math.round(tide.frac * 100)} % of high water; next high water in ${Math.floor(tide.high / 60)} h ${Math.round(tide.high % 60)} min)`);
    c(s.weather !== 'Tropical Rainstorm', 'No storm');
    if (kind === 'cross') c(drinks() >= 2, `Water for the day: 2 drinks in the Backpack (you have ${drinks()})`);
    c(s.vitals.stamina >= (kind === 'ship' ? 20 : 40), `Strength to paddle (stamina ${kind === 'ship' ? 20 : 40} % or more)`);
    return C;
  }
  const condList = C => `<ul class="cond-list">${C.map(x => `<li class="${x.ok ? 'c-ok' : 'c-no'}">${x.ok ? '✅' : '❌'} ${x.txt}</li>`).join('')}</ul>`;

  const blade = () => PS.state.get().gear.adze ? 'adze' : 'axe';
  function boatPanel(b, idx) {
    const st = b.stage || 0, raft = b.type === 'raft', here = onIsland2() ? 'the neighbouring island' : 'the main island', there = onIsland2() ? 'the main island' : 'the neighbouring island';
    let h = '';
    if (!raft && st < 3) h += `<div class="card" style="margin-bottom:8px;"><div class="card-title"><span>🛶 Hollow the log</span><span class="tag">${st}/3</span></div><div class="card-desc">Three rounds, and you may change the method each time.<br><strong>Embers:</strong> lay glowing embers from your fire along the top of the log, let them eat into the wood, then scrape out the charcoal with the ${blade()}. 4 h, 2× Dry Wood; the fire must be burning or its embers still glowing.<br><strong>${blade() === 'adze' ? 'Adze' : 'Axe'}:</strong> cut the wood out chip by chip. No fire and no dry wood, but 6 h of harder work.</div><div class="row"><button class="btn btn-gold" onclick="PS.ui.structAction('hollow',${idx})">🔥 Burn with embers (4 h)</button><button class="btn btn-gold" onclick="PS.ui.structAction('hew',${idx})">🪓 Hew with the ${blade()} (6 h)</button></div></div>`;
    else if (!raft && st === 3) h += `<div class="card" style="margin-bottom:8px;"><div class="card-title">🛶 Fit an outrigger</div><div class="card-desc">Two bamboo booms and a float lashed to the hull keep it from rolling over. 3× Bamboo, 4× Cordage, 2 h.</div><button class="btn btn-gold" onclick="PS.ui.structAction('outrigger',${idx})">Fit the outrigger</button></div>`;
    else if (!raft && st === 4) h += `<div class="card" style="margin-bottom:8px;"><div class="card-title">⛵ Rig a sail</div><div class="card-desc">A bamboo mast and the old sailcloth from the crate: with a sail the canoe can go to sea. 1× Old Sailcloth, 2× Bamboo, 3× Cordage, 3 h.</div><button class="btn btn-gold" onclick="PS.ui.structAction('sail',${idx})">Rig the sail</button></div>`;
    const home = !onIsland2(), m = crossMins(raft) + (home ? paddleMins(lagoonLeg(b.x, b.z), raft) : 0);
    if ((raft || st >= 4) && home && PS.ship && PS.ship.waiting()) h += `<div class="card" style="margin-bottom:8px;"><div class="card-title">⚓ Paddle out to the ship</div><div class="card-desc">A ship waits at anchor beyond the reef. Paddle ${lagoonLeg(b.x, b.z) > 120 ? 'along the shore inside the reef to the gap off the stream mouth, then ' : ''}out through the gap to her: about ${hm(paddleMins(lagoonLeg(b.x, b.z) + PS.ship.ANCHOR - 80, raft))}. Your Backpack goes with you.${raft ? ' A raft may capsize in the surf of the gap in a breeze.' : ''}</div>${condList(conditions('ship'))}<button class="btn btn-coral" onclick="PS.ui.structAction('toShip',${idx})">⚓ Paddle out to the ship</button></div>`;
    if (raft || st >= 4) h += `<div class="card" style="margin-bottom:8px;"><div class="card-title">🌊 Cross to ${there}</div><div class="card-desc">You are on ${here}. ${home ? `Every boat leaves through the gap in the reef off the stream mouth${lagoonLeg(b.x, b.z) > 120 ? ': first you paddle along the shore inside the reef to reach it' : ''}, then round the island. ` : 'You land back on the main island through the gap off the stream mouth. '}About ${hm(m)} ${raft ? 'on the slow raft, which may capsize in a breeze' : 'in the canoe with its outrigger, which rarely capsizes'}. The boat stays on the far beach for the way back.</div>${condList(conditions('cross'))}<button class="btn btn-gold" onclick="PS.ui.structAction('cross',${idx})">⛵ Set out</button></div>`;
    if (!raft && st >= 5) h += `<div class="card"><div class="card-title">🌅 Sail for civilisation</div><div class="card-desc">Three days at sea in a dugout. You may also stay: the islands can feed you for ever.</div>${condList(conditions('voyage'))}<button class="btn btn-coral" onclick="PS.ui.structAction('voyage',${idx})">Set sail for home</button></div>`;
    return h;
  }
  function boatAction(act, idx) {
    const s = PS.state.get(), b = s.built[idx]; if (!b) return;
    const need = (cost) => { for (const [k, q] of Object.entries(cost)) if (PS.state.countUsable(k, 'pack') < q) { snd('deny'); PS.ui.showToast(`Need ${PS.state.costName(k)} ×${q} in the Backpack.`); return false; } Object.entries(cost).forEach(([k, q]) => PS.state.removeUsable(k, q, 'pack')); return true; };
    if (act === 'hollow' || act === 'hew') {   // two ways to hollow the log: glowing embers and scraping, or the blade alone
      const burn = act === 'hollow', phys = PS.sim.getPhysiologyMods();
      if (!phys.canDoHeavyWork) { snd('deny'); PS.ui.showToast(`⚠️ ${phys.heavyWorkReason}`); return; }
      if (burn && !s.fire.lit && !(s.fire.embersHours > 0)) { snd('deny'); PS.ui.showToast('🔥 You need glowing embers: light your campfire first, or hew the log with the ' + blade() + '.'); return; }
      if (burn && !need({ firewood: 2 })) return;
      PS.sim.advanceMinutes(burn ? 240 : 360, { exertion: burn ? 0.45 : 0.5 }); b.stage = (b.stage || 0) + 1; b.groove = burn ? 'burnt' : 'hewn';
      PS.ui.showToast(b.stage >= 3 ? '🛶 The hull is hollow: a dugout canoe.' : `${burn ? '🔥' : '🪓'} The groove grows deeper (${b.stage}/3).`);
    }
    else if (act === 'outrigger') { if (!need({ bamboo: 3, cordage: 4 })) return; PS.sim.advanceMinutes(120, { exertion: 0.35 }); b.stage = 4; PS.ui.showToast('🛶 Outrigger fitted: the canoe is ready to cross.'); }
    else if (act === 'sail') { if (!need({ sailcloth: 1, bamboo: 2, cordage: 3 })) return; PS.sim.advanceMinutes(180, { exertion: 0.3 }); b.stage = 5; PS.ui.showToast('⛵ The sail is rigged: the canoe can go to sea.'); }
    else if (act === 'cross') return cross(b, idx);
    else if (act === 'voyage') return voyage(b, idx);
    else if (act === 'toShip') return toShip(b, idx);
    snd('build'); PS.state.saveGame(); PS.world.rebuildBuiltStructures(); PS.ui.openStructurePanel(idx); PS.ui.updateHUD();
  }
  function lose(frac) {   // the sea takes part of what you carry (tools stay tied to your belt)
    const s = PS.state.get(); let n = 0;
    s.inventory.forEach(i => { if (PS.state.getItemDef(i.id).cat === 'Tool') return; const k = Math.floor(i.qty * frac + Math.random() * 0.5); i.qty -= k; n += k; }); s.inventory = s.inventory.filter(i => i.qty > 0); return n;
  }
  function cross(b, idx) {
    const C = conditions('cross'), s = PS.state.get(); if (C.some(x => !x.ok)) { snd('deny'); PS.ui.showToast('Not now: see what is missing in the list.'); return; }
    const raft = b.type === 'raft', to = onIsland2() ? 1 : 2, from = to === 2 ? 1 : 2, mins = crossMins(raft) + (to === 2 ? paddleMins(lagoonLeg(b.x, b.z), raft) : 0);
    const dm = { easy: 0.4, hard: 1, extreme: 1.5 }[s.difficulty] || 1, risk = (raft ? 0.12 : 0.04) * (s.weather === 'Breezy' ? 2 : 1) * dm;
    PS.ui.closeModal('structModal');
    PS.sim.advanceMinutes(mins, { exertion: 0.55 });
    if (Math.random() < risk) {
      const n = lose(0.5);
      if (from === 1) landAtGap(b); else { const lp = PS.world.landingPoint(from); s.player.x = lp.x; s.player.z = lp.z; }
      s.vitals.stamina = 5; s.vitals.water = Math.max(0, s.vitals.water - 20);
      PS.state.saveGame(); PS.world.syncFromState(); snd('splash');
      PS.ui.showToast(`🌊 A gust and a breaking wave: the ${raft ? 'raft' : 'canoe'} capsized. You swam back to the beach you left; the sea took ${n} things from your pack.`);
      return;
    }
    if (to === 1) landAtGap(b);
    else { const lp = PS.world.landingPoint(to); b.x = lp.x + 3; b.z = lp.z + 2; b.y = PS.world.getTerrainHeight(b.x, b.z); s.player.x = lp.x; s.player.z = lp.z; }
    L2()['visited' + to] = true;
    PS.state.saveGame(); PS.world.rebuildBuiltStructures(); PS.world.syncFromState(); snd('discover');
    PS.ui.showToast(to === 2 ? `🏝️ After ${hm(mins)} you landed on the neighbouring island: grey granite domes, and somewhere the old spice garden.` : `🏝️ After ${hm(mins)} you came in over the sand bar in the gap and landed on the beach by the mouth of the stream.`);
  }
  function voyage(b, idx) {
    const C = conditions('voyage'), s = PS.state.get(); if (C.some(x => !x.ok)) { snd('deny'); PS.ui.showToast('Not ready for the open sea: see the list.'); return; }
    PS.ui.closeModal('structModal');
    if (!onIsland2()) PS.sim.advanceMinutes(paddleMins(lagoonLeg(b.x, b.z), false), { exertion: 0.5 });   // out through the gap off the stream mouth
    const ok = Math.random() < ({ easy: 1, hard: 0.85, extreme: 0.7 }[s.difficulty] || 0.85);
    for (let d = 0; d < 3; d++) { PS.sim.advanceMinutes(1440, { exertion: 0.4, noCollapse: true }); ['clean_water', 'coconut', 'electrolyte_drink'].some(id => PS.state.removeItem(id, 1, 'pack').ok); }
    if (!ok) {
      const n = lose(0.6);
      if (onIsland2()) { const lp = PS.world.landingPoint(2); s.player.x = lp.x; s.player.z = lp.z; } else landAtGap(b);
      s.vitals.stamina = 5; s.vitals.morale = Math.max(0, s.vitals.morale - 25);
      PS.state.saveGame(); PS.world.syncFromState(); snd('warn');
      PS.ui.showToast(`🌊 On the second night a squall tore the sail. The current carried you back to the island; ${n} things are lost. The canoe survived: you can try again.`);
      return;
    }
    s.rescued = { day: s.day }; PS.state.saveGame(); snd('discover'); showEnding();
  }
  /** Paddle out to the ship waiting beyond the reef, Backpack and all. */
  function toShip(b, idx) {
    const C = conditions('ship'), s = PS.state.get(); if (C.some(x => !x.ok)) { snd('deny'); PS.ui.showToast('Not now: see what is missing in the list.'); return; }
    const raft = b.type === 'raft', mins = paddleMins(lagoonLeg(b.x, b.z) + PS.ship.ANCHOR - 80, raft);
    PS.ui.closeModal('structModal');
    PS.sim.advanceMinutes(mins, { exertion: 0.5 });
    landAtGap(b); PS.world.rebuildBuiltStructures();   // if you ever come back, the boat lies on the beach by the gap
    const risk = raft ? 0.12 * (s.weather === 'Breezy' ? 2 : 1) * ({ easy: 0.4, hard: 1, extreme: 1.5 }[s.difficulty] || 1) : 0;
    if (Math.random() < risk) {
      const n = lose(0.5); s.vitals.stamina = 5; PS.state.saveGame(); PS.world.syncFromState(); snd('splash');
      PS.ui.showToast(`🌊 A wave in the gap turned the raft over. You dragged it back to the beach; the sea took ${n} things from your pack. The ship still waits: try again, or swim.`);
      return;
    }
    PS.state.saveGame(); PS.world.syncFromState();
    PS.ship.rescue(raft ? 'raft' : 'canoe');
  }
  function showEnding() {
    const s = PS.state.get(), ids = Object.keys(PS.DATA.PLANTS).filter(id => PS.state.getBotanyStage(id) >= 2).length;
    document.getElementById('awayTitle').textContent = '🌅 Home';
    document.getElementById('awayBody').innerHTML = `<div class="card"><div class="card-desc" style="color:var(--text);font-size:0.9rem;line-height:1.5;">On the morning of the fourth day a white line of surf, a church tower, ships at anchor. Fishermen pull your canoe onto the sand and stare at the sailcloth with the name of a ship lost two hundred years ago.<br><br>
      <strong>You survived ${s.day} days.</strong> Species identified: <strong>${ids} / ${Object.keys(PS.DATA.PLANTS).length}</strong> • English words in your notebook: <strong>${PS.notebook.wordCount()}</strong> • Diary pages restored: <strong>${PAGES.filter(pageDone).length} / ${PAGES.length}</strong>.</div></div>
      <div class="row" style="margin-top:8px;"><button class="btn btn-gold" onclick="PS.ui.closeModal('awayModal')">🏝️ Stay on the islands a little longer</button><button class="btn btn-coral" onclick="PS.ui.closeModal('awayModal');PS.ui.requestNewGame()">✨ New shipwreck</button></div>`;
    PS.ui.openModal('awayModal');
  }

  return { L2, PAGES, renderDiary, setGap, openCrate, cratePos, boatPanel, boatAction, unlocked, hasDiary: () => !!(L2() && L2().diary), pagesDone: () => PAGES.filter(pageDone).length };
})();
