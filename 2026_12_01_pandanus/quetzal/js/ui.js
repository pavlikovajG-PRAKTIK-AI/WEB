/* Quetzal Divide: drawing of the permanent parts of the screen (status bar, profile, map, notebook, help). */
window.QD = window.QD || {};
QD.ui = (function () {
  const $ = s => document.querySelector(s), S = () => QD.state.get();
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clock = m => { m = Math.round(m) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const SUNSET = 1075, SUNRISE = 345;      // about 17:55 and 5:45 in central Costa Rica in March
  let tt = 0;
  function toast(t) { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(tt); tt = setTimeout(() => { e.className = ''; }, 5200); }

  const stage = n => QD.STAGES[(n || S().stage) - 1];
  // position within the stage: { lat, lon, alt }, interpolated along the track
  function where(st, km) {
    const p = st.pts, L = [0];
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot((p[i][0] - p[i - 1][0]) * 1.1057, (p[i][1] - p[i - 1][1]) * 1.0968));
    const d = Math.max(0, Math.min(1, km / st.km)) * L[L.length - 1]; let i = 1; while (i < p.length - 1 && L[i] < d) i++;
    const f = L[i] > L[i - 1] ? (d - L[i - 1]) / (L[i] - L[i - 1]) : 0, m = k => p[i - 1][k] + (p[i][k] - p[i - 1][k]) * f;
    return { lat: m(0), lon: m(1), alt: m(2) };
  }
  const total = () => QD.STAGES.reduce((a, x) => a + x.km, 0);
  const walked = () => QD.STAGES.slice(0, S().stage - 1).reduce((a, x) => a + x.km, 0) + S().km;
  const count = () => Object.keys(S().found).length;
  function weight() {
    const s = S(); let w = QD.BASE.water + s.food * QD.BASE.ration + s.bars * QD.BASE.bars / 4;
    QD.KIT.forEach(k => { if (!k.days && (k.need || s.kit[k.id])) w += k.kg; });
    return w;
  }

  function hud() {
    const s = S(), h = $('#hud');
    if (!s || s.phase === 'title' || s.phase === 'pack') { h.hidden = true; $('#profile').hidden = true; return; }
    h.hidden = false; $('#profile').hidden = false;
    const w = weight(), left = SUNSET - s.minute, day = Math.min(100, Math.max(0, (s.minute - SUNRISE) / (SUNSET - SUNRISE) * 100));
    h.innerHTML = `<div class="stat"><b>Day ${s.day}</b><span>of 20</span></div>
      <div class="stat wide"><b>${clock(s.minute)}</b><span>${left > 0 ? 'sunset in ' + Math.floor(left / 60) + ' h ' + Math.round(left % 60) + ' min' : 'after sunset'}</span><i class="bar sun"><i style="width:${day}%"></i></i></div>
      <div class="stat"><b>${s.rain ? 'Rain' : 'Dry'}</b><span>${s.wet ? 'you are wet' : 'clothes dry'}</span></div>
      <div class="stat wide"><b>Energy ${Math.round(s.energy)}</b><span>${s.energy > 60 ? 'fit' : s.energy > 30 ? 'tired' : 'exhausted'}</span><i class="bar ${s.energy > 30 ? '' : 'low'}"><i style="width:${s.energy}%"></i></i></div>
      <div class="stat"><b>Food: ${+s.food.toFixed(1)}</b><span>days, ${s.bars} bars</span></div>
      <div class="stat"><b>${w.toFixed(1)} kg</b><span class="${w > 12 ? 'warn' : ''}">${w > 12 ? 'heavy: slower' : 'pack'}</span></div>
      <div class="stat"><b>${count()} / 50</b><span>species named</span></div>
      <nav><button data-do="book">Notebook <kbd>N</kbd></button><button data-do="map">Map <kbd>M</kbd></button><button data-do="help">Help <kbd>F2</kbd></button><button data-do="save">Save <kbd>Ctrl+S</kbd></button><button data-do="load">Load</button></nav>`;
    profile();
  }

  function profile() {
    const s = S(), W = 1200, H = 74, T = total(), y = m => H - 14 - m / (QD.HARD ? 3400 : 2500) * (H - 24);
    let x = 0, bands = '', line = [], ticks = '';
    QD.STAGES.forEach(st => {
      const x0 = x / T * W, x1 = (x + st.km) / T * W;
      const pts = []; for (let i = 0; i <= 12; i++) pts.push([x0 + (x1 - x0) * i / 12, y(where(st, st.km * i / 12).alt)]);
      bands += `<path d="M${x0},${H - 14} L${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' L')} L${x1},${H - 14}Z" fill="${QD.ZONES[st.zone].color}" opacity="${st.n < s.stage ? 0.95 : st.n === s.stage ? 0.7 : 0.28}"/>`;
      line = line.concat(pts); ticks += `<text x="${(x0 + x1) / 2}" y="${H - 1}" class="${st.n === s.stage ? 'now' : ''}">${st.n}</text>`; x += st.km;
    });
    const px = Math.max(8, Math.min(W - 8, walked() / T * W)), py = y(where(stage(), s.km).alt);
    $('#profile').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Height profile of the crossing with your position">${bands}<circle cx="${px}" cy="${py - 5}" r="6" fill="#fff" stroke="#a3152e" stroke-width="3.5"/>${ticks}</svg><span>Caribbean</span><span>${Math.round(walked())} of ${Math.round(T)} km, ${Math.round(where(stage(), s.km).alt)} m above the sea</span><span>Pacific</span>`;
  }

  // The map image covers 9.20-10.35 N and 84.25-83.00 W, one grid cell of 0.01 degree = 10 px
  const mx = lon => (lon + 84.25) * 1000 + 5, my = lat => (10.35 - lat) * 1000 + 5;
  function mapSvg(zoom) {
    const s = S(), st = stage(), here = where(st, s.km), end = st.pts[st.pts.length - 1];
    const done = []; QD.STAGES.slice(0, s.stage - 1).forEach(a => a.pts.forEach(p => done.push([mx(p[1]), my(p[0])])));
    for (let i = 0; i <= 10; i++) { const p = where(st, s.km * i / 10); done.push([mx(p.lon), my(p.lat)]); }
    const a = [mx(here.lon), my(here.lat)], b = [mx(end[1]), my(end[0])], near = st.km - s.km < 0.5;
    let vb = [0, 0, 1260, 1160], k = 1.25;
    if (zoom) { const r = Math.max(70, Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.05), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; vb = [c[0] - r, c[1] - r * 0.75, 2 * r, 1.5 * r]; k = r / 500; }
    const L = (x, y, t, c) => `<text x="${x}" y="${y}" font-size="${30 * k}" class="${c || ''}" stroke-width="${7 * k}">${t}</text>`, km5 = 5 / 1.0968 * 10, sx = vb[0] + 40 * k, sy = vb[1] + vb[3] - 34 * k;
    return `<svg class="map" viewBox="${vb.join(' ')}" role="img" aria-label="Map with your position and the next camp"><image href="img/mapa.jpg" x="0" y="0" width="1260" height="1160"/>
      <polyline points="${done.map(p => p.join(',')).join(' ')}" fill="none" stroke="#a3152e" stroke-width="${6 * k}" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${b[0]}" cy="${b[1]}" r="${13 * k}" fill="#0b6b4f" stroke="#fff" stroke-width="${4 * k}"/>${near ? '' : L(b[0] + 20 * k, b[1] + 26 * k, s.stage === 16 ? 'the Pacific beach' : 'next camp')}
      <circle cx="${a[0]}" cy="${a[1]}" r="${13 * k}" fill="#fff" stroke="#a3152e" stroke-width="${6 * k}"/>${L(a[0] + 20 * k, a[1] - 14 * k, near ? 'you, at the camp' : 'you')}
      <g transform="translate(${vb[0] + vb[2] - 60 * k} ${vb[1] + 66 * k}) scale(${k})"><path d="M0,-40 L13,18 L0,8 L-13,18Z" fill="#1c2621"/><text x="0" y="52" text-anchor="middle" font-size="32" stroke-width="7">N</text></g>
      <path d="M${sx},${sy} h${km5}" stroke="#1c2621" stroke-width="${6 * k}"/>${L(sx, sy - 14 * k, '5 km')}${zoom ? '' : L(925, 235, 'CARIBBEAN SEA', 'sea') + L(30, 1050, 'PACIFIC OCEAN', 'sea')}</svg>`;
  }

  function open(html, cls) { const o = $('#overlay'); o.innerHTML = `<div class="sheet ${cls || ''}" role="dialog" aria-modal="true"><button class="x" data-do="close" aria-label="Close">×</button>${html}</div>`; o.hidden = false; o.scrollTop = 0; const x = o.querySelector('.x'); if (x) x.focus(); }
  function close() { $('#overlay').hidden = true; $('#overlay').innerHTML = ''; }

  function photo(id, big) {
    const p = QD.PHOTOS[id], sp = QD.SPECIES[id]; if (!p) return '';
    return `<figure class="photo ${big ? 'big' : ''}"><img src="img/foto/${id}.jpg" alt="Photograph: ${esc(sp[1])}" loading="lazy"><figcaption>${p.n ? esc(p.n) + ' ' : ''}Photo: ${esc(p.a)}, <a href="${esc(p.u)}" target="_blank" rel="noopener">${esc(p.s || 'Wikimedia Commons')}</a>, ${p.lu ? `<a href="${esc(p.lu)}" target="_blank" rel="noopener">${esc(p.l)}</a>` : esc(p.l)}</figcaption></figure>`;
  }
  const taskOf = id => Object.keys(QD.QUIZ).find(k => QD.QUIZ[k].steps.some(q => q.sp === id));
  const sources = k => (QD.TASKS[k] || [0, 0, []])[2].map(x => `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a>`).join(', ');

  function book(id) {
    const s = S();
    if (id) {
      const sp = QD.SPECIES[id], k = taskOf(id);
      return open(`<button class="back" data-do="book">← All species</button><h2>${esc(sp[1])}</h2><p class="sci">${esc(sp[0])}</p><div class="two"><div>${photo(id, 1) || `<img class="ill" src="img/${QD.QUIZ[k].img[0]}.jpg" alt="Drawing">`}</div><div><p class="big">${esc(sp[3])}</p><p>Named on Day ${s.found[id]}.</p><p class="src">Sources: ${sources(k)}</p></div></div>`);
    }
    const on = i => s.hard || s.found[i] || !QD.QUIZ[taskOf(i)].hard;
    let h = `<h2>Notebook</h2><p class="lead">${count()} species named. The aim is to name 50 on the crossing. On this route you can meet ${Object.keys(QD.SPECIES).filter(on).length}.</p>`;
    for (const g in QD.GROUPS) {
      const ids = Object.keys(QD.SPECIES).filter(i => QD.SPECIES[i][2] === g && on(i)), n = ids.filter(i => s.found[i]).length;
      h += `<h3>${QD.GROUPS[g]} <small>${n} of ${ids.length}</small></h3><div class="grid">` + ids.map(i => s.found[i]
        ? `<button class="cardlet" data-sp="${i}"><img src="${QD.PHOTOS[i] ? 'img/foto/' + i : 'img/' + QD.QUIZ[taskOf(i)].img[0]}.jpg" alt="" loading="lazy"><b>${esc(QD.SPECIES[i][1])}</b><em>${esc(QD.SPECIES[i][0])}</em></button>`
        : '<div class="cardlet empty"><span>?</span><b>Not yet named</b></div>').join('') + '</div>';
    }
    open(h, 'widest');
  }
  function map() {
    const s = S(), st = stage();
    open(`<h2>Map</h2><p class="lead">Day ${s.day}, stage ${s.stage} of 16: ${esc(st.title)}. ${st.km - s.km < 0.05 ? 'You are at the camp.' : (st.km - s.km).toFixed(1) + ' km to the next camp.'}</p><div class="two maps"><div>${mapSvg(true)}</div><div>${mapSvg(false)}</div></div>`, 'widest');
  }
  function help() {
    open(`<h2>How to play</h2><div class="cols">
      <h3>The aim</h3><p>Walk from the Caribbean to the Pacific in at most 20 days, without a serious injury and without being seen by anyone, and arrive with at least 50 species in your notebook.</p>
      <h3>Naming species</h3><p>Look at the picture, read the clues and answer. A first mistake costs time and gives you a hint. After a second one the evidence is gone. A species you have missed may turn up again while you are still in the same zone.</p>
      <h3>Pace</h3><p>Walking carefully is slow but sure. Hurrying saves time, costs energy, and you may walk past an animal without noticing it. Hurrying when you are exhausted leads to falls.</p>
      <h3>Evening</h3><p>Reach camp before sunset, which is at about 17:55. Inspect a sleeping place before you trust it. Make your water safe and look for food while there is still light, keep your observations for the dark, then sleep. What you catch or gather is eaten fresh that evening and spares the food in your pack. Only what is left over goes into the pack, up to 12 kg.</p>
      <h3>Food and energy</h3><p>A day on the trail costs about 2,600 to 3,100 kilocalories, more with a heavy pack or a steep climb. What you do not eat, you take from your own body. It can lend you a good deal, but you will feel it. Food alone does not restore your strength: a good night in a sound shelter gives you more than a full meal. When your energy falls below 40, you can eat protein bars on the way.</p>
      <h3>Weight</h3><p>Above 12 kg you walk more slowly and tire sooner. You cannot carry more than 15 kg.</p>
      <h3>In danger</h3><p>If the crossing ends badly, you can start again from the last morning.</p>
      <h3>Keys</h3><p><kbd>1</kbd> to <kbd>6</kbd> choose, <kbd>Enter</kbd> goes on, <kbd>N</kbd> notebook, <kbd>M</kbd> map, <kbd>F2</kbd> help, <kbd>Esc</kbd> closes a window, <kbd>Ctrl+S</kbd> saves the game to a file. The game also saves itself in this browser.</p>
      <h3>What is real</h3><p>The heights along the route come from satellite elevation data; the distances are estimates based on the same grid. The facts about species come from the sources listed with each one. Whether this route can really be walked has not been checked. The energy you use is calculated from your weight, your load, your speed and the climb, with the Pandolf equation for walking under a load; the energy in bananas, blackberries and peach palm fruit comes from published tables. How much you find to eat, the energy in palm grubs and the chance of rain are estimates. The drawings were made with AI and checked against descriptions; the photographs are real. Animals and plants without a drawing are described in words, and you see the photograph once you have named them.</p>
      <h3>Not a survival guide</h3><p>Never handle or eat a wild plant or animal because of something you have seen here. The rules of real national parks may be stricter than the rules of this game.</p></div>
      <p><button data-do="restart">Start a new crossing</button></p>`, 'widest');
  }
  return { $, esc, clock, SUNSET, SUNRISE, toast, stage, where, total, walked, count, weight, hud, mapSvg, open, close, photo, sources, book, map, help };
})();
