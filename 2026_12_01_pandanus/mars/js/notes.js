/* Mesa Station — physics notebook. Each note explains one principle with the numbers of the current game. */
window.MS = window.MS || {};

MS.notes = (function () {
  const D = MS.data, U = MS.util, f = U.f;
  const eq = t => `<div class="eq">${t}</div>`;
  const live = t => `<div class="live">${t}</div>`;
  // ◆ Passages beyond upper-secondary physics (decision of 18 Dec 2026): they belong to the hard difficulty and are marked.
  // In hard difficulty they are shown open with the mark; in standard difficulty they are folded and can be opened.
  const hardOn = () => { const s = MS.state.get(); return !!s && s.difficulty === 'hard'; };
  const hard = (what, t) => hardOn() ? `<div class="hard-part"><div class="hard-head">◆ Hard · ${what}</div>${t}</div>`
    : `<details class="hard-part"><summary>◆ Hard difficulty · ${what} (click to read)</summary>${t}</details>`;

  const list = [
    { id: 'sol', title: 'Sols and seasons', html: (s, e) => `
      <p>A Martian solar day, a <b>sol</b>, lasts 24 h 39 min 35 s. One Earth year of 365.25 days is about <b>355.5 sols</b>, so you must hold out for 355 sols.</p>
      <p>Mars needs 687 Earth days (668.6 sols) to go round the Sun. Your 355 sols are only about half a Martian year. The axis is tilted 25.2° (Earth: 23.4°), so Mars has seasons like ours, each about twice as long. The season is given by the <b>solar longitude L<sub>s</sub></b>, the angle of Mars along its orbit: 0° northern spring equinox, 90° northern summer solstice, 180° autumn equinox, 270° winter solstice.</p>
      ${eq('365.25 days × 86,400 s ÷ 88,775 s ≈ 355.5 sols')}
      ${live(`Now: sol ${s.sol}, L<sub>s</sub> = ${f(e.ls)}°, ${MS.sim.season(e.ls)}. Noon Sun elevation: ${f(U.deg(e.noonEl))}°.`)}` },

    { id: 'energy', title: 'Power and energy: kW and kWh', html: (s, e) => {
      const L = MS.sim.last();
      return `
      <p><b>Power</b> (watts, W) is how fast energy flows. <b>Energy</b> is power × time. A kilowatt-hour (kWh) is 1 kW for one hour = 3.6 MJ.</p>
      ${eq('E = P · t')}
      <p>The battery stores energy; the panels and the reactor deliver power. At night the panels give nothing and the habitat runs on the battery. Life support alone needs 0.9 kW, which is 0.9 × 24.66 ≈ 22 kWh per sol.</p>
      ${live(`Now: generation ${f(L.gen, 2)} kW, battery ${f(s.base.battery, 1)} of ${s.base.batCap} kWh.`)}`; } },

    { id: 'solar', title: 'Sunlight on Mars', html: (s, e) => `
      <p>Light spreads over a sphere, so its intensity falls with the square of the distance. Mars is on average 1.524 times as far from the Sun as Earth is:</p>
      ${eq('S = 1,361 W/m² ÷ 1.524² ≈ 586 W/m²')}
      <p>The orbit is clearly elliptical (eccentricity 0.093), so S varies from about 490 W/m² (aphelion) to about 713 W/m² (perihelion, L<sub>s</sub> ≈ 251°). On the ground the light is weakened by dust; part of the lost light still arrives as diffuse sky light.</p>
      ${hard('beyond upper-secondary physics: optical depth', `<p>The <b>optical depth τ</b> says how strongly the dust weakens the light: direct sunlight drops as e<sup>−τ/cos z</sup>, where z is the angle from the zenith.</p>`)}
      ${eq('P = G · A · η · (1 − dust)')}
      <p>Your panels convert η = 24 % of the light and are tilted 30° to the south to face the Sun better at 42° N.</p>
      ${live(`Now: S = ${f(e.S)} W/m², τ = ${f(e.tau, 2)}, light on the panels G = ${f(e.panelG)} W/m², array ${s.base.rows * 10} m² → ${f(MS.sim.last().solar, 2)} kW.`)}` },

    { id: 'dust', title: 'Dust on the panels', html: (s, e) => `
      <p>Fine dust settles out of the air all the time. On landed missions a loss of about 0.2 % of panel output per sol is typical (observed rates range from 0.05 % to 2 %). After a hundred sols a fifth of the power can be gone.</p>
      <p>Sometimes a <b>dust devil</b> or a gust sweeps the panels clean: Spirit and Opportunity survived for years partly thanks to such "cleaning events". You can also brush them yourself, or fit electrodynamic dust shields from the cargo lander.</p>
      ${live(`Dust on your rows: ${s.base.dust.slice(0, s.base.rows).map(d => f(d * 100) + ' %').join(', ')}.`)}` },

    { id: 'body', title: 'Your body: a 120-watt machine that needs water', html: (s, e) => `
      <p>Food is fuel. 2,500 kcal a sol is 2,500 × 4.184 kJ ≈ 10.5 MJ, spread over 88,775 s:</p>
      ${eq('P = E / t = 10.5 MJ ÷ 88,775 s ≈ 118 W')}
      <p>At rest you are a heat source of roughly a hundred watts; walking in a pressure suit you burn far more (NASA allows about 254 kcal for each hour of work outside, two and a half times as much as inside). That heat has to leave the body, and in the suit part of it leaves as evaporating sweat, which is one reason why you lose water faster outside. Your habitat's heating budget counts you too.</p>
      <p>Water runs out long before food does. NASA plans at least 2.5 litres of water a day for each crew member, for drinking and for preparing food, and 0.24 litres more for every hour in a spacesuit; the body loses water all the time through breath, skin and urine, and more when you work. Even a small water loss makes you thirsty and slower, and without any water a person can die within days. Fat reserves, by contrast, can carry a person through weeks without food, though strength and judgement fade day by day.</p>
      ${live(`Now: water owed ${f(s.vit.dehyd ?? 0, 1)} L, food energy owed ${f(s.vit.kcalDef ?? 0)} kcal.`)}` },

    { id: 'eds', title: 'The electrodynamic dust shield', html: (s, e) => {
      const n = (s.base.eds || []).filter(Boolean).length, P = MS.sim.P;
      return `
      <p>An <b>electrodynamic dust shield</b> (EDS) is a cover glass with thin, transparent electrodes laid in parallel lines. A high alternating voltage, shifted in phase from line to line, makes an electric field that moves across the glass like a wave. Martian dust is electrically charged, because the grains rub against each other and against surfaces in the wind (<b>triboelectric charging</b>). The field pushes the charged grains, lifts them and carries them to the edge of the panel; even uncharged grains can be polarised in the uneven field and moved.</p>
      ${eq('F = q · E')}
      <p>A pulse lasts only seconds, so the shield needs very little energy. Its real cost is light: the extra glass and electrodes absorb and reflect part of the sunlight all the time, so a clean shielded row gives a little less than a clean bare row. A shield pays off where dust builds up faster than you can brush, above all in the storm season. The finest, stickiest grains are held by adhesion and are the hardest to move, so some dust always stays behind.</p>
      <p>NASA's Kennedy Space Center has been developing the EDS for almost 25 years. In March 2025 a shield on the Blue Ghost lander removed lunar regolith from glass and from a radiator surface on the Moon. Mars adds a difficulty the Moon does not have: its thin CO₂ breaks down into sparks more easily than Earth's air, so the voltages must stay low enough to avoid arcing.</p>
      ${hard('beyond upper-secondary physics: electrical breakdown of gases', `<p>By <b>Paschen's law</b> the breakdown voltage depends on pressure × gap, and Mars' pressure with millimetre gaps lies close to the minimum of that curve.</p>`)}
      ${live(`Rows with a shield: ${n} of ${s.base.rows}. Game values (estimates, not measurements): a shielded row lets through ${f(P.EDS_T * 100)} % of the light, a pulse leaves ${f(P.EDS_KEEP * 100)} % of the settled dust and uses ${f(P.EDS_KWH * 1000)} Wh per row.`)}`; } },

    { id: 'pressure', title: 'Thin air and water that cannot stay liquid', html: (s, e) => `
      <p>The surface pressure here is about ${f(e.pres, 2)} kPa, less than 1 % of Earth's 101 kPa. The atmosphere is 95 % carbon dioxide.</p>
      <p>Water has a <b>triple point</b> at 0.61 kPa and 0.01 °C. Below that pressure there is no liquid water at all, only ice and vapour. Just above it, water boils at a few degrees above zero. Exposed ice this cold does not melt in the thin, dry air: it <b>sublimates</b>, turning straight into vapour. That is why the glaciers around these mesas survive under a cover of rock and dust: orbital radar shows that the aprons in Deuteronilus Mensae are mostly water ice. Small fresh impact craters show where the ice lies: orbiters have seen new craters only a few metres across that dug up bright, clean ice just under the surface, at northern latitudes as low as 39°. The ice stayed visibly bright for months to years. In 2021 a much larger impact, a crater about 150 m across, threw blocks of ice around its rim, closer to the equator than ever seen before. The small crater at the edge of the apron here is such a window into the ground ice.</p>
      <p>Your body is at 37 °C. Water at 37 °C has a vapour pressure of 6.3 kPa (the <b>Armstrong limit</b>). Below that pressure, exposed body fluids such as saliva, tears and the moisture in the lungs boil away; blood in the vessels does not simply boil, because the vessel walls keep it under some pressure. That is why you need a pressure suit, not just a mask.</p>
      ${live(`Now: p = ${f(e.pres, 2)} kPa, outside ${f(e.tOut)} °C. The pressure changes with the seasons as CO₂ freezes onto the polar caps and sublimates from them again: at the Viking 1 site it varied between about 0.69 and 0.90 kPa.`)}` },

    { id: 'airlock', title: 'The gas law in the airlock', html: (s, e) => {
      const n = s.base.habP * 1000 * 6 / (8.314 * 294);
      return `
      <p>For a gas, pressure, volume, amount and temperature are linked:</p>
      ${eq('p · V = n · R · T &nbsp;&nbsp; R = 8.314 J/(mol·K)')}
      <p>The airlock holds V = 6 m³ at p = ${f(s.base.habP)} kPa and T = 294 K, so n = ${f(n)} mol, about ${f(n * 0.029, 1)} kg of air. The pump returns 90 % into the habitat before the outer door opens. The rest, about ${f(n * 0.1 * 0.029, 2)} kg, escapes into the Martian atmosphere on every cycle.</p>
      <p>The lost nitrogen and argon are replaced from the buffer gas tank. Martian air contains about 2.6 % nitrogen and 1.9 % argon, so the CO₂ compressor of the Sabatier reactor refills the buffer as a by-product.</p>
      ${live(`Cycles so far: ${s.base.airCycles}, gas lost: ${f(s.base.gasLost, 1)} kg. Buffer gas left: ${f(s.base.buffer, 1)} kg.`)}`; } },

    { id: 'leak', title: 'Finding a leak: the gas law and choked flow', html: (s) => {
      const F = MS.faults, kg1 = F.leakKgS({ area: 1 }, F.P_SET) * 3600;
      return `
      <p>The pressure controller holds the cabin at ${F.P_SET} kPa. A small leak therefore does not show as falling pressure: the controller simply feeds in more buffer gas. To measure the leak you close the make-up valves for a while and watch the pressure fall (a <b>pressure-decay test</b>). With nothing else adding or removing air, the gas law turns the drop into a mass:</p>
      ${eq('Δm = Δp · V · M / (R · T)')}
      <p>With V = ${F.V_HAB} m³, T = 294 K and M = 0.029 kg/mol, every kilopascal in this cabin is ${f(F.KG_PER_KPA, 2)} kg of air.</p>
      <p>Outside, the pressure is about 0.6–0.9 kPa, around 1 % of the cabin pressure. When air escapes through a small hole into such thin air, the leak rate is proportional to the cabin pressure: half the pressure, half the flow.</p>
      ${hard('beyond upper-secondary physics: choked flow of a compressible gas', `<p>When the outside pressure is below about 53 % of the inside pressure, the gas in the narrowest part of the hole reaches the speed of sound, and lowering the outside pressure further cannot push more gas through: the flow is <b>choked</b>. The mass flow then depends only on the gas inside:</p>
      ${eq('ṁ = C<sub>d</sub> · A · p<sub>in</sub> · √(γ / (R<sub>s</sub> T)) · (2 / (γ + 1))<sup>(γ + 1) / (2(γ − 1))</sup>')}
      <p>For air at 294 K (γ = 1.4, R<sub>s</sub> = 287 J/(kg·K)) the root and the bracket together are ${f(F.PSI * 1000, 2)} · 10⁻³ s/m. This game takes a discharge coefficient C<sub>d</sub> ≈ ${F.CD}, the textbook value for a sharp-edged hole in slow flow (in choked flow it is often higher). Then a hole of 1 mm² loses about ${f(kg1, 2)} kg of air per hour at ${F.P_SET} kPa, roughly ${f(kg1 * 24.66, 1)} kg a sol.</p>`)}
      <p>The gas rushing through a tiny hole makes a broadband hiss that reaches far into ultrasound; detectors usually listen around 40 kHz, above human hearing. An <b>ultrasonic leak detector</b> turns it into a reading that grows as you come closer. Space station crews search for small leaks with such detectors, and by closing hatches and watching which section loses pressure.</p>
      ${live(`Cabin ${f(s.base.habP, 2)} kPa, buffer gas ${f(s.base.buffer, 1)} kg.`)}`; } },

    { id: 'co2', title: 'Carbon dioxide: partial pressures and moving air', html: (s) => {
      const n = 1 / 0.044, dp = n * 8.314 * 294 / MS.faults.V_HAB / 1000;
      return `
      <p>In a mixture of gases each gas pushes on the walls as if it were alone; the total pressure is the sum of these <b>partial pressures</b> (<b>Dalton's law</b>). Your cabin holds about ${f(s.base.pO2, 1)} kPa of oxygen, a little CO₂ and the rest nitrogen and argon.</p>
      ${eq('p = p<sub>O₂</sub> + p<sub>CO₂</sub> + p<sub>N₂</sub> + p<sub>Ar</sub>')}
      <p>You breathe out about 1 kg of CO₂ a sol, about ${f(n, 1)} mol. Spread through ${MS.faults.V_HAB} m³ at 294 K, that raises the CO₂ partial pressure by</p>
      ${eq(`p = n · R · T / V = ${f(n, 1)} × 8.314 × 294 / ${MS.faults.V_HAB} ≈ ${f(dp * 1000)} Pa a sol`)}
      <p>The scrubber takes the CO₂ out, but only from the air that the cabin fan blows through it. Warm breath rises and mixes slowly even without a fan; this game assumes that this is far too slow to bring the CO₂ to the scrubber, so a stopped fan means CO₂ builds up at nearly the full rate. Earth's air holds about 0.04 kPa of CO₂. NASA limits the one-hour average in a spacecraft to 3 mmHg, which is 0.40 kPa (NASA-STD-3001); in this game CO₂ above 1 kPa makes you tired and above 3 kPa harms your health.</p>
      ${live(`Now: CO₂ ${f(s.base.pCO2, 2)} kPa, O₂ ${f(s.base.pO2, 1)} kPa, total ${f(s.base.habP, 1)} kPa.`)}`; } },

    { id: 'balance', title: 'Energy balance: where does the heat go?', html: (s, e) => {
      const ua = MS.sim.habUA(s), C = MS.sim.P.HAB_C, tau = C / ua / 3600;
      return `
      <p>Energy is conserved. Whatever heat flows into the habitat and does not flow out again warms its air, walls and equipment; whatever flows out without being replaced cools them. For the habitat as a whole:</p>
      ${eq('C · dT/dt = P<sub>heater</sub> + P<sub>equipment</sub> − U·A·(T<sub>in</sub> − T<sub>out</sub>) − P<sub>x</sub>')}
      <p>C is the <b>heat capacity</b> of the habitat, the energy needed to warm it by one kelvin; the game uses C = 3.0 MJ/K. If you know every flow, the balance must close. When it does not, some heat (P<sub>x</sub>) is leaving by a path you have not counted: an open valve, or a pumped loop carrying heat to a radiator.</p>
      <p>Without heating the habitat cools towards a temperature where the equipment heat just matches the wall loss.</p>
      ${hard('beyond upper-secondary physics: exponential approach and the time constant', `<p>If the outside temperature stayed constant, the inside temperature would approach its final value exponentially, with the <b>time constant</b></p>
      ${eq(`τ = C / (U·A) = ${f(C / 1e6, 1)} MJ/K ÷ ${f(ua, 1)} W/K ≈ ${f(tau)} hours`)}
      <p>After one τ the temperature has gone about 63 % (nearly two thirds) of the way to its final value.</p>`)}
      <p>A cold night is long enough to make the habitat uncomfortable, but not to freeze it at once: there is time to think, measure and repair.</p>
      ${live(`Now: inside ${f(s.base.habT, 1)} °C, outside ${f(e.tOut)} °C, wall loss ${f(ua * (s.base.habT - e.tOut))} W, changing at ${f((MS.sim.last().dTdt) || 0, 2)} K per hour.`)}`; } },

    { id: 'heat', title: 'Keeping warm: heat loss', html: (s, e) => {
      const ua = MS.sim.habUA(s);
      return `
      <p>Heat flows from warm to cold. For the habitat as a whole:</p>
      ${eq('P = U·A · (T<sub>in</sub> − T<sub>out</sub>)')}
      <p>U·A (W/K) says how many watts escape for every kelvin of difference. Martian air is about 75 times less dense than Earth's, so it carries far less heat away by convection, and <b>radiation</b>, which needs no air at all, matters much more. Every surface glows in infrared:</p>
      ${eq('P/A = ε σ T⁴ &nbsp;&nbsp; σ = 5.67·10⁻⁸ W/(m²·K⁴), ε = emissivity (0 to 1)')}
      <p>A wall at 294 K radiates up to 424 W per m². Shiny multi-layer insulation cuts the loss. The equipment and your body also heat the habitat: on a sunny afternoon the cooling loop may have to pump heat out to a radiator.</p>
      ${live(`Now: U·A = ${f(ua, 1)} W/K, inside ${f(s.base.habT, 1)} °C, outside ${f(e.tOut)} °C → loss ${f(ua * (s.base.habT - e.tOut))} W. Heater: ${f(MS.sim.last().kw ? MS.sim.last().kw.heat : 0, 2)} kW.`)}`; } },

    { id: 'temperature', title: 'Why the nights are so cold', html: (s, e) => `
      <p>Thin, dry air holds very little heat. At night the ground radiates its heat to space and very little is radiated back. On Earth, water vapour and clouds act as a blanket. At the Viking 1 site the air went from about −89 °C at dawn to −31 °C in the afternoon.</p>
      <p>Dust storms make this day–night swing smaller: the dust in the air absorbs sunlight by day, so less of it reaches and warms the ground, and at night the dusty air radiates some heat back down.</p>
      ${live(`Now: ${f(e.tOut)} °C at ${String(Math.floor(e.hour)).padStart(2, '0')}:${String(Math.floor(e.hour % 1 * 60)).padStart(2, '0')} local time.`)}` },

    { id: 'sky', title: 'Butterscotch days, blue sunsets', html: () => `
      <p>On Earth, air molecules scatter blue light most (<b>Rayleigh scattering</b>, ∝ 1/λ⁴), so the sky is blue. Mars has too little air for that. Its sky is coloured by fine dust. The dust is rich in iron oxides, which absorb blue light, and this gives the day sky its butterscotch tint.</p>
      <p>The fine dust lets blue light through more easily than red, and the blue light it scatters stays close to the direction of the Sun. At sunset the light crosses a long path through the dust, so a blue glow surrounds the Sun. Curiosity photographed such a sunset in Gale crater in 2015.</p>
      <p>The Sun looks smaller: about 0.35° across instead of 0.53°, because 1/1.524 ≈ 0.66.</p>` },

    { id: 'weight', title: 'Weight and mass at 0.38 g', html: (s, e) => {
      const m = MS.items.mass(s.carry);
      return `
      <p><b>Mass</b> (kg) is how much matter there is and how hard it is to set it moving. <b>Weight</b> is the force of gravity on it (newtons):</p>
      ${eq('W = m · g &nbsp;&nbsp; g<sub>Mars</sub> = 3.73 m/s², g<sub>Earth</sub> = 9.81 m/s²')}
      <p>A 60 kg rock weighs 589 N on Earth but only 224 N here, so lifting it is easy. Its <b>inertia</b> is unchanged: to stop or turn it you need the same force as on Earth (F = m·a). Loads swing, and in the suit you easily lose your balance. That is why your carrying limit stays at ${D.CARRY_CAP} kg.</p>
      ${live(`You carry ${m} kg: weight ${f(m * D.G)} N here, ${f(m * D.G_EARTH)} N on Earth.`)}`; } },

    { id: 'melt', title: 'Melting ice: specific and latent heat', html: () => `
      <p>Heating 1 kg of ice from −60 °C to +10 °C takes three steps:</p>
      ${eq('warm the ice: ≈ 1.9 kJ/(kg·K) × 60 K ≈ 114 kJ')}
      ${eq('melt it (latent heat): 334 kJ')}
      ${eq('warm the water: 4.18 kJ/(kg·K) × 10 K ≈ 42 kJ')}
      <p>The specific heat of ice falls with temperature (about 2.05 kJ/(kg·K) at 0 °C, 1.75 at −50 °C), so we use an average. Total ≈ 0.49 MJ ≈ 0.14 kWh per kg. Most of it goes into melting: the <b>latent heat</b> breaks the crystal without raising the temperature. Because rock comes in with the ice and the water has to be purified of perchlorate, the extractor needs about 0.25 kWh per kg of water.</p>
      <p>Gypsum (CaSO₄·2H₂O) releases most of its water when heated above roughly 100 °C, and the bonds in the crystal must be broken. In this game that costs 1.3 kWh per kg of water, five times more than ice (a model estimate).</p>` },

    { id: 'electrolysis', title: 'Electrolysis: water into hydrogen and oxygen', html: (s, e) => `
      ${eq('2 H₂O → 2 H₂ + O₂')}
      <p>Molar masses: H₂O 18 g/mol, H₂ 2 g/mol, O₂ 32 g/mol. From 36 g of water you get 4 g of hydrogen and 32 g of oxygen, so per kilogram of water <b>0.111 kg H₂ and 0.889 kg O₂</b>.</p>
      <p>Splitting water needs at least the energy released when hydrogen burns: 286 kJ per mole, 15.9 MJ per kg of water (4.4 kWh). At least 237 kJ per mole of it must be electrical work; the rest can come in as heat. Real electrolysers lose part of the energy as heat; this game assumes 70 % efficiency: ≈ 6.3 kWh per kg.</p>
      ${live(`Your electrolyser runs at 3 kW → ${f(3 / 6.3, 2)} kg of water per hour → ${f(3 / 6.3 * 0.889, 2)} kg O₂ and ${f(3 / 6.3 * 0.111, 3)} kg H₂ per hour.`)}` },

    { id: 'sabatier', title: 'The Sabatier reaction: methane from air and water', html: () => `
      ${eq('CO₂ + 4 H₂ → CH₄ + 2 H₂O &nbsp;&nbsp; ΔH ≈ −165 kJ/mol')}
      <p>Carbon dioxide from the Martian air reacts with hydrogen on a nickel or ruthenium catalyst at 300–400 °C. The reaction releases heat. Half of the hydrogen comes back as water, which the electrolyser splits again. Put both steps together:</p>
      ${eq('CO₂ + 2 H₂O → CH₄ + 2 O₂')}
      <p>Per kilogram of methane: 2.75 kg CO₂ from the air, 2.25 kg of water used up, and 4 kg of oxygen made. A methane–oxygen engine burns about 3.6 kg of oxygen per kg of methane, so the process gives a little more oxygen than the rocket needs: the rest you breathe.</p>
      <p>This is the idea of <b>in-situ resource utilisation</b>: do not carry the fuel from Earth, make it where you are.</p>` },

    { id: 'cryo', title: 'Cryogenic tanks and boil-off', html: (s) => `
      <p>Methane boils at −161.5 °C (111.7 K), oxygen at −183 °C (90.2 K) at normal pressure. Even in an insulated tank some heat leaks in. It does not warm the liquid: it boils some of it away (latent heat of vaporisation: CH₄ 510 kJ/kg, O₂ 213 kJ/kg). The gas would burst the tank, so a relief valve vents it.</p>
      ${eq('boil-off per sol = leak power × 88,775 s ÷ latent heat')}
      <p>A heat leak of 8 W into the methane tank boils off 8 × 88,775 / 510,000 ≈ 1.4 kg per sol. A cryocooler pumps the heat out, but it needs electric power. Even an ideal (Carnot) machine that takes heat at 100 K and releases it at 250 K needs (250 − 100)/100 = 1.5 W of electricity per watt of heat; real coolers need several times more.</p>
      ${live(`Cryocooler: ${s.sw.liq ? 'on' : 'off'}. Liquid methane ${f(s.base.lch4)} kg, liquid oxygen ${f(s.base.lox)} kg.`)}` },

    { id: 'radiation', title: 'Radiation and shielding', html: (s) => `
      <p>Mars has no global magnetic field and only a thin atmosphere. <b>Galactic cosmic rays</b> (very fast atomic nuclei) reach the surface. Curiosity measured an average dose equivalent from cosmic rays of about <b>0.67 mSv per day</b> (Southwest Research Institute, 2013). Over a year that is about 245 mSv, roughly 80 times the worldwide average natural background dose on Earth (about 3 mSv per year in the latest UNSCEAR estimate).</p>
      <p>Cosmic rays are hard to stop: when they hit matter they break nuclei and produce secondary particles. Materials rich in hydrogen (water, polyethylene) shield better per kilogram than metals, which produce more secondary particles. Under the thin Martian air a thin shield does not help at all: the secondary particles make up for what it stops. A NASA study found that regolith brings little unless there are several hundred grams of it above every square centimetre, that is metres of soil (Slaba and others, 2013).</p>
      <p><b>Solar particle events</b> are bursts of protons from the Sun that last hours or days. They are easier to stop. For the event of February 1956, a NASA calculation gives 99 mSv on the surface of Mars, and 63 mSv in a module covered all round with 20 g/cm² of regolith, a layer about 13 cm thick (Simonsen and Nealy, 1991). In May 2024 Curiosity measured the strongest event since it landed: 8.1 mGy.</p>
      <p>That is why the habitat has a <b>storm shelter</b>: a crawl space under the floor, just big enough to lie in. Its walls and ceiling hold 1,200 kg of water. Over 7.0 m² that is about 170 kg/m², or 17 g/cm². From below, the planet itself shields you. Spread over the whole hull, the same water would be a layer less than a centimetre thick.</p>
      <p>Why water? It is rich in hydrogen. For a large flare in space, a NASA report finds that a water wall can be 15 to 30 % lighter than an aluminium one (Simonsen and Nealy, 1991). This game counts water only as well as regolith, which is on the safe side. A water-walled shelter in the middle of the crew module was also part of NASA's TransHab design.</p>
      <p>NASA's career limit for astronauts is 600 mSv.</p>
      ${live(`Your dose: ${f(s.dose.total, 1)} mSv (today ${f(s.dose.today, 2)} mSv). Shelter: ${f(MS.sim.shielding(s).areal, 1)} g/cm² of water. In a solar particle event ${f(MS.sim.shielding(s).shelter * 100)} % of the outside dose would reach you there, ${f(MS.sim.shielding(s).hull * 100)} % the rest of the habitat (the share for the hull is an estimate).`)}` },

    { id: 'light', title: 'Talking to Earth at the speed of light', html: (s, e) => `
      ${eq('t = d / c &nbsp;&nbsp; c = 299,792 km/s, 1 AU = 149.6 million km → 499 s')}
      <p>Earth and Mars orbit the Sun at different speeds, so their distance changes from about 0.37 AU at the closest oppositions to 2.7 AU when Mars is on the far side of the Sun. A message takes 3 to 22 minutes one way. No conversation is possible: you send a report and wait at least six minutes for the answer, and more than half an hour when Mars is far away.</p>
      ${live(`Now: Earth is ${f(e.au, 2)} AU away; one-way light time ${f(e.delayMin, 1)} min.`)}` },

    { id: 'reactor', title: 'Fission reactor: heat first, electricity second', html: (s) => `
      <p>Each fission of a uranium-235 nucleus releases about 200 MeV, mostly as the motion of the fragments, which becomes heat. NASA's Kilopower project designs small reactors of 1–10 kW of electricity. Its prototype KRUSTY was tested in 2018: <b>Stirling engines</b> turned the heat into electricity with an overall system efficiency of about 25 %.</p>
      ${eq('10 kW electric ÷ 0.25 = 40 kW of heat; 30 kW must be thrown away')}
      <p>No heat engine can turn all heat into work (second law of thermodynamics). The waste heat must go somewhere, and on Mars it leaves mainly by radiation. Hence the large <b>radiator panels</b>:</p>
      ${eq('A = P / (ε σ T⁴) = 30,000 / (0.9 × 5.67·10⁻⁸ × 400⁴) ≈ 23 m²')}
      <p>The reactor gives the same power day and night, storm or no storm. It stands far from the habitat behind a regolith berm, because a running core emits neutrons and gamma rays.</p>
      ${live(`Parts: radiator ${s.reactor.radiator ? '✓' : '✗'}, cable ${s.reactor.cable ? '✓' : '✗'}, control unit ${s.reactor.controller ? '✓' : '✗'}. ${s.sw.reactor && MS.sim.reactorReady(s) ? 'Running.' : 'Off.'}`)}` },

    { id: 'rocket', title: 'Why the propellant matters: the rocket equation', html: () => `
      <p>A rocket gains speed by throwing propellant backwards (conservation of momentum). The more speed it needs, the more propellant it must carry for every kilogram of rocket, and this amount grows much faster than the speed itself.</p>
      ${hard('beyond upper-secondary physics: the rocket equation with a logarithm', `${eq('Δv = I<sub>sp</sub> · g₀ · ln(m₀ / m<sub>f</sub>)')}
      <p>Δv is the change of speed a rocket can achieve, I<sub>sp</sub> the specific impulse of the engine (published figures for SpaceX's methane–oxygen Raptor engine: roughly 330 to 350 s at sea level, about 380 s for the vacuum version), m₀ the mass with propellant, m<sub>f</sub> without. Because of the logarithm, every extra km/s needs much more propellant.</p>`)}
      <p>To reach a low orbit around Mars takes about 4.1 km/s (a commonly quoted value; the exact figure depends on the orbit and the trajectory).</p>
      <p>Landing all that propellant from Earth would multiply the size of the rocket. That is why Meridian-2 relies on your plant.</p>` },

    { id: 'perchlorate', title: 'Perchlorate: poison and oxygen', html: () => `
      <p>Martian soil contains perchlorate salts (ClO₄⁻), roughly 0.4–0.6 % by mass where Phoenix measured. They block the uptake of iodine by the thyroid gland, so dust must stay out of the habitat and water from the ground must be purified.</p>
      <p>Perchlorate is also rich in oxygen. Heated to several hundred degrees Celsius, it decomposes and releases O₂. The backup oxygen candles on the International Space Station work in a similar way: a chlorate or perchlorate salt releases oxygen as it is heated.</p>` },

    { id: 'waterbears', title: 'Water bears: hard to kill, but not at home here', html: (s) => `
      <p>Tardigrades, or water bears, are animals between 0.05 and 1.2 mm long. To move, feed and breed they need at least a film of water round the body. When the water goes, they draw in their legs, curl into a “tun” and almost stop their metabolism. In this state, called cryptobiosis, they have survived the vacuum of space, freezing and radiation far beyond what a human can stand. Surviving is not the same as living: a tun does not feed or breed.</p>
      <p>In 2025 a team put <b>active</b> water bears into two imitations of Martian soil. In one of them (MGS-1) hardly any still moved after four days; in the other (OUCM-1) the decline was slower, and one population was not affected at all. When MGS-1 had been rinsed four times with water, most animals stayed active. So the harm comes from something that dissolves in water; which substance it is, nobody knows yet.</p>
      <p>In a later experiment the team exposed <b>dried</b> water bears to a simulated Martian atmosphere for 28 days and found no loss. Radiation and the unrinsed soil did reduce the number that woke up again. From their data the researchers estimate that tuns shielded from ultraviolet light could last more than 1,000 years on Mars, but would have difficulty living in the soil once they were wet.</p>
      ${live(s.lab.bears.counts.length ? `Your counts in raw soil: ${s.lab.bears.counts.map(c => `${c.n.raw} of ${MS.lab.N} on sol ${f(c.d)}`).join(', ')}.` : 'You can try it yourself: glovebox in the laboratory, E.')}
      <p class="muted">Sources: Bakermans, Vecchi and Pearce, International Journal of Astrobiology 24, e28 (2025); Penn State University, news release of 2 December 2026.</p>` },

    { id: 'soilfarm', title: 'From Martian soil to garden soil', html: (s) => `
      <p>Martian soil is no garden soil. In an experiment published in 2021, beans came up in an imitation of it, but as soon as it contained 0.5 % or 1 % of perchlorate, not a single seed germinated. Tiny amaranth seeds did not come up in it even without perchlorate.</p>
      ${eq('c<sub>n</sub> = c<sub>0</sub> · k<sup>n</sup>')}
      <p>Perchlorate dissolves very well, so it can be rinsed out. If a share k of the salt stays in the wet soil each time, n rinses leave c<sub>0</sub>·k<sup>n</sup>: with k = 0.15, a value assumed by the game, 0.5 % falls to 0.0017 % in three rinses. Several small rinses do more than one large one. Real soil is more stubborn: when water trickled slowly through a column of soil, it still carried perchlorate at the end of the experiment.</p>
      <p>Even then the work is only beginning. The soil holds no organic matter, wet it may set hard, and perchlorate can set metals free from its minerals. Plants also take perchlorate up into their tissues, so whether the harvest is safe to eat remains an open question.</p>
      ${live(s.lab.beans.counts.length ? `Your beans on sol ${f(s.lab.beans.counts.at(-1).d)}: ${Object.keys(MS.lab.POTS).map(k => `${MS.lab.POTS[k]} ${s.lab.beans.counts.at(-1).n[k]}`).join(', ')} (of ${MS.lab.BEANS} each).` : 'You can try it yourself: glovebox in the laboratory, E.')}
      <p class="muted">Source: Oze and others, Perchlorate and Agriculture on Mars, Soil Systems 5, 37 (2021).</p>` },

    { id: 'protection', title: 'Planetary protection: keeping two worlds apart', html: () => `
      <p>If life is ever found on Mars, we shall want to be sure that we did not bring it. And if there is life in the Martian soil, it must not reach Earth unchecked. Space agencies therefore follow a common policy of the international committee COSPAR. It has two sides: <b>forward contamination</b> (from Earth to Mars) and <b>backward contamination</b> (from Mars to Earth). The policy calls the protection of the Earth its highest priority.</p>
      <p>Robots can be cleaned before launch. People cannot: every human carries countless microbes, and no habitat is perfectly tight. The policy admits this openly. It asks for monitoring, for a way to put the crew in quarantine and for special care with “Special Regions”, places where organisms from Earth might be able to multiply.</p>
      <p>A sealed glovebox works in both directions: the Martian soil does not get into your air, and nothing alive gets out onto the plain. The policy has no detailed rules for experiments with animals on Mars, so the rules of this glovebox (closed tubes, steam at 121 °C, sealed storage) are assumptions of the game, taken from ordinary laboratory practice.</p>
      <p class="muted">Source: COSPAR Policy on Planetary Protection, 3 June 2021, section 9.3.</p>` },

    { id: 'algae', title: 'Algae: light into food and oxygen', html: (s) => `
      ${eq('6 CO₂ + 6 H₂O + light → C₆H₁₂O₆ + 6 O₂')}
      <p>Cyanobacteria and algae such as <i>Arthrospira</i> (spirulina) grow in transparent tubes. Photosynthesis stores only a small part of the light energy in biomass: the theoretical limit is roughly 10 % of sunlight, real algae cultures usually reach about 1 %. This game assumes 2 % for a well-run reactor. The culture needs water, CO₂ (from the Martian air, for free) and warmth (the best temperature depends on the strain: studies report optima from about 20 °C to 35 °C). In a 2021 experiment the cyanobacterium <i>Anabaena</i> grew well at a tenth of Earth's air pressure in a nitrogen–CO₂ mix, with a simulant of Martian soil as its nutrient source (Verseux et al.). Nobody has tried it on Mars yet.</p>
      <p>The dome lets in sunlight by day; at night insulating curtains close, because the dome would lose heat fast by radiation.</p>
      ${live(`Culture ${s.base.gh.active ? f(s.base.gh.health * 100) + ' % healthy' : 'not running'}; harvested ${f(s.base.gh.made)} kcal; starter vials left: ${s.base.gh.vials}.`)}` },

    { id: 'storm', title: 'Dust storms', html: (s, e) => `
      <p>The dusty season falls in southern spring and summer (roughly L<sub>s</sub> 180–360°), around perihelion (L<sub>s</sub> ≈ 251°), when the Sun heats the ground most strongly and winds lift dust. Local storms grow into regional ones and sometimes the whole planet is covered, as in 2018, when Opportunity lost power and fell silent for good.</p>
      <p>The air is thin: about 0.016 kg/m³, some 75 times less dense than Earth's 1.2 kg/m³. The push of the wind is the dynamic pressure ½ ρ v². A 30 m/s wind on Mars gives ½ × 0.016 × 30² ≈ 7 Pa, as much as a wind of only about 3.4 m/s on Earth, a gentle breeze. The wind cannot knock you over. Its danger is the darkness: with the Sun overhead, direct sunlight falls as e<sup>−τ</sup>, so at τ = 5 less than 1 % of the direct beam gets through; scattered light adds some, but solar power drops steeply.</p>
      ${live(`Now: τ = ${f(e.tau, 2)}${s.weather.storm ? `, ${s.weather.storm.kind} storm` : ''}.`)}` },
  ];
  // The order of the notebook, from simple to demanding. needs: the notes a note builds on; they are found together with it
  // (sim.unlock), so that nobody meets a law before the ideas it uses.
  const LEVELS = [
    { n: 1, name: 'First ideas', notes: [['sol'], ['energy'], ['dust'], ['weight'], ['body', 'energy'], ['temperature'], ['sky'], ['light'], ['perchlorate']] },
    { n: 2, name: 'One law at a time', notes: [['solar', 'energy', 'dust'], ['storm', 'solar'], ['eds', 'dust'], ['pressure'], ['airlock', 'pressure'], ['heat', 'energy', 'temperature'], ['melt', 'energy'], ['radiation'], ['algae', 'energy'], ['protection'], ['waterbears'], ['soilfarm', 'perchlorate']] },
    { n: 3, name: 'Several laws together', notes: [['co2', 'airlock'], ['leak', 'airlock'], ['balance', 'heat'], ['electrolysis', 'energy'], ['sabatier', 'electrolysis'], ['cryo', 'melt'], ['reactor', 'heat'], ['rocket', 'weight', 'sabatier']] },
  ];
  const byId = {}; list.forEach(n => { byId[n.id] = n; });
  const ordered = LEVELS.flatMap(L => L.notes.map(([id, ...needs]) => Object.assign(byId[id], { level: L.n, needs })));
  return { list: ordered, byId, LEVELS };
})();
