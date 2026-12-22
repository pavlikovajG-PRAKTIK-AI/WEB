/* Thera: panels, HUD with the slowing time line, clues, assembly, journal, map, decisions (F1), endings. */
window.TH = window.TH || {};
TH.ui = (function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MODALS = ['intro', 'help', 'advice', 'guide', 'journal', 'pack', 'map', 'fresco', 'settings', 'stage', 'clue', 'assembly', 'end', 'confirm'];
  let hudHidden = false, guideSel = null, mapImg = null;
  const st = () => TH.state.get();
  const srcLinks = ids => ids.map(id => { const s = TH.SOURCES[id]; return s ? `<li><a href="${s.url}" target="_blank" rel="noopener">${esc(s.cite)}</a></li>` : ''; }).join('');
  const REL = { secure: 'secure identification', probable: 'probable identification', debated: 'identification debated', uncertain: 'group known, species not' };
  const EVID = { attested: 'found in the excavations', inferred: 'the excavators\u2019 interpretation', general: 'a general warning sign, not recorded for Thera', fiction: 'invented for the game' };

  function openModalId() { const m = document.querySelector('.modal.open'); return m ? m.id : null; }
  function open(id, arg) {
    MODALS.forEach(m => { if (m !== id) { const el = $(m); if (el) el.classList.remove('open'); } });
    if (id === 'guide') renderGuide(arg); else if (id === 'journal') renderJournal(); else if (id === 'pack') renderPack(); else if (id === 'map') renderMap();
    else if (id === 'advice') renderAdvice(); else if (id === 'settings') renderSettings(); else if (id === 'intro') renderIntro();
    $(id).classList.add('open');
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function close(id) { $(id).classList.remove('open'); if (id === 'clue') TH.tasks.stop(); }
  function escape(id) { if (id === 'end') return; if (id === 'stage') startStage(); else close(id); }

  function toast(msg, long) {
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = esc(msg); $('toasts').prepend(t);
    while ($('toasts').children.length > 4) $('toasts').lastChild.remove();
    setTimeout(() => { t.classList.add('fade'); setTimeout(() => t.remove(), 700); }, long ? 11000 : 6500);
  }

  // ----- the slowing time line: equal steps on the line, ever shorter times between them -----
  function timeline(big) {
    const n = TH.STAGES.length, now = st().stage, W = 720, x = i => 34 + i * 92, y = 40;
    let b = `<path d="M${x(0)} ${y} H${x(now)}" stroke="#7a4c3c" stroke-width="6" stroke-linecap="round"/><path d="M${x(now)} ${y} H${x(n)}" stroke="#cdbb9b" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 12"/>`;
    for (let i = 0; i < n; i++) {
      const c = TH.STAGES[i].clue, has = c && st().clues[c];
      if (i && i <= now) b += `<text x="${(x(i) + x(i - 1)) / 2}" y="${y - 20}" text-anchor="middle" font-size="18" fill="#2b2420">${TH.STAGES[i].gap}</text>`;
      b += `<circle cx="${x(i)}" cy="${y}" r="${i === now ? 17 : 13}" fill="${i > now ? '#f1e8d6' : has || !c ? '#2f5d7c' : '#b4432d'}" stroke="${i > now ? '#cdbb9b' : '#fbf7ee'}" stroke-width="3"/>`;
      if (i <= now) b += `<text x="${x(i)}" y="${y + 6}" text-anchor="middle" font-size="17" font-weight="bold" fill="#fff">${c ? (has ? '✓' : '?') : '!'}</text>`;
    }
    b += `<text x="${x(n) + 6}" y="${y + 10}" text-anchor="middle" font-size="30" font-weight="bold" fill="#b4432d">?</text>`;
    return `<svg class="tl" viewBox="0 0 ${W} 66" role="img" aria-label="Stop ${now + 1} of ${n}" font-family="Georgia,serif">${b}</svg>`;
  }
  let tlKey = '';
  function refresh() {
    const s = st(); if (!s) return;
    const g = TH.STAGES[s.stage], got = Object.keys(s.clues).length, done = g.clue && s.clues[g.clue], q = TH.world.GOALS[g.clue || 'assembly'];
    const dx = q.x - s.player.x, dz = q.z - s.player.z, dist = Math.hypot(dx, dz), rel = Math.atan2(-dx, -dz) - s.player.yaw;   // 0 = straight ahead
    const key = s.stage + ':' + Object.keys(s.clues).join(); if (key !== tlKey) { tlKey = key; $('hud-left').innerHTML = `<div class="when">${esc(g.time)}</div>${timeline()}<div id="goal"></div>`; }
    $('goal').innerHTML = done ? '✓ You have found what you came for. Look around, or press <b>R</b> to let time pass.'
      : `<svg class="arrow" viewBox="-12 -12 24 24" style="transform:rotate(${(-rel * 180 / Math.PI).toFixed(0)}deg)"><path d="M0 -10 C3 -4 6 2 8 8 C4 5 -4 5 -8 8 C-6 2 -3 -4 0 -10Z" fill="#b4432d"/></svg><b>${Math.round(dist)} m</b> · ${esc(g.goal)}`;
    $('hud-right').innerHTML = `<b>Evidence ${got} / 6</b><div>Painted rooms ${Object.keys(s.frescoes).length} / ${TH.FRESCOES.length}</div>`;
    const t = TH.act.target();
    $('target').innerHTML = t ? `<b>${esc(t.label)}</b><span>${hint(t)}</span>` : ''; $('target').style.display = t ? 'block' : 'none';
  }
  function hint(t) {
    if (t.kind === 'plant' || t.kind === 'animal') return 'E or I: study it';
    if (t.kind === 'building') return t.data.fresco ? 'E: see the wall paintings' : 'E';
    if (t.kind === 'person') return 'E: talk'; if (t.kind === 'assembly') return 'E: step forward and speak'; if (t.kind === 'clue') return 'E: examine';
    if (t.kind === 'spring') return 'E: examine the water';
    return 'E';
  }

  // ----- a stop: its story card -----
  function showStage() {
    const s = st(), g = TH.STAGES[s.stage];
    $('stage-body').innerHTML = `${timeline()}<p class="sub big">${esc(g.time)}</p><h2 class="st">${esc(g.title)}</h2><p>${esc(g.text)}</p><p class="goal"><b>Your task:</b> ${esc(g.goal)}</p><p class="note">${g.teach}</p>`;
    open('stage');
  }
  function startStage() { close('stage'); TH.act.beginStage(); refresh(); }
  function askPassTime() {
    const s = st(), g = TH.STAGES[s.stage], miss = TH.act.missing().filter(id => TH.CLUES[id].stage <= s.stage), last = s.stage === 5;
    confirm(`<h2>Let time pass?</h2><p>${miss.length ? `You have <b>not</b> found everything yet: ${miss.map(id => esc(TH.CLUES[id].place)).join('; ')}.` : 'You have found everything there is to find so far.'}</p>${last ? '<p><b>Tomorrow you speak to the people.</b> After that you can look for nothing more.</p>' : miss.length ? '<p>You can still go back to these places at later stops.</p>' : ''}`,
      last ? 'Go to the assembly' : 'Let time pass', () => { close('confirm'); TH.act.nextStage(); });
  }
  function confirm(html, yes, f) { $('confirm-body').innerHTML = html; $('confirm-yes').textContent = yes; $('confirm-yes').onclick = f; open('confirm'); }

  // ----- a clue: do the task, then say what it shows -----
  function showClue(id) {
    const c = TH.CLUES[id]; $('clue-title').textContent = c.icon + ' ' + c.name; $('clue-q').innerHTML = ''; TH.tasks.stop();
    if (st().clues[id]) { $('clue-task').innerHTML = `<p>${esc(c.fact)}</p>`; clueDone(id); open('clue'); return; }
    open('clue'); TH.tasks[id]($('clue-task'), () => question(id));
  }
  function question(id) {
    const c = TH.CLUES[id];
    $('clue-q').innerHTML = `<p><b>What you know:</b> ${esc(c.fact)}</p><h3>${esc(c.question)}</h3>${c.claims.map((x, k) => `<button class="claim" data-c="${k}">${esc(x.t)}</button>`).join('')}<div id="clue-why"></div>`;
    $('clue-q').querySelectorAll('[data-c]').forEach(b => { b.onclick = () => {
      const x = TH.act.answerClue(id, +b.dataset.c), ok = x.fit === 'right'; b.classList.add(ok ? 'yes' : 'no'); b.disabled = true;
      $('clue-why').innerHTML = `<p class="note ${ok ? 'good' : 'bad'}">${ok ? '' : `<b>${x.fit === 'over' ? 'This claims too much.' : 'This misses the point.'}</b> `}${esc(x.why)}</p>`;
      if (ok) { $('clue-q').querySelectorAll('.claim').forEach(z => { z.disabled = true; }); clueDone(id, true); }
      $('clue-why').scrollIntoView({ block: 'nearest' });
    }; });
    $('clue-q').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function clueDone(id, append) {
    const c = TH.CLUES[id], h = `<p><span class="tag ${c.evidence}">${EVID[c.evidence]}</span></p><p>${esc(c.real)}</p><details><summary>Sources</summary><ul class="src">${srcLinks(c.sources)}</ul></details><p><button class="primary" id="clue-ok">Note it down</button></p>`;
    if (append) $('clue-why').insertAdjacentHTML('beforeend', h); else $('clue-q').innerHTML = h;
    $('clue-ok').textContent = append ? 'Note it down' : 'Close'; $('clue-ok').onclick = () => { close('clue'); refresh(); };
  }

  // ----- the assembly -----
  const cards = () => { const s = st(), l = Object.keys(TH.CLUES).filter(id => s.clues[id]).map(id => Object.assign({ id }, TH.CLUES[id])); if (s.omen) l.splice(2, 0, TH.OMEN); return l; };
  const lives = () => { const m = st().assembly.mistakes, k = TH.MISTAKES_ALLOWED; return `<span class="lives">Patience of the people: ${'●'.repeat(Math.max(0, k + 1 - m))}${'○'.repeat(Math.min(k + 1, m))}</span>`; };
  function crowd() {
    const n = st().assembly.i, col = ['#b4432d', '#3f6f9c', '#d7a03f', '#7a8a4a', '#8a5a7a', '#a8674a'];
    const one = (x, y, k, yes) => `<g transform="translate(${x} ${y})"><path d="M-22 74 C-24 40 -17 20 0 18 C17 20 24 40 22 74Z" fill="${yes ? '#2f5d7c' : col[k % 6]}" stroke="#2b2420" stroke-width="2"/><ellipse cx="0" cy="2" rx="12" ry="15" fill="${['#b07850', '#c08a60', '#9c6844'][k % 3]}" stroke="#2b2420" stroke-width="2"/><path d="M-13 0 C-16 -20 16 -20 13 0 C9 -9 -7 -10 -13 0Z" fill="#2a1d17"/>${yes ? '<text x="0" y="56" text-anchor="middle" font-size="24" fill="#fff" font-weight="bold">✓</text>' : ''}</g>`;
    return `<svg viewBox="0 0 720 104" class="crowd" role="img" aria-label="${n} of 6 people convinced"><rect width="720" height="104" rx="12" fill="#f0e4c9"/><path d="M0 86 C180 78 520 94 720 84 L720 104 L0 104Z" fill="#c9b089"/>${[0, 1, 2, 3, 4, 5].map(k => one(80 + k * 112, 26, k, k < n)).join('')}</svg>`;
  }
  function showAssembly(card, msg) {
    const a = st().assembly; if (a.i >= TH.OBJECTIONS.length) { showCargo(); return; }
    const o = TH.act.objection();
    let h = `${crowd()}<div class="row"><b>Objection ${a.i + 1} of ${TH.OBJECTIONS.length}</b><span class="spacer"></span>${lives()}</div><blockquote>“${esc(o.t)}”<cite>${esc(o.who)}</cite></blockquote>`;
    if (!card) h += `<h3>Which evidence answers this?</h3><div class="evid">${cards().map(c => `<button data-card="${c.id}"><span class="ic">${c.icon}</span><b>${esc(c.name)}</b><small>${esc(c.fact)}</small></button>`).join('')}</div>${msg || ''}<p><button id="no-answer">I have no answer to this</button></p>`;
    else h += `<div class="played">${TH.CLUES[card].icon} <b>${esc(TH.CLUES[card].name)}.</b> ${esc(TH.CLUES[card].fact)}</div><h3>How do you put it?</h3>${o.says.map((x, k) => `<button class="claim" data-say="${k}">“${esc(x[1])}”</button>`).join('')}${msg || ''}`;
    $('assembly-body').innerHTML = h; open('assembly'); const B = $('assembly-body');
    const bad = why => `<p class="note bad">${esc(why)}</p>`;
    B.querySelectorAll('[data-card]').forEach(b => { b.onclick = () => { const x = TH.act.playCard(b.dataset.card); if (x.lost) return; showAssembly(x.ok ? b.dataset.card : null, x.ok ? '' : bad(x.why)); }; });
    B.querySelectorAll('[data-say]').forEach(b => { b.onclick = () => { const x = TH.act.say(+b.dataset.say); if (x.lost) return; if (x.ok) showAssembly(null, x.done ? '' : '<p class="note good">Heads are nodding. The next voice comes from the crowd.</p>'); else showAssembly(card, bad(x.why)); }; });
    if ($('no-answer')) $('no-answer').onclick = () => confirm('<h2>No answer?</h2><p>If you cannot answer, the people will not believe you, and they will stay on the island.</p>', 'I have no answer', () => { close('confirm'); TH.act.noAnswer(); });
  }
  function showCargo(msg) {
    $('assembly-body').innerHTML = `${crowd()}<h2 class="st">They believe you</h2><p>“To the ships!” Everybody helps, but there are only about <b>${TH.DAYLIGHT} hours of daylight</b> left. What do you load?</p><div class="cargo">${TH.CARGO.map(c => `<label><input type="checkbox" value="${c.id}"><span class="ic">${c.icon}</span><b>${esc(c.name)}</b><span>${c.h} h</span></label>`).join('')}</div>${msg || ''}<p><button class="primary" id="sail">⛵ Load and sail</button></p>`;
    open('assembly'); $('sail').onclick = () => { const ids = [...$('assembly-body').querySelectorAll('input:checked')].map(x => x.value), x = TH.act.sail(ids); if (!x.ok) showCargo(`<p class="note bad">${esc(x.why)}</p>`); };
  }

  // ----- guide -----
  function renderGuide(sel) {
    const s = st(); if (sel) guideSel = sel;
    const groups = [['tree', 'Trees'], ['crop', 'Crops'], ['wild plant', 'Wild plants'], ['animal', 'Animals'], ['painted', 'Painted, not native'], ['material', 'Materials and trade'], ['object', 'Objects']];
    let list = '';
    groups.forEach(([g, label]) => {
      const items = TH.SPECIES.filter(x => x.group === g); if (!items.length) return;
      list += `<h4>${label}</h4><div class="cards">` + items.map(x => s.found[x.id]
        ? `<button class="card found ${guideSel === x.id ? 'sel' : ''}" data-entry="${x.id}">${esc(x.name)}</button>`
        : `<button class="card unknown" disabled title="Not yet observed">?</button>`).join('') + '</div>';
    });
    const rooms = TH.FRESCOES.map(f => s.frescoes[f.id] ? `<button class="card found room" data-fresco="${f.id}">🖌 ${esc(f.name)}</button>` : `<button class="card unknown" disabled>🖌 ?</button>`).join('');
    $('guide-list').innerHTML = `<p class="muted">The painters of Akrotiri are your guide to the island\u2019s nature. Observe plants and animals (E or I) and visit the painted rooms in the town. Illustrations are drawn for this game in a fresco-like manner; they are not copies of the paintings.</p>${list}<h4>Painted rooms</h4><div class="cards">${rooms}</div>`;
    $('guide-detail').innerHTML = guideSel && s.found[guideSel] ? entryHtml(guideSel) : '<p class="muted">Choose an entry on the left.</p>';
    $('guide-list').querySelectorAll('[data-entry]').forEach(b => b.onclick = () => renderGuide(b.dataset.entry));
    $('guide-list').querySelectorAll('[data-fresco]').forEach(b => b.onclick = () => showFresco([b.dataset.fresco]));
  }
  function entryHtml(id) {
    const x = TH.speciesById(id);
    return `<div class="art">${TH.art(x.art)}</div><h3>${esc(x.name)}</h3><div class="sci"><i>${esc(x.sci)}</i></div>
      <p><span class="tag ${x.reliability}">${REL[x.reliability]}</span>${x.painted ? ' <span class="tag fiction">painted only</span>' : ''}</p>
      <p><b>Evidence:</b> ${esc(x.evidence)}</p><p>${esc(x.learn)}</p><details><summary>Sources</summary><ul class="src">${srcLinks(x.sources)}</ul></details>`;
  }
  function showEntry(id) { open('guide', id); }
  function showFresco(ids) {
    const s = st();
    $('fresco-body').innerHTML = ids.map(id => {
      const f = TH.FRESCOES.find(x => x.id === id); const first = TH.speciesById(f.unlocks[0]);
      return `<div class="fresco"><div class="art">${TH.art(id === 'west' ? 'fisherman' : first.art)}</div><div><h3>${esc(f.name)}</h3><div class="muted">${esc(f.place)}</div><p>${esc(f.text)}</p>
        <p>New in the guide: ${f.unlocks.map(u => `<a href="#" data-entry="${u}">${esc(TH.speciesById(u).name)}</a>`).join(', ')}</p>
        ${id === 'west' ? `<div class="art small">${TH.art('ship')}</div>` : ''}<details><summary>Sources</summary><ul class="src">${srcLinks(f.sources)}</ul></details></div></div>`;
    }).join('') + '<p class="muted">The pictures here are drawn for the game; the text follows the excavator’s description. The originals are in the Museum of Prehistoric Thera and the National Archaeological Museum, Athens.</p>';
    $('fresco-body').querySelectorAll('[data-entry]').forEach(a => a.onclick = e => { e.preventDefault(); showEntry(a.dataset.entry); });
    open('fresco'); refresh();
  }

  // ----- journal and evidence -----
  function renderJournal() {
    const s = st(), items = TH.STAGES.slice(0, s.stage + 1).map(g => {
      const c = g.clue && TH.CLUES[g.clue], has = c && s.clues[g.clue];
      return `<li><b>${esc(g.time)} · ${esc(g.title)}</b><br>${esc(g.text)}${has ? `<br><b>${c.icon} ${esc(c.fact)}</b> <span class="tag ${c.evidence}">${EVID[c.evidence]}</span>` : c ? '<br><i>Not examined yet.</i>' : ''}</li>`; }).join('');
    const notes = Object.keys(TH.NOTES).filter(k => s.notes[k]).map(k => { const n = TH.NOTES[k]; return `<details><summary><b>${esc(n.title)}</b></summary><p>${esc(n.text)}</p><ul class="src">${srcLinks(n.sources)}</ul></details>`; }).join('');
    $('journal-body').innerHTML = `<ol class="signs">${items}</ol><p class="muted">The order of events (earthquake, repairs, departure, thin pumice, return, eruption) comes from the excavations. The exact times between them are the game’s own reconstruction.</p><h3>Notes</h3>${notes}`;
  }
  function renderPack() {
    const l = cards(); $('pack-body').innerHTML = l.length ? l.map(c => `<div class="item"><span class="ic">${c.icon}</span><div><b>${esc(c.name)}</b><br>${esc(c.fact)}</div></div>`).join('') : '<p>You have not noted down any evidence yet. You will need it when you speak to the people.</p>';
  }

  // ----- map -----
  const MAP = { x0: -205, x1: 185, z0: 36, z1: 326 };   // only the town, with the spring and the harbour at its edges
  function renderMap() {
    const cv = $('map-canvas'), c = cv.getContext('2d'), W = cv.width, Hh = cv.height, s = st(), m = W / (MAP.x1 - MAP.x0);   // m = pixels per metre
    const toPx = (x, z) => [(x - MAP.x0) * m, (z - MAP.z0) * m];
    if (!mapImg) {
      mapImg = c.createImageData(W, Hh);
      for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
        const x = MAP.x0 + i / m, z = MAP.z0 + j / m, h = TH.H(x, z), k = (j * W + i) * 4;
        let r, g, b;
        if (h < 0) { const d = Math.min(1, -h / 14); r = 158 - 70 * d; g = 206 - 60 * d; b = 218 - 40 * d; }
        else { const t = Math.min(1, h / 40), q = Math.floor(h / 5); r = 236 - 50 * t; g = 225 - 50 * t; b = 196 - 66 * t; if (q !== Math.floor(TH.H(x + 1 / m, z) / 5) || q !== Math.floor(TH.H(x, z + 1 / m) / 5)) { r -= 34; g -= 36; b -= 38; } }
        mapImg.data[k] = r; mapImg.data[k + 1] = g; mapImg.data[k + 2] = b; mapImg.data[k + 3] = 255;
      }
    }
    c.putImageData(mapImg, 0, 0); c.lineCap = 'round'; c.lineJoin = 'round';
    // paved streets and squares
    c.strokeStyle = c.fillStyle = '#c3bdb2'; const street = (w, ...p) => { c.lineWidth = w * m; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...toPx(...q))); c.stroke(); }, square = (x, z, r) => { c.beginPath(); c.arc(...toPx(x, z), r * m, 0, 7); c.fill(); };
    street(4.6, [-40, 120], [-40, 294]); street(4.8, [-40, 186], [128, 186]); street(3.4, [-20, 230], [24, 186]); square(-20, 230, 12); square(24, 189, 10);
    const box = (b, fill, line, lw) => { const [x, y] = toPx(b.x, b.z), w = b.w * m, d = b.d * m, r = 5; c.beginPath(); c.moveTo(x - w / 2 + r, y - d / 2); c.arcTo(x + w / 2, y - d / 2, x + w / 2, y + d / 2, r); c.arcTo(x + w / 2, y + d / 2, x - w / 2, y + d / 2, r); c.arcTo(x - w / 2, y + d / 2, x - w / 2, y - d / 2, r); c.arcTo(x - w / 2, y - d / 2, x + w / 2, y - d / 2, r); c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = line; c.lineWidth = lw; c.stroke(); };
    TH.BUILDINGS.forEach(b => { if (!b.fresco) box(b, b.name ? '#8a5a3a' : '#bfa98c', b.name ? '#5f3b25' : '#a08870', 1.5); });
    TH.BUILDINGS.forEach(b => { if (b.fresco) box(b, '#1f6f7d', '#ffffff', 4); });
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const label = (txt, x, z, dy, bold) => { c.font = `${bold ? 'bold ' : ''}23px Georgia, serif`; const w = c.measureText(txt).width + 14; let [px, py] = toPx(x, z); px = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, px)); py = Math.max(20, Math.min(Hh - 20, py + (dy || 0))); c.fillStyle = 'rgba(255,252,244,0.93)'; c.fillRect(px - w / 2, py - 14, w, 28); c.fillStyle = bold ? '#134e59' : '#2b2420'; c.fillText(txt, px, py + 1); };
    label('Harbour', 160, 314); c.fillStyle = '#3f93b4'; c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.beginPath(); c.arc(...toPx(TH.SPRING.x, TH.SPRING.z), 11, 0, 7); c.stroke(); c.fill(); label('Spring', TH.SPRING.x, TH.SPRING.z, -36); label('Telchines Street', -40, 134);
    TH.BUILDINGS.forEach(b => {
      if (b.name && !b.fresco) label(b.name, b.x, b.z, b.shed ? b.d / 2 * m + 19 : -b.d / 2 * m - 19);
      if (b.fresco) { const ids = [b.fresco, b.fresco2].filter(Boolean), n = ids.filter(id => s.frescoes[id]).length, [x, y] = toPx(b.x, b.z); label(b.name, b.x, b.z, -b.d / 2 * m - 20, true); c.font = '26px "Segoe UI Emoji", Georgia, serif'; c.fillStyle = '#ffffff'; c.fillText(n === ids.length ? '✓' : '🖌', x, y + 1); }
    });
    { const g = TH.STAGES[s.stage], q = TH.world.GOALS[g.clue || 'assembly'], [gx, gy] = toPx(q.x, q.z); for (const [col, w] of [['#ffffff', 9], ['#b4432d', 5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(gx, gy, 20, 0, 7); c.stroke(); } }
    let [px, py] = toPx(s.player.x, s.player.z); const off = px < 0 || py < 0 || px > W || py > Hh; px = Math.max(22, Math.min(W - 22, px)); py = Math.max(22, Math.min(Hh - 22, py));   // outside the town: the arrow waits at the edge
    c.save(); c.translate(px, py); c.rotate(-s.player.yaw); c.fillStyle = '#b4432d'; c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -20); c.lineTo(13, 15); c.lineTo(0, 7); c.lineTo(-13, 15); c.closePath(); c.stroke(); c.fill(); c.restore();
    const seen = Object.keys(s.frescoes).length;
    $('map-note').innerHTML = `<span class="key"><i class="k-you">▲</i> you${off ? ' (outside the town; the arrow is at the nearest edge)' : ''}</span><span class="key"><i class="k-task"></i> your task</span><span class="key"><i class="k-room"></i> house with wall paintings: 🖌 not seen yet, ✓ seen (${seen} of ${TH.FRESCOES.length} painted rooms)</span><br>North is up. Contours every 5 m. The map is a reconstruction drawn for the game: the town plan, the harbour and the spring are invented.`;
  }

  // ----- decisions (F1) -----
  function renderAdvice() {
    const s = st(), g = TH.STAGES[s.stage], miss = TH.act.missing().filter(id => TH.CLUES[id].stage <= s.stage), o = [];
    if (s.stage === 6) o.push(['Speak to the people', 'Walk into the square by the West House and press E.', 'The ships are ready today.', miss.length ? `You have no evidence from: ${miss.map(id => TH.CLUES[id].place).join('; ')}. Somebody will ask.` : 'You need the right evidence and the right words.']);
    else {
      if (miss.length) o.push(['Look for evidence', 'Still to examine: ' + miss.map(id => TH.CLUES[id].place).join('; ') + '.', 'People believe what you can show them.', s.stage === 5 ? 'This is the last chance.' : 'None: time stands still until you press R.']);
      o.push(['Let time pass (R)', s.stage === 5 ? 'Go to the assembly tomorrow morning.' : 'Go on to the next stop.', 'New signs may appear.', miss.length ? 'You have not found everything here.' : 'The time between the stops is getting shorter.']);
      if (Object.keys(s.frescoes).length < TH.FRESCOES.length) o.push(['Visit the painted rooms', 'Press E at the doors of the named houses.', 'You see what the people of Akrotiri loved, and what they had to leave behind.', 'It is not evidence.']);
    }
    $('advice-body').innerHTML = o.map(x => `<div class="opt"><b>${esc(x[0])}</b><p>${esc(x[1])}</p><div class="pc"><span>➕ ${esc(x[2])}</span><span>➖ ${esc(x[3])}</span></div></div>`).join('');
  }

  // ----- settings -----
  function renderSettings() {
    const c = st().controls, s = st();
    $('settings-body').innerHTML = `<label class="row"><input type="checkbox" id="set-free" ${c.freeMouse ? 'checked' : ''}> Free mouse (turn by moving the cursor towards the edge)</label>
      <label class="row">Sensitivity <input type="range" id="set-sens" min="0.3" max="2.5" step="0.1" value="${c.sensitivity}"></label>
      <label class="row">Calm zone in the middle <input type="range" id="set-dz" min="0.1" max="0.5" step="0.02" value="${c.deadzone}"></label>
      <label class="row"><input type="checkbox" id="set-inv" ${c.invertY ? 'checked' : ''}> Invert up and down</label>
      <label class="row"><input type="checkbox" id="set-snd" ${s.sound ? 'checked' : ''}> Sound</label>
      <label class="row">Volume <input type="range" id="set-vol" min="0" max="1" step="0.05" value="${s.volume}"></label>`;
    const on = (id, f) => { $(id).oninput = $(id).onchange = () => { f($(id)); TH.audio.applySettings(); TH.state.save(); }; };
    on('set-free', e => { c.freeMouse = e.checked; }); on('set-sens', e => { c.sensitivity = +e.value; }); on('set-dz', e => { c.deadzone = +e.value; });
    on('set-inv', e => { c.invertY = e.checked; }); on('set-snd', e => { s.sound = e.checked; }); on('set-vol', e => { s.volume = +e.value; });
  }
  function toggleSound() { const s = st(); s.sound = !s.sound; TH.audio.start(); TH.audio.applySettings(); TH.state.save(); toast(s.sound ? '🔊 Sound on' : '🔇 Sound off'); }

  // ----- intro, new game, ending -----
  function renderIntro() { const s = st(); $('intro-start').textContent = s && s.arrived ? 'Continue' : 'Start'; }
  function requestNewGame() { confirm('<h2>New game?</h2><p>The current game will be lost.</p>', 'New game', restart); }
  function restart() { TH.state.clear(); TH.state.set(TH.state.createInitial()); TH.state.save(); location.reload(); }

  // ----- endings: what happened in the game, what really happened, then and now -----
  function showEnd(page) {
    const s = st(), miss = TH.act.missing(), p = page || 0, how = s.over.how;
    const T = {
      sailed: ['You left in time', 'The last ship leaves the harbour before dark. Behind you the town lies empty: its jars are full, its beds stand in the open, and swallows still fly on its painted walls. In the evening a column of ash rises over the island, higher than any mountain.'],
      stayed: ['The people stayed', s.over.reason === 'missing' ? 'You had no answer. One by one the people went home. In the evening the light went out, and the pumice began to fall. Nobody who had stayed survived.' : 'You had evidence, but you used it badly. The people stopped listening and went home. In the evening the light went out, and the pumice began to fall. Nobody who had stayed survived.'],
      late: ['Too late', 'They believed you, but the loading took too long. When the light faded, the ships were still at the beach, heavy with things that nobody needed. Then the pumice began to fall. Nobody got away.']
    }[how];
    let h = '';
    if (p === 0) {
      h = `<h1>${T[0]}</h1><p>${T[1]}</p>`;
      if (how === 'stayed' && miss.length) h += `<p class="note bad"><b>Evidence you did not have:</b> ${miss.map(id => `${TH.CLUES[id].icon} ${esc(TH.CLUES[id].name)}`).join(', ')}.</p>`;
      if (how === 'stayed' && !miss.length) h += '<p class="note">You had all the evidence. Think about the strength of your words: say no less than you know, and no more.</p>';
      h += `<div class="row">${how === 'stayed' && miss.length ? `<button id="end-back">↩ Go back to “${esc(TH.STAGES[Math.min(...miss.map(id => TH.CLUES[id].stage))].title)}”</button>` : how !== 'sailed' ? '<button id="end-again">↩ Speak to the assembly again</button>' : ''}<span class="spacer"></span><button class="primary" id="end-next">What really happened? →</button></div>`;
    } else if (p === 1) {
      h = `<h2>What really happened</h2><div class="two"><p><b>The evidence suggests that the people of Akrotiri left the town in time.</b> No bodies of victims have been reported from the part of the town excavated so far, and very little jewellery has been found. Beds stood piled up in the open, ready to be taken away. The assembly, the speeches and the people in this game are invented.</p>
        <p><b>We do not know how many of them reached safety.</b> The photographs show an abandoned town. They do not show where its people went.</p>
        <p><b>The eruption.</b> It began with small explosions some days to weeks before the main phase. Then a tall column of pumice and ash rose. After some hours sea water reached the vent, the explosions became more violent, hot flows ran down the slopes, and the middle of the volcano collapsed.</p>
        <p><b>Would the signs be enough today?</b> Not always. The U.S. Geological Survey says that warning signs can last for weeks, months or even years, and that they can also stop without an eruption. That is why “may” and “probably” are honest words, and why people sometimes have to leave before anyone is certain.</p></div>
        <details><summary>Sources</summary><ul class="src">${srcLinks(['doumas2016', 'eos', 'manning2022', 'karstens2023', 'usgsFaq'])}</ul></details>
        <div class="row"><button id="end-prev">← Back</button><span class="spacer"></span><button class="primary" id="end-next">Then and now →</button></div>`;
    } else {
      const k = Object.keys(TH.PHOTOS)[p - 2], ph = TH.PHOTOS[k], more = p - 2 < Object.keys(TH.PHOTOS).length - 1;
      const pic = ph.shot ? `<div class="tn ${k}"><img src="${ph.file}" alt="${esc(ph.cap)}"><div class="over" style="width:50%"><img src="${TH.world.snapshot(ph.shot)}" alt="The same place in the game"></div><i class="bar2" style="left:50%"></i><span class="l">in the game</span><span class="r">today</span></div><input type="range" id="tn" min="0" max="100" value="50" aria-label="Compare the game with the photograph">` : `<div class="tn ${k}"><img src="${ph.file}" alt="${esc(ph.cap)}"></div>`;
      h = `<h2>${ph.shot ? 'You stood here: ' : ''}${esc(ph.title)}</h2>${pic}<p>${esc(ph.cap)} <a href="${ph.url}" target="_blank" rel="noopener">${esc(ph.credit)}</a></p><div class="row"><button id="end-prev">← Back</button><span class="spacer"></span>${more ? '<button class="primary" id="end-next">Next →</button>' : '<button id="end-new">New game</button><a class="btn primary" href="../index.html">All Pandanus games</a>'}</div>`;
    }
    $('end-body').innerHTML = h; open('end'); $('end').querySelector('.panel').scrollTop = 0;
    const on = (id, f) => { if ($(id)) $(id).onclick = f; };
    on('end-next', () => showEnd(p + 1)); on('end-prev', () => showEnd(p - 1)); on('end-new', restart);
    on('end-back', () => { close('end'); TH.act.returnTo(Math.min(...miss.map(id => TH.CLUES[id].stage))); }); on('end-again', () => { close('end'); TH.act.returnTo(6); });
    if ($('tn')) $('tn').oninput = e => { const v = e.target.value + '%'; const b = $('end-body'); b.querySelector('.over').style.width = v; b.querySelector('.bar2').style.left = v; };
    if ($('tn')) { const fit = () => { const b = $('end-body').querySelector('.tn'); if (b && b.querySelector('.over')) b.querySelector('.over img').style.width = b.clientWidth + 'px'; }; fit(); $('end-body').querySelector('.tn > img').onload = fit; }
  }
  function whereAmI() {
    const s = st(); let best = null, bd = 1e9;
    TH.BUILDINGS.filter(b => b.name).forEach(b => { const d = Math.hypot(b.x - s.player.x, b.z - s.player.z); if (d < bd) { bd = d; best = b.name; } });
    const sd = Math.hypot(TH.SPRING.x - s.player.x, TH.SPRING.z - s.player.z); if (sd < bd) { bd = sd; best = 'the spring'; }
    toast(`📍 ${Math.round(bd)} m from ${best}. Height ${Math.max(0, Math.round(TH.H(s.player.x, s.player.z)))} m above the sea.`);
  }
  function toggleHud() { hudHidden = !hudHidden; document.body.classList.toggle('clear-view', hudHidden); }

  function init() {
    document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => close(b.dataset.close));
    document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'advice') open('advice'); else if (a === 'help') open('help'); else if (a === 'sound') toggleSound(); else if (a === 'settings') open('settings');
      else if (a === 'guide') open('guide'); else if (a === 'journal') open('journal'); else if (a === 'pack') open('pack'); else if (a === 'time') TH.act.passTime();
    });
    $('intro-start').onclick = () => { close('intro'); TH.audio.start(); TH.audio.applySettings(); if (!st().arrived) showStage(); };
    $('stage-go').onclick = startStage;
  }
  return { MAP, init, open, close, escape, openModalId, toast, refresh, showEntry, showFresco, showStage, startStage, askPassTime, showClue, showAssembly, requestNewGame, showEnd, whereAmI, toggleHud, renderGuide };
})();
