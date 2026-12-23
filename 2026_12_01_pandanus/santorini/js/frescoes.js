/* Fresco-style illustrations for the guide, drawn for this game (own SVG, no museum photographs).
   The style borrows the general manner of Aegean wall painting: lime plaster, flat earth colours,
   dark contour lines, bands framing the main zone. They are not copies of particular paintings. */
window.TH = window.TH || {};
(function () {
  const C = { plaster: '#f1e6cf', red: '#b4432d', ochre: '#d7a03f', blue: '#3f6f9c', grey: '#7c8a93', black: '#2b2420', green: '#6d7f45', white: '#fbf6ea', brown: '#7b4a2a', purple: '#7d4f8f' };
  const ink = `stroke="${C.black}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
  let uid = 0;
  function frame(body, opts) {
    const id = 'pl' + (++uid), o = opts || {};
    return `<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${o.label || ''}">
<defs><filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${uid}"/><feColorMatrix values="0 0 0 0 0.45  0 0 0 0 0.36  0 0 0 0 0.25  0 0 0 0.10 0"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs>
<rect width="240" height="160" rx="6" fill="${C.plaster}"/>
<rect x="0" y="0" width="240" height="11" rx="5" fill="${o.band || C.red}"/><rect x="0" y="11" width="240" height="3" fill="${C.ochre}"/>
<rect x="0" y="149" width="240" height="11" rx="5" fill="${o.band || C.red}"/><rect x="0" y="146" width="240" height="3" fill="${C.ochre}"/>
${body}
<rect width="240" height="160" rx="6" fill="${C.plaster}" filter="url(#${id})" opacity="0.9"/>
</svg>`;
  }
  // a wavy band of volcanic rock along the bottom, in the manner of the Spring Fresco
  const rocks = (y, cols) => {
    const c = cols || [C.red, C.ochre, C.blue];
    return `<path d="M0 ${y} C30 ${y - 18} 50 ${y + 6} 80 ${y - 10} S130 ${y - 22} 160 ${y - 6} S215 ${y - 20} 240 ${y - 8} L240 146 L0 146Z" fill="${c[0]}" ${ink}/>
<path d="M0 ${y + 12} C40 ${y} 70 ${y + 18} 110 ${y + 6} S180 ${y + 2} 240 ${y + 14} L240 146 L0 146Z" fill="${c[1]}" ${ink}/>
<path d="M0 ${y + 24} C50 ${y + 14} 90 ${y + 30} 140 ${y + 20} S210 ${y + 18} 240 ${y + 26} L240 146 L0 146Z" fill="${c[2]}" ${ink}/>`;
  };
  const swallow = (x, y, s, r) => `<g transform="translate(${x} ${y}) rotate(${r || 0}) scale(${s})">
<path d="M0 0 C8 -4 18 -4 24 0 C18 3 8 4 0 0Z" fill="${C.black}" ${ink}/>
<path d="M6 -1 C10 -14 20 -22 34 -24 C24 -16 18 -8 14 -1Z" fill="${C.black}" ${ink}/>
<path d="M8 1 C14 12 24 18 36 18 C26 12 20 6 15 1Z" fill="${C.blue}" ${ink}/>
<path d="M24 0 C30 -2 34 -6 40 -6 C36 -2 34 0 40 4 C34 4 30 2 24 0Z" fill="${C.black}" ${ink}/>
<path d="M2 0 C4 2 7 2 9 1" stroke="${C.red}" stroke-width="2.4" fill="none"/>
<path d="M0 0 C-4 -2 -12 -1 -16 -6 M0 0 C-4 2 -12 2 -17 6" stroke="${C.black}" stroke-width="1.6" fill="none"/></g>`;
  const lily = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
<path d="M0 0 C2 -20 -2 -40 0 -62" stroke="${C.black}" stroke-width="2" fill="none"/>
<path d="M0 -20 C-10 -24 -16 -30 -20 -38 M0 -30 C10 -34 15 -40 18 -48" stroke="${C.black}" stroke-width="1.6" fill="none"/>
${[[-14, -62, -35], [0, -70, 0], [14, -62, 35]].map(([dx, dy, r]) => `<g transform="translate(${dx} ${dy}) rotate(${r})"><path d="M0 8 C-6 2 -10 -8 -14 -16 C-8 -12 -4 -12 0 -18 C4 -12 8 -12 14 -16 C10 -8 6 2 0 8Z" fill="${C.red}" ${ink}/><path d="M0 0 L-3 -16 M0 0 L3 -16 M0 0 L0 -19" stroke="${C.ochre}" stroke-width="1.4"/></g>`).join('')}</g>`;
  const crocus = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
<path d="M0 0 C-1 -10 0 -18 0 -24" stroke="${C.green}" stroke-width="2" fill="none"/>
<path d="M-3 0 C-8 -10 -10 -20 -12 -30 M3 0 C8 -10 10 -20 12 -32" stroke="${C.green}" stroke-width="1.4" fill="none"/>
<path d="M0 -22 C-8 -26 -10 -38 -6 -46 C-2 -40 2 -40 6 -46 C10 -38 8 -26 0 -22Z" fill="${C.purple}" ${ink}/>
<path d="M0 -26 C-4 -36 -8 -44 -12 -50 M0 -26 C0 -38 0 -46 1 -54 M0 -26 C4 -36 8 -44 13 -50" stroke="${C.red}" stroke-width="2.2" fill="none"/></g>`;
  const leafy = (cx, cy, rx, ry, fill, n, seed) => {
    let out = ''; let a = seed || 1;
    for (let i = 0; i < n; i++) {
      a = (a * 9301 + 49297) % 233280; const r1 = a / 233280; a = (a * 9301 + 49297) % 233280; const r2 = a / 233280;
      const x = cx + (r1 - 0.5) * rx * 2, y = cy + (r2 - 0.5) * ry * 2, ang = r1 * 360;
      out += `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(0)})" d="M0 0 C3 -3 9 -3 12 0 C9 3 3 3 0 0Z" fill="${fill}" stroke="${C.black}" stroke-width="0.8"/>`;
    }
    return out;
  };
  const A = {};
  A.swallow = () => frame(`${rocks(120)}${lily(40, 132, 0.9)}${lily(200, 126, 0.8)}${swallow(70, 60, 1.6, -12)}${swallow(150, 44, 1.2, 18)}${swallow(118, 92, 1.0, -30)}`, { label: 'Swallows above lilies' });
  A.lily = () => frame(`${rocks(112, [C.blue, C.red, C.ochre])}${lily(60, 128, 1.15)}${lily(120, 118, 1.3)}${lily(185, 130, 1.05)}${swallow(150, 34, 0.9, 10)}`, { label: 'Red lilies on volcanic rocks' });
  A.crocus = () => frame(`${rocks(110, [C.ochre, C.grey, C.red])}${crocus(40, 128, 1.2)}${crocus(78, 112, 1)}${crocus(130, 126, 1.3)}${crocus(176, 108, 1)}${crocus(208, 130, 1.1)}
<path d="M150 34 C160 30 176 34 186 44 C194 52 196 64 190 70 C184 62 176 58 166 58" fill="none" ${ink}/><text x="120" y="30" font-family="Georgia,serif" font-size="10" fill="${C.black}" text-anchor="middle">autumn-flowering: saffron from the styles</text>`, { label: 'Crocuses among rocks' });
  A.olive = () => frame(`<path d="M30 130 C60 120 90 140 120 128 S190 120 210 132 L210 146 L30 146Z" fill="${C.ochre}" ${ink}/>
<path d="M112 136 C108 118 118 104 110 86 C104 74 112 62 122 56 C118 70 128 80 124 94 C120 110 128 124 126 136Z" fill="${C.brown}" ${ink}/>
<path d="M118 70 C96 60 74 62 58 72 M122 64 C140 52 164 50 184 58" stroke="${C.brown}" stroke-width="5" fill="none" stroke-linecap="round"/>
${leafy(120, 52, 80, 26, C.green, 90, 3)}${leafy(120, 52, 70, 22, C.grey, 40, 7)}
${[60, 92, 150, 176].map((x, i) => `<ellipse cx="${x}" cy="${66 + (i % 2) * 8}" rx="3.2" ry="4.2" fill="${C.black}"/>`).join('')}`, { label: 'Olive tree', band: C.blue });
  A.oak = () => frame(`<path d="M20 132 C80 124 160 140 220 128 L220 146 L20 146Z" fill="${C.ochre}" ${ink}/>
<path d="M114 138 C112 120 116 100 112 84 L128 84 C124 100 128 120 126 138Z" fill="${C.brown}" ${ink}/>
<path d="M60 80 C40 60 60 30 92 34 C100 16 140 14 152 32 C184 28 200 58 182 78 C170 96 80 98 60 80Z" fill="${C.green}" ${ink}/>
${[[84, 58], [118, 44], [150, 60], [100, 74], [138, 78]].map(([x, y]) => `<path d="M${x} ${y} c3 -6 9 -6 10 0 c4 -2 7 3 3 6 c3 4 -2 8 -6 5 c-3 4 -9 2 -8 -3 c-5 -1 -4 -8 1 -8Z" fill="${C.ochre}" opacity="0.45"/>`).join('')}
<text x="120" y="126" font-family="Georgia,serif" font-size="10" text-anchor="middle" fill="${C.black}">genus known from charcoal, species not</text>`, { label: 'Oak, species unknown', band: C.blue });
  A.barley = () => {
    let ears = '';
    for (let i = 0; i < 9; i++) {
      const x = 28 + i * 23, lean = (i % 3 - 1) * 6;
      ears += `<path d="M${x} 140 C${x + lean / 2} 110 ${x + lean} 80 ${x + lean} 56" stroke="${C.ochre}" stroke-width="2" fill="none"/>`;
      for (let k = 0; k < 7; k++) {
        const yy = 60 + k * 6, xx = x + lean;
        ears += `<path d="M${xx} ${yy} c-5 -2 -7 -6 -6 -10 c4 1 6 5 6 10Z M${xx} ${yy} c5 -2 7 -6 6 -10 c-4 1 -6 5 -6 10Z" fill="${C.ochre}" stroke="${C.black}" stroke-width="0.8"/><path d="M${xx - 5} ${yy - 9} l-6 -16 M${xx + 5} ${yy - 9} l6 -16" stroke="${C.brown}" stroke-width="0.8"/>`;
      }
    }
    return frame(ears, { label: 'Barley ears', band: C.blue });
  };
  A.lathyrus = () => frame(`${[50, 120, 190].map((x, i) => `<path d="M${x} 140 C${x - 10} 110 ${x + 10} 80 ${x} 40" stroke="${C.green}" stroke-width="2" fill="none"/>
<path d="M${x} 100 c-14 -2 -22 -10 -26 -20 c12 2 20 8 26 20Z M${x} 80 c14 -2 22 -10 26 -20 c-12 2 -20 8 -26 20Z" fill="${C.green}" stroke="${C.black}" stroke-width="1"/>
<path d="M${x} 60 c-6 -6 -14 -6 -16 -14 c8 0 14 4 16 14Z M${x} 60 c6 -6 14 -6 16 -14 c-8 0 -14 4 -16 14Z" fill="${i === 1 ? C.red : C.purple}" ${ink}/>
<path d="M${x + 6} 122 c10 -2 26 -2 34 6 c-10 6 -26 4 -34 -6Z" fill="${C.ochre}" ${ink}/>`).join('')}
<g transform="translate(150 136)">${[0, 1, 2, 3, 4].map(k => `<ellipse cx="${k * 12}" cy="0" rx="5" ry="4" fill="${C.ochre}" ${ink}/>`).join('')}</g>`, { label: 'Vetchling, Lathyrus', band: C.blue });
  A.pulse = () => frame(`<path d="M60 130 C60 90 90 70 120 70 C150 70 180 90 180 130Z" fill="${C.red}" ${ink}/><path d="M70 100 C100 92 140 92 170 100" stroke="${C.white}" stroke-width="3" fill="none"/>
${[0, 1, 2, 3, 4, 5, 6, 7].map(k => `<ellipse cx="${80 + k * 11}" cy="${66 - (k % 2) * 4}" rx="5" ry="3.6" fill="${k % 2 ? C.ochre : C.green}" ${ink}/>`).join('')}`, { label: 'Lentils and peas in a jar', band: C.blue });
  A.vine = () => {
    let g = '';
    for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) g += `<circle cx="${120 - r * 7 + c * 14}" cy="${60 + r * 13}" r="7" fill="${C.purple}" ${ink}/>`;
    return frame(`<path d="M30 40 C80 20 160 24 210 44" stroke="${C.brown}" stroke-width="5" fill="none"/><path d="M120 30 L120 52" stroke="${C.brown}" stroke-width="3"/>${g}
<path d="M160 40 c10 -14 30 -12 34 2 c8 -2 12 8 4 12 c6 8 -4 16 -12 10 c-6 8 -20 4 -18 -6 c-12 -2 -14 -16 -8 -18Z" fill="${C.green}" ${ink}/>
<path d="M60 38 c-10 -12 -28 -8 -30 4 c-8 0 -10 10 -2 12 c-4 8 6 14 12 8 c6 6 18 2 16 -6 c10 -4 10 -16 4 -18Z" fill="${C.green}" ${ink}/>`, { label: 'Grapes', band: C.blue });
  };
  const ground = `<path d="M30 132 C70 122 160 142 210 130 L210 146 L30 146Z" fill="${C.ochre}" ${ink}/>`;
  const trunk = d => `<path d="${d}" fill="${C.brown}" ${ink}/>`;
  A.fig = () => frame(`${ground}${trunk('M110 136 C108 112 96 96 78 84 L84 76 C100 86 112 92 116 102 C118 80 130 66 146 58 L152 66 C136 78 128 96 128 136Z')}
${[[66, 70], [96, 52], [132, 44], [166, 56], [180, 84], [104, 78], [146, 82]].map(([x, y], i) => `<path transform="translate(${x} ${y}) rotate(${(i * 47) % 50 - 25})" d="M0 16 C-6 12 -18 12 -18 4 C-12 2 -10 0 -16 -8 C-8 -12 -4 -6 -4 -6 C-6 -16 -2 -20 0 -20 C2 -20 6 -16 4 -6 C4 -6 8 -12 16 -8 C10 0 12 2 18 4 C18 12 6 12 0 16Z" fill="${C.green}" ${ink}/>`).join('')}
${[[84, 92], [122, 66], [158, 72]].map(([x, y]) => `<path d="M${x} ${y} c4 4 8 10 8 14 c0 6 -4 8 -8 8 c-4 0 -8 -2 -8 -8 c0 -4 4 -10 8 -14Z" fill="${C.purple}" ${ink}/>`).join('')}`, { label: 'Fig tree' });
  A.almond = () => frame(`${ground}${trunk('M112 136 C112 114 106 100 90 86 L96 80 C110 92 116 96 118 104 C122 88 134 72 152 64 L156 72 C140 82 128 100 128 136Z')}
${leafy(100, 70, 46, 24, C.green, 34, 11)}${leafy(150, 62, 40, 22, C.green, 30, 5)}
${[[70, 78], [104, 50], [140, 44], [172, 68], [126, 76]].map(([x, y]) => [0, 72, 144, 216, 288].map(a => `<ellipse cx="${x}" cy="${y - 6}" rx="4" ry="6" transform="rotate(${a} ${x} ${y})" fill="${C.white}" ${ink}/>`).join('') + `<circle cx="${x}" cy="${y}" r="2.6" fill="${C.red}"/>`).join('')}
${[[88, 96], [160, 90]].map(([x, y]) => `<path d="M${x} ${y} c8 2 10 12 4 18 c-10 0 -12 -12 -4 -18Z" fill="${C.ochre}" ${ink}/>`).join('')}`, { label: 'Almond: blossom and nuts' });
  A.tamarisk = () => frame(`${ground}${trunk('M114 138 C110 116 114 100 100 82 L106 80 C116 92 118 96 120 100 C122 84 130 72 142 62 L146 68 C134 80 126 100 126 138Z')}
${[[70, 60, -30], [92, 44, -10], [118, 36, 0], [146, 42, 14], [170, 60, 32], [82, 82, -44], [160, 86, 40]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})">${[-9, 0, 9].map(d => `<path d="M0 26 Q${d * 0.6} 8 ${d} -10" stroke="${C.green}" stroke-width="2.6" fill="none"/>${[0, 1, 2, 3, 4].map(k => `<circle cx="${d * (0.9 - k * 0.14)}" cy="${-10 + k * 6}" r="2.2" fill="${k < 3 ? C.red : C.green}" opacity="0.75"/>`).join('')}`).join('')}</g>`).join('')}`, { label: 'Tamarisk', band: C.blue });
  A.pine = () => frame(`${ground}${trunk('M113 138 C116 112 112 86 118 62 L126 62 C130 90 124 114 128 138Z')}
