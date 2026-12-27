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
      fruit: () => { let s = ell(48, 74, 42, 56, '#7ca146') + gloss(36, 52, 9, 18);   // the whole fruit, the same cut in half, and the shell from its end
        s += ell(124, 74, 36, 56, '#8fae4e') + ell(124, 76, 31, 49, '#c9a878');
        for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; s += path(`M${P(124 + Math.cos(a) * 20)} ${P(80 + Math.sin(a) * 26)} Q${P(124 + Math.cos(a + 0.2) * 26)} ${P(78 + Math.sin(a + 0.2) * 38)} ${P(124 + Math.cos(a) * 30)} ${P(76 + Math.sin(a) * 47)}`, 'none', '#8a6238', 1); }
        s += ell(124, 82, 19, 27, '#5a3d24') + ell(124, 82, 14, 22, '#f4f1e6') + ell(124, 82, 7, 13, '#dfe9e4');
        s += circ(178, 74, 19, '#6a4a2c') + circ(172, 68, 3.2, '#1f170f') + circ(184, 68, 3.2, '#1f170f') + circ(178, 79, 3.2, '#1f170f'); return s; }
    },
    banana: {
      leaf: () => { const blade = 'M8 84 C30 40 100 18 160 34 C180 40 194 54 196 62 C184 92 130 128 74 124 C40 120 14 104 8 84Z';
        let s = `<clipPath id="bananaBlade"><path d="${blade}"/></clipPath>` + path(blade, '#5fa046');
        let v = ''; for (let i = 1; i < 30; i++) { const x = 6 + i * 6.6, y = 84 - i * 0.77; v += line(x, y, x + 12, y - 70, '#cfe3a0', 0.7) + line(x, y, x + 12, y + 70, '#cfe3a0', 0.7); }
        s += `<g clip-path="url(#bananaBlade)">${v}</g>` + path('M2 85 Q100 72 196 62', 'none', '#e5efc4', 4);
        s += [[70, 30, 79, 77, 85, 29], [126, 27, 133, 70, 141, 30], [62, 124, 70, 82, 78, 124], [116, 116, 128, 77, 130, 112]].map(([a, b, c, d, e, f]) => path(`M${a} ${b - 4} L${c} ${d} L${e} ${f - 4}Z`.replace(/NaN/g, '0'), '#f7f3e6', OL, 0.9)).join(''); return s; },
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
      leaf: () => { let s = leaf({ x: 4, y: 112, L: 150, W: 14, a: -38, prof: 'linear', fill: '#86a64a', veins: 0, vein: '#c9d78f' }) + line(10, 142, 6, 110, '#a3b66a', 8);
        s += circ(134, 72, 58, '#fbf8ee', '#6d4e28', 3) + path('M122 130 L124 86 L150 86 L148 130', '#a3b66a') + path('M124 86 L108 16 Q140 34 152 20 L150 86Z', '#86a64a') + line(137, 86, 130, 26, '#c9d78f', 1.6);
        s += path('M128 86 L134 56 L139 66 L143 54 L147 86Z', '#f4efd6', OL, 1);   // the ligule
        [[124, -1], [150, 1]].forEach(([x, k]) => { s += path(`M${x} 86 q${k * 14} -2 ${k * 14} -14 q${-k * 4} 8 ${-k * 14} 6Z`, '#a9c06a', OL, 0.8); for (let i = 0; i < 4; i++) s += line(x + k * (7 + i * 2), 81 - i * 3, x + k * (13 + i * 2), 80 - i * 4, OL, 0.6); });
        return s + line(20, 98, 80, 80, OL, 0.8, 'stroke-dasharray="3 3"'); },
      bark: () => cane(70, 12, '#9fb466', '#7f9446', 40, 22) + cane(118, 10, '#9fb466', '#7f9446', 40, 40) + `<rect x="0" y="116" width="200" height="26" fill="#6d8fa8" opacity=".55"/>`,
      fruit: () => { let s = path('M70 4 Q120 20 132 120', 'none', '#b5a24a', 2.5); for (let i = 0; i < 16; i++) { const t = i / 16, x = 70 + 1.3 * t * 60 + (i % 2 ? -9 : 9), y = 8 + t * 108; s += ell(x, y, 4, 8, i % 3 ? '#d8bf62' : '#c9a94a', i % 2 ? 25 : -25) + line(x, y - 7, x, y + 7, '#9c8236', 0.6); } return s; }
    },
    sweet_potato: {
      leaf: () => line(100, 2, 100, 34, '#7a4a6a', 3.5) + heart({ x: 100, y: 68, s: 58, sx: 1.05, sy: 1, fill: '#5a9a48', vein: '#8a4a8a' }) + line(100, 24, 100, 36, '#7a4a6a', 3),
      bark: () => soil + path('M0 80 Q50 70 100 84 T200 76', 'none', '#7a3f6a', 5) + [30, 90, 150].map(x => path(`M${x} 80 q-4 8 -2 16 M${x} 80 q3 9 5 15`, 'none', '#d9c7a8', 1.2) + circ(x, 80, 3, '#7a3f6a')).join('') + latex(120, 82, 0.8),
      fruit: () => { let s = soil + path('M4 88 Q60 70 112 86 T196 80', 'none', '#7a3f6a', 4) + leaf({ x: 46, y: 80, L: 30, W: 26, a: -110, prof: 'ovate', fill: '#5a9a48', vein: '#8a4a8a' });
        s += line(100, 84, 96, 100, '#7a3f6a', 3) + line(114, 86, 132, 102, '#7a3f6a', 3) + ell(72, 112, 36, 16, '#b8553a', -14) + gloss(62, 106, 12, 4, -14) + ell(148, 114, 30, 13, '#a8463a', 14);
        s += line(150, 81, 152, 52, '#6a8a3a', 2.5) + path('M152 52 L134 24 Q143 14 152 20 Q161 14 170 24Z', '#d9c2ea') + ell(152, 22, 12, 5, '#7a3f8c') + [138, 152, 166].map(x => line(152, 50, x, 24, '#9a6ab0', 0.8)).join(''); return s; }
    },
    taro: {
      leaf: () => heart({ x: 100, y: 62, s: 64, sx: 0.95, sy: 1.25, fill: '#3f7d45', vein: '#a8cf8a', peltate: true }) + ell(70, 50, 4, 3, '#dff2ff', 0, '#9fc5dd', 0.6) + ell(120, 80, 5, 3.5, '#dff2ff', 0, '#9fc5dd', 0.6),
      bark: () => soil + [70, 100, 130].map((x, i) => path(`M${x} 96 Q${x + (i - 1) * 10} 50 ${x + (i - 1) * 30} -2`, 'none', OL, 12) + path(`M${x} 96 Q${x + (i - 1) * 10} 50 ${x + (i - 1) * 30} -2`, 'none', i === 1 ? '#7a5a8a' : '#5b8a4a', 10)).join('') + ell(100, 104, 26, 14, '#7a5a44'),
      fruit: () => { let s = soil + ell(78, 98, 44, 32, '#7a5a44') + [78, 90, 102, 114].map(y => path(`M40 ${y} Q78 ${y + 7} 116 ${y}`, 'none', '#4a3426', 1.6)).join('');
        const r = rnd(77); for (let i = 0; i < 70; i++) { const a = r() * 6.28, x = 78 + Math.cos(a) * 43, y = 98 + Math.sin(a) * 31; s += line(x, y, x + Math.cos(a) * 7 + (r() - 0.5) * 4, y + Math.sin(a) * 7 + (r() - 0.5) * 4, '#3a281a', 0.8); }
        return s + ell(164, 80, 30, 28, '#7a5a44') + ell(164, 80, 25, 23, '#ece2ee') + dotsOn(rnd(5), 26, '#8a6aa0', 1.4, 146, 182, 64, 96, 1); }
    },
    cassava: {
      leaf: () => { let s = line(100, 140, 100, 90, '#a5463a', 3); for (let i = 0; i < 7; i++) s += leaf({ x: 100, y: 90, L: 70 - Math.abs(i - 3) * 9, W: 15, a: -180 + i * 30, prof: 'lance', fill: '#4f8a46', veins: 0, vein: '#e8c0b0' }); return s; },
      bark: () => trunk('#9a8366', 78, 122) + [14, 42, 70, 98, 126].map((y, i) => ell(i % 2 ? 112 : 88, y, 7, 5, '#c7b090', 0, '#5f4b36', 1.3)).join(''),
      fruit: () => soil + line(100, 92, 100, 40, '#8c7a64', 7) + [-1, -0.4, 0.4, 1].map(k => { const d = `M100 96 Q${P(100 + k * 30)} 104 ${P(100 + k * 62)} 136`; return path(d, 'none', OL, 15, 'stroke-linecap="round"') + path(d, 'none', '#9e7a56', 12, 'stroke-linecap="round"'); }).join('') + circ(170, 40, 20, '#f4efe0', '#7a5a3e', 4) + circ(170, 40, 3, '#d8cfb0', 'none')
    },
    breadfruit: {
      leaf: () => { const half = [[14, 70], [40, 52], [46, 16], [58, 14], [68, 50], [86, 8], [100, 8], [106, 46], [130, 12], [144, 16], [140, 48], [170, 30], [178, 38], [166, 56], [194, 70]];
        const sm = pts => pts.map((q, i) => i === 0 ? '' : ` Q${pts[i - 1][0]} ${pts[i - 1][1]} ${(pts[i - 1][0] + q[0]) / 2} ${(pts[i - 1][1] + q[1]) / 2}`).join('');
        const all = half.concat(half.slice(0, -1).reverse().map(([x, y]) => [x, 140 - y]));
        let s = line(0, 70, 18, 70, '#5b6b32', 4) + path(`M14 70` + sm(all) + 'Z', '#2f6a35') + line(14, 70, 190, 70, '#d9e6a8', 2.4);   // one blade, lobed almost to the midrib
        [[34, 52, 17], [62, 93, 12], [96, 137, 14], [130, 172, 36]].forEach(([x, tx, ty]) => { s += line(x, 70, tx, ty, '#d9e6a8', 1.4) + line(x, 70, tx, 140 - ty, '#d9e6a8', 1.4); });
        return s + gloss(80, 58, 30, 4, 0); },
      bark: () => trunk('#8d8a7e') + latex(80, 30) + latex(118, 62, 1.2) + latex(92, 100) + dotsOn(rnd(11), 20, '#a8a597', 2, 58, 142, 4, 136, 1.6),
      fruit: () => circ(100, 70, 56, '#8fb53c') + scales(100, 70, 56, 56, '#a3c552', '#6b8a2a', 9) + gloss(80, 44, 14, 8)
    },
    winged_bean: {
      leaf: () => line(100, 140, 100, 78, '#5a8a3a', 2.5) + leaf({ x: 100, y: 78, L: 62, W: 40, a: -90, prof: 'ovate', fill: '#4d9150' }) + leaf({ x: 100, y: 84, L: 58, W: 36, a: -165, prof: 'ovate', fill: '#4d9150' }) + leaf({ x: 100, y: 84, L: 58, W: 36, a: -15, prof: 'ovate', fill: '#4d9150' }),
      bark: () => { let s = `<rect x="90" y="-2" width="20" height="144" fill="#c9b77a" stroke="${OL}"/>`;
        for (let i = -1; i < 4; i++) { const y = i * 44 + 8; s += path(`M84 ${y} C84 ${y + 12} 116 ${y + 10} 116 ${y + 22}`, 'none', OL, 7) + path(`M84 ${y} C84 ${y + 12} 116 ${y + 10} 116 ${y + 22}`, 'none', '#5a8a3a', 5); }   // in front of the pole
        for (let i = -1; i < 4; i++) { const y = i * 44 + 30; s += path(`M116 ${y} Q116 ${y + 8} 110 ${y + 10} M90 ${y + 18} Q84 ${y + 19} 84 ${y + 22}`, 'none', '#4a7a30', 5); }   // and disappearing behind it
        return s; },
      fruit: () => `<rect x="20" y="60" width="160" height="20" rx="8" fill="#7cb04a" stroke="${OL}"/>` + [58, 82].map(y => path(`M20 ${y} ` + Array.from({ length: 16 }, (_, i) => `Q${25 + i * 10} ${y + (y < 70 ? -8 : 8)} ${30 + i * 10} ${y}`).join(' '), '#9fd06a', OL, 1)).join('') +
        `<g transform="translate(160 26)">${path('M0 -14 L5 -5 L14 0 L5 5 L0 14 L-5 5 L-14 0 L-5 -5Z', '#9fd06a')}${circ(0, 0, 4, '#e8f2c8')}</g>`
    },
    peanuts: {
      leaf: () => line(100, 142, 100, 62, '#6a8a3a', 2.5) + [[64, -165, 56], [64, -15, 56], [62, -125, 50], [62, -55, 50]].map(([y, a, L]) => leaf({ x: 100, y: y + (Math.abs(a + 90) > 50 ? 16 : 0), L, W: 30, a, prof: 'obovate', fill: '#5c9646' })).join(''),
      bark: () => soil + path('M0 84 Q60 74 120 82 T200 76', 'none', '#6a8a3a', 4) + Array.from({ length: 40 }, (_, i) => line(i * 5, 80 - Math.sin(i) * 2, i * 5 + 1, 74 - Math.sin(i) * 2, '#d9e2b0', 0.7)).join('') + path('M120 82 Q126 96 124 112', 'none', '#a3b06a', 2.2) + circ(124, 114, 3, '#c9a06a'),
      fruit: () => { const d = 'M40 104 C40 84 80 84 92 98 C104 112 140 84 160 100 C176 114 150 132 128 122 C110 114 96 132 70 126 C48 122 40 116 40 104Z';
        let n = ''; for (let i = -6; i < 16; i++) n += path(`M${40 + i * 12} 82 q14 24 26 50 M${70 + i * 12} 82 q-14 24 -26 50`, 'none', '#a58a5a', 0.9);
        return soil + `<clipPath id="peanutPod"><path d="${d}"/></clipPath>` + path(d, '#d8b98a') + `<g clip-path="url(#peanutPod)">${n}</g>` + path(d) + line(40, 104, 22, 92, '#a3b06a', 2.5); }
    },
    moringa: {
      leaf: () => { let s = line(10, 120, 190, 30, '#7a9a4a', 1.6); for (let i = 1; i < 6; i++) { const x = 10 + i * 30, y = 120 - i * 15; s += line(x, y, x + 6, y - 34, '#7a9a4a', 1) + line(x, y, x + 26, y + 14, '#7a9a4a', 1); for (let k = 1; k < 4; k++) s += ell(x + k * 1.6 - 7, y - k * 10, 5, 3.6, '#6aa848', 10, OL, 0.6) + ell(x + k * 1.6 + 7, y - k * 10, 5, 3.6, '#6aa848', -10, OL, 0.6) + ell(x + k * 7, y + k * 3.6 - 7, 5, 3.6, '#6aa848', 30, OL, 0.6); } return s; },
      bark: () => trunk('#c9c3b0') + fissures(rnd(21), '#9a9380', 9, 58, 142, 0.5) + dotsOn(rnd(22), 30, '#e5e0d0', 3, 58, 142),
      fruit: () => { const pod = (x, c) => { const d = `M${x} 2 Q${x - 8} 70 ${x} 138`; return path(d, 'none', OL, 12, 'stroke-linecap="round"') + path(d, 'none', c, 10, 'stroke-linecap="round"') + path(d, 'none', '#c4d88a', 1.4); };
        let s = pod(30, '#7a9a3a') + pod(58, '#6f8f34');
        s += path('M112 6 Q88 70 108 136 Q100 70 112 6Z', '#a8925a') + path('M118 6 Q152 70 116 136 Q136 70 118 6Z', '#b8a468');   // a ripe pod splitting open
        [[118, 40], [124, 70], [118, 100], [172, 96]].forEach(([x, y]) => { for (let k = 0; k < 3; k++) { const a = k * 2.09 + y; s += path(`M${x} ${y} Q${P(x + Math.cos(a - 0.5) * 13)} ${P(y + Math.sin(a - 0.5) * 13)} ${P(x + Math.cos(a) * 14)} ${P(y + Math.sin(a) * 14)} Q${P(x + Math.cos(a + 0.5) * 9)} ${P(y + Math.sin(a + 0.5) * 9)} ${x} ${y}Z`, '#efe6c8', '#8a7a52', 0.8); } s += circ(x, y, 5, '#6a5232'); });
        return s + path('M170 18 L190 50 L150 50Z', '#8aa84a', OL, 1.4) + circ(170, 40, 6, '#efe6c8'); }
    },
    avocado: {
      leaf: () => line(6, 74, 30, 74, '#6b6a3a', 3) + leaf({ x: 28, y: 74, L: 166, W: 66, a: 0, prof: 'ell', fill: '#2f6a35', veins: 8, vein: '#b9d296' }) + gloss(100, 60, 40, 7, -4),
      bark: () => trunk('#7a6a58') + fissures(rnd(31), '#3f342a', 10),
      fruit: () => path('M50 30 C70 6 92 30 90 52 C120 80 104 132 70 132 C30 132 24 80 50 52 C44 44 44 36 50 30Z', '#4a5e2a') + gloss(56, 70, 8, 22, 10) + path('M140 30 C158 12 176 30 172 52 C196 80 186 132 156 132 C120 132 114 80 134 52 C130 44 132 36 140 30Z', '#e2e8a0') + circ(155, 92, 20, '#8a5a32') + gloss(148, 86, 6, 4)
    },
    guava: {
      leaf: () => leaf({ x: 10, y: 72, L: 180, W: 70, a: 0, prof: 'ell', fill: '#6a9a4a', veins: 12, vein: '#3d6a2e' }) + gloss(100, 58, 50, 6, 0),
      bark: () => { let s = trunk('#b06a3e'); const r = rnd(40);
        [[72, 8, 30, 34], [106, 40, 28, 44], [64, 74, 26, 30], [100, 100, 34, 36]].forEach(([x, y, w, h], i) => { s += path(`M${x} ${y + 6} q${w * 0.5} ${-10} ${w} ${-2} q${-4 + r() * 8} ${h * 0.5} ${-3} ${h} q${-w * 0.5} ${8} ${-w + 6} ${-2} q${-8} ${-h * 0.4} ${-3} ${-h + 4}Z`, i % 2 ? '#9db08a' : '#b9c4a0', 'none', 0); });   // bare patches
        s += path('M106 42 q18 -10 30 0 q-6 12 2 24 q-20 -4 -32 -24Z', '#d08a58', OL, 1.2) + path('M66 76 q-14 6 -12 24 q10 -8 24 -6Z', '#d08a58', OL, 1.2);   // thin flakes curling away
        return s; },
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
      fruit: () => path('M24 112 C4 90 14 42 46 36 C78 28 112 50 112 82 C112 118 56 134 24 112Z', '#e2a63a') + path('M46 36 C66 30 100 44 110 68 C90 54 68 46 46 36Z', '#d0603a', 'none') + path('M46 36 Q52 16 66 2', 'none', '#5b6b32', 3) + gloss(42, 62, 18, 7, -15) +
        path('M136 110 C120 92 126 48 152 42 C180 36 198 58 196 84 C194 114 156 128 136 110Z', '#f2b83a') + ell(160, 80, 18, 28, '#e8d9a8', 20) + Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 6.28, c = Math.cos(a) * 18, d = Math.sin(a) * 28, x = 160 + c * 0.94 - d * 0.34, y = 80 + c * 0.34 + d * 0.94; return line(x, y, x + (x - 160) * 0.28, y + (y - 80) * 0.18, '#8a6a30', 0.8); }).join('')
    },
    passionfruit: {
      leaf: () => line(100, 140, 100, 92, '#5a8a3a', 2.5) + [-150, -90, -30].map(a => leaf({ x: 100, y: 92, L: 74, W: 34, a, prof: 'ovate', fill: '#3f8a46', serr: 22, amp: 0.05, veins: 4 })).join('') + path('M100 100 q30 6 34 24 q4 12 -8 12 q-8 -2 -4 -10 q6 -6 10 4', 'none', '#6a9a3a', 1.6),
      bark: () => path('M100 142 Q90 70 104 -2', 'none', OL, 9) + path('M100 142 Q90 70 104 -2', 'none', '#5a8a3a', 7) + [30, 70, 110].map(y => path(`M96 ${y} q24 -4 30 10 q4 10 -6 12 q-8 0 -6 -8 q4 -6 10 0`, 'none', '#7aa04a', 1.8)).join(''),
      fruit: () => circ(70, 72, 46, '#5a2a5a') + Array.from({ length: 7 }, (_, i) => path(`M${44 + i * 8} ${50 + (i % 3) * 14} q6 4 12 0`, 'none', '#3a1a3a', 1)).join('') + gloss(54, 50, 10, 6) + circ(150, 72, 42, '#5a2a5a') + circ(150, 72, 34, '#f0c53a') + dotsOn(rnd(71), 26, '#1d1a18', 2.4, 128, 172, 50, 94, 1)
    },
    jackfruit: {
      leaf: () => line(4, 60, 24, 60, '#5b5a3a', 2.5) + leaf({ x: 22, y: 60, L: 150, W: 70, a: 0, prof: 'obovate', fill: '#2a5e30', veins: 7, vein: '#9dbb80' }) + gloss(100, 46, 34, 5, 0) +
        path('M112 118 Q130 108 140 90 Q154 88 150 104 Q166 96 182 100 Q196 110 180 118 Q192 132 174 134 Q156 138 150 124 Q140 140 126 132 Q124 124 112 118Z', '#4f8a44') + line(96, 118, 184, 116, '#cfe3a8', 1.4),
      bark: () => { let s = trunk('#7d7a6e', 20, 100) + fissures(rnd(81), '#4e4a40', 6, 24, 96, 0.5) + latex(40, 24) + latex(62, 40, 1.1);
        s += path('M98 30 Q128 34 138 46', 'none', '#6a5a3a', 6) + ell(144, 88, 36, 44, '#9ab53c') + scales(144, 88, 36, 44, '#a9c450', '#5a6a20', 7) + gloss(132, 64, 7, 10); return s; },
      fruit: () => ell(100, 74, 84, 54, '#9ab53c') + Array.from({ length: 140 }, (_, i) => { const r = rnd(900 + i), a = r() * 6.28, d = Math.sqrt(r()) * 0.92, x = 100 + Math.cos(a) * 84 * d, y = 74 + Math.sin(a) * 54 * d; return `<path d="M${P(x)} ${P(y - 3)} l3 1.5 l0 3 l-3 1.5 l-3 -1.5 l0 -3z" fill="#b2c95a" stroke="#5a6a20" stroke-width=".6"/>`; }).join('')
    },
    starfruit: {
      leaf: () => { let s = line(6, 100, 194, 40, '#6a7a3a', 1.6); for (let i = 1; i < 5; i++) { const x = 6 + i * 40, y = 100 - i * 13; s += leaf({ x, y, L: 36, W: 20, a: -110, fill: '#3f7d45', veins: 2 }) + leaf({ x, y, L: 36, W: 20, a: 50, fill: '#3f7d45', veins: 2 }); } return s + leaf({ x: 190, y: 42, L: 10, W: 1, veins: 0 }); },
      bark: () => trunk('#8f8a7c') + dotsOn(rnd(91), 16, '#a7a294', 2.4),
      fruit: () => { let s = path('M14 74 Q40 40 104 36 Q146 38 162 66 Q166 74 162 82 Q146 110 104 112 Q40 108 14 74Z', '#e8c53a') + path('M14 74 Q60 24 150 46', 'none', OL, 1.4) + path('M14 74 Q60 124 150 102', 'none', OL, 1.4);
        s += path('M14 74 Q60 24 150 46 Q100 50 14 74Z', '#f4d75a') + path('M14 74 Q80 62 162 70 L162 78 Q80 84 14 74Z', '#c9a828') + path('M14 74 Q70 98 150 102 Q100 112 14 74Z', '#d8b430') + gloss(80, 56, 36, 4, -6);
        const star = Array.from({ length: 10 }, (_, i) => { const a = -1.5708 + i * 0.6283, rr = i % 2 ? 9 : 24; return `${P(174 + Math.cos(a) * rr)} ${P(30 + Math.sin(a) * rr)}`; });
        return s + path('M' + star.join(' L') + 'Z', '#f2da6a') + [0, 1, 2, 3, 4].map(k => ell(174 + Math.cos(k * 1.2566) * 6, 30 + Math.sin(k * 1.2566) * 6, 1.6, 2.6, '#8a6a20', k * 72)).join(''); }
    },
    soursop: {
      leaf: () => line(4, 74, 22, 74, '#5b5a3a', 2.5) + leaf({ x: 20, y: 74, L: 172, W: 64, a: 0, prof: 'obovate', fill: '#2f6a36', veins: 8, vein: '#a3c48a' }) + gloss(110, 60, 40, 5, 0),
      bark: () => trunk('#857565') + dotsOn(rnd(101), 40, '#c9bda8', 1.8),
      fruit: () => path('M24 50 C24 10 84 8 104 30 C134 60 124 130 74 132 C34 132 24 90 24 50Z', '#4f7a3a') + Array.from({ length: 34 }, (_, i) => { const r = rnd(200 + i), x = 34 + r() * 76, y = 26 + r() * 96; return path(`M${P(x)} ${P(y)} q6 -2 6 -10`, 'none', '#2d4a24', 2.6, 'stroke-linecap="round"'); }).join('') +
        ell(160, 76, 32, 48, '#4f7a3a') + ell(160, 76, 28, 44, '#f4f1e6') + Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 6.28; return path(`M160 76 q${P(Math.cos(a + 0.3) * 12)} ${P(Math.sin(a + 0.3) * 20)} ${P(Math.cos(a) * 26)} ${P(Math.sin(a) * 42)}`, 'none', '#d9d2bc', 0.9); }).join('') + [[150, 52], [170, 60], [146, 80], [174, 88], [156, 104], [168, 110], [160, 40]].map(([x, y]) => ell(x, y, 3, 5, '#1d1a18')).join('')
    },
    dragonfruit: {
      leaf: () => { let s = path('M10 60 Q100 52 190 60 L190 84 Q100 92 10 84Z', '#5c9a54') + path('M10 72 Q100 72 190 72', 'none', '#3f7a3a', 2); for (let i = 0; i < 7; i++) { const x = 22 + i * 26; s += circ(x, 58 - Math.sin(i) * 1, 3, '#d9d0b0', OL, 0.6) + line(x, 55, x - 3, 47, OL, 0.8) + line(x, 55, x + 3, 47, OL, 0.8) + circ(x + 13, 86, 3, '#d9d0b0', OL, 0.6) + line(x + 13, 89, x + 10, 97, OL, 0.8); } return s; },
      bark: () => path('M60 -2 Q66 30 58 60 Q66 90 60 142 L140 142 Q134 90 142 60 Q134 30 140 -2Z', '#5c9a54') + line(100, -2, 100, 142, '#3f7a3a', 3) + [20, 60, 100].map(y => path(`M60 ${y} q-14 4 -24 18 M60 ${y + 4} q-10 10 -12 22`, 'none', '#a58a5a', 1.6)).join(''),
      fruit: () => { let s = ell(72, 80, 46, 54, '#d0306a');
        [[-1, -24], [1, -30], [-1, 6], [1, 0], [-1, 34], [1, 30], [0, -40], [0, 8]].forEach(([sd, dy]) => { const x = 72 + sd * 24, y = 80 + dy, tx = x + sd * 36 + (sd ? 0 : 6), ty = y - 24;   // each scale ends in its own green tip
          s += path(`M${x - 9} ${y + 8} Q${x + sd * 20} ${y - 2} ${tx} ${ty} Q${x + sd * 6} ${y - 14} ${x + 9} ${y - 6}Z`, '#d8407a') + path(`M${P(tx + (x - tx) * 0.3 - 3)} ${P(ty + (y - ty) * 0.3 - 2)} L${tx} ${ty} L${P(tx + (x - tx) * 0.3 + 3)} ${P(ty + (y - ty) * 0.3 + 2)}Z`, '#7ab04a', OL, 0.8); });
        return s + ell(160, 80, 32, 42, '#d0306a') + ell(160, 80, 27, 37, '#fbf6f2') + dotsOn(rnd(111), 40, '#1d1a18', 1.1, 140, 180, 50, 110, 1); }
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
      fruit: () => [[34, -10], [72, 0], [110, 12]].map(([x, a]) => `<g transform="rotate(${a} ${x} 70)">${path(`M${x - 8} 40 C${x - 12} 80 ${x - 4} 110 ${x} 122 C${x + 4} 110 ${x + 12} 80 ${x + 8} 40Z`, '#d8282a')}${gloss(x - 3, 70, 2, 16, 0)}${path(`M${x - 9} 40 q9 -8 18 0`, '#4a7a2a')}${line(x, 34, x, 20, '#4a7a2a', 2.5)}</g>`).join('') +
        path('M140 26 C132 70 154 116 166 136 C178 116 196 70 188 26Z', '#d8282a') + path('M147 34 C143 70 156 104 165 120 C174 104 185 70 181 34Z', '#f08a72', OL, 0.8) + path('M157 30 Q160 70 165 98 Q170 70 171 30Z', '#f6e2c0', OL, 0.9) +
        [[158, 44], [170, 50], [160, 60], [169, 68], [161, 76], [167, 84], [152, 52], [177, 62], [164, 92]].map(([x, y]) => circ(x, y, 3.2, '#f4e6a8', '#8a7030', 0.8)).join('') + path('M140 26 q24 -10 48 0', '#4a7a2a') + line(164, 20, 164, 4, '#4a7a2a', 3)
    },
    aloe: {
      leaf: () => { let s = leaf({ x: 6, y: 96, L: 192, W: 44, a: -14, prof: 'sword', fill: '#6f9e7c', veins: 0, vein: '#8fb89a' }); for (let i = 1; i < 14; i++) { const t = i / 14, w = PROF.sword(t) * 22; const p1 = tr(6, 96, -14 * Math.PI / 180, t * 192, -w), p2 = tr(6, 96, -14 * Math.PI / 180, t * 192, w); s += thorn(p1[0], p1[1], -110, 4, '#e8e6c8') + thorn(p2[0], p2[1], 70, 4, '#e8e6c8'); } return s + dotsOn(rnd(131), 18, '#d8e8d8', 2.2, 30, 150, 64, 92, 1.6); },
      bark: () => ell(100, 70, 80, 38, '#6f9e7c') + ell(100, 70, 72, 31, '#d9c35a', 0, 'none') + ell(100, 70, 66, 26, '#e6f2e6', 0, '#b8d0b8', 1) + gloss(80, 62, 26, 6, 0),
      fruit: () => line(100, 140, 100, 30, '#7a8a5a', 3) + Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i % 2 ? 30 : -30} ${100} ${30 + i * 7})">${ell(100 + (i % 2 ? 10 : -10), 30 + i * 7, 4, 11, '#f2c03a')}</g>`).join('')
    },
    ginger: {
      leaf: () => line(100, 140, 100, 0, '#6d9a4a', 3) + Array.from({ length: 8 }, (_, i) => leaf({ x: 100, y: 130 - i * 16, L: 78, W: 18, a: i % 2 ? -18 : -162, prof: 'lance', fill: '#5c9a4a', veins: 0 })).join(''),
      bark: () => soil + [80, 100, 120].map(x => `<rect x="${x - 6}" y="0" width="12" height="96" fill="#7aa04a" stroke="${OL}"/>` + [20, 50, 80].map(y => line(x - 6, y, x + 6, y - 8, '#4a7a2a', 1)).join('')).join(''),
      fruit: () => soil + path('M22 108 C20 88 56 90 70 98 C72 70 104 70 108 96 C120 82 146 84 146 102 C164 104 166 124 146 128 C120 120 100 134 66 128 C40 128 24 122 22 108Z', '#d8b46e') + [[50, 108], [90, 112], [128, 108], [88, 90]].map(([x, y]) => path(`M${x - 8} ${y} q8 6 16 0`, 'none', '#9a7a3a', 1.4)).join('') +
        ell(170, 56, 24, 22, '#d8b46e') + ell(170, 56, 20, 18, '#f2d870') + ell(170, 56, 9, 8, '#e8c450') + line(152, 104, 164, 80, OL, 0.8, 'stroke-dasharray="3 3"')
    },
    marigold: {
      leaf: () => { let s = line(6, 74, 194, 74, '#5a8a3a', 1.6); for (let i = 1; i < 8; i++) s += leaf({ x: 6 + i * 23, y: 74, L: 34, W: 9, a: -68, prof: 'lance', fill: '#4a8a41', veins: 0, serr: 8, amp: 0.25 }) + leaf({ x: 6 + i * 23, y: 74, L: 34, W: 9, a: 68, prof: 'lance', fill: '#4a8a41', veins: 0, serr: 8, amp: 0.25 }); return s + dotsOn(rnd(141), 20, '#2a4a20', 0.9, 20, 180, 50, 98, 1); },
      bark: () => { const d = 'M100 142 L100 72 L62 4 M100 72 L148 4'; return path(d, 'none', OL, 16) + path(d, 'none', '#5e8a3e', 13.5) + [-4, 0, 4].map(k => path(`M${100 + k} 142 L${100 + k} 72 L${62 + k} 4 M${100 + k} 72 L${148 + k} 4`, 'none', '#a9c870', 1)).join(''); },
      fruit: () => { let s = ''; for (let r = 4; r >= 0; r--) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28 + r * 0.3; s += ell(100 + Math.cos(a) * r * 11, 70 + Math.sin(a) * r * 11, 13 - r, 9 - r * 0.6, r % 2 ? '#f5a224' : '#f2c62e', a * 57, '#b26a10', 0.8); } return s; }
    },
    bamboo: {
      leaf: () => { let s = line(2, 116, 116, 100, '#8a9a48', 3) + [[24, 113, -40, 76], [52, 109, 34, 70], [76, 106, -26, 84], [110, 101, 6, 62]].map(([x, y, a, L]) => leaf({ x, y, L, W: 17, a, prof: 'lance', fill: '#6aa04a', veins: 0, vein: '#cfe3a0' })).join('');
        s += circ(148, 48, 44, '#8fbf5a', '#6d4e28', 3);   // held to the light
        for (let x = 112; x <= 184; x += 8) { const h = Math.sqrt(Math.max(0, 42 * 42 - (x - 148) ** 2)); s += line(x, 48 - h, x, 48 + h, '#4f7f30', 1.4); }
        for (let y = 14; y <= 84; y += 7) { const w = Math.sqrt(Math.max(0, 42 * 42 - (y - 48) ** 2)); s += line(148 - w, y, 148 + w, y, '#e0f0b8', 0.8); }
        return s + line(92, 92, 118, 76, OL, 0.8, 'stroke-dasharray="3 3"'); },
      bark: () => cane(100, 52, '#8fbf4a', '#6a9a3a', 44, 30) + `<path d="M128 30 L150 34 L146 74 L128 72Z" fill="#c9a66b" stroke="${OL}"/>` + dotsOn(rnd(151), 26, '#3a2a1a', 0.8, 130, 146, 36, 72, 2.5),
      fruit: () => soil + path('M80 96 L92 20 L108 20 L120 96Z', '#d8c88a') + [36, 54, 72, 88].map(y => path(`M${82 + (96 - y) * 0.15} ${y} L${118 - (96 - y) * 0.15} ${y - 6}`, 'none', '#8a6a3a', 1.4)).join('') + path('M92 20 L100 4 L108 20Z', '#a6b45a')
    },
    sisal: {
      leaf: () => line(100, 140, 100, 104, '#6b8a3a', 3) + heart({ x: 100, y: 62, s: 56, sx: 1.15, sy: 1.05, fill: '#4f8a4a', vein: '#c9dca8' }),
      bark: () => trunk('#7a6a52') + fissures(rnd(161), '#4a3e30', 5, 58, 142, 0.5) + path('M82 10 L118 10 L114 92 L86 92Z', '#efe3c2') + Array.from({ length: 9 }, (_, i) => line(86 + i * 3.5, 12, 88 + i * 3, 90, '#c9b48a', 0.9)).join('') +
        path('M86 92 Q70 112 60 140 M94 92 Q86 118 82 140 M104 92 Q110 120 118 140 M112 92 Q132 110 146 136', 'none', '#e8d9b0', 2.6),
      fruit: () => { const cup = (x, c, c2) => path(`M${x - 34} 40 C${x - 34} 88 ${x - 14} 104 ${x} 106 C${x + 14} 104 ${x + 34} 88 ${x + 34} 40Z`, c) + ell(x, 40, 34, 15, c2) + ell(x, 43, 13, 7, '#7a1f2a') + line(x, 43, x + 2, 22, '#f6e8a0', 3) + path(`M${x - 12} 102 L${x} 122 L${x + 12} 102 Q${x} 112 ${x - 12} 102Z`, '#6a8a3a') + line(x, 116, x, 138, '#6a8a3a', 3);
        let s = cup(40, '#f2d02e', '#f7df55') + cup(112, '#e8742a', '#f08c44');
        s += line(172, 138, 172, 96, '#6a8a3a', 3) + ell(172, 78, 20, 22, '#8a7a4a') + [-1, 0, 1].map(k => path(`M172 56 Q${172 + k * 24} 74 172 100`, 'none', '#5a4a28', 1.4)).join('');
        for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; s += line(172 + Math.cos(a) * 20, 78 + Math.sin(a) * 22, 172 + Math.cos(a) * 25, 78 + Math.sin(a) * 27, '#c9b88a', 0.8); } return s; }
    },
    sugarcane: {
      leaf: () => { let s = leaf({ x: 4, y: 116, L: 196, W: 22, a: -24, prof: 'linear', fill: '#76a84c', veins: 0, vein: '#f2f2e0' }); const A = -24 * Math.PI / 180;
        for (let i = 3; i < 46; i++) { const t = i / 48, w = PROF.linear(t) * 11; [-1, 1].forEach(sd => { const a = tr(4, 116, A, t * 196, sd * w), b = tr(4, 116, A, t * 196 + 5, sd * (w + 4)), c = tr(4, 116, A, t * 196 + 4, sd * w); s += path(`M${P(a[0])} ${P(a[1])} L${P(b[0])} ${P(b[1])} L${P(c[0])} ${P(c[1])}Z`, '#d8e8b0', OL, 0.5); }); } return s; },
      bark: () => cane(100, 46, '#c9b85a', '#8a7a3a', 38, 14) + [14, 52, 90, 128].map((y, i) => ell(i % 2 ? 114 : 86, y - 9, 4, 6, '#8a7a3a', 0, OL, 0.8) + dotsOn(rnd(170 + i), 8, '#6a5a2a', 0.9, 78, 122, y + 3, y + 7, 1)).join('') + `<rect x="77" y="-2" width="46" height="144" fill="#d8e4f0" opacity=".25"/>`,
      fruit: () => `<rect x="20" y="50" width="160" height="44" rx="6" fill="#f4f0dc" stroke="${OL}"/>` + Array.from({ length: 16 }, (_, i) => line(24 + i * 10, 54, 28 + i * 10, 90, '#d8d0a8', 1)).join('') + path('M20 50 L180 50 L180 56 L20 56Z', '#c9b85a') + path('M20 88 L180 88 L180 94 L20 94Z', '#c9b85a') + drop(100, 100)
    },
    fan_palm: {
      leaf: () => { let s = ''; for (let i = 0; i < 22; i++) { const a = (-200 + i * 10.5) * Math.PI / 180, q = (da, r) => `${P(100 + Math.cos(a + da) * r)} ${P(108 + Math.sin(a + da) * r)}`;
          s += path(`M100 108 L${q(-0.015, 66)} L${q(0.09, 98)} L${q(0.195, 66)}Z`, i % 2 ? '#3f7f3a' : '#4f9446', OL, 0.8) + path(`M100 108 L${q(0.09, 90)}`, 'none', '#2a5a2a', 0.8); }   // joined near the stalk, free points at the edge
        return s + line(100, 108, 100, 142, '#6a6a3a', 5) + [116, 125, 134].map(y => thorn(98, y, 200, 7, '#3a2a1a') + thorn(102, y + 3, -20, 7, '#3a2a1a')).join(''); },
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
      bark: () => { let s = `<rect x="90" y="-2" width="20" height="144" fill="#7a7064" stroke="${OL}"/>`;
        [[24, 62], [70, 80], [118, 94]].forEach(([y, w]) => { s += path(`M92 ${y + 4} L${100 - w} ${y - 2} M108 ${y + 4} L${100 + w} ${y - 2}`, 'none', OL, 6) + path(`M92 ${y + 4} L${100 - w} ${y - 2} M108 ${y + 4} L${100 + w} ${y - 2}`, 'none', '#7a7064', 4);
          for (let x = -w; x <= w; x += 14) { if (Math.abs(x) > 14) s += ell(100 + x, y - 8, 10, 5, '#3f7f3a', (x % 28 ? 20 : -20), OL, 0.7); } }); return s; },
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
      fruit: () => { let s = line(100, 138, 100, 112, '#7a3f5a', 4) + path('M92 114 C94 90 70 62 40 50 L160 50 C130 62 106 90 108 114Z', '#d860a8');
        const rim = Array.from({ length: 41 }, (_, i) => { const a = i / 40 * 6.28, k = 1 + 0.07 * Math.cos(a * 5); return `${P(100 + Math.cos(a) * 62 * k)} ${P(48 + Math.sin(a) * 30 * k)}`; });
        s += path('M' + rim.join(' L') + 'Z', '#e478b8'); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; s += line(100, 50, 100 + Math.cos(a) * 58, 48 + Math.sin(a) * 28, '#b04888', 2); }
        return s + ell(100, 50, 18, 9, '#6a2a5a') + line(100, 50, 100, 38, '#f6e8f0', 2) + circ(100, 36, 2.5, '#f6e8f0'); }
    },
    scaevola: {
      leaf: () => [[-40, 0], [-15, 4], [10, -2], [35, 3], [60, -4]].map(([a, d], i) => leaf({ x: 100, y: 120, L: 100 - i * 4, W: 40, a: -90 + a, prof: 'obovate', fill: '#86b86a', veins: 3, vein: '#cfe6b8' })).join('') + `<rect x="94" y="118" width="12" height="24" fill="#c9c5a0" stroke="${OL}"/>`,
      bark: () => { let s = path('M60 142 L60 66 L72 56 L84 68 L96 54 L104 66 L104 142Z', '#b8b49a') + [96, 122].map(y => ell(82, y, 9, 4, '#d8d4b8')).join('') + path('M66 64 Q72 58 82 66 Q92 56 98 62 L96 80 Q82 74 68 80Z', '#fbf8ea', OL, 0.8);   // the stem, snapped
        s += path('M96 40 L110 28 L120 42 L132 30 L140 40 L130 -2 L90 -2Z', '#b8b49a') + circ(160, 100, 28, '#b8b49a') + circ(160, 100, 20, '#fbf8ea') + dotsOn(rnd(9), 30, '#d8d2bc', 1.4, 146, 174, 86, 114, 1); return s; },
      fruit: () => { let s = ''; for (let k = 0; k < 5; k++) { const a = (-160 + k * 35) * Math.PI / 180; s += ell(60 + Math.cos(a) * 26, 80 + Math.sin(a) * 26, 9, 22, '#fbfaf3', a * 57 + 90); } return s + circ(60, 80, 6, '#e8e0a0') + circ(140, 74, 18, '#f6f4ee') + circ(166, 90, 14, '#f6f4ee') + gloss(134, 68, 5, 3); }
    },
    cerbera: {
      leaf: () => { let s = ''; for (let k = 0; k < 8; k++) s += leaf({ x: 100, y: 120, L: 104, W: 26, a: -165 + k * 21, prof: 'lance', fill: '#2e6a33', veins: 8, vein: '#b8d8a0' }); return s + circ(100, 120, 7, '#6a5a3a') + latex(100, 124, 1); },
      bark: () => trunk('#8a8478') + dotsOn(rnd(331), 20, '#a8a294', 2) + latex(86, 40, 1.4) + latex(112, 80, 1.2) + latex(96, 100) ,
      fruit: () => ell(60, 78, 32, 44, '#6f9a3a') + gloss(50, 60, 8, 14) + ell(140, 78, 32, 44, '#4a1f3a') + ell(140, 78, 22, 32, '#c8b088') + ell(140, 78, 12, 20, '#f2ecd8') + line(60, 34, 62, 14, '#5b6b32', 3) + line(140, 34, 142, 14, '#5b6b32', 3)
    },
    jatropha: {
      leaf: () => { const d = 'M100 108 C76 120 40 118 30 92 Q48 84 52 74 C30 62 36 36 56 30 Q68 46 78 46 C78 24 90 10 100 4 C110 10 122 24 122 46 Q132 46 144 30 C164 36 170 62 148 74 Q152 84 170 92 C160 118 124 120 100 108Z';
        return line(100, 140, 100, 106, '#7a8a5a', 3) + path(d, '#4f8f46') + [[100, 8], [56, 34], [144, 34], [36, 93], [164, 93]].map(([x, y]) => line(100, 104, x, y, '#cfe3a8', 1.3)).join(''); },
      bark: () => trunk('#9aa58e', 70, 130) + latex(96, 50, 1.2).replace('#fbfaf3', '#eef4f0') + dotsOn(rnd(341), 12, '#b8c0aa', 2, 72, 128),
      fruit: () => { const lobes = (x, c) => ell(x - 17, 80, 22, 30, c, -12) + ell(x + 17, 80, 22, 30, c, 12) + ell(x, 78, 21, 34, c);
        let s = line(50, 46, 50, 20, '#6a8a3a', 3) + lobes(50, '#e8c83a') + gloss(38, 66, 5, 10);
        s += [[-26, -30], [0, 16], [26, -30]].map(([dx, rot], i) => ell(130 + dx, i === 1 ? 100 : 66, 15, 26, '#d8b430', dx * 1.4)).join('');   // split into three
        return s + [[108, 68], [152, 68], [130, 100]].map(([x, y]) => ell(x, y, 9, 15, '#1e1a18', (x - 130)) + gloss(x - 3, y - 6, 2, 4)).join(''); }
    },
    alocasia: {
      leaf: () => line(104, 140, 100, 112, '#5b8a4a', 5) + heart({ x: 100, y: 64, s: 66, sx: 0.9, sy: 1.15, a: 180, fill: '#3f8a45', vein: '#cfe6b8' }) + circ(100, 112, 4, '#cfe6b8'),
      bark: () => `<rect x="70" y="-2" width="60" height="144" fill="#9a8a6a" stroke="${OL}"/>` + [10, 34, 58, 82, 106, 130].map(y => path(`M70 ${y} Q100 ${y + 10} 130 ${y}`, 'none', '#6a5a3a', 2)).join('') + `<rect x="70" y="-2" width="10" height="144" fill="#000" opacity=".12"/>`,
      fruit: () => { let s = soil + `<rect x="30" y="20" width="52" height="80" rx="8" fill="#9a8a6a" stroke="${OL}"/>` + [36, 56, 76].map(y => path(`M30 ${y} Q56 ${y + 8} 82 ${y}`, 'none', '#6a5a3a', 1.6)).join('');
        s += circ(142, 62, 46, '#f6f0dc', '#6d4e28', 3); const r = rnd(12); for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 32, x = 142 + Math.cos(a) * d, y = 62 + Math.sin(a) * d, b = r() * 3.14, dx = Math.cos(b) * 11, dy = Math.sin(b) * 11;
          s += path(`M${P(x - dx)} ${P(y - dy)} L${P(x - dy * 0.1)} ${P(y + dx * 0.1)} L${P(x + dx)} ${P(y + dy)} L${P(x + dy * 0.1)} ${P(y - dx * 0.1)}Z`, '#fff', '#5a6a7a', 0.7); }   // needle crystals, much enlarged
        return s + line(82, 50, 98, 56, OL, 0.8, 'stroke-dasharray="3 3"'); }
    },
    gloriosa: {
      leaf: () => leaf({ x: 10, y: 90, L: 150, W: 32, a: -12, prof: 'lance', fill: '#5a9a48', veins: 0 }) + path('M156 58 q22 -10 26 6 q2 14 -10 12 q-8 -2 -4 -10', 'none', '#6aa04a', 2.4),
      bark: () => path('M100 142 Q86 70 104 -2', 'none', OL, 6) + path('M100 142 Q86 70 104 -2', 'none', '#6a9a48', 4) + [20, 60, 100].map((y, i) => leaf({ x: 96, y, L: 60, W: 12, a: i % 2 ? -20 : -160, prof: 'lance', fill: '#5a9a48', veins: 0 }) + path(`M${i % 2 ? 152 : 40} ${y - 20} q${i % 2 ? 10 : -10} -8 ${i % 2 ? 14 : -14} 4`, 'none', '#6aa04a', 1.6)).join(''),
      fruit: () => { let s = line(66, 100, 66, 66, '#5a8a3a', 3);
        for (let k = 0; k < 6; k++) { const sd = k % 2 ? 1 : -1, sp = [10, 26, 44][k >> 1], x = 66 + sd * sp, y = 8 + (k >> 1) * 9;   // six wavy petals bent back and up
          const d = `M66 64 C${66 + sd * sp} 68 ${x + sd * 12} ${y + 40} ${x} ${y + 26} S${x + sd * 8} ${y + 8} ${x - sd * 2} ${y}`;
          s += path(d, 'none', OL, 11, 'stroke-linecap="round"') + path(d, 'none', '#e8402a', 9, 'stroke-linecap="round"') + path(`M66 64 C${66 + sd * sp * 0.8} 68 ${x + sd * 6} ${y + 44} ${x} ${y + 32}`, 'none', '#f2c02e', 4, 'stroke-linecap="round"'); }
        for (let k = -2; k <= 2; k++) s += line(66, 66, 66 + k * 17, 88 - Math.abs(k) * 3, '#8aa84a', 1.4) + ell(66 + k * 17, 89 - Math.abs(k) * 3, 4, 2.2, '#e8b830');   // long stamens spreading below
        return s + soil.replace('y="92"', 'y="100"') + path('M130 104 L150 132 L170 104', 'none', OL, 13) + path('M130 104 L150 132 L170 104', 'none', '#f4eed8', 10); }
    },
    abrus: {
      leaf: () => { let s = line(6, 74, 194, 74, '#6a8a3a', 1.4); for (let i = 0; i < 12; i++) { const x = 14 + i * 15; s += ell(x, 66, 6, 8, '#6aa84a', 0, OL, 0.7) + ell(x, 82, 6, 8, '#6aa84a', 0, OL, 0.7); } return s; },
      bark: () => { let s = `<rect x="93" y="-2" width="14" height="144" fill="#a58a5a" stroke="${OL}"/>`;   // round another plant's stem
        for (let i = -1; i < 4; i++) { const y = i * 40 + 10, d = `M84 ${y} C84 ${y + 12} 116 ${y + 8} 116 ${y + 20}`; s += path(d, 'none', OL, 5) + path(d, 'none', '#7a8a4a', 3) + path(`M116 ${y + 20} q0 7 -8 9 M92 ${y + 36} q-8 1 -8 4`, 'none', '#66763a', 3); } return s; },
      fruit: () => path('M30 90 Q60 40 110 52 Q70 66 30 90Z', '#c9a87a') + [[56, 70], [74, 64], [92, 58]].map(([x, y]) => ell(x, y, 7, 5.5, '#d8282a') + circ(x - 4, y, 2.6, '#111')).join('') + [[140, 76], [168, 90], [150, 110]].map(([x, y]) => ell(x, y, 13, 10, '#d8282a') + ell(x - 8, y, 5, 6, '#111') + gloss(x + 3, y - 4, 4, 2)).join('')
    },
    thespesia: {
      leaf: () => line(100, 140, 100, 104, '#6b8a3a', 3) + heart({ x: 100, y: 62, s: 56, sx: 1.0, sy: 1.12, fill: '#2f7a3a', vein: '#c9dca8' }) + gloss(84, 40, 22, 6, -10),
      bark: () => trunk('#7a6a52') + fissures(rnd(361), '#4a3e30', 6, 58, 142, 0.5) + path('M84 20 L116 20 L112 96 L88 96Z', '#efe3c2') + Array.from({ length: 8 }, (_, i) => line(88 + i * 3.5, 22, 90 + i * 3, 94, '#c9b48a', 0.9)).join(''),
      fruit: () => { const fl = (x, c) => circ(x, 66, 30, c) + [0, 1, 2, 3, 4].map(i => line(x, 66, x + Math.cos(i * 1.257) * 29, 66 + Math.sin(i * 1.257) * 29, '#00000033', 1)).join('') + circ(x, 66, 10, '#7a1f2a') + line(x, 66, x, 52, '#f6e8a0', 2.5);
        return fl(34, '#f2d02e') + fl(100, '#e898a0') + line(62, 112, 74, 112, OL, 1.4) + path('M72 108 L80 112 L72 116Z', OL) + ell(166, 82, 29, 21, '#6a7a3a') + [0, 1, 2, 3, 4].map(i => line(166, 82, 166 + Math.cos(i * 1.257) * 27, 82 + Math.sin(i * 1.257) * 19, '#4a5a2a', 1)).join('') + path('M146 64 l8 -14 l12 10 l10 -12 l8 14', '#8a9a4a', OL, 1) + line(166, 52, 166, 30, '#6a5a3a', 3); }
    },
    casuarina: {
      leaf: () => { let s = ''; const twig = (x, w, n) => { let t = ''; for (let k = 0; k < n; k++) { const y = 4 + k * 34; t += `<rect x="${x - w / 2}" y="${y}" width="${w}" height="34" rx="3" fill="#86a06a" stroke="${OL}"/>`; for (let i = 0; i < 4; i++) t += line(x - w / 2 + w * (i + 0.7) / 4.6, y + 9, x - w / 2 + w * (i + 0.7) / 4.6, y + 32, '#5f7a48', 1); for (let i = 0; i < 5; i++) { const tx = x - w / 2 + w * i / 5; t += path(`M${P(tx)} ${y + 1} l${P(w / 10)} 9 l${P(w / 10)} -9Z`, '#e8e0c0', OL, 0.8); } } return t; };   // the ring of tooth leaves at every joint, much enlarged
        for (let i = 0; i < 9; i++) s += path(`M${14 + i * 9} 2 Q${10 + i * 9} 70 ${4 + i * 11} 136`, 'none', i % 2 ? '#74905f' : '#86a06a', 2.6);
        return s + twig(150, 44, 4); },
      bark: () => trunk('#6e6256') + fissures(rnd(411), '#3e352c', 12, 58, 142, 0.7) + dotsOn(rnd(412), 14, '#948674', 2.4),
      fruit: () => { let s = line(66, 4, 66, 26, '#5f7a48', 4) + ell(66, 76, 36, 52, '#7a5a3a'); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const y = 40 + j * 14.5, w = Math.sqrt(1 - ((y - 76) / 52) ** 2) * 34, x = 66 + ((i + (j % 2 ? 0.5 : 0)) / 3.5 - 0.5) * w * 1.7; s += path(`M${P(x - 6)} ${P(y)} Q${P(x)} ${P(y - 7)} ${P(x + 6)} ${P(y)} Q${P(x)} ${P(y + 7)} ${P(x - 6)} ${P(y)}Z`, '#3e2c1c', '#b08a5a', 1.2); }
        return s + [[136, 50, -20], [164, 92, 25]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">` + ell(x, y - 14, 9, 22, '#e8d8b0') + line(x, y - 32, x, y, '#b89a6a', 1) + ell(x, y + 10, 6, 9, '#8a6a42') + '</g>').join(''); }   // the winged nutlets that fall out of the open valves
    },
    fish_poison: {
      leaf: () => leaf({ x: 100, y: 140, L: 136, W: 88, a: -90, prof: 'obovate', fill: '#2f7a3a', vein: '#e0b8b0', veins: 9 }) + gloss(78, 44, 24, 8, -70),
      bark: () => trunk('#5e4c3c') + fissures(rnd(421), '#34281e', 7, 58, 142, 0.6) + [[70, 24], [112, 40], [84, 74], [122, 92], [74, 116]].map(([x, y]) => path(`M${x} ${y} q9 -5 18 1 q3 9 -4 14 q-10 2 -15 -4Z`, '#7a6450', '#34281e', 1)).join(''),
      fruit: () => { const box = (x, c) => path(`M${x - 36} 44 Q${x} 26 ${x + 36} 44 Q${x + 42} 62 ${x + 14} 116 Q${x} 128 ${x - 14} 116 Q${x - 42} 62 ${x - 36} 44Z`, c); let s = line(50, 36, 50, 6, '#6a7a3a', 4) + box(50, '#8a9a48') + line(50, 36, 50, 118, '#5f6e30', 1.6) + path('M42 118 Q50 138 58 118', '#6a7a3a') + gloss(32, 62, 6, 15, 10);
        return s + box(148, '#8a6a42') + path('M120 52 Q148 40 176 52 Q178 64 158 104 Q148 112 138 104 Q118 64 120 52Z', '#d8c098', OL, 1) + ell(148, 72, 15, 22, '#f2e8d0') + gloss(142, 62, 4, 8); }   // whole, and cut open: corky husk with one seed
    },
    purslane: {
      leaf: () => line(20, 128, 180, 24, '#a8524a', 11) + [[58, 103], [104, 73], [150, 44]].map(([x, y]) => [-140, -88, 20, 62].map((a, k) => leaf({ x, y, L: 40 + (k % 2) * 6, W: 24, a, prof: 'obovate', fill: k % 2 ? '#6aa04a' : '#7fb258', veins: 0 })).join('') + circ(x, y, 6, '#8a3e3a')).join('') + gloss(120, 60, 18, 2, -33),
      bark: () => `<rect x="76" y="-2" width="48" height="144" fill="#b05a4e" stroke="${OL}" stroke-width="1.2"/><rect x="84" y="-2" width="9" height="144" fill="#fff" opacity=".28"/>` + [36, 100].map(y => ell(100, y, 28, 8, '#8a3e3a') + ell(68, y - 8, 14, 8, '#7fb258', -20) + ell(132, y - 8, 14, 8, '#6aa04a', 20)).join('') + drop(100, 58),
      fruit: () => { let s = ''; for (let k = 0; k < 5; k++) { const a = (k * 72 - 90) * Math.PI / 180, x = 56 + Math.cos(a) * 24, y = 66 + Math.sin(a) * 24; s += heart({ x, y, s: 19, a: k * 72 + 0, fill: '#f2d02e', veins: false }); } s += circ(56, 66, 9, '#e8a820') + dotsOn(rnd(431), 9, '#8a5a10', 1, 50, 62, 60, 72, 1);
        s += path('M118 92 Q118 128 142 130 Q166 128 166 92Z', '#a8b868') + ell(142, 92, 24, 8, '#d8d8a0') + dotsOn(rnd(432), 16, '#1e1a18', 2.2, 126, 158, 88, 97, 1.2);   // the open capsule full of black seeds
        return s + path('M122 52 Q124 24 146 18 Q166 26 168 50 Q144 62 122 52Z', '#96a858') + line(145, 58, 145, 78, OL, 0.9, 'stroke-dasharray="3 3"'); }   // its lid, lifted off
    },
    mangrove: {
      leaf: () => line(100, 140, 100, 112, '#6b7a3a', 3) + leaf({ x: 100, y: 112, L: 92, W: 44, a: -90, prof: 'ovate', fill: '#2f6a34', vein: '#bcd8a0', veins: 7 }) + line(100, 20, 100, 12, '#2a3a20', 1.6) + gloss(88, 60, 16, 5, -80) + [[70, 80], [128, 74], [96, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#3a2a1a" stroke="none"/>`).join(''),
      bark: () => { let s = `<rect x="84" y="-2" width="32" height="58" fill="#8a8478" stroke="${OL}"/>`;
        [[-1, 82, 26], [1, 86, 34], [-1, 56, 40], [1, 58, 48], [-1, 30, 52], [1, 28, 62], [-1, 8, 68]].forEach(([sd, w, y]) => { const d = `M${100 + sd * 12} ${y} Q${100 + sd * w * 0.9} ${y - 6} ${100 + sd * w} 128`; s += path(d, 'none', OL, 8) + path(d, 'none', '#8a8478', 6); const r = rnd(w); for (let i = 0; i < 6; i++) { const t = 0.15 + r() * 0.6, u = 1 - t, x = u * u * (100 + sd * 12) + 2 * u * t * (100 + sd * w * 0.9) + t * t * (100 + sd * w), yy = u * u * y + 2 * u * t * (y - 6) + t * t * 128; s += circ(x, yy, 1.3, '#d8d2c0', 'none'); } });
        return s + path('M0 118 Q60 112 120 120 T200 116 V140 H0Z', '#5a4a38') + path('M0 106 Q60 100 120 108 T200 104', 'none', '#8ab8c8', 1.6); },
      fruit: () => path('M4 14 Q100 2 196 18', 'none', '#6a5a3a', 6) + [44, 100, 156].map((x, i) => line(x, 11, x, 24, '#6a5a3a', 2.5) + leaf({ x: x + 4, y: 10, L: 34, W: 16, a: -28, prof: 'ovate', fill: '#2f6a34', veins: 3 }) + ell(x, 31, 8, 10, '#8a6a3a') + path(`M${x - 5} 39 Q${x - 4} 90 ${x} 136 Q${x + 7} 100 ${x + 5} 39Z`, ['#5f7a34', '#6f8a3a', '#55702e'][i])).join('')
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
      leaf: H('A huge, <b>glossy</b>, dark leaf <b>incised</b> (cut deeply) into finger-like <b>lobes</b>; the pale veins stand out.', ['glossy', 'shiny and smooth'], ['lobe', 'a part of a divided leaf'], ['incised', 'cut deeply']),
      bark: H('A smooth grey trunk; any scratch <b>weeps</b> sticky white <b>latex</b>.', ['latex', 'milky sap of some plants'], ['to weep', 'to let liquid out slowly'], ['sticky', 'that sticks to your fingers']),
      fruit: H('A round green fruit the size of a football, its skin a <b>mosaic</b> of small many-sided <b>bumps</b>.', ['mosaic', 'a pattern of many small pieces'], ['bump', 'a small raised area'], ['starchy', 'full of starch'])
    },
    winged_bean: {
      leaf: H('Each leaf has three broad, pointed <b>leaflets</b>: it is <b>trifoliate</b>, like a big bean leaf.', ['trifoliate', 'having three leaflets'], ['leaflet', 'one part of a divided leaf'], ['pointed', 'ending in a sharp tip']),
      bark: H('A <b>climber</b> with a thin green stem that <b>twines</b> round a <b>support</b>; it has no tendrils.', ['to twine', 'to wind around something'], ['support', 'a pole or plant that holds something up'], ['climber', 'a plant that grows upwards on others']),
      fruit: H('Long green <b>pods</b> with four <b>frilly</b> wings; cut across, a pod looks like a square star.', ['pod', 'a long seed case of beans and peas'], ['frilly', 'with wavy, decorated edges'], ['wing', 'a thin flat extension'])
    },
    peanuts: {
      leaf: H('Four oval <b>leaflets</b> in two <b>pairs</b>; at night they <b>fold</b> together.', ['leaflet', 'one part of a divided leaf'], ['pair', 'two things that belong together'], ['to fold', 'to close by bending']),
      bark: H('Low, <b>hairy</b>, <b>sprawling</b> stems. After flowering a stalk, the <b>peg</b>, bends down and pushes into the soil.', ['hairy', 'covered with small hairs'], ['sprawling', 'spreading out untidily'], ['peg', 'the stalk that pushes a peanut pod into the soil']),
      fruit: H('Under the soil ripen <b>netted</b> pods with a <b>waist</b>, each holding two or three seeds (the "nuts").', ['netted', 'marked with a net-like pattern'], ['waist', 'a narrow part in the middle'], ['shell', 'the hard outer case'])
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
      leaf: H('A long, narrow, <b>lance-shaped</b>, leathery leaf. New leaves hang <b>limp</b> and are copper-red: a <b>flush</b> of young growth.', ['lance-shaped', 'long and narrow with a pointed tip (lanceolate)'], ['limp', 'soft and hanging down'], ['flush', 'a burst of new leaves']),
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
      leaf: H('No leaves: the green, three-winged <b>succulent</b> stems do their work. Along the edges sit woolly bumps, <b>areoles</b>, with short <b>spines</b>.', ['areole', 'the small woolly spot on a cactus where spines grow'], ['spine', 'a sharp needle'], ['succulent', 'a plant with thick stems that store water']),
      bark: H('Fleshy, <b>three-angled</b> stems with wavy edges; <b>aerial roots</b> grip the post.', ['three-angled', 'with three sharp edges'], ['aerial root', 'a root growing in the air'], ['fleshy', 'thick and soft']),
      fruit: H('A <b>magenta</b> fruit with green-tipped <b>scales</b> like flames; white flesh full of tiny black seeds.', ['magenta', 'bright pinkish-purple'], ['scale', 'a small flat plate'], ['flame', 'the moving fire of a candle'])
    },
    rambutan: {
      leaf: H('A <b>pinnate</b> leaf with two to four <b>pairs</b> of elliptic, leathery leaflets.', ['pinnate', 'with leaflets on both sides of a stalk'], ['pair', 'a set of two'], ['elliptic', 'oval, widest in the middle']),
      bark: H('Smooth grey-brown bark on a low tree with a <b>spreading</b> <b>crown</b>.', ['spreading', 'growing wide'], ['crown', 'the top branches and leaves of a tree'], ['smooth', 'without lumps']),
      fruit: H('Red oval fruits in <b>clusters</b>, covered in soft, rubbery <b>hairs</b>; inside, a <b>translucent</b> white flesh (the <b>aril</b>) around one seed.', ['cluster', 'a group growing together'], ['translucent', 'letting light through, but not clear'], ['aril', 'the fleshy cover around a seed'])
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
      fruit: H('A tall <b>spike</b> of <b>tubular</b> yellow flowers, full of <b>nectar</b>. Nothing here is food.', ['spike', 'a long stalk with flowers along it'], ['tubular', 'shaped like a tube'], ['nectar', 'sweet liquid in flowers'])
    },
    ginger: {
      leaf: H('Narrow, <b>lance-shaped</b> leaves in two neat <b>rows</b> along reed-like shoots.', ['lance-shaped', 'long, narrow and pointed'], ['row', 'a line of things'], ['shoot', 'a new young stem']),
      bark: H('The upright "stems" are only rolled leaf sheaths: the real stem is the <b>rhizome</b> underground.', ['rhizome', 'an underground stem that grows sideways'], ['sheath', 'a leaf base wrapped round a stem'], ['reed', 'a tall thin grass of wet places']),
      fruit: H('A <b>knobby</b>, branching <b>rhizome</b> with buff skin and yellow, <b>spicy</b> flesh.', ['knobby', 'with many lumps'], ['buff', 'pale yellowish-brown'], ['spicy', 'hot and strong in taste'])
    },
    marigold: {
      leaf: H('A leaf divided like a feather into narrow, <b>toothed</b> segments, dotted with dark <b>oil glands</b>; the smell is sharp.', ['toothed', 'with small points along the edge'], ['segment', 'one part of something divided'], ['oil gland', 'a tiny pocket of scented oil']),
      bark: H('A <b>ridged</b>, branching green stem of a soft <b>herb</b>.', ['ridged', 'with raised lines along it'], ['branching', 'dividing into side stems'], ['herb', 'a small soft plant']),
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
      leaf: H('A thick leaf, deeply <b>notched</b> at the tip into two rounded <b>lobes</b>, like the <b>hoof</b> of a goat.', ['lobe', 'a rounded part of a leaf'], ['hoof', 'the hard foot of a goat or horse'], ['notched', 'with a V-shaped cut']),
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
    casuarina: {
      leaf: H('What look like needles are thin green <b>twigs</b> with <b>joints</b>. At each joint sits a ring of seven or eight tiny <b>teeth</b>: the real leaves.', ['twig', 'a small thin branch'], ['joint', 'a place where two parts meet'], ['tooth', 'here: a small pointed leaf']),
      bark: H('<b>Greyish</b> bark, smooth on young trees; on old ones it turns darker, <b>rough</b> and <b>scaly</b>.', ['scaly', 'covered in small flat pieces'], ['rough', 'not smooth'], ['greyish', 'rather grey']),
      fruit: H('A small woody "<b>cone</b>" with rows of open <b>valves</b>. Out of each one falls a light <b>winged</b> seed for the wind to carry.', ['cone', 'the hard dry fruit of a pine, or something like it'], ['valve', 'here: a part that opens to let the seed out'], ['winged', 'with a thin flat part that catches the wind'])
    },
    fish_poison: {
      leaf: H('A very large <b>glossy</b> leaf, widest near the tip, with a smooth <b>edge</b> and hardly any <b>stalk</b>. Young leaves have pink veins.', ['glossy', 'shiny'], ['edge', 'the outer line of a leaf'], ['stalk', 'the thin part that joins a leaf to a branch']),
      bark: H('Dark brown bark, slightly rough, coming off in small <b>flakes</b>. A cut does not <b>bleed</b> any sap.', ['flake', 'a small thin piece'], ['to bleed', 'here: to lose liquid'], ['sap', 'the liquid inside a plant']),
      fruit: H('A four-sided fruit like a box or <b>lantern</b>. The thick <b>corky</b> <b>husk</b> keeps it afloat for months or years at sea. The seed is poisonous.', ['lantern', 'a lamp in a case'], ['corky', 'light and spongy like cork'], ['husk', 'the dry outer cover of a fruit'])
    },
    purslane: {
      leaf: H('Small, <b>fleshy</b>, spoon-shaped leaves <b>clustered</b> at the joints of the stem. They hold water and feel cool.', ['fleshy', 'thick and soft'], ['clustered', 'close together in a group'], ['joint', 'the place where leaves grow from a stem']),
      bark: H('A smooth, round, <b>juicy</b> stem, reddish and lying flat (<b>prostrate</b>). The juice is clear like water. White <b>milk</b> would mean a poisonous spurge.', ['juicy', 'full of liquid'], ['prostrate', 'lying flat on the ground'], ['milk', 'here: white sap']),
      fruit: H('A small yellow flower with five <b>notched</b> petals. The seed <b>capsule</b> opens like a pot with a <b>lid</b> and spills many tiny dark seeds.', ['notched', 'with a small cut in the edge'], ['capsule', 'a dry fruit that opens when ripe'], ['lid', 'the cover of a pot'])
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
    thespesia: T('Leaves mild and a little slimy. Harmless.', '', 'Glossy, smooth leaves; the bark peels in long, tough fibre strips. Rope material.', 'fibre'),
    casuarina: T('Dry and woody, with nothing to eat in it. Not food.', '', 'Pull a "needle" and it comes apart at the joints, like a tiny drinking straw. The cone is hard and rough.', ''),
    fish_poison: T('Spit it out at once: the fruit and seed hold toxic saponins, the same substances that stun fish.', 'toxic', 'Smooth, leathery leaves; the fruit is surprisingly light, like cork.', ''),
    purslane: T('Crisp and juicy, a little sour and salty. Safe, and good in a salad.', '', 'Smooth, cool, juicy stems; the sap is clear and leaves no stain.', '')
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
