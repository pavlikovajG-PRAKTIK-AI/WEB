/* ============================================================================
   js/ui.js — HUD, Action-Preview Target Card, 2-Stage Botany, Storage & Modals
   ============================================================================ */
window.PS = window.PS || {};

PS.ui = (function () {
  let selectedDiff = 'hard', miniLogTimer = null, lastTcIcon = '';
  let lastWeather = null;
  const V = { invTab: 'pack', homeTab: 'ecology', activePileId: null, invFilter: 'all', storeFilter: 'all', invSort: 'name', moveAmt: '1', guideTab: 'guide' };   // panel state shared with the ui-*.js parts
  const WEATHER_IC = { 'Sunny': '☀️', 'Breezy': '🌬️', 'Tropical Rainstorm': '🌧️', 'Afternoon Showers': '🌦️' };
  const WEATHER_NOTE = {
    'Sunny': 'Hot sun: in the open you lose water faster and risk sunburn at midday. The shade of trees cools you.',
    'Breezy': 'Breezy: the wind blows mosquito swarms away.',
    'Afternoon Showers': 'Sun in the morning, a downpour after midday for an hour or two, a fresh evening. Do the outside work and dry the wood before noon.',
    'Tropical Rainstorm': 'Rainstorm: an unsheltered fire burns out fast, rain collectors fill, and the surge can wash items off low ground piles near the shore.'
  };

  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ic = (id, size = 20) => PS.icons.forItem(id, size);
  const snd = kind => { if (PS.audio) PS.audio.play(kind); };

  /** Ingredient chips with icons; red when the Backpack lacks the amount. */
  function costChips(cost) {
    return Object.entries(cost).map(([k, v]) => {
      const have = PS.state.countUsable(k, 'pack'), name = PS.state.costName(k);
      return `<span class="cost-chip ${have >= v ? 'ok' : 'miss'}" data-tip="${k}">${ic(k, 18)}<span>${esc(name)}</span><b>×${v}</b></span>`;
    }).join('');
  }

  /** Share of the materials already in the Backpack, 0..1 (each ingredient counts up to its required amount). */
  function haveShare(cost) {
    const e = Object.entries(cost || {}); if (!e.length) return 1;
    return e.reduce((a, [k, v]) => a + Math.min(1, PS.state.countUsable(k, 'pack') / v), 0) / e.length;
  }

  /** Order cards by what can be done now: ready first, then materials complete but another condition missing (fire, tool, oven), then by share of materials held; done/owned last. Keeps the data order within a group. */
  function byPossibility(list, info) {
    return list.map((r, i) => {
      const o = info(r, i), share = haveShare(r.cost);
      return { r, i, rank: o.done ? -1 : o.ok ? 3 : share >= 1 ? 2 : share };
    }).sort((a, b) => b.rank - a.rank || a.i - b.i);
  }

  function showToast(msg, iconId) {
    const c = document.getElementById('toastContainer'); if (!c) return;
    const el = document.createElement('div'); el.className = 'toast';
    if (iconId) el.innerHTML = ic(iconId, 20) + `<span>${esc(msg)}</span>`; else el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 260); }, 3200);
  }

  function setMiniLog(msg, iconId) {
    const el = document.getElementById('miniLog'); if (!el) return;
    if (iconId) el.innerHTML = ic(iconId, 20) + ' ' + esc(msg); else el.textContent = msg;
    el.classList.add('show');
    clearTimeout(miniLogTimer);
    miniLogTimer = setTimeout(() => el.classList.remove('show'), 6500);
  }

  /** A new tab starts at its first heading too. */
  function bodyToTop(id) { const b = document.getElementById(id); if (b) b.scrollTop = 0; }
  function openModal(id, tab) {
    if (document.pointerLockElement) document.exitPointerLock();
    if (PS.input) PS.input.clearHeldKeys();
    if (PS.world && PS.world.isGhostActive()) PS.world.cancelGhostBuild();
    if (id === 'invModal') { if (tab && tab !== V.invTab) { V.invTab = tab; bodyToTop('invBody'); } renderInvModal(); }
    else if (id === 'homesteadModal') { if (tab && tab !== V.homeTab) { V.homeTab = tab; bodyToTop('homesteadBody'); } renderHomesteadModal(); }
    else if (id === 'guideModal') { if (tab && tab !== V.guideTab) { V.guideTab = tab; bodyToTop('guideBody'); } renderGuideModal(); }
    else if (id === 'sleepModal') renderSleepModal();
    else if (id === 'settingsModal') renderSettingsModal();
    else if (id === 'mapModal') PS.map.open();
    else if (id === 'adviceModal') renderAdvice();
    const el = document.getElementById(id);
    if (el) {
      const opening = !el.classList.contains('open');
      if (opening) snd('open');
      el.classList.add('open');
      if (opening) {   // a dialog always opens at its first heading: scroll every scrolled box inside it back to the top
        const toTop = () => [el, ...el.querySelectorAll('*')].forEach(n => { if (n.scrollTop) n.scrollTop = 0; });
        toTop(); requestAnimationFrame(toTop);
      }
    }
  }

  function hideTip() { const t = document.getElementById('itemTip'); if (t) t.classList.remove('show'); const l = document.getElementById('lensTip'); if (l) l.classList.remove('show'); }
  function closeModal(id) { hideTip(); const el = document.getElementById(id); if (el && el.classList.contains('open')) { el.classList.remove('open'); snd('close'); if (id === 'introModal') introClosed(); } }
  function closeAllModals() {
    hideTip(); closeActionMenu();
    const open = document.querySelectorAll('.modal-backdrop.open');
    if (open.length) snd('close');
    const hadIntro = !!document.querySelector('#introModal.open');
    open.forEach(m => m.classList.remove('open'));
    if (hadIntro) introClosed();
  }

  /** The intro page: shown at every start (then `next` runs when it is closed) and on U. */
  function showIntro(next) { V.afterIntro = typeof next === 'function' ? next : null; openModal('introModal'); }
  function introClosed() { const f = V.afterIntro; V.afterIntro = null; if (f) f(); }

  /** N: ask first; the current game is saved under its name, then the new game begins. */
  function requestNewGame() {
    const s = PS.state.get(); if (!s) return;
    const d = PS.DATA.DIFFICULTIES[s.difficulty || 'hard'];
    document.getElementById('confirmNewBody').innerHTML = `
      <p class="card-desc" style="color:var(--text);font-size:0.9rem;margin-bottom:10px;">Do you really want to start a new game?</p>
      <div class="card"><div class="card-desc">Your current game (Day ${s.day}, ${esc(d ? d.label : s.difficulty)}, ${esc(s.location || 'Indian Ocean')}) will be saved first under the name:<br><strong style="color:var(--text);user-select:all;">${esc(PS.state.getSaveName())}</strong><br>You can load it again later from the Save panel (⚙️).</div></div>
      <div class="row space-between" style="margin-top:12px;"><button class="btn" onclick="PS.ui.closeModal('confirmNewModal')">Cancel, keep playing</button><button class="btn btn-coral" onclick="PS.ui.confirmNewGame()">Save and start a new game</button></div>`;
    openModal('confirmNewModal');
  }
  function confirmNewGame() {
    const name = PS.state.archiveCurrent();
    if (!name) { snd('deny'); showToast('⚠️ The current game could not be saved (browser storage is full or off). Use 💾 Save to disk in the Save panel first.'); return; }
    V.archivedAs = name; document.getElementById('islandNumber').value = ''; closeModal('confirmNewModal'); openModal('newGameModal');
  }

  function selectDiff(d) {
    selectedDiff = d;
    document.querySelectorAll('.diff-card').forEach(el => el.classList.toggle('selected', el.dataset.d === d));
  }

  function startNewGame() {
    const want = parseInt((document.getElementById('islandNumber') || {}).value, 10);
    PS.state.set(PS.state.createInitial(selectedDiff)); PS.state.takeSeed(want); PS.main.after({ kind: 'shipwreck', text: V.archivedAs ? `Previous game saved as ${V.archivedAs}.` : '' });
    PS.state.saveGame(); closeAllModals(); PS.world.syncFromState(); updateHUD(); snd('discover');
    showShipwreck();
    if (V.archivedAs) { showToast(`Previous game saved as ${V.archivedAs}.`); V.archivedAs = null; }
  }

  function setSpeed(spd) { PS.state.get().speed = spd; PS.audio.play('click'); updateHUD(); }

  function showAutoPauseNotice(reason, minsElapsed) {
    document.getElementById('awayTitle').textContent = '⚠️ Auto-Paused for Safety';
    document.getElementById('awayBody').innerHTML = `
      <div class="card" style="border-left:3px solid var(--coral);">
        <div class="card-title"><span>Safety pause</span><span class="tag tag-warn">Paused</span></div>
        <div class="card-desc" style="color:var(--text);font-size:0.84rem;">
          <strong>${reason}</strong><br><br>
          Fast-forward stopped automatically after <strong>${(minsElapsed / 60).toFixed(1)} hours</strong> so you can make an informed decision.
        </div>
      </div>`;
    openModal('awayModal');
  }

  /** You fainted (not on Extremely Hard): explain what happened. */
  function showCollapse(cause, lost, atCamp) {
    const why = { thirst: 'Hours without a drop of water', hunger: 'A whole day with an empty stomach', exhaustion: 'No strength and no sleep left' }[cause] || 'Exhaustion';
    document.getElementById('awayTitle').textContent = '😵 You collapsed';
    document.getElementById('awayBody').innerHTML = `<div class="card" style="border-left:3px solid var(--coral);"><div class="card-desc" style="color:var(--text);font-size:0.86rem;">
      <strong>${why}.</strong> Everything went dark. You came to where you fell about eight hours later, weak and shaking. Nobody brought you water or food: you are as thirsty and hungry as before, and weak for ${PS.state.get().difficulty === 'easy' ? 'half a day' : 'a day'}.<br><br>
      ${lost ? `Crabs and rats found you first: <strong>${lost} pieces of food</strong> are gone from your pack.<br><br>` : ''}
      Drink, eat and rest now. On <em>Extremely Hard</em> this would not end so lightly.</div></div>`;
    openModal('awayModal'); snd('warn'); updateHUD();
  }
  /** Extremely Hard: the island won. */
  function showDeath(dead) {
    const why = { thirst: 'Two days without water were too many.', hunger: 'A week without food took the last of your strength.', exhaustion: 'Exhausted, starved and dried out, you could not get up again.' }[dead.cause] || '';
    const backup = PS.state.getSlotInfo(PS.state.getActiveSlot(), true);
    document.getElementById('awayTitle').textContent = '🕯️ The island won';
    document.getElementById('awayBody').innerHTML = `<div class="card" style="border-left:3px solid var(--coral);"><div class="card-desc" style="color:var(--text);font-size:0.88rem;">
      <strong>Day ${dead.day}.</strong> ${why}<br><br>On Extremely Hard the shipwreck can end like this. Water first, then food, then rest: that is the order of survival.</div></div>
      <div class="row" style="margin-top:10px;">${backup ? `<button class="btn btn-gold" onclick="PS.ui.restoreSleepBackup()">↺ Back to the last night (Day ${backup.day})</button>` : ''}
      <button class="btn" onclick="PS.ui.loadFromDisk()">📂 Load a saved game</button><button class="btn btn-coral" onclick="PS.ui.closeModal('awayModal');PS.ui.requestNewGame()">✨ New shipwreck</button></div>`;
    openModal('awayModal'); snd('warn');
  }
  function showShipwreck() {
    document.getElementById('awayTitle').textContent = '🚢 Shipwrecked';
    document.getElementById('awayBody').innerHTML = `<div class="card"><div class="card-desc" style="color:var(--text);font-size:0.88rem;line-height:1.5;">
      The storm broke your ship apart in the night. You held on to a piece of the hull until the waves threw you onto a beach of white sand.<br><br>
      Now it is morning. Behind the beach: palms, a dark forest and a sleeping volcano. No people, no boats, only old stone walls in the green: someone lived here, long ago.<br><br>
      <strong>Your goal: survive.</strong> Find water, make fire, build a shelter, and learn which plants feed you and which ones kill. Perhaps you will one day find a way back to the world. Or perhaps this island becomes your home.</div></div>
      <div class="card-desc" style="margin-top:8px;">Tip: aim at a plant and press <strong>I</strong> (magnifier, taste, touch, key) • right-click shows every option • <strong>F1</strong> asks for advice.</div>`;
    openModal('awayModal');
  }

  function jumpTimeHours(hrs) {
    const res = PS.sim.advanceMinutes(hrs * 60, { exertion: 0.06, allowAutoPause: true });
    PS.audio.play(res.autoPausedReason ? 'warn' : 'click');
    if (res.autoPausedReason) showAutoPauseNotice(res.autoPausedReason, res.minutesElapsed);
    else setMiniLog(`⏱️ Advanced +${hrs}h → Day ${PS.state.get().day} • ${PS.sim.formatClock()}`);
    PS.state.saveGame(); updateHUD();
  }

  function advanceOneDayStep() {
    const s = PS.state.get();
    const res = PS.sim.advanceMinutes(1440, { exertion: 0.09, allowAutoPause: true });
    if (!res.autoPausedReason) {
      s.vitals.sleep = Math.min(100, s.vitals.sleep + 38); s.vitals.stamina = Math.min(100, s.vitals.stamina + 45);
      setMiniLog(`🌅 Advanced +1 Full Day → Day ${s.day} • ${s.weather} (up to ${s.ambientTemp}°C in the shade)`); PS.audio.play('click');
    } else { PS.audio.play('warn'); showAutoPauseNotice(res.autoPausedReason, res.minutesElapsed); }
    PS.state.saveGame(); updateHUD();
  }

  /** Under the study of an unknown plant: harvest it without identifying it (same as E). */
  function harvestAnyway(pid) {
    const t = PS.world.getCurrentTarget().target;
    if (!t || !t.userData || t.userData.kind !== 'plant' || t.userData.id !== pid) return '';   // opened from the backpack: nothing in sight to pick
    return `<p class="card-desc" style="margin-top:12px;">Not sure yet? You can pick it without knowing what it is (E). Do not eat what you have not identified.</p><button class="btn btn-sm" onclick="PS.ui.closeModal('inspectModal');PS.input.actionE()">✋ Harvest without identifying (E)</button>`;
  }
  function inspectTargetInSight(overridePlantId) {
    const tInfo = PS.world.getCurrentTarget();
    let d = tInfo.target ? tInfo.target.userData : null;
    if (overridePlantId) d = { kind: 'plant', id: overridePlantId };
    if (!d) { openModal('guideModal'); return; }
    if (document.pointerLockElement) document.exitPointerLock();
    PS.input.clearHeldKeys();

    const title = document.getElementById('inspectTitle'), body = document.getElementById('inspectBody');
    if (d.kind === 'plant') {
      const p = PS.DATA.PLANTS[d.id], stage = PS.state.getBotanyStage(p.id), isPerennial = p.lifecycle === 'perennial';
      if (stage === 0) {
        title.textContent = `❓ ${p.unknownName}`;
        body.innerHTML = `<div class="card" style="margin-bottom:10px;"><div class="card-title"><span>Stage 0: first sighting</span><span class="tag tag-gold">Unstudied</span></div><div class="card-desc" style="color:var(--text);font-size:0.86rem;">${p.clue}</div></div>
        <p class="card-desc" style="margin-bottom:12px;">Start with a safe <strong>10-minute Field Observation</strong> (inspecting sap, leaf venation, aroma, and root structure) to detect toxicity hazards before handling or tasting.</p>
        <button class="btn btn-gold" onclick="PS.ui.advanceBotanyStudy('${p.id}', 1)">🔍 Stage 1: Field Observation (10 min)</button>${harvestAnyway(p.id)}`;
      } else if (stage === 1) {
        title.textContent = `🔍 Observed: ${p.unknownName}`;
        if (!keySel || keySel.plant !== p.id) keySel = { plant: p.id, form: null, leaf: null, stem: null, fruit: null, sap: null };
        body.innerHTML = `<div class="card" style="margin-bottom:10px;border-left:3px solid ${p.toxicRaw ? 'var(--coral)' : 'var(--gold)'};"><div class="card-title"><span>Field notes</span><span class="tag ${p.toxicRaw ? 'tag-warn' : 'tag-gold'}">${p.toxicRaw ? '⚠️ Caution Signs' : 'Observed'}</span></div><div class="card-desc" style="color:var(--text);font-size:0.86rem;"><strong>Look:</strong> ${p.clue}<br><strong>Sap, smell, inside:</strong> ${p.stage1Notes}</div></div>
        ${fieldKit(p.id)}<div id="keyBox">${renderKey()}</div>${harvestAnyway(p.id)}`;
      } else {
        title.textContent = `🌿 ${PS.state.fullName(p.id)}`;
        body.innerHTML = `<div class="row" style="margin-bottom:9px;">
          <span class="tag ${p.poison ? 'tag-warn' : 'tag-gold'}">${p.poison ? '☠️ ' + (p.poison === 'deadly' ? 'DEADLY POISON' : 'POISONOUS') : p.cat}</span>
          <span class="tag" title="${esc(PS.DATA.timeNote(p))}">${isPerennial ? `Perennial: bears after ${p.growDays}d, then every ${p.regrowDays}d ⏳` : `Annual (${p.growDays}d ⏳)`}</span>
          <span class="tag">Best Biome: ${(p.preferredBiomes || [p.biome]).join(', ')}</span>
          <span class="tag">${p.kcal} kcal</span>
          <span class="tag">C:${p.carbs}g P:${p.protein}g F:${p.fat}g</span>
          <span class="tag">Vit C: ${p.vitC} • Elec: ${p.elec}</span>
          <span class="tag">Weight: ${p.weight} kg</span>
          ${p.toxicRaw ? '<span class="tag tag-warn">⚠️ Toxic raw: cook first</span>' : ''}
          ${p.nFix ? '<span class="tag tag-good">🌱 Nitrogen fixer (+35%)</span>' : ''}
          ${p.repel ? '<span class="tag tag-good">🛡️ Pest deterrent</span>' : ''}
          ${p.med ? '<span class="tag tag-good">🩹 Medicinal</span>' : ''}
        </div>
        <p class="card-desc" style="font-size:0.86rem;color:var(--text);margin-bottom:8px;">${p.desc}</p>
        ${familyCard(p)}
        ${PS.notebook.journalCard(p.id)}
        <div class="card" style="margin-bottom:8px;"><div class="card-title">🌍 Origin</div><div class="card-desc">${p.origin} On this island it grows in: ${(p.preferredBiomes || [p.biome]).join(', ')}.</div></div>
        ${p.flower ? `<div class="card" style="margin-bottom:8px;"><div class="card-title"><span>🌸 Flowers &amp; fruit</span><span class="tag ${PS.DATA.isFlowering(p) ? 'tag-good' : ''}">${p.flower.group === 'none' ? 'rarely flowers' : PS.DATA.isFlowering(p) ? 'flowering now' : 'not flowering now'}</span></div><div class="card-desc">${PS.DATA.flowerNote(p)}</div></div>` : ''}
        <div class="card" style="margin-bottom:8px;"><div class="card-title">🍳 Preparation &amp; safety</div><div class="card-desc">${p.prepRule}</div></div>
        <div class="card" style="margin-bottom:8px;"><div class="card-title">🌱 Cultivation &amp; microclimate</div><div class="card-desc">${p.growGuide}<br><span class="time-note">${PS.DATA.timeNote(p)}</span><br><strong>Plant in:</strong> ${p.plantIn === 'pit' ? 'a Planting Pit' : 'a Garden Bed'} • <strong>Propagation:</strong> ${PS.state.getSpeciesLevel(p.id) >= 3 ? p.propagate : '🔒 harvest it once in the wild to learn'}</div></div>
        ${levelCard(p.id)}`;
      }
      if (stage !== 1) body.insertAdjacentHTML('beforeend', fieldKit(p.id));
      body.insertAdjacentHTML('afterbegin', `<div class="inspect-hero">${PS.icons.tile(p.id, 52)}</div>` + (PS.guide.isFibre(p.id) ? fibreBanner(p.id) : ''));
      if (stage === 2) { body.querySelector('.inspect-hero').insertAdjacentHTML('afterend', PS.photos.figure(p.id, true)); PS.photos.hydrate(body); }
    } else if (d.kind === 'fauna') {
      const f = PS.DATA.FAUNA[d.id];
      title.textContent = `🐾 ${f.name}`;
      body.innerHTML = `<div class="row" style="margin-bottom:8px;"><span class="tag">Habitat: ${f.biome}</span><span class="tag">Active: ${f.diurnal}</span>${f.petOnly ? '<span class="tag tag-good">💚 Friendly, not food</span>' : '<span class="tag tag-gold">🍖 Small game, protein</span>'}</div>
      <p class="card-desc" style="font-size:0.87rem;color:var(--text);margin-bottom:8px;">${f.desc}</p>
      <div class="card"><div class="card-title">Ecological role</div><div class="card-desc">${f.ecologyRole}</div></div>`;
      body.insertAdjacentHTML('afterbegin', `<div class="inspect-hero">${PS.icons.tile('fauna_' + f.id, 52, false)}</div>`);
    } else if (d.kind === 'structure') { openStructurePanel(d.builtIdx); return; }
    else if (d.kind === 'pile') { openPile(d.pileId); return; }
    else if (PS.DATA.JUNGLE_PLANTS[d.id]) {
      const j = PS.DATA.JUNGLE_PLANTS[d.id];
      title.textContent = `🌴 ${PS.state.fullName(d.id)}`;
      body.innerHTML = PS.photos.figure(d.id, true) + `<div class="card" style="margin-bottom:8px;"><div class="card-title">Uses</div><div class="card-desc">${j.use}</div></div><div class="card"><div class="card-title">🌍 Origin</div><div class="card-desc">${j.origin} On this island: rainforest south of the volcano only.</div></div>`;
    }
    else { title.textContent = `🔍 ${d.name}`; body.innerHTML = `<p class="card-desc" style="color:var(--text);">Natural island crafting material. Left-click to collect deliberately.</p>`; }
    PS.photos.hydrate(body);
    openModal('inspectModal');
  }

  /* ---------- Identification key (multi-access): pick what you see, the key narrows the species ---------- */
  let keySel = null;
  function keyCandidates(sel = keySel) {
    return Object.values(PS.DATA.PLANTS).filter(p => PS.DATA.KEY_TRAITS.every(t => !sel[t.id] || (p.key[t.id] || []).includes(sel[t.id])));
  }
  function renderKey() {
    const cands = keyCandidates(), picked = PS.DATA.KEY_TRAITS.filter(t => keySel[t.id]).length;
    let h = `<div class="card"><div class="card-title"><span>🔑 Identification key</span><span class="tag ${cands.length <= 3 ? 'tag-good' : ''}">${cands.length} species fit</span></div><div class="card-desc">Look through the magnifier above (leaf, bark, fruit), then pick what you see, in any order. The number on each button tells how many species would still fit. Sap &amp; smell come from your field notes and are optional.</div>`;
    PS.DATA.KEY_TRAITS.forEach(t => {
      const fl = t.id === 'flower' ? (PS.DATA.isFlowering(PS.DATA.PLANTS[keySel.plant]) ? ' <span class="tag tag-good">🌸 this plant is flowering now</span>' : ' <span class="tag">no open flowers on this plant now</span>') : '';
      h += `<div style="margin-top:7px;"><strong style="font-size:0.8rem;">${t.label}</strong>${fl}<div class="row" style="margin-top:3px;">` +
        Object.entries(t.opts).map(([v, lbl]) => {
          const on = keySel[t.id] === v, n = keyCandidates(Object.assign({}, keySel, { [t.id]: v })).length;
          return `<button class="btn btn-sm key-opt ${on ? 'btn-active' : ''} ${!on && !n ? 'key-dead' : ''}" ${!on && !n ? 'disabled title="No species left with this"' : ''} onclick="PS.ui.keyPick('${t.id}','${v}')">${lbl} <span class="key-n">${n}</span></button>`;
        }).join('') + `</div></div>`;
    });
    if (cands.length > 1) {   // which traits still tell the remaining species apart
      const split = PS.DATA.KEY_TRAITS.filter(t => !keySel[t.id] && new Set(cands.map(c => (c.key[t.id] || []).join('|'))).size > 1).map(t => t.label.replace(/ \(.*\)/, ''));
      if (split.length) h += `<div class="card-desc" style="margin-top:8px;">🔎 Still to check: <strong>${split.join(', ')}</strong>.</div>`;
    }
    if (picked >= 2 || cands.length <= 4) {
      h += `<div style="margin-top:9px;"><strong style="font-size:0.8rem;">The key leads to:</strong>` + (cands.length ? cands.slice(0, 8).map(c => `<div class="card" style="margin-top:5px;"><div class="card-title"><span>${PS.icons.html(c.id, 22)} ${esc(PS.state.fullName(c.id))}</span><button class="btn btn-sm btn-gold" onclick="PS.ui.keyGuess('${c.id}')">This is it (15m)</button></div><div class="card-desc">${c.clue}</div></div>`).join('') + (cands.length > 8 ? `<div class="card-desc">… and ${cands.length - 8} more: pick another trait.</div>` : '')
        : '<div class="card-desc">No species in the key has this combination. Look at the plant again.</div>') + `</div>`;
    } else h += `<div class="card-desc" style="margin-top:8px;">Pick at least two traits to see the matching species.</div>`;
    return h + `</div>`;
  }
  function keyPick(trait, val) { keySel[trait] = keySel[trait] === val ? null : val; snd('click'); const kb = document.getElementById('keyBox'); if (kb) kb.innerHTML = renderKey(); }
  function keyGuess(id) {
    const target = keySel.plant, p = PS.DATA.PLANTS[target];
    PS.sim.advanceMinutes(15, { exertion: 0.05 });
    if (id === target) { keySel = null; advanceBotanyStudy(target, 2, true); return; }
    const wrong = Object.keys(PS.DATA.KEY_TRAITS.reduce((o, t) => (keySel[t.id] && !p.key[t.id].includes(keySel[t.id]) ? (o[t.label] = 1, o) : o), {}));
    snd('deny'); showToast(`✗ The description of ${PS.DATA.PLANTS[id].name} does not match this plant. Look again at: ${wrong.length ? wrong.join(', ') : 'the description'}.`);
    PS.state.saveGame(); updateHUD();
  }
  /* ---------- Right-click: what you can do with the object (or, on empty ground, the main menus) ---------- */
  let menuTarget = null, menuActs = [];
  /** What you can do with the target, and with felled trees lying beside it: whatever is in the way, they can always be worked. */
  function actionList(t) {
    const A = targetActions(t), d = t && t.userData, s = PS.state.get(), hr = s.minuteOfDay / 60, dark = hr >= 18.5 || hr < 5;
    // Moths circle the lit fire at night: offered on the fire itself, on whatever stands or lies by it, and on the ground.
    const atFire = !!d && d.kind === 'structure' && d.type === 'campfire';
    if (!d || d.kind === 'structure' || d.kind === 'pile') {
      if (dark && PS.state.isNearLitFire()) A.splice(atFire ? 0 : A.length, 0, { label: '🦋 Catch moths at the firelight (10 min)', key: '', fn: () => PS.input.catchMoths() });
      else if (atFire) A.push({ label: '🦋 Catch moths at the firelight', key: '', note: dark ? 'light the fire first' : 'only at night, from 18:30', off: true, fn: () => PS.input.catchMoths() });
    }
    PS.world.getFelledInReach().filter(f => !d || f.target.userData !== d).slice(0, 2).forEach(f => {
      const q = f.target.userData, nm = q.kind === 'plant' ? PS.state.getDisplayName(q.id) : q.name;
      A.unshift({ label: `🪵 Turn to the felled tree beside you: ${esc(nm)}`, fn: () => openActionMenu(f.target, menuAt.x, menuAt.y) });
    });
    return A;
  }
  let menuAt = { x: 0, y: 0 };
  function targetActions(t) {
    const W = PS.world, I = PS.input, s = PS.state.get(), tool = PS.state.getEquippedTool(), d = t && t.userData, A = [];
    const add = (label, key, fn, note, off) => A.push({ label, key, fn, note, off });   // off: not possible right now (listed lower, greyed; clicking still says why)
    const blade = ['knife', 'machete'].includes(tool.id);
    const study = (lbl) => add(lbl || '🔍 Study: magnifier, taste, touch', 'I', () => inspectTargetInSight());
    if (!d) {
      { const p = s.player, atStream = PS.world.getBiomeAt(p.x, p.z) === 'stream' && (PS.world.isInStreamWater(p.x, p.z) || PS.world.streamHasWater(p.x, p.z)), atSea = PS.world.getTerrainHeight(p.x, p.z) < PS.world.getTideInfo().level - 0.05 && !PS.world.isInStreamChannel(p.x, p.z);
        if (atStream || atSea) add(atSea ? '🌊 Fill your containers with sea water (for salt)' : '💧 Fill your containers with stream water', '', () => I.fillContainers()); }
      if (s.ailments.sting > 0) add('♨️ Soak the stung foot in hot water (40 min)', '', () => I.soakFoot(), s.fire.lit ? '' : 'needs a lit fire nearby and water');
      if (I.canCutJungleLeaves(null)) { const jt = I.jungleTreeOffer();
        if (jt === 'wood') add('🪵 Break Dry Wood off the low dead branches', 'T', () => I.cutJungleLeaves(null));
        else if (jt === 'leaves') add('🌿 Cut leaves from the low leafy branches', 'T', () => I.cutJungleLeaves(null), blade ? '' : 'more with a knife or machete');
        else add('🌿 Cut big understorey leaves for thatch', 'T', () => I.cutJungleLeaves(null), blade ? '' : 'knife or machete in hand', !blade); }
      if (PS.ship && PS.ship.canLeavePack()) add('🏊 Leave the Backpack on the beach and swim out to the ship', '', () => PS.ship.leavePack());
      add('✋ Take an item in hand', 'Tab', () => I.cycleHeld());
      add('🎒 Backpack', 'B', () => openModal('invModal', 'pack')); add('🛠️ Craft & cook', 'C', () => openModal('invModal', 'tools'));
      add('🗺️ Map', 'M', () => openModal('mapModal')); add('🏡 Homestead', 'H', () => openModal('homesteadModal', 'ecology'));
      return A;
    }
    if (d.kind === 'plant') {
      const p = PS.DATA.PLANTS[d.id], st = PS.state.getBotanyStage(p.id), fs = W.getFelledState(d.nodeId);
      study(st < 2 ? '🔍 Identify: magnifier, taste, touch, key' : '📖 Botanical card, magnifier, taste, touch');
      if (!fs) add(PS.state.isNodeDepleted(d.nodeId) ? '🌱 Harvest (regrowing)' : `✋ Harvest${st < 2 ? ' without identifying' : ''}`, 'E', () => I.actionE(), PS.state.isNodeDepleted(d.nodeId) ? `${PS.state.getNodeDaysLeft(d.nodeId).toFixed(1)} d left` : '', PS.state.isNodeDepleted(d.nodeId));
      if (!fs && I.plantMaterialInfo(p, tool.id)) add('🪵 Break dry branches / cut leaves', 'T', () => I.actionT());
      if (!fs && p.id === 'coconut') add('🧗 Climb the palm for fresh nuts (30 min, tiring, you may fall)', '', () => I.climbPalm(t));
      if (PS.DATA.FELL_INFO[d.id]) {
        if (!fs) add('🪓 Fell (never grows back)', 'L', () => I.actionL(), s.gear.axe ? '' : 'needs the axe', !s.gear.axe);
        else add('🪓 Process the felled plant', 'L', () => I.actionL(), fs === 'stump' ? 'only a stump left' : blade || s.gear.axe || s.gear.knife ? '' : 'knife, axe or machete in the Backpack', fs === 'stump' || !(blade || s.gear.axe || s.gear.knife));
      }
      if (I.trunkLogs(d)) add('🪵 Drag a log away', 'E', () => I.dragLog(d), I.canDragLog(d) ? `${I.DRAG_MINS} min, ${I.trunkLogs(d)} left` : 'cut the branches off first', !I.canDragLog(d));
      if (I.trunkLogs(d)) add(`🪵 Chop the trunk: ${I.WET_PER_LOG}× Wet Wood (uses up 1 log)`, 'T', () => I.chopTrunk(d), s.gear.axe ? `${I.CHOP_MINS} min` : 'needs the axe', !s.gear.axe);
      if (PS.guide.isFibre(p.id)) A.push({ label: `🧵 Fibre plant: ${PS.guide.FIBRE[p.id].part}`, info: true });
    } else if (d.kind === 'fauna') {
      const f = PS.DATA.FAUNA[d.id], pet = s.pets.tamed.some(x => x.nodeId === d.nodeId) || (d.id === 'tortoise' && s.tortoise.befriended);
      if (d.id === 'amethyst_spider' && pet) add('🕷️ Ask it to show the way to something useful', 'LMB', () => I.askSpider());
      if (['tortoise', 'rodent', 'gecko', 'amethyst_spider'].includes(d.id) && !pet) {
        const tr = d.id === 'tortoise' ? s.tortoise.trust : (s.pets.trust[d.nodeId] || 0);
        add('🍌 Offer food (tame it)', '', () => I.offerFood(t), `trust ${tr}%`);
      }
      if (pet && PET_NAMES[d.id]) add(petOf(d.nodeId).name ? '🏷️ Change its name' : '🏷️ Give it a name', '', () => askPetName(d.nodeId));
      if (pet) A.push({ label: '💚 Your companion: it lives at the camp', info: true });
      if (d.id === 'amethyst_spider' && !pet) A.push({ label: PS.state.countItem('moths', 'pack') ? '🦋 With moths in the Backpack, LMB offers it one' : '⚠️ LMB swats it (it will never come back the same)', info: true });
      if (d.id === 'cone_snail') A.push({ label: '☠️ Venomous: look, never touch', info: true });
      if (d.id === 'flying_fox') A.push({ label: '🦇 Protected fruit bat: pollinator and seed carrier', info: true });
      if (!f.petOnly && !pet) add(d.id === 'fish' ? '🐟 Catch' : d.id === 'crab' ? '🦀 Catch' : '🗡️ Hunt (it will never trust you)', d.id === 'rodent' ? '' : 'LMB', () => I.interact(t, d.id === 'rodent' ? 'hunt' : undefined), tool.name);
      study('🔍 Notes on this animal');
    } else if (d.kind === 'resource') {
      const cut = ['resin', 'rattan', 'chonta', 'spiny_root'].includes(d.id);
      add(cut ? '🔪 Cut (knife or machete)' : '✋ Collect', 'LMB', () => I.interact(t), cut && !blade ? 'take a blade in hand' : '', cut && !blade);
      if (d.id === 'resin') add('💧 Gather hardened resin drops (no harm)', 'K', () => I.actionK());
      if (I.canCutJungleLeaves(d)) add('🌿 Cut big leaves for thatch', 'T', () => I.cutJungleLeaves(d), blade ? '' : 'knife or machete in hand', !blade);
      if (PS.DATA.FELL_INFO[d.id]) {
        const fs = W.getFelledState(d.nodeId);
        if (!fs) add('🪓 Fell', 'L', () => I.actionL(), s.gear.axe ? '' : 'needs the axe', !s.gear.axe);
        else add('🪓 Process the felled plant', 'L', () => I.actionL(), fs === 'stump' ? 'only a stump left' : blade || s.gear.axe || s.gear.knife ? '' : 'knife, axe or machete in the Backpack', fs === 'stump' || !(blade || s.gear.axe || s.gear.knife));
      }
      if (I.trunkLogs(d)) add('🪵 Drag a log away', 'E', () => I.dragLog(d), I.canDragLog(d) ? `${I.DRAG_MINS} min, ${I.trunkLogs(d)} left` : 'cut the branches off first', !I.canDragLog(d));
      if (I.trunkLogs(d)) add(`🪵 Chop the trunk: ${I.WET_PER_LOG}× Wet Wood (uses up 1 log)`, 'T', () => I.chopTrunk(d), s.gear.axe ? `${I.CHOP_MINS} min` : 'needs the axe', !s.gear.axe);
      if (PS.DATA.JUNGLE_PLANTS[d.id]) study('🔍 Uses of this plant');
    } else if (d.kind === 'structure') add('🏠 Open its panel', 'LMB', () => openStructurePanel(d.builtIdx));
    else if (d.kind === 'pile') { add('📦 Pick up everything', 'E', () => I.actionE()); add('📂 Open the pile', 'LMB', () => I.interact(t)); }
    else if (d.kind === 'vent') add('🔥 Light the branch in your hand', 'E', () => I.actionE());
    else if (d.kind === 'crate') add('📦 Pry the crate open', 'LMB', () => PS.story.openCrate());
    const grp = a => a.info ? 2 : a.off ? 1 : 0;   // possible now first, then not yet possible, notes last
    return A.map((a, i) => [a, i]).sort((x, y) => grp(x[0]) - grp(y[0]) || x[1] - y[1]).map(x => x[0]);
  }
  function openActionMenu(t, x, y) {
    closeActionMenu(); menuAt = { x, y }; menuTarget = t || null; menuActs = actionList(menuTarget);
    const d = menuTarget && menuTarget.userData;
    const title = !d ? 'Here' : d.kind === 'plant' ? PS.state.getDisplayName(d.id) : d.kind === 'fauna' ? petTitle(d.nodeId, PS.DATA.FAUNA[d.id].name) : d.kind === 'pile' ? 'Ground Pile' : d.kind === 'structure' ? 'Structure' : (d.name || 'Object');
    const el = document.createElement('div'); el.id = 'actionMenu'; el.className = 'hud-interactive';
    el.innerHTML = `<div class="am-title">${esc(title)}</div>` + menuActs.map((a, i) => a.info ? `<div class="am-info">${a.label}</div>` :
      `<button class="am-item${a.off ? ' am-off' : ''}" onclick="PS.ui.runMenuAction(${i})"><span>${a.label}${a.note ? ` <em>${esc(a.note)}</em>` : ''}</span>${a.key ? `<kbd>${a.key}</kbd>` : ''}</button>`).join('');
    document.body.appendChild(el);
    const r = el.getBoundingClientRect();
    el.style.left = Math.max(6, Math.min(window.innerWidth - r.width - 6, x + 6)) + 'px'; el.style.top = Math.max(6, Math.min(window.innerHeight - r.height - 6, y + 6)) + 'px';
    snd('open');
    setTimeout(() => window.addEventListener('pointerdown', menuOutside, true), 0);
  }
  function menuOutside(e) { const m = document.getElementById('actionMenu'); if (m && !m.contains(e.target)) closeActionMenu(); }
  function closeActionMenu() { const m = document.getElementById('actionMenu'); if (m) m.remove(); window.removeEventListener('pointerdown', menuOutside, true); }
  function runMenuAction(i) {
    const a = menuActs[i], t = menuTarget; closeActionMenu(); if (!a || !a.fn) return;
    PS.world.withTarget(t, a.fn);
  }

  /* ---------- Field kit: magnifier (leaf, bark, fruit) with English hints; taste and touch tests ---------- */
  let lensState = { id: null, part: 'leaf' };
  const LENS_PARTS = [['leaf', '🍃 Leaf'], ['bark', '🪵 Bark / stem'], ['fruit', '🍎 Fruit / crop']];
  function fibreBanner(id) {
    const f = PS.guide.FIBRE[id];
    return `<div class="fibre-banner">🧵 <strong>FIBRE PLANT</strong>: its ${f.part} gives fibre for cordage and rope.<br><span>${f.how}</span></div>`;
  }
  function lensHtml(id, part) {
    const L = PS.guide.LENS[id] && PS.guide.LENS[id][part];
    return `<div class="lens" onmousemove="PS.ui.lensTip(event,true)" onmouseleave="PS.ui.lensTip(event,false)" onclick="PS.ui.lensTip(event,'toggle')">${PS.guide.picture(id, part)}</div>` +
      (L ? `<div class="lens-words">${PS.notebook.sayBtn(L.h, 'Listen to the description')} New words: ${L.w.map(([w, def]) => `<span class="lens-word" title="${esc(def)} (click to listen)" onclick="PS.notebook.speak('${esc(w).replace(/'/g, '')}');PS.notebook.addFromLens('${id}','${part}')">${esc(w)}</span>`).join(' ')}</div>` : '');
  }
  function fieldKit(id) {
    if (lensState.id !== id) lensState = { id, part: 'leaf' };
    return `<div class="card lens-card"><div class="card-title"><span>🔎 Magnifier</span><span class="row lens-tabs">` +
      LENS_PARTS.map(([k, l]) => `<button class="btn btn-sm ${lensState.part === k ? 'btn-active' : ''}" onclick="PS.ui.lensPart('${k}')">${l}</button>`).join('') +
      `</span></div><div id="lensBox">${lensHtml(id, lensState.part)}</div><div class="card-desc">Hover over (or tap) the picture: an English description helps you learn the words.</div>` +
      `<div class="row" style="margin-top:8px;"><button class="btn btn-sm" onclick="PS.ui.senseTest('taste')">👅 Taste (tiny bite, 3m)</button><button class="btn btn-sm" onclick="PS.ui.senseTest('touch')">✋ Touch (1m)</button></div><div id="senseOut"></div></div>`;
  }
  function lensPart(part) {
    lensState.part = part; snd('click');
    const box = document.getElementById('lensBox'); if (box) box.innerHTML = lensHtml(lensState.id, part);
    document.querySelectorAll('.lens-tabs .btn').forEach((b, i) => b.classList.toggle('btn-active', LENS_PARTS[i][0] === part));
    lensTip(null, false);
  }
  function lensTip(ev, show) {
    let t = document.getElementById('lensTip');
    if (!t) { t = document.createElement('div'); t.id = 'lensTip'; document.body.appendChild(t); }
    if (show === 'toggle') show = !t.classList.contains('show');
    if (!show) { t.classList.remove('show'); return; }
    const L = PS.guide.LENS[lensState.id] && PS.guide.LENS[lensState.id][lensState.part]; if (!L) return;
    t.innerHTML = `<div class="lt-h">${L.h}</div><div class="lt-w">${L.w.map(([w, d]) => `<b>${esc(w)}</b>: ${esc(d)}`).join('<br>')}</div>`;
    t.classList.add('show');
    if (!lensTip.noted || lensTip.noted !== lensState.id + lensState.part) { lensTip.noted = lensState.id + lensState.part; PS.notebook.addFromLens(lensState.id, lensState.part); }
    if (ev) { const x = Math.min(window.innerWidth - t.offsetWidth - 8, ev.clientX + 16), y = Math.min(window.innerHeight - t.offsetHeight - 8, ev.clientY + 16); t.style.left = x + 'px'; t.style.top = Math.max(8, y) + 'px'; }
  }
  function senseTest(kind) {
    const id = lensState.id, S = PS.guide.SENSES[id], s = PS.state.get(); if (!S || !s) return;
    PS.sim.advanceMinutes(kind === 'taste' ? 3 : 1, { exertion: 0.02 });
    const flag = kind === 'taste' ? S.tFlag : S.xFlag, text = kind === 'taste' ? S.taste : S.touch;
    const BIG = { toxic: ['Spit! Yuck!', 'sense-bad'], hot: ['Hot! Hot!', 'sense-warn'], prickly: ['Ouch!', 'sense-bad'], itchy: ['Itchy!', 'sense-warn'], fibre: ['Fibres!', 'sense-good'], stink: ['Phew!', 'sense-warn'] }[flag] || [kind === 'taste' ? 'Mmm…' : 'Hmm…', 'sense-ok'];
    const v = s.vitals;
    if (flag === 'toxic') { s.ailments.nausea = Math.min(100, (s.ailments.nausea || 0) + 10); v.morale = Math.max(0, v.morale - 3); }
    else if (flag === 'hot') { v.morale = Math.max(0, v.morale - 1); v.water = Math.max(0, v.water - 2); }
    else if (flag === 'prickly') v.morale = Math.max(0, v.morale - 2);
    else if (flag === 'itchy') v.morale = Math.max(0, v.morale - 1);
    snd(flag === 'toxic' || flag === 'prickly' ? 'deny' : flag === 'fibre' ? 'discover' : 'click');
    const out = document.getElementById('senseOut');
    if (out) out.innerHTML = `<div class="sense-out ${BIG[1]}"><div class="sense-big">${BIG[0]}</div><div>${kind === 'taste' ? '👅' : '✋'} ${esc(text)}</div>${flag === 'toxic' ? '<div class="sense-note">You spat it out at once: a little nausea, nothing worse. Never swallow an unknown plant.</div>' : (kind === 'taste' && PS.state.getBotanyStage(id) < 2 ? '<div class="sense-note">No warning does not mean safe: some deadly plants taste pleasant. Only the identification key can tell.</div>' : '')}</div>`;
    PS.state.saveGame(); updateHUD();
  }

  /** Family of a plant, its relatives on the island (named once identified) and why relatives look alike. */
  function familyCard(p) {
    const D = PS.DATA, fi = D.FAMILY_INFO[p.family]; if (!fi) return '';
    const rel = Object.values(D.PLANTS).filter(q => q.family === p.family && q.id !== p.id);
    const relTxt = rel.map(q => PS.state.getBotanyStage(q.id) >= 2 ? `<strong>${esc(q.name)}</strong>` : 'an unidentified relative').join(', ');
    const known = rel.some(q => PS.state.getBotanyStage(q.id) >= 2), mim = D.MIMICS[p.id];
    return `<div class="card" style="margin-bottom:8px;"><div class="card-title">🌿 Family: ${p.family} <span class="tag">${esc(fi[0])} • ${esc(fi[1])}</span></div><div class="card-desc">` +
      (rel.length ? `On this island: ${relTxt}.` : 'No relatives on this island.') +
      (known && D.FAMILY_NOTES[p.family] ? `<br>${D.FAMILY_NOTES[p.family]}` : (rel.length ? '<br>Identify its relatives to learn how they are connected.' : '')) +
      (mim && PS.state.getBotanyStage(mim) >= 2 ? `<br>⚠️ ${D.MIMIC_NOTE}` : '') + `</div></div>`;
  }
  function levelCard(id) {
    const lv = PS.state.getSpeciesLevel(id), L = PS.state.SPECIES_LEVELS, e = PS.state.getJournal().plants[id] || {};
    return `<div class="card"><div class="card-title"><span>⭐ Your experience</span><span class="tag tag-good">${L[lv].n} (${lv}/5)</span></div><div class="card-desc">` +
      L.slice(1).map((l, i) => `${i + 1 <= lv ? '✅' : '⬜'} <strong>${l.n}</strong>: ${l.how}`).join('<br>') +
      `<br>Wild harvests: ${e.harvested || 0} • Own harvests: ${e.grown || 0} • Eaten or used: ${e.used || 0}</div></div>`;
  }

  function advanceBotanyStudy(plantId, targetStage, timeTaken) {
    if (targetStage === 2 && !timeTaken) return;   // identification only through the key
    if (!timeTaken) PS.sim.advanceMinutes(10, { exertion: 0.05 });
    PS.state.setBotanyStage(plantId, targetStage);
    const s = PS.state.get(); s.vitals.morale = Math.min(100, s.vitals.morale + (targetStage === 2 ? 5 : 2));
    snd(targetStage === 2 ? 'discover' : 'study');
    showToast(targetStage === 2 ? `🌿 Identified: ${PS.state.fullName(plantId)}!` : `🔍 Recorded field notes for ${PS.DATA.PLANTS[plantId].unknownName}. Now run the identification key.`);
    if (targetStage === 2) {   // a new link in the family tree
      const p = PS.DATA.PLANTS[plantId], rel = Object.values(PS.DATA.PLANTS).filter(q => q.family === p.family && q.id !== p.id && PS.state.getBotanyStage(q.id) >= 2);
      if (rel.length && PS.DATA.FAMILY_NOTES[p.family]) setMiniLog(`🌿 ${p.name} is related to ${rel.map(q => q.name).join(' and ')} (${p.family}). ${PS.DATA.FAMILY_NOTES[p.family]}`);
      else if (PS.DATA.MIMICS[plantId] && PS.state.getBotanyStage(PS.DATA.MIMICS[plantId]) >= 2) setMiniLog(`⚠️ ${PS.DATA.MIMIC_NOTE}`);
    }
    PS.state.saveGame(); updateHUD();
    if (document.getElementById('inspectModal').classList.contains('open')) inspectTargetInSight(plantId);
    if (document.getElementById('invModal').classList.contains('open')) renderInvModal();
  }

  /* ---------- Text size of the dialogs, kept in this browser ---------- */
  const TEXT_SIZES = [1, 1.15, 1.3, 1.5];
  let textIdx = (() => { try { return Math.max(0, TEXT_SIZES.indexOf(parseFloat(localStorage.getItem('ps_text')))); } catch (e) { return 0; } })();
  const applyText = () => document.documentElement.style.setProperty('--dz', TEXT_SIZES[textIdx]);
  applyText();
  /** One step larger or smaller, or set = the wanted step. */
  function textSize(step, set) {
    textIdx = Math.max(0, Math.min(TEXT_SIZES.length - 1, set !== undefined ? set : textIdx + step));
    try { localStorage.setItem('ps_text', TEXT_SIZES[textIdx]); } catch (e) { /* storage off */ }
    applyText(); snd('click');
    if (document.getElementById('settingsModal').classList.contains('open')) renderSettingsModal();
  }
  const getTextSize = () => ({ idx: textIdx, sizes: TEXT_SIZES });
  /* ---------- Names for tame animals: the tortoise, rats and geckos ---------- */
  const PET_NAMES = {
    rodent: { icon: '🐀', word: 'rat', ideas: ['Pip', 'Biscuit', 'Nutmeg'], text: 'The rat trusts you. It moves to your camp and each morning brings you something it sniffed out. Choose a name:' },
    gecko: { icon: '🦎', word: 'gecko', ideas: ['Fleck', 'Kiwi', 'Ziggy', 'Dot', 'Jade'], text: 'The gecko trusts you. It lives on your shelter and hunts mosquitoes and crop insects around the camp. Choose a name:' }
  };
  let namingPet = null;
  const petOf = nodeId => PS.state.get().pets.tamed.find(p => p.nodeId === nodeId);
  /** Ask for a name: nodeId of a tame rat or gecko, or nothing for the tortoise. */
  function askPetName(nodeId) {
    const s = PS.state.get(), pet = nodeId ? petOf(nodeId) : null, K = pet && PET_NAMES[pet.species]; if (nodeId && !K) return;
    namingPet = pet;
    const used = s.pets.tamed.map(p => p.name);
    document.getElementById('petNameTitle').textContent = !K ? '🐢 Befriended Island Tortoise!' : pet.name ? `${K.icon} Rename your ${K.word}` : `${K.icon} A tame ${K.word}!`;
    document.getElementById('petNameText').textContent = !K ? 'Your gentle tortoise companion now trusts you completely and will relocate to roam peacefully near your homestead camp, lifting your morale each day. Choose a name:' : pet.name ? 'Choose a new name:' : K.text;
    document.getElementById('petNameInput').value = !K ? s.tortoise.name || 'Shelly' : pet.name || K.ideas.find(n => !used.includes(n)) || '';
    openModal('petModal');
    setTimeout(() => { const i = document.getElementById('petNameInput'); i.focus(); i.select(); }, 50);
  }
  function savePetName() {
    const s = PS.state.get(), n = (document.getElementById('petNameInput').value || '').replace(/[<>&"]/g, '').trim(), pet = namingPet && petOf(namingPet.nodeId);
    if (pet) { if (n) pet.name = n; else delete pet.name; } else s.tortoise.name = n || 'Shelly';
    closeModal('petModal'); PS.state.saveGame(); updateHUD(); snd('discover');
    showToast(!pet ? `🐢 ${s.tortoise.name} is relocating to your homestead camp.` : pet.name ? `${PET_NAMES[pet.species].icon} Your ${PET_NAMES[pet.species].word} is called ${pet.name}.` : `${PET_NAMES[pet.species].icon} Your ${PET_NAMES[pet.species].word} stays without a name.`);
  }
  /** "🐀 Pip, your tame rat", or fallback when it has no name. */
  const petTitle = (nodeId, fallback) => { const p = petOf(nodeId), K = p && PET_NAMES[p.species]; return K && p.name ? `${K.icon} ${p.name}, your tame ${K.word}` : fallback; };


  function renderSleepModal() {
    const s = PS.state.get(), hr = s.minuteOfDay / 60, isNight = hr < 6 || hr >= 18;
    const spot = PS.sim.getSleepSpot(), cl = PS.sim.getLocalClimate();
    const best = s.built.map((b, i) => ({ b, i })).filter(o => o.b.type === 'shelter').sort((a, c) => (c.b.tier || 1) - (a.b.tier || 1))[0];
    const goBtn = best && spot.kind === 'open' ? `<button class="btn btn-gold" onclick="PS.ui.lieDownAt(${best.i})">🛌 Go and lie down ${best.b.tier >= 2 ? 'in the hut' : 'under the Lean-To'}</button>` : '';
    const minsUntilDawn = hr >= 6 ? (30 - hr) * 60 : (6 - hr) * 60;
    document.getElementById('sleepBody').innerHTML = `<div class="card" style="margin-bottom:10px;"><div class="card-title"><span>Where you lie</span><span class="tag ${isNight ? 'tag-good' : 'tag-gold'}">${isNight ? '🌙 Night (18:00–06:00)' : '☀️ Daytime Rest'}</span></div>
      <div class="card-desc">Spot: <strong>${spot.label}</strong> (sleep ×${spot.mult.toFixed(2)}) • Here: <strong>${cl.temp.toFixed(1)}°C</strong>, humidity ${Math.round(cl.hum)}% • Body Temp: <strong>${s.vitals.bodyTemp.toFixed(1)}°C</strong> • Sleep: <strong>${Math.round(s.vitals.sleep)}%</strong>${spot.kind === 'hut' && !spot.bed ? '<br>A bamboo bed in the hut lets you sleep deeper (open the hut: E).' : ''}</div>
      ${goBtn ? `<div class="row" style="margin-top:6px;">${goBtn}</div>` : ''}
      ${PS.world.getLying() != null ? `<div class="row" style="margin-top:6px;"><button class="btn" onclick="PS.ui.closeModal('sleepModal'); PS.ui.setMiniLog('🛌 Lying down. Look around with the mouse, even straight up. A step (W A S D) gets you up; 😴 Rest to sleep.')">👀 Stay lying and look around</button></div>` : ''}</div>
      <div class="row"><button class="btn" onclick="PS.ui.doSleep(120)">😌 Nap (2h)</button><button class="btn btn-gold" onclick="PS.ui.doSleep(360)">😴 Sleep 6h</button><button class="btn btn-active" onclick="PS.ui.doSleep(480)">🌙 Sleep 8h</button>
      ${isNight ? `<button class="btn btn-gold" onclick="PS.ui.doSleep(${Math.round(minsUntilDawn)})">🌅 Sleep Until Dawn (${(minsUntilDawn / 60).toFixed(1)}h)</button>` : ''}</div>
      <div class="card" style="margin-top:10px;"><div class="card-title"><span>Forecast for tomorrow</span><span class="tag">${WEATHER_IC[PS.sim.getForecast()]} ${PS.sim.getForecast()}</span></div><div class="card-desc">${WEATHER_NOTE[PS.sim.getForecast()]}</div></div>
      <p class="card-desc" style="margin-top:8px;">Your game is backed up automatically just before you sleep. If the night goes badly, restore it in ⚙️ Save.</p>`;
  }

  function doSleep(mins) {
    PS.state.backupBeforeSleep();
    PS.sim.advanceMinutes(mins, { exertion: 0, sleeping: true }); closeModal('sleepModal'); snd('sleep');
    const v = PS.state.get().vitals;
    setMiniLog(`😴 Rested ${(mins / 60).toFixed(1)}h. Sleep: ${Math.round(v.sleep)}%, Stamina: ${Math.round(v.stamina)}%.`);
    PS.state.saveGame(); updateHUD();
  }
  /** R: sleep at once where you stand. At night until dawn (06:00), by day a 2-hour nap. A fire beside you warms, a rain cover over it keeps you dry. */
  function sleepNow() {
    if (document.querySelector('.modal-backdrop.open')) return;
    const s = PS.state.get(), hr = s.minuteOfDay / 60, night = hr < 6 || hr >= 18;
    const mins = night ? Math.round(hr >= 6 ? (30 - hr) * 60 : (6 - hr) * 60) : 120, spot = PS.sim.getSleepSpot();
    PS.state.backupBeforeSleep();
    PS.sim.advanceMinutes(mins, { exertion: 0, sleeping: true }); snd('sleep');
    const v = PS.state.get().vitals;
    setMiniLog(`😴 ${night ? 'You slept until dawn' : 'A nap'} (${(mins / 60).toFixed(1)}h) • ${spot.label} (sleep ×${spot.mult.toFixed(2)}). Sleep: ${Math.round(v.sleep)}%, Stamina: ${Math.round(v.stamina)}%.${spot.kind === 'open' ? ' A lit fire beside you warms you; its rain cover, a lean-to or a hut give a better sleep.' : ''} Other lengths: 😴 Rest.`);
    PS.state.saveGame(); updateHUD();
  }


  function updateCompass() {
    const track = document.getElementById('compassTrack'), s = PS.state.get(); if (!track || !s) return;
    const heading = ((-s.player.yaw * 180 / Math.PI) % 360 + 360) % 360;
    const marks = [{ deg: 0, lbl: 'N', cls: 'cardinal' }, { deg: 45, lbl: 'NE', cls: '' }, { deg: 90, lbl: 'E', cls: 'cardinal' }, { deg: 135, lbl: 'SE', cls: '' }, { deg: 180, lbl: 'S', cls: 'cardinal' }, { deg: 225, lbl: 'SW', cls: '' }, { deg: 270, lbl: 'W', cls: 'cardinal' }, { deg: 315, lbl: 'NW', cls: '' }];
    const camp = s.built.find(b => b.type === 'campfire' || b.type === 'shelter');
    if (camp) marks.push({ deg: ((Math.atan2(camp.x - s.player.x, -(camp.z - s.player.z)) * 180 / Math.PI) % 360 + 360) % 360, lbl: '🔥Camp', cls: 'poi-camp' });
    const np = PS.state.findNearestPile(60);
    if (np) marks.push({ deg: ((Math.atan2(np.x - s.player.x, -(np.z - s.player.z)) * 180 / Math.PI) % 360 + 360) % 360, lbl: `${PS.icons.html('pile', 14)}${Math.round(PS.state.getPileDistance(np))}m`, cls: 'poi-pile' });
    const WS = PS.world.WS, sp = PS.world.streamPoint(Math.max(-20 * WS, Math.min(30 * WS, PS.world.streamAt(s.player.x, s.player.z).v)));
    const cp = PS.story.cratePos();
    if (cp && s.pets && s.pets.tamed.some(p => p.species === 'rodent') && Math.hypot(cp.x - s.player.x, cp.z - s.player.z) < 90) {   // your tame rat smells the old crate
      marks.push({ deg: ((Math.atan2(cp.x - s.player.x, -(cp.z - s.player.z)) * 180 / Math.PI) % 360 + 360) % 360, lbl: '🐀❓', cls: 'poi-fibre' });
      if (!updateCompass.ratHint) { updateCompass.ratHint = true; setMiniLog('🐀 Your rat lifts its nose, squeaks and runs off a few steps: it smells something old and wooden nearby (🐀❓ on the compass).'); }
    }
    if (!PS.world.isOnIsland2(s.player.x, s.player.z)) marks.push({ deg: ((Math.atan2(sp.x - s.player.x, -(sp.z - s.player.z)) * 180 / Math.PI) % 360 + 360) % 360, lbl: (s.streamLevel || 0) >= 0.75 ? '🌊Flood' : PS.sim.isStreamMuddy() ? '🟤Muddy' : (s.streamLevel || 0) <= -0.6 ? '💧Low' : '💧Stream', cls: 'poi-stream' });
    if (PS.state.countItem('cordage', 'all') < 2 && !s.built.some(b => b.type === 'shelter')) {   // until the first rope is made: point to the nearest fibre plant
      const nf = PS.world.getNearestFibre(s.player.x, s.player.z, 220);
      if (nf) marks.push({ deg: ((Math.atan2(nf.x - s.player.x, -(nf.z - s.player.z)) * 180 / Math.PI) % 360 + 360) % 360, lbl: `🧵${Math.round(nf.dist)}m`, cls: 'poi-fibre' });
    }
    if (s.spiderGuide) { const g = s.spiderGuide; marks.push({ deg: ((Math.atan2(g.x - s.player.x, -(g.z - s.player.z)) * 180 / Math.PI) % 360 + 360) % 360, lbl: `🕷️${Math.round(Math.hypot(g.x - s.player.x, g.z - s.player.z))}m`, cls: 'poi-spider' }); }
    const nv = PS.world.getNearestVent(s.player.x, s.player.z);
    if (nv) marks.push({ deg: ((Math.atan2(nv.x - s.player.x, -(nv.z - s.player.z)) * 180 / Math.PI) % 360 + 360) % 360, lbl: `🌋${Math.round(nv.dist)}m`, cls: 'poi-camp' });
    let html = '';
    marks.forEach(m => { let diff = m.deg - heading; if (diff > 180) diff -= 360; if (diff < -180) diff += 360; if (Math.abs(diff) <= 85) html += `<span class="comp-mark ${m.cls}" style="left:${(50 + (diff / 85) * 48).toFixed(1)}%">${m.lbl}</span>`; });
    track.innerHTML = html;
  }

  function updateTargetCard() {
    const ch = document.getElementById('crosshair'), tc = document.getElementById('targetCard');
    const { target, dist } = PS.world.getCurrentTarget(), s = PS.state.get();
    if (!target || !s || PS.world.isGhostActive()) { ch.classList.remove('active'); tc.style.display = 'none'; return; }
    ch.classList.add('active'); tc.style.display = 'flex';
    const d = target.userData, tool = PS.state.getEquippedTool();
    if (d.kind === 'plant' || d.kind === 'fauna') PS.state.journalSee(d.kind, d.id);
    let name = '', meta = '', action = '', hint = '', icKey = '', icItem = false;
    if (d.kind === 'plant') {
      const p = PS.DATA.PLANTS[d.id], stage = PS.state.getBotanyStage(p.id), depleted = PS.state.isNodeDepleted(d.nodeId);
      name = PS.state.getDisplayName(p.id); icKey = p.id; icItem = true;
      meta = `${PS.guide.isFibre(p.id) ? '🧵 FIBRE PLANT • ' : ''}${dist.toFixed(1)}m • ${stage === 2 ? p.scientific : (stage === 1 ? 'Stage 1 Observed' : 'Unidentified Specimen')}`;
      const fl = fellLine(d, s);
      if (fl && fl.action) action = fl.action;
      else if (depleted) action = `🌱 Regrowing (${PS.state.getNodeDaysLeft(d.nodeId).toFixed(1)}d remaining)`;
      else {
        const isWoody = (p.id === 'bamboo' || p.id === 'coconut' || p.id === 'sisal');
        const boosted = (isWoody && (tool.id === 'machete' || tool.id === 'knife')) || (!isWoody && tool.id === 'knife');
        action = `${stage < 2 ? 'LMB: Identify • E: Harvest' : 'LMB: Harvest'} ${(isWoody && tool.id === 'machete') ? 3 : (boosted ? 2 : 1)}× (${boosted ? 15 : 25}m${boosted ? ` • ${tool.short} Bonus` : ''})`;
      }
      hint = stage < 2 ? `[LMB / I] ${stage === 0 ? 'Start identifying: Field Observation (10m)' : 'Continue identifying: Identification Key'}` : `[I] Botanical Card • ⭐ ${PS.state.SPECIES_LEVELS[PS.state.getSpeciesLevel(p.id)].n}`;
      if (fl && fl.hint) hint += fl.hint;
      if (PS.guide.isFibre(p.id)) hint += ` • 🧵 ${PS.guide.FIBRE[p.id].part}: harvest (E), then Craft (C) → ${p.id === 'coconut' ? 'Coir' : 'Plant'} Cordage`;
      const mat = PS.input.plantMaterialInfo(p, tool.id);
      if (mat && !PS.world.getFelledState(d.nodeId)) {
        const mid = d.nodeId + '_mat';
        hint += PS.state.isNodeDepleted(mid) ? ` • T: stripped (${PS.state.getNodeDaysLeft(mid).toFixed(1)}d)` : ` • T: ${mat.verb} ${mat.qty}× (${mat.mins}m)`;
      }
    } else if (d.kind === 'fauna') {
      const f = PS.DATA.FAUNA[d.id]; icKey = 'fauna_' + f.id;
      name = f.id === 'tortoise' && s.tortoise.befriended ? `🐢 ${s.tortoise.name} (Homestead Pet)` : f.name;
      meta = `${dist.toFixed(1)}m • ${f.danger ? '☠️ Venomous: do not touch' : f.id === 'flying_fox' ? 'Protected wildlife' : f.petOnly ? 'Friendly Wildlife' : 'Island Fauna'}`;
      const pet = (s.pets.tamed.some(x => x.nodeId === d.nodeId)) || (f.id === 'tortoise' && s.tortoise.befriended);
      if (pet) { action = f.id === 'amethyst_spider' ? '🕷️ LMB: ask it to show the way' : '💚 Your companion'; name = (f.id === 'rodent' ? petTitle(d.nodeId, '🐀 Tame Rat') : f.id === 'gecko' ? petTitle(d.nodeId, '🦎 Tame Gecko') : f.id === 'amethyst_spider' ? '🕷️ Your Amethyst Spider' : name); }
      else if (f.id === 'tortoise') action = `RMB → Offer food (bananas best) • trust ${s.tortoise.trust}%`;
      else if (f.id === 'gecko') action = `RMB → Offer ripe sweet fruit to tame it • trust ${s.pets.trust[d.nodeId] || 0}%`;
      else if (f.id === 'rodent') action = `Click → Offer food to tame it, or hunt it • trust ${s.pets.trust[d.nodeId] || 0}%`;
      else if (f.id === 'amethyst_spider') action = s.pets.tamed.some(x => x.nodeId === d.nodeId) ? '🕷️ LMB: ask it to show the way' : `RMB → Offer moths to tame it • trust ${s.pets.trust[d.nodeId] || 0}% • ${PS.state.countItem('moths', 'pack') ? 'LMB: offer a moth' : 'LMB swats!'}`;
      else if (f.danger) action = '⚠️ Look, never touch: [I] notes';
      else if (f.id === 'flying_fox') action = '🦇 Protected fruit bat: [I] notes';
      else if (f.id === 'fish') {
        const hi = PS.state.getAvailableTools().findIndex(t => t.id === 'hooks');
        action = tool.id === 'hooks' ? `LMB: Catch with Hooks (35m, 2 fish) • ${s.gear.hooksLeft} catches left`
          : `LMB: Catch with ${tool.short} (${tool.id === 'spear' ? (s.gear.flintSpear ? 20 : 30) : 45}m, 1 fish)${hi >= 0 ? ` • Hooks (key ${hi + 1}): 2 fish` : ''}`;
      }
      else action = `LMB: Catch with ${tool.short} (${tool.id === 'spear' ? '15–30m, 1 animal' : '20–45m'})`;
      hint = 'RMB: all options • [I] Ecological Notes';
    } else if (d.kind === 'resource') {
      const fast = tool.id === 'machete' && !['stones', 'basalt', 'flint', 'obsidian', 'clay'].includes(d.id);
      name = d.name; icKey = d.id; meta = `${dist.toFixed(1)}m • ${PS.DATA.JUNGLE_PLANTS[d.id] ? `${PS.DATA.JUNGLE_PLANTS[d.id].scientific}${PS.DATA.JUNGLE_PLANTS[d.id].cz ? ', ' + PS.DATA.JUNGLE_PLANTS[d.id].cz : ''} • [I] Uses` : 'Crafting Material'}`;
      action = ['resin', 'rattan', 'chonta', 'spiny_root'].includes(d.id) ? (['knife', 'machete'].includes(tool.id) ? `LMB: Cut with the ${tool.short} (${tool.id === 'machete' ? 20 : 30}m)` : 'Equip the knife or machete to cut it')
        : d.id === 'log' ? 'LMB: Haul 1× Driftwood Log (25m, heavy)' : `LMB: Collect ${d.id === 'flint' || d.id === 'obsidian' ? 1 : fast ? 3 : 2}× (${fast ? 15 : 20}m${fast ? ' • Machete' : ''})`; hint = 'RMB: options • Wheel / 1–9: switch tool';
      if (d.id === 'resin') hint = `K: gather hardened resin drops by hand, without wounding the tree (10m)${PS.state.isNodeDepleted(d.nodeId + '_tears') ? ' • none left now' : ''} • ` + hint;
      const fl = fellLine(d, s);
      if (fl) { if (fl.action) action = fl.action; if (fl.hint) hint += fl.hint; }
    } else if (d.kind === 'structure') {
      const b = s.built[d.builtIdx];
      const sp = b && b.type === 'site' ? PS.DATA.STRUCTURES.find(x => x.type === b.siteType) : null;
      name = b ? (sp ? `🚧 ${K.structName(b)}${sp.stages ? ` (stage ${(b.hutStage || 0) + 1}/4)` : ''}` : K.structName(b)) : 'Structure'; icKey = b ? 'struct_' + b.type : ''; meta = `${dist.toFixed(1)}m • Homestead Structure`;
      const held = PS.DATA.PLANTS[PS.state.getHeldSeed()] ? PS.state.getHeldSeed() : null, torch = PS.state.getTorchMinutes() > 0;
      action = (b && b.type === 'campfire' && !s.fire.lit && torch) ? `E / LMB: Light the fire with the burning branch (needs 1× Dry Wood)`
        : (b && b.type === 'garden' && held) ? (b.plantId ? `${b.pit ? 'Pit' : 'Bed'} already grows ${PS.DATA.PLANTS[b.plantId].name} • LMB: Open panel` : ((PS.DATA.PLANTS[held].plantIn === 'pit') === !!b.pit ? `E / LMB: Plant ${PS.DATA.PLANTS[held].name}` : (b.pit ? `${PS.DATA.PLANTS[held].name} needs a Garden Bed` : `${PS.DATA.PLANTS[held].name} needs a Planting Pit`)))
        : (b && b.type === 'campfire' && !s.fire.lit && tool.id === 'lighter') ? `LMB: Light Fire directly with ${tool.short}`
        : (b && b.type === 'campfire' && !s.fire.lit && tool.id === 'knife' && PS.state.countItem('flint', 'pack') > 0) ? 'LMB: Strike the chalcedony on the knife to light the fire (12m)'
        : sp ? `H / LMB: Open the site • ${Object.entries(K.siteCost(b)).map(([k, v]) => `${Math.min(v, (b.delivered || {})[k] || 0)}/${v} ${PS.state.itemName(k)}`).join(', ')}` : 'LMB: Open Management Panel';
      hint = '[H] Full Homestead & Ecology Dashboard';
    } else if (d.kind === 'crate') {
      icKey = ''; name = '📦 An old wooden crate'; meta = `${dist.toFixed(1)}m • rotten planks, rusty iron bands`; action = 'LMB / E: Pry it open (20m)'; hint = 'Someone hid this here long ago.';
    } else if (d.kind === 'vent') {
      icKey = ''; name = `🌋 ${d.name}`; meta = `${dist.toFixed(1)}m • hot volcanic gases (the volcano is dormant, not dead)`;
      action = PS.state.getTorchMinutes() > 0 ? `🔥 Branch burning: ${Math.ceil(PS.state.getTorchMinutes() - 0.05)} min left`
        : PS.state.getHeldSeed() === 'firewood' ? 'E / LMB: Light the branch in your hand (burns 30 min)' : 'Take a branch in hand (Backpack → ✋), then E here';
      hint = 'A burning branch lights your way at night and can light a cold fire place.';
    } else if (d.kind === 'pile') {
      const pile = PS.state.getPileById(d.pileId), items = pile ? pile.items : [];
      icKey = 'pile'; name = 'Ground Pile';
      meta = `${dist.toFixed(1)}m • ${items.length} stack(s) • ${PS.state.getSlotsWeight(items).toFixed(1)} kg`;
      action = 'E: Pick up everything • LMB: Open pile (take some or drop more)';
      hint = items.slice(0, 4).map(i => `${PS.state.itemName(i.id)} ×${i.qty}`).join(' • ') + (items.length > 4 ? ' …' : '');
    }
    const tcKey = icKey + (icItem ? ':' + PS.state.getBotanyStage(icKey) : '');
    if (tcKey !== lastTcIcon) {
      lastTcIcon = tcKey;
      document.getElementById('tcIc').innerHTML = icKey ? (icItem ? PS.icons.forItem(icKey, 38) : PS.icons.html(icKey, 38)) : '';
    }
    document.getElementById('tcName').textContent = name; document.getElementById('tcMeta').textContent = meta;
    document.getElementById('tcAction').textContent = action; document.getElementById('tcHint').textContent = hint;
  }

  function drawHandItem(animTime, walkBob) {
    const c = document.getElementById('handCanvas'), s = PS.state.get(); if (!c || !s) return;
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height);
    const t = PS.state.getEquippedTool(), swing = PS.input.getHandSwing(), torch = PS.state.getTorchMinutes() > 0;
    ctx.save(); ctx.translate(86, 124 + Math.sin(walkBob) * 5); ctx.rotate(-0.18 + swing * 0.62);
    if (torch) {   // burning branch from the volcano
      ctx.fillStyle = '#6b4a2b'; ctx.fillRect(-6, -70, 12, 104);
      ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.ellipse(0, -84, 12, 20 + Math.sin(animTime * 16) * 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd45c'; ctx.beginPath(); ctx.ellipse(0, -78, 6, 11 + Math.cos(animTime * 21) * 2, 0, 0, Math.PI * 2); ctx.fill();
    } else if (t.id === 'knife') {
      ctx.fillStyle = '#5c4028'; ctx.fillRect(-9, -8, 18, 44);
      ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(9, -8); ctx.lineTo(13, -76); ctx.lineTo(-7, -54); ctx.closePath(); ctx.fill();
    } else if (t.id === 'lighter') {
      ctx.fillStyle = '#c94a38'; ctx.fillRect(-14, -22, 28, 48); ctx.fillStyle = '#b0bec5'; ctx.fillRect(-14, -38, 28, 16);
      if (s.gear.lighterFuel > 0) {
        ctx.fillStyle = '#ffb74d'; ctx.beginPath(); ctx.ellipse(0, -50, 7, 11 + Math.sin(animTime * 18) * 2.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.ellipse(0, -47, 3.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (t.id === 'spear') {
      ctx.fillStyle = '#8cb559'; ctx.fillRect(-5, -104, 10, 140);
      ctx.fillStyle = '#e0d3b8'; ctx.beginPath(); ctx.moveTo(-7, -100); ctx.lineTo(7, -100); ctx.lineTo(0, -128); ctx.closePath(); ctx.fill();
    } else if (t.id === 'hooks') {   // hand line wound on a piece of bamboo, two hooks swinging from it
      const iron = s.gear.ironHooks, hookCol = iron ? '#5f5049' : '#4a3626', sw = Math.sin(animTime * 1.7) * 4;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const g = ctx.createLinearGradient(-9, 0, 9, 0); g.addColorStop(0, '#6f8f42'); g.addColorStop(0.4, '#b4cf7c'); g.addColorStop(1, '#64823a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-8, 36); ctx.quadraticCurveTo(-10, -20, -8, -74); ctx.quadraticCurveTo(0, -80, 8, -74); ctx.quadraticCurveTo(10, -20, 8, 36); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#59742f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, -60); ctx.quadraticCurveTo(0, -56, 9, -60); ctx.stroke();
      ctx.fillStyle = '#b08d58'; ctx.beginPath(); ctx.ellipse(0, -29, 15, 21, 0, 0, Math.PI * 2); ctx.fill();   // the coil
      for (let i = 0; i < 10; i++) { const y = -46 + i * 3.8, w = 15 * Math.sqrt(Math.max(0, 1 - Math.pow((y + 29) / 21, 2))); ctx.strokeStyle = i % 2 ? '#8a6a3c' : '#d9bd88'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-w, y - 1.5); ctx.quadraticCurveTo(0, y + 4, w, y); ctx.stroke(); }
      [[-34 + sw, -30, 1], [-22 + sw * 0.7, -62, 0.85]].forEach(([x, y, k]) => {
        ctx.strokeStyle = '#d9bd88'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-5, -70); ctx.bezierCurveTo(-20, -96, x, y - 30, x, y); ctx.stroke();
        ctx.strokeStyle = hookCol; ctx.lineWidth = 3.6 * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 13 * k); ctx.bezierCurveTo(x, y + 28 * k, x - 16 * k, y + 28 * k, x - 15 * k, y + 13 * k); ctx.stroke();
        ctx.fillStyle = hookCol; ctx.beginPath(); ctx.moveTo(x - 17 * k, y + 14 * k); ctx.quadraticCurveTo(x - 16 * k, y + 8 * k, x - 12 * k, y + 3 * k); ctx.quadraticCurveTo(x - 12.5 * k, y + 9 * k, x - 13 * k, y + 14 * k); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#c9a66b'; ctx.lineWidth = 5 * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 5 * k); ctx.stroke();   // lashing
      });
    } else if (t.id === 'machete') {
      ctx.fillStyle = '#7c5c3b'; ctx.fillRect(-7, -90, 14, 128);
      ctx.fillStyle = '#8e9694'; ctx.beginPath(); ctx.moveTo(-24, -80); ctx.lineTo(11, -90); ctx.lineTo(11, -58); ctx.lineTo(-24, -64); ctx.closePath(); ctx.fill();
    } else if (t.id === 'axe' || t.id === 'adze' || t.id === 'hoe') {   // a branch for a handle, the head lashed on at the top
      const wood = ctx.createLinearGradient(-8, 0, 8, 0); wood.addColorStop(0, '#6a4526'); wood.addColorStop(0.45, '#b0804e'); wood.addColorStop(1, '#5f3d21');
      ctx.fillStyle = wood; ctx.beginPath(); ctx.moveTo(-6, 38); ctx.quadraticCurveTo(-10, -20, -5, -98); ctx.quadraticCurveTo(1, -104, 7, -98); ctx.quadraticCurveTo(3, -20, 8, 38); ctx.closePath(); ctx.fill();
      const C = { axe: ['#26262a', '#5d5d66'], adze: ['#4b3f3a', '#8d7c72'], hoe: ['#8f7a9c', '#d8cce0'] }[t.id], hd = ctx.createLinearGradient(-44, -96, 14, -60); hd.addColorStop(0, C[1]); hd.addColorStop(1, C[0]); ctx.fillStyle = hd;
      ctx.beginPath();
      if (t.id === 'axe') { ctx.moveTo(15, -92); ctx.bezierCurveTo(2, -99, -20, -98, -42, -104); ctx.bezierCurveTo(-52, -88, -50, -68, -40, -54); ctx.bezierCurveTo(-20, -64, 2, -64, 15, -68); ctx.quadraticCurveTo(20, -80, 15, -92); }
      else { ctx.moveTo(13, -94); ctx.bezierCurveTo(-8, -102, -32, -96, -47, -70); ctx.quadraticCurveTo(-50, -60, -44, -55); ctx.bezierCurveTo(-32, -74, -10, -80, 13, -76); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      if (t.id !== 'adze') { ctx.strokeStyle = '#c9a66b'; ctx.lineWidth = 3; ctx.lineCap = 'round'; [[-94, -70], [-86, -62], [-70, -92], [-62, -84]].forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(-9, a); ctx.quadraticCurveTo(0, (a + b) / 2 + 3, 10, b); ctx.stroke(); }); }
    } else if (t.id === 'canteen') {
      ctx.fillStyle = '#7ba650'; ctx.fillRect(-16, -64, 32, 74); ctx.strokeStyle = '#d9cc98'; ctx.lineWidth = 4; ctx.strokeRect(-16, -34, 32, 9);
    } else if (t.id === 'firePlow') {
      ctx.fillStyle = '#997a46'; ctx.fillRect(-9, -78, 18, 104); ctx.strokeStyle = '#4f3b20'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -72); ctx.lineTo(0, 10); ctx.stroke();
    } else if (t.id === 'chiliSpray') {
      ctx.fillStyle = '#b84232'; ctx.fillRect(-14, -56, 28, 66); ctx.fillStyle = '#ebba62'; ctx.fillRect(-6, -70, 12, 14);
    }   // bare hands: nothing drawn (the plain skin-coloured oval looked like a stray spot)
    ctx.restore();
  }

  /** Keep the target card, build banner and mini log above the (possibly wrapped) bottom toolbar. */
  // ---------- Minimisable HUD (UI preference, kept outside the save) ----------
  const HUD_PREF = 'ps_hud_min';
  let hudMin = (() => { try { return JSON.parse(localStorage.getItem(HUD_PREF)) || {}; } catch (e) { return {}; } })();
  if (hudMin.menu === undefined) hudMin.menu = window.innerWidth < 900;   // small screens start with the menu folded
  function applyHudMin() {
    ['controls', 'vitals', 'menu', 'all'].forEach(k => document.body.classList.toggle('min-' + k, !!hudMin[k]));
    const mb = document.getElementById('menuMinBtn'); if (mb) { mb.textContent = hudMin.menu ? '☰ Menu' : '▾'; }
    const cb = document.getElementById('ctrlMinBtn'); if (cb) { cb.textContent = hudMin.controls ? '⏱ ◂' : '▸'; }
    layoutBottomStack.last = null;
  }
  function toggleHudPart(k) {
    hudMin[k] = !hudMin[k];
    try { localStorage.setItem(HUD_PREF, JSON.stringify(hudMin)); } catch (e) {}
    snd('click'); applyHudMin(); updateHUD();
    if (k === 'all' && hudMin.all) showToast('Clear view. Press V (or 👁 top right) to show the panels.');
  }
  function toggleHints() {
    const s = PS.state.get(); s.showAdvisor = !s.showAdvisor; PS.state.saveGame(); snd('click');
    showToast(s.showAdvisor ? '💡 Survival hints on' : '💡 Survival hints off (turn on again with 💡)'); updateHUD();
  }

  function layoutBottomStack() {
    const hb = document.querySelector('.hud-bottom-center'); if (!hb) return;
    const stack = document.body.classList.contains('min-all') ? 12 : Math.round(window.innerHeight - hb.getBoundingClientRect().top);
    if (stack === layoutBottomStack.last) return;
    layoutBottomStack.last = stack;
    const ml = document.getElementById('miniLog'), tc = document.getElementById('targetCard'), bb = document.getElementById('buildBanner');
    if (ml) ml.style.bottom = (stack + 8) + 'px';
    if (tc) tc.style.bottom = (stack + 44) + 'px';
    if (bb) bb.style.bottom = (stack + 44) + 'px';
  }

  function updateHUD() {
    const s = PS.state.get(); if (!s) return;
    if (s.dead && !document.querySelector('.modal-backdrop.open')) showDeath(s.dead);   // the island won: nothing goes on until you choose
    const diff = PS.state.getDiffConfig(), phys = PS.sim.getPhysiologyMods(), enc = phys.encumbrance;
    const dBadge = document.getElementById('diffBadge'); dBadge.textContent = diff.label; dBadge.className = `badge ${diff.badgeClass}`;
    const tide = PS.world.getTideInfo ? PS.world.getTideInfo() : null;
    const season = PS.sim.getSeason();
    document.getElementById('clockTxt').textContent = `Day ${s.day} • ${PS.sim.formatClock()} • ${season.icon}` + (tide ? ` • 🌊${tide.rising ? '↑' : '↓'}` : '');
    const wt = document.getElementById('weatherTxt');
    const cl = PS.sim.getLocalClimate();
    wt.textContent = `${WEATHER_IC[s.weather] || '☀️'} ${Math.round(cl.temp)}°C • 💧${Math.round(cl.hum)}%`;
    wt.title = `Here: ${cl.label}. Felt temperature ${cl.temp.toFixed(1)}°C (air in the shade ${cl.air.toFixed(1)}°C), humidity ${Math.round(cl.hum)}%.${cl.humidFatigue > 0.2 ? ' Humid air is tiring: stamina returns slowly.' : ''}\nStream: ${(s.streamLevel || 0) >= 0.75 ? 'in flood, not drinkable' : PS.sim.isStreamMuddy() ? 'muddy after the flood, not drinkable for a day' : (s.streamLevel || 0) >= 0.4 ? 'rising' : (s.streamLevel || 0) <= -0.6 ? 'low after a dry spell' : 'normal'}.\n${s.weather}. ${WEATHER_NOTE[s.weather] || ''}\nTomorrow: ${PS.sim.getForecast()}\n${season.name}: day ${season.dayIn} of ${season.len}. ${season.wet ? 'Frequent storms, a full stream, rambutans and avocados ripen.' : 'Few storms, the lower stream sinks into the sand, mangoes ripen: keep water in store.'}${tide ? `\nTide: ${tide.rising ? 'rising (flood tide)' : 'falling (ebb tide)'}, ${tide.frac > 0.85 ? 'near high water' : tide.frac < 0.15 ? 'near low water' : Math.round(tide.frac * 100) + ' % of the way to high water'}. Next low water in ${Math.floor(tide.low / 60)} h ${Math.round(tide.low % 60)} min, next high water in ${Math.floor(tide.high / 60)} h ${Math.round(tide.high % 60)} min. Range today ${(tide.range).toFixed(1)} m (${tide.range > 0.42 ? 'spring tide' : tide.range < 0.22 ? 'neap tide' : 'middling'}). At low water the reef flat dries out.` : ''}`;
    if (lastWeather && lastWeather !== s.weather) { showToast(`${WEATHER_IC[s.weather]} ${WEATHER_NOTE[s.weather]}`); if (s.weather === 'Tropical Rainstorm') snd('warn'); }
    lastWeather = s.weather;
    const wBadge = document.getElementById('weightBadge');
    wBadge.textContent = `⚖️ ${enc.weight.toFixed(1)} / ${enc.maxWeight} kg`;
    wBadge.className = `badge badge-weight ${enc.status === 'over' ? 'over' : (enc.status === 'heavy' ? 'heavy' : '')}`;
    [0, 1, 60, 360, 1440].forEach(sp => { const btn = document.getElementById(`spd${sp}`); if (btn) btn.classList.toggle('btn-active', s.speed === sp); });

    const alerts = [...phys.penalties];
    if (s.ailments.sunburn > 20) alerts.push(`☀️ Sunburn ${Math.round(s.ailments.sunburn)}%`);
    if (s.ailments.bites > 20) alerts.push(`🦟 Bites ${Math.round(s.ailments.bites)}%`);
    if (s.ailments.nausea > 15) alerts.push(`🤢 Toxin Nausea ${Math.round(s.ailments.nausea)}%`);
    if (s.ailments.giUpset > 15) alerts.push(`🤢 GI Upset ${Math.round(s.ailments.giUpset)}%`);
    document.getElementById('alertsRow').innerHTML = alerts.map(a => `<span class="alert-chip">${a}</span>`).join('');
    const tip = s.showAdvisor ? getAdvisorTip() : '';
    document.getElementById('advisorBox').innerHTML = tip ? `<div class="advisor-chip">${tip}<button class="chip-x" onpointerdown="PS.ui.toggleHints()" title="Hide hints (turn on again with 💡)">×</button></div>` : '';
    const hb = document.getElementById('btnHints'); if (hb) hb.classList.toggle('btn-active', !!s.showAdvisor);

    const v = s.vitals;
    const bar = (lbl, valTxt, pct, col, title) => `<div class="v-item" title="${title}"><div class="v-lbl"><span>${lbl}</span><span>${valTxt}</span></div><div class="v-track"><div class="v-fill" style="width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></div></div></div>`;
    const kcalPct = (v.kcal / v.maxKcal) * 100, biome = PS.world.getBiomeAt ? PS.world.getBiomeAt(s.player.x, s.player.z) : 'beach';
    const vMin = `<button class="min-btn" onpointerdown="PS.ui.toggleHudPart('vitals')" title="${hudMin.vitals ? 'Show the full panel' : 'Minimise this panel'}">${hudMin.vitals ? '▴' : '–'}</button>`;
    const low = (x, lim) => x < lim ? ' class="v-low"' : '';
    if (hudMin.vitals) document.getElementById('vitalsHud').innerHTML = `${vMin}<div class="vit-compact">
      <span${low(kcalPct, 22)} title="Calories">⚡${Math.round(v.kcal)}</span><span${low(v.water, 25)} title="Hydration">💧${Math.round(v.water)}%</span>
      <span${low(v.sleep, 20)} title="Sleep">🌙${Math.round(v.sleep)}%</span><span${low(v.stamina, 18)} title="Stamina">💪${Math.round(v.stamina)}%</span></div>`;
    else document.getElementById('vitalsHud').innerHTML = `${vMin}
      <div class="vital-row">
        ${bar('⚡ Calories', `${Math.round(v.kcal)}`, kcalPct, kcalPct < 22 ? '#e97a60' : '#ebba62', 'Daily energy reserves')}
        ${bar('💧 Hydration', `${Math.round(v.water)}%`, v.water, v.water < 25 ? '#e97a60' : '#56b9ec', 'Water balance (<25% slows movement)')}
        ${bar('🌙 Sleep', `${Math.round(v.sleep)}%`, v.sleep, v.sleep < 20 ? '#e97a60' : '#ab90e3', 'Circadian sleep reserve')}
        ${bar('💪 Stamina', `${Math.round(v.stamina)}%`, v.stamina, v.stamina < 18 ? '#e97a60' : '#68c980', 'Physical exertion capacity')}
      </div>
      <div class="macro-line"><span>C:${Math.round(v.carbs)}%</span><span>P:${Math.round(v.protein)}%</span><span>F:${Math.round(v.fat)}%</span><span ${v.bodyTemp < 36 || v.bodyTemp > 37.6 ? 'style="color:var(--coral);font-weight:700" title="Body temperature out of the normal range: it slows you down"' : ''}>🌡️${v.bodyTemp.toFixed(1)}°C</span><span ${v.morale < 25 ? 'style="color:var(--coral);font-weight:700" title="Low spirits: slower recovery"' : 'title="Morale"'}>😊${Math.round(v.morale)}%</span>${diff.trackMicros ? `<span>🍊VitC:${Math.round(v.vitC)}%</span><span>🧂Elec:${Math.round(v.elec)}%</span>` : ''}</div>
      <div class="zone-mini"><span>📍 ${biome.toUpperCase()} • 🌿 ${PS.state.getMasteredCount()}/${Object.keys(PS.DATA.PLANTS).length}</span><span>${s.tortoise.befriended ? `🐢 ${s.tortoise.name}` : `🔥 ${s.fire.lit ? 'Lit' : 'Out'}`}</span></div>`;

    const tools = PS.state.getAvailableTools(), eq = PS.state.getEquippedTool(), torchMin = PS.state.getTorchMinutes();
    if (s.torchUntil && !torchMin) { PS.state.dropTorch(); setMiniLog('The burning branch has burnt out.'); }
    const held = torchMin ? 'torch' : PS.state.getHeldSeed();
    const heldTitle = held === 'torch' ? `Burning branch: ${Math.ceil(torchMin - 0.05)} min left. E on a cold fire place lights it. Q puts it out.`
      : held === 'firewood' ? `Branch in hand (${PS.state.countItem('firewood', 'pack')}× Dry Wood) — E over a volcano vent lights it. Q puts it away.`
      : held ? `In hand: ${PS.state.itemName(held)} ×${PS.state.countItem(held, 'pack')} — aim at an empty garden bed and press E. Click or Q to put it away.` : '';
    document.getElementById('toolbeltBar').innerHTML = (held ? `
      <div class="tool-slot selected seed-slot" onclick="PS.ui.putAwaySeed()" title="${heldTitle}">
        <span class="t-key">Q</span><span class="t-ic">${held === 'torch' ? '<span style="font-size:20px;line-height:1">🔥</span>' : PS.icons.forItem(held, 20)}</span>${held === 'torch' ? `<span class="t-sub">${Math.ceil(torchMin - 0.05)}m</span>` : ''}</div>` : '') + tools.map((t, idx) => `
      <div class="tool-slot ${!held && t.id === eq.id ? 'selected' : ''}" onclick="PS.state.selectToolIndex(${idx});PS.audio.play('equip');PS.ui.updateHUD();" title="${t.name}${t.sub ? ' • ' + t.sub : ''} (Key ${idx + 1})">
        <span class="t-key">${idx + 1}</span><span class="t-ic">${PS.icons.html('tool_' + t.id, 20)}</span>${t.badge ? `<span class="t-left">${t.badge}</span>` : ''}
      </div>`).join('');
    layoutBottomStack();
    const ht = document.querySelector('.hud-top'), qp = document.getElementById('questPanel'), as = document.getElementById('advisorStrip');
    if (ht && qp) qp.style.top = Math.round(ht.getBoundingClientRect().bottom + 44) + 'px';
    if (ht && as) as.style.top = Math.round(ht.getBoundingClientRect().bottom + 8) + 'px';
    updateQuests();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { initTooltip(); applyHudMin(); }); else { initTooltip(); applyHudMin(); }

  // Parts of the interface in their own files: ui-inventory.js, ui-homestead.js, ui-panels.js
  const K = { V, byPossibility, closeAllModals, closeModal, costChips, esc, haveShare, ic, openModal, setMiniLog, showToast, snd, updateHUD };
  Object.assign(K, PS.uiParts.inventory(K)); Object.assign(K, PS.uiParts.homestead(K)); Object.assign(K, PS.uiParts.panels(K));
  const { initTooltip, dragStart, dragOver, dragLeave, dropOn, renderInvModal, handleConsume, handleAloe, handleTransfer, handleDrop, takeAllFromPile, openPile, takeAllFromPileId, handleRecipe, renderHomesteadModal, siteAction, beginGhostBuild, openStructurePanel, fellLine, structAction, holdSeed, putAwaySeed, lightBranchAtVent, sowHeldSeed, startDrying, lieDownAt, renderGuideModal, renderSettingsModal, uploadCustomAsset, resetSelectedAsset, getAdvisorTip, renderAdvice, updateQuests, toggleQuests } = K;

  return {
    showToast, setMiniLog, openModal, closeModal, closeAllModals, selectDiff, startNewGame, showIntro, requestNewGame, confirmNewGame, takeAllFromPileId, lieDownAt,
    showCollapse, showDeath, siteAction, setSpeed, jumpTimeHours, advanceOneDayStep, inspectTargetInSight, advanceBotanyStudy, keyPick, keyGuess, lensPart, lensTip, senseTest, openActionMenu, closeActionMenu, runMenuAction, textSize, getTextSize, askPetName, savePetName, petTitle,
    structName: K.structName, showShipwreck,
    setInvTab: t => { V.invTab = t; snd('tab'); renderInvModal(); bodyToTop('invBody'); }, setHomeTab: t => { V.homeTab = t; snd('tab'); renderHomesteadModal(); bodyToTop('homesteadBody'); },
    setGuideTab: t => { V.guideTab = t; snd('tab'); renderGuideModal(); bodyToTop('guideBody'); },
    toggleHudPart, toggleHints, whereAmI: () => K.whereAmI(), holdSeed, putAwaySeed, sowHeldSeed, lightBranchAtVent,
    holdTool: i => { PS.state.selectToolIndex(i); snd('equip'); updateHUD(); renderInvModal(); },
    onGameLoaded: msg => {
      V.activePileId = null; lastWeather = null; PS.main.after({ kind: 'loaded', text: msg }); PS.world.syncFromState(); if (PS.input.syncCameraTargets) PS.input.syncCameraTargets(); closeAllModals(); updateHUD(); snd('discover'); showToast(msg);
    },
    loadFromDisk: () => document.getElementById('importJsonInput').click(),
    switchSlot: n => {
      const r = PS.state.switchSlot(n); if (!r.ok) return;
      PS.main.after(r.fresh ? { kind: 'new' } : { kind: 'loaded', text: `Loaded slot ${n}: Day ${PS.state.get().day}` });
      V.activePileId = null; lastWeather = null; PS.world.syncFromState(); PS.input.syncCameraTargets(); closeAllModals(); updateHUD(); snd('discover');
      if (r.fresh) openModal('newGameModal'); else showToast(`Loaded slot ${n}: Day ${PS.state.get().day}`);
    },
    loadArchive: name => {
      if (!PS.state.restoreArchive(name)) { snd('deny'); showToast('That saved game could not be loaded.'); return; }
      PS.main.after({ kind: 'loaded', text: `Loaded ${name}: Day ${PS.state.get().day}. The game you left was saved too.` });
      V.activePileId = null; lastWeather = null; PS.world.syncFromState(); PS.input.syncCameraTargets(); closeAllModals(); updateHUD(); snd('discover');
      showToast(`Loaded ${name}: Day ${PS.state.get().day}. The game you left was saved too.`);
    },
    restoreSleepBackup: () => {
      if (!PS.state.restoreSleepBackup()) { snd('deny'); showToast('No pre-sleep backup in this slot.'); return; }
      lastWeather = null; PS.world.syncFromState(); PS.input.syncCameraTargets(); closeAllModals(); updateHUD(); snd('discover');
      showToast(`Restored the backup from before sleep (Day ${PS.state.get().day}).`);
    },
    sleepNow, toggleQuests, setInvFilter: f => { V.invFilter = f; snd('tab'); renderInvModal(); }, setStoreFilter: f => { V.storeFilter = f; snd('tab'); renderInvModal(); }, setInvSort: v => { V.invSort = v; snd('click'); renderInvModal(); },
    setMoveAmt: a => { V.moveAmt = a; snd('click'); renderInvModal(); }, dragStart, dragOver, dragLeave, dropOn, initTooltip,
    handleConsume, handleAloe, handleTransfer, handleDrop, takeAllFromPile, openPile, handleRecipe, beginGhostBuild, openStructurePanel, structAction,
    startDrying, doSleep, uploadCustomAsset, resetSelectedAsset,
    updateCompass, updateTargetCard, drawHandItem, updateHUD, showAutoPauseNotice
  };
})();
