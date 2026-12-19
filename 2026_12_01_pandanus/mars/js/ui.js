/* Mesa Station — HUD, base console, notebook, map, dialogs */
window.MS = window.MS || {};

MS.ui = (function () {
  const D = MS.data, U = MS.util, f = U.f;
  const $ = id => document.getElementById(id);
  const S = () => MS.state.get();
  let tab = 'power', noteSel = null, refreshAcc = 0, mapImg = null;

  function clock(min) {
    const h = min / D.SOL_MIN * 24;
    return String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  }
  function bar(frac, cls) {
    return `<span class="bar ${cls || ''}"><span style="width:${U.clamp(frac, 0, 1) * 100}%"></span></span>`;
  }

  // ---- toasts and events
  function toast(text, kind) {
    const box = $('toasts');
    const d = document.createElement('div');
    d.className = 'toast ' + (kind || '');
    d.textContent = text;
    box.prepend(d);
    if (MS.audio && kind) MS.audio.sfx(kind === 'warn' ? 'warn' : kind === 'good' ? 'good' : 'chime');
    while (box.children.length > 5) box.lastChild.remove();
    setTimeout(() => d.classList.add('fade'), 6500);
    setTimeout(() => d.remove(), 7600);
  }
  function handleEvents(ev) {
    for (const e of ev) {
      if (e.type === 'note') toast(`New physics note: ${MS.notes.byId[e.id].title} (G)`, 'note');
      else if (e.type === 'msg') toast(`Message from ${e.from} (J)`, 'note');
      else if (e.type === 'storm' || e.type === 'alarm') { toast(e.text, 'warn'); if (MS.audio) MS.audio.sfx('klaxon'); }
      else if (e.type === 'toast') toast(e.text);
    }
    const s = S();
    if (s && s.over) showEnd();
  }

  // ---- HUD
  function updateHUD() {
    renderToolbelt();
    const s = S(); if (!s) return;
    const e = MS.sim.env(s), b = s.base, L = MS.sim.last();
    updateVisor(s, e);
    $('hud-left').innerHTML = `
      <div class="big">Sol ${s.sol} <span class="muted">/ ${D.TOTAL_SOLS}</span> · ${clock(s.minute)}</div>
      <div>L<sub>s</sub> ${f(e.ls)}° · ${MS.sim.season(e.ls)}</div>
      <div>Outside ${f(e.tOut)} °C · ${f(e.pres, 2)} kPa · dust τ ${f(e.tau, 2)}${s.weather.storm ? ' · <b>' + s.weather.storm.kind + ' storm</b>' : ''}</div>
      <div>Power ${f(L.gen || 0, 1)} kW · battery ${f(b.battery)} kWh</div>
      <div class="muted">Speed: 1 s = ${s.speed} min (+ / −)</div>`;
    const carried = MS.items.mass(s.carry);
    const o2h = s.suit.o2 / 0.085;
    $('hud-right').innerHTML = (s.player.indoor ? `<div class="big">${s.player.inHab ? 'Inside HAB-01' : 'In the airlock, at Mars pressure'}</div>` : '') + (!s.player.suit ? '' : `
      <div>Suit O₂ ${bar(s.suit.o2 / 0.7, s.suit.o2 < 0.15 ? 'bad' : '')} ${f(o2h, 1)} h</div>
      <div>Suit battery ${bar(s.suit.bat / 4, s.suit.bat < 0.8 ? 'bad' : '')} ${f(s.suit.bat, 1)} kWh</div>`) + `
      <div>Health ${bar(s.vit.health / 100, s.vit.health < 40 ? 'bad' : 'good')}</div>
      <div>Fatigue ${bar(s.vit.fatigue / 100, s.vit.fatigue > 80 ? 'bad' : '')}</div>
      <div>Food ${bar((s.vit.food ?? 75) / 100, (s.vit.food ?? 75) < 30 ? 'bad' : '')} Drink ${bar((s.vit.drink ?? 70) / 100, (s.vit.drink ?? 70) < 30 ? 'bad' : '')}</div>
      ${!s.player.suit ? '' : `<div>Suit drink bag ${f(s.suit.water ?? 1, 2)} L</div>`}
      <div>Dose ${f(s.dose.total, 1)} mSv · ${f(L.doseRate || 0, 3)} mSv/h</div>
      ${s.player.driving ? `<div>Rover ${f(Math.abs(s.rover.v || 0) * 3.6)} km/h${(s.rover.v || 0) < -0.05 ? ' reverse' : ''} · body ${f(s.rover.hp ?? 100)} %</div><div>Rover battery ${bar(s.rover.bat / 20)} ${f(s.rover.bat, 1)} kWh</div>` : ''}
      ${carried ? `<div>Carrying ${carried} kg: ${f(carried * D.G)} N here (${f(carried * D.G_EARTH)} N on Earth)</div>` : ''}`;
    const n = s.newNotes.length, m = s.inbox.filter(x => x.unread).length;
    $('hud-badges').innerHTML = (n ? `<span class="badge">G · ${n} new note${n > 1 ? 's' : ''}</span>` : '') + (m ? `<span class="badge">J · ${m} new message${m > 1 ? 's' : ''}</span>` : '');
  }

  // ---- tools in hand (1–5 or the mouse wheel), drawn in the lower right corner as in Pandanus Shore
  const TOOLS = [
    { id: 'hands', name: 'Hands', use: 'lift rocks, pick things up, everything else' },
    { id: 'brush', name: 'Dust brush', use: 'clean the solar panels' },
    { id: 'shovel', name: 'Shovel', use: 'fill regolith bags, dig ice' },
    { id: 'hammer', name: 'Rock hammer', use: 'break off gypsum, cut meteorite samples' },
    { id: 'wrench', name: 'Wrench', use: 'install parts, repair what the rover hit' },
  ];
  function drawTool(g, id, k) {
    g.save(); g.scale(k, k); g.lineCap = 'round';
    const glove = () => { g.fillStyle = '#e9e7e1'; g.strokeStyle = '#9a978f'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 18, 20, 24, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = '#7d7b76'; g.fillRect(-20, 30, 40, 16); };
    if (id === 'hands') { glove(); g.fillStyle = '#e9e7e1'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(-14 + i * 9.5, -12, 4.5, 12, 0, 0, Math.PI * 2); g.fill(); g.stroke(); } }
    else if (id === 'brush') { g.fillStyle = '#8a5a2e'; g.fillRect(-4, -62, 8, 70); g.fillStyle = '#5b3a1f'; g.fillRect(-20, -76, 40, 16); g.strokeStyle = '#c9a15a'; g.lineWidth = 2; for (let x = -18; x <= 18; x += 4) { g.beginPath(); g.moveTo(x, -76); g.lineTo(x, -92); g.stroke(); } glove(); }
    else if (id === 'shovel') { g.fillStyle = '#8a5a2e'; g.fillRect(-4, -60, 8, 72); g.fillStyle = '#9da3a8'; g.beginPath(); g.moveTo(-16, -60); g.lineTo(16, -60); g.lineTo(13, -92); g.quadraticCurveTo(0, -104, -13, -92); g.closePath(); g.fill(); glove(); }
    else if (id === 'hammer') { g.fillStyle = '#8a5a2e'; g.fillRect(-4, -66, 8, 76); g.fillStyle = '#6f7378'; g.beginPath(); g.moveTo(-26, -76); g.lineTo(18, -78); g.lineTo(18, -64); g.lineTo(-10, -64); g.closePath(); g.fill(); g.beginPath(); g.moveTo(18, -78); g.lineTo(32, -70); g.lineTo(18, -64); g.fill(); glove(); }
    else if (id === 'wrench') { g.fillStyle = '#8d9399'; g.fillRect(-5, -70, 10, 80); g.beginPath(); g.arc(0, -78, 14, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f4f2ec'; g.fillRect(-5, -96, 10, 16); glove(); }
    g.restore();
  }
  let swing = 0, bob = 0;
  function selectTool(i, dir) {
    const s = S(); if (!s) return;
    if (!s.player.suit) { toast('Your tools hang on the suit belt: put on the suit first (suit rack).'); return; }
    const n = TOOLS.length; i = i == null ? ((s.player.tool || 0) + dir + n) % n : i;
    if (i < 0 || i >= n) return;
    s.player.tool = i; if (MS.audio) MS.audio.sfx('tool'); toast(`In hand: ${TOOLS[i].name} (${TOOLS[i].use})`); renderToolbelt();
  }
  function renderToolbelt() {
    const s = S(), el = $('toolbelt'); if (!s || !el) return;
    const show = s.player.suit && !s.player.driving && !s.over;
    if (!show) el.dataset.k = '';
    el.style.display = show ? 'flex' : 'none'; $('hand').style.display = show ? 'block' : 'none';
    if (!show) return;
    const key = s.player.tool || 0; if (el.dataset.k == key) return; el.dataset.k = key;
    el.innerHTML = TOOLS.map((t, i) => `<button class="tslot ${i === (s.player.tool || 0) ? 'on' : ''}" data-tool="${i}" title="${t.name}: ${t.use} (key ${i + 1})"><span>${i + 1}</span><canvas width="44" height="44" data-ic="${t.id}"></canvas></button>`).join('');
    el.querySelectorAll('canvas[data-ic]').forEach(c => { const g = c.getContext('2d'); g.translate(22, 34); g.rotate(0.35); drawTool(g, c.dataset.ic, 0.36); });
  }
  function drawHand(dt, moving) {
    const s = S(), c = $('hand'); if (!s || !c || c.style.display === 'none') return;
    swing = Math.max(0, swing - dt * 3.5); if (moving) bob += dt * 7;
    const g = c.getContext('2d'); g.clearRect(0, 0, 200, 200);
    g.save(); g.translate(110, 165 + Math.sin(bob) * 4); g.rotate(-0.25 - Math.sin(swing * Math.PI) * 0.7);
    drawTool(g, TOOLS[s.player.tool || 0].id, 1.25); g.restore();
  }
  // progress of longer work (digging, repairs, airlock cycles): the clock runs fast and you wait
  function taskBar(t) {
    const el = $('taskbar'); if (!el) return;
    if (!t) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const done = 1 - t.left / t.total;
    el.innerHTML = `<div>${t.label.split(':')[0]} · ${Math.round(t.total - t.left)} / ${t.total} min</div>${bar(done, 'good')}`;
  }
  function swingTool() { swing = 1; if (MS.audio && S() && S().player.suit && !S().player.indoor) MS.audio.sfx('swing'); }

  function updateTarget(t) {
    const s = S();
    const el = $('target');
    if (!s || isModalOpen()) { el.style.display = 'none'; return; }
    if (!t) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.innerHTML = `<b>E</b> · ${t.name}`;
  }
  // under the crosshair: the target, and the ultrasonic leak detector's reading while you hold it
  function updateTargetLine(t) {
    const s = S(), el = $('target'), det = s && !isModalOpen() && MS.faults ? MS.faults.detectorLine(s) : '';
    if (!det) return updateTarget(t);
    el.style.display = 'block';
    el.innerHTML = det + (t ? `<br><b>E</b> · ${t.name}` : '');
  }

  // ---- modals
  function isModalOpen() { return !!document.querySelector('.modal.open'); }
  function open(id) { closeAll(); $(id).classList.add('open'); if (MS.audio) MS.audio.sfx(id === 'console' ? 'console' : 'open'); if (document.pointerLockElement) document.exitPointerLock(); }
  function closeAll() {
    const s = S();
    document.querySelectorAll('.modal.open').forEach(m => {
      m.classList.remove('open');
    });
  }
  function closeModal(id) {
    const s = S();
    $(id).classList.remove('open');
  }

  function openConsole(t) { if (t) tab = t; renderConsole(); open('console'); }

  function toggleRow(label, key, kw, extra) {
    const s = S(), L = MS.sim.last();
    const on = s.sw[key];
    const got = L.kw ? L.kw[{ elec: 'elec', sab: 'sab', liq: 'liq', ext: 'ext', gh: 'gh' }[key]] : 0;
    return `<tr><td>${label}</td><td class="num">${kw}</td><td class="num">${f(got || 0, 2)} kW</td>
      <td><button class="sw ${on ? 'on' : ''}" data-sw="${key}">${on ? 'ON' : 'OFF'}</button></td><td class="muted">${extra || ''}</td></tr>`;
  }

  function renderConsole() {
    const s = S(); if (!s) return;
    const b = s.base, e = MS.sim.env(s), L = MS.sim.last(), kw = L.kw || {};
    const inside = s.player.inHab;
    $('console-head').innerHTML = inside ? `
      <div class="row"><b>Inside HAB-01</b> · Sol ${s.sol}, ${clock(s.minute)} · ${f(b.habT, 1)} °C
        <span class="spacer"></span>
        <button data-act="close">Close (Esc)</button>
        <button data-act="eat">🍽 Eat</button>
        <button data-act="drink">💧 Drink</button>
        <button data-act="sleep">Sleep</button>
        <button data-act="wait60">Wait 1 h</button>
        <button data-act="wait360">Wait 6 h</button>
        <button data-act="advice">🧭 Decisions (F1)</button>
        <button data-act="help" class="ghost">❓ Controls (F2)</button>
        <button data-act="newgame" class="ghost">New game (N)</button>
      </div>` : `<div class="row"><b>Base console</b> (suit radio) <span class="spacer"></span><button data-act="close">Close (Esc)</button></div>`;
    const tabs = [['power', 'Power'], ['life', 'Life support'], ['faults', MS.faults.act(s) ? '⚠ Faults' : 'Faults'], ['plant', 'Propellant plant'], ['mission', 'Mission'], ['earth', 'Earth'], ['notes', 'Physics notes'], ['glossary', 'Glossary']];
    const unread = s.inbox.filter(x => x.unread).length;
    $('console-tabs').innerHTML = tabs.map(([id, name]) => `<button class="tab ${tab === id ? 'active' : ''}" data-tab="${id}">${name}${id === 'earth' && unread ? ' (' + unread + ')' : ''}${id === 'notes' && s.newNotes.length ? ' (' + s.newNotes.length + ')' : ''}</button>`).join('');
    let h = '';
    if (tab === 'power') {
      const ready = MS.sim.reactorReady(s);
      h = `<div class="cols">
        <div class="card"><h3>Generation</h3>
          <div>Solar array ${b.rows * 10} m²: <b>${f(L.solar || 0, 2)} kW</b></div>
          <div class="muted">Sunlight on the panels ${f(e.panelG)} W/m², average dust ${f(b.dust.slice(0, b.rows).reduce((a, c) => a + c, 0) / b.rows * 100)} %</div>
          <div>Reactor KRP-1: <b>${f(L.reactor || 0, 1)} kW</b>
            ${ready ? `<button class="sw ${s.sw.reactor ? 'on' : ''}" data-sw="reactor">${s.sw.reactor ? 'ON' : 'OFF'}</button>` : '<span class="muted">not connected</span>'}</div>
          <h3>Battery</h3>
          <div>${bar(b.battery / b.batCap)} ${f(b.battery, 1)} / ${b.batCap} kWh · ${L.net >= 0 ? 'charging' : 'discharging'} ${f(Math.abs(L.net || 0), 2)} kW</div>
          <div class="muted">Production stops when the battery falls below 30 %; life support and heating may use it all.</div>
        </div>
        <div class="card"><h3>Loads</h3><table>
          <tr><th>Load</th><th>Needs</th><th>Gets</th><th></th><th></th></tr>
          <tr><td>Life support</td><td class="num">0.9 kW</td><td class="num">${f(kw.life || 0, 2)} kW</td><td></td><td></td></tr>
          <tr><td>Habitat heater</td><td class="num">≤ 4 kW</td><td class="num">${f(kw.heat || 0, 2)} kW</td><td colspan="2">
            Thermostat <button data-act="tdown">−</button> <b>${b.setT} °C</b> <button data-act="tup">+</button></td></tr>
          ${toggleRow('Greenhouse heating', 'gh', '≤ 3 kW', b.gh.active ? '' : 'culture not running')}
          ${toggleRow('Water extractor', 'ext', '2 kW', `hopper ${f(b.hopper.ice + b.hopper.gyp)} kg`)}
          ${toggleRow('Electrolyser', 'elec', '3 kW', `keeps ${b.reserve} kg water`)}
          ${toggleRow('Sabatier reactor', 'sab', '0.6 kW', s.plant.catalyst ? '' : 'no catalyst')}
          ${toggleRow('Liquefier and cryocooler', 'liq', '0.8 kW', 'off → boil-off')}
          <tr><td>Dust shields (EDS)</td><td class="num">${f(MS.sim.P.EDS_KWH * 1000)} Wh/row a pulse</td><td class="num">${(b.eds || []).filter(Boolean).length} of ${b.rows} rows</td>
            <td><button class="sw ${s.sw.eds ? 'on' : ''}" data-sw="eds">${s.sw.eds ? 'AUTO' : 'OFF'}</button></td><td><button data-act="eds" title="Lift the dust off the shielded rows now">⚡ Pulse now</button> <span class="muted">auto: once a sol</span></td></tr>
          <tr><td>Rover charger</td><td class="num">1.5 kW</td><td class="num">${f(kw.rover || 0, 2)} kW</td><td></td><td></td></tr>
        </table></div></div>`;
    } else if (tab === 'life') {
      const solsFood = b.food / b.ration;
      h = `<div class="cols">
        <div class="card"><h3>Habitat air</h3>
          <div>Temperature <b>${f(b.habT, 1)} °C</b> (outside ${f(e.tOut)} °C) · heat loss U·A ${f(MS.sim.habUA(s), 1)} W/K</div>
          <div>Pressure ${f(b.habP, 1)} kPa · O₂ ${f(b.pO2, 1)} kPa ${b.pO2 < 15 ? '<b class="bad">LOW</b>' : ''} · CO₂ ${f(b.pCO2, 2)} kPa ${b.pCO2 > 1 ? '<b class="bad">HIGH</b>' : ''}</div>
          <div>Oxygen gas tank ${f(b.o2gas, 1)} kg (you breathe 0.84 kg per sol) · buffer gas N₂/Ar ${f(b.buffer, 1)} kg</div>
          <h3>Water</h3>
          <div>${f(b.water)} kg · recycler recovers 92 % of what you use (3.6 kg/sol)</div>
          <div>Electrolyser reserve: never take the tank below <button data-act="resdown">−</button> <b>${b.reserve} kg</b> <button data-act="resup">+</button></div>
          <h3>Radiation</h3>
          <div>Total ${f(s.dose.total, 1)} mSv · today ${f(s.dose.today, 2)} mSv · shielding lets through ${f(MS.sim.shieldFactor(s) * 100)} % (${b.berm}/30 bag layers)</div>
        </div>
        <div class="card"><h3>Food</h3>
          <div>${f(b.food)} kcal = <b>${f(solsFood)} sols</b> at ${b.ration} kcal; ${D.TOTAL_SOLS - s.sol} sols to go</div>
          <div>Daily ration: ${[2500, 2000, 1600].map(r => `<button class="sw ${b.ration === r ? 'on' : ''}" data-ration="${r}">${r}</button>`).join(' ')}</div>
          <div class="muted">Below 2,000 kcal you tire faster and slowly lose health.</div>
          <h3>Greenhouse</h3>
          <div>${b.gh.active ? `Algae culture ${f(b.gh.health * 100)} % healthy · ${f(L.ghNeed || 0, 2)} kW heat needed · harvested ${f(b.gh.made)} kcal` : `Not running. Starter vials: ${b.gh.vials}. Start it at the greenhouse (needs 40 kg water).`}</div>
          <h3>You</h3>
          <div>Health ${bar(s.vit.health / 100, 'good')} Fatigue ${bar(s.vit.fatigue / 100)}</div>
          <div>Suit: O₂ ${f(s.suit.o2, 2)} kg · battery ${f(s.suit.bat, 1)} kWh</div>
        </div></div>`;
    } else if (tab === 'faults') {
      h = MS.faults.html(s);
    } else if (tab === 'plant') {
      h = `<div class="cols">
        <div class="card"><h3>Flow</h3>
          <div class="flow">ice / gypsum → <b>extractor</b> → water ${f(b.water)} kg → <b>electrolyser</b> → H₂ ${f(b.h2, 2)} kg + O₂ gas ${f(b.o2gas, 1)} kg</div>
          <div class="flow">H₂ + CO₂ from the air → <b>Sabatier</b> → CH₄ gas ${f(b.ch4gas, 2)} kg (+ water back)</div>
          <div class="flow">gas → <b>liquefier</b> → liquid CH₄ and liquid O₂ (keeps ${MS.sim.P.O2_KEEP} kg O₂ gas for breathing)</div>
          <div>Hopper: ${f(b.hopper.ice)} kg icy regolith, ${f(b.hopper.gyp)} kg gypsum</div>
          <div>Catalyst: ${s.plant.catalyst ? 'installed' : '<b class="bad">missing</b>'}</div>
        </div>
        <div class="card"><h3>Propellant for Meridian-2</h3>
          <div>Liquid methane ${bar(b.lch4 / D.TARGET_CH4, 'good')} <b>${f(b.lch4)} / ${D.TARGET_CH4} kg</b></div>
          <div>Liquid oxygen ${bar(b.lox / D.TARGET_LOX, 'good')} <b>${f(b.lox)} / ${D.TARGET_LOX} kg</b></div>
          <div class="muted">One kilogram of methane takes 2.25 kg of water, 2.75 kg of CO₂ and about 35 kWh in all.</div>
        </div></div>`;
    } else if (tab === 'mission') {
      const rocks = MS.sim.rocksOnPad(s);
      const li = (ok, t) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${t}</li>`;
      const left = Object.entries(s.lander).filter(([, n]) => n > 0).map(([p, n]) => `${D.parts[p].name}${n > 1 ? ' ×' + n : ''}`);
      h = `<div class="cols">
        <div class="card"><h3>Meridian-2 lands on sol ${D.TOTAL_SOLS} at noon · ${D.TOTAL_SOLS - s.sol} sols to go</h3><ul class="check">
          ${li(s.vit.health > 0, 'Stay alive')}
          ${li(b.lch4 >= D.TARGET_CH4, `Liquid methane ${f(b.lch4)} / ${D.TARGET_CH4} kg`)}
          ${li(b.lox >= D.TARGET_LOX, `Liquid oxygen ${f(b.lox)} / ${D.TARGET_LOX} kg`)}
          ${li(rocks === 0, `Landing pad clear of rocks (${rocks} left inside 25 m)`)}
          ${li(s.pad.beacon, 'Landing beacon transmitting')}
        </ul>
        <h3>Useful</h3><ul class="check">
          ${li(s.plant.catalyst, 'Sabatier catalyst installed')}
          ${li(MS.sim.reactorReady(s), 'Reactor connected (radiator, cable, control unit)')}
          ${li(s.rover.hasBattery, 'Rover battery installed')}
          ${li(b.rows >= 10, `Solar array complete (${b.rows}/10 rows)`)}
          ${li(b.gh.active, 'Algae culture running')}
          ${li(b.berm >= 30, `Shield wall (${b.berm}/30)`)}
        </ul></div>
        <div class="card"><h3>Still in the lander wreck</h3><div>${left.length ? left.join('<br>') : 'Nothing left.'}</div>
          <h3>Samples for Earth</h3><div>${s.samples} meteorite sample(s); minerals scanned: ${Object.keys(D.minerals).filter(k => s.scanned[k]).length} / ${Object.keys(D.minerals).length}</div>
          <h3>Carrying</h3><div>${s.carry.length ? s.carry.map(MS.items.label).join('<br>') : 'nothing'}</div>
          ${s.rover.cargo.length ? `<div>On the rover bed: ${s.rover.cargo.map(MS.items.label).join(', ')}</div>` : ''}
        </div></div>${instrumentsHTML(s, e)}`;
    } else if (tab === 'earth') {
      h = `<div class="card"><div class="muted">Earth is ${f(e.au, 2)} AU away: a message needs ${f(e.delayMin, 1)} minutes one way.</div>` +
        (MS.report.canWrite(s) ? `<div class="row"><button data-act="report">✍️ Write today's status report</button><span class="muted">once a sol, in technical English</span></div>` : `<div class="muted">Today's report is sent${(s.flags.replies || []).length ? '; the answer is on its way' : ''}.</div>`) +
        (s.inbox.length ? s.inbox.map(m => `<div class="msg ${m.unread ? 'unread' : ''}"><div class="muted">Sol ${m.sol}, ${clock(m.min)} · from ${m.from} · travelled ${f(m.delay, 1)} min</div><div>${m.text}</div></div>`).join('') : '<div>No messages yet.</div>') + '</div>';
      s.inbox.forEach(m => { m.unread = false; });
    } else if (tab === 'notes') {
      h = notesHTML();
    } else if (tab === 'glossary') {
      h = MS.report.glossaryHTML(s);
    }
    $('console-body').innerHTML = h;
  }

  function notesHTML() {
    const s = S(), e = MS.sim.env(s);
    const got = MS.notes.list.filter(n => s.notes[n.id]);
    if (!noteSel || !s.notes[noteSel]) noteSel = (s.newNotes[0]) || (got[0] && got[0].id);
    s.newNotes = s.newNotes.filter(id => id !== noteSel);
    const n = MS.notes.byId[noteSel];
    return `<div class="notes"><div class="note-list">${MS.notes.list.map(x => s.notes[x.id]
      ? `<button class="${x.id === noteSel ? 'active' : ''} ${s.newNotes.includes(x.id) ? 'new' : ''}" data-note="${x.id}">${x.title}</button>`
      : `<div class="locked">? not discovered yet</div>`).join('')}</div>
      <div class="note-body">${n ? `<h2>${n.title}</h2>${n.html(s, e)}` : ''}</div></div>`;
  }

  function openSalvage() {
    const s = S();
    const rows = Object.entries(s.lander).filter(([, n]) => n > 0).map(([p, n]) =>
      `<tr><td>${D.parts[p].name}${n > 1 ? ' ×' + n : ''}</td><td class="num">${D.parts[p].kg} kg</td><td class="muted">${D.parts[p].use}</td><td><button data-salvage="${p}">Take</button></td></tr>`).join('');
    $('salvage-body').innerHTML = `<p>The lander broke apart on touchdown. Some crates survived. You carry ${MS.items.mass(s.carry)} of ${MS.act.cap(s)} kg.</p>
      <table>${rows || '<tr><td>Nothing useful is left.</td></tr>'}</table>`;
    open('salvage');
  }

  function showMineral(id) {
    const m = D.minerals[id];
    $('mineral-body').innerHTML = `<h2>${m.name}</h2><p>${m.text}</p>`;
    open('mineral');
  }

  // ---- map
  function drawMap() {
    const s = S(), cv = $('map-canvas'), g = cv.getContext('2d'), W = cv.width, R = 900;
    if (!mapImg) {
      mapImg = g.createImageData(W, W);
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
        const x = (i / W - 0.5) * 2 * R, z = (j / W - 0.5) * 2 * R;
        const h = MS.terrain.height(x, z), hx = MS.terrain.height(x + 6, z);
        const shade = U.clamp(0.75 + (hx - h) * 0.08 + h * 0.004, 0.4, 1.15);
        const k = (j * W + i) * 4;
        mapImg.data[k] = 205 * shade; mapImg.data[k + 1] = 150 * shade; mapImg.data[k + 2] = 115 * shade; mapImg.data[k + 3] = 255;
      }
    }
    g.putImageData(mapImg, 0, 0);
    const P = (x, z) => [(x / (2 * R) + 0.5) * W, (z / (2 * R) + 0.5) * W];
    g.font = '13px Segoe UI, Arial'; g.lineWidth = 1;
    const mark = (x, z, label, col) => { const [a, c] = P(x, z); g.fillStyle = col; g.beginPath(); g.arc(a, c, 4.5, 0, 7); g.fill(); g.fillStyle = '#1d1a18'; g.fillText(label, a + 7, c + 4); };
    mark(0, 0, 'Base', '#1d1a18');
    mark(D.PAD.x, D.PAD.z, 'Landing pad', '#4b4b4b');
    mark(-150, -316, 'Ice crater', '#2c6e9b');
    mark(-262, 186, 'Lander wreck', '#8a5a14');
    mark(232, -168, 'Reactor', '#6a2f9b');
    for (const p of D.places) if (p.mineral && s.scanned[p.mineral] && p.kind !== 'meteorite') mark(p.x, p.z, D.minerals[p.mineral].name.split(',')[0].split(' (')[0], '#2f6b3a');
    for (const p of D.places) if (p.kind === 'meteorite' && s.scanned[p.id]) mark(p.x, p.z, 'Meteorite', '#333');
    const [px, pz] = P(s.player.x, s.player.z);
    g.save(); g.translate(px, pz); g.rotate(-s.player.yaw);
    g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(-6, 7); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#1d1a18'; g.fillText('N ↑   1 square = 100 m', 10, W - 10);
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    for (let k = -R; k <= R; k += 100) { const [a] = P(k, 0); g.beginPath(); g.moveTo(a, 0); g.lineTo(a, W); g.stroke(); const [, c] = P(0, k); g.beginPath(); g.moveTo(0, c); g.lineTo(W, c); g.stroke(); }
  }
  // M: the map around the base, or the region seen from orbit (CTX and HiRISE images, js/mapimg.js)
  let mapView = 'base';
  function renderMap() {
    document.querySelectorAll('#map [data-mapview]').forEach(b => b.classList.toggle('active', b.dataset.mapview === mapView));
    $('map-canvas').style.display = mapView === 'base' ? '' : 'none';
    $('map-region').style.display = mapView === 'region' ? '' : 'none';
    if (mapView === 'base') { drawMap(); return; }
    const I = MS.mapimg || {};
    $('map-region').innerHTML = `
      <figure><img src="${I.region}" alt="Deuteronilus Mensae from orbit"><figcaption><b>Deuteronilus Mensae</b>: a field of flat-topped mesas, seen by the Context Camera (CTX) on Mars Reconnaissance Orbiter. Mesa Station is an invented base in a landscape like this, at about 42° N. <span class="muted">Image: NASA/JPL/MSSS/The Murray Lab (CTX mosaic, via Wikimedia Commons; place label removed).</span></figcaption></figure>
      <div class="map-pair">
        <figure><img src="${I.apron}" alt="Lobate debris apron"><figcaption><b>A lobate debris apron</b> at the foot of a mesa, a strip about 1 km wide. Such aprons are thought to be rich in ice. In the game, the ice crater lies at the edge of a debris apron. <span class="muted">HiRISE ESP_016959_2240, NASA/JPL-Caltech/University of Arizona.</span></figcaption></figure>
        <figure><img src="${I.mound}" alt="Layered mound in a crater"><figcaption><b>A layered mound in a crater</b> in Deuteronilus Mensae, enhanced colour, about 1 km across. <span class="muted">HiRISE ESP_058180_2245, NASA/JPL-Caltech/UArizona.</span></figcaption></figure>
      </div>`;
  }
  function openMap() { renderMap(); open('map'); }

  // ---- intro and end
  // After the story: the two most useful first steps to choose from (the same options as F1)
  function showIntro(onStart) {
    const go = () => { $('intro').classList.remove('open'); onStart && onStart(); };
    $('intro-start').onclick = go;
    const s = S(), first = s && s.sol === 1 && !s.over ? adviceOptions().slice(0, 2) : [];
    $('intro-first').innerHTML = first.length ? `<h3>Your first step: choose one</h3><div class="first-choices">${first.map((o, i) => `
      <button class="first-card" data-first="${i}"><b>${o.icon} ${o.title}</b>
        <span class="adv-pro">+ ${o.pros.join('<br>+ ')}</span>
        <span class="adv-con">− ${o.cons.join('<br>− ')}</span>
        <span class="adv-how">${o.how}</span></button>`).join('')}</div>` : '';
    $('intro-first').querySelectorAll('[data-first]').forEach(btn => btn.onclick = () => {
      const o = first[+btn.dataset.first]; go();
      toast(`${o.icon} ${o.title}: ${o.how}`, 'good');
    });
    $('intro-start').textContent = first.length ? 'Start and decide later (F1)' : 'Start';
    $('intro').classList.add('open');
  }
  function showEnd() {
    const s = S(); if (!s.over || $('end').classList.contains('open')) return;
    const o = s.over, b = s.base;
    let h;
    if (o.dead) h = `<h1>Mission lost on sol ${o.sol}</h1><p>${o.cause}</p>`;
    else if (o.full) h = `<h1>Meridian-2 has landed</h1><p>The crew touches down at noon beside the beacon, on a clean pad. The tanks hold ${f(b.lch4)} kg of liquid methane and ${f(b.lox)} kg of liquid oxygen: their ascent stage is fuelled. You have survived an Earth year alone on Mars.</p>`;
    else h = `<h1>Meridian-2 has landed</h1><p>You survived ${D.TOTAL_SOLS} sols. ${o.fuel < 1 ? `The propellant is ${f(o.fuel * 100)} % of what the ascent stage needs: the crew must stay and keep the plant running until the next launch window.` : 'The propellant is ready.'} ${o.rocks ? `${o.rocks} rock(s) were still lying on the pad: the crew diverted and landed 2 km away.` : ''} ${o.beacon ? '' : 'Without the beacon the landing was a hard, manual one.'}</p>`;
    h += `<p class="muted">Radiation dose ${f(s.dose.total)} mSv · time outside ${f(s.stats.evaMin / 60)} h · solar ${f(s.stats.solarKWh)} kWh · reactor ${f(s.stats.reactorKWh)} kWh · water from ice ${f(s.stats.ice)} kg · physics notes ${Object.keys(s.notes).length} / ${MS.notes.list.length}</p>`;
    $('end-body').innerHTML = h;
    $('end').classList.add('open');
  }

  // ---- F1 decision sheet: a few options for right now, each with pros, cons and what follows
  const distTo = (s, x, z) => Math.round(Math.hypot(x - s.player.x, z - s.player.z));
  function adviceOptions() {
    const s = S(), b = s.base, e = MS.sim.env(s), O = [], P = MS.sim.P;
    const opt = (pri, icon, title, pros, cons, then, how) => O.push({ pri, icon, title, pros, cons, then, how });
    const out = !s.player.inHab, o2h = s.suit.o2 / 0.085, sols = D.TOTAL_SOLS - s.sol;
    const place = id => D.places.find(p => p.id === id);
    const far = id => { const p = place(id); return `about ${distTo(s, p.x, p.z)} m from you`; };
    const dirt = b.dust.slice(0, b.rows).reduce((a, x) => a + x, 0) / Math.max(1, b.rows);
    const reactorOn = s.sw.reactor && MS.sim.reactorReady(s);
    const missing = ['radiator', 'cable', 'controller'].filter(p => !s.reactor[p]);
    const foodSols = b.food / Math.max(1, b.ration);
    if (out && o2h < 3) opt(100 - o2h * 10, '🫁', 'Head back to the airlock', ['The suit refills from the habitat oxygen tank', 'The habitat walls also cut your radiation dose'], [`Suit oxygen: about ${f(o2h, 1)} h left`, 'Work out here stops'], 'Safe now; plan the next walk so that you come back with oxygen to spare.', `Walk to the airlock (${far('airlock')}) and press E.`);
    const vf = s.vit.food ?? 75, vd = s.vit.drink ?? 70;
    if (vf < 40) opt(90 - vf, '🍽', 'Eat a meal', [`You are ${vf < 15 ? 'very ' : ''}hungry (${f(vf)} %)`, 'Hungry, you tire faster; the body lasts weeks without food, but works worse every day'], [`${f(b.ration / 3)} kcal from the stores (${f(b.food / Math.max(1, b.ration))} sols left)`], 'You are full for about the next 8 hours.', out ? 'Go in through the airlock (E, then E on its panel), take off the suit at the rack, then E at the galley.' : (s.player.suit ? 'Take off the suit at the rack, then E at the galley.' : 'Walk to the galley and press E.'));
    if (vd < 45) opt(95 - vd, '💧', 'Drink', [`You are ${vd < 15 ? 'very ' : ''}thirsty (${f(vd)} %)`, 'Thirst costs health far sooner than hunger: days, not weeks'], ['Up to a litre from the water tank'], 'Outside, your suit drink bag keeps you going for a while.', out ? (s.suit.water > 0.2 ? 'You sip from the suit bag on your own; refill it inside.' : 'The suit bag is empty: go inside and drink.') : '💧 Drink in the console.');
    const fa = MS.faults.act(s);
    if (fa) opt(88, '⚠', 'Deal with the fault in the habitat', ['The console shows the symptoms; the physics tells you the cause', 'Fixed early, it costs little'], [fa.kind === 'leak' ? 'The leak eats buffer gas, then the pressure falls' : fa.kind === 'fan' ? 'CO₂ keeps rising: from 1 kPa it tires you, above 3 kPa it harms you' : 'The heating fault cools the habitat or drains the battery at night', 'Diagnosis and repair take an hour or two'], 'The base runs normally again.', out ? 'Go inside, then base console → Faults.' : 'Base console (H) → Faults: measure, answer, repair.');
    const bkn = Object.keys(b.broken || {});
    if (bkn.length) opt(70, '🔧', 'Repair what the rover hit', [bkn.map(k => k === 'hab' ? 'Habitat hull: more heat loss' : k === 'gh' ? 'Greenhouse: no algae growth' : k === 'plant' ? 'Propellant plant: stopped' : `Solar row ${+k.slice(3) + 1}: no power`).join('; ')], ['Takes 1 to 1.5 hours'], 'Everything works again.', 'Aim at the damaged thing (the airlock for the habitat) and press E.');
    if (s.vit.fatigue > 70) opt(60 + s.vit.fatigue / 4, '😴', 'Sleep', ['Fatigue drops; tired, you walk slower', 'The base keeps running while you sleep'], ['Time passes', out ? 'You can only sleep inside the habitat' : 'Alarms may wake you'], 'You start the next sol rested.', out ? 'Go in through the airlock, take off the suit at the rack, then E at the bunk.' : 'Take off the suit, then E at the bunk (or R).');
    if (s.weather.storm) opt(75, '🌪️', 'Sit out the dust storm', ['Little sunlight reaches the panels: walking out changes nothing', 'Less risk out on the plain'], ['Solar power drops steeply: switch off what you can spare', reactorOn ? 'The reactor keeps running' : 'Without the reactor the battery must carry the night'], 'The base survives if the battery and the heater hold out.', 'Base console (H) → Power: switch off the plant loads, keep life support.');
    if (b.battery < 20 && !reactorOn) opt(80 - b.battery, '🔋', 'Save electricity', ['The heater and life support get the battery', 'Production loads already stop at 30 % charge'], ['Propellant and water production slow down'], 'You get through the night; tomorrow the panels recharge the battery.', 'Base console (H) → Power: switch off the liquefier or the electrolyser for a while.');
    if (dirt > 0.12 && !s.weather.storm) opt(40 + dirt * 120, '🧹', 'Brush the dust off the panels', [`The array is about ${f(dirt * 100)} % dimmed by dust`, 'Each clean row gives more power at once'], ['A few minutes per row outside', 'The dust comes back, sooner in storms'], 'More power for the heater, the extractor and the plant.', 'Walk along the panel rows west of the habitat and press E on each.');
    if (!s.rover.hasBattery && s.lander.roverBattery) opt(58, '🚙', 'Fetch the rover battery from the wreck', ['The rover carries 250 kg instead of 60 kg', 'Faster trips to the ice crater and the reactor'], [`The pack weighs ${D.parts.roverBattery.kg} kg: a long walk with a heavy load`, `The wreck is ${far('lander')}`], 'Every later trip is quicker and carries more.', 'Wreck (E) → take the pack → walk to the rover by the charging post → E.');
    if (!s.plant.catalyst && s.lander.catalyst) opt(62, '⚗️', 'Install the Sabatier catalyst', ['The plant starts making methane: half of your goal', 'The reaction also gives back water'], [`A walk to the wreck, ${far('lander')}`], 'From now on methane builds up every sunny day.', 'Wreck (E) → catalyst cartridge → Sabatier reactor at the base → E.');
    if (b.water < 150) opt(70 - b.water / 5, '🧊', 'Bring ice from the crater', ['Water for drinking, the electrolyser and the algae', 'Ice needs far less energy per kg of water than gypsum'], [`The crater is ${far('scarp')}`, 'Ice bags are heavy: 25 kg each'], 'The extractor melts it; more water means more oxygen and propellant.', 'Crater (E) → bags to the hopper by the habitat → E.');
    if (!b.gh.active && b.gh.vials > 0) opt(55, '🦠', 'Start the algae culture', ['Food and some oxygen from sunlight', foodSols < sols ? `Stored food lasts about ${f(foodSols)} sols, ${f(sols)} sols remain` : 'More food in reserve'], ['Fills its tubes with 40 kg of water', 'The culture needs warmth and light: it can die'], 'Over the months the culture makes up the food the stores lack.', 'Greenhouse east of the habitat → E.');
    if (b.berm < 12) opt(35 + (12 - b.berm), '🧱', 'Add regolith bags to the shield wall', ['Less radiation inside the habitat', 'Less heat lost through the walls'], ['40 kg per bag: slow work', 'Time outside adds to your dose'], `Wall ${b.berm} of 30 layers: every bag lowers the dose for the rest of the year.`, 'Regolith pit (E) → shield wall by the habitat (E).');
    if (missing.length && (s.lander.radiator || s.lander.cable || s.lander.controller)) opt(45, '⚛️', 'Repair the fission reactor', ['10 kW day and night, dust storm or not', 'The plant can run at night'], [`Missing: ${missing.map(p => D.parts[p].name).join(', ')}`, `Heavy parts: the wreck is ${far('lander')}, the reactor ${far('reactor')}`], 'Power stops depending on the weather; the propellant goal becomes much easier.', 'Wreck (E) → parts (rover helps) → reactor → E; then switch it on in the console.');
    if (MS.sim.reactorReady(s) && !s.sw.reactor) opt(85, '⚛️', 'Switch the reactor on', ['10 kW at once'], ['Waste heat must be rejected by the radiator'], 'Electricity day and night.', 'Base console (H) → Power → reactor switch.');
    const rocks = MS.sim.rocksOnPad(s);
    if (rocks && s.sol > 30) opt(25 + s.sol / 10, '🪨', 'Clear rocks off the landing pad', [`${rocks} rock(s) still lie within 25 m of the pad centre`, 'On Mars a rock weighs only 38 % of its Earth weight'], ['Its mass and inertia are the same as on Earth', 'Slow work'], 'Meridian-2 needs a clean pad to land beside the base.', 'Pad east of the base: lift a rock (E), carry it out of the circle, then Backpack (B) → ⬇ Drop.');
    if (!s.pad.beacon && s.lander.beacon && s.sol > 60) opt(30 + s.sol / 10, '📡', 'Set up the landing beacon', ['The crew lands precisely beside you'], [`It is on the wreck, ${far('lander')}`], 'One of the three conditions for a full success.', 'Wreck (E) → landing beacon → pad centre → E.');
    if (b.rows < 10 && s.lander.panel) opt(38, '☀️', 'Install spare solar panels', ['More power on every sunny day'], ['25 kg per crate, one row at a time', 'Panels need cleaning too'], 'More production; still nothing at night.', 'Wreck (E) → panel crate → next empty frame in the array → E.');
    const unstudied = MS.study.topics.filter(T => !MS.study.mastered(s, T.id));
    if (unstudied.length && O.length < 4) opt(22, '🎓', 'Study how something works (I)', [`${unstudied.length} topic(s) still to master: ${unstudied.slice(0, 3).map(T => T.title.toLowerCase().replace(/\?$/, '')).join('; ')}`, 'Each mastered topic adds an instrument to the console'], ['Measuring takes 5 minutes, each answer 2'], 'You understand the base better and see more on the console.', `Aim at ${unstudied[0].kinds.map(k => ({ row: 'a panel row', airlock: 'the habitat airlock', greenhouse: 'the greenhouse', scarp: 'the ice crater', hopper: 'the hopper', rock: 'a rock on the pad', pit: 'the regolith pit', padcentre: 'the pad centre', berm: 'the shield wall', plant: 'the propellant plant' })[k]).join(' or ')} and press I.`);
    if (out && O.length < 2) opt(20, '🔬', 'Explore and scan minerals', ['New physics notes and samples for Earth'], ['Time outside costs oxygen and dose'], 'You learn where water and useful rock lie.', 'Look at unusual rocks on the map (M) and press E.');
    return O.sort((a, b) => b.pri - a.pri).slice(0, 4);
  }
  // F1: the most urgent options now (pros, cons, what follows), then the decision trees by activity (js/guide.js)
  let guideSel = '';
  function openAdvice(id) {
    if (id !== undefined) guideSel = id;
    renderAdvice(); open('advice');
  }
  function renderAdvice() {
    const s = S(), e = MS.sim.env(s);
    if (guideSel) { $('advice-body').innerHTML = MS.guide.treeHTML(guideSel, s, e); return; }
    const O = adviceOptions().slice(0, 2);
    $('advice-body').innerHTML = `<h3>Most urgent now</h3>` + (O.length ? O.map(o => `<div class="card advice-card"><div class="adv-title">${o.icon} ${o.title}</div>
      <div class="advice-cols"><div><b class="adv-pro">＋ Pros</b><ul>${o.pros.map(x => `<li>${x}</li>`).join('')}</ul></div><div><b class="adv-con">－ Cons</b><ul>${o.cons.map(x => `<li>${x}</li>`).join('')}</ul></div></div>
      <div><b>➜ What follows:</b> ${o.then}</div><div class="adv-how">🛠️ ${o.how}</div></div>`).join('') : '<div class="card">Nothing urgent. The base is in good shape.</div>') +
      `<h3>Step by step: choose an activity</h3><p class="muted">The game checks each condition in order and shows the first thing to do, how and why.</p>` + MS.guide.listHTML(s, e);
  }

  // ---- B: what you carry
  function openPack() {
    const s = S(), m = MS.items.mass(s.carry);
    const atRover = MS.act.nearRover(s) && !s.player.driving;
    $('pack-body').innerHTML = (s.carry.length ? `<div class="pack-list">${s.carry.map((it, i) => `<div class="pack-row"><span>${MS.items.label(it)}</span>${atRover ? `<button data-torover="${i}">→ Rover</button>` : ''}${it.type === 'sample' || s.player.inHab ? '' : `<button data-drop="${i}">⬇ Drop</button>`}</div>`).join('')}</div>` : '<p>You carry nothing.</p>') +
      (atRover ? `<h3>On the rover bed (${MS.items.mass(s.rover.cargo)} of ${D.ROVER_CAP} kg)</h3>` + (s.rover.cargo.length ? `<div class="pack-list">${s.rover.cargo.map((it, i) => `<div class="pack-row"><span>${MS.items.label(it)}</span><button data-fromrover="${i}">← Take</button></div>`).join('')}</div>` : '<p>Empty.</p>') : '') +
      `<p>Total ${m} of ${MS.act.cap(s)} kg: weight ${f(m * D.G)} N here, ${f(m * D.G_EARTH)} N on Earth.</p>` +
      (!atRover && s.rover.cargo.length ? `<h3>On the rover bed (stand by the rover to move things)</h3><ul>${s.rover.cargo.map(it => `<li>${MS.items.label(it)}</li>`).join('')}</ul>` : '') +
      `<p class="muted">Drop puts a thing on the ground in front of you, as in Pandanus Shore. Walk up to it and press E to pick it up again.</p>`;
    open('pack');
  }
  // ---- O: where am I
  function whereAmI() {
    const s = S(), p = s.player;
    if (p.indoor) { toast(p.inHab ? 'You are inside HAB-01.' : 'You are in the airlock of HAB-01.'); return; }
    const d = Math.hypot(p.x, p.z), ang = (Math.atan2(p.x, -p.z) * 180 / Math.PI + 360) % 360;
    const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
    toast(d < 30 ? 'You are at the base.' : `You are ${f(d)} m ${dirs[Math.round(ang / 45) % 8]} of the habitat.`);
  }
  // ---- V: clear view
  let hudHidden = false;
  // Y: look out through the suit visor, with the suit's indicator lights (Mars only; Y is free in both games)
  function toggleVisor() { setControl('visor', !controls().visor); toast(controls().visor ? 'Suit visor view on (Y).' : 'Suit visor view off (Y).'); updateHUD(); }
  function updateVisor(s, e) {
    const on = controls().visor && s.player.suit && !s.over;
    document.body.classList.toggle('visor-on', !!on);
    if (!on) return;
    const o2h = s.suit.o2 / 0.085, dr = (MS.sim.last().doseRate || 0);
    const lamp = (lvl, label, val) => `<div class="vz-ind ${lvl}"><i></i><span>${label}</span><b>${val}</b></div>`;
    const lv = (x, warn, bad) => x <= bad ? 'bad' : x <= warn ? 'warn' : 'ok';
    const t = U.solTime ? U.solTime(s.minute) : `${String(Math.floor(s.minute / 60)).padStart(2, '0')}:${String(Math.floor(s.minute % 60)).padStart(2, '0')}`;
    $('visor-left').innerHTML = lamp(lv(o2h, 2, 1), 'O₂', f(o2h, 1) + ' h') + lamp(lv(s.suit.bat, 1.5, 0.8), 'Battery', f(s.suit.bat, 1) + ' kWh') + lamp(lv(s.vit.health, 60, 30), 'Health', f(s.vit.health) + ' %') + lamp(lv(Math.min(s.vit.food ?? 75, s.vit.drink ?? 70), 30, 10), 'Food · drink', f(s.vit.food ?? 75) + ' · ' + f(s.vit.drink ?? 70) + ' %');
    $('visor-right').innerHTML = lamp('ok', 'Outside', f(e.tOut) + ' °C') + lamp('ok', 'Pressure', f(e.pres, 2) + ' kPa') + lamp(dr > 0.5 ? 'bad' : 'ok', 'Dose', f(s.dose.today, 2) + ' mSv today');
    $('visor-top').innerHTML = `Sol ${s.sol} · ${t}${s.carry.length ? ' · carrying ' + MS.items.mass(s.carry) + ' kg' : ''}${s.player.driving ? ' · rover ' + f(s.rover.bat, 1) + ' kWh' : ''}`;
  }
  function toggleHud() {
    hudHidden = !hudHidden;
    for (const id of ['hud-left', 'hud-right', 'hud-badges', 'keys', 'help-bar']) $(id).style.visibility = hudHidden ? 'hidden' : '';
  }
  // + / −: time speed (Pandanus Shore uses the same keys)
  const SPEEDS_OUT = [0.5, 1, 2], SPEEDS_IN = [1, 10, 60];
  function setSpeedStep(dir) {
    const s = S(), list = s.player.inHab ? SPEEDS_IN : SPEEDS_OUT;
    let i = list.indexOf(s.speed); if (i < 0) i = 1;
    i = Math.max(0, Math.min(list.length - 1, i + dir));
    s.speed = list[i]; toast(`Time: 1 s = ${s.speed} min of game time`); updateHUD();
  }
  function requestNewGame() { const s = S(); if (s && s.over || confirm('Start a new game? The current one will be lost.')) { MS.state.wipe(); location.reload(); } }

  // ---- look controls (mouse, touchpad, touchscreen); kept apart from the save so a new game keeps them
  const CKEY = 'mesaStation.controls.v1';
  const CDEF = { freeMouse: true, sensitivity: 1, deadzone: 0.28, invertY: false, visor: false, sound: true, volume: 0.7 };
  let ctl = null;
  function controls() {
    if (!ctl) { try { ctl = Object.assign({}, CDEF, JSON.parse(localStorage.getItem(CKEY) || '{}')); } catch (e) { ctl = Object.assign({}, CDEF); } }
    return ctl;
  }
  function setControl(k, v) { controls()[k] = v; try { localStorage.setItem(CKEY, JSON.stringify(ctl)); } catch (e) {} renderSettings(); if ((k === 'sound' || k === 'volume') && MS.audio) MS.audio.apply(); const sb = document.querySelector('#help-bar [data-act="sound"]'); if (sb) sb.textContent = controls().sound ? '🔊 Sound' : '🔇 Sound'; }
  function renderSettings() {
    const c = controls();
    $('settings-body').innerHTML = `
      <label class="set-row"><input type="checkbox" data-ctl="freeMouse" ${c.freeMouse ? 'checked' : ''}> <span><b>Free mouse</b> (good for a touchpad): move the cursor towards the edge of the view to turn; the further out, the faster. The middle of the view is a calm zone.</span></label>
      <label class="set-row"><span>Sensitivity <b>${f(c.sensitivity * 100)} %</b></span><input type="range" min="0.3" max="2.5" step="0.05" value="${c.sensitivity}" data-ctl="sensitivity"></label>
      <label class="set-row"><span>Calm zone in the middle <b>${f(c.deadzone * 100)} %</b></span><input type="range" min="0.1" max="0.6" step="0.02" value="${c.deadzone}" data-ctl="deadzone"></label>
      <label class="set-row"><input type="checkbox" data-ctl="invertY" ${c.invertY ? 'checked' : ''}> <span>Invert up and down</span></label>
      <h3>Sound</h3>
      <label class="set-row"><input type="checkbox" data-ctl="sound" ${c.sound ? 'checked' : ''}> <span><b>Sound</b>: fans and machines in the habitat, beeps of the controls, the airlock pumps, your breathing in the suit. Outside, the thin air carries little sound: you hear mostly your suit.</span></label>
      <label class="set-row"><span>Volume <b>${f(c.volume * 100)} %</b></span><input type="range" min="0" max="1" step="0.05" value="${c.volume}" data-ctl="volume"></label>
      <p class="muted">Other ways to look around: hold the button and drag; on a touchpad swipe with two fingers; on a touchscreen drag with a finger; ← → turn; double-click or P locks the pointer for classic mouse look (Esc releases it).</p>`;
  }
  function openSettings() { renderSettings(); open('settings'); }
  document.addEventListener('input', ev => {
    const el = ev.target; if (!el.dataset || !el.dataset.ctl) return;
    setControl(el.dataset.ctl, el.type === 'checkbox' ? el.checked : +el.value);
  });

  // ---- I: study how something works (observe → measure → explain), as I studies a plant in Pandanus Shore
  let studyId = null, studyMsg = null;
  function openStudy(id) { studyId = id; studyMsg = null; renderStudy(); open('study'); }
  function renderStudy() {
    const s = S(), T = MS.study.byId[studyId]; if (!s || !T) return;
    const e = MS.sim.env(s), st = MS.study.st(s, studyId);
    $('study-title').innerHTML = `${T.icon} ${T.title}`;
    let h = `<div class="card"><b>What you see</b><br>${T.sight}</div>`;
    if (st.stage === 0) {
      h += `<p>Start by measuring what is going on here. Then try to explain it.</p><button class="primary" data-study="measure">📏 Measure and observe (5 min)</button>`;
    } else {
      h += `<div class="card"><b>📏 Measured now</b><br>${T.measure(s, e)}</div>`;
      const firstOpen = T.questions.findIndex((_, i) => !st.done.includes(i));
      T.questions.forEach((Q, qi) => {
        const done = st.done.includes(qi), right = Q.a.find(a => a.ok);
        if (done) { h += `<div class="card q-done"><b>✓ ${Q.q}</b><br>${right.t} <span class="muted">${right.why}</span></div>`; return; }
        if (qi !== firstOpen) return;                                          // one open question at a time
        if (st.wrong[qi] === s.sol) {
          h += `<div class="card q-wait"><b>${Q.q}</b><br>${studyMsg && studyMsg.qi === qi ? `✗ <b>${studyMsg.t}</b> ${studyMsg.why}<br>` : ''}<span class="muted">Think about it: you can answer again on the next sol.</span></div>`;
          return;
        }
        if (!st.order[qi]) st.order[qi] = Q.a.map((_, i) => i).sort(() => Math.random() - 0.5);
        h += `<div class="card q-open"><b>${Q.q}</b><div class="q-answers">${st.order[qi].map(ai => `<button data-ans="${qi}:${ai}">${Q.a[ai].t}</button>`).join('')}</div></div>`;
      });
      if (st.stage >= 2) h += `<div class="card q-reward"><b>🎓 Mastered. New instrument: ${T.reward.name}</b><br>${T.reward.desc}<br>${T.reward.live(s, e)}<br><button data-study="note">Read the physics note (G)</button></div>`;
      else h += `<p class="muted">Each answer takes 2 minutes of thinking. Answer all ${T.questions.length} questions correctly to master the topic and gain an instrument.</p>`;
    }
    $('study-body').innerHTML = h;
  }
  function studyClick(btn) {
    const s = S(), T = MS.study.byId[studyId]; if (!T) return;
    const st = MS.study.st(s, studyId);
    if (btn.dataset.study === 'measure') { MS.act.wait(5); st.stage = 1; renderStudy(); return; }
    if (btn.dataset.study === 'note') { MS.sim.unlock(s, T.note, null); openConsole('notes'); noteSel = T.note; renderConsole(); return; }
    const [qi, ai] = btn.dataset.ans.split(':').map(Number), A = T.questions[qi].a[ai];
    MS.act.wait(2);
    if (A.ok) {
      st.done.push(qi); studyMsg = null;
      if (st.done.length >= T.questions.length) {
        st.stage = 2; MS.sim.unlock(s, T.note, null);
        toast(`Mastered: ${T.title} New instrument: ${T.reward.name}.`, 'good');
      } else toast('Correct.', 'good');
    } else { st.wrong[qi] = s.sol; delete st.order[qi]; studyMsg = { qi, t: A.t, why: A.why }; }
    renderStudy();
  }
  function instrumentsHTML(s, e) {
    const on = MS.study.topics.filter(T => MS.study.mastered(s, T.id));
    const todo = MS.study.topics.length - on.length;
    return `<div class="card"><h3>Instruments (studied with I)</h3>${on.length ? on.map(T => `<div><b>${T.icon} ${T.reward.name}:</b> ${T.reward.live(s, e)}</div>`).join('') : '<div class="muted">None yet. Aim at the panels, the habitat, the ice, a rock, the shield wall or the plant and press I.</div>'}${on.length && todo ? `<div class="muted">${todo} more to discover.</div>` : ''}</div>`;
  }

  // ---- wiring
  function init() {
    document.addEventListener('click', ev => {
      const t = ev.target.closest('button'); if (!t) return;
      const s = S(); if (!s) return;
      if (MS.audio) MS.audio.sfx(t.dataset.sw ? (s.sw[t.dataset.sw] ? 'off' : 'on') : 'key');
      const b = s.base;
      if (t.dataset.tab) { tab = t.dataset.tab; renderConsole(); return; }
      if (t.dataset.sw) {
        s.sw[t.dataset.sw] = !s.sw[t.dataset.sw];
        if (t.dataset.sw === 'reactor' && s.sw.reactor) MS.sim.unlock(s, 'reactor', []);
        if (t.dataset.sw === 'liq') MS.sim.unlock(s, 'cryo', []);
        renderConsole(); return;
      }
      if (t.dataset.fq !== undefined) { MS.faults.answer(+t.dataset.fq); renderConsole(); return; }
      if (t.dataset.ration) { b.ration = +t.dataset.ration; renderConsole(); return; }
      if (t.dataset.note) { noteSel = t.dataset.note; renderConsole(); return; }
      if (t.dataset.salvage) { MS.act.salvage(t.dataset.salvage); return; }
      if (t.dataset.guide !== undefined) { guideSel = t.dataset.guide; renderAdvice(); document.querySelector('#advice .panel').scrollTop = 0; return; }
      if (t.dataset.mapview) { mapView = t.dataset.mapview; renderMap(); return; }
      if (t.dataset.close) { closeModal(t.dataset.close); return; }
      if (t.dataset.study || t.dataset.ans) { studyClick(t); return; }
      if (t.dataset.torover) { MS.act.toRover(+t.dataset.torover); openPack(); return; }
      if (t.dataset.fromrover) { MS.act.fromRover(+t.dataset.fromrover); openPack(); return; }
      if (t.closest && t.closest('[data-tool]')) { selectTool(+t.closest('[data-tool]').dataset.tool); return; }
      if (t.dataset.drop) { MS.act.drop(+t.dataset.drop); if (s.carry.length) openPack(); else closeModal('pack'); return; }
      if (t.dataset.spd) { setSpeedStep(+t.dataset.spd); return; }
      const a = t.dataset.act;
      if (a === 'tup') b.setT = Math.min(26, b.setT + 1);
      if (a === 'tdown') b.setT = Math.max(12, b.setT - 1);
      if (a === 'resup') b.reserve = Math.min(300, b.reserve + 25);
      if (a === 'resdown') b.reserve = Math.max(25, b.reserve - 25);
      if (a === 'tup' || a === 'tdown') MS.sim.unlock(s, 'heat', []);
      if (a === 'eva') { MS.act.leaveHab(); return; }
      if (a === 'leakcheck') { MS.faults.startCheck(); renderConsole(); return; }
      if (a === 'eds') { MS.act.pulseEds(); renderConsole(); return; }
      if (a === 'eat') { MS.act.eat(); renderConsole(); return; }
      if (a === 'drink') { MS.act.drink(); renderConsole(); return; }
      if (a === 'sleep') MS.act.sleep();
      if (a === 'wait60') MS.act.wait(60);
      if (a === 'wait360') MS.act.wait(360);
      if (a === 'close') { closeModal('console'); return; }
      if (a === 'newgame') { requestNewGame(); return; }
      if (a === 'advice') { openAdvice(); return; }
      if (a === 'report') { MS.report.open(); return; }
      if (a === 'repsend') { MS.report.send(); renderConsole(); return; }
      if (a === 'help') { open('help'); return; }
      if (a === 'settings') { openSettings(); return; }
      if (a === 'sound') { setControl('sound', !controls().sound); if (MS.audio) MS.audio.apply(); return; }
      if (a === 'restart') { MS.state.wipe(); location.reload(); return; }
      if (a) renderConsole();
    });
  }

  function tick(dt, moving) {
    drawHand(dt, moving);
    refreshAcc += dt;
    if (refreshAcc > 0.5) {
      refreshAcc = 0; updateHUD();
      if ($('console').classList.contains('open') && tab !== 'notes' && tab !== 'earth' && tab !== 'glossary' && !(tab === 'faults' && MS.faults.asking(S()))) renderConsole();
      if ($('map').classList.contains('open')) drawMap();
    }
  }

  return { taskBar, TOOLS, selectTool, swingTool, toggleVisor, openStudy, setSpeedStep, controls, openSettings, consoleTab: () => tab, openAdvice, openPack, whereAmI, toggleHud, requestNewGame, init, toast, handleEvents, updateHUD, updateTarget, updateTargetLine, isModalOpen, open, closeAll, closeModal, openConsole, renderConsole, openSalvage, showMineral, openMap, showIntro, showEnd, tick };
})();
