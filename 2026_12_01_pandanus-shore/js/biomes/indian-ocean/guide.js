/* ============================================================================
   js/biomes/indian-ocean/guide.js — Biome pack "Indian Ocean island":
   magnifier close-ups (leaf, bark/stem, fruit), English vocabulary hints,
   taste & touch tests and the fibre plants of every species.
   ============================================================================ */
window.PS = window.PS || {};
PS.BIOMES = PS.BIOMES || {};
PS.BIOMES['indian-ocean'] = PS.BIOMES['indian-ocean'] || {};
PS.BIOMES['indian-ocean'].locationLabel = 'Indian Ocean';

PS.BIOMES['indian-ocean'].guide = (function () {
  const { OL, P, rnd, seedOf, tr, PROF, leaf, heart, line, path, ell, circ, gloss, trunk, fissures, dotsOn, latex, thorn, cane, scales, soil, drop, H, T } = PS.guideKit;

  /* ---------- The close-ups: leaf, bark (or stem) and fruit (or crop) of every species ---------- */
  const PIX = {
    coconut: {
      leaf: () => { let s = path('M8 128 Q90 20 196 18', 'none', '#c9b77a', 4) + path('M8 128 Q90 20 196 18', 'none', OL, 0.8);
        for (let i = 1; i < 16; i++) { const t = i / 16, x = (1 - t) ** 2 * 8 + 2 * (1 - t) * t * 90 + t * t * 196, y = (1 - t) ** 2 * 128 + 2 * (1 - t) * t * 20 + t * t * 18;
          s += leaf({ x, y, L: 52 - t * 18, W: 6, a: 70 + t * 30, prof: 'linear', fill: '#5f9a3e', veins: 0 }) + leaf({ x, y, L: 52 - t * 18, W: 6, a: -150 + t * 40, prof: 'linear', fill: '#6aa648', veins: 0 }); }
        return s; },
      bark: () => { let s = trunk('#9a9182', 62, 138); for (let y = 6; y < 140; y += 13) s += path(`M62 ${y} Q100 ${y + 5} 138 ${y}`, 'none', '#5e574c', 2.2) + path(`M62 ${y + 3} Q100 ${y + 8} 138 ${y + 3}`, 'none', '#c2bbab', 1); return s; },
      fruit: () => ell(70, 72, 46, 52, '#7ca146') + gloss(56, 52, 12, 20) + path('M110 30 L184 30 L184 120 L110 120Z', '#d9c39a') +
        Array.from({ length: 26 }, (_, i) => path(`M${112 + (i % 13) * 5.6} ${i < 13 ? 32 : 76} q4 20 -1 42`, 'none', '#8a6238', 1.3)).join('') + circ(147, 75, 22, '#5a3d24') + circ(147, 75, 16, '#f4f1e6', '#5a3d24') + circ(140, 62, 2.5, '#2a2118') + circ(149, 60, 2.5, '#2a2118') + circ(144, 68, 2.5, '#2a2118')
    },
    banana: {
      leaf: () => { let s = leaf({ x: 4, y: 80, L: 192, W: 96, a: -8, prof: 'round', fill: '#5fa046', veins: 0, vein: '#e5efc4' });
        for (let i = 1; i < 26; i++) { const x = 4 + i * 7.2, yc = 80 - i * 7.2 * Math.tan(8 * Math.PI / 180); s += line(x, yc, x + 9, yc - 44, '#d6e8b2', 0.7) + line(x, yc, x + 9, yc + 44, '#d6e8b2', 0.7); }
        return s + line(70, 66, 82, 24, '#f7f3e6', 3) + line(130, 66, 146, 106, '#f7f3e6', 3); },
      bark: () => { let s = trunk('#6f9a4c', 50, 150); for (let i = 0; i < 5; i++) s += path(`M${50 + i * 20} 142 Q${62 + i * 20} 70 ${54 + i * 22} -2`, 'none', '#3f6a33', 1.6); return s + dotsOn(rnd(3), 14, '#5a3b2a', 3, 54, 146, 4, 136, 2.4) + dotsOn(rnd(4), 8, '#7a3b5a', 2.5, 54, 146); },
      fruit: () => { let s = line(100, 0, 100, 130, '#6b8a3a', 6); for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const y = 18 + r * 32, x = 100 + (k - 2.5) * 13; s += path(`M100 ${y} Q${x} ${y + 4} ${x + (k < 3 ? -8 : 8)} ${y - 24}`, 'none', OL, 9) + path(`M100 ${y} Q${x} ${y + 4} ${x + (k < 3 ? -8 : 8)} ${y - 24}`, 'none', '#ebd24b', 7); }
        return s + ell(100, 124, 10, 16, '#7a2f4a'); }
    },
    pineapple: {
      leaf: () => { let s = leaf({ x: 6, y: 90, L: 190, W: 30, a: -12, prof: 'sword', fill: '#5f8458', veins: 0, vein: '#9db494' });
        for (let i = 1; i < 18; i++) { const t = i / 18, w = PROF.sword(t) * 15; const p1 = tr(6, 90, -12 * Math.PI / 180, t * 190, -w), p2 = tr(6, 90, -12 * Math.PI / 180, t * 190, w); s += thorn(p1[0], p1[1], -110, 5, '#b5824a') + thorn(p2[0], p2[1], 70, 5, '#b5824a'); }
        return s + path('M20 96 L180 58', 'none', '#cfd9c8', 3, 'opacity=".6"'); },
      bark: () => { let s = soil; for (let i = 0; i < 9; i++) s += leaf({ x: 100, y: 96, L: 80, W: 13, a: -165 + i * 19, prof: 'sword', fill: i % 2 ? '#5f8458' : '#557a4c', veins: 0 }); return s + path('M96 96 L96 40 L104 40 L104 96Z', '#7d8f4a'); },
      fruit: () => { let s = ell(100, 88, 40, 48, '#e8b53a') + scales(100, 88, 40, 48, '#d99a2a', '#7a5a20', 7); for (let i = 0; i < 9; i++) s += leaf({ x: 100, y: 42, L: 38, W: 8, a: -160 + i * 17.5, prof: 'sword', fill: '#4f7d45', veins: 0 }); return s; }
    },
    papaya: {
      leaf: () => { let s = line(100, 138, 100, 84, '#9db86a', 4); for (let i = 0; i < 7; i++) s += leaf({ x: 100, y: 84, L: 62 - Math.abs(i - 3) * 6, W: 26, a: -180 + i * 30, prof: 'ovate', fill: '#4e9444', veins: 4, serr: 6, amp: 0.18 }); return s; },
      bark: () => { let s = trunk('#9aa58a', 60, 140); for (let i = 0; i < 4; i++) { const y = 14 + i * 34, x = 80 + (i % 2) * 34; s += path(`M${x - 12} ${y} L${x + 12} ${y} L${x} ${y + 15}Z`, '#cfd3b4', '#6c735b', 1.4) + circ(x - 4, y + 4, 1.4, '#6c735b') + circ(x + 4, y + 4, 1.4, '#6c735b'); } return s; },
      fruit: () => ell(62, 70, 34, 52, '#f08f38') + gloss(52, 46, 8, 16) + ell(140, 70, 34, 52, '#f6a14a') + ell(140, 70, 17, 36, '#e2762a') + dotsOn(rnd(9), 30, '#1d1a18', 2.6, 128, 152, 40, 100, 1)
    },
    rice: {
      leaf: () => { let s = leaf({ x: 4, y: 110, L: 196, W: 16, a: -22, prof: 'linear', fill: '#86a64a', veins: 0, vein: '#c9d78f' }); for (let k = -2; k <= 2; k++) s += line(30, 99 + k * 1.6, 180, 38 + k * 1.2, '#a9c06a', 0.5); return s + line(10, 140, 26, 96, '#a3b66a', 7) + path('M22 100 l-6 -8 l10 2 z', '#e8e2c2') + path('M24 104 q-8 -2 -9 -7', 'none', '#e8e2c2', 1.5); },
      bark: () => cane(70, 12, '#9fb466', '#7f9446', 40, 22) + cane(118, 10, '#9fb466', '#7f9446', 40, 40) + `<rect x="0" y="116" width="200" height="26" fill="#6d8fa8" opacity=".55"/>`,
      fruit: () => { let s = path('M70 4 Q120 20 132 120', 'none', '#b5a24a', 2.5); for (let i = 0; i < 16; i++) { const t = i / 16, x = 70 + 1.3 * t * 60 + (i % 2 ? -9 : 9), y = 8 + t * 108; s += ell(x, y, 4, 8, i % 3 ? '#d8bf62' : '#c9a94a', i % 2 ? 25 : -25) + line(x, y - 7, x, y + 7, '#9c8236', 0.6); } return s; }
    },
    sweet_potato: {
      leaf: () => heart({ x: 100, y: 64, s: 58, sx: 1.05, sy: 1, fill: '#5a9a48', vein: '#8a4a8a' }) + line(100, 22, 100, 2, '#7a4a6a', 3),
      bark: () => soil + path('M0 80 Q50 70 100 84 T200 76', 'none', '#7a3f6a', 5) + [30, 90, 150].map(x => path(`M${x} 80 q-4 8 -2 16 M${x} 80 q3 9 5 15`, 'none', '#d9c7a8', 1.2) + circ(x, 80, 3, '#7a3f6a')).join('') + latex(120, 82, 0.8),
      fruit: () => soil + ell(70, 110, 38, 17, '#b8553a', -12) + gloss(60, 104, 12, 4, -12) + ell(140, 112, 30, 14, '#a8463a', 15) + path('M150 70 l-10 -16 l20 0 z', '#d9c2ea') + circ(150, 58, 4, '#7a3f8c')
    },
    taro: {
      leaf: () => heart({ x: 100, y: 62, s: 64, sx: 0.95, sy: 1.25, fill: '#3f7d45', vein: '#a8cf8a', peltate: true }) + ell(70, 50, 4, 3, '#dff2ff', 0, '#9fc5dd', 0.6) + ell(120, 80, 5, 3.5, '#dff2ff', 0, '#9fc5dd', 0.6),
      bark: () => soil + [70, 100, 130].map((x, i) => path(`M${x} 96 Q${x + (i - 1) * 10} 50 ${x + (i - 1) * 30} -2`, 'none', OL, 12) + path(`M${x} 96 Q${x + (i - 1) * 10} 50 ${x + (i - 1) * 30} -2`, 'none', i === 1 ? '#7a5a8a' : '#5b8a4a', 10)).join('') + ell(100, 104, 26, 14, '#7a5a44'),
      fruit: () => soil + ell(100, 100, 44, 32, '#7a5a44') + [80, 92, 104, 116].map(y => path(`M62 ${y} Q100 ${y + 6} 138 ${y}`, 'none', '#4a3426', 1.4)).join('') + ell(168, 104, 22, 18, '#ece2ee') + dotsOn(rnd(5), 14, '#b49ac0', 1.4, 152, 184, 92, 116, 1)
    },
    cassava: {
      leaf: () => { let s = line(100, 140, 100, 90, '#a5463a', 3); for (let i = 0; i < 7; i++) s += leaf({ x: 100, y: 90, L: 70 - Math.abs(i - 3) * 9, W: 15, a: -180 + i * 30, prof: 'lance', fill: '#4f8a46', veins: 0, vein: '#e8c0b0' }); return s; },
      bark: () => trunk('#9a8366', 78, 122) + [14, 42, 70, 98, 126].map((y, i) => ell(i % 2 ? 112 : 88, y, 7, 5, '#c7b090', 0, '#5f4b36', 1.3)).join(''),
      fruit: () => soil + line(100, 92, 100, 40, '#8c7a64', 7) + [-1, -0.4, 0.4, 1].map(k => { const d = `M100 96 Q${P(100 + k * 30)} 104 ${P(100 + k * 62)} 136`; return path(d, 'none', OL, 15, 'stroke-linecap="round"') + path(d, 'none', '#9e7a56', 12, 'stroke-linecap="round"'); }).join('') + circ(170, 40, 20, '#f4efe0', '#7a5a3e', 4) + circ(170, 40, 3, '#d8cfb0', 'none')
    },
    breadfruit: {
      leaf: () => { let s = leaf({ x: 10, y: 74, L: 186, W: 34, a: 0, prof: 'ell', fill: '#2f6a35', vein: '#d9e6a8', veins: 0 }); for (let i = 0; i < 4; i++) { const x = 40 + i * 36; s += leaf({ x, y: 74, L: 52 - i * 4, W: 22, a: -62, prof: 'ell', fill: '#2f6a35', vein: '#d9e6a8', veins: 2 }) + leaf({ x, y: 74, L: 52 - i * 4, W: 22, a: 62, prof: 'ell', fill: '#2f6a35', vein: '#d9e6a8', veins: 2 }); } return s + line(10, 74, 192, 74, '#d9e6a8', 1.6); },
      bark: () => trunk('#8d8a7e') + latex(80, 30) + latex(118, 62, 1.2) + latex(92, 100) + dotsOn(rnd(11), 20, '#a8a597', 2, 58, 142, 4, 136, 1.6),
      fruit: () => circ(100, 70, 56, '#8fb53c') + scales(100, 70, 56, 56, '#a3c552', '#6b8a2a', 9) + gloss(80, 44, 14, 8)
    },
    winged_bean: {
      leaf: () => line(100, 140, 100, 78, '#5a8a3a', 2.5) + leaf({ x: 100, y: 78, L: 62, W: 40, a: -90, prof: 'ovate', fill: '#4d9150' }) + leaf({ x: 100, y: 84, L: 58, W: 36, a: -165, prof: 'ovate', fill: '#4d9150' }) + leaf({ x: 100, y: 84, L: 58, W: 36, a: -15, prof: 'ovate', fill: '#4d9150' }),
      bark: () => `<rect x="92" y="-2" width="16" height="144" fill="#c9b77a" stroke="${OL}"/>` + Array.from({ length: 6 }, (_, i) => path(`M88 ${8 + i * 24} Q100 ${2 + i * 24} 112 ${14 + i * 24}`, 'none', '#5a8a3a', 3.5)).join(''),
      fruit: () => `<rect x="20" y="60" width="160" height="20" rx="8" fill="#7cb04a" stroke="${OL}"/>` + [58, 82].map(y => path(`M20 ${y} ` + Array.from({ length: 16 }, (_, i) => `Q${25 + i * 10} ${y + (y < 70 ? -8 : 8)} ${30 + i * 10} ${y}`).join(' '), '#9fd06a', OL, 1)).join('') +
        `<g transform="translate(160 26)">${path('M0 -14 L5 -5 L14 0 L5 5 L0 14 L-5 5 L-14 0 L-5 -5Z', '#9fd06a')}${circ(0, 0, 4, '#e8f2c8')}</g>`
    },
    peanuts: {
      leaf: () => line(100, 140, 100, 40, '#6a8a3a', 2) + [[70, 50], [70, 100]].map(([y, L]) => leaf({ x: 100, y, L: 46, W: 28, a: -150, prof: 'obovate', fill: '#5c9646' }) + leaf({ x: 100, y, L: 46, W: 28, a: -30, prof: 'obovate', fill: '#5c9646' })).join(''),
      bark: () => soil + path('M0 84 Q60 74 120 82 T200 76', 'none', '#6a8a3a', 4) + Array.from({ length: 40 }, (_, i) => line(i * 5, 80 - Math.sin(i) * 2, i * 5 + 1, 74 - Math.sin(i) * 2, '#d9e2b0', 0.7)).join('') + path('M120 82 Q126 96 124 112', 'none', '#a3b06a', 2.2) + circ(124, 114, 3, '#c9a06a'),
      fruit: () => soil + path('M40 104 C40 84 80 84 92 98 C104 112 140 84 160 100 C176 114 150 132 128 122 C110 114 96 132 70 126 C48 122 40 116 40 104Z', '#d8b98a') + Array.from({ length: 9 }, (_, i) => line(52 + i * 12, 92, 58 + i * 12, 126, '#a58a5a', 0.8)).join('')
    },
    moringa: {
      leaf: () => { let s = line(10, 120, 190, 30, '#7a9a4a', 1.6); for (let i = 1; i < 6; i++) { const x = 10 + i * 30, y = 120 - i * 15; s += line(x, y, x + 6, y - 34, '#7a9a4a', 1) + line(x, y, x + 26, y + 14, '#7a9a4a', 1); for (let k = 1; k < 4; k++) s += ell(x + k * 1.6 - 7, y - k * 10, 5, 3.6, '#6aa848', 10, OL, 0.6) + ell(x + k * 1.6 + 7, y - k * 10, 5, 3.6, '#6aa848', -10, OL, 0.6) + ell(x + k * 7, y + k * 3.6 - 7, 5, 3.6, '#6aa848', 30, OL, 0.6); } return s; },
      bark: () => trunk('#c9c3b0') + fissures(rnd(21), '#9a9380', 9, 58, 142, 0.5) + dotsOn(rnd(22), 30, '#e5e0d0', 3, 58, 142),
      fruit: () => [70, 100, 130].map((x, i) => path(`M${x} 0 Q${x - 6 + i * 6} 70 ${x - 10 + i * 10} 138`, 'none', OL, 9) + path(`M${x} 0 Q${x - 6 + i * 6} 70 ${x - 10 + i * 10} 138`, 'none', '#7a9a3a', 7) + path(`M${x} 0 Q${x - 6 + i * 6} 70 ${x - 10 + i * 10} 138`, 'none', '#a9c36a', 1.2)).join('')
    },
    avocado: {
      leaf: () => line(6, 74, 30, 74, '#6b6a3a', 3) + leaf({ x: 28, y: 74, L: 166, W: 66, a: 0, prof: 'ell', fill: '#2f6a35', veins: 8, vein: '#b9d296' }) + gloss(100, 60, 40, 7, -4),
      bark: () => trunk('#7a6a58') + fissures(rnd(31), '#3f342a', 10),
      fruit: () => path('M50 30 C70 6 92 30 90 52 C120 80 104 132 70 132 C30 132 24 80 50 52 C44 44 44 36 50 30Z', '#4a5e2a') + gloss(56, 70, 8, 22, 10) + path('M140 30 C158 12 176 30 172 52 C196 80 186 132 156 132 C120 132 114 80 134 52 C130 44 132 36 140 30Z', '#e2e8a0') + circ(155, 92, 20, '#8a5a32') + gloss(148, 86, 6, 4)
    },
    guava: {
      leaf: () => leaf({ x: 10, y: 72, L: 180, W: 70, a: 0, prof: 'ell', fill: '#6a9a4a', veins: 12, vein: '#3d6a2e' }) + gloss(100, 58, 50, 6, 0),
      bark: () => trunk('#b06a3e') + Array.from({ length: 9 }, (_, i) => { const r = rnd(40 + i); return path(`M${60 + r() * 70} ${r() * 120} q${8 + r() * 14} ${-6 + r() * 10} ${20 + r() * 12} ${4 + r() * 8} q-12 ${8 + r() * 6} -26 ${-2}Z`, i % 2 ? '#9db08a' : '#c9cdb0', OL, 0.6); }).join(''),
      fruit: () => circ(64, 72, 44, '#c9d36a') + gloss(50, 52, 10, 14) + path('M64 116 l-6 8 l6 -3 l6 3 z', '#5e4a2a') + circ(146, 72, 44, '#c9d36a') + circ(146, 72, 36, '#ee9a9a') + dotsOn(rnd(44), 24, '#f6e8c8', 2.2, 126, 166, 52, 92, 1)
    },
    calamansi: {
      leaf: () => line(4, 74, 50, 74, '#4a7a3a', 2) + leaf({ x: 6, y: 74, L: 44, W: 18, a: 0, prof: 'obovate', fill: '#3c7d3e', veins: 0 }) + leaf({ x: 50, y: 74, L: 144, W: 64, a: 0, prof: 'ell', fill: '#2f6e36', veins: 6, vein: '#9ac27a' }) + dotsOn(rnd(51), 40, '#c9e6a0', 1.2, 70, 170, 54, 94, 1),
      bark: () => path('M0 90 Q100 70 200 60', 'none', OL, 13) + path('M0 90 Q100 70 200 60', 'none', '#5e8a3e', 10.5) + [30, 80, 130, 175].map((x, i) => thorn(x, 86 - x * 0.13, i % 2 ? -60 : -120, 20, '#7a8a4a') + leaf({ x, y: 84 - x * 0.13, L: 30, W: 12, a: i % 2 ? 40 : 140, fill: '#3c7d3e', veins: 0 })).join(''),
      fruit: () => [[60, 64, '#8fb83c'], [104, 82, '#e0a92e'], [146, 60, '#d99a2a']].map(([x, y, c]) => circ(x, y, 26, c) + dotsOn(rnd(x), 30, '#00000022', 1.1, x - 20, x + 20, y - 20, y + 20, 1) + gloss(x - 8, y - 9, 7, 4) + circ(x, y - 25, 2.5, '#4a5a2a')).join('')
    },
    mango: {
      leaf: () => line(4, 74, 20, 74, '#6b5a3a', 2.5) + leaf({ x: 18, y: 74, L: 178, W: 38, a: -2, prof: 'lance', fill: '#2e6a33', veins: 12, vein: '#b8d090' }) + leaf({ x: 30, y: 120, L: 120, W: 20, a: 6, prof: 'lance', fill: '#a8503a', veins: 6, vein: '#e0a080' }),
      bark: () => trunk('#4e4a44') + fissures(rnd(61), '#222', 14, 58, 142, 0.8) + path('M96 50 l8 0 l-2 16 l-4 0z', '#e8d9b0') + path('M100 66 q-5 10 0 18 q4 -6 0 -18Z', '#d9a33a', '#8a6a20', 0.8),
      fruit: () => path('M50 120 C14 110 20 40 66 26 C110 14 160 40 160 84 C160 124 96 132 50 120Z', '#e2a63a') + path('M66 26 C90 18 140 30 156 66 C130 50 100 40 66 26Z', '#d0603a', 'none') + line(66, 26, 70, 4, '#5b6b32', 3) + gloss(70, 60, 22, 8, -15)
    },
    passionfruit: {
      leaf: () => line(100, 140, 100, 92, '#5a8a3a', 2.5) + [-150, -90, -30].map(a => leaf({ x: 100, y: 92, L: 74, W: 34, a, prof: 'ovate', fill: '#3f8a46', serr: 22, amp: 0.05, veins: 4 })).join('') + path('M100 100 q30 6 34 24 q4 12 -8 12 q-8 -2 -4 -10 q6 -6 10 4', 'none', '#6a9a3a', 1.6),
      bark: () => path('M100 142 Q90 70 104 -2', 'none', OL, 9) + path('M100 142 Q90 70 104 -2', 'none', '#5a8a3a', 7) + [30, 70, 110].map(y => path(`M96 ${y} q24 -4 30 10 q4 10 -6 12 q-8 0 -6 -8 q4 -6 10 0`, 'none', '#7aa04a', 1.8)).join(''),
      fruit: () => circ(70, 72, 46, '#5a2a5a') + Array.from({ length: 7 }, (_, i) => path(`M${44 + i * 8} ${50 + (i % 3) * 14} q6 4 12 0`, 'none', '#3a1a3a', 1)).join('') + gloss(54, 50, 10, 6) + circ(150, 72, 42, '#5a2a5a') + circ(150, 72, 34, '#f0c53a') + dotsOn(rnd(71), 26, '#1d1a18', 2.4, 128, 172, 50, 94, 1)
    },
    jackfruit: {
      leaf: () => line(4, 74, 24, 74, '#5b5a3a', 2.5) + leaf({ x: 22, y: 74, L: 170, W: 74, a: 0, prof: 'obovate', fill: '#2a5e30', veins: 7, vein: '#9dbb80' }) + gloss(110, 58, 40, 6, 0),
      bark: () => trunk('#7d7a6e') + fissures(rnd(81), '#4e4a40', 6, 58, 142, 0.5) + latex(86, 24) + path('M140 60 L176 64 L176 140 L136 140Z', '#8aa83c') + scales(160, 100, 20, 40, '#a3bf4a', '#5a6a20', 6) + latex(120, 96, 1.1),
      fruit: () => ell(100, 74, 84, 54, '#9ab53c') + Array.from({ length: 140 }, (_, i) => { const r = rnd(900 + i), a = r() * 6.28, d = Math.sqrt(r()) * 0.92, x = 100 + Math.cos(a) * 84 * d, y = 74 + Math.sin(a) * 54 * d; return `<path d="M${P(x)} ${P(y - 3)} l3 1.5 l0 3 l-3 1.5 l-3 -1.5 l0 -3z" fill="#b2c95a" stroke="#5a6a20" stroke-width=".6"/>`; }).join('')
    },
    starfruit: {
      leaf: () => { let s = line(6, 100, 194, 40, '#6a7a3a', 1.6); for (let i = 1; i < 5; i++) { const x = 6 + i * 40, y = 100 - i * 13; s += leaf({ x, y, L: 36, W: 20, a: -110, fill: '#3f7d45', veins: 2 }) + leaf({ x, y, L: 36, W: 20, a: 50, fill: '#3f7d45', veins: 2 }); } return s + leaf({ x: 190, y: 42, L: 10, W: 1, veins: 0 }); },
      bark: () => trunk('#8f8a7c') + dotsOn(rnd(91), 16, '#a7a294', 2.4),
      fruit: () => path('M20 72 C20 40 60 30 100 34 C140 30 180 40 180 72 C180 104 140 114 100 110 C60 114 20 104 20 72Z', '#e8c53a') + [46, 60, 84, 98].map(y => path(`M24 ${72 + (y - 72) * 0.4} Q100 ${y} 176 ${72 + (y - 72) * 0.4}`, 'none', '#a88a1a', 1.2)).join('') + gloss(80, 50, 40, 6, 0) +
        `<g transform="translate(160 24)">${path('M0 -16 L5 -5 L15 -5 L7 3 L10 14 L0 7 L-10 14 L-7 3 L-15 -5 L-5 -5Z', '#f2da6a')}</g>`
    },
    soursop: {
      leaf: () => line(4, 74, 22, 74, '#5b5a3a', 2.5) + leaf({ x: 20, y: 74, L: 172, W: 64, a: 0, prof: 'obovate', fill: '#2f6a36', veins: 8, vein: '#a3c48a' }) + gloss(110, 60, 40, 5, 0),
      bark: () => trunk('#857565') + dotsOn(rnd(101), 40, '#c9bda8', 1.8),
      fruit: () => path('M40 50 C40 10 100 8 120 30 C150 60 140 130 90 132 C50 132 40 90 40 50Z', '#4f7a3a') + Array.from({ length: 32 }, (_, i) => { const r = rnd(200 + i), x = 50 + r() * 80, y = 22 + r() * 100; return path(`M${P(x)} ${P(y)} q4 -2 6 -8`, 'none', '#2d4a24', 2.2, 'stroke-linecap="round"'); }).join('') +
        ell(165, 80, 28, 40, '#f4f1e6') + dotsOn(rnd(102), 7, '#1d1a18', 3, 150, 180, 56, 104, 0.7)
    },
    dragonfruit: {
      leaf: () => { let s = path('M10 60 Q100 52 190 60 L190 84 Q100 92 10 84Z', '#5c9a54') + path('M10 72 Q100 72 190 72', 'none', '#3f7a3a', 2); for (let i = 0; i < 7; i++) { const x = 22 + i * 26; s += circ(x, 58 - Math.sin(i) * 1, 3, '#d9d0b0', OL, 0.6) + line(x, 55, x - 3, 47, OL, 0.8) + line(x, 55, x + 3, 47, OL, 0.8) + circ(x + 13, 86, 3, '#d9d0b0', OL, 0.6) + line(x + 13, 89, x + 10, 97, OL, 0.8); } return s; },
      bark: () => path('M60 -2 Q66 30 58 60 Q66 90 60 142 L140 142 Q134 90 142 60 Q134 30 140 -2Z', '#5c9a54') + line(100, -2, 100, 142, '#3f7a3a', 3) + [20, 60, 100].map(y => path(`M60 ${y} q-14 4 -24 18 M60 ${y + 4} q-10 10 -12 22`, 'none', '#a58a5a', 1.6)).join(''),
      fruit: () => ell(80, 78, 46, 54, '#d0306a') + [[-1, -30], [1, -26], [-1, 0], [1, 6], [-1, 30], [1, 30]].map(([sd, dy]) => path(`M${80 + sd * 20} ${78 + dy} q${sd * 24} -6 ${sd * 30} -22 q${-sd * 8} 14 ${-sd * 30} 22Z`, '#d0306a', OL, 1) + path(`M${80 + sd * 44} ${56 + dy} l${sd * 6} -6`, 'none', '#7ab04a', 3)).join('') +
        ell(160, 78, 30, 40, '#fbf6f2') + dotsOn(rnd(111), 40, '#1d1a18', 1.1, 138, 182, 46, 110, 1)
    },
    rambutan: {
      leaf: () => line(6, 100, 194, 50, '#6a6a3a', 1.6) + [1, 2, 3].map(i => leaf({ x: 6 + i * 48, y: 100 - i * 13, L: 54, W: 26, a: -120, fill: '#2f6a36', veins: 3 }) + leaf({ x: 6 + i * 48, y: 100 - i * 13, L: 54, W: 26, a: 40, fill: '#2f6a36', veins: 3 })).join(''),
      bark: () => trunk('#7e6e5e') + dotsOn(rnd(121), 22, '#9a8a7a', 2.4),
      fruit: () => [[60, 70], [130, 80]].map(([x, y], j) => ell(x, y, 34, 40, j ? '#f4f1ea' : '#c8283a') + (j ? circ(x, y + 6, 14, '#8a6a4a') : Array.from({ length: 46 }, (_, i) => { const a = i / 46 * 6.28, x0 = x + Math.cos(a) * 33, y0 = y + Math.sin(a) * 39; return path(`M${P(x0)} ${P(y0)} q${P(Math.cos(a) * 10)} ${P(Math.sin(a) * 6)} ${P(Math.cos(a + 0.6) * 14)} ${P(Math.sin(a + 0.6) * 14)}`, 'none', i % 3 ? '#d8b03a' : '#c8283a', 2, 'stroke-linecap="round"'); }).join(''))).join('')
    },
    lemongrass: {
      leaf: () => [0, 1, 2].map(i => leaf({ x: 6, y: 120 - i * 10, L: 196, W: 13, a: -24 + i * 6, prof: 'linear', fill: ['#7fae6c', '#8fbc7a', '#76a464'][i], veins: 0, vein: '#cfe3c0' })).join(''),
      bark: () => soil + [-2, -1, 0, 1, 2].map(k => path(`M${100 + k * 10} 98 L${100 + k * 16} 0`, 'none', OL, 12) + path(`M${100 + k * 10} 98 L${100 + k * 16} 0`, 'none', k % 2 ? '#d8d2b0' : '#c9b0b8', 10)).join(''),
      fruit: () => soil + [-1, 0, 1].map(k => `<rect x="${86 + k * 16}" y="20" width="14" height="76" rx="6" fill="#e2dcbc" stroke="${OL}"/>`).join('') + ell(100, 98, 28, 6, '#b9a590')
    },
    chili: {
      leaf: () => line(6, 74, 30, 74, '#5a7a3a', 2) + leaf({ x: 28, y: 74, L: 160, W: 64, a: 0, prof: 'ovate', fill: '#488a43', veins: 6 }) + gloss(96, 62, 36, 5, 0),
      bark: () => path('M100 142 L100 70 L60 10 M100 70 L146 6', 'none', OL, 12) + path('M100 142 L100 70 L60 10 M100 70 L146 6', 'none', '#5e8a3e', 9.5) + line(97, 140, 97, 74, '#7a6a3a', 3),
      fruit: () => [[60, -10], [100, 0], [140, 12]].map(([x, a]) => `<g transform="rotate(${a} ${x} 70)">${path(`M${x - 8} 40 C${x - 12} 80 ${x - 4} 110 ${x} 122 C${x + 4} 110 ${x + 12} 80 ${x + 8} 40Z`, '#d8282a')}${gloss(x - 3, 70, 2, 16, 0)}${path(`M${x - 9} 40 q9 -8 18 0`, '#4a7a2a')}${line(x, 34, x, 20, '#4a7a2a', 2.5)}</g>`).join('')
    },
    aloe: {
      leaf: () => { let s = leaf({ x: 6, y: 96, L: 192, W: 44, a: -14, prof: 'sword', fill: '#6f9e7c', veins: 0, vein: '#8fb89a' }); for (let i = 1; i < 14; i++) { const t = i / 14, w = PROF.sword(t) * 22; const p1 = tr(6, 96, -14 * Math.PI / 180, t * 192, -w), p2 = tr(6, 96, -14 * Math.PI / 180, t * 192, w); s += thorn(p1[0], p1[1], -110, 4, '#e8e6c8') + thorn(p2[0], p2[1], 70, 4, '#e8e6c8'); } return s + dotsOn(rnd(131), 18, '#d8e8d8', 2.2, 30, 150, 64, 92, 1.6); },
      bark: () => ell(100, 70, 80, 38, '#6f9e7c') + ell(100, 70, 72, 31, '#d9c35a', 0, 'none') + ell(100, 70, 66, 26, '#e6f2e6', 0, '#b8d0b8', 1) + gloss(80, 62, 26, 6, 0),
      fruit: () => line(100, 140, 100, 30, '#7a8a5a', 3) + Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i % 2 ? 30 : -30} ${100} ${30 + i * 7})">${ell(100 + (i % 2 ? 10 : -10), 30 + i * 7, 4, 11, '#f2c03a')}</g>`).join('')
    },
    ginger: {
      leaf: () => line(100, 140, 100, 0, '#6d9a4a', 3) + Array.from({ length: 8 }, (_, i) => leaf({ x: 100, y: 130 - i * 16, L: 78, W: 18, a: i % 2 ? -18 : -162, prof: 'lance', fill: '#5c9a4a', veins: 0 })).join(''),
      bark: () => soil + [80, 100, 120].map(x => `<rect x="${x - 6}" y="0" width="12" height="96" fill="#7aa04a" stroke="${OL}"/>` + [20, 50, 80].map(y => line(x - 6, y, x + 6, y - 8, '#4a7a2a', 1)).join('')).join(''),
      fruit: () => soil + path('M30 110 C30 90 60 92 70 100 C76 80 100 80 104 98 C116 86 140 90 140 104 C160 100 176 112 166 124 C150 136 120 126 104 130 C80 136 40 132 30 110Z', '#d8b46c') + [60, 92, 128].map(x => path(`M${x - 6} 106 q6 4 12 0`, 'none', '#9a7a3a', 1.2)).join('') + ell(176, 64, 16, 14, '#f2d870')
    },
    marigold: {
      leaf: () => { let s = line(6, 74, 194, 74, '#5a8a3a', 1.6); for (let i = 1; i < 8; i++) s += leaf({ x: 6 + i * 23, y: 74, L: 34, W: 9, a: -68, prof: 'lance', fill: '#4a8a41', veins: 0, serr: 8, amp: 0.25 }) + leaf({ x: 6 + i * 23, y: 74, L: 34, W: 9, a: 68, prof: 'lance', fill: '#4a8a41', veins: 0, serr: 8, amp: 0.25 }); return s + dotsOn(rnd(141), 20, '#2a4a20', 0.9, 20, 180, 50, 98, 1); },
      bark: () => path('M100 142 L100 60 L70 0 M100 60 L140 0', 'none', OL, 9) + path('M100 142 L100 60 L70 0 M100 60 L140 0', 'none', '#5a8a3a', 7) + [96, 100, 104].map(x => line(x, 140, x, 64, '#3f6a2a', 0.8)).join(''),
      fruit: () => { let s = ''; for (let r = 4; r >= 0; r--) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28 + r * 0.3; s += ell(100 + Math.cos(a) * r * 11, 70 + Math.sin(a) * r * 11, 13 - r, 9 - r * 0.6, r % 2 ? '#f5a224' : '#f2c62e', a * 57, '#b26a10', 0.8); } return s; }
    },
    bamboo: {
      leaf: () => line(0, 80, 200, 60, '#8aa04a', 2) + [30, 80, 130].map((x, i) => leaf({ x, y: 77 - i * 5, L: 70, W: 16, a: i % 2 ? 30 : -30, prof: 'lance', fill: '#6da34d', veins: 0 })).join('') + Array.from({ length: 12 }, (_, i) => line(40 + i * 4, 68 + (i % 2), 92 + i * 2, 50, '#a6d474', 0.4)).join(''),
      bark: () => cane(100, 52, '#8fbf4a', '#6a9a3a', 44, 30) + `<path d="M128 30 L150 34 L146 74 L128 72Z" fill="#c9a66b" stroke="${OL}"/>` + dotsOn(rnd(151), 26, '#3a2a1a', 0.8, 130, 146, 36, 72, 2.5),
      fruit: () => soil + path('M80 96 L92 20 L108 20 L120 96Z', '#d8c88a') + [36, 54, 72, 88].map(y => path(`M${82 + (96 - y) * 0.15} ${y} L${118 - (96 - y) * 0.15} ${y - 6}`, 'none', '#8a6a3a', 1.4)).join('') + path('M92 20 L100 4 L108 20Z', '#a6b45a')
    },
    sisal: {
      leaf: () => line(100, 140, 100, 104, '#6b8a3a', 3) + heart({ x: 100, y: 62, s: 56, sx: 1.15, sy: 1.05, fill: '#4f8a4a', vein: '#c9dca8' }),
      bark: () => trunk('#7a6a52') + fissures(rnd(161), '#4a3e30', 5, 58, 142, 0.5) + path('M82 10 L118 10 L114 92 L86 92Z', '#efe3c2') + Array.from({ length: 9 }, (_, i) => line(86 + i * 3.5, 12, 88 + i * 3, 90, '#c9b48a', 0.9)).join('') +
        path('M86 92 Q70 112 60 140 M94 92 Q86 118 82 140 M104 92 Q110 120 118 140 M112 92 Q132 110 146 136', 'none', '#e8d9b0', 2.6),
      fruit: () => circ(70, 70, 46, '#f2d02e') + [0, 1, 2, 3, 4].map(i => path(`M70 70 L${P(70 + Math.cos(i * 1.257) * 46)} ${P(70 + Math.sin(i * 1.257) * 46)}`, 'none', '#d9b02a', 1)).join('') + circ(70, 70, 15, '#7a1f2a') + line(70, 70, 70, 52, '#f6e8a0', 3) +
        circ(156, 70, 34, '#e8742a') + circ(156, 70, 11, '#6a1a22')
    },
    sugarcane: {
      leaf: () => leaf({ x: 4, y: 116, L: 196, W: 22, a: -24, prof: 'linear', fill: '#76a84c', veins: 0, vein: '#f2f2e0' }),
      bark: () => cane(100, 46, '#c9b85a', '#8a7a3a', 38, 14) + [14, 52, 90, 128].map((y, i) => ell(i % 2 ? 114 : 86, y - 9, 4, 6, '#8a7a3a', 0, OL, 0.8) + dotsOn(rnd(170 + i), 8, '#6a5a2a', 0.9, 78, 122, y + 3, y + 7, 1)).join('') + `<rect x="77" y="-2" width="46" height="144" fill="#d8e4f0" opacity=".25"/>`,
      fruit: () => `<rect x="20" y="50" width="160" height="44" rx="6" fill="#f4f0dc" stroke="${OL}"/>` + Array.from({ length: 16 }, (_, i) => line(24 + i * 10, 54, 28 + i * 10, 90, '#d8d0a8', 1)).join('') + path('M20 50 L180 50 L180 56 L20 56Z', '#c9b85a') + path('M20 88 L180 88 L180 94 L20 94Z', '#c9b85a') + drop(100, 100)
    },
    fan_palm: {
      leaf: () => { let s = ''; for (let i = 0; i < 26; i++) { const a = (-200 + i * 9) * Math.PI / 180; s += path(`M100 112 L${P(100 + Math.cos(a) * 92)} ${P(112 + Math.sin(a) * 92)} L${P(100 + Math.cos(a + 0.16) * 92)} ${P(112 + Math.sin(a + 0.16) * 92)}Z`, i % 2 ? '#3f7f3a' : '#4f9446', OL, 0.6); } return s + line(100, 112, 100, 142, '#6a6a3a', 5) + [118, 126, 134].map(y => thorn(98, y, 200, 6, '#3a2a1a') + thorn(102, y + 3, -20, 6, '#3a2a1a')).join(''); },
      bark: () => { let s = trunk('#6e6a60', 70, 130); for (let y = 4; y < 140; y += 7) s += path(`M70 ${y} Q100 ${y + 3} 130 ${y}`, 'none', '#4a463e', 1.4); return s; },
      fruit: () => path('M10 10 Q100 40 190 30', 'none', '#7a5a3a', 2.5) + Array.from({ length: 22 }, (_, i) => { const x = 20 + i * 8, y = 30 + (i % 4) * 22 + Math.sin(i) * 6; return line(x, 22 + i * 0.4, x, y - 6, '#7a5a3a', 0.8) + circ(x, y, 6, ['#c8283a', '#5a1a2a', '#2a1c1c', '#8a2a3a'][i % 4]); }).join('')
    },
    pandanus: {
      leaf: () => { let s = leaf({ x: 4, y: 100, L: 194, W: 22, a: -16, prof: 'sword', fill: '#4f8a4a', veins: 0, vein: '#9fc08a' }); for (let i = 1; i < 20; i++) { const t = i / 20, w = PROF.sword(t) * 11, A = -16 * Math.PI / 180; const p1 = tr(4, 100, A, t * 194, -w), p2 = tr(4, 100, A, t * 194, w), p3 = tr(4, 100, A, t * 194, 0); s += thorn(p1[0], p1[1], -100, 4, '#e8e0b0') + thorn(p2[0], p2[1], 80, 4, '#e8e0b0') + (i % 2 ? thorn(p3[0], p3[1], -40, 3, '#e8e0b0') : ''); } return s; },
      bark: () => soil + path('M90 -2 L84 80 M110 -2 L114 80', 'none', 'none') + `<rect x="86" y="-2" width="28" height="84" fill="#8a7a62" stroke="${OL}"/>` + [[-60, 0], [-34, 0], [-10, 0], [12, 0], [36, 0], [60, 0]].map(([dx]) => path(`M${100 + dx * 0.2} 60 Q${100 + dx * 0.6} 80 ${100 + dx} 110`, 'none', OL, 7) + path(`M${100 + dx * 0.2} 60 Q${100 + dx * 0.6} 80 ${100 + dx} 110`, 'none', '#9a8a70', 5)).join('') + [10, 30, 50, 70].map(y => line(86, y, 114, y + 2, '#6a5a44', 1.2)).join(''),
      fruit: () => { let s = circ(100, 74, 56, '#c9a23a'); for (let r = 0; r < 4; r++) for (let k = 0; k < 6 + r * 3; k++) { const a = k / (6 + r * 3) * 6.28 + r * 0.3, d = r * 15; const x = 100 + Math.cos(a) * d, y = 74 + Math.sin(a) * d * 0.95; s += path(`M${P(x)} ${P(y - 8)} L${P(x + 7)} ${P(y - 3)} L${P(x + 5)} ${P(y + 7)} L${P(x - 5)} ${P(y + 7)} L${P(x - 7)} ${P(y - 3)}Z`, r > 1 ? '#e8862a' : '#d9a03a', '#7a4a10', 0.9); } return s + line(100, 18, 100, 0, '#6a6a3a', 5); }
    },
    tropical_almond: {
      leaf: () => line(6, 74, 24, 74, '#6a5a3a', 3) + leaf({ x: 22, y: 74, L: 170, W: 90, a: 0, prof: 'obovate', fill: '#3f7f3a', veins: 8 }) + leaf({ x: 120, y: 120, L: 70, W: 36, a: -10, prof: 'obovate', fill: '#c8402a', veins: 4, vein: '#f0b0a0' }),
      bark: () => trunk('#7a7064') + fissures(rnd(301), '#4a443a', 8, 58, 142, 0.6) + path('M100 40 L196 30 M100 40 L4 34', 'none', OL, 9) + path('M100 40 L196 30 M100 40 L4 34', 'none', '#7a7064', 7),
      fruit: () => ell(64, 74, 30, 46, '#9ab83c') + path('M64 28 Q80 74 64 120', 'none', '#6a8a2a', 2) + gloss(54, 58, 6, 14) + ell(142, 74, 30, 46, '#d8c090') + ell(142, 74, 18, 32, '#a88a5a') + ell(142, 74, 7, 18, '#f6f0e0')
    },
    noni: {
      leaf: () => line(6, 74, 22, 74, '#5a6a3a', 2.5) + leaf({ x: 20, y: 74, L: 174, W: 84, a: 0, prof: 'ell', fill: '#2a6a32', veins: 9, vein: '#a8cc8a' }) + gloss(104, 58, 44, 6, 0),
      bark: () => trunk('#8a8070', 70, 130) + dotsOn(rnd(311), 16, '#a89e8a', 2.2, 72, 128),
      fruit: () => { let s = ell(70, 72, 32, 48, '#9ab84a') + ell(140, 72, 32, 48, '#e8e2b0'); [[70, '#7a9a3a'], [140, '#c8c290']].forEach(([cx, c]) => { for (let i = 0; i < 26; i++) { const r = rnd(cx * 10 + i)(), a = i * 2.4, d = Math.sqrt(i / 26) * 26; s += ell(cx + Math.cos(a) * d, 72 + Math.sin(a) * d * 1.5, 4, 3.5, 'none', 0, c, 1.2) + circ(cx + Math.cos(a) * d, 72 + Math.sin(a) * d * 1.5, 1, '#4a3a20', 'none'); } }); return s; }
    },
    takamaka: {
      leaf: () => { let s = line(6, 74, 22, 74, '#6a5a3a', 2.5) + leaf({ x: 20, y: 74, L: 170, W: 76, a: 0, prof: 'ell', fill: '#2a6a32', veins: 0 }); for (let i = 0; i < 40; i++) { const x = 30 + i * 4; s += line(x, 74, x + 6, 74 - Math.sin(Math.PI * (x - 20) / 170) * 34, '#9cc08a', 0.5) + line(x, 74, x + 6, 74 + Math.sin(Math.PI * (x - 20) / 170) * 34, '#9cc08a', 0.5); } return s + gloss(100, 56, 50, 6, 0); },
      bark: () => trunk('#5e5448') + fissures(rnd(321), '#2e2a24', 16, 58, 142, 0.8) + path('M96 60 q-3 14 1 22 q5 -6 2 -22Z', '#e8c040', '#9a7a10', 0.8) + path('M118 92 q-3 10 1 16 q4 -5 2 -16Z', '#e8c040', '#9a7a10', 0.8),
      fruit: () => circ(66, 72, 36, '#7aa83a') + gloss(54, 58, 10, 7) + circ(144, 72, 36, '#d8c890') + circ(144, 72, 26, '#b89a60') + circ(144, 72, 16, '#f0e2a8')
    },
    beach_glory: {
      leaf: () => line(100, 140, 100, 96, '#7a3f5a', 3) + path('M100 96 C40 100 20 40 60 20 C80 10 96 30 100 46 C104 30 120 10 140 20 C180 40 160 100 100 96Z', '#4f9a48') + line(100, 96, 100, 46, '#cfe3a8', 1.6) + [[-1, 60], [1, 60], [-1, 76], [1, 76]].map(([sd, y]) => line(100, y + 10, 100 + sd * 46, y - 20, '#cfe3a8', 0.9)).join(''),
      bark: () => `<rect x="0" y="80" width="200" height="62" fill="#e8d7a6"/>` + path('M0 96 Q60 84 120 98 T200 88', 'none', '#7a3f5a', 5) + latex(84, 92, 0.8) + [40, 110, 170].map(x => path(`M${x} 94 q-4 10 -2 20 M${x} 94 q3 9 6 17`, 'none', '#d9c7a8', 1.2)).join(''),
      fruit: () => path('M100 120 L70 40 Q100 20 130 40Z', '#d860a8') + ell(100, 40, 32, 12, '#e478b8') + ell(100, 42, 10, 5, '#6a2a5a') + Array.from({ length: 5 }, (_, i) => line(100, 118, 72 + i * 14, 42, '#b04888', 0.8)).join('')
    },
    scaevola: {
      leaf: () => [[-40, 0], [-15, 4], [10, -2], [35, 3], [60, -4]].map(([a, d], i) => leaf({ x: 100, y: 120, L: 100 - i * 4, W: 40, a: -90 + a, prof: 'obovate', fill: '#86b86a', veins: 3, vein: '#cfe6b8' })).join('') + `<rect x="94" y="118" width="12" height="24" fill="#c9c5a0" stroke="${OL}"/>`,
      bark: () => `<rect x="80" y="-2" width="40" height="144" fill="#b8b49a" stroke="${OL}"/>` + [20, 60, 100].map(y => ell(100, y, 8, 5, '#d8d4b8')).join('') + circ(100, 120, 12, '#f0ecd8', '#8a866a', 1),
      fruit: () => { let s = ''; for (let k = 0; k < 5; k++) { const a = (-160 + k * 35) * Math.PI / 180; s += ell(60 + Math.cos(a) * 26, 80 + Math.sin(a) * 26, 9, 22, '#fbfaf3', a * 57 + 90); } return s + circ(60, 80, 6, '#e8e0a0') + circ(140, 74, 18, '#f6f4ee') + circ(166, 90, 14, '#f6f4ee') + gloss(134, 68, 5, 3); }
    },
    cerbera: {
      leaf: () => { let s = ''; for (let k = 0; k < 8; k++) s += leaf({ x: 100, y: 120, L: 104, W: 26, a: -165 + k * 21, prof: 'lance', fill: '#2e6a33', veins: 8, vein: '#b8d8a0' }); return s + circ(100, 120, 7, '#6a5a3a') + latex(100, 124, 1); },
      bark: () => trunk('#8a8478') + dotsOn(rnd(331), 20, '#a8a294', 2) + latex(86, 40, 1.4) + latex(112, 80, 1.2) + latex(96, 100) ,
      fruit: () => ell(60, 78, 32, 44, '#6f9a3a') + gloss(50, 60, 8, 14) + ell(140, 78, 32, 44, '#4a1f3a') + ell(140, 78, 22, 32, '#c8b088') + ell(140, 78, 12, 20, '#f2ecd8') + line(60, 34, 62, 14, '#5b6b32', 3) + line(140, 34, 142, 14, '#5b6b32', 3)
    },
    jatropha: {
      leaf: () => line(100, 140, 100, 106, '#7a8a5a', 3) + heart({ x: 100, y: 62, s: 58, sx: 1.05, sy: 0.95, fill: '#4f8f46', vein: '#cfe3a8' }) + path('M44 70 l16 -6 M156 70 l-16 -6 M70 108 l8 -12 M130 108 l-8 -12', 'none', '#f7f3e6', 3),
      bark: () => trunk('#9aa58e', 70, 130) + latex(96, 50, 1.2).replace('#fbfaf3', '#eef4f0') + dotsOn(rnd(341), 12, '#b8c0aa', 2, 72, 128),
      fruit: () => ell(60, 76, 34, 40, '#e8c83a') + path('M60 36 L60 116', 'none', '#b89a20', 1.2) + gloss(48, 60, 8, 12) + [[124, 60], [156, 60], [140, 96]].map(([x, y]) => ell(x, y, 13, 19, '#1e1a18') + gloss(x - 4, y - 7, 3, 5)).join('')
    },
    alocasia: {
      leaf: () => line(104, 140, 100, 112, '#5b8a4a', 5) + heart({ x: 100, y: 64, s: 66, sx: 0.9, sy: 1.15, a: 180, fill: '#3f8a45', vein: '#cfe6b8' }) + circ(100, 112, 4, '#cfe6b8'),
      bark: () => `<rect x="70" y="-2" width="60" height="144" fill="#9a8a6a" stroke="${OL}"/>` + [10, 34, 58, 82, 106, 130].map(y => path(`M70 ${y} Q100 ${y + 10} 130 ${y}`, 'none', '#6a5a3a', 2)).join('') + `<rect x="70" y="-2" width="10" height="144" fill="#000" opacity=".12"/>`,
      fruit: () => soil + `<rect x="74" y="20" width="52" height="80" rx="8" fill="#9a8a6a" stroke="${OL}"/>` + [36, 56, 76].map(y => path(`M74 ${y} Q100 ${y + 8} 126 ${y}`, 'none', '#6a5a3a', 1.6)).join('') + ell(160, 60, 18, 14, '#f2ecd8')
    },
    gloriosa: {
      leaf: () => leaf({ x: 10, y: 90, L: 150, W: 32, a: -12, prof: 'lance', fill: '#5a9a48', veins: 0 }) + path('M156 58 q22 -10 26 6 q2 14 -10 12 q-8 -2 -4 -10', 'none', '#6aa04a', 2.4),
      bark: () => path('M100 142 Q86 70 104 -2', 'none', OL, 6) + path('M100 142 Q86 70 104 -2', 'none', '#6a9a48', 4) + [20, 60, 100].map((y, i) => leaf({ x: 96, y, L: 60, W: 12, a: i % 2 ? -20 : -160, prof: 'lance', fill: '#5a9a48', veins: 0 }) + path(`M${i % 2 ? 152 : 40} ${y - 20} q${i % 2 ? 10 : -10} -8 ${i % 2 ? 14 : -14} 4`, 'none', '#6aa04a', 1.6)).join(''),
      fruit: () => { let s = ''; for (let k = 0; k < 6; k++) { const a = (k * 60 - 90) * Math.PI / 180, x = 60 + Math.cos(a) * 34, y = 70 + Math.sin(a) * 34; s += path(`M60 70 Q${P(60 + Math.cos(a) * 20)} ${P(40 + Math.sin(a) * 20)} ${P(x)} ${P(y - 26)}`, 'none', '#e8402a', 9) + path(`M60 70 Q${P(60 + Math.cos(a) * 20)} ${P(40 + Math.sin(a) * 20)} ${P(x)} ${P(y - 26)}`, 'none', '#f2c02e', 3); } return s + soil.replace('y="92"', 'y="100"') + path('M130 104 L150 132 L170 104', 'none', OL, 13) + path('M130 104 L150 132 L170 104', 'none', '#f2ecd8', 10); }
    },
    abrus: {
      leaf: () => { let s = line(6, 74, 194, 74, '#6a8a3a', 1.4); for (let i = 0; i < 12; i++) { const x = 14 + i * 15; s += ell(x, 66, 6, 8, '#6aa84a', 0, OL, 0.7) + ell(x, 82, 6, 8, '#6aa84a', 0, OL, 0.7); } return s; },
      bark: () => path('M60 142 Q120 100 80 60 T120 -2', 'none', OL, 5) + path('M60 142 Q120 100 80 60 T120 -2', 'none', '#7a8a4a', 3) + path('M140 142 Q80 100 120 60 T80 -2', 'none', OL, 5) + path('M140 142 Q80 100 120 60 T80 -2', 'none', '#7a8a4a', 3),
      fruit: () => path('M30 90 Q60 40 110 52 Q70 66 30 90Z', '#c9a87a') + [[56, 70], [74, 64], [92, 58]].map(([x, y]) => ell(x, y, 7, 5.5, '#d8282a') + circ(x - 4, y, 2.6, '#111')).join('') + [[140, 76], [168, 90], [150, 110]].map(([x, y]) => ell(x, y, 13, 10, '#d8282a') + ell(x - 8, y, 5, 6, '#111') + gloss(x + 3, y - 4, 4, 2)).join('')
    },
    thespesia: {
      leaf: () => line(100, 140, 100, 104, '#6b8a3a', 3) + heart({ x: 100, y: 62, s: 56, sx: 1.0, sy: 1.12, fill: '#2f7a3a', vein: '#c9dca8' }) + gloss(84, 40, 22, 6, -10),
      bark: () => trunk('#7a6a52') + fissures(rnd(361), '#4a3e30', 6, 58, 142, 0.5) + path('M84 20 L116 20 L112 96 L88 96Z', '#efe3c2') + Array.from({ length: 8 }, (_, i) => line(88 + i * 3.5, 22, 90 + i * 3, 94, '#c9b48a', 0.9)).join(''),
      fruit: () => circ(60, 72, 34, '#f2d02e') + circ(60, 72, 11, '#7a1f2a') + ell(146, 76, 30, 22, '#6a7a3a') + [0, 1, 2, 3, 4].map(i => line(146, 76, 146 + Math.cos(i * 1.257) * 28, 76 + Math.sin(i * 1.257) * 20, '#4a5a2a', 1)).join('') + path('M126 58 l8 -14 l12 10 l10 -12 l8 14', '#8a9a4a', OL, 1)
    },
    mangrove: {
      leaf: () => line(100, 140, 100, 112, '#6b7a3a', 3) + leaf({ x: 100, y: 112, L: 92, W: 44, a: -90, prof: 'ovate', fill: '#2f6a34', vein: '#bcd8a0', veins: 7 }) + line(100, 20, 100, 12, '#2a3a20', 1.6) + gloss(88, 60, 16, 5, -80) + [[70, 80], [128, 74], [96, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#3a2a1a" stroke="none"/>`).join(''),
      bark: () => `<rect width="200" height="140" fill="#6f6250"/>` + [30, 70, 110, 150, 185].map((x, i) => path(`M${x} -2 C${x + 8} 50 ${x - 30 + i * 6} 90 ${x - 40 + i * 9} 142`, 'none', '#4a3a2a', 9 - (i % 2) * 2)).join('') + path('M0 118 Q60 110 120 120 T200 116 V140 H0Z', '#5a4a38') + path('M0 112 Q60 106 120 114 T200 110', 'none', '#8ab8c8', 1.4),
      fruit: () => [0, 1, 2].map(i => line(60 + i * 40, 4, 60 + i * 40, 22, '#6b5a3a', 1.6) + ell(60 + i * 40, 28, 9, 9, '#8a6a3a') + path(`M${55 + i * 40} 34 Q${58 + i * 40} 90 ${60 + i * 40} 132 Q${63 + i * 40} 90 ${65 + i * 40} 34Z`, ['#5f7a34', '#6f8a3a', '#55702e'][i])).join('')
    }
  };

  const LENS = {
    coconut: {
      leaf: H('One giant feather-like <b>frond</b>, 4–6 m long: about two hundred narrow <b>leaflets</b> hang from a stiff, curving <b>rachis</b>.', ['frond', 'a large divided leaf of a palm or fern'], ['leaflet', 'one small blade of a divided leaf'], ['rachis', 'the main stalk running through a compound leaf']),
      bark: H('A slender grey <b>trunk</b> that never branches. Every ring is a <b>leaf scar</b>, left where an old frond fell; the base is <b>swollen</b>.', ['trunk', 'the main stem of a tree or palm'], ['leaf scar', 'the mark left where a leaf fell off'], ['swollen', 'wider than normal, bulging']),
      fruit: H('Under the smooth skin lies a thick, stringy <b>husk</b> of <b>coir</b>, and inside it a hard shell with three "eyes". <b>Coir can be twisted into rope.</b>', ['husk', 'the dry, fibrous outer layer of a fruit or seed'], ['coir', 'the tough fibre of coconut husks, used for rope and mats'], ['shell', 'the hard outer case of a nut'])
    },
    banana: {
      leaf: H('A huge paddle-shaped <b>blade</b> with a thick <b>midrib</b>. Fine <b>parallel veins</b> run sideways to the edge, so the wind tears it into strips.', ['blade', 'the flat, wide part of a leaf'], ['midrib', 'the thick central vein of a leaf'], ['parallel veins', 'veins that run side by side without branching']),
      bark: H('No wood at all: the "trunk" is a <b>pseudostem</b> of tightly rolled leaf <b>sheaths</b>, soft and juicy, <b>blotched</b> brown or purple.', ['pseudostem', 'a false stem made of leaf bases'], ['sheath', 'the base of a leaf wrapped around a stem'], ['blotched', 'marked with irregular spots of colour']),
      fruit: H('Fruits curve upwards in <b>hands</b> along a hanging stalk; at its end dangles a purple <b>bud</b> (the "bell").', ['hand', 'one cluster of bananas in a bunch'], ['bunch', 'all the hands on one stalk'], ['bud', 'an unopened flower'])
    },
    pineapple: {
      leaf: H('A stiff, <b>channelled</b> leaf, silvery underneath; both edges are armed with tiny hooked <b>spines</b>.', ['channelled', 'curved like a gutter'], ['spine', 'a sharp, hard point'], ['silvery', 'shining pale grey'])
      ,
      bark: H('Hardly any stem: the leaves stand in a tight <b>rosette</b> straight from the ground, and one fruit <b>stalk</b> rises from its centre.', ['rosette', 'leaves arranged in a circle at one level'], ['stalk', 'a thin stem that holds a flower or fruit']),
      fruit: H('A <b>compound fruit</b>: up to two hundred little berries fused together, each one a six-sided "eye", topped by a leafy <b>crown</b>.', ['compound fruit', 'one fruit formed from many flowers'], ['fused', 'joined together into one'], ['crown', 'the tuft of leaves on top'])
    },
    papaya: {
      leaf: H('A very large leaf, <b>deeply cut</b> into seven or more <b>lobes</b>, on a long hollow <b>leaf stalk</b>.', ['lobe', 'a rounded part of a divided leaf'], ['deeply cut', 'divided almost to the middle'], ['leaf stalk', 'the stalk joining a leaf to the stem (petiole)']),
      bark: H('A soft, <b>hollow</b>, <b>unbranched</b> stem, grey-green and printed with big triangular <b>leaf scars</b>.', ['hollow', 'empty inside'], ['unbranched', 'growing as one stem, without side branches'], ['leaf scar', 'the mark left where a leaf fell off']),
      fruit: H('Melon-like <b>berries</b> hang tight against the stem; cut one open and a <b>cavity</b> full of black, peppery <b>seeds</b> appears.', ['berry', 'a fleshy fruit with seeds inside'], ['cavity', 'an empty space inside something'], ['seed', 'the part of a plant that grows into a new plant'])
    },
    rice: {
      leaf: H('A long, flat grass <b>blade</b> with rough edges. Where it meets the stem there is a papery collar, the <b>ligule</b>, and two tiny hairy "ears".', ['blade', 'the flat, narrow part of a grass leaf'], ['ligule', 'a thin collar where a grass leaf meets the stem'], ['rough', 'not smooth to touch']),
      bark: H('Thin, hollow stems, called <b>culms</b>, with solid joints (<b>nodes</b>), standing with their feet in water.', ['culm', 'the hollow stem of a grass'], ['node', 'a joint on a stem where leaves grow'], ['flooded', 'covered with water']),
      fruit: H('A drooping <b>panicle</b> of grains; each grain is wrapped in a hard, ribbed, golden <b>hull</b>.', ['panicle', 'a loose, branching cluster of flowers or grains'], ['grain', 'a small hard seed of a cereal'], ['hull', 'the dry outer covering of a seed'])
    },
    sweet_potato: {
      leaf: H('A <b>heart-shaped</b> leaf on a long stalk; the <b>veins</b> are often tinged with purple.', ['heart-shaped', 'wide and rounded at the base, pointed at the tip (cordate)'], ['vein', 'a thin line that carries water in a leaf'], ['tinged', 'slightly coloured']),
      bark: H('A <b>trailing</b> stem that creeps along the ground and puts down roots at every <b>node</b>; a cut drips milky <b>sap</b>.', ['trailing', 'growing along the ground'], ['node', 'a point on a stem where leaves and roots start'], ['sap', 'the liquid inside a plant']),
      fruit: H('The crop hides underground: swollen <b>storage roots</b> with smooth red or orange skin. The pale flowers look like small <b>morning glories</b>.', ['storage root', 'a thick root full of starch'], ['tuber', 'a swollen underground part that stores food'], ['starch', 'the white carbohydrate in roots and grain'])
    },
    taro: {
      leaf: H('A giant "elephant ear". The stalk joins the blade <b>inside</b> it, not at the edge: the leaf is <b>peltate</b>. Water rolls off in <b>beads</b>.', ['peltate', 'with the stalk attached to the middle of the blade'], ['water-repellent', 'not letting water soak in'], ['bead', 'a small round drop']),
      bark: H('No woody stem: thick, <b>spongy</b> leaf stalks rise straight from a <b>corm</b> at ground level.', ['spongy', 'soft and full of air spaces'], ['corm', 'a short, swollen underground stem'], ['upright', 'standing straight up']),
      fruit: H('The crop is the <b>corm</b>: brown, <b>ringed</b> and hairy outside, white or lilac and <b>speckled</b> inside.', ['corm', 'a short, swollen underground stem'], ['ringed', 'marked with circles'], ['speckled', 'covered with tiny spots'])
    },
    cassava: {
      leaf: H('A <b>palmate</b> leaf split almost to the base into five to seven narrow <b>lobes</b>, held on a long red <b>petiole</b>.', ['palmate', 'shaped like an open hand'], ['lobe', 'a part of a divided leaf'], ['petiole', 'the stalk of a leaf']),
      bark: H('A slender <b>woody</b> stem, <b>knobbly</b> with old leaf scars, light brown to grey.', ['woody', 'hard like wood'], ['knobbly', 'covered with small hard lumps'], ['scar', 'a mark left by an old wound or leaf']),
      fruit: H('Long <b>tapering</b> roots under the soil, with a thin brown <b>peel</b> and a thick white layer of starch beneath.', ['tapering', 'getting thinner towards one end'], ['peel', 'the outer skin of a root or fruit'], ['tuberous root', 'a root swollen with stored food'])
    },
    breadfruit: {
      leaf: H('A huge, <b>glossy</b>, dark leaf cut deeply into finger-like <b>lobes</b>; the pale veins stand out.', ['glossy', 'shiny and smooth'], ['lobe', 'a part of a divided leaf'], ['incised', 'cut deeply']),
      bark: H('A smooth grey trunk; any scratch <b>weeps</b> sticky white <b>latex</b>.', ['latex', 'milky sap of some plants'], ['to weep', 'to let liquid out slowly'], ['sticky', 'that sticks to your fingers']),
      fruit: H('A round green fruit the size of a football, its skin a <b>mosaic</b> of small many-sided <b>bumps</b>.', ['mosaic', 'a pattern of many small pieces'], ['bump', 'a small raised area'], ['starchy', 'full of starch'])
    },
    winged_bean: {
      leaf: H('Each leaf has three broad, pointed <b>leaflets</b>: it is <b>trifoliate</b>, like a big bean leaf.', ['trifoliate', 'having three leaflets'], ['leaflet', 'one part of a divided leaf'], ['pointed', 'ending in a sharp tip']),
      bark: H('A thin green stem that <b>twines</b> round a <b>support</b>; it has no tendrils.', ['to twine', 'to wind around something'], ['support', 'a pole or plant that holds something up'], ['climber', 'a plant that grows upwards on others']),
      fruit: H('Long green <b>pods</b> with four <b>frilly</b> wings; cut across, a pod looks like a square star.', ['pod', 'a long seed case of beans and peas'], ['frilly', 'with wavy, decorated edges'], ['wing', 'a thin flat extension'])
    },
    peanuts: {
      leaf: H('Four oval <b>leaflets</b> in two <b>pairs</b>; at night they <b>fold</b> together.', ['leaflet', 'one part of a divided leaf'], ['pair', 'two things that belong together'], ['to fold', 'to close by bending']),
      bark: H('Low, <b>hairy</b>, <b>sprawling</b> stems. After flowering a stalk, the <b>peg</b>, bends down and pushes into the soil.', ['hairy', 'covered with small hairs'], ['sprawling', 'spreading out untidily'], ['peg', 'the stalk that pushes a peanut pod into the soil']),
      fruit: H('Under the soil ripen <b>netted</b> pods with a <b>waist</b>, each holding two or three nuts.', ['netted', 'marked with a net-like pattern'], ['waist', 'a narrow part in the middle'], ['shell', 'the hard outer case'])
    },
    moringa: {
      leaf: H('A <b>feathery</b> leaf divided three times (<b>tripinnate</b>) into many tiny round leaflets.', ['feathery', 'light and finely divided like a feather'], ['tripinnate', 'divided into leaflets three times over'], ['leaflet', 'one small part of a divided leaf']),
      bark: H('Pale grey, soft, <b>corky</b> bark; the wood is light and <b>brittle</b>.', ['corky', 'light and springy like cork'], ['brittle', 'easy to break'], ['bark', 'the outer skin of a tree']),
      fruit: H('Long hanging <b>pods</b> with three <b>ribs</b>; they split open to free <b>winged</b> seeds.', ['pod', 'a long seed case'], ['rib', 'a raised line along something'], ['winged seed', 'a seed with thin flaps that help it fly'])
    },
    avocado: {
      leaf: H('A large, <b>leathery</b>, <b>elliptic</b> leaf, glossy dark above and paler below.', ['leathery', 'thick and tough like leather'], ['elliptic', 'oval, widest in the middle'], ['underside', 'the lower surface']),
      bark: H('Grey-brown bark with shallow <b>fissures</b>, slightly <b>rough</b>.', ['fissure', 'a long narrow crack'], ['rough', 'uneven, not smooth'], ['shallow', 'not deep']),
      fruit: H('A pear-shaped <b>berry</b>: green to almost black skin, <b>buttery</b> pale flesh and one big round <b>stone</b>.', ['buttery', 'soft and creamy like butter'], ['stone', 'a large hard seed (also: pit)'], ['flesh', 'the soft part of a fruit'])
    },
    guava: {
      leaf: H('An oblong leaf with deep, straight, <b>sunken</b> side veins; soft and <b>downy</b> underneath, <b>aromatic</b> when crushed.', ['sunken', 'lower than the surface around'], ['downy', 'covered with very soft hair'], ['aromatic', 'with a strong pleasant smell']),
      bark: H('Smooth <b>copper</b>-brown bark that <b>peels</b> off in thin <b>flakes</b>, leaving green-grey patches.', ['copper', 'reddish-brown, like the metal'], ['to peel', 'to come off in thin layers'], ['flake', 'a small thin piece']),
      fruit: H('A round fruit with a dry <b>crown</b> (the old flower) at the end; the pink flesh is full of small hard <b>seeds</b>.', ['crown', 'here: the dry remains of the flower'], ['pulp', 'the soft inside of a fruit'], ['seed', 'a part that grows into a new plant'])
    },
    calamansi: {
      leaf: H('A small, dark, glossy leaf on a narrow <b>winged</b> stalk. Hold it to the light: tiny clear <b>oil glands</b> shine through. It smells of <b>citrus</b>.', ['winged', 'with thin flat edges'], ['oil gland', 'a tiny pocket of scented oil'], ['citrus', 'the lemon and orange family']),
      bark: H('Green young <b>twigs</b> armed with sharp, straight <b>thorns</b> beside the leaves.', ['twig', 'a small thin branch'], ['thorn', 'a sharp pointed part of a stem'], ['armed', 'carrying weapons (here: thorns)']),
      fruit: H('Tiny round citrus fruits, green turning orange, with a thin, fragrant <b>rind</b> dotted with oil.', ['rind', 'the thick skin of citrus fruit'], ['segment', 'one part inside an orange'], ['fragrant', 'with a sweet strong smell'])
    },
    mango: {
      leaf: H('A long, narrow, <b>leathery</b> leaf. New leaves hang <b>limp</b> and are copper-red: a <b>flush</b> of young growth.', ['lance-shaped', 'long and narrow with a pointed tip (lanceolate)'], ['limp', 'soft and hanging down'], ['flush', 'a burst of new leaves']),
      bark: H('Dark grey, rough bark. A cut oozes <b>resin</b> that smells of <b>turpentine</b>.', ['resin', 'a thick sticky liquid from trees that hardens'], ['to ooze', 'to flow out slowly'], ['turpentine', 'a strong-smelling oil from pine resin']),
      fruit: H('Kidney-shaped fruits on long stalks, green to red, with one flat, hairy <b>stone</b> inside. It is a <b>drupe</b>.', ['drupe', 'a fleshy fruit with one hard stone'], ['stone', 'the hard seed case'], ['kidney-shaped', 'curved like a bean'])
    },
    passionfruit: {
      leaf: H('A glossy leaf split into three <b>lobes</b> with finely <b>toothed</b> edges; a coiled <b>tendril</b> grows beside it.', ['toothed', 'with small sharp points along the edge'], ['tendril', 'a thin curling stem that grabs a support'], ['lobe', 'a part of a divided leaf']),
      bark: H('A green, round <b>climbing</b> stem; its <b>coiled</b> tendrils <b>grip</b> any support.', ['to climb', 'to grow upwards on something'], ['coiled', 'wound in circles like a spring'], ['to grip', 'to hold tightly']),
      fruit: H('A round purple fruit whose hard skin turns <b>wrinkled</b> when ripe; inside, juicy yellow <b>pulp</b> around black seeds.', ['wrinkled', 'with many small folds'], ['pulp', 'the soft wet inside of a fruit'], ['ripe', 'ready to eat'])
    },
    jackfruit: {
      leaf: H('A dark, glossy, <b>leathery</b> oval leaf; young shoots sometimes have <b>lobed</b> leaves.', ['leathery', 'tough like leather'], ['lobed', 'divided into rounded parts'], ['oval', 'egg-shaped']),
      bark: H('Grey bark that bleeds white <b>latex</b> when scratched. The fruits grow straight out of the trunk: <b>cauliflory</b>.', ['latex', 'milky sap'], ['cauliflory', 'flowers and fruits growing on the trunk'], ['to bleed', 'here: to let sap run out']),
      fruit: H('An <b>enormous</b> oblong fruit, up to 40 kg, covered in blunt six-sided <b>knobs</b>.', ['enormous', 'very, very big'], ['knob', 'a small rounded lump'], ['blunt', 'not sharp'])
    },
    starfruit: {
      leaf: H('A <b>pinnate</b> leaf with smooth oval leaflets; they <b>droop</b> and fold at night or when shaken.', ['pinnate', 'with leaflets on both sides of a stalk'], ['to droop', 'to hang down'], ['to shake', 'to move quickly from side to side']),
      bark: H('Smooth grey bark on a small, bushy, <b>low-branched</b> tree.', ['bushy', 'thick with many branches'], ['low-branched', 'branching close to the ground'], ['smooth', 'even, with no lumps']),
      fruit: H('A <b>waxy</b> yellow fruit with five sharp <b>ribs</b>: every <b>slice</b> is a star.', ['waxy', 'shiny like candle wax'], ['rib', 'a raised edge along a fruit'], ['slice', 'a thin flat piece cut from something'])
    },
    soursop: {
      leaf: H('A glossy, leathery <b>oblong</b> leaf that smells unpleasant when <b>crushed</b>.', ['oblong', 'longer than wide, with parallel sides'], ['to crush', 'to press hard until broken'], ['unpleasant', 'not nice']),
      bark: H('Smooth grey-brown bark with small pale breathing spots, called <b>lenticels</b>.', ['lenticel', 'a small pore in bark that lets air in'], ['pore', 'a tiny opening'], ['pale', 'light in colour']),
      fruit: H('A big heart-shaped green fruit covered in soft, curved, <b>fleshy</b> spines; white <b>fibrous</b> pulp with black seeds.', ['fleshy', 'soft and thick'], ['fibrous', 'made of threads'], ['curved', 'bent like part of a circle'])
    },
    dragonfruit: {
      leaf: H('No leaves: the green, three-winged stems do their work. Along the edges sit woolly bumps, <b>areoles</b>, with short <b>spines</b>.', ['areole', 'the small woolly spot on a cactus where spines grow'], ['spine', 'a sharp needle'], ['succulent', 'a plant with thick stems that store water']),
      bark: H('Fleshy, <b>three-angled</b> stems with wavy edges; <b>aerial roots</b> grip the post.', ['three-angled', 'with three sharp edges'], ['aerial root', 'a root growing in the air'], ['fleshy', 'thick and soft']),
      fruit: H('A <b>magenta</b> fruit with green-tipped <b>scales</b> like flames; white flesh full of tiny black seeds.', ['magenta', 'bright pinkish-purple'], ['scale', 'a small flat plate'], ['flame', 'the moving fire of a candle'])
    },
    rambutan: {
      leaf: H('A <b>pinnate</b> leaf with two to four <b>pairs</b> of elliptic, leathery leaflets.', ['pinnate', 'with leaflets on both sides of a stalk'], ['pair', 'a set of two'], ['elliptic', 'oval, widest in the middle']),
      bark: H('Smooth grey-brown bark on a low, <b>spreading</b> tree.', ['spreading', 'growing wide'], ['crown', 'the top branches and leaves of a tree'], ['smooth', 'without lumps']),
      fruit: H('Red oval fruits in <b>clusters</b>, covered in soft, rubbery <b>hairs</b>; inside, a <b>translucent</b> white flesh around one seed.', ['cluster', 'a group growing together'], ['translucent', 'letting light through, but not clear'], ['aril', 'the fleshy cover around a seed'])
    },
    lemongrass: {
      leaf: H('Long, narrow, <b>blue-green</b> blades with rough edges, <b>arching</b> outwards; rubbed, they smell of lemon.', ['arching', 'curving like a bridge'], ['blade', 'a long narrow leaf'], ['to rub', 'to move fingers over something while pressing']),
      bark: H('A tight <b>clump</b> of pale, sometimes purplish stalk bases, like a <b>spring onion</b>.', ['clump', 'a thick group of plants'], ['spring onion', 'a young green onion'], ['base', 'the bottom part']),
      fruit: H('It rarely flowers. The useful part is the <b>fragrant</b> stalk base: cut it at the ground.', ['fragrant', 'with a pleasant smell'], ['stalk', 'a stem'], ['to harvest', 'to gather a crop'])
    },
    chili: {
      leaf: H('A simple, smooth, <b>ovate</b> leaf ending in a <b>pointed</b> tip.', ['ovate', 'egg-shaped, widest near the base'], ['pointed', 'with a sharp end'], ['simple leaf', 'a leaf in one piece']),
      bark: H('An <b>angular</b> green stem, woody at the base; the branches <b>fork</b> in twos.', ['angular', 'with corners or edges'], ['to fork', 'to divide into two'], ['woody', 'hard like wood']),
      fruit: H('Small, upright, glossy <b>pods</b>, green turning bright red: hollow inside, with pale seeds on a central <b>core</b>.', ['pod', 'here: the hollow fruit of a pepper'], ['core', 'the hard central part'], ['upright', 'pointing up'])
    },
    aloe: {
      leaf: H('A thick, <b>fleshy</b>, grey-green leaf with soft pale <b>teeth</b> on the edges and pale <b>spots</b> when young.', ['fleshy', 'thick and juicy'], ['teeth', 'here: small points along a leaf edge'], ['spot', 'a small round mark']),
      bark: H('No stem to speak of. Cut a leaf: a clear <b>gel</b> fills it, under a thin layer of yellow, bitter <b>latex</b>.', ['gel', 'a thick, clear, jelly-like substance'], ['latex', 'here: the bitter yellow sap under the skin'], ['bitter', 'a sharp unpleasant taste']),
      fruit: H('A tall <b>spike</b> of <b>tubular</b> yellow flowers. Nothing here is food.', ['spike', 'a long stalk with flowers along it'], ['tubular', 'shaped like a tube'], ['nectar', 'sweet liquid in flowers'])
    },
    ginger: {
      leaf: H('Narrow, <b>lance-shaped</b> leaves in two neat <b>rows</b> along reed-like shoots.', ['lance-shaped', 'long, narrow and pointed'], ['row', 'a line of things'], ['shoot', 'a new young stem']),
      bark: H('The upright "stems" are only rolled leaf sheaths: the real stem is the <b>rhizome</b> underground.', ['rhizome', 'an underground stem that grows sideways'], ['sheath', 'a leaf base wrapped round a stem'], ['reed', 'a tall thin grass of wet places']),
      fruit: H('A <b>knobby</b>, branching <b>rhizome</b> with buff skin and yellow, <b>spicy</b> flesh.', ['knobby', 'with many lumps'], ['buff', 'pale yellowish-brown'], ['spicy', 'hot and strong in taste'])
    },
    marigold: {
      leaf: H('A leaf divided like a feather into narrow, <b>toothed</b> segments, dotted with dark <b>oil glands</b>; the smell is sharp.', ['toothed', 'with small points along the edge'], ['segment', 'one part of something divided'], ['oil gland', 'a tiny pocket of scented oil']),
      bark: H('A <b>ridged</b>, branching green stem.', ['ridged', 'with raised lines along it'], ['branching', 'dividing into side stems'], ['herb', 'a small soft plant']),
      fruit: H('Round <b>pompom</b> flower heads of hundreds of <b>ruffled</b> orange and yellow <b>florets</b>.', ['pompom', 'a round fluffy ball'], ['ruffled', 'with wavy, folded edges'], ['floret', 'one of many tiny flowers in a flower head'])
    },
    bamboo: {
      leaf: H('<b>Lance-shaped</b> leaves in fans at the ends of thin side branches; hold one to the light and the fine veins make a tiny <b>grid</b>.', ['lance-shaped', 'long, narrow and pointed'], ['grid', 'a pattern of crossing lines'], ['side branch', 'a branch growing from a main stem']),
      bark: H('A hollow, green-yellow <b>culm</b> with raised <b>nodes</b>; the papery <b>sheaths</b> at the nodes carry dark, itchy hairs.', ['culm', 'the hollow stem of a grass or bamboo'], ['node', 'a joint on a stem'], ['sheath', 'a papery cover around a young stem']),
      fruit: H('Bamboo almost never flowers. The food is the young <b>shoot</b> pushing out of the ground, wrapped in sheaths.', ['shoot', 'a young new stem'], ['to sprout', 'to start to grow'], ['tender', 'soft and easy to cut'])
    },
    sisal: {
      leaf: H('A large, round, <b>heart-shaped</b> leaf, green above, pale and <b>felted</b> beneath.', ['heart-shaped', 'wide at the base with two round lobes (cordate)'], ['felted', 'covered with a thick layer of soft hair'], ['underside', 'the lower surface']),
      bark: H('Grey-brown bark. Peel a strip: the <b>inner bark</b> (<b>bast</b>) comes away in long, strong, pale <b>fibres</b>. <b>This is rope material.</b>', ['inner bark', 'the soft layer just under the bark'], ['bast', 'fibre from the inner bark, used for rope'], ['fibre', 'a long thin thread']),
      fruit: H('Big <b>cup-shaped</b> flowers, yellow with a dark red <b>eye</b>, turning orange-red as they <b>wilt</b>; small hairy seed capsules follow.', ['cup-shaped', 'round and open like a cup'], ['to wilt', 'to become soft and droop'], ['capsule', 'a dry seed case that splits open'])
    },
    sugarcane: {
      leaf: H('A long, <b>arching</b> blade with a white <b>midrib</b>; its edges are <b>serrated</b> and sharp.', ['arching', 'curving like a bridge'], ['midrib', 'the main central vein'], ['serrated', 'with tiny teeth like a saw']),
      bark: H('Thick, glossy, jointed stalks dusted with a waxy <b>bloom</b>; at every <b>joint</b> a bud and a ring of root dots.', ['bloom', 'here: a thin white waxy powder'], ['joint', 'the place where two parts meet'], ['bud', 'a small growing point']),
      fruit: H('It rarely flowers here. The crop is the stalk, full of sweet, juicy <b>pith</b>.', ['pith', 'the soft spongy inside of a stem'], ['juicy', 'full of liquid'], ['to chew', 'to crush food with your teeth'])
    },
    fan_palm: {
      leaf: H('An almost circular <b>fan</b> leaf, <b>pleated</b> like folded paper and split around the edge; the stalk carries <b>spines</b>.', ['fan', 'a round, folding shape'], ['pleated', 'folded in regular folds'], ['spine', 'a sharp point']),
      bark: H('A tall, slender grey trunk with close <b>rings</b> of old leaf scars.', ['ring', 'a circle'], ['slender', 'thin and tall'], ['leaf scar', 'the mark where a leaf fell']),
      fruit: H('Small round fruits on long branching stalks, <b>ripening</b> from red to black. Birds love them.', ['to ripen', 'to become ready to eat'], ['branching', 'dividing into many parts'], ['cluster', 'a group'])
    },
    pandanus: {
      leaf: H('A long, stiff, <b>sword-like</b> leaf. Both edges and the underside of the <b>midrib</b> carry rows of tiny hooked <b>prickles</b>.', ['sword-like', 'long, narrow and pointed'], ['midrib', 'the main central vein'], ['prickle', 'a small sharp point']),
      bark: H('The trunk stands on slanting <b>prop roots</b> (<b>stilt roots</b>) that hold it in loose sand, like a tripod.', ['prop root', 'a root growing down from the trunk to support it'], ['stilt', 'a long pole that holds something up'], ['tripod', 'a stand with three legs']),
      fruit: H('A big round <b>compound fruit</b> made of many wedge-shaped <b>keys</b>; they turn orange and come loose when ripe.', ['compound fruit', 'a fruit formed from many flowers'], ['key', 'here: one wedge of a pandanus fruit'], ['wedge', 'a piece thick at one end, thin at the other'])
    },
    tropical_almond: {
      leaf: H('A large leaf, wide near the tip and narrow at the base (<b>obovate</b>); old leaves turn bright <b>scarlet</b> before they fall.', ['obovate', 'egg-shaped with the wide end at the tip'], ['scarlet', 'bright red'], ['to shed', 'to let leaves fall']),
      bark: H('Grey bark; the branches grow out in flat <b>tiers</b>, one above another, like a <b>pagoda</b>.', ['tier', 'one of several levels'], ['pagoda', 'a tower with many roofs'], ['horizontal', 'flat, level']),
      fruit: H('A flattened oval fruit with a <b>keel</b> round its edge; under the corky husk a hard stone hides an almond-like <b>kernel</b>.', ['keel', 'a ridge along the edge'], ['kernel', 'the soft edible part inside a nut'], ['corky', 'light and springy like cork'])
    },
    noni: {
      leaf: H('A big, very <b>glossy</b> leaf with deep, curved side <b>veins</b>.', ['glossy', 'shiny'], ['vein', 'a line that carries water in a leaf'], ['curved', 'bent like part of a circle']),
      bark: H('Smooth grey-brown stems; a shrub or small tree.', ['shrub', 'a bushy woody plant'], ['stem', 'the main stalk'], ['smooth', 'even, no lumps']),
      fruit: H('A <b>lumpy</b> fruit covered in little "eyes", green turning almost <b>translucent</b> white. It <b>reeks</b> of rotten cheese.', ['lumpy', 'with many bumps'], ['translucent', 'letting light through'], ['to reek', 'to smell very bad'])
    },
    takamaka: {
      leaf: H('A thick, glossy leaf crossed by hundreds of very fine, <b>parallel</b> side veins, like <b>combed</b> hair.', ['parallel', 'running side by side'], ['combed', 'arranged in neat lines'], ['leathery', 'tough like leather']),
      bark: H('Dark, deeply <b>furrowed</b> bark; a wound <b>exudes</b> a sticky yellow resin.', ['furrowed', 'with deep grooves'], ['to exude', 'to let liquid out slowly'], ['resin', 'a sticky substance from trees']),
      fruit: H('A round green ball like a golf ball, with one big oily <b>seed</b>: <b>lamp oil</b>, not food.', ['seed', 'the part that grows into a new plant'], ['lamp oil', 'oil burnt to give light'], ['inedible', 'not fit to eat'])
    },
    beach_glory: {
      leaf: H('A thick leaf split at the tip into two rounded <b>lobes</b>, like the <b>hoof</b> of a goat.', ['lobe', 'a rounded part of a leaf'], ['hoof', 'the hard foot of a goat or horse'], ['notched', 'with a V-shaped cut']),
      bark: H('Long purplish <b>runners</b> creep over the sand and root as they go; a break oozes milky <b>sap</b>.', ['runner', 'a stem that creeps along the ground'], ['to creep', 'to move slowly, low to the ground'], ['sap', 'the liquid inside a plant']),
      fruit: H('A big pink-purple <b>funnel</b>-shaped flower with a dark throat, open in the morning.', ['funnel', 'a tube wide at one end'], ['throat', 'here: the inside of a flower tube'], ['to wither', 'to dry up and die'])
    },
    scaevola: {
      leaf: H('Fleshy, <b>succulent</b> leaves shaped like <b>spoons</b>, crowded in tufts at the tips of the shoots.', ['succulent', 'thick and full of water'], ['spoon-shaped', 'rounded at the tip, narrow at the base'], ['tuft', 'a bunch growing close together']),
      bark: H('Thick, pale stems full of soft white <b>pith</b>; they snap easily.', ['pith', 'the soft spongy centre of a stem'], ['to snap', 'to break suddenly'], ['pale', 'light in colour']),
      fruit: H('White flowers that look <b>cut in half</b>: all five petals on one side. Small white <b>berries</b> follow.', ['half-flower', 'a flower with petals only on one side'], ['petal', 'one coloured part of a flower'], ['berry', 'a small soft fruit'])
    },
    cerbera: {
      leaf: H('Long, glossy leaves crowded at the very <b>tips</b> of the branches, almost in a <b>whorl</b>. A torn leaf bleeds <b>white milky sap</b>: the warning sign.', ['whorl', 'a ring of leaves around one point'], ['milky sap', 'white liquid inside a plant'], ['warning', 'a sign of danger']),
      bark: H('Smooth grey bark; every scratch <b>bleeds</b> white <b>latex</b>. A mango tree bleeds clear <b>resin</b> instead.', ['latex', 'milky sap'], ['resin', 'clear, sticky, scented sap that hardens'], ['to bleed', 'here: to let sap run out']),
      fruit: H('An egg-shaped fruit like a mango, green turning red and purple-black. Inside: a <b>fibrous</b> husk around one <b>deadly</b> seed.', ['fibrous', 'made of threads'], ['deadly', 'able to kill'], ['husk', 'a dry outer layer'])
    },
    jatropha: {
      leaf: H('A broad leaf with 3–5 <b>shallow</b> lobes. Cassava\'s leaf is split almost to the base into narrow <b>fingers</b>.', ['shallow', 'not deep'], ['finger', 'here: a long narrow lobe'], ['broad', 'wide']),
      bark: H('Smooth, grey-green, rather <b>succulent</b> stems; a cut drips clear-to-milky sap that <b>stains</b>.', ['succulent', 'thick and juicy'], ['to stain', 'to leave a coloured mark'], ['to drip', 'to fall in drops']),
      fruit: H('A yellow <b>capsule</b> splitting into three, with three black <b>seeds</b> that look like nuts. They are <b>purgative</b> and poisonous.', ['capsule', 'a dry fruit that splits open'], ['purgative', 'making you empty your bowels violently'], ['seed', 'the part that grows into a plant'])
    },
    alocasia: {
      leaf: H('A huge arrow-shaped leaf held <b>upright</b>. The stalk joins the blade at its <b>notch</b>, at the edge: in real taro it joins inside the blade (peltate).', ['upright', 'pointing up'], ['notch', 'a V-shaped cut'], ['peltate', 'with the stalk attached in the middle of the blade']),
      bark: H('A thick <b>trunk</b>-like stem above the ground, ringed with old leaf <b>scars</b>. Its sap <b>stings</b> the skin.', ['trunk', 'a thick main stem'], ['scar', 'a mark left by an old leaf'], ['to sting', 'to cause sharp pain']),
      fruit: H('The stem itself is the "crop", packed with <b>needle</b>-like oxalate crystals: raw, it makes the throat <b>swell</b>.', ['needle', 'a very thin sharp point'], ['to swell', 'to become bigger'], ['crystal', 'a hard, regular solid'])
    },
    gloriosa: {
      leaf: H('A narrow, glossy leaf whose tip curls into a <b>tendril</b> that grips the bushes. Sweet potato has <b>heart-shaped</b> leaves and no tendrils.', ['tendril', 'a curling part that grips a support'], ['heart-shaped', 'wide and rounded at the base'], ['to grip', 'to hold tightly']),
      bark: H('A thin, weak <b>scrambling</b> stem that leans on other plants.', ['to scramble', 'to climb untidily over things'], ['weak', 'not strong'], ['to lean', 'to rest against']),
      fruit: H('Red and yellow flowers with wavy, <b>swept-back</b> petals like <b>flames</b>. Underground: a white V-shaped <b>tuber</b>, deadly.', ['swept-back', 'bent backwards'], ['flame', 'the moving part of a fire'], ['tuber', 'a swollen underground part'])
    },
    abrus: {
      leaf: H('A <b>feathery</b> leaf of 10–20 pairs of tiny oval <b>leaflets</b>. Winged bean has only three big leaflets.', ['feathery', 'finely divided like a feather'], ['leaflet', 'one small part of a divided leaf'], ['pair', 'two of something']),
      bark: H('A thin, wiry stem that <b>twines</b> round other plants.', ['to twine', 'to wind around something'], ['wiry', 'thin and tough like wire'], ['vine', 'a climbing plant']),
      fruit: H('Short pods <b>curl</b> open to show <b>glossy</b> scarlet seeds with a black spot: pretty beads, <b>lethal</b> if chewed.', ['to curl', 'to bend into a curve'], ['glossy', 'shiny'], ['lethal', 'deadly'])
    },
    thespesia: {
      leaf: H('A heart-shaped leaf, <b>glossy</b> and smooth on both sides. Sea Hibiscus leaves are <b>felted</b> and pale underneath.', ['glossy', 'shiny'], ['felted', 'covered in soft thick hair'], ['underside', 'the lower surface']),
      bark: H('Peel a strip: the <b>inner bark</b> comes away in long, strong pale <b>fibres</b>, good for rope.', ['inner bark', 'the soft layer under the bark'], ['fibre', 'a long thin thread'], ['strip', 'a long narrow piece']),
      fruit: H('Yellow cup flowers with a dark red eye turn pink by evening; the fruit is a hard, flattened, <b>leathery</b> ball that stays on the tree.', ['leathery', 'tough like leather'], ['flattened', 'pressed flat'], ['to persist', 'to stay for a long time'])
    },
    mangrove: {
      leaf: H('A thick, <b>leathery</b> elliptic leaf with a tiny dark <b>spike</b> at the tip. Lick it: it tastes <b>salty</b>, because the tree lives in sea water.', ['leathery', 'tough like leather'], ['spike', 'a short sharp point'], ['salty', 'tasting of salt']),
      bark: H('Grey roots <b>arch</b> out from the trunk and plunge into the mud: <b>stilt roots</b>. They breathe through small pores (<b>lenticels</b>) above the water.', ['to arch', 'to curve like a bow'], ['stilt root', 'a root that holds the plant up above the ground'], ['lenticel', 'a breathing pore in bark']),
      fruit: H('Long green <b>propagules</b> hang from the twigs: seedlings that <b>sprouted</b> while still on the tree. They drop and stick in the mud, or float away with the <b>tide</b>.', ['propagule', 'a part that grows into a new plant'], ['to sprout', 'to start to grow'], ['tide', 'the rise and fall of the sea'])
    }
  };

  /* ---------- Taste (a tiny bite, then spit it out) and touch ---------- */

  const SENSES = {
    coconut: T('Clear, mildly sweet water and firm, oily white flesh. Safe.', '', 'The husk is rough and stringy: long tough fibres pull out between your fingers. Rope material.', 'fibre'),
    banana: T('Sweet, soft and starchy when yellow; green ones are hard and dry your mouth, but harmless.', '', 'Smooth peel. The cut stem leaks a watery sap that stains your fingers brown.', ''),
    pineapple: T('Sweet and sharp; fresh flesh makes your tongue tingle (an enzyme, bromelain). Safe.', '', 'The leaf edges are lined with hooked spines.', 'prickly'),
    papaya: T('Ripe: sweet, musky orange flesh; the black seeds taste like pepper. Safe when ripe.', '', 'Scratch a green fruit: white latex runs out. It can burn and itch on the skin.', 'itchy'),
    rice: T('Hard, dry, floury grains. Not poisonous, just inedible raw: it needs boiling.', '', 'The leaf edges feel like fine sandpaper.', ''),
    sweet_potato: T('Crisp and sweet, a little starchy. Safe.', '', 'Smooth leaves; the cut stem gives sticky white sap that dries clean.', ''),
    taro: T('A burning, needle-like sting in your mouth and throat: calcium oxalate crystals. Never eat taro raw.', 'toxic', 'The leaf is dry and velvety, but juice from a cut corm makes your hands itch.', 'itchy'),
    cassava: T('Bitter. Raw cassava releases cyanide: peel, soak and cook it.', 'toxic', 'Soft, harmless leaves.', ''),
    breadfruit: T('Raw it is hard, starchy and gummy with latex: harmless but unpleasant. Cooked it tastes like bread.', '', 'Sticky white latex clings to your fingers.', ''),
    winged_bean: T('Young pods are crisp and taste like green beans. Safe.', '', 'Smooth pods with soft, frilly wings.', ''),
    peanuts: T('Raw nuts taste beany and oily. Safe, but never eat mouldy ones.', '', 'Soft, hairy stems.', ''),
    moringa: T('The leaves taste peppery, like radish or cress. Safe.', '', 'Soft, feathery leaves.', ''),
    avocado: T('Mild, buttery, nutty flesh. Safe (the stone and leaves are not food).', '', 'Smooth, leathery skin.', ''),
    guava: T('Sweet, musky and fragrant; the seeds are hard. Safe.', '', 'The bark feels smooth and cool, like skin.', ''),
    calamansi: T('Very sour and juicy, with an orange-lime scent. Safe.', '', 'Sharp thorns on the twigs.', 'prickly'),
    mango: T('Sweet, fragrant and juicy. Safe, but the sap on the skin can blister your lips.', '', 'Sap from the stalk end can give an itchy rash, like poison ivy.', 'itchy'),
    passionfruit: T('Tangy, sweet-sour, aromatic pulp. Safe.', '', 'Smooth, hard skin that wrinkles when ripe.', ''),
    jackfruit: T('Ripe bulbs are very sweet, like banana and pineapple. Safe.', '', 'Rough, knobbly skin, not sharp; sticky latex everywhere.', ''),
    starfruit: T('Crisp, juicy, sweet-sour. Safe for healthy people (people with kidney disease must avoid it).', '', 'Waxy and smooth.', ''),
    soursop: T('Creamy and sweet-sour, like pineapple and strawberry. Spit out the black seeds.', '', 'The spines are soft and bend: harmless.', ''),
    dragonfruit: T('Mild, a little sweet and watery; the tiny seeds crunch. Safe.', '', 'Small spines hide in the woolly areoles.', 'prickly'),
    rambutan: T('Sweet, juicy, slightly sour flesh. Safe.', '', 'Soft, rubbery hairs, not sharp.', ''),
    lemongrass: T('Fibrous, lemony and fresh. Safe as tea or spice.', '', 'The blade edges are sharp enough to cut skin.', 'prickly'),
    chili: T('Hot! Capsaicin burns your mouth, but it is no poison. Fat (coconut meat) cools it better than water.', 'hot', 'Do not touch your eyes after cutting the pods: the juice burns.', 'itchy'),
    aloe: T('The yellow latex under the skin is extremely bitter and a strong laxative.', 'toxic', 'The edge teeth prick, but the gel inside cools the skin.', 'prickly'),
    ginger: T('Hot, spicy and fresh. Safe.', '', 'Smooth leaves; the broken rhizome smells spicy.', ''),
    marigold: T('Bitter, resinous and strong. Not poisonous, but not food.', '', 'Sticky leaves leave a sharp smell on your fingers.', ''),
    bamboo: T('Raw shoots are bitter and contain cyanide compounds. Boil them first.', 'toxic', 'The dark hairs on the culm sheaths sting and itch.', 'itchy'),
    sisal: T('Young leaves are mild and slimy (mucilage). Harmless.', '', 'Velvety leaf underside; the bark peels away in long, tough fibre strips. Rope material.', 'fibre'),
    sugarcane: T('Very sweet and juicy: chew, suck, spit out the fibres. Safe.', '', 'Sharp leaf edges and prickly hairs on the leaf sheaths.', 'prickly'),
    fan_palm: T('Thin, dry flesh around a hard seed. Not worth eating.', '', 'The leaf stalks carry sharp spines.', 'prickly'),
    pandanus: T('The orange base of a ripe key is sweet and fibrous, like sugarcane with a hint of mango. Safe.', '', 'The leaf edges and midribs are lined with hooked spines.', 'prickly'),
    tropical_almond: T('The kernel tastes like a fresh almond. Safe.', '', 'Smooth, corky husk.', ''),
    noni: T('It tastes like it smells: rotten cheese. Unpleasant, but it is food.', 'stink', 'Smooth, glossy leaves; the ripe fruit is soft and sticky.', ''),
    takamaka: T('Oily and bitter: this is lamp oil, not food.', 'toxic', 'The bark gives a sticky yellow resin.', ''),
    beach_glory: T('Bitter and slimy, with milky sap: a strong purgative.', 'toxic', 'Thick, smooth, cool leaves; milky sap from the stems.', ''),
    scaevola: T('Watery, bland and a little salty. Not food.', '', 'Fleshy, cool leaves; crushed, they feel soapy.', ''),
    cerbera: T('Fibrous and faintly bitter. Nothing alarming…', '', 'Every broken leaf bleeds sticky white milk that irritates the skin.', 'itchy'),
    jatropha: T('Pleasant and nutty, like a hazelnut. Nothing warns you…', '', 'The sap stains and irritates the skin.', 'itchy'),
    alocasia: T('A searing burn spreads over your tongue and throat at once: oxalate needles, far worse than taro.', 'toxic', 'The sap burns and itches on the skin.', 'itchy'),
    gloriosa: T('Starchy and slightly bitter, like a raw potato. Nothing alarming…', '', 'Smooth leaves; the tendrils cling to your fingers.', ''),
    abrus: T('The seed is rock-hard and glossy and tastes of nothing. The leaflets are faintly sweet.', '', 'Thin, smooth stems.', ''),
    mangrove: T('The leaf is salty and the propagule bitter and astringent: it dries your mouth (tannin). Not food.', '', 'Leathery, smooth leaves; the stilt roots are slippery with mud and barnacles.', ''),
    thespesia: T('Leaves mild and a little slimy. Harmless.', '', 'Glossy, smooth leaves; the bark peels in long, tough fibre strips. Rope material.', 'fibre')
  };

  /** Plants whose fibre you can twist into cordage, and the part that gives it. */
  const FIBRE = {
    sisal: { part: 'inner bark (bast)', how: 'Craft menu (C) → Plant Cordage: 1 Sea Hibiscus Bark → 2 cordage.' },
    coconut: { part: 'husk (coir)', how: 'Craft menu (C) → Coir Cordage: 2 coconuts → 1 cordage (the husk fibre).' },
    thespesia: { part: 'inner bark (bast)', how: 'Craft menu (C) → Portia Bast Cordage: 1 Portia Bark → 2 cordage.' },
    pandanus: { part: 'leaves', how: 'Craft menu (C) → Pandanus Leaf Cord: 1 Pandanus Keys & Leaves → 1 cordage (mind the spines).' }
  };


  return { PIX, LENS, SENSES, FIBRE };
})();
