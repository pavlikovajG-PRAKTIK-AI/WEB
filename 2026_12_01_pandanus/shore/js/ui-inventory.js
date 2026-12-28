/* ============================================================================
   js/ui-inventory.js — Backpack, storage and ground piles, item tooltips, drag and drop, crafting and cooking
   (part of the interface; ui.js creates it and passes the shared helpers in K)
   ============================================================================ */
window.PS = window.PS || {};
PS.uiParts = PS.uiParts || {};

PS.uiParts.inventory = function (K) {
  const V = K.V;   // panel state shared with ui.js (open tabs, filters, active pile)
  const { esc, ic, snd, costChips, byPossibility, showToast, setMiniLog, openModal, updateHUD } = K;

  function getActivePile() {
    const byId = V.activePileId != null ? PS.state.getPileById(V.activePileId) : null;
    if (byId && PS.state.getPileDistance(byId) <= 6) return byId;
    const near = PS.state.findNearestPile(4.5);
    V.activePileId = near ? near.id : null;
    return near;
  }

  /* ---------- Backpack helpers: amount, filter, sort, tooltip, drag & drop ---------- */
  const INV_GROUPS = [['all', 'All'], ['food', 'Food'], ['drink', 'Drinks'], ['material', 'Materials'], ['tool', 'Tools'], ['medicine', 'Medicine']];
  const SORTS = [['name', 'Name (by noun)'], ['default', 'Order picked up'], ['cat', 'Category'], ['weight', 'Weight'], ['fresh', 'Spoils first']];
  /* Lists are alphabetical by the noun: Dry Wood and Wet Wood stand together under W. The noun is the last word of the name
     (before a bracket or "of"); NOUNS lists the names where it is another word. */
  const NOUNS = { aloe: 'Aloe', straw: 'Grass', moringa: 'Leaves', pandanus: 'Keys' };
  function nounOf(id) {
    const name = PS.state.itemName(id); if (NOUNS[id] && name.includes(NOUNS[id])) return NOUNS[id];
    const plain = name.replace(/^Unknown \((.*)\)$/, '$1').replace(/^Observed: /, '').replace(/\s*\(.*$/, '').replace(/ of .*$/, '');
    return plain.trim().split(/\s+/).pop();
  }
  /** Order of two slots: the noun, then the whole name, then what spoils sooner. */
  function byNoun(a, b) {
    if (a.id !== b.id) return nounOf(a.id).localeCompare(nounOf(b.id), 'en') || PS.state.itemName(a.id).localeCompare(PS.state.itemName(b.id), 'en');
    return b.age - a.age;
  }
  function itemGroup(id) {
    const c = PS.state.getItemDef(id).cat;
    if (c === 'Drink') return 'drink';
    if (c === 'Material' || c === 'Utility') return 'material';
    if (c === 'Medicine') return 'medicine';
    if (c === 'Tool') return 'tool';
    return 'food';
  }
  function daysLeft(slot) { const d = PS.state.getItemDef(slot.id); return d.spoilDays >= 900 ? Infinity : (d.spoilDays - slot.age) / (PS.state.getDiffConfig().spoilMult || 1); }   // game days left in the pack
  function keepsLabel(slot) { const t = daysLeft(slot); return t >= 1.5 ? `${Math.round(t)} d` : `${Math.max(1, Math.round(t * 24))} h`; }
  function freshOf(slot) { const d = PS.state.getItemDef(slot.id); return d.spoilDays >= 900 ? 100 : Math.max(0, Math.round((1 - slot.age / d.spoilDays) * 100)); }
  function qtyFor(slot) {
    if (V.moveAmt === 'all') return slot.qty;
    if (V.moveAmt === 'half') return Math.max(1, Math.floor(slot.qty / 2));
    return Math.min(slot.qty, Number(V.moveAmt) || 1);
  }
  const amtLabel = () => ({ '1': '1', '5': '5', half: '½', all: 'All' })[V.moveAmt];
  function amountBar() {
    return `<div class="amt-bar"><span>Move amount:</span>${[['1', '1'], ['5', '5'], ['half', 'Half'], ['all', 'All']].map(([k, l]) =>
      `<button class="btn btn-xs ${V.moveAmt === k ? 'btn-active' : ''}" onclick="PS.ui.setMoveAmt('${k}')">${l}</button>`).join('')}</div>`;
  }
  /** Icon tile that shows a nutrition tooltip on hover. */
  const tipTile = (id, size) => `<span class="tip-host" data-tip="${id}">${PS.icons.tile(id, size)}</span>`;
  function tipHtml(id) {
    const d = PS.state.getItemDef(id), p = PS.DATA.PLANTS[id], stage = p ? PS.state.getBotanyStage(id) : 2;
    let h = `<div class="tip-name">${esc(PS.state.itemName(id))}</div>`;
    if (stage < 2) return h + `<div class="tip-note">Nutrition unknown — study this plant first ([I] or 🔍 Observe).</div><div class="tip-row"><span>Weight</span><b>${d.weight ?? 0.3} kg</b></div>`;
    h += `<div class="tip-row"><span>Category</span><b>${esc(d.cat || 'Item')}</b></div>`;
    if (d.kcal) h += `<div class="tip-row"><span>Energy</span><b>${d.kcal} kcal</b></div><div class="tip-row"><span>Carbs / Protein / Fat</span><b>${d.carbs || 0} / ${d.protein || 0} / ${d.fat || 0} g</b></div>`;
    if (d.water) h += `<div class="tip-row"><span>Hydration</span><b>+${d.water}%</b></div>`;
    if (d.vitC || d.elec) h += `<div class="tip-row"><span>Vit C / Electrolytes</span><b>${d.vitC || 0} / ${d.elec || 0}</b></div>`;
    h += `<div class="tip-row"><span>Weight</span><b>${d.weight ?? 0.3} kg</b></div>`;
    h += `<div class="tip-row"><span>Keeps</span><b>${d.spoilDays >= 900 ? 'does not spoil' : `${d.spoilDays} days`}</b></div>`;
    if (d.toxicRaw) h += `<div class="tip-warn">Toxic raw: cook first</div>`;
    else if (d.rawSeafood) h += `<div class="tip-warn">Raw seafood: cook or cure</div>`;
    else if (!d.kcal && !d.water) h += `<div class="tip-note">${d.cat === 'Tool' ? 'A tool works only from the Backpack. At home you can leave it in the storage rack.' : 'Not eaten directly: crafting or utility material.'}</div>`;
    return h;
  }
  function initTooltip() {
    if (document.getElementById('itemTip')) return;
    const tip = document.createElement('div'); tip.id = 'itemTip'; document.body.appendChild(tip);
    let host = null;
    document.addEventListener('mouseover', e => {
      const h = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (h === host) return; host = h;
      if (!h) { tip.classList.remove('show'); return; }
      tip.innerHTML = tipHtml(h.dataset.tip); tip.classList.add('show');
    });
    document.addEventListener('mousemove', e => {
      if (!host) return;
      if (!host.isConnected) { host = null; tip.classList.remove('show'); return; }
      const r = tip.getBoundingClientRect();
      let x = e.clientX + 16, y = e.clientY + 14;
      if (x + r.width > window.innerWidth - 6) x = e.clientX - r.width - 12;
      if (y + r.height > window.innerHeight - 6) y = e.clientY - r.height - 10;
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    });
    document.addEventListener('pointerdown', () => { host = null; tip.classList.remove('show'); }, true);
  }
  let dragSrc = null;
  function dragStart(ev, container, idx) { dragSrc = { container, idx }; ev.dataTransfer.effectAllowed = 'move'; try { ev.dataTransfer.setData('text/plain', container + '#' + idx); } catch (e) {} }
  function dragOver(ev, el) { if (!dragSrc || el.dataset.drop === dragSrc.container) return; ev.preventDefault(); el.classList.add('drop-hot'); }
  function dragLeave(el) { el.classList.remove('drop-hot'); }
  function dropOn(ev, el) {
    ev.preventDefault(); el.classList.remove('drop-hot');
    const src = dragSrc; dragSrc = null;
    if (!src || el.dataset.drop === src.container) return;
    const slot = PS.state.getContainerList(src.container)[src.idx]; if (!slot) return;
    handleTransfer(src.container, el.dataset.drop, src.idx, qtyFor(slot));
  }

  /** Place of a carried tool among those you can hold, or -1 (the pot, the grater and the tongs are used straight from the Backpack). */
  const handTool = id => id.indexOf('tool_') === 0 ? PS.state.getAvailableTools().findIndex(t => 'tool_' + t.id === id) : -1;
  /** Days until a fresh log or wet wood is dry. */
  function dryTag(slot) { const n = PS.state.getItemDef(slot.id).driesDays; return n ? `dry in ${Math.max(0.1, n - slot.age).toFixed(1)} d` : ''; }
  /* The storage tab shows everything, only what you eat and drink (remedies too), or only materials; the filter covers both columns. */
  const STORE_GROUPS = [['all', 'All'], ['food', 'Food and drinks'], ['material', 'Materials'], ['tool', 'Tools']];
  const storeGroup = id => { const g = itemGroup(id); return g === 'material' || g === 'tool' ? g : 'food'; };
  const inStoreGroup = id => V.storeFilter === 'all' || storeGroup(id) === V.storeFilter;
  function storeFilterBar(s) {
    const n = k => s.storageInv.filter(i => k === 'all' || storeGroup(i.id) === k).length;
    return `<div class="filter-bar" style="margin-bottom:8px;">${STORE_GROUPS.map(([k, l]) => `<button class="btn btn-xs ${V.storeFilter === k ? 'btn-active' : ''}" onclick="PS.ui.setStoreFilter('${k}')">${l} (${n(k)})</button>`).join('')}</div>`;
  }

  /** One column of a two-sided transfer view (Backpack <-> Storage / Pile); cards can be dragged to the other column. */
  function renderTransferCol(title, container, list, target, arrow, locked, show = () => true) {
    const rows = list.map((slot, idx) => ({ slot, idx })).filter(r => show(r.slot.id)).sort((x, y) => byNoun(x.slot, y.slot));   // idx: the place in the real list, for the buttons
    const dz = locked ? '' : ` data-drop="${container}" ondragover="PS.ui.dragOver(event,this)" ondragleave="PS.ui.dragLeave(this)" ondrop="PS.ui.dropOn(event,this)"`;
    return `<div class="xfer-col"${dz}><h3 class="col-title">${title}</h3>
      ${!rows.length ? `<p class="card-desc">${list.length ? 'Nothing in this category.' : 'Empty.'}</p>` : rows.map(({ slot, idx }) => {
        const d = PS.state.getItemDef(slot.id), freshPct = freshOf(slot), n = qtyFor(slot);
        return `<div class="card mini-card"${locked ? '' : ` draggable="true" ondragstart="PS.ui.dragStart(event,'${container}',${idx})"`}><div class="inv-head">${tipTile(slot.id, 26)}<div class="inv-info"><div class="card-title"><span>${PS.state.itemName(slot.id)}</span><span class="tag">×${slot.qty}${d.spoilDays < 900 ? ` • ${freshPct}%` : ''}${dryTag(slot) ? ` • ${dryTag(slot)}` : ''}</span></div>
          ${locked ? '' : `<div class="row"><button class="btn btn-xs btn-gold" onclick="PS.ui.handleTransfer('${container}','${target}',${idx},${n})">${arrow} ${n}</button></div>`}</div></div></div>`;
      }).join('')}</div>`;
  }

  function renderInvModal() {
    const s = PS.state.get(), enc = PS.state.getEncumbrance(), hasStorage = PS.state.hasElevatedStorage();
    const pile = getActivePile();
    const stDist = PS.state.getNearestBuiltDist('storage'), nearStore = stDist <= PS.state.NEAR_RANGE;
    const fireDist = PS.state.getNearestBuiltDist('campfire'), nearFire = PS.state.isNearLitFire();
    const fireLbl = !s.fire.lit ? 'Fire Out' : (nearFire ? '🔥 Lit' : `🔥 Lit • ${Math.round(fireDist)} m away`);
    let html = `<div class="tab-bar">
      <button class="btn btn-sm ${V.invTab === 'pack' ? 'btn-active' : ''}" onclick="PS.ui.setInvTab('pack')">🎒 Backpack (${enc.weight.toFixed(1)}/${enc.maxWeight}kg)</button>
      <button class="btn btn-sm ${V.invTab === 'storage' ? 'btn-active' : ''}" onclick="PS.ui.setInvTab('storage')">📦 Elevated storage (${s.storageInv.length})</button>
      <button class="btn btn-sm ${V.invTab === 'pile' ? 'btn-active' : ''}" onclick="PS.ui.setInvTab('pile')">${PS.icons.html('pile', 16)} Ground pile${pile ? ` (${pile.items.length})` : ''}</button>
      <button class="btn btn-sm ${V.invTab === 'tools' ? 'btn-active' : ''}" onclick="PS.ui.setInvTab('tools')">🛠️ Craft tools</button>
      <button class="btn btn-sm ${V.invTab === 'cook' ? 'btn-active' : ''}" onclick="PS.ui.setInvTab('cook')">🍳 Cook &amp; purify (${fireLbl})</button>
    </div>`;

    if (V.invTab === 'pack') {
      const pct = Math.min(100, Math.round((enc.weight / enc.maxWeight) * 100));
      const wCol = enc.status === 'over' ? '#e97a60' : (enc.status === 'heavy' ? '#ebba62' : '#68c980');
      html += `<div class="weight-banner"><div class="v-lbl"><span>⚖️ Carry Load (limit: ${enc.maxWeight} kg; logs are dragged, not carried)</span><span>${enc.weight.toFixed(1)} kg • Walk ${Math.round(enc.speedMult * 100)}% • Exertion ${Math.round(enc.staminaMult * 100)}%</span></div><div class="v-track"><div class="v-fill" style="width:${pct}%;background:${wCol}"></div></div></div>`;
      if (PS.ship && PS.ship.canLeavePack()) html += `<div class="card" style="margin-bottom:8px;"><div class="card-title">⚓ The ship is waiting beyond the reef</div><div class="card-desc">You cannot swim with a loaded pack. Leave everything you carry in a pile here on the beach and swim out through the gap in the reef. Your tools and all you have built stay on the island.</div><button class="btn btn-coral" onclick="PS.ship.leavePack()">🏊 Leave the Backpack and swim to the ship</button></div>`;
      if (pile) html += `<div class="pile-strip">${PS.icons.html('pile', 26)}<span>Ground pile <strong>${PS.state.getPileDistance(pile).toFixed(1)} m</strong> away • ${pile.items.length} stack(s)</span><button class="btn btn-xs btn-gold" onclick="PS.ui.setInvTab('pile')">Open Pile</button></div>`;
      if (!s.inventory.length) html += `<p class="card-desc">Backpack is empty. Explore the island and Left-Click plants, wildlife, or driftwood.</p>`;
      else {
        const counts = {}; s.inventory.forEach(sl => { const g = itemGroup(sl.id); counts[g] = (counts[g] || 0) + 1; });
        html += `<div class="inv-tools"><div class="filter-bar">${INV_GROUPS.map(([k, l]) => `<button class="btn btn-xs ${V.invFilter === k ? 'btn-active' : ''}" onclick="PS.ui.setInvFilter('${k}')">${l} (${k === 'all' ? s.inventory.length : (counts[k] || 0)})</button>`).join('')}</div>
          <label class="sort-lbl">Sort <select class="field-input" onchange="PS.ui.setInvSort(this.value)">${SORTS.map(([k, l]) => `<option value="${k}" ${V.invSort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${amountBar()}</div>`;
        let rows = s.inventory.map((slot, sIdx) => ({ slot, sIdx })).filter(r => V.invFilter === 'all' || itemGroup(r.slot.id) === V.invFilter);
        const wOf = r => (PS.state.getItemDef(r.slot.id).weight ?? 0.3) * r.slot.qty;
        if (V.invSort === 'name') rows.sort((x, y) => byNoun(x.slot, y.slot));
        else if (V.invSort === 'weight') rows.sort((x, y) => wOf(y) - wOf(x));
        else if (V.invSort === 'fresh') rows.sort((x, y) => daysLeft(x.slot) - daysLeft(y.slot) || x.sIdx - y.sIdx);   // what spoils soonest first; what keeps for ever last
        else if (V.invSort === 'cat') { const ord = INV_GROUPS.map(g => g[0]); rows.sort((x, y) => ord.indexOf(itemGroup(x.slot.id)) - ord.indexOf(itemGroup(y.slot.id)) || byNoun(x.slot, y.slot)); }
        if (!rows.length) html += `<p class="card-desc">Nothing in this category.</p>`;
        html += `<div class="card-grid">` + rows.map(({ slot, sIdx }) => {
          const d = PS.state.getItemDef(slot.id), stage = PS.DATA.PLANTS[slot.id] ? PS.state.getBotanyStage(slot.id) : 2;
          const freshPct = freshOf(slot), n = qtyFor(slot);
          const wt = ((d.weight ?? 0.3) * slot.qty).toFixed(1);
          const study = stage < 2 ? ` style="cursor:pointer" title="Click to identify it" onclick="PS.ui.inspectTargetInSight('${slot.id}')"` : '';   // an unknown fruit: click it to open the identification
          return `<div class="card"><div class="inv-head"${study}>${tipTile(slot.id, 34)}<div class="inv-info"><div class="card-title"><span>${PS.state.itemName(slot.id)}</span><span class="tag">×${slot.qty} • ${wt}kg</span></div>
            <div class="row" style="margin-top:4px;"><span class="tag tag-gold">${d.state || d.cat || 'Item'}</span>
            ${d.spoilDays < 900 ? `<span class="tag ${freshPct < 35 ? 'tag-warn' : 'tag-good'}" title="Keeps about ${keepsLabel(slot)} more">${freshPct}% Fresh • ${keepsLabel(slot)}</span>` : ''}
            ${dryTag(slot) ? `<span class="tag">${dryTag(slot)}</span>` : ''}
            ${d.toxicRaw && stage >= 1 ? '<span class="tag tag-warn">Cook first</span>' : ''}
            ${d.rawSeafood ? '<span class="tag tag-warn">Cook or cure</span>' : ''}</div></div></div>
            <div class="row">
              ${stage < 2 ? `<button class="btn btn-sm btn-gold" onclick="PS.ui.advanceBotanyStudy('${slot.id}',${stage + 1})">${stage === 0 ? '🔍 Observe (10m)' : '🔬 Master (15m)'}</button>` : ''}
              ${d.edibleRaw ? `<button class="btn btn-sm btn-active" onclick="PS.ui.handleConsume(${sIdx},'pack')">Consume</button>` : ''}
              ${slot.id === 'firewood' ? `<button class="btn btn-sm ${PS.state.getHeldSeed() === 'firewood' ? 'btn-active' : ''}" onclick="PS.ui.holdSeed('firewood')" title="Take one branch in hand: E over a volcano vent lights it (torch, 30 min)">✋ ${PS.state.getHeldSeed() === 'firewood' ? 'In hand' : 'Take branch in hand'}</button>` : ''}
              ${PS.DATA.PLANTS[slot.id] && PS.state.canPlant(slot.id) ? `<button class="btn btn-sm ${PS.state.getHeldSeed() === slot.id ? 'btn-active' : ''}" onclick="PS.ui.holdSeed('${slot.id}')" title="Take one into your hand, then aim at an empty garden bed and press E">🌱 ${PS.state.getHeldSeed() === slot.id ? 'In hand' : 'Take in hand to sow'}</button>` : ''}
              ${handTool(slot.id) >= 0 ? `<button class="btn btn-sm ${PS.state.getEquippedTool().id === slot.id.slice(5) ? 'btn-active' : ''}" onclick="PS.ui.holdTool(${handTool(slot.id)})" title="Or turn the mouse wheel, or press key ${handTool(slot.id) + 1}">✋ ${PS.state.getEquippedTool().id === slot.id.slice(5) ? 'In hand' : 'Take in hand'}</button>` : ''}
              ${slot.id === 'aloe' ? `<button class="btn btn-sm btn-active" onclick="PS.ui.handleAloe(${sIdx},'pack')">🩹 Apply Gel</button>` : ''}
              ${hasStorage ? `<button class="btn btn-sm" ${nearStore ? '' : 'disabled'} title="${nearStore ? 'Put into the Elevated Storage Rack' : `Storage rack is ${Math.round(stDist)} m away — walk within ${PS.state.NEAR_RANGE} m`}" onclick="PS.ui.handleTransfer('pack','storage',${sIdx},${n})">→ Store ${n}</button>` : ''}
              <button class="btn btn-sm btn-drop" onclick="PS.ui.handleDrop(${sIdx},${n})" title="Drop onto a ground pile in front of you (no storage needed)">⬇ Drop ${n}</button>
            </div></div>`;
        }).join('') + `</div>`;
      }
    } else if (V.invTab === 'storage') {
      if (!hasStorage) {
        html += `<div class="card"><div class="card-title">📦 No Elevated Food Storage Rack yet</div><div class="card-desc">Build an <strong>Elevated Food Storage Rack</strong> from the Homestead menu (<code>H</code>). Storing surplus food, timber and tools sheds carry weight, cuts spoilage by 45%, and protects rations from crab &amp; rodent raids.</div></div>`;
      } else {
        html += `<p class="card-desc" style="margin-bottom:10px;">Items in your <strong>Elevated Storage Rack</strong> weigh 0 kg on you, spoil 45% slower, and are completely immune to overnight crab &amp; rodent raids.</p>${storeFilterBar(s)}`;
        if (!nearStore) html += `<div class="pile-strip">${PS.icons.html('struct_storage', 26)}<span>The storage rack is <strong>${Math.round(stDist)} m</strong> away. Walk within <strong>${PS.state.NEAR_RANGE} m</strong> to store or take items. You can still see what is inside.</span></div>
          ${renderTransferCol('📦 Elevated Food Storage Rack (protected)', 'storage', s.storageInv, 'pack', '← Take', true, inStoreGroup)}`;
        else html += `${amountBar()}<p class="card-desc drag-hint">Tip: drag a card to the other column.</p>
          <div class="transfer-grid">${renderTransferCol(`🎒 Backpack (${enc.weight.toFixed(1)} kg)`, 'pack', s.inventory, 'storage', 'Store →', false, inStoreGroup)}${renderTransferCol('📦 Elevated Food Storage Rack (protected)', 'storage', s.storageInv, 'pack', '← Take', false, inStoreGroup)}</div>`;
      }
    } else if (V.invTab === 'pile') {
      if (!pile) {
        html += `<div class="card"><div class="card-title"><span class="ic-name">${PS.icons.html('pile', 26)} No ground pile within reach</span></div><div class="card-desc">Use <strong>⬇ Drop</strong> on any Backpack item to heap it on the ground in front of you — no storage structure needed. Dropping again near the same spot adds to that pile. Walk up to a pile and Left-Click it (or open this tab within 4.5 m) to take items back.</div></div>`;
      } else {
        const cid = 'pile:' + pile.id, pw = PS.state.getSlotsWeight(pile.items);
        html += `<p class="card-desc" style="margin-bottom:8px;">A loose <strong>ground pile</strong> ${PS.state.getPileDistance(pile).toFixed(1)} m away (${pw.toFixed(1)} kg). It weighs nothing on you, but it is <strong>unprotected</strong>: food spoils at the normal rate and crabs &amp; rodents may raid it overnight.</p>
        <div class="row" style="margin-bottom:10px;"><button class="btn btn-sm btn-gold" onclick="PS.ui.takeAllFromPile()">⬆ Take everything</button></div>${amountBar()}<p class="card-desc drag-hint">Tip: drag a card to the other column.</p>
        <div class="transfer-grid">${renderTransferCol(`🎒 Backpack (${enc.weight.toFixed(1)} kg)`, 'pack', s.inventory, cid, 'Drop →')}${renderTransferCol(`${PS.icons.html('pile', 18)} Ground Pile`, cid, pile.items, 'pack', '← Take')}</div>`;
      }
    } else if (V.invTab === 'tools') {
      const toolOk = r => !PS.sim.recipeProblem(r);   // the same check as the craft itself
      html += `<div class="card-grid">` + byPossibility(PS.DATA.TOOL_RECIPES, r => ({ done: !!(r.tool && PS.state.ownsTool(r.tool)), ok: toolOk(r) })).map(({ r, i }) => {
        const owned = r.tool && PS.state.ownsTool(r.tool), ok = toolOk(r);
        const icKey = r.tool ? 'tool_' + r.tool : (r.addSpray ? 'tool_chiliSpray' : Object.keys(r.out || {})[0]);
        return `<div class="card"><div class="inv-head">${PS.icons.tile(icKey, 34, !r.tool && !r.addSpray)}<div class="inv-info"><div class="card-title"><span>${r.name}</span>${owned ? (r.tool === 'sandals' && s.gear.sandalsUntil ? `<span class="tag tag-good">Worn: ${Math.max(0, Math.ceil(s.gear.sandalsUntil - PS.state.getCurrentTotalDays()))} d left</span>` : r.tool === 'hooks' ? `<span class="tag tag-good">${s.gear.ironHooks ? 'Iron hooks: ' : ''}${s.gear.hooksLeft} catches left</span>` : '<span class="tag tag-good">Owned</span>') : `<span class="tag">${r.mins}m</span>`}</div><div class="card-desc">${r.desc}</div></div></div><div class="cost-row">${costChips(r.cost)}${r.needItems ? costChips(r.needItems).replace(/<b>×/g, '<b>kept ×') : ''}${r.needFire ? reqChip(nearFire, 'struct_campfire', 'Lit Fire nearby') : ''}${r.needGear ? reqChip(s.gear[r.needGear], 'tool_' + r.needGear, GEAR_LABEL[r.needGear]) : ''}</div>${whyNot(r, ok)}<button class="btn btn-sm ${ok ? 'btn-gold' : ''}" ${!ok ? 'disabled' : ''} onclick="PS.ui.handleRecipe('tool',${i})">${owned ? 'Crafted' : 'Craft'}</button></div>`;
      }).join('') + `</div>`;
    } else {
      const nearOven = PS.state.getNearestBuiltDist('oven') <= PS.state.NEAR_RANGE;
      const cookOk = r => !PS.sim.recipeProblem(r);
      html += `<div class="card-grid">` + byPossibility(PS.DATA.COOK_RECIPES, r => ({ ok: cookOk(r) })).map(({ r, i }) => {
        const ok = cookOk(r);
        const outId = Object.keys(r.out || {})[0];
        return `<div class="card"><div class="inv-head">${tipTile(outId, 34)}<div class="inv-info"><div class="card-title"><span>${r.name}</span><span class="tag">${r.mins}m</span></div><div class="card-desc">${r.desc}</div></div></div><div class="cost-row">${costChips(r.cost)}${r.needItems ? costChips(r.needItems).replace(/<b>×/g, '<b>kept ×') : ''}${r.needFire ? `<span class="cost-chip ${nearFire ? 'ok' : 'miss'}" title="Needs a lit Campfire within ${PS.state.NEAR_RANGE} m">${PS.icons.html('struct_campfire', 18)}<span>${!s.fire.lit ? 'Lit Fire' : (nearFire ? 'Lit Fire nearby' : `Fire ${Math.round(fireDist)} m away`)}</span></span>` : ''}${r.needGear ? reqChip(s.gear[r.needGear], 'tool_' + r.needGear, GEAR_LABEL[r.needGear]) : ''}${r.needOven ? reqChip(nearOven, 'struct_oven', 'Clay Oven nearby') : ''}</div>${whyNot(r, ok)}<button class="btn btn-sm ${ok ? 'btn-gold' : ''}" ${!ok ? 'disabled' : ''} onclick="PS.ui.handleRecipe('cook',${i})">Prepare</button></div>`;
      }).join('') + `</div>`;
    }
    document.getElementById('invBody').innerHTML = html;
  }

  /** A requirement the cost chips do not show (a damp pot, a tool already owned, a tool or shell to keep): say it on the card. */
  function whyNot(r, ok) {
    if (ok) return '';
    const m = PS.sim.recipeProblem(r);
    return m && !/^Missing |already have|Campfire|^Needs|Oven/.test(m) ? `<div class="card-desc" style="margin:4px 0;color:#8a2a17;">${esc(m)}</div>` : '';
  }
  const GEAR_LABEL = { tongs: 'Bamboo Tongs', sandals: 'Coir Sandals', spear: 'Bamboo Spear', hoe: 'Chalcedony Hoe', grater: 'Grater', pot: 'Clay Pot', axe: 'Basalt Axe' };
  function reqChip(ok, icon, label) { return `<span class="cost-chip ${ok ? 'ok' : 'miss'}">${PS.icons.html(icon, 18)}<span>${label}</span></span>`; }

  function handleConsume(sIdx, container) {
    const list = container === 'storage' ? PS.state.get().storageInv : PS.state.get().inventory, slot = list[sIdx];
    const def = slot ? PS.state.getItemDef(slot.id) : null, id = slot ? slot.id : null;
    const res = PS.sim.consumeSlot(sIdx, container);
    if (res.ok) { snd(def && def.cat === 'Drink' ? 'drink' : 'eat'); if (res.warn) setTimeout(() => snd('warn'), 320); }
    if (res.msg) showToast(res.msg, id); updateHUD(); renderInvModal();
  }
  function handleAloe(sIdx, container) { if (PS.sim.applyAloe(sIdx, container)) { snd('splash'); showToast('🩹 Aloe Vera gel soothed your sunburn & insect bites.', 'aloe'); } updateHUD(); renderInvModal(); }
  function afterPileChange() { PS.state.cleanupPiles(); if (PS.world.rebuildPiles) PS.world.rebuildPiles(); }
  function handleTransfer(fromC, toC, sIdx, qty) {
    if (!PS.state.transferItem(fromC, toC, sIdx, qty)) {
      snd('deny');
      if ((fromC === 'storage' || toC === 'storage') && !PS.state.isNearStorage()) showToast(`Walk within ${PS.state.NEAR_RANGE} m of the storage rack first.`, 'struct_storage');
      return;
    }
    snd(PS.state.isPileContainer(toC) ? 'drop' : (toC === 'storage' ? 'store' : 'take'));
    if (PS.state.isPileContainer(fromC) || PS.state.isPileContainer(toC)) afterPileChange();
    PS.state.saveGame(); updateHUD(); renderInvModal();
  }
  function handleDrop(sIdx, qty) {
    const res = PS.state.dropItem(sIdx, qty);
    if (!res.ok) { snd('deny'); showToast(res.msg); return; }
    V.activePileId = res.pile.id; snd('drop'); afterPileChange();
    showToast(`Dropped ${res.qty}× ${PS.state.itemName(res.id)} onto ${res.created ? 'a new' : 'the'} ground pile.`, res.id);
    PS.state.saveGame(); updateHUD(); renderInvModal();
  }
  function takeAllFromPile() {
    const pile = getActivePile(); if (!pile) return;
    const cid = 'pile:' + pile.id;
    let i = 0, left = false;   // what no longer fits under the Backpack limit stays in the pile
    while (i < pile.items.length) { const it = pile.items[i], before = it.qty; PS.state.transferItem(cid, 'pack', i, it.qty); if (pile.items[i] === it && it.qty === before) { left = true; i++; } else if (pile.items[i] === it) { left = true; i++; } }
    snd(left ? 'deny' : 'take'); afterPileChange(); PS.state.saveGame(); updateHUD(); renderInvModal();
    showToast(left ? `⚖️ The Backpack is full (${PS.state.getMaxCarry()} kg): the rest stays in the pile.` : 'Picked up everything from the pile.', 'pile');
  }
  function openPile(pileId) { V.activePileId = pileId; openModal('invModal', 'pile'); }
  /** E on a ground pile: pick up everything at once. */
  function takeAllFromPileId(pileId) {
    const pile = PS.state.getPileById(pileId); if (!pile || !pile.items.length) return;
    const list = pile.items.map(i => `${i.qty}× ${PS.state.itemName(i.id)}`).join(', ');
    V.activePileId = pileId; takeAllFromPile();
    if (!(PS.state.getPileById(pileId) || { items: [] }).items.length) setMiniLog(`Picked up from the ground: ${list}.`, 'pile');
  }
  function handleRecipe(kind, idx) {
    const r = (kind === 'tool' ? PS.DATA.TOOL_RECIPES : PS.DATA.COOK_RECIPES)[idx], res = PS.sim.runRecipe(r);
    snd(res.ok ? (kind === 'cook' ? 'cook' : 'craft') : 'deny');
    if (res.ok && (r.id === 'boil_water' || r.id === 'stone_boil') && PS.state.get().quests) PS.state.get().quests.boiled = true;
    const icKey = r.tool ? null : (r.out ? Object.keys(r.out)[0] : null);
    showToast(res.msg, res.ok ? icKey : null); updateHUD(); renderInvModal();
  }

  return { getActivePile, INV_GROUPS, SORTS, itemGroup, freshOf, qtyFor, amtLabel, amountBar, tipTile, tipHtml, initTooltip, dragSrc, dragStart, dragOver, dragLeave, dropOn, renderTransferCol, renderInvModal, GEAR_LABEL, reqChip, handleConsume, handleAloe, afterPileChange, handleTransfer, handleDrop, takeAllFromPile, openPile, takeAllFromPileId, handleRecipe };
};
