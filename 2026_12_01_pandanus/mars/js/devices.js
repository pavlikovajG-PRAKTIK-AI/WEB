/* Mesa Station — help for the devices in the console (H → Power). A name drawn with MS.devices.name('id', 'text') opens a small card.
   To change or add help, edit LIST: every entry has the same fields, a plain text or a function of the state s.
     name, cz    the English and the Czech name (Czech is hidden until asked for)
     what        what the device does
     power       how much electricity it makes or uses, and when
     off         what happens without it
     tip         what you can do about it
     now         the present state
     notes       ids of physics notes (notes.js) to read more
   Numbers come from MS.sim.P, so that the help always says what the simulation does. */
window.MS = window.MS || {};

MS.devices = (function () {
  const D = MS.data, U = MS.util, f = U.f, P = MS.sim.P;
  const last = () => MS.sim.last() || {}, kw = id => (last().kw || {})[id] || 0;
  const reserve = 'It is a production load: it stops when the battery falls to the night reserve.';
  const essential = 'It is an essential load: at night it may draw on the reserve.';
  const mean = b => b.dust.slice(0, b.rows).reduce((a, x) => a + x, 0) / b.rows;

  const part = (s, p, t) => s.lander[p] || !MS.items.where(s, p) ? `${t} is in the cargo lander` : `You have already taken it from the lander (${MS.items.where(s, p)})`;

  const LIST = {
    solar: { name: 'Solar array', cz: 'solární panely',
      what: `Turns sunlight into electricity. Each row has 10 m² of panels and converts ${f(P.PANEL_EFF * 100)} % of the light that reaches it.`,
      power: 'It makes the most around noon and nothing at night. Dust on the panels and dust in the air both reduce it.',
      off: 'Without sunlight the base lives on the battery, and on the reactor once that is running.',
      tip: 'Brush the dust off (brush, E at a row). You can also fit the spare panels from the cargo lander to empty rows.',
      now: s => `${f(last().solar || 0, 2)} kW from ${s.base.rows} rows, average dust ${f(mean(s.base) * 100)} %`, notes: ['solar', 'dust'] },
    reactor: { name: 'Reactor KRP-1', cz: 'štěpný reaktor',
      what: 'A small fission reactor. Splitting uranium nuclei gives heat, and engines turn about a quarter of the heat into electricity.',
      power: `It makes ${P.REACTOR_KW} kW day and night, in clear weather and in a dust storm.`,
      off: 'Without it you depend on the Sun, which is hardest in the storm season.',
      tip: 'It needs three parts from the cargo lander: the radiator panel, the power cable and the control unit. Install them at the reactor, then switch it on here.',
      now: s => MS.sim.reactorReady(s) ? `connected, ${s.sw.reactor ? 'on' : 'off'}` : `still missing: ${[['radiator', 'radiator panel'], ['cable', 'power cable'], ['controller', 'control unit']].filter(x => !s.reactor[x[0]]).map(x => x[1]).join(', ')}`, notes: ['reactor'] },
    battery: { name: 'Battery', cz: 'akumulátor',
      what: 'Stores electricity that the base does not need at once and gives it back when the panels make too little.',
      power: 'About 5 % of the energy is lost in charging.',
      off: 'When it is empty and nothing is being generated, everything stops, even life support and the heater.',
      tip: 'Compare the night reserve with what one night takes. Production stops at the reserve; essential loads do not.',
      now: s => `${f(s.base.battery, 1)} of ${s.base.batCap} kWh, ${(last().net || 0) >= 0 ? 'charging' : 'discharging'} at ${f(Math.abs(last().net || 0), 2)} kW`, notes: ['energy'] },
    life: { name: 'Life support', cz: 'systém podpory života',
      what: `Keeps the cabin fit to live in: it removes carbon dioxide, adds oxygen from the tank, moves the air and recycles ${f(P.RECYCLE * 100)} % of the water. The computers and lights count here too.`,
      power: `${P.LIFE_KW} kW all the time, about ${f(P.LIFE_KW * D.SOL_MIN / 60)} kWh a sol. It has no switch and is the first to get power.`,
      off: 'Carbon dioxide builds up, oxygen is not replaced and water is lost. Above 1 kPa of CO₂ you tire faster; above 3 kPa it harms your health.',
      tip: 'Never let the battery run empty. If the air gets worse although there is power, look under Faults.',
      now: s => `CO₂ ${f(s.base.pCO2, 2)} kPa, O₂ ${f(s.base.pO2, 1)} kPa`, notes: ['co2', 'energy'] },
    heat: { name: 'Habitat heater', cz: 'topení obytného modulu',
      what: 'An electric heater that keeps the habitat at the temperature set on the thermostat. The equipment and your body give off heat too; the heater supplies the rest.',
      power: s => `Up to ${P.HEAT_MAX} kW: the colder it is outside, the more it uses. While it is running, each degree lower on the thermostat saves about ${f(MS.sim.habUA(s))} W. ${essential}`,
      off: 'The habitat cools slowly, over many hours. Below 10 °C your health suffers.',
      tip: 'If the battery will not last the night, turn the thermostat down a few degrees. A dented hull loses more heat: repair it.',
      now: s => `inside ${f(s.base.habT, 1)} °C, set to ${s.base.setT} °C, outside ${f(MS.sim.env(s).tOut)} °C`, notes: ['balance', 'heat'] },
    gh: { name: 'Greenhouse heating', cz: 'topení skleníku',
      what: 'Keeps the algae culture in the greenhouse at about 20 °C. By day sunlight helps; at night insulating curtains close and cut the heat loss.',
      power: `Up to ${P.GH_MAX} kW, and only while a culture is running. ${essential}`,
      off: 'In the cold the algae weaken and give less food and oxygen. A healthy culture with no heat at all dies in about eight hours.',
      tip: 'Leave it on while the algae grow, and set a night reserve that covers it. Before you start a culture it uses nothing.',
      now: s => s.base.gh.active ? `culture ${f(s.base.gh.health * 100)} % healthy, ${f(last().ghNeed || 0, 2)} kW of heat needed` : 'no culture is running', notes: ['algae'] },
    ext: { name: 'Water extractor', cz: 'extraktor vody',
      what: `Gets water out of what you dig up. It melts the ice in icy regolith and bakes the water out of gypsum: 100 kg gives about ${f(P.ICE_WATER * 100)} kg of water from the ice site and ${f(P.GYP_WATER * 100)} kg from gypsum.`,
      power: `${P.EXT_KW} kW while there is something in the hopper. A kilogram of water takes ${P.KWH_ICE} kWh from ice and ${P.KWH_GYP} kWh from gypsum. ${reserve}`,
      off: 'No new water: the stock slowly falls, and without water there is no propellant.',
      tip: 'Bring icy regolith or gypsum to the hopper. Ice gives more water for less energy.',
      now: s => `hopper ${f(s.base.hopper.ice)} kg of icy regolith and ${f(s.base.hopper.gyp)} kg of gypsum; water tank ${f(s.base.water)} kg`, notes: ['melt', 'perchlorate'] },
    elec: { name: 'Electrolyser', cz: 'elektrolyzér',
      what: 'Splits water into hydrogen and oxygen with an electric current. The hydrogen goes to the Sabatier reactor; the oxygen is for breathing and for the rocket.',
      power: `${f(P.ELEC_KW)} kW, the largest production load. One kilogram of water takes ${P.KWH_ELEC} kWh and gives 0.11 kg of hydrogen and 0.89 kg of oxygen. ${reserve}`,
      off: 'No hydrogen, so no methane, and no new oxygen from water.',
      tip: 'It never takes the water tank below the reserve set under Life support. Switch it off if water or power is short.',
      now: s => `water ${f(s.base.water)} kg, of which ${s.base.reserve} kg is kept; hydrogen ${f(s.base.h2, 2)} kg`, notes: ['electrolysis'] },
    sab: { name: 'Sabatier reactor', cz: 'Sabatierův reaktor',
      what: 'Makes methane, the rocket fuel, from hydrogen and the carbon dioxide of the Martian air. Water forms as well and goes back to the tank.',
      power: `${P.SAB_KW} kW while it has hydrogen, for at most ${P.SAB_MAX} kg of methane an hour. ${reserve}`,
      off: 'No methane is made, and Meridian-2 needs it for the flight home.',
      tip: s => s.plant.catalyst ? 'It works as fast as the electrolyser supplies hydrogen.' : `It does not work without a catalyst. ${part(s, 'catalyst', 'The cartridge')}: install it at the plant with the wrench.`,
      now: s => `catalyst ${s.plant.catalyst ? 'installed' : 'missing'}; methane gas ${f(s.base.ch4gas, 2)} kg`, notes: ['sabatier'] },
    liq: { name: 'Liquefier and cryocooler', cz: 'zkapalňovač a kryogenní chladič',
      what: `Two jobs. The liquefier cools methane and oxygen until they turn liquid and fit into the tanks. The cryocooler then keeps the tanks cold. ${P.O2_KEEP} kg of oxygen always stays as gas for you to breathe.`,
      power: `Liquefying takes ${P.LIQ_KW} kW and stops at the night reserve. Keeping the tanks cold takes ${P.HOLD_KW} kW day and night and may use the reserve.`,
      off: `The liquids slowly boil away: about ${P.BOIL_CH4} kg of methane and ${f(P.BOIL_LOX)} kg of oxygen a sol.`,
      tip: 'Once there is liquid in the tanks, leave it on, even when they are full.',
      now: s => `liquefying ${f(kw('liq'), 2)} kW, cooling the tanks ${f(kw('hold'), 2)} kW; methane ${f(s.base.lch4)} kg, oxygen ${f(s.base.lox)} kg`, notes: ['cryo'] },
    eds: { name: 'Dust shields (EDS)', cz: 'elektrodynamické protiprachové štíty',
      what: `A sheet of glass with thin electrodes over a row of panels. A short pulse of changing voltage throws off most of the dust, about ${f((1 - P.EDS_KEEP) * 100)} %.`,
      power: `${f(P.EDS_KWH * 1000)} Wh for each row and pulse, which is very little. The glass itself takes ${f((1 - P.EDS_T) * 100)} % of the light.`,
      off: 'Dust stays on the panels until you brush it off or the wind clears it.',
      tip: 'Four shields are in the cargo lander. Carry one to a row and fit it with the wrench. On AUTO they pulse once a sol, at midnight.',
      now: s => `${(s.base.eds || []).filter(Boolean).length} of ${s.base.rows} rows have a shield`, notes: ['eds', 'dust'] },
    rover: { name: 'Rover charger', cz: 'nabíječka vozítka',
      what: `Charges the battery of the rover, which holds ${P.ROVER_CAP} kWh.`,
      power: `${P.ROVER_KW} kW while the rover stands at the charging post. From empty to full takes about ${f(P.ROVER_CAP / (P.ROVER_KW * 0.9))} hours. ${reserve}`,
      off: 'The rover keeps the charge it has, but you cannot drive far.',
      tip: s => s.rover.hasBattery ? 'Drive close to the post and let go of W: the rover docks by itself.' : `The rover has no battery yet. ${part(s, 'roverBattery', 'The pack')}: install it with the wrench.`,
      now: s => s.rover.hasBattery ? `rover battery ${f(s.rover.bat, 1)} of ${P.ROVER_CAP} kWh, ${MS.sim.roverNearCharger(s) ? 'at the post' : 'not at the post'}` : 'no battery in the rover', notes: ['energy'] },
  };

  const val = (x, s) => typeof x === 'function' ? x(s) : x;
  function cardHTML(id) {
    const d = LIST[id], s = MS.state.get(); if (!d || !s) return '';
    const line = (t, x) => `<p><b>${t}:</b> ${val(x, s)}</p>`;
    const read = d.notes.filter(n => s.notes[n]).map(n => `<button data-read="${n}">${MS.notes.byId[n].title}</button>`).join('');
    return `<div class="row"><b>${d.name}</b><span class="spacer"></span>${MS.handbook.cz(d.cz)}</div><p>${val(d.what, s)}</p>
      ${line('Power', d.power)}${line('Without it', d.off)}${line('What you can do', d.tip)}${line('Now', d.now)}
      <div class="row">${read}<span class="spacer"></span><button data-termclose="1">Close</button></div>`;
  }
  // ---- I at a panel or a rack: what it is and what it shows now. Only a short summary; the controls stay in the console.
  const sols = s => s.base.food / Math.max(1, s.base.ration), left = s => D.TOTAL_SOLS - s.sol;
  function partState(s, p) {
    const n = s.lander[p] || 0, at = MS.items.where(s, p), more = [n ? `${n > 1 ? n + ' ' : ''}in the wreck of the cargo lander` : '', at].filter(Boolean);
    const done = { catalyst: s.plant.catalyst, radiator: s.reactor.radiator, cable: s.reactor.cable, controller: s.reactor.controller, roverBattery: s.rover.hasBattery, beacon: s.pad.beacon }[p];
    const fitted = p === 'panel' ? s.base.rows - 6 : p === 'eds' ? (s.base.eds || []).filter(Boolean).length : 0;
    if (done) return 'installed'; return [fitted > 0 ? `${fitted} installed` : '', ...more].filter(Boolean).join('; ') || '–';
  }
  const PANELS = {
    eclss: { name: 'Air: life-support rack (ECLSS)', what: 'It takes carbon dioxide out of the air, adds oxygen and buffer gas (nitrogen and argon) and blows the air through the scrubber. The dials show the values of the cabin.', more: 'Life support',
      rows: s => [['Carbon dioxide', `${f(s.base.pCO2, 2)} kPa (limit 0.40)`], ['Oxygen', `${f(s.base.pO2, 1)} kPa (warning below 16)`], ['Cabin pressure', `${f(s.base.habP, 1)} kPa`], ['Oxygen gas in the tank', `${f(s.base.o2gas)} kg`], ['Buffer gas', `${f(s.base.buffer, 1)} kg`], ['Power', `${f(kw('life'), 2)} of ${P.LIFE_KW} kW`]] },
    waterrack: { name: 'Water recovery', what: `It cleans the water from your breath, the washing and the toilet, so that you can drink it again. About ${f(P.RECYCLE * 100)} % comes back; the rest is lost.`, more: 'Life support',
      rows: s => [['Water in the tank', `${f(s.base.water)} kg`], ['Kept from the electrolyser', `${s.base.reserve} kg`], ['Waiting in the hopper', `${f(s.base.hopper.ice)} kg of icy regolith, ${f(s.base.hopper.gyp)} kg of gypsum`], ['Water extractor', kw('ext') > 0.01 ? 'running' : 'not running']] },
    stowrack: { name: 'Stowage', what: 'Small spares for the habitat are kept here: a fan motor, heater relays and patches for leaks. You take them when you repair a fault. The large parts for the base are too big for this rack; the list says where each one is.', more: 'Mission',
      rows: s => [...Object.keys(D.parts).map(p => [D.parts[p].name, partState(s, p)]), ['Meteorite samples for Earth', `${s.samples}`], ['Algae starter vials', `${s.base.gh.vials}`]] },
    galley: { name: 'Galley: food and water', what: s => `Dried and packed meals, warmed with hot water. One meal is a third of the daily ration, ${f(s.base.ration / 3)} kcal.`, more: 'Life support',
      rows: s => [['Food left', `${Math.round(s.base.food).toLocaleString('en-GB')} kcal`], [`At ${s.base.ration.toLocaleString('en-GB')} kcal a sol`, `enough for ${f(sols(s))} sols`], ['Until Meridian-2 lands', `${left(s)} sols: ${sols(s) >= left(s) ? 'the food is enough' : `${f(left(s) - sols(s))} sols short`}`], ['From the algae so far', `${f(s.base.gh.made)} kcal`], ['Water in the tank', `${f(s.base.water)} kg`]] },
    medrack: { name: 'Medical and emergency rack', what: 'First aid, breathing apparatus and dosimeters. In this game you do not use it yourself: your health comes back when you eat, drink, sleep and breathe good air.', more: 'Life support',
      rows: s => [['Health', `${f(s.vit.health)} %`], ['Fatigue', `${f(s.vit.fatigue)} %`], ['Radiation today', `${f(s.dose.today, 2)} mSv`], ['Radiation in all', `${f(s.dose.total, 1)} mSv (NASA career limit 600)`]] },
    glovebox: { name: 'Glovebox', what: 'A sealed chamber for two optional experiments with Martian soil: you reach in through the gloves, and filtered air is drawn in, so that nothing gets out. E opens the experiments.', more: 'Physics notes', rows: s => MS.lab.status(s) },
    airpanel: { name: 'Airlock panel', what: 'A pump moves the air between the airlock and the habitat. It recovers 90 % of the air; the rest is lost to Mars each time. The outer door opens only at Mars pressure, the inner one only at habitat pressure. Press the panel with free hands (1).', more: 'Physics notes',
      rows: s => [['Pressure in the airlock', `${f(MS.interior.airlockPressure(s), 1)} kPa`], ['Habitat', `${f(s.base.habP, 1)} kPa`], ['Outside', `${f(MS.sim.env(s).pres, 2)} kPa`], ['Gas lost so far', `${f(s.base.gasLost || 0, 1)} kg`]] },
    suitrack: { name: 'Suit rack', what: 'Here the suit charges and refills with oxygen, water and liquid food when you hang it up.', more: 'Life support',
      rows: s => [['Oxygen', `${f(s.suit.o2 / P.EVA_O2, 1)} hours at average work`], ['Battery', `${f(s.suit.bat, 1)} of ${P.SUIT_BAT} kWh`], ['Drink bag', `${f(s.suit.water ?? 0, 1)} L`], ['Liquid food', `${f(s.suit.food ?? 0)} kcal`]] },
    toolboard: { name: 'Tool board', what: 'Spare tools and the ultrasonic leak detector, which you take when the habitat has a leak. Your own tools hang on the suit belt.', more: 'Faults',
      rows: () => MS.ui.TOOLS.map((t, i) => [`${i + 1} · ${t.name}`, t.use]) },
    console: { name: 'Base console', what: 'It controls the whole base: power, life support, faults, the propellant plant, the mission and messages from Earth. E opens it here; H opens it anywhere.', more: 'all tabs',
      rows: s => [['Battery', `${f(s.base.battery)} of ${s.base.batCap} kWh`], ['Faults', MS.faults.act(s) ? 'one reported' : 'none'], ['Unread messages', `${s.inbox.filter(x => x.unread).length}`]] },
    bunk: { name: 'Bunk', what: 'E: you rest until evening if it is still day, then sleep until 6:30. Alarms wake you.', more: '',
      rows: s => [['Fatigue', `${f(s.vit.fatigue)} % (sleep takes away 12 % an hour)`], ['Habitat temperature', `${f(s.base.habT, 1)} °C`]] },
    innerdoor: { name: 'Inner airlock door', what: 'A sliding pressure door. It stays locked until both sides have the same pressure.', more: '', rows: s => [['Airlock', `${f(MS.interior.airlockPressure(s), 1)} kPa`], ['Habitat', `${f(s.base.habP, 1)} kPa`]] },
    bioreactor: { name: 'Algae photobioreactor', what: 'Algae in the tubes use light and carbon dioxide to make food and oxygen. They need warmth.', more: 'Life support',
      rows: s => [['Culture', s.base.gh.active ? `${f(s.base.gh.health * 100)} % healthy` : 'not started'], ['Harvested so far', `${f(s.base.gh.made)} kcal`], ['Starter vials', `${s.base.gh.vials}`], ['Heat needed now', `${f(last().ghNeed || 0, 2)} kW`]] },
    lander: { name: 'Wreck of the cargo lander', what: 'E: choose a part and take it. This is what is still inside.', more: 'Mission',
      rows: s => { const r = Object.keys(D.parts).filter(p => s.lander[p]).map(p => [D.parts[p].name, `${s.lander[p]} × ${D.parts[p].kg} kg`]); return r.length ? r : [['Nothing left', '']]; } },
  };
  const DEVICE = { reactor: 'reactor', charger: 'rover', rover: 'rover' };       // outside: the same help as in the console
  const has = kind => !!(PANELS[kind] || DEVICE[kind]);
  function panelHTML(kind) {
    const s = MS.state.get(); if (!s) return ''; if (DEVICE[kind]) return cardHTML(DEVICE[kind]);
    const p = PANELS[kind]; if (!p) return '';
    return `<div class="row"><b>${p.name}</b></div><p>${val(p.what, s)}</p><table class="panel-now">${p.rows(s).map(([a, b]) => `<tr><td>${a}</td><td><b>${b}</b></td></tr>`).join('')}</table>
      <p class="muted">${p.more ? `Details and controls: console (H) → ${p.more}. ` : ''}I closes this card; so does walking away.</p>`;
  }
  let openKind = null;
  function toggle(kind) {
    if (openKind === kind && MS.handbook.closeCard()) { openKind = null; return; }
    openKind = kind; MS.handbook.popCard(panelHTML(kind), innerWidth / 2 + 40, innerHeight * 0.24, 'panelcard');
  }
  function watch(t) { if (openKind && (!t || t.kind !== openKind)) { openKind = null; MS.handbook.closeCard(); } }        // you have turned or walked away
  const name = (id, t) => `<span class="term" data-device="${id}" title="What is this?">${t || LIST[id].name}</span>`;
  return { LIST, name, cardHTML, has, toggle, watch };
})();
