/* Thera: what the player does (E / click, I, R), the stops, the clues, the assembly and the endings. */
window.TH = window.TH || {};
TH.act = (function () {
  let current = null, ashTimer = 0, quakeTimer = 0;
  const st = () => TH.state.get(), stage = () => TH.STAGES[st().stage];
  const target = () => current, setTarget = t => { current = t; };
  const clueIds = () => Object.keys(TH.CLUES);
  const missing = () => clueIds().filter(id => !st().clues[id]);
  const OBJ_SPECIES = { dolphinjar: 'dolphin', obsidian: 'obsidian', lineara: 'lineara' };

  // ----- stops -----
  function applyStage() {
    const s = st(), g = stage();
    s.minute = g.minute; ashTimer = g.ashStops || 0; quakeTimer = 18;
    TH.world.setStage(s.stage, g);
  }
  function enterStage(i) {
    const s = st(); s.stage = i; s.arrived = false; const g = stage();
    s.player.x = g.spawn[0]; s.player.z = g.spawn[1]; s.player.yaw = aim(i); s.player.pitch = -0.05;
    TH.input.syncView(); applyStage(); TH.state.save(); TH.ui.showStage();
  }
  // look towards the thing to find
  function aim(i) { const g = TH.STAGES[i], q = TH.world.GOALS[g.clue || 'assembly']; return Math.atan2(g.spawn[0] - q.x, g.spawn[1] - q.z); }
  function beginStage() {   // after the story card
    const s = st(), g = stage(); s.arrived = true; TH.state.save();
    if (g.quake) { TH.world.quake(g.quake); TH.audio.rumble(g.quake); }
  }
  function tick(dt) {
    const g = stage();
    if (ashTimer > 0) { ashTimer -= dt; if (ashTimer <= 0) { TH.world.setEffects(Object.assign({}, g.fx, { ash: 0, haze: 0.2, plume: 0.05 })); TH.ui.toast('The fall of stones has stopped. It is very quiet.'); } }
    if (g.quake >= 0.8) { quakeTimer -= dt; if (quakeTimer <= 0) { quakeTimer = 14 + Math.random() * 14; const m = 0.3 + Math.random() * 0.4; TH.world.quake(m); TH.audio.rumble(m); } }
  }
  function passTime() {   // R
    const s = st(); if (s.over) return;
    if (s.stage >= TH.STAGES.length - 1) { TH.ui.toast('There is no more time to let pass. The people are waiting in the square.'); return; }
    TH.ui.askPassTime();
  }
  const nextStage = () => enterStage(st().stage + 1);
  function returnTo(i) {   // after a failed assembly: back to an earlier stop, evidence kept
    const s = st(); s.over = null; s.assembly = null; s.cargo = null; enterStage(i);
  }

  // ----- clues -----
  function openClue(id) {
    const c = TH.CLUES[id]; if (!c) return;
    if (st().stage < c.stage) { TH.ui.toast(BEFORE[id] || 'Nothing unusual here yet.'); return; }
    TH.ui.showClue(id);
  }
  const BEFORE = { tremors: 'Your clay tablet. There is nothing to count yet.', shore: 'The mooring post. Your mark is exactly at the water line.' };
  function answerClue(id, k) {
    const s = st(), c = TH.CLUES[id].claims[k]; s.tries = s.tries || {}; s.tries[id] = (s.tries[id] || 0) + 1;
    if (c.fit === 'right') {
      if (!s.clues[id]) { s.clues[id] = { stage: s.stage, tries: s.tries[id] }; TH.audio.play('discover'); }
      if (id === 'pumice') { s.found.pumice = true; s.notes.phases = true; }
      if (id === 'tremors') s.notes.nobodies = true;
      if (id === 'spring') s.notes.signs = true;
    } else TH.audio.play('deny');
    TH.state.save(); return c;
  }

  // ----- looking and using -----
  function observe(id) { const s = st(); if (s.found[id]) return false; s.found[id] = true; TH.audio.play('discover'); TH.state.save(); return true; }
  function study(t) {
    if (!t) { TH.ui.toast('Look at something nearby (its name shows in the middle of the screen), then press I.'); return; }
    if (t.kind === 'plant' || t.kind === 'animal') { observe(t.id); TH.ui.showEntry(t.id); return; }
    if (t.kind === 'object' && OBJ_SPECIES[t.id]) { observe(OBJ_SPECIES[t.id]); if (t.id === 'lineara') st().notes.linearA = true; TH.ui.showEntry(OBJ_SPECIES[t.id]); return; }
    use(t);
  }
  function visit(b) {
    const s = st(), ids = [b.fresco, b.fresco2].filter(Boolean);
    if (!ids.length) { TH.ui.toast(b.home ? 'Your house. Your clay tablet lies outside, next to the jars.' : `${b.name || 'A house'}: nobody is at home.`); return; }
    ids.forEach(id => { const f = TH.FRESCOES.find(x => x.id === id); if (!f) return; if (!s.frescoes[id]) { s.frescoes[id] = true; TH.audio.play('discover'); } f.unlocks.forEach(u => { s.found[u] = true; }); });
    TH.state.save(); TH.ui.showFresco(ids);
  }
  function use(t) {
    const s = st(); if (s.over || !t) return;
    switch (t.kind) {
      case 'clue': openClue(t.id); return;
      case 'spring': if (s.stage < TH.CLUES.spring.stage) { TH.audio.play('splash'); TH.ui.toast('💧 The water is cold and clear, and there is plenty of it.'); } else openClue('spring'); return;
      case 'building': visit(t.data); return;
      case 'plant': case 'animal': study(t); return;
      case 'person': talk(t); return;
      case 'assembly': startAssembly(); return;
      case 'pithoi': TH.ui.toast('Tall storage jars for water, barley and pulses.'); return;
      case 'object': if (OBJ_SPECIES[t.id]) study(t); else TH.ui.toast(t.label); return;
      case 'beds': TH.ui.toast('Beds from the damaged houses, piled up in the open. (This is real: archaeologists found such beds, taken out after the earthquake.)'); return;
      case 'ship': TH.ui.toast(s.stage < 6 ? 'The crews are mending the rigging. Nobody is leaving today.' : 'The ships are ready. First you have to convince the people.'); return;
      case 'boat': TH.ui.toast('A small boat, pulled up on the sand.'); return;
      default: TH.ui.toast(t.label);
    }
  }
  function talk(t) {
    const s = st(), lines = TH.TALK[s.stage], line = lines[t.n % lines.length];
    TH.ui.toast(`“${line}”`, true);
    if (s.stage === 3 && t.n % lines.length === 0 && !s.omen) { s.omen = true; TH.state.save(); TH.ui.toast('🦉 You note this down as well. Whether it is evidence is another question.', true); }
  }

  // ----- the assembly -----
  function startAssembly() {
    const s = st(); if (s.stage !== 6) return;
    if (!s.assembly) s.assembly = { i: 0, mistakes: 0, log: [] };
    TH.state.save(); TH.ui.showAssembly();
  }
  const objection = () => TH.OBJECTIONS[st().assembly.i];
  function mistake() {
    const a = st().assembly; a.mistakes++; TH.audio.play('deny');
    if (a.mistakes > TH.MISTAKES_ALLOWED) { endGame('stayed', 'words'); return true; }
    TH.state.save(); return false;
  }
  /** Lay a card on the table. Returns { ok, why, lost }. */
  function playCard(id) {
    const o = objection();
    if (id === o.clue && st().clues[id]) { TH.audio.play('ok'); return { ok: true }; }
    const why = id === 'omen' ? TH.OMEN.why : `“${TH.CLUES[id].name}” does not answer this objection.`;
    return { ok: false, why, lost: mistake() };
  }
  function say(k) {
    const a = st().assembly, o = objection(), fit = o.says[k][0];
    if (fit !== 'right') return { ok: false, why: fit === 'over' ? 'You claim more than you can show. The people stop believing you.' : 'That is a feeling or a detail, not a reason. The people shrug.', lost: mistake() };
    a.log.push(o.clue); a.i++; TH.audio.play('discover'); TH.state.save();
    return { ok: true, done: a.i >= TH.OBJECTIONS.length };
  }
  function noAnswer() { endGame('stayed', 'missing'); }

  // ----- loading and endings -----
  function sail(ids) {
    const items = TH.CARGO.filter(c => ids.includes(c.id)), need = TH.CARGO.filter(c => c.need && !ids.includes(c.id));
    if (need.length) return { ok: false, why: 'The captains refuse to sail without ' + need.map(c => c.name.toLowerCase()).join(' and ') + '.' };
    const h = items.reduce((n, c) => n + c.h, 0); st().cargo = ids; endGame(h <= TH.DAYLIGHT ? 'sailed' : 'late'); return { ok: true, h };
  }
  function endGame(how, reason) {
    const s = st(); if (s.over) return;
    s.over = { how, reason: reason || null }; s.notes.tsunami = s.notes.dating = s.notes.phases = s.notes.nobodies = true;
    TH.world.setEffects(how === 'sailed' ? { haze: 0.5, plume: 0.4, ash: 0.2, fleetGone: true } : { haze: 1, plume: 1, ash: 1, dark: 0.85 });
    if (how !== 'sailed') { TH.world.quake(1); TH.audio.rumble(1); }
    TH.state.save();
    if (TH.skipScene) TH.ui.showEnd(); else { TH.ui.close('assembly'); TH.world.cine(how, () => TH.ui.showEnd()); }
  }
  return { target, setTarget, use, study, observe, applyStage, enterStage, beginStage, tick, passTime, nextStage, returnTo, openClue, answerClue, missing, clueIds, startAssembly, objection, playCard, say, noAnswer, sail, endGame, talk };
})();
