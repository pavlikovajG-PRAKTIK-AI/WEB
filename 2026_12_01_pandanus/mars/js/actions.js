/* Mesa Station — what the player can carry and do */
window.MS = window.MS || {};

MS.items = {
  label(it) {
    const D = MS.data;
    if (it.type === 'ice') return `Bag of icy regolith (${it.kg} kg)`;
    if (it.type === 'gyp') return `Sack of gypsum (${it.kg} kg)`;
    if (it.type === 'reg') return `Bag of regolith (${it.kg} kg)`;
    if (it.type === 'rock') return `Rock (${it.kg} kg)`;
    if (it.type === 'sample') return `Meteorite sample (${it.kg} kg)`;
    if (it.type === 'part') return `${D.parts[it.part].name} (${it.kg} kg)`;
    return it.type;
  },
  mass(list) { return list.reduce((a, it) => a + it.kg, 0); },
  // where a part is after it has left the wreck, or '' when nobody has it
  where(s, p) {
    const is = it => it && it.type === 'part' && it.part === p;
    return s.carry.some(is) ? 'you are carrying it' : s.rover.cargo.some(is) ? 'it is on the rover bed' : s.ground.some(is) ? 'it lies outside where you put it down' : '';
  },
};

MS.act = (function () {
  const D = MS.data, U = MS.util;
  const S = () => MS.state.get();
  const toast = (t, kind) => MS.ui.toast(t, kind);
  const note = id => { const ev = []; MS.sim.unlock(S(), id, ev); MS.ui.handleEvents(ev); };
  const sfx = (name, o) => { if (MS.audio) MS.audio.sfx(name, o); };

  function cap(s) { return s.player.driving ? D.ROVER_CAP : D.CARRY_CAP; }
  function canCarry(s, kg) {
    const m = MS.items.mass(s.carry);
    if (m + kg > cap(s)) {
      toast(s.player.driving ? `The rover bed is full (${m} of ${D.ROVER_CAP} kg).` : `Too much to carry: ${m} kg + ${kg} kg is over ${D.CARRY_CAP} kg. On Mars it weighs only ${U.f((m + kg) * D.G)} N, but the mass, and so the inertia, is the same as on Earth.`, 'warn');
      note('weight');
      return false;
    }
    return true;
  }
  // Work takes game time. Short things (under 5 min) pass at once; longer work runs as a task you watch: the clock
  // runs fast for a few seconds, you cannot move, and at the end a line says what the work cost (suit O₂, battery, dose).
  let task = null;
  function snap(s) { return { o2: s.suit.o2, sbat: s.suit.bat, bat: s.base.battery, dose: s.dose.total, fat: s.vit.fatigue, water: s.base.water, outside: !s.player.inHab }; }
  // labels are written for the finished job ("Dug 25 kg of ice"); while it is still running the same line reads "Digging 25 kg of ice"
  const ING = { patched: 'patching', repaired: 'repairing', straightened: 'straightening', rewired: 'rewiring', emptied: 'emptying', installed: 'installing', filled: 'filling', started: 'starting', stacked: 'stacking', dug: 'digging', set: 'setting', broke: 'breaking', chipped: 'chipping', fitted: 'fitting', brushed: 'brushing', lifted: 'lifting', salvaged: 'salvaging', drank: 'drinking', ate: 'eating', stepped: 'stepping', pumped: 'pumping', pressurised: 'pressurising', put: 'putting', took: 'taking', freed: 'freeing', replaced: 'replacing', sealed: 'sealing', tested: 'testing' };
  const doing = label => label.split(/[:,]/)[0].replace(/(^|\band )([A-Za-z]+)/g, (m, a, w) => { const g = ING[w.toLowerCase()]; return !g ? m : a + (/^[A-Z]/.test(w) ? g[0].toUpperCase() + g.slice(1) : g); });
  function spend(min, label) {
    const s = S();
    if (task) finishTask();                               // a new action while one runs: finish the old one first
    if (min < 5) {
      MS.ui.handleEvents(MS.sim.advance(min, { running: false }));
      if (label) toast(`${label} (${min} min)`);
      return;
    }
    const secs = U.clamp(min / 6, 1.2, 6);
    task = { left: min, total: min, rate: min / secs, label: label || 'Waiting', quiet: !label, before: snap(s) };
    MS.ui.taskBar(task);
  }
  function stepTask(dt) {
    if (!task) return false;
    const s = S(), m = Math.min(task.left, task.rate * dt);
    MS.ui.handleEvents(MS.sim.advance(m, { running: false }));
    task.left -= m;
    if (task.left <= 1e-6 || s.over) finishTask(); else MS.ui.taskBar(task);
    return true;
  }
  function finishTask() {
    if (!task) return;
    const t = task, s = S(); task = null;
    if (t.left > 1e-6 && !s.over) MS.ui.handleEvents(MS.sim.advance(t.left, { running: false }));
    MS.ui.taskBar(null);
    const a = t.before, n = snap(s), parts = [], sg = (v, d) => (v >= 0 ? '+' : '−') + U.f(Math.abs(v), d);
    if (a.outside || n.outside) {
      if (Math.abs(n.o2 - a.o2) > 0.004) parts.push(`suit O₂ ${sg((n.o2 - a.o2) / 0.086, 1)} h`);
      if (Math.abs(n.sbat - a.sbat) > 0.02) parts.push(`suit battery ${sg(n.sbat - a.sbat, 2)} kWh`);
      if (n.dose - a.dose > 0.001) parts.push(`dose ${sg(n.dose - a.dose, 3)} mSv`);
    }
    if (Math.abs(n.bat - a.bat) > 0.1) parts.push(`base battery ${sg(n.bat - a.bat, 1)} kWh`);
    if (Math.abs(n.water - a.water) > 0.5) parts.push(`water ${sg(n.water - a.water)} kg`);
    if (n.fat - a.fat > 1) parts.push(`fatigue ${sg(n.fat - a.fat)}`);
    if (!t.quiet || parts.length) toast(`${t.label} (${t.total} min)${parts.length ? '. ' + parts.join(' · ') : ''}`);
  }
  const busy = () => !!task;
  function hasPart(s, p) { return s.carry.findIndex(it => it.type === 'part' && it.part === p); }
  function takeOut(s, idx) { return s.carry.splice(idx, 1)[0]; }

  function toolFor(s, t) {
    const bk = s.base.broken || {}, tag = t.kind === 'greenhouse' ? 'gh' : t.kind === 'plant' || t.kind === 'hopper' ? 'plant' : t.kind === 'row' ? 'row' + t.row : null;
    if ((tag && bk[tag]) || (t.kind === 'rover' && s.rover.hp != null && s.rover.hp < 60)) return 'wrench';
    if (t.kind === 'row') {
      if (t.row < s.base.rows && hasPart(s, 'eds') >= 0 && !(s.base.eds || [])[t.row]) return MS.ui.TOOLS[s.player.tool || 0].id === 'brush' ? 'brush' : 'wrench';
      return t.row < s.base.rows ? 'brush' : hasPart(s, 'panel') >= 0 ? 'wrench' : null;
    }
    if (t.kind === 'pit' || t.kind === 'scarp') return 'shovel';
    if (t.kind === 'gypsum' || t.kind === 'meteorite') return 'hammer';
    if ((t.kind === 'reactor' || t.kind === 'padcentre') && s.carry.some(it => it.type === 'part')) return 'wrench';
    if ((t.kind === 'rover' || t.kind === 'charger') && !s.rover.hasBattery && hasPart(s, 'roverBattery') >= 0) return 'wrench';
    if (t.kind === 'plant' && !s.plant.catalyst && hasPart(s, 'catalyst') >= 0) return 'wrench';
    return null;
  }
  function interact(t) {
    const s = S(); if (!s || s.over || !t) return;
    if (task) { toast(`Busy: ${doing(task.label)}…`); return; }
    switch (t.kind) {
      case 'console': MS.ui.openConsole(); return;
      case 'bunk': return sleep();
      case 'galley': { const v = s.vit; if ((v.drink ?? 70) <= 90) drink(); if ((v.food ?? 75) <= 90) eat(); else if ((v.drink ?? 70) > 90) toast('You are neither hungry nor thirsty.'); return; }
      case 'suitrack': return suitRack();
      case 'airpanel': return airPanel();
      case 'eclss': return MS.faults.rack();
      case 'leakspot': return MS.faults.patch();
      case 'toolboard': if (MS.faults.toolboard()) return; toast(s.player.suit ? 'Your tools hang on the suit belt: 1 hands, 2 dust brush, 3 shovel, 4 rock hammer, 5 wrench (or the mouse wheel).' : 'Spare tools. Yours go on the suit belt when you put the suit on.'); return;
      case 'innerdoor': toast('The inner door opens only at habitat pressure. The airlock is at Mars pressure now.'); return;
    }
    // Outside work needs the right tool in hand (1–5 or the mouse wheel), as in Pandanus Shore
    const need = toolFor(s, t);
    if (need && MS.ui.TOOLS[s.player.tool || 0].id !== need) { const T = MS.ui.TOOLS.findIndex(x => x.id === need); toast(`You need the ${MS.ui.TOOLS[T].name.toLowerCase()} for this: press ${T + 1} (or use the mouse wheel).`, 'warn'); return; }
    // Repairs after a rover crash come first: E on the damaged thing
    const bk = s.base.broken || {}, tag = t.kind === 'airlock' ? 'hab' : t.kind === 'greenhouse' ? 'gh' : t.kind === 'plant' || t.kind === 'hopper' ? 'plant' : t.kind === 'row' ? 'row' + t.row : null;
    // a dented hull never bars the way in: only E with the wrench in hand starts the repair
    if (tag === 'hab' && bk.hab && MS.ui.TOOLS[s.player.tool || 0].id !== 'wrench') { toast('The hull panel by the airlock is dented and the habitat is losing extra heat. To repair it (90 min), press E here from outside with the wrench (5).', 'warn'); return enterHab(); }
    if (tag && bk[tag]) { delete bk[tag]; spend(tag === 'hab' ? 90 : 60, tag === 'hab' ? 'Patched the dented hull panel: the habitat keeps its heat again' : tag === 'gh' ? 'Repaired the greenhouse frame and glazing' : tag === 'plant' ? 'Repaired the pipes of the propellant plant' : `Straightened and rewired solar row ${t.row + 1}`); return; }
    if (t.kind === 'rover' && s.rover.hp != null && (s.rover.hp < 60 || (s.rover.hp < 97 && MS.ui.TOOLS[s.player.tool || 0].id === 'wrench' && hasPart(s, 'roverBattery') < 0))) { const fix = 100 - s.rover.hp; s.rover.hp = 100; s.rover.v = 0; spend(Math.round(fix * 1.2), `Repaired the rover: wheels, suspension and body`); return; }
    const b = s.base;
    switch (t.kind) {
      case 'airlock': return enterHab();
      case 'hopper': {
        const bags = s.carry.filter(it => it.type === 'ice' || it.type === 'gyp');
        if (!bags.length) { toast(`Hopper: ${U.f(b.hopper.ice)} kg icy regolith, ${U.f(b.hopper.gyp)} kg gypsum waiting. Bring bags from the ice crater or the white outcrop.`); return; }
        for (const it of bags) { if (it.type === 'ice') b.hopper.ice += it.kg; else b.hopper.gyp += it.kg; }
        s.carry = s.carry.filter(it => !(it.type === 'ice' || it.type === 'gyp'));
        spend(3 * bags.length, `Emptied ${U.n(bags.length, 'bag')} into the hopper`);
        note('melt');
        return;
      }
      case 'plant': {
        const i = hasPart(s, 'catalyst');
        if (!s.plant.catalyst && i >= 0) { takeOut(s, i); s.plant.catalyst = true; spend(30, 'Installed the new catalyst cartridge'); note('sabatier'); return; }
        toast(s.plant.catalyst ? `Sabatier reactor: catalyst OK. Liquid methane ${U.f(b.lch4)} / ${D.TARGET_CH4} kg.` : 'The Sabatier reactor has no catalyst. The spare cartridge was on your cargo lander: look in the wreck.', s.plant.catalyst ? '' : 'warn');
        return;
      }
      case 'greenhouse': toast('You look after the algae from inside. In the habitat, take the tunnel in the east wall, between the galley and the medical rack.'); return;
      case 'bioreactor': {
        if (b.gh.active) { toast(`Algae culture: ${U.f(b.gh.health * 100)} % healthy, ${U.f(b.gh.made)} kcal harvested so far.`); return; }
        if (b.gh.vials <= 0) { toast('No starter vials left.', 'warn'); return; }
        if (b.water < 40 + b.reserve * 0.3) { toast('The photobioreactor needs 40 kg of water to fill its tubes. Get more water first.', 'warn'); return; }
        b.water -= 40; b.gh.vials--; b.gh.active = true; b.gh.health = 0.35;
        spend(30, 'Filled the tubes and started the algae culture');
        note('algae');
        return;
      }
      case 'pit': {
        if (!canCarry(s, 40)) return;
        s.carry.push({ type: 'reg', kg: 40 }); sfx('dig'); spend(15, 'Filled a bag with 40 kg of regolith');
        note('weight');
        return;
      }
      case 'berm': {
        if (b.berm >= 30) { toast('The bunk shelter is finished: 30 bags, 200 kg on every square metre of roof above your bunk.'); return; }
        // the bags on your back, on the rover beside you, and those lying on the ground near the sign all go up
        const room = 30 - b.berm; let n = 0;
        const from = list => { for (let i = list.length - 1; i >= 0 && n < room; i--) if (list[i] && list[i].type === 'reg') { list.splice(i, 1); n++; } };
        from(s.carry); if (nearRover(s)) from(s.rover.cargo);
        s.ground.forEach((g, i) => { if (g && g.type === 'reg' && n < room && Math.hypot(g.x - t.x, g.z - t.z) < 6) { s.ground[i] = null; n++; } });
        if (!n) { toast(`Bunk shelter: ${b.berm} of 30 bags on the roof above your bunk. Fill bags at the regolith pit (shovel, E), bring them to this sign and press E.`); return; }
        b.berm += n;
        spend(10 * n, `Pulled ${U.n(n, 'bag')} up to the roof above your bunk (${b.berm}/30)`);
        note('radiation');
        return;
      }
      case 'charger': case 'rover': {
        const i = hasPart(s, 'roverBattery');
        if (!s.rover.hasBattery && i >= 0) {
          if (Math.hypot(s.rover.x - s.player.x, s.rover.z - s.player.z) > 8) { toast('Bring the battery to the rover.', 'warn'); return; }
          takeOut(s, i); s.rover.hasBattery = true; s.rover.bat = 3; spend(40, 'Installed the battery pack in the rover'); note('energy'); return;
        }
        if (t.kind === 'charger') { toast(s.rover.hasBattery ? `Rover battery ${U.f(s.rover.bat, 1)} / 20 kWh. ${MS.sim.roverNearCharger(s) ? 'It is connected and charging.' : 'Drive it to within 8 m of this post and let go of W: it docks by itself.'}` : 'Charging post. The rover has no battery: the pack was on your cargo lander, so look in the wreck.'); return; }
        return toggleRover();
      }
      case 'scarp': {
        if (!canCarry(s, 25)) return;
        s.carry.push({ type: 'ice', kg: 25 }); sfx('dig'); spend(25, 'Dug 25 kg of ice and icy regolith from the crater floor');
        note('pressure');
        return;
      }
      case 'lander': return MS.ui.openSalvage();
      case 'reactor': {
        const r = s.reactor; let done = 0;
        for (const p of ['radiator', 'cable', 'controller']) {
          const i = hasPart(s, p);
          if (!r[p] && i >= 0) { takeOut(s, i); r[p] = true; done++; }
        }
        if (done) { spend(40 * done, `Installed ${U.n(done, 'reactor part')}`); note('reactor'); }
        if (MS.sim.reactorReady(s)) toast(s.sw.reactor ? 'The reactor is running: 10 kW, day and night, storm or no storm.' : 'The reactor is complete. Switch it on in the base console (H).', 'good');
        else if (!done) toast(`Reactor KRP-1. Missing: ${['radiator', 'cable', 'controller'].filter(p => !r[p]).map(p => D.parts[p].name).join(', ')}.`);
        note('reactor');
        return;
      }
      case 'padcentre': {
        const i = hasPart(s, 'beacon');
        if (!s.pad.beacon && i >= 0) { takeOut(s, i); s.pad.beacon = true; spend(30, 'Set up the landing beacon: it is transmitting'); return; }
        toast(s.pad.beacon ? 'The beacon is transmitting.' : `Landing pad. Rocks still inside 25 m: ${MS.sim.rocksOnPad(s)}. The beacon was on your cargo lander: look in the wreck.`);
        return;
      }
      case 'gypsum': {
        if (!s.scanned.gypsum) return scan(t);
        if (!canCarry(s, 25)) return;
        s.carry.push({ type: 'gyp', kg: 25 }); sfx('hammer'); spend(30, 'Broke off 25 kg of gypsum');
        return;
      }
      case 'mineral': return scan(t);
      case 'meteorite': {
        if (!s.scanned[t.id]) { scan(t); s.scanned[t.id] = true; return; }
        if (s.flags['sample_' + t.id]) { toast('You already have a sample of this meteorite.'); return; }
        if (!canCarry(s, 3)) return;
        s.flags['sample_' + t.id] = true; s.carry.push({ type: 'sample', kg: 3 }); s.samples++;
        spend(10, 'Chipped off a 3 kg sample for Earth');
        return;
      }
      case 'row': {
        if (t.row < b.rows) {
          const ki = hasPart(s, 'eds');
          if (ki >= 0 && !b.eds[t.row] && MS.ui.TOOLS[s.player.tool || 0].id === 'wrench') {
            takeOut(s, ki); b.eds[t.row] = true; sfx('hammer');
            spend(45, `Fitted the electrodynamic dust shield to row ${t.row + 1}: a cover glass with transparent electrodes, wired to the array controller`);
            note('eds'); return;
          }
          if (b.dust[t.row] < 0.02) { toast('This row is clean.'); return; }
          const before = b.dust[t.row]; b.dust[t.row] = 0; sfx('brush');
          spend(8, `Brushed the dust off row ${t.row + 1}: it had blocked ${U.f(before * 100)} % of the light`);
          note('dust'); note('solar');
          return;
        }
        const i = hasPart(s, 'panel');
        if (i < 0) { toast('Empty frame. The spare panel crates were on your cargo lander: look in the wreck.'); return; }
        if (t.row !== b.rows) { toast(`Install the panels in order: row ${b.rows + 1} is next.`, 'warn'); return; }
        takeOut(s, i); b.rows++; b.dust[t.row] = 0;
        spend(40, `Installed 10 m² of panels in row ${t.row + 1}`);
        note('solar');
        return;
      }
      case 'rock': {
        const r = t.rock;
        if (!canCarry(s, r.kg)) return;
        r.carried = true; s.carry.push({ type: 'rock', kg: r.kg, rockId: r.id });
        spend(2, `Lifted a ${r.kg} kg rock: it weighs ${U.f(r.kg * D.G)} N here, ${U.f(r.kg * D.G_EARTH)} N on Earth`);
        note('weight');
        return;
      }
      case 'ground': {
        const it = s.ground[t.gi]; if (!it) return;
        if (!canCarry(s, it.kg)) return;
        s.ground[t.gi] = null; s.carry.push({ type: it.type, kg: it.kg, part: it.part });
        spend(1);
        return;
      }
    }
  }

  function scan(t) {
    const s = S();
    const m = D.minerals[t.mineral];
    const first = !s.scanned[t.mineral];
    s.scanned[t.mineral] = true;
    if (first) { sfx('scan'); spend(5, 'Spectrometer reading'); }
    MS.ui.showMineral(t.mineral);
    if (t.mineral === 'perchlorate') note('perchlorate');
    if (t.mineral === 'gypsum') note('melt');
  }

  function salvage(part) {
    const s = S();
    if (!s.lander[part]) return;
    const kg = D.parts[part].kg;
    if (!canCarry(s, kg)) return;
    s.lander[part]--; s.carry.push({ type: 'part', part, kg });
    spend(part === 'panel' ? 10 : 15, `Salvaged: ${D.parts[part].name}`);
    note('weight');
    MS.ui.openSalvage();
  }

  function drop(idx) {
    const s = S(); if (!s.carry.length) { toast('You are not carrying anything.'); return; }
    if (s.player.indoor) { toast('You can only put things down outside.'); return; }
    const i = idx == null ? s.carry.length - 1 : idx;
    if (s.carry[i] && s.carry[i].type === 'sample') { toast('Keep the sample: it goes back to Earth with you.'); return; }
    const it = s.carry.splice(i, 1)[0]; if (!it) return;
    const p = s.player;
    const x = p.x - Math.sin(p.yaw) * 1.6, z = p.z - Math.cos(p.yaw) * 1.6, site = D.places.find(q => q.id === 'berm');
    if (it.type === 'reg' && s.base.berm < 30 && Math.hypot(x - site.x, z - site.z) < 6) toast('A bag on the ground shields nothing. Aim at the sign “Bunk shelter” and press E: all the bags lying near it go up to the roof.', 'warn');
    if (it.type === 'rock') {
      const r = s.pad.rocks.find(r => r.id === it.rockId);
      r.carried = false; r.x = x; r.z = z;
      const inside = Math.hypot(x - D.PAD.x, z - D.PAD.z) < D.PAD.r;
      toast(inside ? 'Dropped the rock: it is still on the pad.' : `Rock cleared. Rocks left on the pad: ${MS.sim.rocksOnPad(s)}.`, inside ? 'warn' : 'good');
      if (!inside && MS.sim.rocksOnPad(s) === 0) toast('The pad is clear of rocks!', 'good');
    } else {
      const free = s.ground.indexOf(null);
      const g = { type: it.type, kg: it.kg, part: it.part, x, z };
      if (free >= 0) s.ground[free] = g; else s.ground.push(g);
      toast(`Put down: ${MS.items.label(it)}`);
    }
    MS.world.forceSync(s);
  }

  function toggleRover() {
    const s = S(), p = s.player, r = s.rover;
    if (p.driving) {
      p.driving = false; p.yaw += p.lookOff || 0; p.lookOff = 0; r.v = 0; r.docked = false;
      // what the player cannot carry stays on the rover bed
      while (MS.items.mass(s.carry) > D.CARRY_CAP) r.cargo.push(s.carry.pop());
      p.x = r.x + Math.cos(r.yaw) * 2.4; p.z = r.z - Math.sin(r.yaw) * 2.4;
      toast(r.cargo.length ? `Left the rover. On its bed: ${MS.items.mass(r.cargo)} kg.` : 'Left the rover.');
      return;
    }
    if (Math.hypot(r.x - p.x, r.z - p.z) > 6) { toast('The rover is too far away.'); return; }
    if (!r.hasBattery) { toast('The rover has no battery. Its pack was on your cargo lander: look in the wreck.', 'warn'); return; }
    if (r.bat < 0.1) toast('The rover battery is flat: only limp mode on the reserve cells, at walking pace. Charge it at the post.', 'warn');
    if (r.hp != null && r.hp <= 0) { toast('The rover is wrecked. Repair it first: wrench (5), then E.', 'warn'); return; }
    p.driving = true; sfx('roverOn'); p.x = r.x; p.z = r.z; p.yaw = r.yaw; p.lookOff = 0; r.v = 0;
    s.carry = s.carry.concat(r.cargo); r.cargo = [];
    toast('Driving the rover. Let go of W and it stops. X to get out. Your things are on its bed: Backpack (B) shows them.');
  }

  // Meals and drinks: only inside the habitat (helmet off). A meal is a third of the daily ration from the stores.
  function eat() {
    const s = S(), b = s.base, v = s.vit;
    if (s.player.suit && (s.suit.food || 0) >= MS.sim.P.POUCH) {
      if (v.food > 97) { toast('You are not hungry.'); return; }
      s.suit.food -= MS.sim.P.POUCH; v.kcalDef -= MS.sim.P.POUCH; v.food = MS.util.clamp(100 - v.kcalDef / MS.sim.P.FOOD_EMPTY * 100, 0, 100);
      spend(5, `Drank a ${MS.sim.P.POUCH} kcal pouch of liquid food through the helmet tube`); return;
    }
    if (!s.player.inHab || s.player.suit) { toast(s.player.suit ? 'The food pouches in the suit are empty. Take off the suit first (suit rack, E).' : 'You can only eat inside the habitat, with the helmet off.'); return; }
    if (v.food > 90) { toast('You are not hungry.'); return; }
    const kcal = b.ration / 3;
    if (b.food < kcal) { toast('The food stores are empty.', 'warn'); return; }
    b.food -= kcal; sfx('warmer'); MS.mission.st(s).ate = true;
    v.kcalDef = Math.max(-600, (v.kcalDef || 0) - kcal); v.dehyd = Math.max(0, (v.dehyd || 0) - 0.25);   // a meal also brings about a quarter of a litre of water
    v.food = MS.util.clamp(100 - v.kcalDef / MS.sim.P.FOOD_EMPTY * 100, 0, 100);
    spend(20, `Ate a meal: ${Math.round(kcal)} kcal`);
  }
  function drink() {
    const s = S(), b = s.base, v = s.vit;
    if (!s.player.inHab || s.player.suit) { toast(s.suit.water > 0 ? `Outside, you sip from the suit drink bag automatically when you are thirsty (${U.f(s.suit.water, 2)} L left). To drink from the tank, take off the suit inside.` : 'The suit drink bag is empty. Go inside to drink.'); return; }
    if (v.drink > 90) { toast('You are not thirsty.'); return; }
    if (b.water < 0.25) { toast('The water tank is empty. Bring ice from the crater.', 'warn'); return; }
    // drink what you have lost, up to a litre at a time (the stomach takes about that much comfortably)
    const L = Math.min(1, b.water, Math.max(0.25, Math.round((v.dehyd || 0) * 4) / 4));
    b.water -= L; sfx('water'); MS.mission.st(s).drank = true; v.dehyd = Math.max(0, (v.dehyd || 0) - L); v.drink = MS.util.clamp(100 - v.dehyd * 25, 0, 100);
    spend(2, `Drank ${L === 1 ? 'a litre' : L === 0.5 ? 'half a litre' : U.f(L, 2) + ' L'} of water`);
  }
  // Move things between your back and the rover bed (B), when you stand by the rover
  function nearRover(s) { return !s.player.indoor && (s.player.driving || Math.hypot(s.rover.x - s.player.x, s.rover.z - s.player.z) < 6); }
  function toRover(i) {
    const s = S(), r = s.rover, it = s.carry[i]; if (!it || !nearRover(s)) return;
    if (MS.items.mass(r.cargo) + MS.items.mass([it]) > D.ROVER_CAP) { toast(`The rover bed is full (${D.ROVER_CAP} kg).`, 'warn'); return; }
    s.carry.splice(i, 1); r.cargo.push(it); toast(`${MS.items.label(it)} → rover bed.`);
  }
  function fromRover(i) {
    const s = S(), r = s.rover, it = r.cargo[i]; if (!it || !nearRover(s)) return;
    if (!canCarry(s, MS.items.mass([it]))) return;
    r.cargo.splice(i, 1); s.carry.push(it); toast(`${MS.items.label(it)} → your back.`);
  }

  // Outside, E on the airlock: you step into the airlock tube (still at Mars pressure)
  function enterHab() {
    const s = S(), p = s.player;
    if (p.driving) { toast('Get out of the rover first (X).'); return; }
    if (s.carry.some(it => it.type === 'rock' || it.type === 'reg' || it.type === 'ice' || it.type === 'gyp')) { toast('Put the bags and rocks down outside (Backpack B → Drop): they would fill the habitat with perchlorate dust.', 'warn'); return; }
    s.airlock = 'mars'; p.indoor = true; p.inHab = false;
    p.x = 0; p.z = MS.interior.TUBE1 - 0.6; p.yaw = 0; p.pitch = -0.05;
    spend(1, 'Stepped into the airlock');
    toast('You are in the airlock. Press E on the panel on the right to pressurise the airlock; the inner door then opens.');
  }
  // Inside, walking out through the open outer door
  function leaveHab() {
    const s = S(), p = s.player;
    p.indoor = false; p.inHab = false; p.asleep = false;
    p.x = 0; p.z = 13.2; p.yaw = Math.PI; p.pitch = -0.05;
    toast('You are outside. To go back in, aim at the airlock and press E.');
    MS.ui.closeAll();
  }
  // The airlock panel: depressurise to go out, pressurise to come in
  function airPanel() {
    const s = S(), p = s.player, b = s.base;
    if (MS.interior.cycling()) { toast('The airlock is cycling: wait for the doors.'); return; }
    if (s.airlock !== 'mars') {
      if (!p.suit) { toast('Put on the suit first (suit rack, E). The airlock goes down to Mars pressure, less than 1 kPa.', 'warn'); return; }
      if (p.z < MS.interior.TUBE0 + 0.2) { toast('Step into the airlock first, then press E on the panel.'); return; }
      if (s.suit.o2 < 0.2) { toast('The suit has too little oxygen. Take it off at the suit rack to refill it from the base tank, then put it on again.', 'warn'); return; }
      if (s.suit.bat < 0.8) { toast('The suit battery is low. Hang the suit on the rack and let it charge.', 'warn'); return; }
      const e = MS.sim.env(s);
      if (e.sinEl < 0.02) { toast(`Mission rule: no work outside at night. It is ${U.f(e.tOut)} °C and dark, and the suit heaters would drain the battery. Sleep or wait for sunrise.`, 'warn'); return; }
      cycleAirlock(s); s.airlock = 'mars'; p.inHab = false;
      MS.interior.startCycle(true, s);
      spend(10, 'Pumped the airlock down to Mars pressure: the outer door opens. The pump grew quieter as the air thinned, because sound needs a gas to travel through');
      note('pressure'); note('airlock');
    } else {
      cycleAirlock(s); s.airlock = 'hab'; p.inHab = true;
      MS.interior.startCycle(false, s);
      spend(10, 'Pressurised the airlock to habitat pressure: the inner door opens');
      note('airlock'); note('radiation');
    }
  }
  // The suit rack: put on or take off the suit. The visor view comes on with the helmet.
  function suitRack() {
    const s = S(), p = s.player, b = s.base;
    if (!p.inHab) { toast('You are at Mars pressure: keep the suit on.', 'warn'); return; }
    if (!p.suit) {
      p.suit = true; sfx('suitOn'); spend(15, 'Put on the suit and helmet, checked the seals');
      if (!MS.ui.controls().visor) MS.ui.toggleVisor();
      toast('Suit on. The visor view shows the indicator lights (Y turns it on or off). Tools on your belt: 1–5 or the mouse wheel.');
    } else {
      p.suit = false; sfx('suitOff');
      // refill the suit oxygen, the drink bag and the food pouches; the battery charges on the rack
      const give = Math.min(MS.sim.P.SUIT_O2 - s.suit.o2, Math.max(0, b.o2gas - 5));
      b.o2gas -= give; s.suit.o2 += give;
      const fill = Math.min(MS.sim.P.SUIT_WATER - (s.suit.water || 0), b.water); s.suit.water = (s.suit.water || 0) + fill; b.water -= fill;
      const meal = Math.min(MS.sim.P.SUIT_FOOD - (s.suit.food || 0), b.food); s.suit.food = (s.suit.food || 0) + meal; b.food -= meal;
      spend(10, 'Took off the suit: it refills with oxygen, water and food and charges on the rack');
      if (MS.ui.controls().visor) MS.ui.toggleVisor();
    }
  }

  // pV = nRT: the pump returns 90 % of the airlock gas, the rest is lost to Mars
  function cycleAirlock(s) {
    const b = s.base;
    const V = 6, Tk = 294, p = b.habP * 1000;
    const n = p * V / (8.314 * Tk);            // mol
    const lostKg = n * 0.1 * 0.029;
    b.airCycles++; b.gasLost += lostKg;
    const fromBuffer = Math.min(b.buffer, lostKg * 0.74);
    b.buffer -= fromBuffer;
    b.o2gas = Math.max(0, b.o2gas - lostKg * 0.26);
    if (fromBuffer < lostKg * 0.74 - 1e-6) b.habP = Math.max(40, b.habP - (lostKg * 0.74 - fromBuffer) / 124 * b.habP);
  }

  // While a day passes at rest you eat and drink from the stores by yourself, as anyone would
  function keepFed(s) {
    const b = s.base, v = s.vit, meal = b.ration / 3;
    if (v.kcalDef >= 800 && b.food >= meal) { b.food -= meal; v.kcalDef -= meal; v.dehyd = Math.max(0, v.dehyd - 0.25); MS.mission.st(s).ate = true; }
    if (v.dehyd >= 0.5 && b.water >= 0.5) { b.water -= 0.5; v.dehyd -= 0.5; MS.mission.st(s).drank = true; }
  }
  // Let the days pass inside until something needs you: at most 20 sols, after the first days' tasks
  function passDays() {
    const s = S(), p = s.player, b = s.base, sols = () => s.sol + s.minute / D.SOL_MIN;
    if (!p.inHab || task || s.over) return;
    if (MS.interior.inGreenhouse(s)) { toast('Go back to the habitat first.'); return; }
    if (p.suit) { toast('Take off the suit first (suit rack, E).'); return; }
    if (MS.mission.active(s)) { toast('First make the base safe: the tasks of the first days are still open (F1).'); return; }
    if (MS.faults.act(s)) { toast('Not now: a fault in the habitat needs you. Base console → Faults.', 'warn'); return; }
    const dirt = () => b.dust.slice(0, b.rows).reduce((a, x) => a + x, 0) / b.rows;
    const WHY = [
      ['the dust on the panels needs a brush', () => !s.weather.storm && dirt() > 0.15],
      ['the water is down to the electrolyser reserve, so propellant production has stopped: bring ice', () => b.water <= b.reserve + 1 && s.sw.elec && !(b.lch4 >= D.TARGET_CH4 && b.lox >= D.TARGET_LOX) && b.hopper.ice + b.hopper.gyp < 1],
      ['there is little drinking water left: bring ice', () => b.water < 50],
      ['the methane tank has reached its target', () => b.lch4 >= D.TARGET_CH4], ['the oxygen tank has reached its target', () => b.lox >= D.TARGET_LOX],
      ['the food stores are nearly empty', () => b.food < 10 * b.ration], ['you are not well', () => s.vit.health < 70],
      ['the battery is nearly empty', () => b.battery < b.batCap * 0.15], ['the habitat is getting cold', () => b.habT < 16],
      ['ten sols are left before the landing', () => s.sol >= D.TOTAL_SOLS - 10],
    ].filter(w => !w[1]());                                                        // only what is not so already
    const t0 = sols(), ch4 = b.lch4, lox = b.lox, all = []; let why = '';
    while (!why && !s.over && sols() - t0 < 20) {
      const h = s.minute / D.SOL_MIN * 24; p.asleep = h < 6.5 || h >= 22;
      const e = MS.sim.advance(1, { stopOn: true }); all.push(...e); if (!p.asleep) keepFed(s);
      const x = e.find(q => q.type === 'alarm' || q.type === 'storm' || q.type === 'msg');
      if (x) why = x.type === 'msg' ? 'a message has arrived (J)' : x.type === 'storm' ? 'the weather has changed' : 'an alarm went off';
      else { const w = WHY.find(q => q[1]()); if (w) why = w[0]; }
    }
    p.asleep = false; MS.ui.handleEvents(all);
    if (!s.over) toast(`${U.f(sols() - t0, 1)} sols have passed: methane +${U.f(b.lch4 - ch4)} kg, oxygen +${U.f(b.lox - lox)} kg. ${why ? `You stopped because ${why}.` : 'Nothing needed you.'}`, 'good');
    MS.state.save();
  }
  function sleep() {
    const s = S(); const p = s.player;
    if (!p.inHab || task) return;
    if (MS.interior.inGreenhouse(s)) { toast('You sleep in the bunk: go back through the tunnel to the habitat.'); return; }
    if (p.suit) { toast('Take off the suit first (suit rack, E).'); return; }
    const ev = [], hour = () => s.minute / D.SOL_MIN * 24;
    // by day you first rest and potter about inside until 21:00; an alarm or a storm gets you up
    let rested = 0;
    while (hour() >= 7 && hour() < 21 && !s.over) {
      const e = MS.sim.advance(1, { stopOn: true }); ev.push(...e); rested++; keepFed(s);
      if (e.some(x => x.type === 'alarm' || x.type === 'storm')) { MS.ui.handleEvents(ev); toast(`You rested for ${U.f(rested / 60, 1)} hours.`); return; }
    }
    p.asleep = true; sfx('sleep');
    let slept = 0;
    // sleep until 06:30 local time (at most 15 hours); alarms wake you
    while (slept < 900 && !s.over) {
      const e = MS.sim.advance(1, { stopOn: true });
      ev.push(...e); slept++;
      const h = s.minute / D.SOL_MIN * 24;
      if (slept > 60 && h >= 6.5 && h < 7) break;
      if (e.some(x => x.type === 'alarm' || x.type === 'storm')) break;
    }
    p.asleep = false;
    MS.ui.handleEvents(ev);
    toast(`${rested > 30 ? 'You spent the rest of the day inside, then slept' : 'You slept'} ${U.f(slept / 60, 1)} hours.`);
  }

  // I: study what is in sight with the spectrometer (as I studies a plant in Pandanus Shore)
  function inspect(t) {
    const s = S(); if (!s) return;
    if (s.player.indoor) { toast('Nothing to study in here. The physics notes are in the console (G).'); return; }
    if (t && !t.mineral) { const T = MS.study.forKind(t.kind); if (T) { MS.ui.openStudy(T.id); return; } }
    if (!t || !t.mineral) { toast('Nothing to study here. Aim at the panels, the habitat, the ice, a rock, the bunk shelter, the plant or an unusual outcrop and press I.'); return; }
    if (t.kind === 'meteorite') s.scanned[t.id] = true;
    scan(t);
  }
  function wait(min) { spend(min); }
  // Console: pulse the dust shields now
  function pulseEds() {
    const s = S(), ev = [];
    if (!(s.base.eds || []).some(Boolean)) { toast('No row has a dust shield yet. The kits are in the cargo lander wreck.'); return; }
    const before = s.base.dust.slice(0, s.base.rows).reduce((a, c) => a + c, 0) / s.base.rows;
    const r = MS.sim.pulseEds(s, ev, false); MS.ui.handleEvents(ev);
    if (r > 0) { sfx('zap'); toast(`Dust shields pulsed: average dust on the array ${U.f(before * 100, 1)} % → ${U.f(s.base.dust.slice(0, s.base.rows).reduce((a, c) => a + c, 0) / s.base.rows * 100, 1)} %.`, 'good'); }
    else if (!ev.length) toast('The shielded rows are already clean.');
  }

  return { doing, busy, stepTask, finishTask, pulseEds, airPanel, suitRack, eat, drink, nearRover, toRover, fromRover, interact, inspect, salvage, drop, toggleRover, enterHab, leaveHab, passDays, sleep, wait, cap };
})();
