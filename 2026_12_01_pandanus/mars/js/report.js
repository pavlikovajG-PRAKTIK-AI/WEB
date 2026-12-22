/* Mesa Station — the daily status report to Earth and the technical glossary.
   Report: once a sol the player completes a short report in technical English, picking the right values from the
   console and the right words. Mission Control answers after the light-time delay, with what matched its telemetry
   and what did not. Glossary: the terms of every physics note found so far, with a one-line English definition. */
window.MS = window.MS || {};

MS.report = (function () {
  const U = MS.util, D = MS.data, f = (v, d) => U.f(v, d);
  const S = () => MS.state.get();
  let draft = null;                  // the report being written: values read from the base when it was opened
  const picks = {};                  // what the player has chosen so far today; kept when the report is closed to look something up

  const hm = m => { const x = Math.floor(m / D.SOL_MIN * 1440); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };      // the same clock as at the top left
  const canWrite = s => s.flags.reportSol !== s.sol;
  const shuffle = (a, R) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // a number and three wrong ones near it, all rounded the same way
  function numOpts(v, step, R) {
    const r = x => Math.round(x / step) * step, c = r(Number.isFinite(v) ? v : 0), set = new Set([c]);
    for (const k of [0.5, 0.7, 1.4, 2, 0.25, 3]) { if (set.size >= 4) break; const w = r(v * k + (k > 1 ? step : -step)); if (w >= 0 && w !== c) set.add(w); }
    for (let i = 1; set.size < 4; i++) set.add(r(c + step * i));      // always a new number, so it cannot go round for ever
    return { opts: shuffle([...set], R).map(x => f(x, step < 1 ? 1 : 0)), answer: f(c, step < 1 ? 1 : 0) };
  }

  function build(s) {
    const e = MS.sim.env(s), L = MS.sim.last(), b = s.base, R = U.rng(s.seed + s.sol * 7);
    const dirt = b.dust.slice(0, b.rows).reduce((a, x) => a + x, 0) / Math.max(1, b.rows);
    const foodSols = b.food / Math.max(1, b.ration);
    const items = [];
    const num = (id, label, before, v, step, after, why) => { const n = numOpts(v, step, R); items.push({ id, label, before, after, opts: n.opts, answer: n.answer, why, kind: 'num' }); };
    const word = (id, label, before, answer, wrong, after, why) => items.push({ id, label, before, after, opts: shuffle([answer, ...wrong], R), answer, why, kind: 'word' });
    num('bat', 'Battery', 'The base battery holds about', b.battery, 1, `kWh of ${b.batCap} kWh,`, 'Console (H) → Power, or the top left of the screen.');
    word('batdir', '', 'and it is', (L.net || 0) >= 0 ? 'charging' : 'discharging', [(L.net || 0) >= 0 ? 'discharging' : 'charging', 'discharged'], 'at the moment.', 'Charging: more power comes in than goes out. Discharging: the opposite.');
    num('gen', 'Power', 'The base is generating', L.gen || 0, 0.1, 'kW.', 'Console (H) → Power, Generation: add the solar array and the reactor. The sum is also at the top left of the screen.');
    num('dust', 'Dust', 'Dust is cutting the output of the solar array by about', dirt * 100, 1, '%.', 'Console (H) → Power, Generation: average dust.');
    num('water', 'Water', 'We have about', b.water, 5, `kg of water in the tanks, ${f(b.reserve)} kg of it kept as a reserve.`, 'Console (H) → Life support.');
    num('food', 'Food', 'The food stores will last about', foodSols, 1, 'sols at the current ration.', 'Console (H) → Life support: food.');
    num('ch4', 'Propellant', 'The tanks hold about', b.lch4, 5, `kg of liquid methane (target ${D.TARGET_CH4} kg).`, 'Console (H) → Propellant plant.');
    // technical words: one fits, the others are real words that do not
    const W = [
      ['elec', 'Plant', 'The electrolyser', 'splits', ['melts', 'burns'], 'water into hydrogen and oxygen.', 'Electrolysis splits a compound with an electric current.'],
      ['sab', 'Plant', 'In the Sabatier reactor, hydrogen', 'reacts', ['dissolves', 'evaporates'], 'with carbon dioxide to give methane and water.', 'A chemical reaction: CO₂ + 4 H₂ → CH₄ + 2 H₂O.'],
      ['shelter', 'Shielding', 'The water in the shelter walls', 'reduces', ['raises', 'reflects'], 'the dose you receive in a solar particle event.', 'Matter between you and the protons absorbs part of their energy.'],
      ['boil', 'Plant', 'Without the cryocooler, the liquid oxygen', 'boils off', ['freezes', 'condenses'], 'as heat leaks into the tank.', 'Boil-off: a cryogenic liquid evaporates as heat leaks in.'],
      ['delay', 'Link', 'Our messages', 'take', ['last', 'spend'], `about ${f(e.delayMin, 0)} minutes to reach you.`, '“Take” + time: how long something needs to happen or arrive. Radio waves travel at the speed of light.'],
      ['mass', 'Physics', 'A rock has the same', 'mass', ['weight', 'gravity'], 'on Mars as on Earth.', 'Mass is the amount of matter; weight is the force of gravity on it, smaller on Mars.'],
      ['tau', 'Weather', `The optical depth of the dust is about ${f(e.tau, 1)}, so the sky is`, e.tau > 1.5 ? 'very hazy' : 'fairly clear', [e.tau > 1.5 ? 'fairly clear' : 'very hazy', 'overcast with clouds'], 'today.', 'Optical depth τ: how much the dust in the air dims the sunlight. Below about 1.5 the sky counts as fairly clear here.'],
    ];
    for (const w of shuffle(W, R).slice(0, 2)) word(...w);
    return { sol: s.sol, minute: s.minute, items, plans: planOptions(s, e) };
  }
  // steps whose short wording needs its card to make sense: a full form for the report; '' = not something to announce as a plan for the day
  const PLAN = { 'Give it warmth and light': 'keep the algae culture warm and lit', 'Charge it': 'charge the rover', 'Switch it on': 'switch on the reactor', 'Get in and drive': 'take the rover out',
    'Eat and drink first': 'eat and drink before I go out', 'Sleep first': 'rest before I go out', 'Head back now': '', 'Go in before dark': '', 'Go inside': '', 'Walk out': '' };
  function planOptions(s, e) {
    const o = MS.guide.activities.map(a => { const r = MS.guide.evaluate(a, s, e); return r.next ? (typeof r.next.st.act === 'function' ? r.next.st.act(s, e) : r.next.st.act) : null; }).filter(Boolean);
    return [...new Set(o.map(x => x.replace(/ \((see|or) .*\)$/, '')).map(x => x in PLAN ? PLAN[x] : x.charAt(0).toLowerCase() + x.slice(1)).filter(Boolean))].slice(0, 6);
  }

  function html() {
    const s = S(); if (picks.sol !== s.sol) { Object.keys(picks).forEach(k => delete picks[k]); picks.sol = s.sol; }
    draft = build(s);                 // always the present state: the battery may have changed since the report was last open
    const sel = it => `<select data-rep="${it.id}"><option value="">…</option>${it.opts.map(o => `<option${picks[it.id] === o ? ' selected' : ''}>${o}</option>`).join('')}</select><span class="rep-mark" data-mark="${it.id}"></span>`;
    const e = MS.sim.env(s);
    return `<p class="muted">Complete the report from what the console shows. It goes to Mission Control at the speed of light: ${f(e.delayMin, 1)} minutes one way; their answer comes back after the same delay plus the time they need to read it.</p>
      <p><b>Every entry is checked at once</b> against the state of the base at ${hm(s.minute)}, when you opened the report. A wrong entry turns red; you can correct it before you send.</p>
      <div class="card report">
        <p><b>Mesa Station, status report, sol ${s.sol}.</b></p>
        ${draft.items.map(it => `<p>${it.label ? `<span class="rep-label">${it.label}.</span> ` : ''}${it.before} ${sel(it)} ${it.after}</p><div class="rep-fb" data-fb="${it.id}"></div>`).join('')}
        <p><span class="rep-label">Plan.</span> Today I will <select data-rep="plan"><option value="">…</option>${draft.plans.map(p => `<option${picks.plan === p ? ' selected' : ''}>${p}</option>`).join('')}</select>.</p>
        <p><span class="rep-label">Remarks</span> <span class="muted">(optional, in English)</span><br><textarea id="rep-free" rows="2" maxlength="300">${(picks.free || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</textarea></p>
        <p class="muted">Mesa Station out.</p>
      </div>
      <div class="row"><span id="rep-sum"></span><span class="spacer"></span><button data-act="repsend">📡 Send the report</button></div>`;
  }

  // compare the blanks with the base: red and where to look, or green
  function verify() {
    if (!draft) return;
    let right = 0, wrong = 0;
    for (const it of draft.items) {
      const el = document.querySelector(`#report [data-rep="${it.id}"]`), fb = document.querySelector(`#report [data-fb="${it.id}"]`), mk = document.querySelector(`#report [data-mark="${it.id}"]`); if (!el) continue;
      const ok = el.value === it.answer, no = !!el.value && !ok; right += ok; wrong += no;
      el.classList.toggle('right', ok); el.classList.toggle('wrong', no); el.setAttribute('aria-invalid', no); mk.textContent = ok ? ' ✓' : no ? ' ✗' : '';
      fb.classList.toggle('on', no); fb.innerHTML = no ? (it.kind === 'num' ? `<b>This does not match the state of the base.</b> Look here: ${it.why}` : `<b>This word does not fit.</b> ${it.why}`) : '';
    }
    document.getElementById('rep-sum').innerHTML = right + wrong ? `<b>${right} of ${draft.items.length}</b> entries correct${wrong ? `, ${wrong} to correct` : ''}` : '';
  }
  document.addEventListener('change', ev => { const el = ev.target, id = el.dataset && el.dataset.rep; if (!id) return; picks[id] = el.value; verify(); });

  document.addEventListener('input', ev => { if (ev.target.id === 'rep-free') picks.free = ev.target.value; });

  function send() {
    const s = S(); if (!draft || !canWrite(s)) return;
    const pick = id => { const el = document.querySelector(`#report [data-rep="${id}"]`); return el ? el.value : ''; };
    if (draft.items.some(it => !pick(it.id))) { MS.ui.toast('Fill in every blank first.', 'warn'); return; }
    const wrong = draft.items.filter(it => pick(it.id) !== it.answer);
    const plan = pick('plan'), free = (document.getElementById('rep-free').value || '').trim();
    const e = MS.sim.env(s);
    const lines = [`We copy your sol ${s.sol} report. ${draft.items.length - wrong.length} of ${draft.items.length} entries match our telemetry and the dictionary.`];
    for (const it of wrong) lines.push(`${it.label || 'Battery'}: ${it.kind === 'num' ? `telemetry shows ${it.answer}, not ${pick(it.id)}` : `“${it.answer}”, not “${pick(it.id)}”`}. ${it.why}`);
    if (plan) lines.push(`Your plan to ${plan} is noted.`);
    if (free) lines.push('Remarks received, thank you.');
    if (!wrong.length) lines.push('A clean report. Well done.');
    const now = (s.sol - 1) * D.SOL_MIN + s.minute;
    s.flags.replies = (s.flags.replies || []).concat([{ due: now + 2 * e.delayMin + 20, from: 'Mission Control', text: lines.join(' ') }]);
    s.flags.reportSol = s.sol; s.flags.reports = (s.flags.reports || 0) + 1;
    s.flags.reportScore = (s.flags.reportScore || 0) + (draft.items.length - wrong.length) / draft.items.length;
    draft = null; Object.keys(picks).forEach(k => delete picks[k]);
    MS.ui.toast(`Report sent. It reaches Earth in ${f(e.delayMin, 1)} minutes; the answer comes back after about ${f(2 * e.delayMin + 20)} minutes.`);
    MS.ui.closeModal('report');
  }
  // called by the simulation: answers whose time has come go to the inbox
  function deliver(s, ev) {
    const q = s.flags.replies; if (!q || !q.length) return;
    const now = (s.sol - 1) * D.SOL_MIN + s.minute, e = MS.sim.env(s);
    s.flags.replies = q.filter(m => {
      if (now < m.due) return true;
      s.inbox.unshift({ sol: s.sol, min: Math.round(s.minute), from: m.from, text: m.text, delay: e.delayMin, unread: true });
      ev.push({ type: 'msg', from: m.from });
      return false;
    });
  }

  // ---- Glossary: terms by the physics note in which they are met
  const G = {
    sol: [['sol', 'a Martian solar day: 24 h 39 min 35 s.'], ['solar longitude (Ls)', 'the position of Mars in its orbit, measured as an angle from the northern spring equinox (Ls 0°); Ls 90° is the start of northern summer.']],
    energy: [['power', 'the rate at which energy is transferred or converted, in watts (W) or kilowatts (kW).'], ['energy', 'power multiplied by time; 1 kWh is 1 kW for one hour.']],
    solar: [['irradiance', 'the power of sunlight falling on one square metre, in W/m².'], ['optical depth (τ)', 'a measure of how much the dust in the air dims sunlight; with the Sun overhead, direct sunlight falls to e^−τ of its value.']],
    dust: [['dust deposition', 'the settling of dust from the air onto surfaces such as solar panels.']],
    eds: [['electrodynamic dust shield', 'a transparent cover with built-in electrodes; a changing voltage pushes charged dust particles off the surface.']],
    body: [['metabolic rate', 'the rate at which the body turns food energy into heat and work.'], ['dehydration', 'a loss of body water that has not been replaced.']],
    pressure: [['triple point', 'the temperature and pressure at which a substance can exist as solid, liquid and gas together; for water 0.01 °C and about 611 Pa.'], ['sublimation', 'a change from solid directly to gas, without melting.']],
    airlock: [['ideal gas law', 'pV = nRT: pressure × volume = amount of gas (in moles) × the gas constant × the absolute temperature.'], ['partial pressure', 'the pressure that one gas in a mixture would exert on its own.']],
    leak: [['pressure-decay test', 'a leak measurement: the gas supply is shut off and the fall of pressure over time gives the rate of loss.'], ['choked flow', 'flow through a narrow opening that has reached the speed of sound; the mass flow then depends only on the upstream conditions (pressure and temperature) and the size of the opening, not on the pressure downstream.']],
    co2: [["Dalton's law", 'the total pressure of a gas mixture is the sum of the partial pressures of its gases.'], ['CO₂ scrubber', 'a device that removes carbon dioxide from the air blown through it.']],
    balance: [['energy balance', 'an account of all energy flowing in and out; what does not balance is stored or goes by an uncounted path.'], ['heat capacity', 'the energy needed to raise the temperature of a body by one kelvin, in J/K.'], ['time constant', 'the time in which a quantity changing exponentially goes about 63 % of the way to its final value.']],
    heat: [['U-value', 'the heat flow through one square metre of a wall for each kelvin of temperature difference, in W/(m²·K).'], ['insulation', 'material that slows the flow of heat.']],
    temperature: [['thermal radiation', 'the energy every body emits as electromagnetic waves, mostly infrared at everyday temperatures.'], ['emissivity', 'how well a surface emits thermal radiation compared with an ideal black body, from 0 to 1.']],
    sky: [['scattering', 'the change of direction of light when it meets particles or molecules in the air.']],
    weight: [['mass', 'the amount of matter in a body, in kilograms; the same everywhere.'], ['weight', 'the force of gravity on a body: mass × g, in newtons.'], ['inertia', 'the resistance of a body to a change in its motion; it depends on its mass.']],
    melt: [['specific heat capacity', 'the energy needed to warm 1 kg of a substance by 1 K.'], ['latent heat of fusion', 'the energy needed to melt 1 kg at the melting point without changing its temperature; for ice about 334 kJ/kg.']],
    electrolysis: [['electrolysis', 'splitting a compound with an electric current; water gives hydrogen and oxygen.']],
    sabatier: [['Sabatier reaction', 'CO₂ + 4 H₂ → CH₄ + 2 H₂O, run with a nickel or ruthenium catalyst.'], ['catalyst', 'a substance that speeds up a reaction without being used up.']],
    cryo: [['boil-off', 'the loss of a cryogenic liquid that evaporates as heat leaks into its tank.'], ['cryocooler', 'a refrigerator that reaches cryogenic temperatures.']],
    radiation: [['sievert (Sv)', 'the unit of radiation dose that takes the effect on the body into account; 1 mSv = 0.001 Sv.'], ['galactic cosmic rays', 'high-energy charged particles that come from outside the Solar System.'], ['shielding', 'matter between you and a radiation source that absorbs part of the radiation.']],
    light: [['light-time delay', 'the time a radio signal needs to cover a distance at the speed of light; between Earth and Mars about 3 to 22 minutes one way.'], ['astronomical unit (AU)', 'the mean distance between Earth and the Sun, about 149.6 million km.']],
    reactor: [['nuclear fission', 'the splitting of heavy atomic nuclei, such as uranium-235, which releases heat.'], ['waste heat', 'heat that is not turned into electricity and must be got rid of, here by a radiator.']],
    rocket: [['rocket equation', 'Δv = vₑ · ln(m₀ / m_f), where the exhaust speed vₑ = Isp · g₀: the change in speed depends on the exhaust speed and on the ratio of the full to the empty mass.'], ['propellant', 'the fuel and the oxidiser that a rocket burns.']],
    perchlorate: [['perchlorate', 'a salt containing the ClO₄⁻ ion, common in Martian soil; harmful to the human thyroid; it releases oxygen when strongly heated.']],
    algae: [['photosynthesis', 'the use of light energy to turn carbon dioxide and water into sugars and oxygen.'], ['photobioreactor', 'closed transparent tubes or tanks in which algae grow in light.']],
    storm: [['dust storm', 'wind lifting dust into the air over a large area; on Mars regional or planet-wide.'], ['dust devil', 'a small whirlwind made visible by the dust it lifts.']],
  };
  function glossaryHTML(s) {
    const known = [], hidden = [];
    for (const [id, terms] of Object.entries(G)) for (const t of terms) (s.notes[id] ? known : hidden).push({ term: t[0], def: t[1], note: (MS.notes.byId[id] || {}).title || id });
    known.sort((a, b) => a.term.localeCompare(b.term));
    return `<div class="card"><p class="muted">Terms from the physics notes you have found, with a short definition. ${hidden.length} more to discover.</p>
      <dl class="glossary">${known.map(k => `<dt>${k.term} ${MS.handbook.CZ[k.term] ? MS.handbook.cz(MS.handbook.CZ[k.term]) : ''}</dt><dd>${k.def} <span class="muted">(${k.note})</span></dd>`).join('')}</dl></div>`;
  }

  return { canWrite, html, send, deliver, glossaryHTML, open: () => { document.getElementById('report-body').innerHTML = html(); verify(); MS.ui.open('report'); } };
})();
