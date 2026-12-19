/* ============================================================================
   js/notebook.js — Field Notebook: the English words met under the magnifier,
   listening (speech synthesis), an optional evening review at the fire
   (spaced repetition) and written field-journal entries.
   ============================================================================ */
window.PS = window.PS || {};

PS.notebook = (function () {
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const plain = h => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  const snd = k => { if (PS.audio) PS.audio.play(k); };
  const BOX_DAYS = [0, 1, 2, 4, 7, 14];   // Leitner boxes: days until the next review

  function nb() {
    const s = PS.state.get(); if (!s) return null;
    if (!s.notebook || typeof s.notebook !== 'object') s.notebook = {};
    if (!s.notebook.words) s.notebook.words = {};
    if (!Array.isArray(s.notebook.entries)) s.notebook.entries = [];
    return s.notebook;
  }

  /* ---------- Listening: the browser's own English voice (works offline) ---------- */
  let voice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return null;
    const vs = speechSynthesis.getVoices(); if (!vs.length) return null;
    return vs.find(v => /en-GB/i.test(v.lang) && /Google|Natural|Daniel|Serena|Libby|Sonia/i.test(v.name)) || vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  }
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); };
  function speak(text, rate = 0.92) {
    if (!window.speechSynthesis) { if (PS.ui) PS.ui.showToast('This browser cannot read aloud.'); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(plain(text)); u.lang = 'en-GB'; u.rate = rate;
    voice = voice || pickVoice(); if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  const sayBtn = (text, title = 'Listen') => `<button class="btn btn-sm say-btn" title="${title}" onclick="event.stopPropagation();PS.notebook.speak(${esc(JSON.stringify(plain(text)))})">🔊</button>`;

  /* ---------- Collecting words ---------- */
  /** The words of one magnifier view go into the notebook (first time only). Returns how many were new. */
  function addFromLens(plantId, part) {
    const L = PS.guide.LENS[plantId] && PS.guide.LENS[plantId][part], N = nb(); if (!L || !N) return 0;
    let added = 0; const day = PS.state.get().day;
    L.w.forEach(([w, def]) => {
      const k = w.toLowerCase();
      if (!N.words[k]) { N.words[k] = { w, def, plant: plantId, part, sentence: plain(L.h), seen: day, box: 0, due: day, right: 0, wrong: 0 }; added++; }
    });
    if (added) { PS.state.saveGame(); if (PS.ui) PS.ui.setMiniLog(`📒 ${added} new word${added > 1 ? 's' : ''} in your Field Notebook (Guide → Notebook).`); }
    return added;
  }
  const allWords = () => Object.values((nb() || {}).words || {});
  const dueWords = () => { const d = PS.state.get().day; return allWords().filter(x => x.due <= d).sort((a, b) => a.box - b.box || a.due - b.due); };

  /* ---------- Notebook tab ---------- */
  function renderTab() {
    const W = allWords().sort((a, b) => a.w.localeCompare(b.w)), due = dueWords().length, N = nb();
    const learned = W.filter(x => x.box >= 4).length;
    let h = `<p class="card-desc" style="margin-bottom:8px;">Every word you meet under the magnifier is written down here. <strong>${W.length}</strong> words • <strong>${learned}</strong> well learned • <strong>${due}</strong> to review today.</p>
      <div class="row" style="margin-bottom:10px;"><button class="btn btn-gold" ${W.length < 4 ? 'disabled' : ''} onclick="PS.notebook.startReview()">📖 Review now (optional)</button><span class="card-desc">Or in the evening at a lit campfire: it costs 15 minutes and calms the mind.</span></div>`;
    if (!W.length) h += '<div class="card-desc">No words yet. Aim at a plant, press I and hover over the magnifier picture.</div>';
    h += `<div class="nb-list">` + W.map(x => `<div class="nb-word"><div class="nb-top"><strong>${esc(x.w)}</strong>${sayBtn(x.w)}<span class="nb-box" title="Learning box ${x.box}/5">${'●'.repeat(x.box)}${'○'.repeat(5 - x.box)}</span></div>
      <div class="card-desc">${esc(x.def)}</div><div class="nb-src">${esc(x.sentence)} ${sayBtn(x.sentence, 'Listen to the sentence')}<br><em>${esc(PS.state.getDisplayName(x.plant))} • ${x.part}</em></div></div>`).join('') + `</div>`;
    if (N.entries.length) h += `<h3 style="color:var(--gold);margin:12px 0 6px;">✍️ Your field journal</h3>` + N.entries.slice().reverse().map(e => `<div class="card" style="margin-bottom:6px;"><div class="card-title"><span>${esc(PS.state.getDisplayName(e.plant))}</span><span class="tag">Day ${e.day} • ${e.hits.length} key words</span></div><div class="card-desc" style="color:var(--text);">${esc(e.text)} ${sayBtn(e.text)}</div></div>`).join('');
    return h;
  }

  /* ---------- Review: three kinds of question, spaced repetition ---------- */
  let R = null;
  function startReview(n = 6, atFire = false) {
    const W = allWords(); if (W.length < 4) { if (PS.ui) PS.ui.showToast('Collect at least 4 words with the magnifier first.'); return; }
    let pool = dueWords(); if (pool.length < n) pool = pool.concat(W.filter(x => !pool.includes(x)).sort((a, b) => a.box - b.box)).slice(0, n);
    R = { list: pool.slice(0, n).map((x, i) => ({ x, kind: ['def', 'pic', 'listen'][i % 3] })), i: 0, right: 0, atFire };
    if (atFire) PS.sim.advanceMinutes(15, { exertion: 0.02 });
    PS.ui.openModal('reviewModal'); renderReview();
  }
  function options(x) {
    const others = allWords().filter(o => o.w !== x.w).sort(() => Math.random() - 0.5).slice(0, 3).map(o => o.w);
    return others.concat(x.w).sort(() => Math.random() - 0.5);
  }
  function renderReview() {
    const el = document.getElementById('reviewBody'); if (!el || !R) return;
    if (R.i >= R.list.length) {
      const s = PS.state.get(); s.vitals.morale = Math.min(100, s.vitals.morale + R.right * (R.atFire ? 2 : 1)); PS.state.saveGame(); PS.ui.updateHUD();
      el.innerHTML = `<div class="card"><div class="card-title">Done: ${R.right} / ${R.list.length}</div><div class="card-desc">${R.right === R.list.length ? 'Perfect. ' : ''}Words you missed come back sooner; the ones you know wait longer.${R.atFire ? ' The fire crackles; your mind is calmer (+morale).' : ''}</div></div><button class="btn btn-gold" style="margin-top:8px;" onclick="PS.ui.closeModal('reviewModal')">Close</button>`;
      R = null; return;
    }
    const q = R.list[R.i], x = q.x, opts = q.opts || (q.opts = options(x));
    let prompt = '';
    if (q.kind === 'def') prompt = `<div class="rv-q">Which word means: <em>“${esc(x.def)}”</em>?</div>`;
    else if (q.kind === 'pic') prompt = `<div class="lens rv-pic">${PS.guide.picture(x.plant, x.part)}</div><div class="rv-q">${esc(x.sentence.replace(new RegExp(x.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '_____'))}</div>`;
    else { prompt = `<div class="rv-q">Listen and choose the word you hear. <button class="btn btn-sm" onclick="PS.notebook.speak(${esc(JSON.stringify(x.w))})">🔊 Play again</button></div>`; setTimeout(() => speak(x.w), 250); }
    el.innerHTML = `<div class="card-desc" style="margin-bottom:6px;">Question ${R.i + 1} / ${R.list.length}</div>${prompt}<div class="rv-opts">` +
      opts.map((o, k) => `<button class="btn rv-opt" onclick="PS.notebook.answer(${k})">${esc(o)}</button>`).join('') + `</div><div id="rvFeedback"></div>`;
  }
  function answer(k) {
    if (!R) return; const q = R.list[R.i], x = q.x, ok = q.opts[k] === x.w, day = PS.state.get().day;
    if (ok) { R.right++; x.right++; x.box = Math.min(5, x.box + 1); snd('discover'); } else { x.wrong++; x.box = 1; snd('deny'); }
    x.due = day + BOX_DAYS[x.box];
    document.querySelectorAll('.rv-opt').forEach((b, i) => { b.disabled = true; if (q.opts[i] === x.w) b.classList.add('btn-active'); else if (i === k) b.classList.add('btn-coral'); });
    document.getElementById('rvFeedback').innerHTML = `<div class="card" style="margin-top:8px;"><div class="card-desc"><strong>${esc(x.w)}</strong> ${sayBtn(x.w)}: ${esc(x.def)}<br><em>${esc(x.sentence)}</em></div></div><button class="btn btn-gold" style="margin-top:8px;" onclick="PS.notebook.next()">Next →</button>`;
    PS.state.saveGame();
  }
  function next() { if (R) { R.i++; renderReview(); } }

  /* ---------- Writing: describe an identified plant in your own words ---------- */
  function keywords(plantId) {
    const p = PS.DATA.PLANTS[plantId], L = PS.guide.LENS[plantId] || {}, k = new Set();
    Object.values(L).forEach(v => v.w.forEach(([w]) => k.add(w.toLowerCase())));
    PS.DATA.KEY_TRAITS.forEach(t => (p.key[t.id] || []).forEach(v => String(t.opts[v] || '').toLowerCase().split(/[^a-z-]+/).forEach(x => { if (x.length > 4 && !['crown', 'nothing', 'special', 'there', 'their', 'single', 'little'].includes(x)) k.add(x); })));
    return [...k];
  }
  const stem = w => w.toLowerCase().replace(/(ies|es|s|ed|ing)$/, '').slice(0, 6);
  function writeEntry(plantId) {
    const ta = document.getElementById('journalText'), out = document.getElementById('journalOut'); if (!ta || !out) return;
    const text = ta.value.trim(), words = text.split(/\s+/).filter(Boolean);
    if (words.length < 12) { out.innerHTML = '<div class="card-desc">Write at least 12 words: what the leaf, the bark or stem and the fruit look like.</div>'; return; }
    const K = keywords(plantId), stems = new Set(words.map(stem)), lower = text.toLowerCase();
    const seen = new Set(), uniq = arr => arr.filter(k => { const st = stem(k); if (seen.has(st)) return false; seen.add(st); return true; });
    const hits = uniq(K.filter(k => k.includes(' ') ? lower.includes(k) : stems.has(stem(k)))), miss = uniq(K.filter(k => !hits.includes(k))).slice(0, 6);
    PS.sim.advanceMinutes(10, { exertion: 0.02 });
    const N = nb(), s = PS.state.get(); N.entries.push({ plant: plantId, day: s.day, text, hits });
    if (hits.length >= 3) s.vitals.morale = Math.min(100, s.vitals.morale + 3);
    PS.state.saveGame(); PS.ui.updateHUD(); snd(hits.length >= 3 ? 'discover' : 'study');
    out.innerHTML = `<div class="card" style="margin-top:6px;"><div class="card-desc"><strong>${hits.length >= 5 ? 'A precise description!' : hits.length >= 3 ? 'Good field notes.' : 'A start.'}</strong> Key words you used: ${hits.length ? hits.map(h => `<b>${esc(h)}</b>`).join(', ') : 'none yet'}.` +
      (miss.length ? `<br>You could also use: ${miss.map(m => `<i>${esc(m)}</i>`).join(', ')}.` : '') + `<br>Saved in your Field Notebook. ${sayBtn(text, 'Hear your text read aloud')}</div></div>`;
  }
  function journalCard(plantId) {
    const n = (nb() || { entries: [] }).entries.filter(e => e.plant === plantId).length;
    return `<div class="card" style="margin-bottom:8px;"><div class="card-title"><span>✍️ Field journal</span>${n ? `<span class="tag tag-good">${n} entr${n > 1 ? 'ies' : 'y'}</span>` : ''}</div>
      <div class="card-desc">Describe this plant in English, as a botanist would: leaf, bark or stem, fruit, sap, where it grows, how it is used. (10 min)</div>
      <textarea id="journalText" class="journal-ta" rows="3" placeholder="The leaves are …"></textarea>
      <button class="btn btn-sm btn-gold" onclick="PS.notebook.writeEntry('${plantId}')">Write it down</button><div id="journalOut"></div></div>`;
  }

  return { speak, sayBtn, addFromLens, renderTab, startReview, answer, next, writeEntry, journalCard, dueCount: () => dueWords().length, wordCount: () => allWords().length };
})();
