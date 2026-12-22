/* Thera: the six small hands-on tasks behind the clues. Each draws into a box and calls done() when finished. */
window.TH = window.TH || {};
TH.tasks = (function () {
  const INK = '#2b2420', T = `font-family="Georgia,serif" font-size="20" fill="${INK}"`;
  const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;
  let timers = [];
  const later = (f, ms) => { timers.push(setTimeout(f, ms)); };
  function stop() { timers.forEach(clearTimeout); timers = []; }
  const btns = (list) => `<div class="tools">${list.map(([k, t]) => `<button data-k="${k}">${t}</button>`).join('')}</div>`;
  const on = (el, f) => el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => f(b.dataset.k, b); });

  function stairs(el, done) {
    let body = '<rect width="640" height="330" rx="12" fill="#e9dfca"/><path d="M0 330 L0 60 C40 40 70 58 118 40 L150 330Z M640 330 L640 40 C600 22 560 44 520 26 L490 330Z" fill="#a8977c" stroke="#6b5a45" stroke-width="2"/>';
    for (let i = 0; i < 5; i++) {
      const y = 262 - i * 48, l = 152 + i * 9, r = 488 - i * 9, m = 318 + (i % 2) * 12, d = 9 + i * 3, c = ['#cfc3ac', '#c2b59c', '#d6cab5'][i % 3];
      body += `<g class="step" data-k="${i}" tabindex="0" role="button" aria-label="Step ${i + 1}"><path d="M${l} ${y - 4} C${l + 60} ${y} ${m - 50} ${y + d - 2} ${m - 3} ${y + d} L${m - 6} ${y + d + 34} C${m - 60} ${y + d + 32} ${l + 50} ${y + 36} ${l + 2} ${y + 32}Z M${m + 4} ${y + d + 2} C${m + 50} ${y + 2} ${r - 50} ${y - 12} ${r} ${y - 16} L${r - 2} ${y + 22} C${r - 60} ${y + 26} ${m + 50} ${y + 36} ${m + 2} ${y + d + 36}Z" fill="${c}" stroke="#6b5a45" stroke-width="2" stroke-linejoin="round"/>
        <path class="crack" d="M${m} ${y + d - 6} l-5 12 l8 9 l-7 10 l5 12" fill="none" stroke="#b4432d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }
    el.innerHTML = `<p>Click on every step and look for damage. <b><span id="tcount">0</span> of 5</b></p>${svg(640, 330, body, 'A flight of five stone steps between rough walls')}`;
    let n = 0;
    on(el, (k, b) => { if (b.classList.contains('seen')) return; b.classList.add('seen'); n++; el.querySelector('#tcount').textContent = n; TH.audio.play('ok'); if (n === 5) later(done, 500); });
  }

  function tremors(el, done) {
    const jar = '<g id="jar"><path d="M280 62 C284 84 236 100 236 160 C236 214 270 240 292 246 L348 246 C370 240 404 214 404 160 C404 100 356 84 360 62Z" fill="#cf9a64" stroke="#5a3a24" stroke-width="3"/><path d="M272 62 C300 52 340 52 368 62 C340 72 300 72 272 62Z" fill="#7a4a2c" stroke="#5a3a24" stroke-width="2"/><path d="M238 150 C280 164 360 164 402 150 M240 176 C282 190 358 190 400 176" fill="none" stroke="#7a3a2a" stroke-width="6"/></g>';
    el.innerHTML = `<p>Listen for one week (it takes a few seconds here). <b>Every time the jar shakes, press “Make a mark”.</b></p>
      ${svg(640, 262, `<rect width="640" height="262" rx="12" fill="#efe6d2"/><path d="M60 246 C200 238 440 254 580 246 L580 262 L60 262Z" fill="#a08c74"/>${jar}`, 'A painted jar on a bench')}
      <div class="tools"><button data-k="go" class="primary">Start listening</button><button data-k="mark" disabled>✎ Make a mark</button><span id="marks" class="marks"></span></div>`;
    const pat = [0.35, 0.5, 0.9, 0.45, 1, 0.7, 1]; let marks = 0;
    on(el, (k, b) => {
      if (k === 'mark') { marks++; el.querySelector('#marks').textContent = '❘'.repeat(marks); TH.audio.play('ok'); return; }
      b.disabled = true; el.querySelector('[data-k=mark]').disabled = false;
      let t = 700;
      pat.forEach(m => { later(() => { const j = el.querySelector('#jar'); if (!j) return; j.style.setProperty('--m', (m * 7).toFixed(1) + 'px'); j.classList.remove('shake'); void j.getBoundingClientRect(); j.classList.add('shake'); TH.audio.rumble(m * 0.45); }, t); t += 1500 + (m * 7919 % 7) * 90; });
      later(() => {
        const bar = (x, m, c) => `<rect x="${x}" y="${120 - m * 78}" width="26" height="${m * 78}" rx="7" fill="${c}"/>`;
        el.innerHTML = `<p>You made ${marks} mark${marks === 1 ? '' : 's'}; there were 7 tremors.${marks === 7 ? ' You did not miss one.' : ''} A longer bar means a stronger tremor.</p>${svg(640, 176, `<rect width="640" height="176" rx="12" fill="#efe6d2"/><path d="M30 121 H290 M330 121 H610" stroke="${INK}" stroke-width="2"/>${bar(80, 0.3, '#6a8aaa') + bar(190, 0.35, '#6a8aaa')}${pat.map((m, i) => bar(338 + i * 38, m, '#b4432d')).join('')}<text x="160" y="154" text-anchor="middle" ${T}>one week last month</text><text x="470" y="154" text-anchor="middle" ${T}>this week</text>`, 'Two weak tremors last month, seven this week, some strong')}`;
        done();
      }, t + 500);
    });
  }

  function spring(el, done) {
    const R = { look: ['How does it look?', 'clear, plenty of it', 'cloudy, only a trickle'], touch: ['How does it feel?', 'very cold', 'warm'], smell: ['How does it smell?', 'of nothing', 'of rotten eggs'] }, seen = {};
    const draw = () => {
      el.innerHTML = `<p>Examine the water and compare it with what you wrote a year ago.</p>${btns([['look', '👁 Look at it'], ['touch', '✋ Touch it'], ['smell', '👃 Smell it']])}
        <table class="cmp"><tr><th></th><th>A year ago</th><th>Now</th></tr>${Object.keys(R).map(k => `<tr><td>${R[k][0]}</td><td>${R[k][1]}</td><td class="${seen[k] ? 'new' : ''}">${seen[k] ? R[k][2] : '?'}</td></tr>`).join('')}</table>`;
      on(el, k => { if (seen[k]) return; seen[k] = true; TH.audio.play('splash'); draw(); if (Object.keys(seen).length === 3) done(); });
    }; draw();
  }

  function pumice(el, done) {
    const seen = {};
    const pebble = '<path d="M-20 4 C-22 -10 -6 -17 8 -14 C22 -11 25 4 15 11 C2 18 -17 16 -20 4Z" fill="#5a5450" stroke="#2b2420" stroke-width="2"/>';
    const grey = '<path d="M-26 5 C-31 -9 -13 -22 3 -18 C20 -21 33 -4 25 9 C13 21 -17 20 -26 5Z" fill="#dedad0" stroke="#7c7568" stroke-width="2"/><g fill="#9a9488"><circle cx="-12" cy="-3" r="3"/><circle cx="0" cy="-9" r="2.4"/><circle cx="8" cy="4" r="3.4"/><circle cx="-4" cy="8" r="2.2"/><circle cx="16" cy="-5" r="2"/></g>';
    const draw = just => {
      el.innerHTML = `<p>What kind of stones are these? Do all three tests.</p>${svg(640, 262, `<rect width="640" height="262" rx="12" fill="#efe6d2"/>
        <path d="M150 92 C156 200 236 238 320 238 C404 238 484 200 490 92Z" fill="#c48a5a" stroke="#5a3a24" stroke-width="3"/><path d="M168 112 C180 196 246 222 320 222 C394 222 460 196 472 112 C420 120 220 120 168 112Z" fill="#7fb6c4"/>
        ${seen.pebble ? `<g transform="translate(258 198)"><g class="${just === 'pebble' ? 'sink' : ''}">${pebble}</g></g>` : ''}${seen.grey ? `<g transform="translate(378 112)"><g class="${just === 'grey' ? 'float' : ''}">${grey}</g></g>` : ''}
        ${seen.pebble ? `<text x="70" y="206" text-anchor="middle" ${T}>it sinks</text>` : ''}${seen.grey ? `<text x="566" y="100" text-anchor="middle" ${T}>it floats!</text>` : ''}
        ${seen.close ? `<g transform="translate(70 66)"><circle r="54" fill="#fbf6ea" stroke="#7a4a2c" stroke-width="5"/><g transform="scale(1.6)">${grey}</g></g><text x="140" y="38" ${T}>full of tiny bubbles</text>` : ''}`, 'A bowl of water')}
        ${btns([['pebble', 'Drop in a beach pebble'], ['grey', 'Drop in a grey stone'], ['close', '🔍 Look at it closely']])}`;
      on(el, k => { if (seen[k]) return; seen[k] = true; TH.audio.play(k === 'close' ? 'ok' : 'splash'); draw(k); if (Object.keys(seen).length === 3) later(done, 700); });
    }; draw();
  }

  function shore(el, done) {
    let hands = 0, west = false;
    const wave = (y, x0, x1) => `<path d="M${x0} ${y} q18 -7 36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 L${x1} 262 L${x0} 262Z" fill="#6fb0bd"/>`;
    const draw = () => {
      el.innerHTML = `<p>Your mark was cut exactly at the water line. Measure the gap in hands, then compare with the beach in the west.</p>
      ${svg(640, 262, `<defs><clipPath id="cl"><rect x="8" y="8" width="304" height="246" rx="12"/></clipPath><clipPath id="cr"><rect x="328" y="8" width="304" height="246" rx="12"/></clipPath></defs>
        <g clip-path="url(#cl)"><rect width="320" height="262" fill="#e6eef0"/>${wave(206, 0, 330)}<path d="M140 30 C150 22 170 22 180 30 L184 240 L136 240Z" fill="#8a6442" stroke="#4a3222" stroke-width="3"/><path d="M137 104 L183 104 L184 206 L136 206Z" fill="#5f6b3c"/><path d="M132 103 H188" stroke="#fff6e0" stroke-width="7"/><text x="198" y="110" ${T}>your mark</text>
        ${Array.from({ length: hands }, (_, i) => `<g transform="translate(96 ${190 - i * 34})"><path d="M-34 -14 C-20 -18 8 -18 26 -14 C34 -12 34 12 26 14 C8 18 -20 18 -34 14Z" fill="#c08a60" stroke="#5a3a24" stroke-width="2"/><path d="M-4 -7 H28 M-4 0 H30 M-4 7 H28" stroke="#5a3a24" stroke-width="1.6"/></g>`).join('')}<text x="22" y="38" ${T}>Harbour</text></g>
        <g clip-path="url(#cr)"><rect x="320" width="320" height="262" fill="#e6eef0"/>${west ? `<path d="M400 254 C396 150 430 90 490 84 C560 80 590 160 588 254Z" fill="#8e4a35" stroke="#4a2a20" stroke-width="3"/>${wave(172, 320, 640)}<path d="M412 168 C460 162 530 164 580 168" stroke="#fff6e0" stroke-width="6" fill="none"/><text x="340" y="68" ${T}>old line = water line</text>` : `<text x="480" y="140" text-anchor="middle" ${T}>?</text>`}<text x="340" y="38" ${T}>Western beach</text></g>`, 'Mooring post in the harbour and a rock on the western beach')}
      ${btns([['hand', `✋ Measure (${hands} hand${hands === 1 ? '' : 's'})`], ['west', '🚶 Check the western beach']])}`;
      on(el, k => { if (k === 'hand' && hands < 3) hands++; else if (k === 'west' && !west) west = true; else return; TH.audio.play('ok'); draw(); if (hands === 3 && west) done(); });
    }; draw();
  }

  function ground(el, done) {
    const draw = (leaf) => {
      el.innerHTML = `<p>${leaf ? 'The leaf hisses, curls up and dries at once.' : 'How do you find out how hot the ground is?'}</p>${svg(640, 250, `<rect width="640" height="250" rx="12" fill="#dfe3e2"/><path d="M0 170 C120 146 260 176 380 156 S580 160 640 148 L640 250 L0 250Z" fill="#9a7a58"/>
        <path d="M250 178 q22 12 40 4 t44 14 t40 -2 M330 190 q10 18 34 22" fill="none" stroke="#2c211b" stroke-width="7" stroke-linecap="round"/>
        ${[270, 318, 366].map((x, i) => `<path class="steam" style="animation-delay:${i * 0.6}s" d="M${x} 176 C${x - 22} 140 ${x + 24} 116 ${x} 78 C${x - 14} 54 ${x + 12} 40 ${x + 4} 22" fill="none" stroke="#ffffff" stroke-width="20" stroke-linecap="round"/>`).join('')}
        ${leaf ? '<g transform="translate(320 184)"><path class="curl" d="M-34 0 C-18 -16 14 -18 34 -2 C14 12 -16 12 -34 0Z" fill="#7a5a2c" stroke="#3a2a18" stroke-width="2"/></g>' : '<g transform="translate(120 196)"><path d="M-34 0 C-18 -18 14 -20 34 -4 C14 12 -16 14 -34 0Z M-30 0 C-10 -4 12 -6 30 -4" fill="#5f8a4a" stroke="#2f4a24" stroke-width="2"/></g>'}`, 'Cracks in the ground with rising steam')}
        ${leaf ? '' : btns([['hand', '✋ Put your hand on it'], ['leaf', '🍃 Throw a wet leaf onto it from a distance'], ['walk', '🚶 Walk across to the other side']])}<p id="tnote" class="note" hidden></p>`;
      if (leaf) { later(done, 700); return; }
      on(el, k => { if (k === 'leaf') { TH.audio.play('splash'); draw(true); return; } TH.audio.play('deny'); const n = el.querySelector('#tnote'); n.hidden = false; n.textContent = k === 'hand' ? 'The steam alone burns your fingers, and you pull your hand back. Find a way that keeps you at a distance.' : 'The crust between the cracks is thin and may give way, and you cannot see the gas. Stay where you are.'; });
    }; draw(false);
  }
  return { stairs, tremors, spring, pumice, shore, ground, stop };
})();
