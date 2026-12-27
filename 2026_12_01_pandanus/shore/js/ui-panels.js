/* ============================================================================
   js/ui-panels.js — Journal, field guide, island map, settings and custom pictures, F1 advisor, day-one goals
   (part of the interface; ui.js creates it and passes the shared helpers in K)
   ============================================================================ */
window.PS = window.PS || {};
PS.uiParts = PS.uiParts || {};

PS.uiParts.panels = function (K) {
  const V = K.V;   // panel state shared with ui.js (open tabs, filters, active pile)
  const { esc, ic, snd, showToast } = K;

  function renderJournal() {
    const j = PS.state.getJournal(), plants = Object.values(PS.DATA.PLANTS), fauna = Object.values(PS.DATA.FAUNA);
    const seenP = plants.filter(p => j.plants[p.id] || PS.state.getBotanyStage(p.id) >= 1).length, mastered = PS.state.getMasteredCount();
    const seenF = fauna.filter(f => j.fauna[f.id]).length;
    const bar = (n, max, col) => `<div class="v-track" style="height:7px;"><div class="v-fill" style="width:${Math.round(n / max * 100)}%;background:${col}"></div></div>`;
    let html = `<div class="journal-head"><div><div class="v-lbl"><span>Plants found</span><span>${seenP}/${plants.length}</span></div>${bar(seenP, plants.length, '#56b9ec')}</div>
      <div><div class="v-lbl"><span>Plants mastered</span><span>${mastered}/${plants.length}</span></div>${bar(mastered, plants.length, '#68c980')}</div>
      <div><div class="v-lbl"><span>Animals met</span><span>${seenF}/${fauna.length}</span></div>${bar(seenF, fauna.length, '#ebba62')}</div></div>
      <h3 class="col-title">🌿 Herbarium</h3><div class="journal-grid">`;
    plants.forEach(p => {
      const e = j.plants[p.id], st = PS.state.getBotanyStage(p.id), found = !!e || st >= 1;
      const name = st >= 2 ? p.name : (found ? p.unknownName : '???');
      const lines = [];
      if (st >= 2) lines.push(`<i>${p.scientific}</i>${p.cz ? '<br>' + p.cz : ''}`, `⭐ ${PS.state.SPECIES_LEVELS[PS.state.getSpeciesLevel(p.id)].n}`);
      if (e && e.seen != null) lines.push(`Found day ${e.seen}`);
      if (e && e.mastered != null) lines.push(`Identified day ${e.mastered}`);
      if (e && e.grown) lines.push(`Own harvests ×${e.grown}`);
      if (e && e.harvested) lines.push(`Harvested ×${e.harvested}`);
      if (!found) lines.push(`Grows in: ${p.biome}`);
      html += `<div class="j-tile ${found ? '' : 'j-unknown'} ${st >= 2 ? 'j-mastered' : ''}">${PS.icons.html(p.id, 44, { unknown: found && st === 0 })}<div class="j-name">${esc(name)}</div><div class="j-meta">${lines.join('<br>')}</div><div class="j-stars">${'★'.repeat(PS.state.getSpeciesLevel(p.id))}${'☆'.repeat(5 - PS.state.getSpeciesLevel(p.id))}</div></div>`;
    });
    html += `</div><h3 class="col-title" style="margin-top:12px;">🐾 Wildlife</h3><div class="journal-grid">`;
    fauna.forEach(f => {
      const e = j.fauna[f.id], lines = [];
      if (e && e.seen != null) lines.push(`Met day ${e.seen}`);
      if (e && e.caught) lines.push(`${f.petOnly ? 'Befriended' : 'Caught'} ×${e.caught}`);
      if (!e) lines.push(`Lives in: ${f.biome}`);
      html += `<div class="j-tile ${e ? '' : 'j-unknown'}">${PS.icons.html('fauna_' + f.id, 44)}<div class="j-name">${e ? esc(f.name) : '???'}</div><div class="j-meta">${lines.join('<br>')}</div></div>`;
    });
    return html + `</div>`;
  }

  function renderGuideModal() {
    const tabs = `<div class="tab-bar"><button class="btn btn-sm ${V.guideTab === 'guide' ? 'btn-active' : ''}" onclick="PS.ui.setGuideTab('guide')">📖 Field Guide</button><button class="btn btn-sm ${V.guideTab === 'journal' ? 'btn-active' : ''}" onclick="PS.ui.setGuideTab('journal')">📔 Discovery Journal (J)</button><button class="btn btn-sm ${V.guideTab === 'words' ? 'btn-active' : ''}" onclick="PS.ui.setGuideTab('words')">📒 Field Notebook${PS.notebook.dueCount() ? ` (${PS.notebook.dueCount()})` : ''}</button>${PS.story.hasDiary() ? `<button class="btn btn-sm ${V.guideTab === 'diary' ? 'btn-active' : ''}" onclick="PS.ui.setGuideTab('diary')">📜 Diary (${PS.story.pagesDone()}/${PS.story.PAGES.length})</button>` : ''}</div>`;
    if (V.guideTab === 'journal') { document.getElementById('guideBody').innerHTML = tabs + renderJournal(); return; }
    if (V.guideTab === 'words') { document.getElementById('guideBody').innerHTML = tabs + PS.notebook.renderTab(); return; }
    if (V.guideTab === 'diary') { const el = document.getElementById('guideBody'), sc = el.scrollTop; el.innerHTML = tabs + PS.story.renderDiary(); el.scrollTop = sc; return; }
    let html = tabs + `<p class="card-desc" style="margin-bottom:10px;">Botanical Progress: <strong>${PS.state.getMasteredCount()} / ${Object.keys(PS.DATA.PLANTS).length} Mastered</strong> • <strong>${PS.state.getObservedCount()} Observed</strong>. Aim at a plant and press <strong>I</strong>: field observation, then the identification key. Experience grows as you harvest, plant and grow each species.</p><div class="card-grid" style="margin-bottom:14px;">`;
    Object.values(PS.DATA.PLANTS).forEach(p => {
      const st = PS.state.getBotanyStage(p.id), borderCol = st === 2 ? 'var(--leaf)' : (st === 1 ? 'var(--gold)' : 'rgba(60,70,60,0.25)');
      html += `<div class="card" style="border-left:3px solid ${borderCol}"><div><div class="card-title"><span class="ic-name">${PS.icons.html(p.id, 30, { unknown: st === 0 })} ${st === 2 ? p.name : (st === 1 ? '🔍 ' + p.unknownName : p.unknownName)}</span><span class="tag">${st === 2 ? '⭐ ' + PS.state.SPECIES_LEVELS[PS.state.getSpeciesLevel(p.id)].n : p.biome}</span></div>
        ${st === 2 ? `<div style="font-size:0.72rem;color:var(--text-dim, #555);margin-bottom:4px;"><i>${p.scientific}</i>${p.cz ? ', ' + p.cz : ''} • ${p.lifecycle}</div>` : ''}
        ${st === 2 ? `<div onclick="PS.ui.inspectTargetInSight('${p.id}')" title="Open the botanical card" style="cursor:pointer">${PS.photos.figure(p.id, false)}</div>` : ''}
        <div class="card-desc">${st === 2 ? p.desc + '<br><strong>Prep:</strong> ' + p.prepRule : (st === 1 ? '<strong>Stage 1 Notes:</strong> ' + p.stage1Notes : 'Visual clue: ' + p.clue)}</div></div>
        ${st === 2 ? `<div class="row"><span class="tag">${p.kcal}kcal</span><span class="tag">VitC:${p.vitC}</span><span class="tag">${p.growDays}d</span>${p.toxicRaw ? '<span class="tag tag-warn">Cook first</span>' : ''}${p.nFix ? '<span class="tag tag-good">+Nitrogen</span>' : ''}</div>`
          : `<span class="tag ${st === 1 ? 'tag-gold' : ''}">${st === 1 ? 'Observed: run the identification key [I]' : 'Undiscovered (' + p.biome + ')'}</span>`}</div>`;
    });
    html += `</div><h3 style="color:var(--gold);margin-bottom:8px;">🐾 Island Fauna (${Object.keys(PS.DATA.FAUNA).length} Species)</h3><div class="card-grid">` + Object.values(PS.DATA.FAUNA).map(f =>
      `<div class="card" style="border-left:3px solid ${f.petOnly ? 'var(--water)' : 'var(--coral)'}"><div class="card-title"><span class="ic-name">${PS.icons.html('fauna_' + f.id, 30)} ${f.name}</span><span class="tag">${f.biome} • ${f.diurnal}</span></div><div class="card-desc">${f.desc}</div></div>`
    ).join('') + `</div>`;
    document.getElementById('guideBody').innerHTML = html;
    PS.photos.hydrate(document.getElementById('guideBody'));
  }

  function drawIslandMap() {
    const s = PS.state.get(), c = document.getElementById('mapCanvas'), ctx = c.getContext('2d'), w = c.width, h = c.height;
    const both = !!(s.level2 && s.level2.map && PS.story.unlocked('island')) || PS.world.isOnIsland2(s.player.x, s.player.z);   // the settlers' map shows both islands
    const img = ctx.createImageData(w, h), scale = both ? 800 : 140 * PS.world.WS, mcx = both ? 168 : 0, mcz = both ? -145 : 0;
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const wx = mcx + ((px / w) - 0.5) * scale, wz = mcz + ((py / h) - 0.5) * scale;
        const th = PS.world.getTerrainHeight(wx, wz), b = PS.world.getBiomeAt(wx, wz);
        let r = 16, g = 86, bl = 114;
        if (th < -0.5) { r = 13; g = 66; bl = 94; } else if (th < 0.32) { r = 34; g = 136; bl = 164; }
        else if (th > 22) { r = 78; g = 70; bl = 66; } else if (b === 'ridge') { r = 98; g = 102; bl = 96; } else if (b === 'beach') { r = 228; g = 208; bl = 156; }
        else if (b === 'stream') { r = 70; g = 130; bl = 78; } else if (b === 'clearing') { r = 108; g = 164; bl = 74; }
        else { r = 50; g = 102; bl = 52; }
        const idx = (py * w + px) * 4;
        img.data[idx] = r; img.data[idx + 1] = g; img.data[idx + 2] = bl; img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // The map fills in as you explore: unexplored ground stays blank parchment (the settlers' map shows everything).
    const seenAll = !!(s.level2 && s.level2.map && PS.story.unlocked('island')), ex = new Float32Array(w * h);
    const fog = document.createElement('canvas'); fog.width = w; fog.height = h;
    const fctx = fog.getContext('2d'), fimg = fctx.createImageData(w, h);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const wx = mcx + ((px / w) - 0.5) * scale, wz = mcz + ((py / h) - 0.5) * scale, i = py * w + px;
      const e = seenAll ? 1 : Math.min(1, PS.world.exploredAt(wx, wz) * 1.6); ex[i] = e;
      const n = ((px * 7 + py * 13) % 11) - 5;   // faint paper grain
      fimg.data[i * 4] = 236 + n; fimg.data[i * 4 + 1] = 227 + n; fimg.data[i * 4 + 2] = 204 + n; fimg.data[i * 4 + 3] = Math.round((1 - e) * 255);
    }
    fctx.putImageData(fimg, 0, 0);
    const seen = (wx, wz) => { const [mx, my] = toMap(wx, wz), qx = Math.round(mx), qy = Math.round(my); return qx >= 0 && qy >= 0 && qx < w && qy < h && ex[qy * w + qx] > 0.5; };
    const toMap = (wx, wz) => [(((wx - mcx) / scale) + 0.5) * w, (((wz - mcz) / scale) + 0.5) * h];
    ctx.strokeStyle = '#58c8f0'; ctx.lineCap = 'round';
    for (let z = PS.world.STREAM_Z0; z < PS.world.STREAM_ZEND; z += 6) {   // line width follows the real channel width
      if (PS.world.getTerrainHeight(PS.world.getStreamCenterX(z + 6), z + 6) < PS.world.getSeaLevel()) break;
      const [ax, ay] = toMap(PS.world.getStreamCenterX(z), z), [bx, by] = toMap(PS.world.getStreamCenterX(z + 6), z + 6);
      ctx.lineWidth = Math.max(3, PS.world.getStreamHalfWidth(z) * 2 * w / scale); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
    PS.world.getFords().forEach(f => { const [mx, my] = toMap(f.x, f.z); ctx.fillStyle = '#7a6a52'; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(mx + k * 4, my, 2.2, 0, 7); ctx.fill(); } ctx.fillStyle = '#2a2118'; ctx.font = 'bold 10px sans-serif'; ctx.fillText('ford', mx + 8, my + 3); });
    ctx.lineWidth = 3; ctx.beginPath();
    PS.world.getBrookPath().forEach((p, i) => { const [mx, my] = toMap(p.x, p.z); if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my); });
    ctx.stroke();
    ctx.fillStyle = '#58c8f0'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    PS.world.getBrookFalls().forEach(f => { const [mx, my] = toMap(f.x, f.z); ctx.beginPath(); ctx.arc(mx, my, f.pool ? 6 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });

    ctx.drawImage(fog, 0, 0);
    PS.world.getWorldPlantDots().forEach(dot => {
      if (!seen(dot.x, dot.z)) return;
      const [mx, my] = toMap(dot.x, dot.z), st = PS.state.getBotanyStage(dot.id);
      ctx.fillStyle = st === 2 ? '#7cf294' : (st === 1 ? '#ebba62' : 'rgba(255,255,255,0.52)');
      ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, Math.PI * 2); ctx.fill();
    });
    (s.piles || []).forEach(p => {
      const [mx, my] = toMap(p.x, p.z);
      ctx.fillStyle = '#c9a66b'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(mx - 6, my + 4); ctx.lineTo(mx, my - 5); ctx.lineTo(mx + 6, my + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    s.built.forEach(b => {
      const [mx, my] = toMap(b.x, b.z);
      ctx.fillStyle = '#ffae42'; ctx.fillRect(mx - 4, my - 4, 8, 8); ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.strokeRect(mx - 4, my - 4, 8, 8);
    });
    ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.textAlign = 'center';
    PS.world.VENTS.forEach(v => { if (!seen(v.x, v.z)) return; const [mx, my] = toMap(v.x, v.z); ctx.fillStyle = '#ff7a2a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mx, my, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
    const WS = PS.world.WS;
    [['Sunny Ridge', -25 * WS, -25 * WS], ['Tropical Forest', -2 * WS, -15 * WS], ['Homestead Clearing', 20 * WS, 6 * WS], ['Freshwater Stream', -14 * WS, 18 * WS], ['Sandy Beach', 15 * WS, 43 * WS], ['Coral Reef', 46 * WS, 34 * WS], ['Dormant Volcano', PS.world.VOLC.x, PS.world.VOLC.z + 30], ['Obsidian', PS.world.VOLC.x + 62, PS.world.VOLC.z - 4]].concat(both ? [['Spice Garden Island', PS.world.I2.x, PS.world.I2.z + 60]] : []).forEach(([t, wx, wz]) => {
      if (!seen(wx, wz)) return; const [mx, my] = toMap(wx, wz); ctx.fillText(t, mx, my);
    });
    const [px, py] = toMap(s.player.x, s.player.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(-s.player.yaw);
    ctx.fillStyle = '#ffeb70'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
  }

  /** On request when you are lost: where you are, and which way and how far to camp, fresh water and the sea, said relative to where you look. */
  function whereAmI() {
    const s = PS.state.get(), W = PS.world, p = s.player, WS = W.WS;
    const f = [-Math.sin(p.yaw), -Math.cos(p.yaw)], r = [Math.cos(p.yaw), -Math.sin(p.yaw)];
    const compass = (dx, dz) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360) / 45) % 8];
    const way = (x, z) => {
      const dx = x - p.x, dz = z - p.z, a = Math.atan2(dx * r[0] + dz * r[1], dx * f[0] + dz * f[1]) * 180 / Math.PI, A = Math.abs(a), side = a > 0 ? 'right' : 'left';
      const rel = A < 25 ? 'straight ahead' : A < 70 ? `ahead to your ${side}` : A < 115 ? `to your ${side}` : A < 155 ? `behind you to the ${side}` : 'behind you';
      return `${Math.round(Math.hypot(dx, dz))} m ${rel} (${compass(dx, dz)})`;
    };
    const near = list => list.reduce((b, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d < b.d ? { q, d } : b; }, { q: null, d: Infinity });
    const regions = [['Sunny Ridge', -25 * WS, -25 * WS], ['Tropical Forest', -2 * WS, -15 * WS], ['Homestead Clearing', 20 * WS, 6 * WS], ['Freshwater Stream', -14 * WS, 18 * WS], ['Sandy Beach', 15 * WS, 43 * WS], ['Coral Reef', 46 * WS, 34 * WS], ['Dormant Volcano', W.VOLC.x, W.VOLC.z]].map(([n, x, z]) => ({ n, x, z }));
    const lines = [];
    if (W.isOnIsland2(p.x, p.z)) lines.push('You are on the neighbouring island.');
    else { const rg = near(regions).q; lines.push(`You are ${near(regions).d < 30 ? 'in' : 'nearest to'} the ${rg.n}, on the ${compass(p.x, p.z)} side of the island.`); }
    const camp = near(s.built.filter(b => b.type === 'shelter' || b.type === 'campfire'));
    lines.push(camp.q ? `🏕️ Camp (${camp.q.type === 'shelter' ? ((camp.q.tier || 1) >= 2 ? 'hut' : 'lean-to') : 'campfire'}): ${way(camp.q.x, camp.q.z)}.` : '🏕️ You have no camp yet: no shelter or campfire.');
    const water = [];
    for (let z = W.STREAM_Z0; z < W.STREAM_Z1; z += 4) { const x = W.getStreamCenterX(z); if (W.getTerrainHeight(x, z) > W.getSeaLevel()) water.push({ x, z }); }
    W.getBrookPath().forEach(q => water.push(q));
    const wn = near(water); if (wn.q) lines.push(`💧 Fresh water (the stream or the brook): ${way(wn.q.x, wn.q.z)}.`);
    let sea = null;
    for (let d = 4; d <= 260 && !sea; d += 4) for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (W.getTerrainHeight(x, z) < W.getSeaLevel()) { sea = { x, z }; break; }
    }
    if (sea) lines.push(`🌊 The sea: ${way(sea.x, sea.z)}.`);
    lines.push('Tip: downhill leads to the stream or the shore; the beach goes all the way round. The map (M) shows only what you have explored.');
    PS.ui.setMiniLog('📍 ' + lines.join(' '));
    return lines;
  }

  function renderSettingsModal() {
    const s = PS.state.get(), cfg = s.controls;
    document.getElementById('settingsBody').innerHTML = `
      <div class="card" style="margin-bottom:10px;"><div class="card-title">🖱️ Camera, steering &amp; safety</div>
        <div class="row" style="margin:4px 0 8px;">
          <label style="font-size:0.79rem;display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" ${cfg.freeMouse ? 'checked' : ''} onchange="PS.state.get().controls.freeMouse=this.checked;PS.state.saveGame();"> Enable Free-Mouse Steering (unchecked = click-drag or P Pointer Lock)</label>
          <label style="font-size:0.79rem;display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" ${cfg.invertY ? 'checked' : ''} onchange="PS.state.get().controls.invertY=this.checked;PS.state.saveGame();"> Invert Y-Axis</label>
          <label style="font-size:0.79rem;display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" ${s.autoPauseDanger ? 'checked' : ''} onchange="PS.state.get().autoPauseDanger=this.checked;PS.state.saveGame();"> Auto-Pause Fast-Forward on Danger</label>
          <label style="font-size:0.79rem;display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" ${s.showAdvisor ? 'checked' : ''} onchange="PS.state.get().showAdvisor=this.checked;PS.state.saveGame();PS.ui.updateHUD();"> Show Survival Advisor Hints</label>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;">
          <label style="font-size:0.77rem;display:flex;flex-direction:column;gap:4px;"><span>Sensitivity: <strong id="lblSens">${cfg.sensitivity.toFixed(2)}×</strong></span><input type="range" min="0.3" max="2.5" step="0.05" value="${cfg.sensitivity}" oninput="PS.state.get().controls.sensitivity=parseFloat(this.value);document.getElementById('lblSens').textContent=parseFloat(this.value).toFixed(2)+'×';PS.state.saveGame();"></label>
          <label style="font-size:0.77rem;display:flex;flex-direction:column;gap:4px;"><span>Smoothness: <strong id="lblSmooth">${Math.round(cfg.smoothness * 100)}%</strong></span><input type="range" min="0.1" max="0.95" step="0.05" value="${cfg.smoothness}" oninput="PS.state.get().controls.smoothness=parseFloat(this.value);document.getElementById('lblSmooth').textContent=Math.round(parseFloat(this.value)*100)+'%';PS.state.saveGame();"></label>
          <label style="font-size:0.77rem;display:flex;flex-direction:column;gap:4px;"><span>Center Deadzone: <strong id="lblDz">${Math.round((cfg.deadzone || 0.28) * 100)}%</strong></span><input type="range" min="0.10" max="0.60" step="0.02" value="${cfg.deadzone || 0.28}" oninput="PS.state.get().controls.deadzone=parseFloat(this.value);document.getElementById('lblDz').textContent=Math.round(parseFloat(this.value)*100)+'%';PS.state.saveGame();"></label>
        </div></div>
      ${(() => { const G = PS.world.getGraphics(), cur = G.auto ? 'auto' : G.level, b = (v, l) => `<button class="btn btn-sm ${cur === v ? 'btn-active' : ''}" onclick="PS.world.setGraphics('${v}');PS.ui.openModal('settingsModal')">${l}</button>`;
        return `<div class="card" style="margin-bottom:10px;"><div class="card-title"><span>🖥️ Graphics quality</span><span class="tag">now: ${G.label} • ${G.fps} fps</span></div>
        <div class="row" style="margin:4px 0 6px;">${b('auto', 'Auto')}${b('low', 'Low')}${b('medium', 'Medium')}${b('high', 'High')}</div>
        <div class="card-desc"><strong>High:</strong> sharp image on fine screens, detailed leaf shadows, full water (wind ripples, rain rings), far view. <strong>Medium:</strong> normal resolution, softer shadows, simpler ripples. <strong>Low:</strong> for slower computers: lower resolution, no shadows, simple water, shorter view. <strong>Auto</strong> starts at High and steps down while the game runs below 28 frames per second. Remembered in this browser.</div></div>`; })()}
      <div class="card" style="margin-bottom:10px;"><div class="card-title">🔊 Sound effects &amp; ambience</div>
        <div class="row" style="margin:4px 0;">
          <label style="font-size:0.79rem;display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" ${PS.audio.isPreferred() ? 'checked' : ''} onchange="PS.audio.setEnabled(this.checked)"> Play action sounds (clicks, eating, drinking, dropping, crafting, warnings) and island ambience</label>
          <label style="font-size:0.77rem;display:flex;flex-direction:column;gap:4px;min-width:200px;"><span>Volume: <strong id="lblVol">${Math.round(PS.audio.getVolume() * 100)}%</strong></span><input type="range" min="0" max="1" step="0.05" value="${PS.audio.getVolume()}" oninput="PS.audio.setVolume(parseFloat(this.value));document.getElementById('lblVol').textContent=Math.round(parseFloat(this.value)*100)+'%';" onchange="PS.audio.play('collect')"></label>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:6px;">
          ${[['sfx', 'Actions &amp; interface', "PS.audio.play('collect')"], ['amb', 'Ambience (surf, rain, fire, mosquitoes)', ''], ['animal', 'Animals', "PS.audio.faunaSound('crab')"]].map(([k, l, test]) =>
            `<label style="font-size:0.77rem;display:flex;flex-direction:column;gap:4px;"><span>${l}: <strong id="lblBus_${k}">${Math.round(PS.audio.getBusVolume(k) * 100)}%</strong></span><input type="range" min="0" max="1" step="0.05" value="${PS.audio.getBusVolume(k)}" oninput="PS.audio.setBusVolume('${k}',parseFloat(this.value));document.getElementById('lblBus_${k}').textContent=Math.round(parseFloat(this.value)*100)+'%';" onchange="${test}"></label>`).join('')}
        </div></div>
      <div class="card" style="margin-bottom:10px;"><div class="card-title">🗂️ Save slots</div>
        <div class="card-desc" style="margin-bottom:6px;">Three separate islands. Switching saves the current game first; an empty slot starts a new island.</div>
        <div class="slot-grid">${Array.from({ length: PS.state.SLOT_COUNT }, (_, i) => {
          const n = i + 1, info = PS.state.getSlotInfo(n), act = n === PS.state.getActiveSlot();
          return `<div class="slot-card ${act ? 'slot-active' : ''}"><div class="card-title"><span>Slot ${n}</span>${act ? '<span class="tag tag-good">Playing</span>' : ''}</div>
            <div class="card-desc">${info ? `<strong>${info.name}</strong><br>Day ${info.day} • ${info.difficulty.toUpperCase()}<br>${info.mastered} plants mastered • ${info.built} structures<br>${info.savedAt ? new Date(info.savedAt).toLocaleString() : ''}` : 'Empty'}</div>
            ${act ? '' : `<button class="btn btn-sm ${info ? 'btn-gold' : ''}" onclick="PS.ui.switchSlot(${n})">${info ? 'Load' : 'Start new here'}</button>`}</div>`;
        }).join('')}</div>
        ${(() => { const b = PS.state.getSlotInfo(PS.state.getActiveSlot(), true); return b ? `<div class="row" style="margin-top:8px;"><span class="card-desc">Pre-sleep backup of <strong>${b.name}</strong>: Day ${b.day}, ${b.savedAt ? new Date(b.savedAt).toLocaleString() : ''}</span><button class="btn btn-sm btn-coral" onclick="PS.ui.restoreSleepBackup()">↺ Restore pre-sleep backup</button></div>` : ''; })()}
      </div>
      ${(() => { const A = PS.state.listArchives(); return A.length ? `<div class="card" style="margin-bottom:10px;"><div class="card-title">📚 Earlier games (saved when a new game began)</div>${A.map(a => `<div class="row" style="margin-top:6px;"><span class="card-desc"><strong style="color:var(--text);">${a.name}</strong><br>Day ${a.day} • ${a.savedAt ? new Date(a.savedAt).toLocaleString() : ''}</span><button class="btn btn-sm btn-gold" onclick="PS.ui.loadArchive('${a.name}')">Load</button></div>`).join('')}<div class="card-desc" style="margin-top:6px;">Loading one saves the game you are playing first.</div></div>` : ''; })()}
      <div class="card" style="margin-bottom:10px;"><div class="card-title">💾 Offline backups &amp; time while the tab is closed</div>
        <div class="row" style="margin:6px 0;"><button class="btn btn-gold" onclick="PS.state.exportSaveFile()">💾 Save to disk (Ctrl+S)</button><button class="btn" onclick="PS.ui.loadFromDisk()">📂 Load game from disk (.json)</button><button class="btn btn-coral" onclick="PS.ui.closeModal('settingsModal');PS.ui.requestNewGame()">✨ Start New Island (N)</button></div>
        <label style="font-size:0.79rem;display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" ${s.offlineAdvance ? 'checked' : ''} onchange="PS.state.get().offlineAdvance=this.checked;PS.state.saveGame();"> Advance island time in real time while browser tab is closed (Unchecked = Pause when closed)</label></div>
      <div class="card"><div class="card-title">📷 Custom PNG pictures (stored offline)</div>
        <div class="card-desc">Replace any ground plant or animal cutout with a real transparent PNG saved permanently offline in IndexedDB.</div>
        <div class="row" style="margin-top:8px;"><select id="assetSelect" class="field-input">${Object.values(PS.DATA.PLANTS).map(p => `<option value="${p.id}">🌿 ${p.name} (${p.id}.png)</option>`).join('')}${Object.values(PS.DATA.FAUNA).map(f => `<option value="${f.id}">🐾 ${f.name} (${f.id}.png)</option>`).join('')}</select>
        <label class="btn btn-sm btn-active" style="cursor:pointer;">Upload PNG<input type="file" accept="image/png,image/jpeg,image/webp" style="display:none" onchange="PS.ui.uploadCustomAsset(event)"></label>
        <button class="btn btn-sm btn-coral" onclick="PS.ui.resetSelectedAsset()">Reset to Procedural</button></div></div>`;
  }

  function uploadCustomAsset(ev) {
    const file = ev.target.files[0]; if (!file) return;
    const id = document.getElementById('assetSelect').value, r = new FileReader();
    r.onload = e => { PS.tex.applyCustomDataUrl(id, e.target.result); PS.state.saveCustomSprite(id, e.target.result); showToast(`📷 Saved offline sprite for ${id}!`); };
    r.readAsDataURL(file); ev.target.value = '';
  }

  function resetSelectedAsset() { const id = document.getElementById('assetSelect').value; PS.tex.resetCustomAsset(id); showToast(`↺ Restored procedural art for ${id}.`); }

  function getAdvisorTip() {
    const s = PS.state.get(), v = s.vitals, diff = PS.state.getDiffConfig(), enc = PS.state.getEncumbrance();
    if (v.water < 35) return '💡 Hydration low — drink Coconut, juicy fruit, or visit the Freshwater Stream (💧 on compass).';
    if (enc.status !== 'light') return '💡 Carrying heavy gear slows movement — build an Elevated Storage Rack (H) to offload weight.';
    if (diff.trackMicros && v.vitC < 32) return '💡 Vitamin C dropping — forage Guava, Calamansi, Papaya, or Pineapple.';
    if (diff.trackMicros && v.elec < 32) return '💡 Electrolytes low — combine Coconut + Calamansi into an Electrolyte Tonic (C).';
    if (!s.built.some(b => b.type === 'shelter')) return '💡 Build a Lean-To of branches & banana leaves (H) to shield your sleep and body temperature from storms (a fire needs its own high Rain Cover).';
    if (PS.state.getMasteredCount() < 8) return '💡 Aim at unknown plants and press [I] for 2-stage botanical study to unlock safe farming.';
    return '';
  }

  /* ---------- F1 advisor: a few options for right now, each with pros, cons and what follows ---------- */
  function adviceOptions() {
    const s = PS.state.get(), v = s.vitals, diff = PS.state.getDiffConfig(), hr = s.minuteOfDay / 60, O = [];
    const has = id => PS.state.countItem(id, 'pack') > 0, shelter = s.built.some(b => b.type === 'shelter'), campfire = s.built.some(b => b.type === 'campfire');
    const opt = (pri, icon, title, pros, cons, then, how) => O.push({ pri, icon, title, pros, cons, then, how });
    const risk = Math.round(diff.rawWaterRisk * 100), dark = 18 - hr;
    if (v.water < 50) {
      if (has('coconut')) opt(100 - v.water, '🥥', 'Drink a coconut', ['Sterile water, no risk', 'Electrolytes and fat at once'], ['Uses one of your food nuts'], 'Hydration up quickly; one coconut less in stock.', 'Backpack (B) → coconut, or R (emergency meal).');
      opt(96 - v.water, '💧', 'Drink straight from the stream', ['Free and quick (15 min)', 'No fire needed'], [risk ? `${risk} % risk of a stomach upset each time` : 'On this difficulty raw water is safe', PS.sim.isStreamMuddy() ? 'The stream is muddy now: worse' : 'Walk to the stream'], 'Thirst solved now; a stomach upset would cost you water and strength for a day.', 'Walk to 💧 on the compass, LMB on the water.');
      if (campfire) opt(90 - v.water, '🔥', 'Boil water at the fire', ['Safe water to carry', 'Without a pot: hot stones dropped into a coconut shell with bamboo tongs'], ['Needs a lit fire, firewood and time', s.gear.pot ? 'You have the clay pot' : s.gear.tongs ? 'You have the tongs: stones and a coconut shell are enough' : 'Needs Bamboo Tongs (1 bamboo) and a coconut shell (keep it after eating a coconut)'], 'Safe stock for the next hours; costs wood and about half an hour.', 'Craft (C) → Cook menu at the lit fire.');
    }
    if (v.kcal < 1000) opt(90 - v.kcal / 20, '🍌', 'Eat something you have identified', ['Energy for work and walking', 'Lifts morale'], ['Food stock shrinks', 'Unknown plants can poison you'], 'Stamina recovers; plan the next forage while you still have strength.', 'R eats the best safe item; never eat what the key has not identified.');
    if (v.sleep < 30) opt(85 - v.sleep, '😴', 'Sleep or rest', ['Restores sleep and stamina', shelter ? 'Your shelter keeps you dry and warm' : 'You can rest anywhere'], ['Time passes: food spoils, the fire burns down', shelter ? 'Nothing else gets done' : 'Without a shelter: rain, cold and bites'], 'You wake up fit; check the fire and the food first.', 'Rest (😴) in the menu bar.');
    if (!shelter && dark < 5 && dark > -6) opt(80, '⛺', 'Build a Lean-To before dark', ['Sleep stays dry; warmer at night', 'Fewer mosquito bites'], ['Needs branches, leaves and 1 cordage', 'About an hour of work'], 'A much better night. Without it: cold, wet and poor sleep.', 'Homestead (H) → Build → Lean-To.');
    if (!PS.state.countItem('cordage', 'all') && !shelter) opt(70, '🧵', 'Make cordage first', ['Needed for almost every tool and the shelter', 'Sea Hibiscus is easy to find (🧵 on the compass)'], ['A walk to the beach', 'Coir from coconuts uses two nuts'], 'It unlocks spear, canteen, shelter and machete.', 'Harvest Sea Hibiscus (E) → Craft (C) → Plant Cordage.');
    if (!campfire) opt(65, '🔥', 'Build a campfire', ['Cook, boil water, warmth at night', 'Keeps animals and insects away'], ['Needs stones and dry wood', 'Has to be fed with wood'], 'Your camp has a centre: everything else is built around it.', 'Homestead (H) → Build → Campfire.');
    else if (!s.fire.lit) opt(60, '🔥', 'Light the fire', ['Boiling and cooking become possible', 'Warmth and light at night'], [`Lighter gas: ${s.gear.lighterFuel}% left`, 'Burns wood: collect some first'], 'From now on you must keep it fed or light it again.', 'Equip the lighter (wheel) and LMB on the campfire.');
    const tide = PS.world.getTideInfo(); if (tide && tide.frac < 0.25) opt(45, '🐚', 'Low water: glean the reef flat', ['Shellfish and sometimes an octopus, no tools needed', 'Good protein and salt'], ['Stonefish hide like stones: shuffle your feet', `The tide comes back: about ${Math.max(1, Math.round(tide.high / 60) - 1)} h left`], 'A good meal once cooked; stay too long and you wade back through rising water.', 'Walk out onto the wet flat and press E.');
    if (!PS.sim.getSeason().wet && !s.built.some(b => b.type === 'well')) opt(52, '🪣', 'Dig a well before the stream runs dry', ['Groundwater all through the dry season', 'Safer than stream water'], ['Five hours of digging, 6 stones', 'Too near the sea and it turns salty'], 'Water at your camp for the rest of the game.', 'Homestead (H) → Dug Well, at least 25 m from the sea.');
    if (dark < 1.5 && dark > -1) opt(55, '🌇', 'Get ready for the night', ['Fire fed, food in storage, you near the shelter'], ['Less time for work today'], 'A quiet night; raiders find nothing lying around.', 'Feed the fire, store food (H), go to the shelter.');
    if (PS.state.getMasteredCount() < 8) opt(40, '🔍', 'Study an unknown plant', ['Safe food and new crops', 'Learn new English words with the magnifier'], ['Takes 10–25 minutes', 'Not food right now'], 'Every species you identify is one more thing you can safely eat and plant.', 'Aim at a plant, press I (or right-click → Identify).');
    if (s.weather === 'Tropical Rainstorm' || /Storm|Rain|Shower/.test(s.nextWeather || '')) opt(58, '⛈️', 'Prepare for rain', ['A covered fire and dry food survive the storm'], ['Work outside now, before it starts'], 'Without it: a dead fire and wet, spoiling food.', 'Shelter over the fire, food into storage.');
    const L2 = PS.story.L2();
    if (L2 && !L2.crateOpened && s.day >= 3) opt(35, '🧭', 'Look for traces of the old settlers', ['Their walls still stand in the forest: they may have left tools behind', 'A tame rat can sniff out old wooden things'], ['Hours of walking away from camp', 'Bring water'], 'Whatever they left could change your chances on this island.', 'Search the ruin, the waterfall, the rainforest and the dunes; watch for rusty iron.');
    if (L2 && L2.diary && PS.story.pagesDone() < PS.story.PAGES.length) opt(42, '📜', 'Restore the gnawed diary', ['It tells you where the other island is and how to cross the reef', 'Practise the English words you have learned'], ['Some gaps need knowledge you do not have yet'], 'Every restored page reveals something you need for the next step.', 'Guide (G) → 📜 Diary: choose the missing words.');
    if (L2 && PS.story.unlocked('route') && !s.built.some(b => b.type === 'raft' || (b.type === 'canoe' && (b.stage || 0) >= 4))) opt(48, '🛶', 'Build a boat', ['A raft is quick to build: 12 bamboo or 3 dry logs, 6 cordage', 'A dugout canoe is safer and can later carry a sail home'], ['A raft can capsize in a breeze', 'The canoe takes one log and days of hewing or burning'], 'With a boat the neighbouring island and its spice garden are within reach.', 'Homestead (H) → Build → Bamboo Raft, Log Raft or Dugout Canoe, on the beach.');
    const pets = (s.pets ? s.pets.tamed.length : 0) + (s.tortoise.befriended ? 1 : 0);
    if (!pets && s.day >= 2) opt(30, '🐢', 'Tame an animal', ['A tortoise lifts morale; a rat brings food; a gecko eats mosquitoes'], ['Costs food you could eat yourself', 'Never attack it, or it keeps away'], 'A companion at the camp for the rest of the game.', 'Right-click the animal → Offer food (tortoise: bananas).');
    return O.sort((a, b) => b.pri - a.pri).slice(0, 4);
  }
  function renderAdvice() {
    const O = adviceOptions(), el = document.getElementById('adviceBody'); if (!el) return;
    el.innerHTML = `<p class="card-desc" style="margin-bottom:10px;">A few sensible options for this moment, most urgent first. You decide: each has a price.</p>` + (O.length ? O.map(o => `<div class="card advice-card"><div class="card-title"><span>${o.icon} ${o.title}</span></div>
      <div class="advice-cols"><div><b class="adv-pro">＋ Pros</b><ul>${o.pros.map(x => `<li>${x}</li>`).join('')}</ul></div><div><b class="adv-con">－ Cons</b><ul>${o.cons.map(x => `<li>${x}</li>`).join('')}</ul></div></div>
      <div class="card-desc"><b>➜ What follows:</b> ${o.then}</div><div class="card-desc adv-how">🛠️ ${o.how}</div></div>`).join('') : '<div class="card-desc">You are in good shape. Explore, study plants, or improve the camp.</div>');
  }

  /* ---------- Day-one goals ---------- */
  const QUESTS = [
    { id: 'study', icon: 'guava', title: 'Study an unknown plant', hint: 'Aim at a plant and press [I].', check: s => Object.keys(PS.DATA.PLANTS).some(id => PS.state.getBotanyStage(id) >= 1 && !PS.DATA.PLANTS[id].startKnown) },
    { id: 'water', icon: 'raw_water', title: 'Find fresh water', hint: 'Walk to the stream (💧 on the compass).', check: s => PS.world.isInStreamChannel(s.player.x, s.player.z) || PS.state.countItem('raw_water', 'all') > 0 },
    { id: 'gather', icon: 'firewood', title: 'Collect driftwood and black basalt', hint: 'Driftwood and black basalt lie on the beach (grey granite is for tools). Chalcedony (translucent quartz) for striking fire: on the ridge and in the stream gravel. Obsidian (black glass) for sharp blades: on the east flank of the volcano.', check: s => PS.state.countItem('firewood', 'all') > 0 && PS.state.countItem('basalt', 'all') > 0 },
    { id: 'cordage', icon: 'cordage', title: 'Twist plant cordage', hint: 'Follow 🧵 on the compass to Sea Hibiscus (beach shrub, heart-shaped leaves, yellow flowers), harvest it (E), then Craft (C) → Plant Cordage. Or: Coir Cordage from 2 coconuts.', check: s => PS.state.countItem('cordage', 'all') > 0 || s.built.some(b => b.type === 'shelter') },
    { id: 'campfire', icon: 'struct_campfire', title: 'Build a campfire', hint: 'Homestead (H) → Build.', check: s => s.built.some(b => b.type === 'campfire') },
    { id: 'fire', icon: 'tool_lighter', title: 'Light the fire', hint: 'Equip the lighter and Left-Click the campfire.', check: s => s.fire.lit },
    { id: 'boil', icon: 'clean_water', title: 'Boil drinking water', hint: 'Eat a coconut and keep the shell, craft Bamboo Tongs, fill the shell at the stream (right-click), then Cook menu at the lit fire: stone-boil it.', check: s => !!(s.quests && s.quests.boiled) },
    { id: 'shelter', icon: 'struct_shelter', title: 'Build a shelter', hint: 'Homestead (H) → Build → Lean-To.', check: s => s.built.some(b => b.type === 'shelter') },
    { id: 'night', icon: 'struct_shelter', title: 'Survive the first night', hint: 'Rest or sleep until Day 2.', check: s => s.day >= 2 }
  ];
  const foodKcal = list => list.reduce((t, sl) => { const d = PS.state.getItemDef(sl.id); return t + (d.cat !== 'Drink' && d.kcal ? d.kcal * sl.qty : 0); }, 0);
  const QUESTS2 = [
    { id: 'w_garden', icon: 'struct_garden', title: 'Build a garden bed', hint: 'Craft a Chalcedony Hoe (resin glue from the rainforest), then Homestead (H) → Build.', check: s => s.built.some(b => b.type === 'garden' && !b.pit) },
    { id: 'w_sow', icon: 'sweet_potato', title: 'Sow a mastered plant', hint: 'Tab (or Backpack → 🌱 Take in hand), then E on an empty bed.', check: s => s.built.some(b => b.type === 'garden' && b.plantId) },
    { id: 'w_crop', icon: 'papaya', title: 'Harvest your own crop', hint: 'Water the bed and wait until it is ready.', check: s => !!(s.quests && s.quests.gardenHarvest) },
    { id: 'w_rack', icon: 'struct_drying_rack', title: 'Build a drying rack', hint: 'Homestead (H) → Drying Rack.', check: s => s.built.some(b => b.type === 'drying_rack') },
    { id: 'w_preserve', icon: 'dried_fruit', title: 'Preserve food', hint: 'Dry fruit or smoke fish/meat so it keeps for weeks.', check: s => ['dried_fruit', 'smoked_fish', 'smoked_meat', 'sugared_fruit'].some(id => PS.state.countItem(id, 'all') > 0) },
    { id: 'w_storage', icon: 'struct_storage', title: 'Build a storage rack', hint: 'Protects food from raids and spoils slower.', check: s => s.built.some(b => b.type === 'storage') },
    { id: 'w_stock', icon: 'smoked_meat', title: 'Stock 3 days of food', hint: 'At least 4,000 kcal of food in storage.', check: s => foodKcal(s.storageInv) >= 4000 },
    { id: 'w_tortoise', icon: 'fauna_tortoise', title: 'Befriend the tortoise', hint: 'Right-click it → Offer food. Bananas work best. Never attack it.', check: s => s.tortoise.befriended },
    { id: 'w_botanist', icon: 'guava', title: 'Master 10 plants', hint: 'Study plants with [I].', check: s => PS.state.getMasteredCount() >= 10 }
  ];
  function updateQuests() {
    const s = PS.state.get(), panel = document.getElementById('questPanel'); if (!s || !panel) return;
    if (!s.quests) s.quests = { done: [], seeded: false, collapsed: false };
    const q = s.quests, fresh = [];
    const phase1 = QUESTS.every(g => q.done.includes(g.id)), LIST = phase1 ? QUESTS2 : QUESTS;
    LIST.forEach(g => { if (!q.done.includes(g.id) && g.check(s)) { q.done.push(g.id); fresh.push(g); } });
    if (!q.seeded) { q.seeded = true; fresh.length = 0; }        // old saves: tick finished goals silently
    fresh.forEach(g => { s.vitals.morale = Math.min(100, s.vitals.morale + 3); showToast(`Goal complete: ${g.title}`, g.icon); });
    if (fresh.length) { snd('discover'); PS.state.saveGame(); }
    const n = LIST.filter(g => q.done.includes(g.id)).length, all = n >= LIST.length;
    const key = q.done.join(',') + '|' + q.collapsed;
    if (panel.dataset.key === key) return;
    panel.dataset.key = key;
    if (phase1 && all && !fresh.length && panel.dataset.shown === 'done') { panel.style.display = 'none'; return; }
    panel.style.display = '';
    const next = LIST.find(g => !q.done.includes(g.id));
    const title = phase1 ? (all ? '🏡 Homestead established.' : '🌱 Week-Two Goals') : '🧭 Day-One Goals';
    panel.innerHTML = `<div class="q-head" onclick="PS.ui.toggleQuests()"><span>${title}</span><span class="q-count">${n}/${LIST.length} ${q.collapsed ? '▸' : '▾'}</span></div>` +
      (q.collapsed ? (next ? `<div class="q-item q-next">${PS.icons.html(next.icon, 18)}<span>${next.title}</span></div>` : '') :
        LIST.map(g => { const ok = q.done.includes(g.id);
          return `<div class="q-item ${ok ? 'q-done' : ''} ${g === next ? 'q-next' : ''}">${PS.icons.html(g.icon, 18)}<span>${ok ? '✓ ' : ''}${g.title}${g === next ? `<em>${g.hint}</em>` : ''}</span></div>`; }).join(''));
    if (phase1 && all) panel.dataset.shown = 'done';
  }
  function toggleQuests() { const s = PS.state.get(); s.quests.collapsed = !s.quests.collapsed; snd('click'); PS.state.saveGame(); updateQuests(); }


  return { renderJournal, renderGuideModal, drawIslandMap, whereAmI, renderSettingsModal, uploadCustomAsset, resetSelectedAsset, getAdvisorTip, adviceOptions, renderAdvice, QUESTS, foodKcal, QUESTS2, updateQuests, toggleQuests };
};