${[[120, 46, 52, 18], [86, 66, 36, 13], [158, 70, 38, 13], [100, 92, 26, 10]].map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${C.green}" ${ink}/>${[-2, -1, 0, 1, 2].map(k => `<path d="M${x + k * rx / 3} ${y + 4} l-5 -10 M${x + k * rx / 3} ${y + 4} l0 -12 M${x + k * rx / 3} ${y + 4} l5 -10" stroke="${C.black}" stroke-width="0.8"/>`).join('')}`).join('')}
${[[140, 84], [96, 108]].map(([x, y]) => `<path d="M${x} ${y} c8 4 9 14 0 22 c-9 -8 -8 -18 0 -22Z" fill="${C.brown}" ${ink}/><path d="M${x - 5} ${y + 7} h10 M${x - 5} ${y + 13} h10" stroke="${C.ochre}"/>`).join('')}`, { label: 'Pine, species unknown', band: C.blue });
  A.myrtle = () => frame(`<path d="M20 120 C70 100 160 100 220 70" stroke="${C.brown}" stroke-width="3" fill="none"/>
${Array.from({ length: 16 }, (_, k) => { const x = 30 + k * 12, y = 116 - k * 3 - (k * k) / 12; return `<path transform="translate(${x} ${y}) rotate(-60)" d="M0 0 C4 -4 14 -4 18 0 C14 4 4 4 0 0Z" fill="${C.green}" ${ink}/><path transform="translate(${x} ${y}) rotate(50)" d="M0 0 C4 -4 14 -4 18 0 C14 4 4 4 0 0Z" fill="${C.green}" ${ink}/>`; }).join('')}
${[[90, 86], [150, 72], [196, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${C.blue}" ${ink}/>`).join('')}`, { label: 'Myrtle branch' });
  A.reed = () => frame(`${rocks(126, [C.blue, C.ochre, C.red])}${Array.from({ length: 11 }, (_, k) => { const x = 20 + k * 20, h = 70 + (k % 3) * 18; return `<path d="M${x} 140 C${x - 4} ${140 - h / 2} ${x + 6} ${140 - h} ${x + 2} ${140 - h - 20}" stroke="${C.green}" stroke-width="2.4" fill="none"/><path d="M${x} ${120 - h / 3} c-12 -8 -18 -22 -18 -34 M${x + 2} ${110 - h / 2} c12 -8 18 -20 20 -32" stroke="${C.green}" stroke-width="1.6" fill="none"/><path d="M${x + 2} ${140 - h - 20} c-4 -6 -2 -14 4 -18 c2 6 2 12 -4 18Z" fill="${C.brown}" ${ink}/>`; }).join('')}`, { label: 'Reeds' });
  A.pomegranate = () => frame(`<path d="M120 50 C150 50 170 74 166 100 C162 126 140 138 120 138 C100 138 78 126 74 100 C70 74 90 50 120 50Z" fill="${C.red}" ${ink}/>
<path d="M108 52 L104 36 L114 44 L120 30 L126 44 L136 36 L132 52Z" fill="${C.red}" ${ink}/><path d="M92 84 C100 74 112 70 122 72" stroke="${C.white}" stroke-width="3" fill="none"/>
<path d="M60 60 c-18 -8 -30 4 -28 16 c14 2 24 -4 28 -16Z M180 60 c18 -8 30 4 28 16 c-14 2 -24 -4 -28 -16Z" fill="${C.green}" ${ink}/>`, { label: 'Pomegranate' });
  A.papyrus = () => frame(`<path d="M0 132 C40 120 80 140 120 130 S200 120 240 134 L240 146 L0 146Z" fill="${C.brown}" ${ink}/>
${[60, 120, 180].map(x => `<path d="M${x} 132 C${x} 100 ${x} 70 ${x} 54 M${x - 4} 132 C${x - 20} 104 ${x - 30} 80 ${x - 34} 66 M${x + 4} 132 C${x + 20} 104 ${x + 30} 80 ${x + 34} 66" stroke="${C.green}" stroke-width="2.4" fill="none"/>
${[[x, 54], [x - 34, 66], [x + 34, 66]].map(([a, b]) => `<path d="M${a} ${b} C${a - 16} ${b - 4} ${a - 20} ${b - 18} ${a - 14} ${b - 26} C${a - 6} ${b - 20} ${a + 6} ${b - 20} ${a + 14} ${b - 26} C${a + 20} ${b - 18} ${a + 16} ${b - 4} ${a} ${b}Z" fill="${C.ochre}" ${ink}/><path d="M${a} ${b} L${a - 10} ${b - 22} M${a} ${b} L${a} ${b - 24} M${a} ${b} L${a + 10} ${b - 22}" stroke="${C.red}" stroke-width="1.2"/>`).join('')}`).join('')}`, { label: 'Papyrus, an exotic motif', band: C.blue });
  const dolphin = (x, y, s, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">
<path d="M-40 0 C-30 -14 0 -20 26 -12 C36 -8 44 -4 50 -2 C44 2 36 4 28 6 C4 14 -24 12 -40 0Z" fill="${C.blue}" ${ink}/>
<path d="M-36 2 C-20 10 6 12 28 6" stroke="${C.ochre}" stroke-width="3" fill="none"/>
<path d="M-6 -16 C-2 -30 8 -34 14 -34 C10 -26 8 -20 8 -14Z" fill="${C.blue}" ${ink}/>
<path d="M-40 0 C-48 -10 -54 -12 -60 -10 C-56 -4 -54 0 -60 8 C-52 8 -46 6 -40 0Z" fill="${C.blue}" ${ink}/>
<path d="M2 6 C6 14 10 18 16 20 C14 14 12 10 12 6Z" fill="${C.blue}" ${ink}/><circle cx="34" cy="-6" r="1.8" fill="${C.black}"/></g>`;
  A.dolphin = () => frame(`<path d="M0 104 C30 96 50 112 80 104 S140 94 170 106 S220 98 240 104 L240 146 L0 146Z" fill="${C.blue}" opacity="0.35"/>
${dolphin(80, 70, 0.9, -14)}${dolphin(170, 96, 0.7, 12)}
${[[40, 40], [200, 34], [140, 30]].map(([x, y]) => `<path d="M${x - 10} ${y + 4} C${x - 6} ${y - 4} ${x - 2} ${y - 4} ${x} ${y} C${x + 2} ${y - 4} ${x + 6} ${y - 4} ${x + 10} ${y + 4}" stroke="${C.black}" stroke-width="1.6" fill="none"/>`).join('')}`, { label: 'Dolphins and seabirds', band: C.blue });
  A.monkey = () => frame(`${rocks(110, [C.red, C.ochre, C.grey])}
<path d="M88 88 C80 70 90 54 108 54 C126 54 140 66 140 82 C140 96 128 104 112 104 C100 104 92 98 88 88Z" fill="${C.blue}" ${ink}/>
<circle cx="146" cy="64" r="14" fill="${C.blue}" ${ink}/><path d="M150 66 C156 64 160 68 158 72 C154 74 150 72 150 66Z" fill="${C.ochre}" ${ink}/><circle cx="150" cy="60" r="1.8" fill="${C.black}"/>
<path d="M94 96 C84 108 80 120 86 128 M108 102 C110 114 106 124 100 132 M128 96 C140 104 150 112 160 112 M132 80 C150 84 164 90 178 82" stroke="${C.blue}" stroke-width="6" fill="none" stroke-linecap="round"/>
<path d="M88 86 C64 84 48 70 44 48 C42 38 48 32 54 34" stroke="${C.blue}" stroke-width="4" fill="none" stroke-linecap="round"/>
<text x="120" y="28" font-family="Georgia,serif" font-size="10" text-anchor="middle" fill="${C.black}">painted only: no monkeys lived on Thera</text>`, { label: 'Blue monkey climbing' });
  A.antelope = () => frame(`<path d="M70 70 C90 60 140 60 160 68 C170 72 172 84 166 92 C150 100 100 100 80 94 C70 90 66 78 70 70Z" fill="${C.white}" ${ink}/>
<path d="M160 68 C166 52 172 44 182 40 C190 40 192 48 186 54 C182 60 176 66 170 72" fill="${C.white}" ${ink}/><path d="M182 40 C178 26 170 16 160 10 M186 42 C188 28 186 18 180 10" stroke="${C.black}" stroke-width="2" fill="none"/>
<path d="M82 94 L76 136 M96 96 L96 138 M146 96 L150 138 M160 92 L170 134" stroke="${C.black}" stroke-width="2.4" fill="none"/>
<path d="M74 78 C60 76 54 70 52 62" stroke="${C.black}" stroke-width="2" fill="none"/><circle cx="184" cy="46" r="1.8" fill="${C.black}"/>
<text x="120" y="30" font-family="Georgia,serif" font-size="10" text-anchor="middle" fill="${C.black}">painted only: an exotic animal</text>`, { label: 'Antelope, drawn in outline', band: C.blue });
  A.goat = () => frame(`${rocks(124, [C.ochre, C.red, C.blue])}
<path d="M70 80 C90 68 140 68 160 76 C170 82 170 96 160 102 C140 108 96 108 80 102 C68 98 64 88 70 80Z" fill="${C.brown}" ${ink}/>
<path d="M158 78 C164 64 172 56 182 56 C190 58 190 68 184 74 C180 80 172 84 166 86" fill="${C.brown}" ${ink}/><path d="M178 56 C170 40 152 32 140 36" stroke="${C.black}" stroke-width="3" fill="none"/>
<path d="M186 72 C188 80 186 86 182 88" stroke="${C.black}" stroke-width="1.6" fill="none"/><circle cx="182" cy="62" r="1.8" fill="${C.black}"/>
<path d="M84 104 L80 130 M98 106 L100 132 M144 106 L148 132 M156 102 L164 128" stroke="${C.black}" stroke-width="3" fill="none"/>`, { label: 'Goat' });
  A.pig = () => frame(`<path d="M60 90 C60 66 90 56 120 56 C156 56 180 68 182 90 C184 110 160 120 120 120 C84 120 60 112 60 90Z" fill="${C.red}" ${ink}/>
<path d="M182 84 C190 84 196 88 196 94 C196 100 190 102 182 100" fill="${C.red}" ${ink}/><path d="M160 62 C164 50 172 46 176 50 C176 58 172 64 166 68Z" fill="${C.red}" ${ink}/>
<circle cx="170" cy="78" r="2" fill="${C.black}"/><path d="M60 86 C50 82 48 74 54 70" stroke="${C.black}" stroke-width="1.6" fill="none"/>
<path d="M80 116 L78 136 M100 120 L100 138 M146 120 L148 138 M164 114 L168 134" stroke="${C.black}" stroke-width="3" fill="none"/>`, { label: 'Pig', band: C.blue });
  A.bee = () => frame(`<path d="M70 120 C70 80 90 52 120 52 C150 52 170 80 170 120Z" fill="${C.ochre}" ${ink}/>${[70, 86, 102].map(y => `<path d="M${84 - (y - 70) / 6} ${y} C110 ${y - 4} 130 ${y - 4} ${156 + (y - 70) / 6} ${y}" stroke="${C.brown}" stroke-width="2" fill="none"/>`).join('')}
<ellipse cx="120" cy="120" rx="10" ry="6" fill="${C.black}"/>
${[[60, 50], [180, 44], [196, 90]].map(([x, y]) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="0" rx="8" ry="5" fill="${C.ochre}" ${ink}/><path d="M-3 -4 L-3 4 M2 -4 L2 4" stroke="${C.black}" stroke-width="1.6"/><ellipse cx="-2" cy="-8" rx="6" ry="4" fill="${C.white}" ${ink}/></g>`).join('')}`, { label: 'Bees and a jar' });
  A.fisherman = () => frame(`<path d="M110 40 C104 40 100 46 100 52 C100 60 106 64 112 64 C118 64 122 58 122 52 C122 44 118 40 110 40Z" fill="${C.red}" ${ink}/>
<path d="M104 66 C100 80 100 100 104 114 L120 114 C124 100 124 80 118 66Z" fill="${C.red}" ${ink}/><path d="M104 114 L98 140 M120 114 L126 140" stroke="${C.red}" stroke-width="7" stroke-linecap="round"/>
<path d="M104 74 C90 80 80 84 72 84 M118 74 C132 80 144 84 152 84" stroke="${C.red}" stroke-width="6" stroke-linecap="round" fill="none"/>
${[-1, 1].map(sd => [0, 1, 2, 3].map(k => `<path transform="translate(${112 + sd * 46} ${86 + k * 4}) rotate(${sd * (80 + k * 6)})" d="M0 0 C6 -6 22 -6 30 0 C22 6 6 6 0 0Z M30 0 l6 -5 l0 10Z" fill="${k % 2 ? C.blue : C.ochre}" ${ink}/>`).join('')).join('')}`, { label: 'Young fisherman with his catch' });
  A.murex = () => frame(`<path d="M80 110 C70 90 84 60 120 50 C150 44 170 60 168 84 C166 104 146 120 120 122 C104 122 88 120 80 110Z" fill="${C.ochre}" ${ink}/>
<path d="M168 84 C186 86 200 92 210 104 C196 102 184 100 170 98" fill="${C.ochre}" ${ink}/>${[[96, 58], [124, 46], [150, 52], [162, 70]].map(([x, y]) => `<path d="M${x} ${y} l-6 -14 l10 8Z" fill="${C.ochre}" ${ink}/>`).join('')}
<path d="M96 96 C110 84 130 80 150 86" stroke="${C.brown}" stroke-width="2" fill="none"/><path d="M40 136 C60 126 80 132 100 128" stroke="${C.purple}" stroke-width="8" stroke-linecap="round"/>`, { label: 'Murex shell and purple' });
  A.pumice = () => frame(`${Array.from({ length: 9 }, (_, k) => { const x = 40 + (k % 3) * 70 + (k * 13) % 20, y = 50 + Math.floor(k / 3) * 32; return `<path d="M${x} ${y} c10 -10 30 -8 34 4 c6 12 -6 22 -18 22 c-14 0 -24 -14 -16 -26Z" fill="${C.white}" ${ink}/><circle cx="${x + 12}" cy="${y + 4}" r="2" fill="${C.grey}"/><circle cx="${x + 22}" cy="${y + 10}" r="1.6" fill="${C.grey}"/><circle cx="${x + 8}" cy="${y + 12}" r="1.4" fill="${C.grey}"/>`; }).join('')}
<text x="120" y="142" font-family="Georgia,serif" font-size="10" text-anchor="middle" fill="${C.black}">frothed glass: it floats</text>`, { label: 'Pumice', band: C.grey });
  A.obsidian = () => frame(`${[0, 1, 2, 3].map(k => `<path transform="translate(${50 + k * 44} ${120}) rotate(${-14 + k * 4})" d="M0 0 C2 -30 6 -60 10 -78 C14 -60 18 -30 20 0 C14 4 6 4 0 0Z" fill="${C.black}" stroke="${C.grey}" stroke-width="1"/><path transform="translate(${50 + k * 44} ${120}) rotate(${-14 + k * 4})" d="M6 -10 C8 -36 9 -56 10 -70" stroke="${C.grey}" stroke-width="1" fill="none"/>`).join('')}
<text x="120" y="34" font-family="Georgia,serif" font-size="10" text-anchor="middle" fill="${C.black}">blades of volcanic glass, likely from Melos</text>`, { label: 'Obsidian blades', band: C.grey });
  A.copper = () => frame(`<path d="M70 70 C70 54 170 54 170 70 L160 110 C150 124 90 124 80 110Z" fill="${C.brown}" ${ink}/><path d="M74 70 C90 78 150 78 166 70" fill="${C.red}" ${ink}/>
<path d="M180 40 C188 54 190 70 186 90" stroke="${C.grey}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M40 130 C80 124 160 124 200 130" stroke="${C.ochre}" stroke-width="4"/>`, { label: 'Crucible with molten copper', band: C.grey });
  A.timber = () => frame(`${[0, 1, 2].map(k => `<g transform="translate(40 ${50 + k * 30})"><rect x="0" y="0" width="160" height="22" rx="11" fill="${[C.brown, C.red, C.ochre][k]}" ${ink}/><ellipse cx="160" cy="11" rx="8" ry="11" fill="${C.ochre}" ${ink}/><path d="M156 11 a4 6 0 1 0 8 0 a4 6 0 1 0 -8 0" stroke="${C.brown}" fill="none"/></g>`).join('')}
<text x="120" y="38" font-family="Georgia,serif" font-size="10" text-anchor="middle" fill="${C.black}">cedar, yew, beech: brought by sea</text>`, { label: 'Imported timber', band: C.grey });
  A.jug = () => frame(`<path d="M100 40 C96 52 92 60 84 70 C70 88 70 116 84 132 C96 142 144 142 156 132 C170 116 170 88 156 70 C148 60 144 52 140 40Z" fill="${C.ochre}" ${ink}/>
<path d="M100 40 C108 34 132 34 140 40" fill="none" ${ink}/><path d="M152 64 C176 58 184 82 160 96" stroke="${C.black}" stroke-width="5" fill="none"/>
<path d="M96 84 l6 -10 l6 10 M114 76 l0 12 M114 82 l8 0 M128 74 c6 0 6 10 0 10 c6 0 6 10 0 10 M142 76 l0 14 l8 0" stroke="${C.black}" stroke-width="1.8" fill="none"/>
<text x="120" y="152" font-family="Georgia,serif" font-size="8" text-anchor="middle" fill="${C.white}">signs drawn freely: not a copy, not a reading</text>`, { label: 'Jug with incised signs', band: C.grey });
  A.ship = () => frame(`<path d="M0 118 C40 112 80 124 120 116 S200 110 240 118 L240 146 L0 146Z" fill="${C.blue}" opacity="0.35"/>
<path d="M30 104 C60 116 170 118 206 102 C214 98 218 86 222 74 C214 82 208 88 200 92 C150 100 80 100 44 94 C38 92 34 86 30 78 C28 88 26 98 30 104Z" fill="${C.white}" ${ink}/>
<path d="M44 98 C90 106 160 106 200 96" stroke="${C.red}" stroke-width="3" fill="none"/>
<path d="M120 94 L120 30" stroke="${C.brown}" stroke-width="3"/><path d="M80 36 C100 30 140 30 160 36 L156 74 C136 70 104 70 84 74Z" fill="${C.white}" ${ink}/><path d="M80 36 L160 36" stroke="${C.brown}" stroke-width="3"/>
${Array.from({ length: 12 }, (_, k) => `<path d="M${62 + k * 10} 96 l-6 18" stroke="${C.black}" stroke-width="1.4"/>`).join('')}
<path d="M188 92 l0 -18 l14 0 l0 18" fill="${C.ochre}" ${ink}/>`, { label: 'Ship with sail and paddles', band: C.blue });
  A.volcano = () => frame(`<path d="M0 120 C60 112 180 112 240 120 L240 146 L0 146Z" fill="${C.blue}" opacity="0.4"/>
<path d="M70 120 C90 100 104 90 112 84 C118 80 124 80 130 84 C140 92 156 104 176 120Z" fill="${C.grey}" ${ink}/>
<path d="M120 82 C100 70 96 50 110 40 C106 26 126 16 138 26 C152 20 168 32 160 46 C174 56 162 74 146 70 C140 80 126 84 120 82Z" fill="${C.white}" ${ink}/>`, { label: 'Island and plume', band: C.grey });
  TH.art = id => (A[id] ? A[id]() : A.volcano());
  TH.artIds = Object.keys(A);
})();
