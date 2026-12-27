/* Quetzal Divide: the course of the game: packing, marching, tasks, events, camp, night, end. */
(function () {
  const U = QD.ui, { $, esc } = U, ST = QD.state, S = () => ST.get();
  const LIMIT = 20;
  let T = null;                                   // the task on the screen (not saved; mistakes are, in s.tries)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const zone = () => QD.ZONES[U.stage().zone];

  /* ---- drawing ---- */
  function show(html, img, cls) {
    $('#main').className = cls || '';
    $('#main').innerHTML = (img ? `<div class="scene">${img}</div>` : '') + `<section class="panel">${html}</section>`;
    U.hud(); window.scrollTo(0, 0); ST.save();
  }
  const pic = (n, alt) => `<img src="img/${n}.jpg" alt="${esc(alt || '')}">`;
  const land = () => pic(zone().img, zone().name) + `<span class="place">${esc(zone().name)}${zone().credit ? ` <small>${zone().credit}</small>` : ''}</span>`;
  const draw = (z, i) => z.img[i || 0] ? pic(z.img[i || 0], 'Drawing for this observation') : land();   // encounters without a drawing are told in words
  const btns = list => `<div class="choices">${list.map((b, i) => `<button data-c="${b.v != null ? b.v : i}" ${b.off ? 'disabled' : ''} class="${b.cls || ''}"><kbd>${i + 1}</kbd><span><b>${b.html || esc(b.t)}</b>${b.d ? `<small>${esc(b.d)}</small>` : ''}</span></button>`).join('')}</div>`;
  const go = (t, v) => `<div class="choices"><button class="main" data-c="${v || 'go'}" data-enter="1"><span><b>${esc(t)}</b></span></button></div>`;
  let handler = null;
  const on = f => { handler = f; };

  /* ---- body and time ---- */
  function spend(min) { S().minute += min; }
  function energy(d) { const s = S(); s.energy = clamp(s.energy + d, 0, 100); if (s.energy <= 0 && !s.over) { over('collapse'); return false; } return true; }
  const hurt = e => { const x = S().kit.aid ? e / 2 : e; toll('harm', x); return x; };
  // what has worn the walker out lately (halved every night); named when the crossing ends in collapse
  function toll(k, x) { const t = S().toll; t[k] = (t[k] || 0) + Math.max(0, x); }
  const WORN = { food: 'too little food', sleep: 'bad nights', load: 'a pack above 12 kg', pace: 'hurrying', harm: 'falls, bites and other injuries' };
  // kilocalories of the whole day (walking, 8 hours asleep, the rest of the day at camp), and of the day up to now
  const dayUse = () => { const s = S(), W = QD.BASE.body; return s.burn + 8 * W * 0.95 + Math.max(0, 16 - s.walkH) * W * 2; };
  const soFar = () => { const s = S(); return s.burn + Math.max(0, (s.minute - 330) / 60 - s.walkH) * QD.BASE.body * 2; };
  const kcalText = x => (Math.round(x / 50) * 50).toLocaleString('en-GB');
  function eatBars() { const s = S(); s.bars -= 2; s.ate += 600; energy(6); }
  function note(t) { S().log.push([S().day, S().minute, t]); }

  /* ---- title and packing ---- */
  function title() {
    const has = ST.has() && ST.load() && S().phase !== 'title'; if (!has) ST.set(ST.fresh());
    $('#hud').hidden = $('#profile').hidden = true; $('#main').className = 'title';
    $('#main').innerHTML = `<div class="hero">${pic('d10_kvesal', 'A resplendent quetzal')}</div><section class="panel"><p class="over">Pandanus</p><h1>Quetzal Divide</h1><p class="lead">Costa Rica, 1 March. Before you begin your degree in biology, you want to know whether you can read a forest. You have twenty days to walk from the Caribbean to the Pacific.</p>
      <p>Nobody must see you, and nobody will help you. You carry what you need, sleep where you can, and write down every species that you can name with certainty. Fifty will do.</p>
      <div class="choices">${has ? `<button class="main" data-c="cont" data-enter="1"><span><b>Continue: day ${S().day}, ${U.count()} species</b></span></button>` : ''}<button class="${has ? '' : 'main'}" data-c="new" ${has ? '' : 'data-enter="1"'}><span><b>New crossing</b></span></button><button data-c="file"><span><b>Load a saved game</b></span></button></div><p class="src"><a href="../index.html">All Pandanus games</a></p></section>`;
    on(v => { if (v === 'cont') resume(); else if (v === 'file') SaveFile.load(); else route(); });
  }
  function route() {
    ST.set(ST.fresh()); $('#hud').hidden = $('#profile').hidden = true;
    $('#main').className = 'wide'; $('#main').innerHTML = `<section class="panel"><h2>Which way over the mountains?</h2><p class="lead">Both routes begin at the same beach and reach the Pacific in sixteen stages. They part in the cloud forest of Tapantí.</p>${btns([
      { v: 'pass', t: 'The pass', d: '173 km. The highest point is about 2,400 m, in the oak forest.', cls: 'main' }, { v: 'hard', t: 'Hard: the páramo', d: '177 km and a thousand metres more to climb. Over a bare ridge at 3,359 m, with a night close to freezing at 3,000 m.' }]).replace('data-c="pass"', 'data-c="pass" data-enter="1"')}</section>`;
    on(v => { const s = ST.fresh(); s.hard = v === 'hard'; ST.set(s); QD.KIT.forEach(k => { s.kit[k.id] = !!(k.need || k.def); }); pack(); });
  }
  function pack() {
    const s = S(); s.phase = 'pack'; s.food = 4 + QD.KIT.reduce((a, k) => a + (k.days && s.kit[k.id] ? k.days : 0), 0);
    const w = U.weight();
    show(`<h2>What goes into the pack?</h2><p class="lead">Every gram walks ${Math.round(U.total())} kilometres with you.${s.hard ? ' You will spend a night at 3,000 metres, close to freezing: think about what lies between you and the ground.' : ''} Above 12 kg you slow down; above 15 kg you do not leave at all.</p>
      <div class="kit">${QD.KIT.map(k => `<label class="${k.need ? 'need' : ''}"><input type="checkbox" data-kit="${k.id}" ${k.need || s.kit[k.id] ? 'checked' : ''} ${k.need ? 'disabled' : ''}><b>${esc(k.name)}</b><i>${k.kg.toFixed(1)} kg</i><small>${esc(k.why)}</small></label>`).join('')}
      <label class="need"><input type="checkbox" checked disabled><b>Bottle with a litre of water</b><i>1.2 kg</i><small>You fill it again every evening.</small></label><label class="need"><input type="checkbox" checked disabled><b>Food for four days and four protein bars</b><i>2.7 kg</i><small>After that you live on what you find. The bars are for the worst day.</small></label></div>
      <div class="scale"><i style="width:${w / 15 * 100}%" class="${w > 12 ? 'heavy' : ''}"></i><b>${w.toFixed(1)} kg</b><span style="left:80%">12</span><span style="left:98%">15</span></div>${go('Shoulder the pack and go')}`, '', 'wide');
    on(() => startStage());
  }

  /* ---- a stage ---- */
  function startStage() {
    const s = S(), n = s.stage; s.phase = 'march'; s.km = 0; s.qi = 0; s.stageDone = 0; s.camp = null;
    const ids = Object.keys(QD.QUIZ).filter(k => parseInt(k, 10) === n && (!QD.QUIZ[k].hard || s.hard)), at = a => ids.filter(k => QD.QUIZ[k].at === a), task = k => ({ t: 'task', id: k });
    const free = ids.filter(k => !QD.QUIZ[k].at), mid = free.filter(k => !QD.QUIZ[k].quick).map(task);
    free.filter(k => QD.QUIZ[k].quick).forEach((k, i) => mid.splice(2 * i + 1, 0, task(k)));   // short encounters between the long ones
    const evs = Object.keys(QD.EVENTS).filter(e => QD.EVENTS[e].stage === n);
    evs.forEach(e => { if (!QD.EVENTS[e].rainOnly || s.rain) mid.splice(n === 12 || n === 16 ? 1 : Math.min(2, mid.length), 0, { t: 'event', id: e }); });
    s.queue = at('dawn').map(task).concat([{ t: 'nav' }], mid, at('dusk').map(task));
    addMissed();
    const N = s.queue.length, d = at('dawn').length;
    s.queue.forEach((q, i) => { q.km = i <= d ? 0 : U.stage().km * (i - d) / (N - d); });
    s.night = at('night'); ST.morning(); intro();
  }
  // a species missed earlier in the same zone can turn up once more
  function addMissed() {
    const s = S(), z = U.stage().zone, m = s.missed.filter(k => QD.STAGES[parseInt(k, 10) - 1].zone === z && !QD.QUIZ[k].at && parseInt(k, 10) < s.stage && !named(k)).slice(0, 2);
    m.forEach(k => { s.queue.splice(Math.min(3, s.queue.length), 0, { t: 'task', id: k, again: 1 }); s.missed = s.missed.filter(x => x !== k); });
  }
  const named = k => QD.QUIZ[k].steps.filter(q => q.sp).every(q => S().found[q.sp]);
  function intro() {
    const s = S(), st = U.stage(); s.phase = 'intro';
    show(`<p class="over">Day ${s.day} · stage ${s.stage} of 16${s.hard ? ' · Hard' : ''}</p><h2>${esc(st.title)}</h2><p class="lead">${esc(st.intro)}</p>
      <ul class="facts"><li><b>${st.km} km</b> to the next camp</li><li><b>${st.pts[0][2]} → ${st.pts[st.pts.length - 1][2]} m</b> above the sea</li><li><b>${s.rain ? 'Rain' : 'Dry'}</b> ${s.rain ? 'since before dawn' : 'for the moment'}</li></ul>
      ${s.day > 16 ? '<p class="alert">You are behind plan. Your strength is running out faster than before, and after Day 20 it will be gone.</p>' : ''}${go('Set out')}`, land());
    on(() => { s.phase = 'march'; step(); });
  }
  function resume() { const s = S(); ({ pack, intro, camp, over: end, won: end, night: camp }[s.phase] || step)(); }

  // the next thing on the way
  function step() {
    const s = S(); if (s.over) return end(); s.phase = 'march';
    const q = s.queue[s.qi];
    if (q && s.km >= q.km - 0.01) return q.t === 'nav' ? nav() : q.t === 'event' ? event(q) : task(q);
    if (!q && s.km >= U.stage().km - 0.01) return arrive();
    if (s.minute >= U.SUNSET + 60) return arrive(true);
    march(q ? q.km : U.stage().km);
  }
  const PACE = { careful: [1.55, 3.5, 'Walk carefully', 'You notice everything.'], steady: [1.95, 4, 'Walk steadily', ''], hurry: [2.6, 6.5, 'Hurry', 'You tire quickly and may miss things.'] };
  function legCost(km, p) {
    const s = S(), st = U.stage(), up = Math.max(0, U.where(st, s.km + km).alt - U.where(st, s.km).alt), heavy = U.weight() > 12 ? 1.25 : 1;
    const h = km / (PACE[p][0] * (s.rain ? 0.9 : 1) / heavy) + up / 700;
    // kilocalories: Pandolf equation (terrain factor 1.5, heavy brush) plus lifting body and pack at 25 per cent efficiency
    const W = QD.BASE.body, L = U.weight(), flat = km / (PACE[p][0] * (s.rain ? 0.9 : 1) / heavy), v = km / flat / 3.6 || 0;
    const kcal = ((1.5 * W + 2 * (W + L) * (L / W) ** 2) * h + 1.5 * (W + L) * 1.5 * v * v * flat) * 3600 / 4184 + (W + L) * 9.81 * up / 0.25 / 4184;
    // a heavy pack tires you through the longer hours; it is not counted a second time
    const e = h * PACE[p][1] * (s.day > 16 ? 1.35 : 1) + up / 160;
    return { h, kcal, v: v * 3.6, min: h * 60, e, load: heavy > 1 ? flat * 0.2 * PACE[p][1] : 0, pace: p === 'hurry' ? h * 2.5 : 0 };
  }
  function march(to) {
    const s = S(), km = to - s.km, late = s.minute > U.SUNSET - 90;
    const say = s.minute > U.SUNSET ? 'It is dark. Every root is a trap now.' : late ? 'The light is turning yellow. You should be thinking about a place to sleep.' : s.rain ? 'Rain drums on the leaves. The path is a small stream.' : ['The path is no more than a line where animals have walked.', 'Something moves in the leaves, stops, and moves on.', 'You stop to drink and listen.', 'Roots, mud, roots, and now and then a patch of sun.'][(s.stage + s.qi) % 4];
    const weak = legCost(km, 'careful').e >= s.energy, warn = e => e >= s.energy ? ' You do not have the strength for this.' : s.energy - e < 12 ? ' This will leave you close to collapse.' : '';
    show(`<p class="over">${esc(U.stage().title)}</p><h2>On the way</h2><p class="lead">${say}</p><p>The next ${km.toFixed(1)} km. ${(U.stage().km - s.km).toFixed(1)} km to camp.</p>` +
      btns(Object.keys(PACE).map(p => ({ v: p, t: PACE[p][2], d: `About ${legCost(km, p).v.toFixed(1)} km/h on the level, ${Math.round(legCost(km, p).min)} min. ` + PACE[p][3] + warn(legCost(km, p).e) })).concat(s.energy < 40 && s.bars > 1 ? [{ v: 'bar', t: 'Sit down and eat two protein bars', d: '15 min. ' + s.bars + ' left.' }] : [], weak || (s.km > 0 && s.minute > 840) ? [{ v: 'stop', t: 'Stop here for the night', d: 'You will finish this stage tomorrow.' }] : [])), land());
    on(p => {
      if (p === 'stop') return arrive(true);
      if (p === 'bar') { spend(15); eatBars(); return march(to); }
      const c = legCost(km, p); spend(c.min); s.burn += c.kcal; s.walkH += c.h; s.km = to; if (s.rain) s.wet = 1; toll('load', c.load); toll('pace', c.pace);
      if (!energy(-c.e)) return;
      const q = s.queue[s.qi];
      if (p === 'hurry' && s.energy < 22 && Math.random() < 0.3) return over('fall');
      if ((p === 'hurry' || s.minute > U.SUNSET + 20) && Math.random() < 0.12) { energy(-hurt(12)); if (s.over) return; U.toast('You slip on a root and twist your ankle.'); }
      if (p === 'hurry' && q && q.t === 'task' && Math.random() < 0.35) { s.missed.push(q.id); s.qi++; note('Hurried past something.'); return message('Something moved', 'Something rustled beside the path as you hurried by. By the time you turned round, it had gone. You will never know what it was, unless it crosses your path again.', step); }
      step();
    });
  }
  function message(h, t, next, img) { show(`<h2>${esc(h)}</h2><p class="lead">${esc(t)}</p>${go('Go on')}`, img || land()); on(next); }

  /* ---- compass ---- */
  const DIR = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  function nav() {
    const s = S(), st = U.stage(), a = st.pts[0], b = st.pts[st.pts.length - 1], ang = (Math.atan2((b[1] - a[1]) * 1.0968, (b[0] - a[0]) * 1.1057) * 180 / Math.PI + 360) % 360, right = Math.round(ang / 45) % 8;
    const opts = shuffle([right, (right + 2) % 8, (right + 6) % 8, (right + 4) % 8]).map(i => ({ v: i, t: DIR[i][0].toUpperCase() + DIR[i].slice(1) + ', about ' + i * 45 + '°' }));
    show(`<p class="over">Compass and map</p><h2>Which way?</h2><p class="lead">Find yourself on the map, find the next camp, and set the compass. In which general direction does the camp lie?</p>${btns(opts)}`, U.mapSvg(true), 'mapview');
    on(v => {
      s.qi++; spend(5);
      if (+v === right) return message('On course', `You set the needle and pick a tall tree to the ${DIR[right]} as your first mark.`, step);
      spend(70); energy(-6); if (!s.over) message('A long detour', `After more than half an hour the slope runs the wrong way. You check the compass again: the camp lies to the ${DIR[right]}. You have lost seventy minutes.`, step);
    });
  }

  /* ---- events ---- */
  function event(q) {
    const s = S(), e = QD.EVENTS[q.id], order = T && T.ev === q.id ? T.order : shuffle(e.c.map((_, i) => i)); T = { ev: q.id, order };
    show(`<p class="over">Decision</p><h2>${esc(e.title)}</h2><p class="lead">${esc(e.text)}</p>${btns(order.map(i => ({ v: i, t: e.c[i][0] })))}`, pic(e.img, e.title));
    on(v => {
      const c = e.c[+v], x = c[2]; s.qi++; T = null;
      if (x.end) return over('text', x.end);
      spend(x.min || 0); if (x.wet) s.wet = 1;
      if (x.km) { s.km = Math.min(U.stage().km, s.km + x.km); s.queue.forEach((k, i) => { if (i >= s.qi) k.km = Math.max(k.km, s.km); }); }
      energy(x.hurt ? -hurt(-x.energy) : x.energy || 0); if (!s.over) message(e.title, c[1], step, pic(e.img, e.title));
    });
  }

  /* ---- identification tasks ---- */
  function task(q, back) {
    const k = q.id, z = QD.QUIZ[k], s = S();
    if (!T || T.k !== k) { T = { k, i: 0, orders: z.steps.map(x => shuffle([0, 1, 2])), msg: '', out: [], lost: 0, tried: null, got: [], back, again: q.again }; }
    drawTask();
  }
  function drawTask() {
    const z = QD.QUIZ[T.k], st = z.steps[T.i], tx = QD.TASKS[T.k], two = z.img.length > 1;
    const img = two ? `<div class="pair">${z.img.map((n, i) => pic(n, 'Drawing for this observation') + `<em>${i ? 'second' : 'first'}</em>`).map(x => `<div>${x}</div>`).join('')}</div>` : draw(z);
    show(`<p class="over">Observation ${T.i + 1} of ${z.steps.length}${T.again ? ' · a second chance' : ''}</p><h2>${esc(tx[0])}</h2>${T.i === 0 ? `<p>${esc(tx[1])}</p>` : T.out.map(o => `<p class="noted">${esc(o)}</p>`).join('')}
      <p class="lead q">${esc(st.q)}</p>${T.msg ? `<p class="hint">${esc(T.msg)}</p>` : ''}${btns(T.orders[T.i].map(i => ({ v: i, t: st.a[i], off: T.tried === i, cls: T.tried === i ? 'wrong' : '' })))}`, img, 'task');
    on(answer);
  }
  function answer(v) {
    const s = S(), z = QD.QUIZ[T.k], st = z.steps[T.i], key = T.k + '/' + T.i + '/' + s.day; v = +v;
    const w = st.w && st.w[v];
    if (v !== 0 && w) {
      if (w.end) return over('text', w.end);
      energy(-hurt(w.cost)); if (s.over) return;
      T.out.push(w.t); T.lost++; if (st.sp) s.missed.push(T.k); return nextStep();
    }
    if (v !== 0) {
      spend(15);
      if (T.tried == null && !s.tries[key]) { s.tries[key] = 1; T.tried = v; T.msg = 'No. ' + (st.h || 'Look again.'); return drawTask(); }
      T.lost++; T.out.push('You are no longer sure, and the moment has passed. The answer: ' + st.a[0] + '.'); if (st.sp) s.missed.push(T.k); return nextStep();
    }
    T.out.push(st.a[0] + '.');
    if (st.sp) { if (!s.found[st.sp]) { s.found[st.sp] = s.day; T.got.push(st.sp); } else T.out.push('You already have this species in your notebook.'); }
    nextStep();
  }
  function nextStep() { T.tried = null; T.msg = ''; T.i++; if (T.i < QD.QUIZ[T.k].steps.length) return drawTask(); result(); }
  function result() {
    const s = S(), t = T, tx = QD.TASKS[t.k]; T = null; spend(QD.QUIZ[t.k].quick ? 10 : 25);
    if (t.lost === 0 || t.got.length) { s.stageDone++; s.done[t.k] = s.day; }
    if (!t.back) s.qi++; else s.night = s.night.filter(k => k !== t.k);
    t.got.forEach(i => note('Named ' + QD.SPECIES[i][1] + '.'));
    const have = QD.QUIZ[t.k].steps.filter(x => x.sp).map(x => x.sp).filter(i => s.found[i]);
    const next = t.back || step;
    if (!have.length) {
      show(`<h2>Not this time</h2>${t.out.map(o => `<p class="noted">${esc(o)}</p>`).join('')}<p class="lead">You leave the line in your notebook empty. A species counts only when you can name it from the evidence.</p>${go('Go on')}`, draw(QD.QUIZ[t.k]), 'task'); return on(next);
    }
    const f = have.map(i => U.photo(i, 1) || draw(QD.QUIZ[t.k], Math.min(have.indexOf(i), QD.QUIZ[t.k].img.length - 1))).join('');
    show(`<p class="over">${t.got.length ? 'New in your notebook: ' + U.count() + ' of 50' : 'In your notebook'}</p>${have.map(i => `<h2>${esc(QD.SPECIES[i][1])}</h2><p class="sci">${esc(QD.SPECIES[i][0])}</p><p class="${have.length > 1 ? '' : 'big'}">${esc(QD.SPECIES[i][3])}</p>`).join('')}
      ${t.lost ? t.out.slice(-1).map(o => `<p class="noted">${esc(o)}</p>`).join('') : ''}<p class="src">Sources: ${U.sources(t.k)}</p>${go('Go on')}`, f, 'task photos' + (have.length > 1 ? ' twin' : ''));
    on(next);
  }

  /* ---- camp ---- */
  function arrive(early) {
    const s = S(), st = U.stage(), alt = U.where(st, s.km).alt, set = zone() === QD.ZONES.paramo && alt > 2500 ? 'paramo' : alt < 400 ? 'low' : alt < 1400 ? 'hill' : 'high';
    const all = QD.SITES[set].map((_, i) => i), good = shuffle(all.filter(i => QD.SITES[set][i][2] === 2 && (QD.SITES[set][i][1] || s.kit.tarp)))[0];
    s.camp = { early: !!early, set, sites: shuffle([good].concat(shuffle(all.filter(i => QD.SITES[set][i][2] < 2)).slice(0, 2))), looked: {}, site: null, water: 0, fished: 0, fire: 0, alt, onward: !early && s.minute < 600 && s.stage < 16 && s.rested !== s.day };
    if (early) note('Stopped before the end of the stage.');
    camp();
  }
  const coco = () => [1, 2, 15, 16].includes(S().stage), pool = () => S().camp.alt < 1550;
  // plant food by height and zone, with records of fruit in March (docs/quetzal_podklady/jidlo_C.json). kcal per kg: USDA (banana 890, blackberry 430), Costa Rican samples of cooked peach palm fruit about 1,900
  function plantFood() {
    const s = S(), z = U.stage().zone, a = s.camp.alt;
    if (z === 'cloud' || z === 'slope' || z === 'paramo') return a > 1300 ? { t: 'Pick wild blackberries', d: '30 min. Sweet, but hardly any energy.', min: 30, p: 0.85, kg: [0.2, 0.2], k: 430, name: 'ripe blackberries' } : null;
    if (a < 300) return { t: 'Look for bananas growing wild', d: '45 min', min: 45, p: 0.75, kg: [0.6, 0.8], k: 890, name: 'bananas, without the skins' };
    if (z === 'foothill' && a < 1000) return { t: 'Gather peach palm fruit, pejibaye', d: '60 min to knock the fruit off the spiny palm with a long pole, then three hours in the pot: raw, it is caustic.' + (s.camp.fire ? '' : ' You need a fire.'), min: 60, p: 0.75, kg: [0.4, 0.6], k: 1900, name: 'peach palm fruit', boil: 1, off: !s.camp.fire };
    return null;
  }
  const grubs = () => S().camp.alt < 1200 && !['cloud', 'slope', 'paramo'].includes(U.stage().zone);
  function camp(msg) {
    const s = S(), c = s.camp; if (s.over) return end(); s.phase = 'camp';
    const P = QD.SITES[c.set], dark = s.minute > U.SUNSET, list = [];
    if (c.site == null) c.sites.forEach(i => {
      const p = P[i], build = p[1] ? 20 : s.kit.tarp ? (s.kit.machete ? 60 : 105) : 90;
      list.push({ v: 'look' + i, t: 'Inspect: ' + p[0].toLowerCase(), d: '10 min', off: c.looked[i] });
      list.push({ v: 'site' + i, t: 'Sleep there', d: p[1] ? 'Natural shelter, ' + build + ' min to prepare' : (s.kit.tarp ? 'Build a shelter with the tarpaulin, ' : 'Roof of leaves only, ') + build + ' min', cls: 'sub' });
    });
    if (c.site == null && c.onward) list.unshift({ v: 'onward', t: 'Walk on to the next stage today', d: 'It is still morning. Observations after dark at this camp will be missed.', cls: 'main' });
    if (c.site != null) {
      if (!c.water) { list.push({ v: 'tab', t: 'Fill the bottle and use water-purification tablets', d: 'For ' + s.tablets + ' more evening' + (s.tablets === 1 ? '' : 's') + ', 30 min', off: !s.kit.tablets || !s.tablets }); list.push({ v: 'boil', t: 'Light a fire and boil water', d: (s.rain ? 'Everything is wet: 90 min' : '50 min') + '. A fire also dries your clothes.', off: !s.kit.fire }); list.push({ v: 'raw', t: 'Drink from the stream as it is', d: 'No time at all' }); }
      else if (!c.fire && s.kit.fire) list.push({ v: 'fire', t: 'Light a fire', d: (s.rain ? '80 min' : '40 min') + '. It dries your clothes and keeps you warm.' });
      if (pool() && s.kit.line && c.fished < 3) list.push({ v: 'fish', t: c.fished ? 'Fish for one more hour' : 'Fish in the stream', d: '60 min' + (c.fire || c.fished ? '' : '. You need a fire to cook or smoke the catch.'), off: !c.fire });
      const pf = c.plant ? null : plantFood(); if (pf) list.push({ v: 'plant', t: pf.t, d: pf.d, off: pf.off });
      if (grubs() && s.kit.machete && !c.grub) list.push({ v: 'grub', t: 'Split a fallen palm and look for weevil grubs', d: '45 min' + (c.fire ? '' : '. You need a fire to roast them.'), off: !c.fire });
      if (c.alt > 1900 && !c.bed) list.push({ v: 'bed', t: 'Build a thick bed of grass and branches', d: '40 min. It keeps you off the cold ground.' });
      if (coco() && !c.coco) list.push({ v: 'coco', t: 'Collect fallen coconuts', d: '40 min. Two of them hold about a day\'s energy.' });
      (s.night || []).forEach(k => { if (!c.early) list.push({ v: 'night' + k, t: 'After dark: ' + QD.TASKS[k][0], d: 'An observation', cls: 'obs' }); });
      if ((s.food < 1 || s.energy < 40) && s.bars) list.push({ v: 'bar', t: 'Eat two protein bars', d: 'Your emergency supply: ' + s.bars + ' left', off: s.bars < 2 || c.bar });
      const last = s.stage === 16 && !c.early;
      if (last) list.push({ v: 'finish', t: 'Walk into the Pacific', d: 'The end of the crossing', cls: 'main' });
      else { list.push({ v: 'sleep', t: 'Sleep', d: 'Until first light', cls: 'main', off: !c.water }); if (!c.early && s.missed.some(k => QD.STAGES[parseInt(k, 10) - 1].zone === U.stage().zone) && s.day < LIMIT) list.push({ v: 'rest', t: 'Sleep, and stay here tomorrow', d: 'Costs a day and a day\'s food. You recover, and look again for what you missed.', off: !c.water }); }
    }
    const looked = c.sites.filter(i => c.looked[i] && c.site == null).map(i => `<p class="noted"><b>${esc(P[i][0])}.</b> ${esc(P[i][3])}</p>`).join('');
    show(`<p class="over">Camp ${s.stage}, ${Math.round(c.alt)} m${c.early ? ' · short of the planned camp' : ''}</p><h2>${c.site == null ? 'Where will you sleep?' : 'The evening'}</h2>
      ${msg ? `<p class="noted">${esc(msg)}</p>` : `<p class="lead">${c.site == null ? (dark ? 'It is dark, and you have only the circle of your torch.' : 'You drop the pack. Three places look possible. Not every one of them is what it seems.') : 'You have a roof. The rest of the evening is yours.'}</p>`}${c.site == null ? '' : `<p>By morning the day will have cost you about ${kcalText(dayUse())} kilocalories.${s.ate ? ' You have already eaten ' + kcalText(s.ate) + ' of them.' : ''} The rest comes from the food in your pack when you go to sleep.</p>`}${looked}${btns(list)}`, land(), c.site == null ? 'camp sites' : 'camp');
    on(campDo);
  }
  function campDo(v) {
    const s = S(), c = s.camp, P = QD.SITES[c.set];
    if (v === 'onward') { s.stage++; return startStage(); }
    if (v.startsWith('look')) { c.looked[v.slice(4)] = 1; spend(10); return camp(); }
    if (v.startsWith('site')) { const i = +v.slice(4), p = P[i]; c.site = i; spend((p[1] ? 20 : s.kit.tarp ? (s.kit.machete ? 60 : 105) : 90) * (s.minute > U.SUNSET ? 1.4 : 1)); energy(-2); return camp(p[2] === 2 ? 'A good place. You hang up the food and spread out your things.' : 'It will have to do. You are not sure about this place.'); }
    if (v === 'tab') { s.tablets--; c.water = 1; spend(30); return camp('You wait until the tablet has done its work. The water tastes like a swimming pool.'); }
    if (v === 'boil') { c.water = 1; c.fire = 1; s.wet = 0; spend(s.rain ? 90 : 50); return camp('The water has boiled, and your clothes are steaming beside the fire.'); }
    if (v === 'raw') { c.water = 2; return camp('It looks perfectly clear. That tells you nothing.'); }
    if (v === 'fire') { c.fire = 1; s.wet = 0; spend(s.rain ? 80 : 40); return camp('The fire catches at last. Your clothes begin to dry.'); }
    if (v === 'fish') { c.fished++; spend(60); energy(-1); const kg = Math.random() < 0.8 ? 0.2 + Math.random() * 1.4 : 0; return kg ? gain(kg * 600 / QD.BASE.kcal, `${kg.toFixed(1)} kg of fish: about ${Math.round(kg * 60) * 10} kilocalories once the bones are out. Good protein, but less energy than you hoped.`) : camp('An hour, and not one bite.'); }
    if (v === 'coco') { c.coco = 1; spend(40); return gain(1, 'Two coconuts open under your blows. You drink the water and keep the flesh: about 800 grams, and more than 2,500 kilocalories.'); }
    if (v === 'plant') {
      const f = plantFood(); c.plant = 1; spend(f.min); energy(-1); if (s.over) return;
      if (Math.random() > f.p) return camp('You search for as long as you dare. Nothing ripe within reach.');
      const kg = f.kg[0] + Math.random() * f.kg[1]; if (f.boil) c.pot = s.minute + 180;
      return gain(kg * f.k / QD.BASE.kcal, `${kg.toFixed(1)} kg of ${f.name}: about ${(Math.round(kg * f.k / 50) * 50).toLocaleString('en-GB')} kilocalories, mostly carbohydrate.${f.boil ? ' The pot will have to boil for three hours before you can eat or sleep.' : ''}`);
    }
    if (v === 'grub') {
      c.grub = 1; spend(45); energy(-1); if (s.over) return;
      return Math.random() < 0.75 ? gain(400 / QD.BASE.kcal, 'Fat, creamy-white grubs lie in tunnels in the soft heart of the palm. Roasted, they give you protein and fat, about 400 kilocalories. In Honduras, in Panama and in the Amazon people eat them too.') : camp('The palm is still hard and sound. No grubs tonight.');
    }
    if (v.startsWith('night')) { s.minute = Math.max(s.minute, U.SUNSET + 45); return task({ id: v.slice(5) }, () => camp()); }
    if (v === 'bed') { c.bed = 1; spend(40); return camp('You cut grass and thin branches until the bed is as thick as your forearm is long. It will be flat by morning, but dry.'); }
    if (v === 'bar') { c.bar = 1; eatBars(); return camp('Sweet, dry and wonderful.'); }
    if (v === 'finish') { s.phase = 'won'; ST.save(); return end(); }
    if (v === 'sleep' || v === 'rest') sleep(v === 'rest');
  }
  // found food is eaten fresh the same evening and spares the rations; only what is left over goes into the pack, up to 12 kg
  function gain(n, t) {
    const s = S(), K = QD.BASE.kcal, need = Math.max(0, (dayUse() - s.ate) / K), now = Math.min(n, need), left = n - now;
    const room = Math.max(0, (12 - U.weight()) / QD.BASE.ration + Math.min(s.food, need - now)), k = Math.min(left, room);
    s.ate += now * K; s.food += k;
    camp(t + (now > 0.02 ? ' You eat ' + (left > 0.05 ? 'your fill' : 'it all') + ' this evening and save the food in your pack.' : '') + (left > 0.05 ? (k > left - 0.05 ? ' The rest goes into the pack.' : k > 0.05 ? ' Some of the rest goes into the pack. You leave what would load it above 12 kg.' : ' You leave the rest: you are full, and your pack is heavy enough.') : ''));
  }
  function sleep(rest) {
    const s = S(), c = s.camp, q = QD.SITES[c.set][c.site][2], cold = zone().cold, out = []; s.phase = 'night';
    if (c.pot) s.minute = Math.max(s.minute, c.pot);
    // food
    let e = 0;
    const K = QD.BASE.kcal, used = dayUse(), want = used / K, eat = Math.min(s.food, Math.max(0, want - s.ate / K)), all = s.ate + eat * K, fed = Math.min(1, all / used), n = kcalText, eFood = -12 + 22 * fed;
    for (const k in s.toll) s.toll[k] /= 2;
    s.food = Math.max(0, s.food - eat); s.debt += used - all; s.used += used; s.eaten += all; s.burn = 0; s.walkH = 0; s.ate = 0; e += eFood; toll('food', 10 - eFood); toll('sleep', [26, 12, 0][q]);
    out.push(`The day cost you about ${n(used)} kilocalories. ` + (fed > 0.97 ? 'You eat as much as you burned, and feel human.' : fed > 0.05 ? `You had food for ${n(all)}, and your body lends you the rest.` : 'There is nothing to eat. You lie awake and think about bread.'));
    if (s.debt > 9000) { e -= Math.min(10, (s.debt - 9000) / 1500); out.push('You are getting thinner. Your belt is on a new hole, and hills that were easy a week ago are not easy now.'); }
    // sleep
    const late = s.minute > 1290;
    if (q === 2) { e += 28; out.push('The shelter stays dry. You sleep well.'); }
    else if (q === 1) { e += 16; out.push('Damp and draughty. You sleep in snatches.'); }
    else { e += 2; e -= hurt(10); out.push({ low: 'In the night the place shows what is wrong with it: water, noise, something crawling. You sit up until dawn with your pack on your knees.', hill: 'Stones, water, things with too many legs. You leave the place at three in the morning and wait for the light.', high: 'Wind and water find you before midnight. You spend the night shivering.' }[c.set]); }
    if (s.kit.mat) e += 4;
    let eSleep = [2, 16, 28][q] + (s.kit.mat ? 4 : 0) + (late ? -5 : 0) + (rest ? 24 : 0);
    if (late) { e -= 5; out.push('It was very late when you lay down.'); }
    if (cold && (s.wet || !c.fire) && c.alt > 1400) { const x = s.wet ? 12 : 4; e -= x * cold; out.push(s.wet ? 'Wet clothes and mountain air: you cannot get warm.' : 'Without a fire the cold creeps up from the ground.'); }
    if (c.alt > 1900 && !c.bed && !s.kit.mat) { e -= 5 * cold; out.push('The ground draws the warmth out of you all night.'); }
    if (c.set === 'paramo') {
      if (s.wet && !c.fire && q < 2) return over('cold');
      out.push('Towards morning the air is only a few degrees above freezing.');
    }
    if (c.water === 2 && Math.random() < 0.4) { e -= hurt(26); out.push('Before dawn your stomach turns over. The clear water was not clean.'); }
    if (s.day >= 16) { e -= 8; out.push('Your body is running on reserves. You wake up almost as tired as you were.'); }
    if (rest) e += 24;
    const sg = x => (x < 0 ? '−' : '+') + Math.abs(Math.round(x)), other = Math.round(e) - Math.round(eFood) - Math.round(eSleep);
    out.push(`Energy overnight: food ${sg(eFood)}, sleep ${sg(eSleep)}${other ? ', everything else ' + sg(other) : ''}.`);
    s.day++; s.minute = 330; if (c.fire) s.wet = 0;
    energy(e); if (s.over) return;
    if (s.day > LIMIT) return over('eaten');
    const moved = !c.early; s.rain = Math.random() < zone().rain;
    out.push(s.stageDone ? '' : 'You named nothing on this stage. A crossing like this is worth little without a notebook.');
    let back = null;
    if (moved && !rest) { s.stage++; s.rain = Math.random() < zone().rain; }
    if (rest) { s.rested = s.day; s.minute = 330; s.queue = []; s.qi = 0; s.missed.filter(k => QD.STAGES[parseInt(k, 10) - 1].zone === U.stage().zone && !named(k)).slice(0, 4).forEach(k => s.queue.push({ t: 'task', id: k, km: U.stage().km, again: 1 })); s.missed = s.missed.filter(k => !s.queue.some(q2 => q2.id === k)); s.night = []; back = 1; }
    s.camp = back ? null : s.camp; const img = land();
    show(`<p class="over">Night</p><h2>${rest ? 'A day of rest' : 'Morning of Day ' + s.day}</h2>${out.filter(Boolean).map(t => `<p class="noted">${esc(t)}</p>`).join('')}<p class="lead">${rest ? 'You stay. After an hour of sitting still you begin to hear the animals again.' : 'Energy ' + Math.round(s.energy) + '. Food for ' + +s.food.toFixed(1) + ' days.'}</p>${go('Go on')}`, img);
    const cont = () => { if (rest) { s.phase = 'march'; return step(); } if (moved) return startStage(); s.camp = null; s.phase = 'march'; ST.morning(); step(); };
    s.phase = moved && !rest ? 'newday' : 'march'; ST.save(); on(cont);
  }

  /* ---- the end ---- */
  function over(kind, text) {
    const s = S(), pacific = s.stage >= 14 || s.stage <= 2;
    const worn = Object.keys(WORN).filter(k => s.toll[k] >= 5).sort((a, b) => s.toll[b] - s.toll[a]).slice(0, 2).map(k => WORN[k]);
    s.over = text || { collapse: 'You sit down to rest for a moment and cannot get up again. ' + (worn.length ? 'What wore you out most: ' + worn.join(', and ') + '. ' : '') + 'Your radio still works. The crossing is over.',
      cold: 'Wet clothes, wind and a night close to freezing. First you shiver, then you stop shivering, and that is worse. You still manage to switch on the radio. Hypothermia ends the crossing.',
      fall: 'You are exhausted and you hurry. A wet root, a short fall, a dull crack: the ankle is broken. Your radio brings help, and the crossing is over.',
      eaten: pacific ? 'Day 21. You are too weak to watch the water. At the edge of the river something that looked like a log opens its jaws. In Costa Rica 40 crocodile attacks on people were reported for 1990 to 2009, 11 of them fatal. A rested walker would have kept away from the water.' : 'Day 21. You lie down under a tree and do not get up. The vultures come first, circling. Then the ants. A forest wastes nothing. No large cat is involved: the cats were the least of your worries.' }[kind];
    s.phase = 'over'; ST.save(); end();
  }
  function end() {
    const s = S(), n = U.count(), win = s.phase === 'won';
    const h = win ? (n >= 50 ? 'From ocean to ocean' : 'The other ocean') : 'The crossing ends here';
    const t = win ? (n >= 50 ? `Warm water runs into your boots. It has taken you ${s.day} days, and there are ${n} species in your notebook. Whatever they ask you in your first term, you have met it in person.` : `You have reached the Pacific in ${s.day} days. The notebook holds ${n} species, and you wanted fifty. The forest is still there. So are the ones you missed.`) : s.over;
    show(`<p class="over">Day ${s.day} · ${Math.round(U.walked())} km · ${n} species</p><h2>${h}</h2><p class="lead">${esc(t)}</p>${s.used ? `<p class="noted">Up to last night you had used about ${kcalText(s.used)} kilocalories and eaten ${s.eaten < 500 ? 'almost nothing' : 'about ' + kcalText(s.eaten)}. Today you used about ${kcalText(soFar())} more${s.ate ? ' and ate about ' + kcalText(s.ate) : ', and the evening meal was still to come'}. ${s.debt > 2000 ? 'You are roughly ' + (s.debt / 7700).toFixed(1) + ' kg lighter.' : ''}</p>` : ''}<div class="choices">${!win && ST.hasMorning() ? '<button class="main" data-c="morning" data-enter="1"><span><b>Go back to the start of this stage</b></span></button>' : ''}<button data-c="book"><span><b>Open the notebook</b></span></button><button data-c="new"><span><b>Start a new crossing</b></span></button></div>`, win ? pic(QD.ZONES.pacific.img, 'The Pacific coast') : land());
    on(v => { if (v === 'book') return U.book(); if (v === 'morning') { if (ST.loadMorning()) { S().over = null; if (S().energy < 50) S().energy = 50; S().phase === 'march' && !S().queue.length ? startStage() : resume(); } return; } route(); });
  }

  /* ---- input ---- */
  const DO = { book: () => U.book(), map: () => U.map(), help: () => U.help(), close: () => U.close(), save: () => SaveFile.save(false), load: () => SaveFile.load(),
    restart: () => { U.open('<h2>Start again?</h2><p class="lead">This crossing and its notebook will be lost, unless you have saved them to a file.</p><div class="choices"><button data-do="reallynew"><span><b>Yes, start a new crossing</b></span></button><button data-do="close"><span><b>No, keep walking</b></span></button></div>'); },
    reallynew: () => { U.close(); route(); } };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (e.target.id === 'overlay') return U.close(); if (!b || b.disabled) return;
    if (b.dataset.do) return DO[b.dataset.do]();
    if (b.dataset.sp) return U.book(b.dataset.sp);
    if (b.dataset.c != null && handler) handler(b.dataset.c);
  });
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.kit; if (k) { const y = window.scrollY; S().kit[k] = e.target.checked; pack(); if (U.weight() > 15) { S().kit[k] = false; pack(); U.toast('More than 15 kg. Something has to stay at home.'); } window.scrollTo(0, y); } });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const open = !$('#overlay').hidden, k = e.key;
    if (k === 'Escape') return U.close();
    if (k === 'F2') { e.preventDefault(); return open ? U.close() : U.help(); }
    const s = S(); if (!s || s.phase === 'title' || s.phase === 'pack') { if (k === 'Enter' && !open && e.target.tagName !== 'BUTTON') { const b = $('#main [data-enter]'); if (b) b.click(); } return; }
    if (k === 'n' || k === 'N') return open ? U.close() : U.book();
    if (k === 'm' || k === 'M') return open ? U.close() : U.map();
    if (open) return;
    if (/^[1-9]$/.test(k)) { const b = document.querySelectorAll('#main .choices button')[k - 1]; if (b && !b.disabled) b.click(); }
    else if (k === 'Enter' && e.target.tagName !== 'BUTTON') { const b = $('#main [data-enter]'); if (b) { e.preventDefault(); b.click(); } }
  });
  // a new day saved between the night and the morning
  const oldResume = resume; resume = function () { S().phase === 'newday' ? startStage() : oldResume(); };
  QD.game = { step, startStage, resume: () => resume(), title };
  ST.initFile(() => resume()); title();
})();
