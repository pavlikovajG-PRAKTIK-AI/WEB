/* Mesa Station — physics and life-support simulation.
   Advances the world minute by minute: sun, weather, power, heat, gases, water, propellant, body. */
window.MS = window.MS || {};

MS.sim = (function () {
  const D = MS.data, U = MS.util;
  const P = {
    PANEL_EFF: 0.24, PANEL_TILT: 30,       // ~ multi-junction panels, tilted to the south
    LIFE_KW: 0.9,                          // ~ CO2 removal, fans, water recycler, computers, lights
    HEAT_MAX: 4, HAB_C: 3.0e6,             // ~ heater kW, thermal capacity J/K
    HAB_UA0: 22,                           // ~ W/K heat loss coefficient
    GH_MAX: 3, GH_UA_DAY: 50, GH_UA_NIGHT: 14, GH_AREA: 25, GH_GLAZE: 0.7, GH_EFF: 0.02,
    EXT_KW: 2.0, ICE_WATER: 0.7, KWH_ICE: 0.25, GYP_WATER: 0.18, KWH_GYP: 1.3,
    ELEC_KW: 3.0, KWH_ELEC: 6.3,           // ✓ 4.4 kWh/kg theoretical, ~70 % efficient
    SAB_KW: 0.6, SAB_MAX: 0.15,            // kg CH4 per hour
    LIQ_KW: 0.8, HOLD_KW: 0.25, KWH_LCH4: 2.6, KWH_LOX: 1.1, O2_KEEP: 80,
    BOIL_CH4: 1.4, BOIL_LOX: 5.0,          // ~ kg/sol vented without the cryocooler
    REACTOR_KW: 10,
    EDS_T: 0.95, EDS_KEEP: 0.15, EDS_KWH: 0.02,  // ~ shield glass lets 95 % of the light through; a pulse leaves 15 % of the settled dust; energy per row per pulse
    ROVER_KW: 1.5, ROVER_CAP: 20, SUIT_BAT: 4, SUIT_O2: 0.7,
    // Supplies for 8 hours of work in the suit. ✓ Water: at least 240 mL per EVA hour (NASA-STD-3001, V2 11030); a 64 oz (1.9 L) bag is being
    // considered, today's holds about 1 L. ✓ Food: 400–600 kcal in the suit (NASA, Recommendations for In-Suit Nutrition, 2022).
    SUIT_WATER: 1.9, SUIT_FOOD: 400, POUCH: 200,
    // ✓ Working in the suit: 0.086 kg O2, 0.24 kg water and 1.062 MJ = 254 kcal an hour (NASA BVAD Rev 2, 2022, Table 4-70)
    EVA_KCAL: 254, EVA_O2: 0.086, EVA_WATER: 0.24, FOOD_EMPTY: 5000, DRINK_EMPTY: 4,
    O2_SOL: 0.84, CO2_SOL: 1.0, WATER_SOL: 1.1, RECYCLE: 0.92,   // ✓ O2 0.84, CO2 1.01 kg/day (NASA BVAD Rev 2, Table 3-23); washing water and recycling ~ game values
    DOSE_DAY: 0.67,                        // ✓ mSv per Earth day on the surface from cosmic rays (Curiosity RAD, Hassler 2014; SwRI release)
  };
  // Effort outside, kcal an hour. ✓ Average work and walking 254 (BVAD). ✓ Measured on the Moon (Waligora & Horrigan, N75-14397, Table II and p. 778):
  // riding the rover 123, setting up equipment and other overhead work 270; carrying a load, drilling and steep climbs 350–450.
  // ~ So the game takes 400 for digging and for walking with a full load (in proportion for a smaller one), 400 for loping, 150 for standing.
  const EFFORT = { ride: 123, stand: 150, setup: 270, heavy: 400, lope: 400 };
  function outBurn(s, ctx) {
    const pl = s.player; if (pl.driving) return EFFORT.ride;
    if (ctx.kcal) return ctx.kcal;
    if (ctx.still) return EFFORT.stand;
    const load = Math.min(1, MS.items.mass(s.carry) / D.CARRY_CAP), walk = P.EVA_KCAL + (EFFORT.heavy - P.EVA_KCAL) * load;
    return ctx.running ? Math.max(EFFORT.lope, EFFORT.lope + 60 * load) : walk;
  }
  // Fatigue, % an hour: 3.5 for being awake, and more the harder you work. Work physiology accepts about a third of the aerobic capacity
  // for an 8-hour day. ✓ Average ISS crew member 43.7 ml O2/kg/min (NASA/TP-2010-216115), at 80 kg about 1,040 kcal an hour: a third is
  // ~350. ~ The scale of the game: at that effort a rested person (15 %) is exhausted (100 %) after 8 hours.
  const tire = kcal => 3.5 + Math.max(0, kcal - 100) * 0.029;
  let last = {};   // flows from the latest step, for the UI

  function lsAt(s) { return (D.LS0 + D.LS_PER_SOL * ((s.sol - 1) + s.minute / D.SOL_MIN)) % 360; }
  function tauBase(ls) { return 0.42 + 0.38 * Math.max(0, Math.sin(U.rad(ls - 180))); }

  function env(s) {
    const ls = lsAt(s);
    const hour = s.minute / D.SOL_MIN * 24;
    const lat = U.rad(D.LAT);
    const dec = Math.asin(Math.sin(U.rad(D.OBLIQUITY)) * Math.sin(U.rad(ls)));
    const H = U.rad((hour - 12) * 15);
    const sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
    // Sun direction: east = +x, north = −z, up = +y
    const E = -Math.cos(dec) * Math.sin(H);
    const N = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H);
    const sun = { x: E, y: sinEl, z: -N };
    const nu = U.rad(ls - 251);                                   // ✓ perihelion at Ls ≈ 251°
    const S = D.S_MEAN * Math.pow((1 + D.ECC * Math.cos(nu)) / (1 - D.ECC * D.ECC), 2);
    const tau = s.weather.tau;
    const mu = Math.max(0, sinEl);
    let direct = 0, diffuse = 0, T = 0;
    if (sinEl > -0.05) {
      T = Math.exp(-tau / Math.max(mu, 0.06));
      direct = S * T;                                            // on a surface facing the Sun
      diffuse = S * Math.max(0, sinEl + 0.05) * 0.45 * (1 - T) * Math.exp(-tau / 4);
    }
    const horiz = direct * mu + diffuse;
    const tilt = U.rad(P.PANEL_TILT);
    const cosInc = Math.max(0, sun.y * Math.cos(tilt) + sun.z * Math.sin(tilt));
    const panelG = direct * cosInc + diffuse;
    const noonEl = Math.PI / 2 - Math.abs(lat - dec);
    const tMean = -62 + 9 * Math.sin(U.rad(ls));
    const amp = 30 * (1 - 0.55 * Math.min(1, tau / 3)) * (0.55 + 0.45 * Math.sin(noonEl));
    const tOut = tMean + amp * Math.cos(2 * Math.PI * (hour - 14) / 24);
    const pres = 0.78 + 0.07 * Math.cos(U.rad(ls - 250));
    // Earth–Mars distance with circular orbits, opposition on Earth day 175
    const eDay = ((s.sol - 1) * D.SOL_MIN + s.minute) / 1440;
    const dTheta = U.rad(-80.8 + 0.98561 * eDay - 0.52403 * eDay);
    const au = Math.sqrt(1 + 1.524 * 1.524 - 2 * 1.524 * Math.cos(dTheta));
    return { ls, hour, sinEl, sun, S, tau, T, horiz, panelG, tOut, pres, au, delayMin: au * 499 / 60, eDay, dec, noonEl };
  }

  function season(ls) {
    if (ls < 90) return 'northern spring';
    if (ls < 180) return 'northern summer';
    if (ls < 270) return 'northern autumn';
    return 'northern winter';
  }

  function unlock(s, id, ev) {
    if (s.notes[id]) return;
    (MS.notes.byId[id].needs || []).forEach(k => unlock(s, k, null));      // first the simpler notes it builds on, without a message
    s.notes[id] = true; s.newNotes.push(id);
    if (ev) ev.push({ type: 'note', id });
  }
  // during the first days only the notes that help with the tasks are announced
  const early = s => !!(s.mission && s.mission.phase === 1);
  // Radiation. Galactic cosmic rays: on the surface of Mars extra shielding brings no meaningful reduction below several hundred
  // g/cm² (✓ Slaba et al. 2013, NASA/TP-2013-217983), so the shelter does nothing against them; ~ 0.95 for the hull with its water and plastics.
  // Solar particles: 20 g/cm² of regolith all round a module cut the dose of the February 1956 event from 9.9 to 6.3 rem (✓ Simonsen & Nealy
  // 1991, NASA TP-3079, p. 19). ✓ The same report: against large flares water needs 15–30 % less mass than aluminium (p. 11 ff.). ~ The game
  // takes water to be only as good as regolith, which is on the safe side.
  // The shelter under the floor: ~ a crawl space 2.0 × 0.9 × 0.9 m with 1,200 kg of water in the walls and above it (7.0 m²); from below
  // the planet itself shields. A central shelter in the water store: as in the TransHab design. ~ 0.9 for the hull alone.
  const HULL_GCR = 0.95, HULL_SPE = 0.9, JACKET_KG = 1200, JACKET_M2 = 2.0 * 0.9 + 2 * (2.0 + 0.9) * 0.9, JACKET = JACKET_KG / JACKET_M2 / 10;   // g/cm²
  function shielding(s) { return { gcr: HULL_GCR, hull: HULL_SPE, shelter: HULL_SPE * Math.pow(6.3 / 9.9, JACKET / 20), areal: JACKET, inShelter: !!s.player.shelter }; }
  function habUA(s) { return P.HAB_UA0 * (s.base.broken && s.base.broken.hab ? 1.4 : 1); }   // ~ a dented hull panel lets 40 % more heat out
  function reactorReady(s) { return s.reactor.radiator && s.reactor.cable && s.reactor.controller; }
  function roverNearCharger(s) { return Math.hypot(s.rover.x - 13, s.rover.z - 17) < 9 && (!s.player.driving || !!s.rover.docked); }

  // Electrodynamic dust shields: one short pulse lifts most of the charged dust off every fitted row (auto: once a sol, at midnight)
  function pulseEds(s, ev, auto) {
    const b = s.base, rows = (b.eds || []).map((on, i) => on && i < b.rows && !(b.broken && b.broken['row' + i]) ? i : -1).filter(i => i >= 0);
    if (!rows.length) return 0;
    const need = rows.length * P.EDS_KWH;
    if (b.battery < need + 0.5) { if (!auto && ev) ev.push({ type: 'toast', text: 'The battery is too low to pulse the dust shields.' }); return 0; }
    let removed = 0;
    for (const i of rows) { removed += b.dust[i] * (1 - P.EDS_KEEP); b.dust[i] *= P.EDS_KEEP; }
    b.battery -= need;
    if (ev) unlock(s, 'eds', ev);
    return removed / rows.length;
  }

  // --- the front of a dust storm: a wall of dust that crosses the plain and passes over the base.
  // Speed 14 m/s, as measured for dust spreading in the 2018 storm (Sánchez-Lavega et al. 2019, arXiv 1906.00963: 14 ± 4 m/s)
  const FRONT_V = 14 * 60, FRONT_SEEN = 32000;                      // metres a minute; metres from which the wall shows above the mesas
  const now = s => s.sol * D.SOL_MIN + s.minute;
  const hhmm = at => { const m = Math.round((at % D.SOL_MIN) / D.SOL_MIN * 24 * 12) * 5; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const side = az => az < -1.95 ? 'south-west' : az > -1.2 ? 'north-west' : 'west';
  // direction x, z towards the storm, distance in metres and strength, or null when no front is in sight
  function front(s) {
    const st = s.weather.storm; if (!st || !st.at) return null;
    const d = (st.at - now(s)) * FRONT_V; if (d <= 0 || d > FRONT_SEEN) return null;
    return { x: Math.sin(st.az), z: -Math.cos(st.az), d, k: U.smooth(FRONT_SEEN, FRONT_SEEN * 0.8, d), side: side(st.az), eta: hhmm(st.at), min: d / FRONT_V };
  }

  // is the dust already over the base?
  const inStorm = s => !!s.weather.storm && !(s.weather.storm.at && now(s) < s.weather.storm.at);

  // --- once per sol: weather, dust, events
  function newSol(s, ev) {
    const R = U.rng(s.seed + s.sol * 7919);
    const ls = lsAt(s);
    const w = s.weather;
    s.dose.today = 0;
    if (w.storm) {
      w.storm.left--;
      if (w.storm.left <= 0) { ev.push({ type: 'toast', text: 'The dust storm is over. The sky will clear day by day.' }); w.storm = null; }
    } else if (w.global && s.sol === w.global.start) {
      w.storm = { kind: 'planet-wide', peak: w.global.peak, left: w.global.len, len: w.global.len, at: 0 };
      ev.push({ type: 'storm', text: 'Orbiters report a planet-wide dust storm. The Sun will be a dim smudge for weeks.' });
    } else {
      const chance = ls >= 180 ? 0.05 : 0.02;
      if (R() < chance && !(early(s) && s.sol <= 8)) {            // no storm while the player is still securing the base
        const regional = ls >= 180;
        const len = regional ? 4 + Math.floor(R() * 6) : 1 + Math.floor(R() * 3);
        w.storm = { kind: regional ? 'regional' : 'local', peak: regional ? 2 + R() * 1.5 : 1 + R() * 0.5, left: len, len,
          at: s.sol * D.SOL_MIN + (9.8 + R() * 5) / 24 * D.SOL_MIN, az: -Math.PI / 2 + (R() - 0.5) * 1.6 };             // the front arrives by daylight, from the west
        ev.push({ type: 'storm', text: `Orbiters see a ${w.storm.kind} dust storm heading for the base (optical depth up to ${U.f(w.storm.peak, 1)}). Its front should arrive at about ${hhmm(w.storm.at)} from the ${side(w.storm.az)}.` });
      }
    }
    if (w.storm) unlock(s, 'storm', ev);
    // Dust settles on the panels; dust devils sometimes blow it away
    const settle = 0.0026 * (w.tau / 0.5);
    for (let i = 0; i < 10; i++) s.base.dust[i] = Math.min(0.9, s.base.dust[i] + settle);
    if (ls < 180 && !w.storm && R() < 0.05) {
      for (let i = 0; i < 10; i++) s.base.dust[i] *= 0.6;
      ev.push({ type: 'toast', text: 'A dust devil swept across the solar array yesterday and blew off some of the dust.' });
    }
    if (s.sw.eds) pulseEds(s, ev, true);
    if (MS.faults) MS.faults.daily(s, ev, R);            // something in the habitat may break later today
    // Solar particle event: rare, announced by the space weather service
    if (R() < 1 / 110) {
      w.spe = 10 * 60; w.speRate = 0.8 * Math.pow(12, R());   // ~ 8 to 96 mSv in ten hours outside: from about the event of May 2024 (✓ 8.1 mGy, NASA) to that of February 1956 (✓ 99 mSv, NASA TP-3079)
      ev.push({ type: 'storm', text: `Space weather alert: a solar particle event is hitting Mars (about ${U.f(w.speRate, 1)} mSv per hour outside). Go inside and climb into the shelter under the floor (E on the hatch) for the next 10 hours: its walls are full of water.` });
      unlock(s, 'radiation', ev);
    }
  }

  function updateTau(s, ev) {
    const w = s.weather, base = tauBase(lsAt(s)), st = w.storm, since = st && st.at ? now(s) - st.at : 1e9;
    if (st && st.at && ev && !st.seen && front(s)) { st.seen = 1; ev.push({ type: 'storm', text: `A wall of dust has risen on the ${side(st.az)}ern horizon. It is about ${Math.round(front(s).d / 1000)} km away and will reach you at about ${hhmm(st.at)}.` }); }
    if (st && st.at && ev && !st.here && since >= 0) { st.here = 1; ev.push({ type: 'storm', text: 'The dust front is passing over the base. The wind exerts little force in this thin air, but the daylight is fading.' }); }
    if (st && since < 0) { w.tau += (base - w.tau) * 0.002; return; }                // the front is still on its way
    if (w.storm) {
      const age = w.storm.len - w.storm.left;                   // sols since it started
      const rise = Math.min(1, (age + 0.6) / Math.max(1, w.storm.len * 0.15));
      const fall = Math.min(1, w.storm.left / Math.max(1, w.storm.len * 0.4));
      w.tau = U.lerp(base, Math.max(base, w.storm.peak * Math.min(rise, fall)), U.smooth(-5, 50, since));
    } else {
      w.tau += (base - w.tau) * 0.002;                           // per minute, relaxes after a storm
    }
  }

  // --- one step of at most one minute
  function step(s, dtMin, ctx, ev) {
    const e = env(s), b = s.base, pl = s.player, dt = dtMin / 60, perSol = dtMin / D.SOL_MIN;
    const inside = pl.inHab;
    if (MS.faults) MS.faults.tick(s, ev);
    if (MS.lab) MS.lab.tick(s);
    const FL = MS.faults ? MS.faults.loads(s) : { lifeKW: P.LIFE_KW, co2: 1, heatOff: false, rejectW: 0, o2hold: false };
    // Generation
    let solar = 0;
    const bk = b.broken || {};
    for (let i = 0; i < b.rows; i++) if (!bk['row' + i]) solar += e.panelG * 10 * P.PANEL_EFF * (1 - b.dust[i]) * (b.eds && b.eds[i] ? P.EDS_T : 1);   // a row hit by the rover gives nothing; a shield's cover glass costs a little light
    solar /= 1000;
    const reactor = (s.sw.reactor && reactorReady(s)) ? P.REACTOR_KW : 0;
    const gen = solar + reactor;
    // Habitat heat balance: internal heat from equipment and the body
    const ua = habUA(s);
    const internal = FL.lifeKW + (inside ? 0.1 : 0);
    const heatNeed = FL.heatOff ? 0 : U.clamp((ua * (b.setT - e.tOut)) / 1000 - internal + (b.setT - b.habT) * 0.8, 0, P.HEAT_MAX);
    // Greenhouse heat: insulating curtains close at night
    let ghNeed = 0;
    const sunUp = e.sinEl > 0;
    if (b.gh.active) {                                            // the culture needs the heat whether or not the heating is on
      const gain = e.horiz * P.GH_AREA * P.GH_GLAZE * 0.8;
      ghNeed = U.clamp(((sunUp ? P.GH_UA_DAY : P.GH_UA_NIGHT) * (20 - e.tOut) - gain) / 1000, 0, P.GH_MAX);
    }
    const liquids = b.lch4 > 0.01 || b.lox > 0.01;
    const hasMat = b.hopper.ice > 0.01 || b.hopper.gyp > 0.01;
    // Full tanks stop the plant: the electrolyser when neither product is needed any more, the Sabatier reactor with the methane tank
    const fullCH4 = b.lch4 >= D.TARGET_CH4, fullLOX = b.lox >= D.TARGET_LOX, ready = fullCH4 && fullLOX;
    const canElec = b.water > b.reserve && (b.h2 < 40 || fullCH4) && !(ready && b.o2gas >= P.O2_KEEP) && !bk.plant;
    const canSab = s.plant.catalyst && b.h2 > 0.005 && !fullCH4 && !bk.plant;
    const canLiq = (b.ch4gas > 0.01 && !fullCH4) || (b.o2gas > P.O2_KEEP + 0.01 && !fullLOX);
    const roverCharge = s.rover.hasBattery && s.rover.bat < P.ROVER_CAP - 0.01 && roverNearCharger(s);
    const suitCharge = inside && s.suit.bat < P.SUIT_BAT - 0.001;
    const loads = [
      ['life', FL.lifeKW],
      ['heat', heatNeed],
      ['suit', suitCharge ? 0.4 : 0],
      ['hold', s.sw.liq && liquids ? P.HOLD_KW : 0],
      ['gh', s.sw.gh ? ghNeed : 0],
      ['ext', s.sw.ext && hasMat ? P.EXT_KW : 0],
      ['elec', s.sw.elec && canElec ? P.ELEC_KW : 0],
      ['sab', s.sw.sab && canSab ? P.SAB_KW : 0],
      ['liq', s.sw.liq && canLiq ? P.LIQ_KW : 0],
      ['rover', roverCharge ? P.ROVER_KW : 0],
    ];
    // Essential loads may empty the battery. Production runs only while the charge is above the night reserve:
    // below it, the panels fill the battery first
    const essential = { life: 1, heat: 1, suit: 1, hold: 1, gh: 1 };
    const keep = b.batCap * (b.keep ?? 0.3);
    let budget = gen * dt + Math.min(b.battery, 14 * dt), used = 0;
    const fr = {}, kw = {};
    for (const [id, d] of loads) {
      const want = d * dt;
      const avail = essential[id] ? budget : b.battery <= keep ? 0 : Math.min(budget, Math.max(0, gen * dt - used) + Math.max(0, Math.min(b.battery - keep, 14 * dt) - Math.max(0, used - gen * dt)));
      const give = Math.max(0, Math.min(want, avail));
      budget -= give; used += give;
      fr[id] = want > 0 ? give / want : 0;
      kw[id] = give / Math.max(dt, 1e-9);
    }
    const net = gen * dt - used;
    if (net > 0) b.battery = Math.min(b.batCap, b.battery + net * 0.95);
    else b.battery = Math.max(0, b.battery + net);
    s.stats.solarKWh += solar * dt; s.stats.reactorKWh += reactor * dt;

    // Habitat temperature: C·dT/dt = P_heat + P_internal − UA·(T − T_out)
    const pIn = (kw.heat + fr.life * FL.lifeKW + (inside ? 0.1 : 0)) * 1000;
    // Thermal control loop: above the setpoint, a pumped fluid loop dumps heat to the external radiator
    // (a fault: the radiator valve stuck open keeps the loop dumping heat even when the habitat is cold)
    const reject = (b.habT > b.setT + 0.5 && fr.life > 0.3 ? Math.min(3000, (b.habT - b.setT - 0.5) * 900) : 0) + FL.rejectW * fr.life;
    const dTdt = (pIn - reject - ua * (b.habT - e.tOut)) / P.HAB_C * 3600;   // K per hour
    b.habT += dTdt * dtMin / 60;

    // Gases and water
    const lifeOK = fr.life;
    const o2Use = inside ? P.O2_SOL * perSol : 0;
    if (b.o2gas > o2Use && lifeOK > 0.3) {
      b.o2gas -= o2Use;
      if (!FL.o2hold) b.pO2 = Math.min(18.6, b.pO2 + 2 * dt);   // (a leak check closes the O2 make-up valve)
    } else if (inside) {
      b.pO2 = Math.max(0, b.pO2 - 0.43 * perSol);
    }
    if (inside) b.pCO2 += 0.37 * perSol;
    b.pCO2 = Math.max(0.3, b.pCO2 - 2.0 * perSol * lifeOK * FL.co2);   // (a stopped cabin fan: no air through the scrubber)
    if (MS.faults) MS.faults.gas(s, dtMin);                      // leaks and the pressure controller (buffer gas)
    b.water = Math.max(0, b.water - P.WATER_SOL * perSol * (1 - P.RECYCLE * lifeOK));
    if (inside) b.water += (pl.asleep ? 0.05 : 0.1) * dt * P.RECYCLE * lifeOK;      // what you breathe out, sweat and pass as urine goes through the recycler too
    // food leaves the stores only when you eat a meal (actions.eat)

    // Water extractor: melt ice-rich regolith, then bake gypsum
    if (fr.ext > 0) {
      let kwh = P.EXT_KW * dt * fr.ext;
      if (b.hopper.ice > 0) {
        const w = Math.min(kwh / P.KWH_ICE, b.hopper.ice * P.ICE_WATER);
        b.hopper.ice = Math.max(0, b.hopper.ice - w / P.ICE_WATER); b.water += w; kwh -= w * P.KWH_ICE; s.stats.ice += w;
      }
      if (kwh > 0 && b.hopper.gyp > 0) {
        const w = Math.min(kwh / P.KWH_GYP, b.hopper.gyp * P.GYP_WATER);
        b.hopper.gyp = Math.max(0, b.hopper.gyp - w / P.GYP_WATER); b.water += w;
      }
    }
    // Electrolysis: 2 H2O → 2 H2 + O2
    if (fr.elec > 0) {
      const w = Math.min(P.ELEC_KW * dt * fr.elec / P.KWH_ELEC, b.water - b.reserve);
      if (w > 0) { b.water -= w; b.h2 = Math.min(41, b.h2 + w * 0.1119); b.o2gas += w * 0.8881; if (!early(s)) unlock(s, 'electrolysis', ev); }
    }
    // Sabatier: CO2 + 4 H2 → CH4 + 2 H2O
    if (fr.sab > 0) {
      const m = Math.min(P.SAB_MAX * dt * fr.sab, b.h2 / 0.503);
      if (m > 0) { b.h2 -= m * 0.503; b.ch4gas += m; b.water += m * 2.246; b.buffer = Math.min(200, b.buffer + m * 2.743 * 0.035); unlock(s, 'sabatier', ev); }
    }
    // Liquefier and cryocooler
    if (fr.liq > 0) {
      let kwh = P.LIQ_KW * dt * fr.liq;
      const had = ready, c = Math.min(b.ch4gas, kwh / P.KWH_LCH4, Math.max(0, D.TARGET_CH4 - b.lch4));
      b.ch4gas -= c; b.lch4 += c; kwh -= c * P.KWH_LCH4;
      if (b.lch4 >= 50) unlock(s, 'rocket', ev);                         // a tenth of the propellant is made: what is it for?
      const o = Math.min(Math.max(0, b.o2gas - P.O2_KEEP), kwh / P.KWH_LOX, Math.max(0, D.TARGET_LOX - b.lox));
      if (o > 0) { b.o2gas -= o; b.lox += o; }
      if (b.lch4 > D.TARGET_CH4 - 1e-6) b.lch4 = D.TARGET_CH4;
      if (b.lox > D.TARGET_LOX - 1e-6) b.lox = D.TARGET_LOX;
      if (!had && b.lch4 >= D.TARGET_CH4 && b.lox >= D.TARGET_LOX && !s.flags.fuelled) { s.flags.fuelled = true; ev.push({ type: 'toast', text: 'Both propellant tanks are full. The plant stops by itself; the liquefier only keeps the tanks cold, so leave it on.' }); }
    }
    if (liquids && fr.hold < 0.5) {
      const lc = Math.min(b.lch4, P.BOIL_CH4 * perSol), lo = Math.min(b.lox, P.BOIL_LOX * perSol);
      b.lch4 -= lc; b.lox -= lo;
      if (lc + lo > 0) unlock(s, 'cryo', ev);
    }
    b.o2gas = Math.min(b.o2gas, 200);                              // ~ the gas tank holds 200 kg; the relief valve lets the rest out
    // Greenhouse: algae photobioreactor
    if (b.gh.active) {
      const warm = s.sw.gh ? fr.gh : 0;
      if (ghNeed > 0.05 && warm < 0.6) b.gh.health = Math.max(0, b.gh.health - 0.02 * dt * (1 - warm) * 6);
      else b.gh.health = Math.min(1, b.gh.health + 0.01 * dt);
      const kcal = e.horiz * P.GH_AREA * P.GH_GLAZE * P.GH_EFF * dt / 1000 * 860 * b.gh.health * (bk.gh ? 0 : 1);
      b.food += kcal; b.gh.made += kcal; b.o2gas += kcal * 0.0003;
      b.water = Math.max(0, b.water - 0.5 * perSol);
      if (b.gh.health <= 0) { b.gh.active = false; ev.push({ type: 'alarm', text: 'The algae culture froze and died. Starter vials left: ' + b.gh.vials + '.' }); }
    }
    // Rover charging
    if (fr.rover > 0) s.rover.bat = Math.min(P.ROVER_CAP, s.rover.bat + P.ROVER_KW * dt * fr.rover * 0.9);
    if (fr.suit > 0) s.suit.bat = Math.min(P.SUIT_BAT, s.suit.bat + 0.4 * dt * fr.suit);

    // Body, suit and radiation
    const v = s.vit, tired0 = v.fatigue, effort = inside ? 100 : outBurn(s, ctx);
    const spe = s.weather.spe > 0;
    if (spe) { s.weather.spe = Math.max(0, s.weather.spe - dtMin); if (!s.weather.spe) ev.push({ type: 'toast', text: 'The solar particle event is over.' + (pl.shelter ? ' You can climb out of the shelter (E).' : '') }); }
    const sh = shielding(s), open = !inside || !!(MS.interior && MS.interior.inGreenhouse(s));   // the thin glass of the greenhouse stops next to nothing
    let doseRate = P.DOSE_DAY / 24 * (open ? 1 : sh.gcr) + (spe ? (s.weather.speRate || 1) * (open ? 1 : sh.inShelter ? sh.shelter : sh.hull) : 0);   // mSv per hour
    const dose = doseRate * dt;
    s.dose.total += dose; s.dose.today += dose; if (!inside) s.dose.eva += dose;
    if (inside) {
      pl.duskWarned = false;
      v.fatigue += (pl.asleep ? -12 : 3.5) * dt;
      if (b.pO2 < 14) v.health -= (14 - b.pO2) * 1.5 * dt;
      if (b.pCO2 > 1) v.fatigue += (b.pCO2 - 1) * 4 * dt;
      if (b.pCO2 > 3) v.health -= (b.pCO2 - 3) * 6 * dt;
      if (b.habT < 10) v.health -= (10 - b.habT) * 0.15 * dt;
      if (b.habT > 32) v.health -= (b.habT - 32) * 0.3 * dt;
    } else {
      s.stats.evaMin += dtMin;
      // Night outside: against the mission rules. A warning at dusk; after sunset the suit heaters drain the battery.
      if (e.sinEl < 0.06 && e.hour > 12 && !pl.duskWarned) { pl.duskWarned = true; ev.push({ type: 'alarm', text: 'The Sun is setting. Mission rule: no work outside at night. Go back inside (airlock, E).' }); }
      if (e.sinEl < 0) { s.suit.bat -= 0.6 * dt; v.fatigue += 4 * dt; }
      v.fatigue += tire(effort) * dt;
      s.suit.o2 -= P.EVA_O2 * effort / P.EVA_KCAL * dt;   // the body burns food with oxygen: both follow the effort
      if (!pl.driving) {
        s.suit.bat -= (0.35 + (e.tOut < -50 ? 0.1 : 0)) * dt;
      }
      if (s.suit.o2 <= 0) { s.suit.o2 = 0; v.health -= 8 * dtMin; }
      if (s.suit.bat <= 0) { s.suit.bat = 0; v.health -= 1 * dtMin; }
    }
    // Water and food, as the body handles them. The body keeps count of two things:
    //   dehyd: litres of water lost and not replaced. You lose ~0.1 L/h at rest (≈ 2.4 L a sol), less asleep, 0.24 L/h
    //   working in the suit (sweat, even with the cooling garment). Thirst is felt after ~1 L (≈ 1.5 % of body mass),
    //   work suffers beyond ~2 L, the body begins to fail beyond ~4 L (≈ 6 %), and without any water most people die
    //   in about three days.
    //   kcalDef: food energy owed. You burn ~100 kcal/h awake inside (≈ 2,500 kcal a sol, a ~120 W heat source),
    //   ~65 asleep; outside it follows the effort (outBurn). Hunger is felt within hours, but a body with normal fat
    //   reserves lasts weeks without food: health starts to fall only after about four days, and death takes weeks.
    // The Food and Drink bars show how you feel: 100 % = fed / drunk, 0 % = 5,000 kcal (about two days without
    // food) or 4 L short. A full day's work in the suit after breakfast takes about 40 % of the Food bar.
    const DRINK_EMPTY = P.DRINK_EMPTY, FOOD_EMPTY = P.FOOD_EMPTY;
    if (v.dehyd == null) v.dehyd = (100 - (v.drink ?? 70)) / 100 * DRINK_EMPTY;
    if (v.kcalDef == null) v.kcalDef = (100 - (v.food ?? 75)) / 100 * FOOD_EMPTY;
    if (s.suit.water == null) s.suit.water = P.SUIT_WATER;
    if (s.suit.food == null) s.suit.food = P.SUIT_FOOD;
    const f0 = v.food, d0 = v.drink;
    const lossL = pl.asleep ? 0.05 : inside ? 0.1 : P.EVA_WATER * effort / P.EVA_KCAL;
    const burn = pl.asleep ? 65 : inside ? 100 : effort;
    v.dehyd += lossL * dt; v.kcalDef += burn * dt;
    // in the suit nothing is eaten or drunk by itself: the player decides (Q, T; actions.js); these are only reminders
    const suited = !!s.player.suit, k0 = v.kcalDef - burn * dt, h0 = v.dehyd - lossL * dt;
    for (const L of [1, 2]) if (suited && h0 < L && v.dehyd >= L && s.suit.water >= 0.01) ev.push({ type: 'toast', text: 'You are thirsty. Q: a sip from the drink bag in your suit.' });
    if (suited && k0 < 1000 && v.kcalDef >= 1000 && s.suit.food >= P.POUCH) ev.push({ type: 'toast', text: 'You are hungry. T: a pouch of liquid food in your helmet.' });
    v.drink = U.clamp(100 - v.dehyd / DRINK_EMPTY * 100, 0, 100);
    v.food = U.clamp(100 - v.kcalDef / FOOD_EMPTY * 100, 0, 100);
    if (v.dehyd > 2) v.fatigue += 1.5 * (v.dehyd - 2) * dt;                    // dehydration tires you
    if (v.kcalDef > 2500) v.fatigue += Math.min(3, (v.kcalDef - 2500) / 2000) * dt;
    if (v.dehyd > DRINK_EMPTY) v.health -= 3.2 * dt;                           // from ~40 h without water: death after ~3 days
    if (v.kcalDef > 10000) v.health -= 0.12 * dt;                              // from ~4 days without food: death after weeks
    for (const [now, was, what, how, warn] of [
      [v.food, f0, 'hungry', suited && s.suit.food >= P.POUCH ? 'T: a pouch of liquid food in your helmet. A proper meal waits in the habitat.' : 'Eat a meal in the habitat (console → 🍽 Eat).', 'you tire quickly. The body lives on its fat for weeks, but you grow weaker every day.'],
      [v.drink, d0, 'thirsty', !suited ? 'Drink (console → 💧 Drink).' : s.suit.water >= 0.01 ? 'Q: a sip from the drink bag in your suit.' : 'Your suit drink bag is empty: go inside and drink.', 'you have lost about 3.5 litres of water. Beyond 4 litres your body starts to fail; without water you would die in about three days.']]) {
      if (now < 30 && was >= 30) { ev.push({ type: 'toast', text: `You are getting ${what}. ${how}` }); unlock(s, 'body', ev); }
      if (now < 10 && was >= 10) ev.push({ type: 'alarm', text: `You are very ${what}: ${warn} ${how}` });
    }
    if (!pl.asleep && tired0 < 70 && v.fatigue >= 70) ev.push({ type: 'toast', text: `You are tired (fatigue 70 %). ${inside ? 'Go to bed early.' : 'Hard work tires you fastest: digging and carrying loads. Plan the way back.'}` });
    if (!pl.asleep && tired0 <= 85 && v.fatigue > 85) ev.push({ type: 'toast', text: 'You are exhausted (fatigue over 85 %): you walk at only 60 % of your pace. Sleep as soon as you can.' });
    if (v.fatigue >= 100) { v.fatigue = 100; v.health -= 2 * dt; }
    if (v.fatigue < 0) v.fatigue = 0;
    if (v.dehyd < 3 && v.kcalDef < 6000 && v.fatigue < 90 && b.pO2 >= 14 && b.pCO2 < 3 && b.habT >= 10) v.health = Math.min(100, v.health + 0.8 * dt);

    last = { e, solar, reactor, gen, kw, fr, heatNeed, ghNeed, ua, doseRate, dTdt, lifeKW: FL.lifeKW, net: net / Math.max(dt, 1e-9) };

    // Time
    s.minute += dtMin;
    if (s.minute >= D.SOL_MIN) { s.minute -= D.SOL_MIN; s.sol++; newSol(s, ev); }
    updateTau(s, ev);
    // Night falls: the first one outside earns a note on temperature
    if (!inside && e.sinEl < -0.02) unlock(s, 'temperature', ev);
    if (!inside && e.sinEl < 0.08 && e.sinEl > -0.08) unlock(s, 'sky', ev);
  }

  // the propulsion team's review: what is in the tanks and what the plant must still make each sol
  function fuelReview(s) {
    const b = s.base, sols = Math.max(1, D.TOTAL_SOLS - s.sol), need = D.TARGET_CH4 - b.lch4, rate = need / sols;
    const max = P.ELEC_KW * D.SOL_MIN / 60 / P.KWH_ELEC * 0.1119 / 0.503;      // the electrolyser running day and night sets the limit
    if (need <= 0) return `Propellant review: the methane tank is full${b.lox >= D.TARGET_LOX ? ' and so is the oxygen tank' : ''}. Excellent work. Keep the liquefier on: without cooling, a little of the propellant boils off every sol.`;
    return `Propellant review: we read ${U.f(b.lch4)} of ${D.TARGET_CH4} kg of methane. ${U.f(need)} kg in ${sols} sols is ${U.f(rate, 1)} kg a sol. With the electrolyser running day and night, your plant can make about ${U.f(max, 1)} kg a sol. ` +
      (rate > max ? 'The tanks can no longer be filled in time, but every kilogram shortens the crew’s wait.' : rate > max * 0.75 ? 'That leaves very little to spare: the plant needs power at night too, and it must not run out of water.' : 'You are on schedule if the plant keeps its power and its water.');
  }

  function deliverMessages(s, ev) {
    const e = env(s);
    while (s.msgSent < D.messages.length) {
      const m = D.messages[s.msgSent];
      const due = (m.sol - 1) * D.SOL_MIN + m.min + (m.sol === 1 ? 0 : e.delayMin);
      const now = (s.sol - 1) * D.SOL_MIN + s.minute;
      if (now < due) break;
      s.msgSent++;
      if (m.if && !m.if(s)) continue;
      s.inbox.unshift({ sol: s.sol, min: Math.round(s.minute), from: m.from, text: typeof m.text === 'function' ? m.text(s) : m.text, delay: e.delayMin, unread: true });
      ev.push({ type: 'msg', from: m.from });
      if (!early(s)) unlock(s, 'light', ev);
    }
    if (MS.report) MS.report.deliver(s, ev);   // answers to the player's status reports
  }

  function checkEnd(s) {
    if (s.over) return;
    if (s.vit.health <= 0) {
      const b = s.base;
      let cause = 'Your body gave out.';
      if (!s.player.inHab && s.suit.o2 <= 0) cause = 'Your suit ran out of oxygen.';
      else if (!s.player.inHab && s.suit.bat <= 0) cause = 'Your suit battery died and the cold got in.';
      else if (b.pO2 < 14) cause = 'The oxygen in the habitat ran out.';
      else if (b.pCO2 > 3) cause = 'Carbon dioxide built up in the habitat.';
      else if (s.vit.fatigue >= 100 && (10 - b.habT) * 0.15 < 2) cause = 'You collapsed from exhaustion: you went too long without sleep.';
      else if (b.habT < 10) cause = 'The habitat froze.';
      else if (s.vit.dehyd > 4) cause = b.water <= 0.25 ? 'You ran out of drinking water and died of thirst.' : 'You died of thirst: you did not drink for days.';
      else if (s.vit.kcalDef > 10000) cause = b.food <= 0 ? 'You ran out of food and starved.' : 'You starved: you did not eat for weeks.';
      s.over = { dead: true, cause, sol: s.sol };
      return;
    }
    if (s.sol > D.TOTAL_SOLS || (s.sol === D.TOTAL_SOLS && s.minute >= D.ARRIVAL_MIN)) s.over = evaluate(s);
  }

  function rocksOnPad(s) {
    return s.pad.rocks.filter(r => !r.carried && Math.hypot(r.x - D.PAD.x, r.z - D.PAD.z) < D.PAD.r).length;
  }

  function evaluate(s) {
    const b = s.base;
    const fuel = Math.min(1, b.lch4 / D.TARGET_CH4) * 0.5 + Math.min(1, b.lox / D.TARGET_LOX) * 0.5;
    const rocks = rocksOnPad(s);
    return { dead: false, fuel, rocks, beacon: s.pad.beacon, full: fuel >= 0.999 && rocks === 0 && s.pad.beacon };
  }

  // Advance by `minutes` of game time in steps of at most one minute
  function advance(minutes, ctx) {
    const s = MS.state.get(); const ev = [];
    if (!s || s.over) return ev;
    let left = minutes;
    while (left > 1e-6 && !s.over) {
      const d = Math.min(1, left);
      step(s, d, ctx || {}, ev);
      left -= d;
      deliverMessages(s, ev);
      checkEnd(s);
      if (ctx && ctx.stopOn && ev.some(x => x.type === 'storm' || x.type === 'alarm')) break;
    }
    return ev;
  }

  return { fuelReview, front, inStorm, hhmm, pulseEds, P, env, advance, lsAt, season, unlock, last: () => last, reactorReady, rocksOnPad, shielding, EFFORT, habUA, roverNearCharger };
})();
