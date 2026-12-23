/* Mesa Station — playing on a phone or tablet: a thumb stick to walk and drive, and buttons for the keys.
   The buttons send the same key events as a keyboard, so the rules of the game stay in one place (js/main.js).
   Buttons carry the key letter, because the game's texts speak of keys (“press E”). ?touch=1 shows them on a computer. */
window.MS = window.MS || {};

MS.touch = (function () {
  const forced = /[?&]touch=1\b/.test(location.search);
  if (!forced && !(window.matchMedia && matchMedia('(pointer: coarse)').matches)) return { on: false };
  const body = document.body; body.classList.add('touch');
  const send = (type, code, key) => document.body.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true }));
  const tap = (code, key) => { send('keydown', code, key); send('keyup', code, key); };
  const add = (parent, tag, id, html) => { const e = document.createElement(tag); if (id) e.id = id; if (html) e.innerHTML = html; parent.appendChild(e); return e; };
  const root = add(body, 'div', 'touch');

  // ---- the stick: push to walk or drive, push to the very edge to lope (in the rover: faster)
  const stick = add(root, 'div', 't-stick'), knob = add(stick, 'i');
  const held = {};
  const hold = (code, key, on) => { if (!!held[code] === on) return; held[code] = on; send(on ? 'keydown' : 'keyup', code, key); };
  let id = null;
  function move(ev) {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let x = (ev.clientX - r.left - R) / R, y = (ev.clientY - r.top - R) / R; const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
    hold('KeyW', 'w', y < -0.3); hold('KeyS', 's', y > 0.35); hold('KeyA', 'a', x < -0.4); hold('KeyD', 'd', x > 0.4); hold('Space', ' ', d > 1.35);
  }
  function release() {
    id = null; knob.style.transform = '';
    hold('KeyW', 'w', false); hold('KeyS', 's', false); hold('KeyA', 'a', false); hold('KeyD', 'd', false); hold('Space', ' ', false);
  }
  stick.addEventListener('pointerdown', ev => { ev.preventDefault(); id = ev.pointerId; try { stick.setPointerCapture(id); } catch (e) {} move(ev); });
  stick.addEventListener('pointermove', ev => { if (ev.pointerId === id) move(ev); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => stick.addEventListener(t, ev => { if (ev.pointerId === id) release(); }));
  window.addEventListener('blur', release);
  // a window that opens over the game takes the stick away: let go of everything
  new MutationObserver(() => { if (id != null && document.querySelector('.modal.open')) release(); }).observe(body, { subtree: true, attributes: true, attributeFilter: ['class'] });

  // ---- buttons
  const button = (parent, cls, letter, name, code, key) => {
    const b = add(parent, 'button', null, `<b>${letter}</b><span>${name}</span>`); b.className = cls; b.type = 'button';
    b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); if (code) tap(code, key); });
    return b;
  };
  const acts = add(root, 'div', 't-acts');
  button(acts, 't-suit', 'Q', 'Sip', 'KeyQ', 'q');
  button(acts, 't-suit', 'T', 'Pouch', 'KeyT', 't');
  button(acts, '', 'X', 'Rover', 'KeyX', 'x');
  button(acts, '', 'I', 'Look', 'KeyI', 'i');
  button(acts, 't-use', 'E', 'Use', 'KeyE', 'e');

  const top = add(root, 'div', 't-top');
  button(top, '', 'F1', 'What to do', 'F1', 'F1');
  button(top, '', 'H', 'Base', 'KeyH', 'h');
  button(top, '', 'B', 'Pack', 'KeyB', 'b');
  const more = button(top, '', '☰', 'More');
  const menu = add(root, 'div', 't-menu');
  [['M', 'Map', 'KeyM', 'm'], ['G', 'Physics notes', 'KeyG', 'g'], ['K', 'Handbook', 'KeyK', 'k'], ['J', 'Messages', 'KeyJ', 'j'], ['R', 'Sleep', 'KeyR', 'r'], ['O', 'Where am I', 'KeyO', 'o'],
    ['+', 'Clock faster', 'NumpadAdd', '+'], ['−', 'Clock slower', 'NumpadSubtract', '-'], ['Y', 'Visor view', 'KeyY', 'y'], ['V', 'Clear view', 'KeyV', 'v'], ['F', 'Full screen', 'KeyF', 'f'], ['F2', 'Help', 'F2', 'F2']]
    .forEach(([l, n, c, k]) => button(menu, '', l, n, c, k).addEventListener('click', () => menu.classList.remove('open')));
  const settings = button(menu, '', '⚙️', 'Settings');
  settings.addEventListener('click', () => { menu.classList.remove('open'); MS.ui.openSettings(); });
  more.addEventListener('click', () => menu.classList.toggle('open'));
  document.getElementById('viewport').addEventListener('pointerdown', () => menu.classList.remove('open'));

  // a phone held upright shows too little of the plain: say so once, and let the player decide
  const turn = add(body, 'div', 't-turn', '<div><p><b>Turn your phone sideways.</b> Mesa Station needs a wide screen.</p><button type="button">Play upright anyway</button></div>');
  turn.querySelector('button').addEventListener('click', () => turn.remove());
  // the drink and food tubes exist only in the helmet
  setInterval(() => { const s = MS.state && MS.state.get(); body.classList.toggle('suited', !!(s && s.player.suit)); }, 300);
  return { on: true, release };
})();
