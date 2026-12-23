/* Mesa Station — faults that the physics solves.
   Now and then something in HAB-01 breaks: a seal leaks, the cabin fan stops, the heating misbehaves at nightfall.
   The console shows only symptoms (live readings). The player measures, works out the cause with the physics
   (two or three questions with live numbers, the easier one first, an explanation for every answer) and then repairs the right thing:
     leak   — a pressure-decay test with the make-up valves closed (pV = nRT gives the kg of air lost per hour),
              choked flow through a small hole, then the hunt with the ultrasonic leak detector from the tool board;
     fan    — the scrubber cleans only the air blown through it: CO₂ rises by Dalton's law, the fan's power is missing;
     heater — the energy balance C·dT/dt = P_heater + P_equipment − U·A·ΔT − P_x shows whether heat goes missing
              (the radiator valve stuck open) or the heater simply delivers nothing (a tripped relay).
   Values marked ~ are model estimates for the game, not measurements. */
window.MS = window.MS || {};

MS.faults = (function () {
  const U = MS.util, f = (v, d) => U.f(v, d);
  const R_GAS = 8.314, M_AIR = 0.029, T_CAB = 294, GAMMA = 1.4;
  const V_HAB = 150;                 // ~ m³ of air in HAB-01; matches the game's 124 kg of air at 70 kPa and the CO₂ rise of 0.37 kPa/sol
  const P_SET = 70;                  // kPa, the pressure the controller holds
  const KG_PER_KPA = 1000 * V_HAB * M_AIR / (R_GAS * T_CAB);   // ≈ 1.78 kg of air per kPa in the cabin
  const CD = 0.6;                    // ~ discharge coefficient: textbook value for a sharp-edged hole in slow flow; in choked flow often higher
  // choked flow: ṁ = C_d · A · p · √(γ / (R_s · T)) · (2 / (γ + 1))^((γ + 1) / (2 (γ − 1)))
  const PSI = Math.sqrt(GAMMA / (R_GAS / M_AIR * T_CAB)) * Math.pow(2 / (GAMMA + 1), (GAMMA + 1) / (2 * (GAMMA - 1)));   // ≈ 2.36·10⁻³ s/m
  const FAN_KW = 0.15;               // ~ cabin fan share of the 0.9 kW life support
  const VALVE_W = 1500;              // ~ heat the cooling loop dumps with its radiator valve stuck open
  const REFILL_KG_H = 2;             // ~ how fast the pressure controller can feed buffer gas
  const N2_SHARE = 0.74;             // the inert part of the cabin air (N₂ and Ar); the rest is O₂
  const COOLDOWN = 20, CHANCE = 0.08;   // ~ sols without faults after a repair, then the chance per sol
  const KINDS = ['fan', 'leak', 'heater'];   // the first time in this order, from the simplest physics to the most demanding; later at random
  const READ = { fan: 'airlock', leak: 'airlock', heater: 'heat' };   // the note with the law you need
  const SPOTS = [
    { id: 'door', name: 'the seal of the inner airlock door', x: 0.0, z: 5.15 },
    { id: 'feed', name: 'a cable feedthrough behind the life-support rack', x: -3.55, z: -3.35 },
    { id: 'window', name: 'the seal of the north-east window', x: 3.85, z: -2.85 },
    { id: 'hatch', name: 'the rim of the floor hatch to the water store', x: -1.0, z: 1.6 },
  ];
  const ECLSS = { x: -3.3, z: -3.25 };   // in front of the life-support rack
  const TITLE = { leak: 'Cabin air leak', fan: 'Cabin fan failure', heater: 'Heating fault' };

  const st = s => s.faults || (s.faults = { active: null, pending: null, next: s.sol + 8, log: [] });
  const act = s => (s && s.faults && s.faults.active) || null;
  const is = (s, k) => { const a = act(s); return !!a && a.kind === k; };
  const checking = s => { const a = act(s); return !!(a && a.check && a.check.left > 0); };
  const leakKgS = (a, pKPa) => CD * a.area * 1e-6 * pKPa * 1000 * PSI;   // kg/s through the hole
  const solMin = () => MS.data.SOL_MIN;

  // ---- what the faults do to the simulation (called from sim.step)
  function loads(s) {
    const a = act(s);
    return {
      lifeKW: MS.sim.P.LIFE_KW - (a && a.kind === 'fan' ? FAN_KW : 0),
      co2: a && a.kind === 'fan' ? 0 : 1,                        // no air through the scrubber, no CO₂ removed
      heatOff: !!(a && a.kind === 'heater' && a.variant === 'relay'),
      rejectW: a && a.kind === 'heater' && a.variant === 'valve' ? VALVE_W : 0,
      pumpOn: !!(a && a.kind === 'heater' && a.variant === 'valve'),
      o2hold: checking(s),                                        // the leak check closes the O₂ make-up too
    };
  }
  // Leak and pressure control, once a step: the controller holds 70 kPa with buffer gas (N₂/Ar) while there is any
  function gas(s, dtMin) {
    const b = s.base, a = act(s), dtS = dtMin * 60;
    if (a && a.kind === 'leak') {
      const m = leakKgS(a, b.habP) * dtS;
      if (checking(s)) {
        const dp = m / KG_PER_KPA;
        b.pO2 = Math.max(0, b.pO2 * (1 - dp / Math.max(1, b.habP)));
        b.habP = Math.max(20, b.habP - dp);
        a.check.left -= dtMin;
        if (a.check.left <= 0) { a.check.p1 = Math.round(b.habP * 100) / 100; a.check.left = 0; a.stage++; a.fb = null; }
      } else {
        const inert = m * N2_SHARE, fromBuf = Math.min(b.buffer, inert);
        b.buffer -= fromBuf;
        if (inert - fromBuf > 1e-9) b.habP = Math.max(20, b.habP - (inert - fromBuf) / KG_PER_KPA);
        const o2 = m * (1 - N2_SHARE);
        if (b.o2gas >= o2) b.o2gas -= o2; else { b.o2gas = 0; b.pO2 = Math.max(0, b.pO2 - o2 / KG_PER_KPA); }
      }
      a.lost = (a.lost || 0) + m;
    }
    // pressure control: feed buffer gas back up to the setpoint (also after airlock losses once the buffer refills)
    if (!checking(s) && b.habP < P_SET - 0.005 && b.buffer > 0) {
      const add = Math.min(b.buffer, (P_SET - b.habP) * KG_PER_KPA, REFILL_KG_H * dtMin / 60);
      b.buffer -= add; b.habP = Math.min(P_SET, b.habP + add / KG_PER_KPA);
    }
  }

  // ---- when faults happen
  function begin(s, kind, ev, R) {
    const F = st(s), rnd = R || Math.random;
    const a = { kind, sol: s.sol, min: Math.round(s.minute), stage: 0, seed: Math.floor(rnd() * 1e9), fb: null, wrong: 0 };
    if (kind === 'leak') { a.area = Math.round((0.7 + rnd() * 0.8) * 100) / 100; a.spot = SPOTS[Math.floor(rnd() * SPOTS.length)].id; }
    if (kind === 'heater') a.variant = rnd() < 0.5 ? 'relay' : 'valve';
    F.active = a; F.pending = null;
    const text = {
      leak: 'Caution: the pressure controller is feeding far more buffer gas into HAB-01 than usual. Something is leaking. Base console → Faults (H).',
      fan: 'Caution: CO₂ is rising in HAB-01. Base console → Faults (H).',
      heater: 'Caution: the habitat heating is not behaving as it should, and night is falling. Base console → Faults (H).',
    }[kind];
    if (ev) ev.push({ type: 'alarm', text });
    return a;
  }
  // once a sol (from sim.newSol): maybe schedule a fault for later today; each kind comes once before any repeats
  function daily(s, ev, R) {
    const F = st(s);
    if (F.active || F.pending || s.sol < F.next) return;
    if (s.mission && s.mission.phase === 1 && s.sol < 20) return;               // no faults while the first days' tasks are open
    const first = !F.log.length;
    if (!first && R() > CHANCE) return;
    const seen = new Set(F.log.map(l => l.kind)), fresh = KINDS.filter(k => !seen.has(k)), pool = fresh.length ? fresh : KINDS;
    const kind = fresh.length ? fresh[0] : pool[Math.floor(R() * pool.length)];
    const hour = kind === 'heater' ? 18.5 + R() * 1.5 : 8 + R() * 10;          // the heating fault comes at nightfall
    F.pending = { kind, at: hour / 24 * solMin() };
  }
  function tick(s, ev) {
    const F = st(s);
    if (F.pending && !F.active && s.minute >= F.pending.at) begin(s, F.pending.kind, ev);
  }

  // ---- the steps of each fault
  const STAGES = { leak: ['check', 'q1', 'q2', 'find'], fan: ['q1', 'q2', 'repair'], heater: ['q0', 'q1', 'q2', 'repair'] };
  const stageOf = a => STAGES[a.kind][a.stage];

  function rngFor(a, k) { return U.rng(a.seed + k * 977); }
  function shuffle(opts, a, k) { const r = rngFor(a, k), o = opts.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
  const sig = v => { const a = Math.abs(v); return a >= 10 ? f(v) : a >= 1 ? f(v, 1) : a >= 0.1 ? f(v, 2) : f(v, 3); };

  // the snapshot of readings a question works with: taken once, so the numbers do not move while you think
  function snapHeater(s) {
    const L = MS.sim.last() || {}, b = s.base, e = MS.sim.env(s);
    const kw = L.kw || {}, fr = L.fr || {};
    return { heat: kw.heat || 0, equip: (L.lifeKW || MS.sim.P.LIFE_KW) * (fr.life == null ? 1 : fr.life) + (s.player.inHab ? 0.1 : 0),
      ua: MS.sim.habUA(s), T: b.habT, Tout: e.tOut, dTdt: L.dTdt || 0, C: MS.sim.P.HAB_C };
  }

  function question(s, a) {
    const stage = stageOf(a);
    if (a.kind === 'leak' && stage === 'q1') {
      const c = a.check, dp = Math.max(0.01, Math.round((c.p0 - c.p1) * 100) / 100);
      const kg = dp * 1000 * V_HAB * M_AIR / (R_GAS * T_CAB), mol = dp * 1000 * V_HAB / (R_GAS * T_CAB);
      return { key: 1, text: `With the make-up valves closed the cabin pressure fell from <b>${f(c.p0, 2)} kPa</b> to <b>${f(c.p1, 2)} kPa</b> in one hour. The cabin holds V = ${V_HAB} m³ of air at T = ${T_CAB} K (21 °C); air has a molar mass of 0.029 kg/mol. How much air escapes per hour?`,
        eq: 'Δm = Δp · V · M / (R · T)',
        hint: ['Gas law: p·V = n·R·T, so the amount of air lost is Δn = Δp·V / (R·T).', `Δp = ${f(c.p0, 2)} kPa − ${f(c.p1, 2)} kPa = ${f(dp, 2)} kPa = ${f(dp * 1000)} Pa (1 kPa = 1,000 Pa).`, `V = ${V_HAB} m³, R = 8.314 J/(mol·K), T = 21 °C = ${T_CAB} K: the gas law always needs kelvin.`, 'Units: Pa × m³ = J, and J ÷ (J/(mol·K) × K) = mol.', 'Mass: Δm = Δn × M, with M = 0.029 kg/mol.'],
        opts: [
          { t: `${sig(kg)} kg per hour`, ok: true, why: `Right. Δn = Δp·V/(R·T) = ${f(dp * 1000)} Pa × ${V_HAB} m³ / (8.314 × ${T_CAB}) = ${sig(mol)} mol, and × 0.029 kg/mol = ${sig(kg)} kg. That is ${sig(kg * 24.66)} kg a sol: the ${f(s.base.buffer, 1)} kg of buffer gas would last about ${f(s.base.buffer / Math.max(1e-6, kg * N2_SHARE))} hours (the buffer replaces only the nitrogen and argon, 74 % of the air lost).` },
          { t: `${sig(kg * T_CAB / 21)} kg per hour`, ok: false, why: 'The gas law needs the absolute temperature: 21 °C is 294 K. With 21 in the formula the answer comes out 14 times too large.' },
          { t: `${sig(mol)} kg per hour`, ok: false, why: `${sig(mol)} is the number of moles, not kilograms. Multiply by the molar mass of air, 0.029 kg/mol.` },
          { t: `${f(kg / 1000, 5)} kg per hour`, ok: false, why: 'The pressure must be in pascals: 1 kPa = 1,000 Pa. With kPa in the formula the answer is 1000 times too small.' },
        ] };
    }
    if (a.kind === 'leak' && stage === 'q2') {
      const now = leakKgS(a, P_SET) * 3600;
      return { key: 2, text: `The air escapes through a hole into Mars' atmosphere at under 1 kPa. Right now about ${sig(now)} kg leaves per hour at ${P_SET} kPa. If the cabin pressure fell to 35 kPa, how many kilograms per hour would leave through the same hole, compared with now?`,
        eq: 'choked flow: ṁ ≈ C<sub>d</sub> · A · p<sub>in</sub> · √(γ / (R<sub>s</sub> T)) · 0.58',
        // ◆ LEVEL: beyond upper-secondary physics (choked flow of a compressible gas); hard difficulty only, worked out in standard
        hard: true, level: 'beyond upper-secondary physics: choked flow of a compressible gas',
        hint: ['Compare the pressures: outside under 1 kPa, inside 35 kPa. Is the outside pressure below about 53 % of the inside pressure?', 'If it is, the flow is choked: ṁ = C<sub>d</sub> · A · p<sub>in</sub> × (a factor that depends only on the gas and its temperature).', 'C<sub>d</sub>, A, γ, R<sub>s</sub> and T stay the same; only p<sub>in</sub> changes, from 70 kPa to 35 kPa.', 'ṁ is proportional to p<sub>in</sub>: what is 35 kPa ÷ 70 kPa?'],
        opts: [
          { t: 'At half the rate', ok: true, why: 'Right. The outside pressure is far below 53 % of the inside pressure, so the flow is <b>choked</b>: in the narrowest part of the hole the gas reaches the speed of sound, and lowering the outside pressure further cannot push more gas through. The mass flow then depends only on the gas inside: half the pressure, half the density, half the kilograms per second.' },
          { t: 'At the same rate', ok: false, why: 'The speed in the hole stays at the speed of sound, but the gas pushed through it is only half as dense at 35 kPa, so only half as many kilograms pass each second.' },
          { t: 'At a quarter of the rate', ok: false, why: 'That would be true if the flow grew with the square of the pressure. In choked flow it is simply proportional to the inside pressure.' },
          { t: 'Hardly at all', ok: false, why: '35 kPa is still more than 40 times the pressure outside. The flow stays choked until the inside pressure falls below about twice the outside pressure.' },
        ] };
    }
    if (a.kind === 'fan' && stage === 'q1') {
      const L = MS.sim.last() || {}, b = s.base;
      return { key: 1, text: `CO₂ in the cabin is rising (now <b>${f(b.pCO2, 2)} kPa</b>, limit 0.40 kPa). Life support draws <b>${f((L.kw && L.kw.life) || 0, 2)} kW</b> instead of the usual 0.90 kW. The room sounds quieter than usual. Pressure and O₂ are normal. What has failed?`,
        hint: ['For each possible cause, ask what it would do to the readings: CO₂, life-support power, the sound of the room, pressure, O₂.', 'The scrubber removes CO₂ only from the air that is blown through it.', 'Which cause also explains the lower power and the quiet room?'],
        opts: [
          { t: 'The cabin fan', ok: true, why: `Right. The scrubber removes CO₂ only from the air that is blown through it. With the fan stopped, almost no air reaches it, and the fan's ${f(FAN_KW, 2)} kW is missing from the life-support load. The repair is at the life-support rack.` },
          { t: 'The CO₂ scrubber beds are saturated', ok: false, why: 'Saturated beds would let CO₂ rise too, but the fan would still turn, the room would still hum and life support would draw its full 0.9 kW.' },
          { t: 'The habitat is leaking', ok: false, why: 'A leak shows as falling pressure or as buffer gas used up. The pressure is normal, and a leak would not make CO₂ rise.' },
          { t: 'The oxygen supply has failed', ok: false, why: 'Then the O₂ partial pressure would fall. CO₂ rises because you breathe it out and nothing takes it away.' },
        ] };
    }
    if (a.kind === 'fan' && stage === 'q2') {
      const n = 1.0 / 0.044, dp = n * R_GAS * T_CAB / V_HAB / 1000;
      const toLimit = Math.max(0, (1 - s.base.pCO2) / dp * 24.66);
      return { key: 2, text: `You breathe out about 1.0 kg of CO₂ a sol (molar mass 0.044 kg/mol) into ${V_HAB} m³ of cabin air at ${T_CAB} K. With the scrubber getting no air, how fast does the CO₂ partial pressure rise?`,
        eq: 'p<sub>CO₂</sub> = n · R · T / V',
        hint: ['Amount of CO₂: n = m / M = 1.0 kg ÷ 0.044 kg/mol ≈ 22.7 mol.', `Dalton's law: each gas in the mixture obeys the gas law on its own, p = n·R·T / V, with R = 8.314 J/(mol·K), T = ${T_CAB} K, V = ${V_HAB} m³.`, 'The result is in pascals per sol; divide by 1000 for kPa.'],
        opts: [
          { t: `About ${f(dp, 2)} kPa per sol`, ok: true, why: `Right. n = 1.0 kg / 0.044 kg/mol = ${f(n, 1)} mol; p = n·R·T/V = ${f(n, 1)} × 8.314 × ${T_CAB} / ${V_HAB} ≈ ${f(dp * 1000)} Pa a sol. By Dalton's law each gas adds its own partial pressure, whatever the others do. At this rate the CO₂ reaches 1 kPa, where in this game it starts to tire you, in about ${f(toLimit)} hours.` },
          { t: `About ${f(1000 * R_GAS * T_CAB / V_HAB / 1000)} kPa per sol`, ok: false, why: '1.0 kg is 1000 g, but not 1000 mol: divide by the molar mass, 44 g/mol, to get about 23 mol.' },
          { t: `About ${f(n * R_GAS * 21 / V_HAB / 1000, 3)} kPa per sol`, ok: false, why: 'The gas law needs the absolute temperature, 294 K, not 21 °C.' },
          { t: 'It does not rise: the controller holds the total pressure at 70 kPa', ok: false, why: 'The controller holds the total pressure, but by Dalton\'s law the total is the sum of the partial pressures. CO₂ added to the cabin raises its own partial pressure. The controller can only add gas, never take CO₂ out, so the CO₂ partial pressure keeps rising.' },
        ] };
    }
    if (a.kind === 'heater' && stage === 'q0') {
      const k = a.snap || (a.snap = snapHeater(s)), dT = k.T - k.Tout, loss = k.ua * dT / 1000;
      return { key: 3, text: `It is ${f(k.T, 1)} °C inside and ${f(k.Tout)} °C outside. The heat-loss coefficient of the habitat is U·A = <b>${f(k.ua, 1)} W/K</b>: that many watts for every kelvin of difference. How much heat leaves through the walls now?`,
        eq: 'P = U·A · (T<sub>in</sub> − T<sub>out</sub>)',
        hint: [`The difference: T<sub>in</sub> − T<sub>out</sub> = ${f(k.T, 1)} − (${f(k.Tout)}). Subtracting a negative number means adding.`, 'A difference of 1 °C is the same as a difference of 1 K, so there is nothing to convert.', `Multiply by ${f(k.ua, 1)} W/K. The result is in watts; divide by 1000 for kilowatts.`],
        opts: [
          { t: `About ${f(loss, 2)} kW`, ok: true, why: `Right. The difference is ${f(dT)} K, and ${f(k.ua, 1)} W/K × ${f(dT)} K ≈ ${f(loss * 1000)} W = ${f(loss, 2)} kW. This is one term of the heat balance; the others come next.` },
          { t: `About ${f(k.ua * k.T / 1000, 2)} kW`, ok: false, why: `That counts only the inside temperature. Outside it is ${f(k.Tout)} °C, so the difference is ${f(dT)} K.` },
          { t: `About ${f(k.ua * (k.T + 273) / 1000, 1)} kW`, ok: false, why: 'That would be the loss if it were 0 K outside. What counts is the difference between inside and outside.' },
          { t: `About ${f(loss * 1000)} kW`, ok: false, why: `${f(k.ua, 1)} W/K × ${f(dT)} K gives watts, not kilowatts: divide by 1000.` },
        ] };
    }
    if (a.kind === 'heater' && stage === 'q1') {
      const k = a.snap || (a.snap = snapHeater(s));
      const loss = k.ua * (k.T - k.Tout) / 1000, store = k.C * k.dTdt / 3600 / 1000, raw = k.heat + k.equip - loss - store, px = Math.abs(raw) < 0.05 ? 0 : raw;
      const cand = [
        [k.heat + k.equip - loss + store, 'Mind the sign: C·dT/dt has the sign of dT/dt. While the temperature falls it is negative, and the air and walls release heat as they cool, so subtracting it adds to the sources.'],
        [k.heat - loss - store, `The equipment and you heat the room too: ${f(k.equip, 2)} kW from life support and your body belongs on the side of the heat sources.`],
        [k.heat + k.equip - store, `The walls lose heat all the time: U·A·ΔT = ${f(k.ua, 1)} W/K × ${f(k.T - k.Tout)} K = ${f(loss, 2)} kW must be subtracted.`],
        [loss, 'That is only the heat lost through the walls, U·A·ΔT. The question asks what is missing once every known flow is counted.'],
        [k.heat, 'That is only what the heater gives. Count all flows: heater, equipment, walls and the heat stored in the habitat.'],
        [px + 1.2, 'Check the sum again flow by flow: heater + equipment − walls − stored heat.'],
      ];
      const opts = [{ t: `${f(px, 1)} kW`, ok: true, v: px }];
      for (const [v, why] of cand) { if (opts.length >= 4) break; if (opts.every(o => Math.abs(o.v - v) >= 0.15)) opts.push({ t: `${f(v, 1)} kW`, ok: false, v, why }); }
      opts[0].why = px > 0.4 ? `Right: about ${f(px, 1)} kW leaves the habitat by some path that is not in the balance. Nothing in the walls changed, so look for something designed to carry heat out.`
        : `Right: the balance closes, almost nothing goes missing (${f(px, 1)} kW). The heat simply is not coming in: the heater gives ${f(k.heat, 2)} kW.`;
      return { key: 1, text: `Readings at ${f(k.T, 1)} °C inside, ${f(k.Tout)} °C outside: heater <b>${f(k.heat, 2)} kW</b>, equipment and body <b>${f(k.equip, 2)} kW</b>, heat-loss coefficient U·A = <b>${f(k.ua, 1)} W/K</b>, temperature changing at <b>${f(k.dTdt, 2)} K per hour</b>, heat capacity of the habitat C = 3.0 MJ/K. What heating power is unaccounted for (P<sub>x</sub>)?`,
        eq: 'C · dT/dt = P<sub>heater</sub> + P<sub>equipment</sub> − U·A·(T<sub>in</sub> − T<sub>out</sub>) − P<sub>x</sub>', opts,
        // ◆ LEVEL: upper-secondary physics, but demanding (five flows, signs, unit conversion): hard difficulty, worked out in standard
        hard: true, level: 'upper-secondary physics, demanding: energy balance with five terms and signs',
        hint: ['Solve the balance for the unknown: P<sub>x</sub> = P<sub>heater</sub> + P<sub>equipment</sub> − U·A·(T<sub>in</sub> − T<sub>out</sub>) − C·dT/dt.', `Wall loss: U·A·ΔT = ${f(k.ua, 1)} W/K × ${f(k.T - k.Tout)} K ≈ ${f(loss, 2)} kW.`, `Heat stored per second: C·dT/dt = 3.0 MJ/K × ${f(k.dTdt, 2)} K/h ÷ 3,600 s/h ≈ ${f(store, 2)} kW (negative while the habitat cools).`, `P<sub>x</sub> = ${f(k.heat, 2)} + ${f(k.equip, 2)} − ${f(loss, 2)} − (${f(store, 2)}) kW. Mind the sign of the last term.`] };
    }
    if (a.kind === 'heater' && stage === 'q2') {
      const k = a.snap || snapHeater(s), relay = a.variant === 'relay';
      return { key: 2, text: `The heater draws <b>${f(k.heat, 2)} kW</b> (it can give up to 4 kW). The cooling-loop pump is <b>${loads(s).pumpOn ? 'running' : 'off'}</b>. The habitat is ${k.T < s.base.setT ? 'below' : 'at'} its setpoint of ${s.base.setT} °C. Taking the heat balance into account, what has failed?`,
        hint: ['What would each failure do to the heater power and to the cooling-loop pump?', 'The heat balance: P<sub>x</sub> ≈ 0 means no heat goes missing; P<sub>x</sub> clearly above 0 means heat leaves by an extra path.', 'Which answer fits both the readings and the balance?'],
        opts: [
          { t: 'The heater circuit: its relay has failed', ok: relay, why: relay ? 'Right. The heater gives 0 kW although the room is below the setpoint, and the balance closes without any heat going missing. Replace the relay at the life-support rack.' : 'No: the heater is working; it is even running harder than usual. The heat goes missing elsewhere.' },
          { t: 'The cooling loop: its radiator valve is stuck open', ok: !relay, why: !relay ? 'Right. The pumped loop that should dump heat only when the habitat is too warm keeps carrying heat to the outside radiator. The heater fights it and the battery pays. Free the valve at the life-support rack.' : 'No: the cooling-loop pump is off and the balance shows no heat going missing.' },
          { t: 'The hull insulation: a panel has lost its insulating layer', ok: false, why: 'Worse insulation raises U·A, and the extra loss would grow with the temperature difference. It would not switch the cooling pump on or the heater off, and nothing in the readings shows a sudden rise in U·A.' },
          { t: 'The thermostat: its setpoint is too low', ok: false, why: `The setpoint is ${s.base.setT} °C on the console. With a low setpoint the heater would idle and the temperature would settle at the setpoint, not drift below it.` },
        ] };
    }
    return null;
  }

  // ---- what the player does
  function startCheck() {
    const s = MS.state.get(), a = act(s);
    if (!a || a.kind !== 'leak' || stageOf(a) !== 'check') return;
    if (!s.player.inHab) { MS.ui.toast('Run the leak check from inside the habitat.', 'warn'); return; }
    a.check = { p0: Math.round(s.base.habP * 100) / 100, left: 60, p1: null };
    MS.act.wait(60);
    MS.ui.toast('Leak check: the make-up valves are closed for an hour. Watch the pressure.');
  }
  function answer(i) {
    const s = MS.state.get(), a = act(s); if (!a) return;
    const q = question(s, a); if (!q) return;
    const o = shuffle(q.opts, a, q.key)[i]; if (!o) return;
    if (o.ok) {
      const warmUp = stageOf(a) === 'q0';
      a.fb = { ok: true, why: o.why }; a.stage++;
      const ev = []; MS.sim.unlock(s, warmUp ? 'heat' : { leak: 'leak', fan: 'co2', heater: 'balance' }[a.kind], ev); MS.ui.handleEvents(ev);
    } else {
      a.fb = { ok: false, why: o.why }; a.wrong++;
      MS.act.wait(10);    // checking a wrong idea costs time
    }
  }
  // standard difficulty: the player has read the worked solution of a hard problem
  const hard = s => !!s && s.difficulty === 'hard';
  function worked() {
    const s = MS.state.get(), a = act(s); if (!a) return;
    const q = question(s, a); if (!q || !q.hard || hard(s)) return;
    a.fb = { ok: true, why: 'Worked solution read. ' + q.opts.find(o => o.ok).why.replace(/^Right[.:]\s*/, '') };
    a.stage++; a.worked = (a.worked || 0) + 1;
    const ev = []; MS.sim.unlock(s, { leak: 'leak', fan: 'co2', heater: 'balance' }[a.kind], ev); MS.ui.handleEvents(ev);
  }
  function close(s, how) {
    const F = st(s), a = F.active;
    F.log.unshift({ kind: a.kind, variant: a.variant, sol: a.sol, fixed: s.sol, wrong: a.wrong, how });
    F.active = null; F.next = s.sol + COOLDOWN;
    if (a.kind === 'leak') a.detector = false;
  }
  // E at the life-support rack
  function rack() {
    const s = MS.state.get(), a = act(s);
    if (!a || a.kind === 'leak') { MS.ui.toast('Life-support rack: CO₂ scrubber, cabin fan, heater relays and the valves of the cooling loop. ' + (a ? 'Everything is working.' : 'All nominal.')); return; }
    if (stageOf(a) !== 'repair') { MS.ui.toast('Something here is wrong, but what? Work it out first: base console → Faults (H).', 'warn'); return; }
    const how = a.kind === 'fan' ? 'Replaced the cabin fan motor with the spare from stowage: the air moves through the scrubber again'
      : a.variant === 'relay' ? 'Replaced the failed heater relay and tested the element: the heater is working again'
      : 'Freed the stuck radiator valve of the cooling loop and reset its actuator: the loop no longer drains heat from the habitat';
    const min = a.kind === 'fan' ? 45 : a.variant === 'relay' ? 30 : 60;
    close(s, how); if (MS.audio) MS.audio.sfx('hammer');
    MS.act.wait(min); MS.ui.toast(`${how} (${min} min).`, 'good');
  }
  // E at the tool board during the hunt: take the ultrasonic leak detector
  function toolboard() {
    const s = MS.state.get(), a = act(s);
    if (!a || a.kind !== 'leak' || stageOf(a) !== 'find') return false;
    if (a.detector) { MS.ui.toast('You hold the ultrasonic leak detector. Walk along the walls and watch its reading.'); return true; }
    a.detector = true;
    MS.ui.toast('Took the ultrasonic leak detector. Gas forced through a tiny hole makes a hiss that reaches well into ultrasound; the detector listens around 40 kHz, where the cabin\'s background noise is faint. Walk along the walls: the reading grows as you get closer.');
    return true;
  }
  function spotOf(a) { return SPOTS.find(p => p.id === a.spot); }
  function patch() {
    const s = MS.state.get(), a = act(s); if (!a || a.kind !== 'leak') return;
    const sp = spotOf(a);
    close(s, `Found the leak at ${sp.name} and sealed it with a patch and sealant`);
    MS.act.wait(25); MS.ui.toast(`Found the leak at ${sp.name}: sealed it with a patch and sealant (25 min). The pressure holds; the controller tops the cabin up from the buffer gas.`, 'good');
  }
  // interior targets added by the faults
  function targets(s) {
    const list = [{ id: 'in-eclss', kind: 'eclss', name: 'Life-support rack (ECLSS)', x: ECLSS.x, z: ECLSS.z, r: 0.8 }];
    const a = act(s);
    if (a && a.kind === 'leak' && a.detector && stageOf(a) === 'find' && s.player.inHab) {
      const sp = spotOf(a);
      if (Math.hypot(sp.x - s.player.x, sp.z - s.player.z) < 1.4) list.push({ id: 'in-leak', kind: 'leakspot', name: `Hissing: ${sp.name}. Seal it`, x: sp.x, z: sp.z, r: 0.5 });
    }
    return list;
  }
  // the detector's reading: grows as you near the leak (in a closed room the hiss also echoes, so it never drops to zero)
  function detectorLine(s) {
    const a = act(s);
    if (!a || !a.detector || !s.player.inHab) return '';
    const sp = spotOf(a), d = Math.hypot(sp.x - s.player.x, sp.z - s.player.z);
    const db = 22 + 48 * Math.exp(-d / 1.4), n = Math.round((db - 20) / 5);
    return `🎧 Ultrasonic detector ${'▮'.repeat(n)}${'▯'.repeat(Math.max(0, 10 - n))} ${f(db)} dB`;
  }

  // ---- the console tab
  function symptoms(s, a) {
    const b = s.base, L = MS.sim.last() || {}, kw = L.kw || {}, e = MS.sim.env(s);
    if (a.kind === 'leak') {
      const use = checking(s) ? 0 : leakKgS(a, b.habP) * 3600 * N2_SHARE;
      return [`Cabin pressure ${f(b.habP, 2)} kPa (controller holds ${P_SET})`, checking(s) ? `Leak check running: make-up valves closed, ${f(a.check.left)} min left` : `Buffer gas fed in: about ${sig(use)} kg per hour (normally none between airlock cycles)`,
        `Buffer gas left: ${f(b.buffer, 1)} kg${use > 0 ? `, enough for about ${f(b.buffer / use)} hours` : ''}`, 'No damage you can see; nothing you can hear over the hum of the habitat'];
    }
    if (a.kind === 'fan') return [`CO₂ partial pressure ${f(b.pCO2, 2)} kPa and rising (caution limit 0.40)`, `Life support draws ${f(kw.life || 0, 2)} kW (normally 0.90)`, 'The room sounds quieter than usual', `Pressure ${f(b.habP, 1)} kPa, O₂ ${f(b.pO2, 1)} kPa: normal`];
    return [`Inside ${f(b.habT, 1)} °C (set ${b.setT} °C), changing at ${f(L.dTdt || 0, 2)} K per hour`, `Heater ${f(kw.heat || 0, 2)} kW (maximum 4 kW)`, `Cooling-loop pump: ${loads(s).pumpOn ? 'running' : 'off'}`, `Outside ${f(e.tOut)} °C; battery ${f(b.battery, 1)} kWh, ${L.net >= 0 ? 'charging' : 'draining'} at ${f(Math.abs(L.net || 0), 2)} kW`];
  }
  function stepList(a) {
    const names = { q0: 'Work out the heat lost through the walls', check: 'Measure the leak rate (pressure-decay test)', q1: a.kind === 'leak' ? 'Work out the leak rate' : a.kind === 'fan' ? 'Find the cause' : 'Do the heat balance', q2: a.kind === 'leak' ? 'Understand the flow through the hole' : a.kind === 'fan' ? 'Work out how fast CO₂ builds up' : 'Find the cause', find: 'Find the hole and seal it', repair: 'Repair it at the life-support rack' };
    return STAGES[a.kind].map((k, i) => `<li class="${i < a.stage ? 'ok' : ''}">${i < a.stage ? '✓' : i === a.stage ? '➜' : '○'} ${names[k]}</li>`).join('');
  }
  function html(s) {
    const F = st(s), a = F.active;
    let h = '';
    if (!a) h += `<div class="card"><h3>No faults</h3><div class="muted">All systems nominal. When something breaks, the symptoms appear here; you measure, use physics to work out the cause and repair the right thing.</div></div>`;
    else {
      const stage = stageOf(a);
      h += `<div class="cols"><div class="card"><h3>⚠ ${TITLE[a.kind]} · since sol ${a.sol}</h3><ul class="check">${symptoms(s, a).map(x => `<li>• ${x}</li>`).join('')}</ul>
        <h3>Steps</h3><ul class="check">${stepList(a)}</ul>
        <div class="row"><button data-read="${READ[a.kind]}">📖 Read first: ${MS.notes.byId[READ[a.kind]].title}</button></div></div><div class="card">`;
      if (a.fb) h += `<div class="fault-fb ${a.fb.ok ? 'good' : 'bad'}">${a.fb.ok ? '✓' : '✗'} ${a.fb.why}</div>`;
      if (stage === 'check') {
        h += a.check && a.check.left > 0 ? `<div>The leak check is running: ${f(a.check.left)} min left. Pressure now ${f(s.base.habP, 2)} kPa (started at ${f(a.check.p0, 2)}).</div>`
          : `<h3>Measure first</h3><div>The pressure controller masks a small leak: it simply feeds in more buffer gas. To measure it, close the make-up valves and watch how fast the pressure falls. Almost nothing else adds or removes gas in the meantime (your breathing roughly swaps O₂ for CO₂), so the gas law turns the pressure drop into kilograms.</div>
             <div class="row"><button data-act="leakcheck">⏱ Close the make-up valves for 1 hour</button></div>`;      } else if (stage === 'find') {
        h += `<h3>Find the hole</h3><div>${a.detector ? 'You hold the ultrasonic leak detector (its reading is under the crosshair). Walk slowly along the walls, the doors and the floor hatch; where the reading peaks, aim and press E.' : 'Take the ultrasonic leak detector from the tool board by the airlock (E). Over the hum of the habitat you cannot hear a hole this small, but the gas rushing through it at the speed of sound hisses in ultrasound.'}</div>`;
      } else if (stage === 'repair') {
        h += `<h3>Repair</h3><div>Walk to the life-support rack (north-west wall, left of the console) and press E.</div>`;
      } else {
        const q = question(s, a), qs = STAGES[a.kind].filter(k => /^q/.test(k)), head = `Question ${qs.indexOf(stage) + 1} of ${qs.length}`, tag = q.hard ? MS.ui.HARD_TAG : '';
        if (q.hard && !hard(s)) {
          // standard difficulty: the demanding problem is worked out step by step; the player reads it and goes on
          const ok = q.opts.find(o => o.ok);
          h += `<h3>${head}: ${tag}worked solution</h3><div class="muted">This is a hard-difficulty problem. In standard difficulty it is worked out for you; switch to ◆ Hard in ⚙️ Settings to solve such problems yourself.</div>
            <div>${q.text}</div>${q.eq ? `<div class="eq">${q.eq}</div>` : ''}<div class="hint"><b>Solution, step by step</b><ol>${q.hint.map(x => `<li>${x}</li>`).join('')}</ol><b>Answer: ${ok.t}.</b> ${ok.why.replace(/^Right[.:]\s*/, '')}</div>
            <div class="row"><button class="primary" data-act="fworked">Understood: next step</button></div>`;
        } else {
          h += `<h3>${head}${q.hard ? ' · ' + tag : ''}</h3><div>${q.text}</div>${q.eq ? `<div class="eq">${q.eq}</div>` : ''}
            <div class="fault-opts">${shuffle(q.opts, a, q.key).map((o, i) => `<button data-fq="${i}">${o.t}</button>`).join('')}</div>
            ${MS.ui.hintHTML('fault:' + a.seed + ':' + q.key, q.hint)}
            <div class="muted">Each wrong answer costs 10 minutes of checking; you can try again. The hint is free.</div>`;
        }
      }
      h += '</div></div>';
    }
    if (F.log.length) h += `<div class="card"><h3>Fault log</h3>${F.log.map(l => `<div>Sol ${l.sol}${l.fixed !== l.sol ? '–' + l.fixed : ''}: <b>${TITLE[l.kind]}</b>. ${l.how}.${l.wrong ? ` <span class="muted">(${l.wrong} wrong guess${l.wrong > 1 ? 'es' : ''} along the way)</span>` : ''}</div>`).join('')}</div>`;
    return h;
  }
  // for the tests: where the right answer sits in the shuffled list
  function correctIndex(s) { const a = act(s), q = a && question(s, a); return q ? shuffle(q.opts, a, q.key).findIndex(o => o.ok) : -1; }
  const asking = s => { const a = act(s); return !!a && /^q/.test(stageOf(a)); };

  return { worked, correctIndex, loads, gas, daily, tick, begin, is, act, checking, asking, startCheck, answer, rack, toolboard, patch, targets, detectorLine, html, question, stageOf,
    leakKgS, KG_PER_KPA, V_HAB, P_SET, PSI, CD, FAN_KW, VALVE_W, SPOTS };
})();
