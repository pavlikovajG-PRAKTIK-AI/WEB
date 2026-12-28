/* ============================================================================
   js/icons.js — Hand-drawn inline SVG icon set (items, plants, tools, structures)
   100% offline: every icon is vector markup generated here, no image files.
   ============================================================================ */
window.PS = window.PS || {};

PS.icons = (function () {
  const OL = '#2a2118';
  const r2 = v => +v.toFixed(2);
  const polar = (cx, cy, r, a) => [r2(cx + r * Math.cos(a)), r2(cy + r * Math.sin(a))];
  const hl = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".38" stroke="none"/>`;
  const dots = (pts, r, fill) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`).join('');
  const steam = x => `<path d="M${x} 7 q-2 -2 0 -4 M${x + 4} 7 q-2 -2 0 -4" fill="none" stroke="#c9d3d6" stroke-width="1.2"/>`;
  const rod = (d, col, w = 2.4) => `<path d="${d}" fill="none" stroke="${OL}" stroke-width="${w + 1.8}"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
  const drop = (x, y, s, col) => `<path d="M${x} ${y} C${x} ${y} ${r2(x - 2.2 * s)} ${r2(y + 3 * s)} ${r2(x - 2.2 * s)} ${r2(y + 4.2 * s)} a${r2(2.2 * s)} ${r2(2.2 * s)} 0 0 0 ${r2(4.4 * s)} 0 C${r2(x + 2.2 * s)} ${r2(y + 3 * s)} ${x} ${y} ${x} ${y}Z" fill="${col}"/>`;

  // ---------- shared shapes ----------
  const fish = (body, fin, extra = '') =>
    `<path d="M12 10.5 C14 6.5 18.5 7 20 11.5Z" fill="${fin}"/>` +
    `<path d="M3.5 16 C8 9 17 8.5 22 13 L28.5 8 L27 16 L28.5 24 L22 19 C17 23.5 8 23 3.5 16Z" fill="${body}"/>` +
    extra + `<circle cx="8.6" cy="14.6" r="1.3" fill="#1a1a1a" stroke="none"/><path d="M12 12 C13.6 14.6 13.6 17.4 12 20" fill="none"/>`;

  const crab = (c, extra = '') =>
    `<path d="M8 22 L3 25 M9 24 L5 28 M24 22 L29 25 M23 24 L27 28 M8 19 L3 20 M24 19 L29 20" fill="none" stroke-width="1.6"/>` +
    `<path d="M8 17 C4 15 2.5 10 5 6.5 C6 9.5 8 9.6 9.4 8.6 C10.6 11.6 10 15 8 17Z" fill="${c}"/>` +
    `<path d="M24 17 C28 15 29.5 10 27 6.5 C26 9.5 24 9.6 22.6 8.6 C21.4 11.6 22 15 24 17Z" fill="${c}"/>` +
    `<path d="M13 14 L12.5 10.5 M19 14 L19.5 10.5" fill="none"/><circle cx="12.5" cy="10" r="1.3" fill="#1a1a1a"/><circle cx="19.5" cy="10" r="1.3" fill="#1a1a1a"/>` +
    `<ellipse cx="16" cy="19.5" rx="9.5" ry="6.5" fill="${c}"/>` + hl(13, 17.5, 3.5, 1.5) + extra;

  const drum = (meat, extra = '') =>
    `<circle cx="26.5" cy="24.5" r="2.3" fill="#f4efe4"/><circle cx="24.5" cy="27.3" r="2.3" fill="#f4efe4"/>` +
    rod('M15 17 L25 25.5', '#f4efe4', 2.4) +
    `<path d="M5 9 C8 3 17 3 20 8 C22.5 12 20.5 17 16 18.5 C12 20 6.5 17 5 13.5 C4.4 12 4.4 10.5 5 9Z" fill="${meat}"/>` + extra;

  const bowl = (bowlFill, mound, extra = '') =>
    `<path d="M5.5 17.5 C7 10.5 25 10.5 26.5 17.5Z" fill="${mound}"/>` + extra +
    `<path d="M4 17 H28 C28 24 23 29 16 29 C9 29 4 24 4 17Z" fill="${bowlFill}"/>` +
    `<path d="M6.5 21.5 H25.5" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1"/>`;

  const leafPlate = (food) =>
    `<path d="M2 24 C8 17 24 17 30 24 C24 30 8 30 2 24Z" fill="#5ea04a"/><path d="M3 24 H29" fill="none" stroke="#3c7a33" stroke-width=".9"/>` + food;

  const cup = (liq, garnish = '') =>
    rod('M22 13 C27.5 13 27.5 23 22 23', '#8cb559', 1.6) +
    `<path d="M7 10 H22 V26 C22 28 20.5 29.5 18.5 29.5 H10.5 C8.5 29.5 7 28 7 26Z" fill="#8cb559"/>` +
    `<path d="M7 19 H22" stroke="#5f8a37" stroke-width="1"/>` +
    `<ellipse cx="14.5" cy="10" rx="7.5" ry="2.2" fill="${liq}"/>` + garnish + steam(12);

  const lizard = (c, spots) =>
    `<path d="M9 19 L6 24 M13 18 L12 13 M20 16 L22 21 M23 14.5 L23 10" fill="none" stroke-width="1.6"/>` +
    `<path d="M4 21 C8 18.5 12 17 15 16.5 C19 15.5 22 13.5 25 12.5 C27 12 29.4 13 29 15 C28.6 16.6 26.5 17 24 17.4 C21 18.2 19 20 15 21 C11 22 7 23.5 2 27 C2.4 24.5 3 22.5 4 21Z" fill="${c}"/>` +
    `<circle cx="26.3" cy="14" r=".9" fill="#1a1a1a" stroke="none"/>` + (spots || '');

  // ---------- icon catalogue (viewBox 0 0 32 32) ----------
  const ICONS = {
    /* ---- Core / Staple plants ---- */
    coconut:
      `<circle cx="12" cy="12" r="9" fill="#8b5a2b"/>` +
      `<path d="M6 9 q3 -2 6 -1 M5.5 14 q3 -1 5 1 M14 5 q3 1 4.5 4" fill="none" stroke="#5e3b1a" stroke-width=".9"/>` +
      dots([[15, 9], [17.8, 10.4], [15.8, 12.6]], 1.2, '#3a2410') +
      `<path d="M8 20 A10 9 0 0 0 28 20 Z" fill="#7a4a22"/>` +
      `<ellipse cx="18" cy="20" rx="10" ry="3" fill="#f7f2e4"/><ellipse cx="18" cy="20" rx="6.5" ry="1.7" fill="#e3dcc6" stroke="none"/>` + hl(9, 9, 2.5, 1.6),
    green_banana:
      `<path d="M11 6 C11 15 16 21 27 20 C28 18.5 27.5 17.6 26 17.5 C18 17 15 12 14 6 Z" fill="#7fae3a"/>` +
      `<path d="M7 7 C6 18 13 26 26 25 C27 23.5 26.5 22.5 25 22.3 C15 21.5 11 15 10 7 Z" fill="#9cc94e"/>` +
      `<path d="M9.3 9 C10 17 15 22 23 23" fill="none" stroke="#5f8a2a" stroke-width=".9"/>`,
    banana:
      `<path d="M11 6 C11 15 16 21 27 20 C28 18.5 27.5 17.6 26 17.5 C18 17 15 12 14 6 Z" fill="#e2bb27"/>` +
      `<path d="M7 7 C6 18 13 26 26 25 C27 23.5 26.5 22.5 25 22.3 C15 21.5 11 15 10 7 Z" fill="#f3d23e"/>` +
      `<path d="M9.3 9 C10 17 15 22 23 23" fill="none" stroke="#c9a623" stroke-width=".9"/>` +
      `<path d="M7.5 7 L9 3.5 L12.5 4 L13.5 6.5" fill="#6d8a2f"/>` + dots([[26, 23.7], [26.8, 18.8]], .9, '#4a3a1a') + hl(9.5, 14, 1, 3),
    pineapple:
      `<path d="M16 12 L10 3 L14.6 8 L16 1.5 L17.4 8 L22 3 Z" fill="#4f9a3c"/>` +
      `<ellipse cx="16" cy="20.5" rx="7.5" ry="9" fill="#e7a93a"/>` +
      `<path d="M11 14 L21 26 M9.5 19 L17 28.5 M14 12 L22.8 22 M21 14 L11 26 M22.5 19 L15 28.5 M18 12 L9.2 22" fill="none" stroke="#a8701e" stroke-width=".8"/>` + hl(12.5, 16, 1.6, 3),
    papaya:
      `<path d="M16 4 L17 1.5" fill="none" stroke-width="1.6"/>` +
      `<path d="M16 3.5 C25 4.5 27 14 26 21 C25 28 20 30 16 30 C12 30 7 28 6 21 C5 14 7 4.5 16 3.5Z" fill="#9cbf3a"/>` +
      `<path d="M16 6 C22.5 7 24 14 23.3 20.5 C22.6 26 19.5 27.5 16 27.5 C12.5 27.5 9.4 26 8.7 20.5 C8 14 9.5 7 16 6Z" fill="#f47c35" stroke="none"/>` +
      `<ellipse cx="16" cy="19" rx="3.6" ry="6" fill="#c9502a" stroke="none"/>` +
      dots([[15, 15], [17, 16.5], [15.2, 18.6], [17, 20.6], [15, 22.2], [16.8, 23.6]], .95, '#1a1a1a'),
    rice:
      `<path d="M4 30 C3 23 2 19 1.5 15 C4.5 19 6.5 23 7 29Z" fill="#8fb04a"/>` +
      `<path d="M7 30 C8 19 14 9 22 8 C25.5 7.6 27.5 10 27.5 14" fill="none" stroke="#7a8a2a" stroke-width="1.5"/>` +
      `<g fill="#e8c65a">` + [[10.5, 19, 20], [12.5, 14.5, 30], [15.5, 11, 45], [19, 8.6, 70], [23, 8, 95], [26, 9.8, 130], [27.6, 13.2, 165], [27.3, 17, 180], [14, 17.5, 60], [17.5, 13.5, 75], [21.5, 11.8, 110], [24.8, 13.4, 150]]
        .map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="2.5" transform="rotate(${a} ${x} ${y})"/>`).join('') + `</g>`,
    sweet_potato:
      `<path d="M4.5 20 L1.5 21.5" fill="none"/>` +
      `<path d="M4 20 C6 13 14 10 22 11 C27 12 29 15 28 18 C27 22 20 25 12 25 C7 25 4 23 4 20Z" fill="#b2475a"/>` +
      `<ellipse cx="26.3" cy="16.4" rx="2.4" ry="4.4" fill="#f39a3d" transform="rotate(-12 26.3 16.4)"/>` +
      `<path d="M10 17 l2 1 M15 14 l2 1 M14 21 l2 1 M20 19 l2 1" fill="none" stroke="#7d2c3d" stroke-width=".8"/>` + hl(11, 15.5, 4, 1.3),
    taro:
      `<path d="M15 15 L17 15" fill="none"/>` +
      `<ellipse cx="14" cy="22" rx="8.5" ry="7.5" fill="#8a6a52"/>` +
      `<path d="M7 19 Q14 16.5 21.5 19 M6 23 Q14 20.5 22.3 23 M8 26.8 Q14 25 20 26.8" fill="none" stroke="#5d4433" stroke-width=".9"/>` +
      `<path d="M16 15 C16 9 19.5 4 27.5 3 C29.5 8.5 26 13.5 16 15Z" fill="#3f8a48"/><path d="M16.5 14.5 L25.5 5" fill="none" stroke="#2e6b35" stroke-width=".8"/>` + hl(10.5, 18.5, 3, 1.2),
    cassava:
      `<path d="M3 26 C8 18 17 9 25 5 C28 4 30 6 29 9 C25 15 14 22 5 28 C4 28.5 3 27.6 3 26Z" fill="#7c5a3e"/>` +
      `<path d="M9 21 l2 2 M14 16.5 l2 2 M19 12.5 l2 2" fill="none" stroke="#4f3725" stroke-width=".9"/>` +
      `<ellipse cx="27" cy="6.8" rx="2.3" ry="3" fill="#f4efdc" transform="rotate(40 27 6.8)"/><circle cx="27" cy="6.8" r=".8" fill="#d8cfae" stroke="none"/>`,
    breadfruit:
      `<path d="M16 7 L17 3" fill="none" stroke-width="1.6"/>` +
      `<path d="M17 4 C21 1 26 2 28 5 C25 5 24 7 21 6.5 C20 8 18 7 17 4Z" fill="#3f7d3a"/>` +
      `<circle cx="16" cy="18" r="11" fill="#8fc35a"/>` +
      `<g fill="none" stroke="#5f8f36" stroke-width=".8">` + [[11, 13], [16, 11.5], [21, 13], [9, 18], [14, 17], [19, 17], [23.5, 18], [11, 22.5], [16, 22], [21, 22.5], [14, 26.5], [19, 26.5]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8"/>`).join('') + `</g>` + hl(11.5, 12.5, 3, 1.8),
    winged_bean:
      `<path d="M4 27 C9 19 18 10 27 4 L28.5 6 C21 12 12 21 6 28.5Z" fill="#6ec468"/>` +
      `<path d="M3 25 q2.5 -.5 2.8 -3 q2.4 -.3 2.8 -2.8 q2.3 -.3 2.7 -2.7 q2.3 -.3 2.7 -2.6 q2.3 -.3 2.6 -2.5 q2.2 -.3 2.5 -2.4 q2 -.2 2.3 -2.2" fill="none" stroke="#3e8a3a" stroke-width="1"/>` +
      `<path d="M7.5 29.5 q2.5 -.2 3 -2.6 q2.4 -.2 2.9 -2.6 q2.3 -.2 2.8 -2.5 q2.3 -.2 2.8 -2.5 q2.2 -.2 2.6 -2.4 q2.1 -.2 2.5 -2.3" fill="none" stroke="#3e8a3a" stroke-width="1"/>` +
      `<circle cx="27.8" cy="4.6" r="2.4" fill="#6c94e6"/>`,
    peanuts:
      `<path d="M9 6 C14 4 17 8 16 12 C15.5 14 16.5 16 18.5 17 C23 19 24 25 20 28 C16 31 10 28 10.5 23 C11 20 10 18 8.5 16.5 C5 13 5.5 7.5 9 6Z" fill="#d4ac72"/>` +
      `<path d="M7 9 L14 11 M6.6 13.5 L15 8.5 M12 20 L20 26 M11.5 25 L21 21 M13.5 28.5 L19.5 22" fill="none" stroke="#a67c45" stroke-width=".8"/>` +
      `<ellipse cx="25" cy="10" rx="3.4" ry="2.4" fill="#c96f4a" transform="rotate(-30 25 10)"/>` + hl(24, 9.2, 1.3, .7),
    moringa:
      rod('M6 4 C9 12 12 20 13 29', '#7fb356', 2.4) + rod('M12 3 C16 11 20 18 24 27', '#6fa448', 2.4) +
      `<path d="M17 8 L29 6" fill="none" stroke="#4f7d34" stroke-width="1"/>` +
      `<g fill="#9cc972">` + [[19.5, 5.8], [22.6, 5.1], [25.7, 4.5], [28.6, 4.6], [20.6, 10], [23.7, 9.3], [26.8, 8.7]]
        .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="1.4"/>`).join('') + `</g>`,
    avocado:
      `<path d="M12 3 C16 3 18 8 19 11 C22 16 22 24 16 27 C10 30 4 26 5 19 C5.5 14 8 11 8.5 8 C9 5 10 3 12 3Z" fill="#3e6b2e"/>` +
      `<path d="M21 9 C24 9 25.5 12.5 26 15 C28.5 19 28.5 25 24 28 C20 30.5 14.5 28 15 22.5 C15.3 19 17.5 16.5 18 14 C18.5 11 19 9 21 9Z" fill="#2f5523"/>` +
      `<path d="M21 11 C23.2 11 24.3 14 24.7 16 C26.8 19.5 26.6 24.5 23.4 26.6 C20.4 28.4 16.6 26.6 17 22.6 C17.3 19.6 19.3 17.4 19.6 15 C20 12.6 20 11 21 11Z" fill="#cfe08a" stroke="none"/>` +
      `<circle cx="21.8" cy="21.6" r="3.2" fill="#8a5a33"/>` + hl(21, 20.6, 1, .7),
    guava:
      `<path d="M11.5 4.5 C9 1 5 2 4 4 C7 5 9 5.5 11.5 4.5Z" fill="#4f9a3c"/>` +
      `<circle cx="12" cy="13" r="8.5" fill="#c9d65a"/>` +
      `<circle cx="20" cy="20" r="9" fill="#b9cf54"/><circle cx="20" cy="20" r="7" fill="#f28a9a" stroke="none"/><circle cx="20" cy="20" r="3.6" fill="#f6b3bd" stroke="none"/>` +
      dots([[20, 16.2], [23.4, 18], [23.4, 22], [20, 23.8], [16.6, 22], [16.6, 18]], .75, '#fff3d6') + hl(9, 10, 2.5, 1.5),
    calamansi:
      `<path d="M4 3 C6 1 9 1 10 2.5" fill="none" stroke="#3d7a2f" stroke-width="1.2"/>` +
      `<circle cx="8" cy="8" r="5" fill="#7da62a"/>` +
      `<circle cx="18" cy="18" r="11" fill="#9cbf2e"/><circle cx="18" cy="18" r="9.2" fill="#ecdc55" stroke="none"/>` +
      `<g stroke="#fbf6d2" stroke-width="1.1">` + Array.from({ length: 8 }, (_, i) => { const [x, y] = polar(18, 18, 8.8, i * Math.PI / 4); return `<path d="M18 18 L${x} ${y}"/>`; }).join('') + `</g>` +
      `<circle cx="18" cy="18" r="1.4" fill="#fbf6d2" stroke="none"/>`,
    mango:
      `<path d="M15 5.5 L14 2.5" fill="none" stroke-width="1.4"/>` +
      `<path d="M14 3 C18 0 24 1 26 3 C22 4.5 18 5 14 3Z" fill="#3f8a3a"/>` +
      `<path d="M8 10 C12 4 22 4 26 11 C29 17 26 26 18 28 C11 30 5 25 5 18 C5 14 6 12 8 10Z" fill="#f2a33a"/>` +
      `<path d="M8.6 9.4 C12.5 4.8 21.5 4.6 25.4 10.6 C21 9.3 15 9.8 10.5 13.8 C8.5 15.6 6.8 16.6 5.6 16.2 C5.9 13.8 7 11.6 8.6 9.4Z" fill="#e0483a" stroke="none" opacity=".85"/>` + hl(11, 13, 2.5, 1.5),
    passionfruit:
      `<circle cx="11" cy="11" r="8" fill="#6d3b7e"/>` + dots([[8, 8], [13, 7], [10, 13], [14.5, 12]], .6, '#4a2456') +
      `<circle cx="20" cy="20" r="9.5" fill="#5f2f70"/><circle cx="20" cy="20" r="8" fill="#f3ead6" stroke="none"/><circle cx="20" cy="20" r="6.4" fill="#f2b81f" stroke="none"/>` +
      dots([[18, 17], [22, 16.8], [16.5, 20.5], [20.3, 20], [23.6, 20.5], [18.5, 23.5], [22, 23.4]], .9, '#1a1a1a') + hl(8.5, 8, 2, 1.2),
    jackfruit:
      `<path d="M19 6 L22 1.5" fill="none" stroke="#6b4a2b" stroke-width="2.2"/>` +
      `<ellipse cx="16" cy="17.5" rx="9" ry="12.5" fill="#b5b84b" transform="rotate(-20 16 17.5)"/>` +
      dots([[12, 9], [16, 8.5], [20, 9.5], [10, 13.5], [14, 13], [18, 13], [22, 14], [9, 18], [13, 17.5], [17, 17.5], [21, 18.5], [10, 22.5], [14, 22], [18, 22.5], [12, 26.5], [16, 26.5]], .9, '#727a28') + hl(11.5, 11.5, 2, 3),
    starfruit:
      `<path d="M16 3.5 L19.5 11.7 L28.4 12.5 L21.7 18.4 L23.6 27 L16 22.5 L8.4 27 L10.3 18.4 L3.6 12.5 L12.5 11.7 Z" fill="#f0d943"/>` +
      `<path d="M16 16.5 L16 6.5 M16 16.5 L25.5 13.4 M16 16.5 L21.9 24.6 M16 16.5 L10.1 24.6 M16 16.5 L6.5 13.4" fill="none" stroke="#fbf1a6" stroke-width="1"/>` +
      dots([[16, 13.5], [18.8, 15.6], [17.7, 19], [14.3, 19], [13.2, 15.6]], .8, '#9a7d1a'),
    soursop:
      `<path d="M16 9 L16 4.5" fill="none" stroke-width="1.6"/>` +
      `<path d="M16 29 C8 24 4 18 5 12 C6 7 11 5 16 9 C21 5 26 7 27 12 C28 18 24 24 16 29Z" fill="#4f8f3a"/>` +
      `<g fill="none" stroke="#2c5a22" stroke-width="1">` + [[9, 12], [13, 11], [19, 11], [23, 12], [8, 17], [12, 16], [16, 15], [20, 16], [24, 17], [11, 21], [15, 20], [19, 20.5], [22, 21], [14, 25], [18, 24.5]]
        .map(([x, y]) => `<path d="M${x} ${y} q1 -1.6 2.2 -1.4"/>`).join('') + `</g>` + hl(10, 11, 2, 1.2),
    dragonfruit:
      `<path d="M14 7.5 C13 5 13.5 3 15 1.5 C15.5 4 16.5 5.5 18 7.3Z" fill="#8cc24a"/>` +
      `<ellipse cx="16" cy="18" rx="9" ry="11" fill="#e0437a"/>` +
      [[8, 13, 1], [7, 20, 1], [9.5, 26, 1], [24, 13, -1], [25, 20, -1], [22.5, 26, -1]].map(([x, y, s]) =>
        `<path d="M${x} ${y} C${x - 3 * s} ${y - 2} ${x - 4 * s} ${y - 4} ${x - 4 * s} ${y - 6} C${x - 2 * s} ${y - 4} ${x} ${y - 3} ${x + 2 * s} ${y - 2.5}Z" fill="#8cc24a"/>`).join('') +
      `<path d="M12 14 C14 12.5 16 12.5 17.5 14 M15 21 C17 19.5 19 19.5 20.5 21" fill="none" stroke="#b8285c" stroke-width=".9"/>` + hl(12, 15, 2, 3),
    rambutan: (() => {
      let sp = '', tips = [];
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2, [x1, y1] = polar(16, 17, 7.6, a), [x2, y2] = polar(16, 17, 12, a + 0.22);
        sp += `M${x1} ${y1} L${x2} ${y2} `; tips.push([x2, y2]);
      }
      return `<path d="${sp}" fill="none" stroke="#e85a5a" stroke-width="1.5"/>` + dots(tips, .8, '#9cc24a') +
        `<circle cx="16" cy="17" r="8.5" fill="#d8323f"/>` + hl(13, 14, 2.6, 1.6);
    })(),
    /* ---- Medicine & utility plants ---- */
    lemongrass:
      `<path d="M13 13 C10 8 6 5 3 3 C7 4 11 7 14.5 12Z" fill="#8bc25e"/>` +
      `<path d="M16 13 C16 8 17 4 19 1 C19 5 18.5 9 17.5 13Z" fill="#a8d878"/>` +
      `<path d="M18.5 13 C21 8 25 5 29 4 C26 7 23 10 20 13Z" fill="#7cb350"/>` +
      `<path d="M10 30 C10 24 11 18 12.5 13 L19.5 13 C21 18 22 24 22 30Z" fill="#e9e6b8"/>` +
      `<path d="M14 13 L13.5 30 M18 13 L18.5 30" fill="none" stroke="#c8c48a" stroke-width=".8"/>` +
      `<rect x="10.4" y="21.5" width="11.3" height="2.6" fill="#a7844f"/>`,
    chili:
      `<path d="M10.5 6.5 C10 4 11 2.5 13 2" fill="none" stroke="#3d7a2f" stroke-width="1.6"/>` +
      `<path d="M10 8 C14 7 16 10 17 14 C18.5 20 22 25 28 28 C21 30 13 26 10.5 19 C9 15 8.5 11 10 8Z" fill="#e2352a"/>` +
      `<path d="M8 8.5 C9 6 12 6 13 8 C12 9.5 9.5 9.8 8 8.5Z" fill="#4f9a3c"/>` + hl(12.5, 14, 1, 3.5),
    aloe:
      `<path d="M16 29 C12 22 9 12 6 4 C11 10 15 18 17.5 28Z" fill="#6fae7f"/>` +
      `<path d="M16 29 C17 20 19 11 25 3 C23 12 20 21 18 29Z" fill="#5d9e74"/>` +
      `<path d="M14.5 29 C13.5 22 14.5 13 16.5 7 C18 13 18.5 22 18 29Z" fill="#7fbf8e"/>` +
      dots([[9.5, 11], [11.5, 16], [16.3, 13], [16.5, 19], [21, 11], [19.5, 17]], .7, '#e3f3e6') +
      drop(26, 17, 1.1, '#d6f2e6'),
    ginger:
      `<path d="M16 13 C16 9 17 6 18 3.5" fill="none" stroke="#5ea04a" stroke-width="1.6"/>` +
      `<path d="M4 20 C4 16 8 15 10 16 C11 12 14 11 16 13 C18 10 22 10 23 13 C26 12 29 14 28 17 C30 19 29 23 26 23 C24 25 20 25 18 23.5 C15 25.5 11 25 10 23 C7 24.5 4 23 4 20Z" fill="#d9b06a"/>` +
      `<path d="M10 16.5 C10.5 18 10.5 21 10 23 M16 13 C17 16 17.5 20 18 23.5 M23 13 C22.5 16 23 20 26 23" fill="none" stroke="#a9813f" stroke-width=".8"/>` +
      `<ellipse cx="5.4" cy="20" rx="1.4" ry="2.4" fill="#f4dc7a" stroke="none"/>`,
    marigold: (() => {
      let s = '';
      for (let i = 0; i < 10; i++) { const [x, y] = polar(16, 16, 7.6, i * Math.PI / 5); s += `<circle cx="${x}" cy="${y}" r="4.3" fill="#f39a1f"/>`; }
      for (let i = 0; i < 8; i++) { const [x, y] = polar(16, 16, 3.8, i * Math.PI / 4 + .3); s += `<circle cx="${x}" cy="${y}" r="3.2" fill="#f7b84a"/>`; }
      return s + `<circle cx="16" cy="16" r="2.6" fill="#c9631a"/>`;
    })(),
    bamboo:
      `<path d="M14 9 C17 6 20 4 24 3 C21 7 18 9 14 9Z" fill="#8fc260"/>` +
      `<rect x="9" y="3" width="5" height="27" rx="1.5" fill="#86b94e"/><rect x="16" y="6" width="5" height="24" rx="1.5" fill="#79ab45"/>` +
      `<path d="M9 10 h5 M9 18 h5 M9 25 h5 M16 13 h5 M16 21 h5" fill="none"/>` +
      `<path d="M21 13 C24 10 27 9 30 9 C27 12 24 13 21 13Z" fill="#a6d474"/>` + hl(10.6, 14, .6, 3),
    sisal: (() => {
      // Sea Hibiscus: heart-shaped leaf, yellow flower with a dark red eye, pale bark-fibre strands
      let s = `<path d="M11 29 C4 24 2 17 4 12 C6 8 10 8 12 11 C14 8 18 8 19.5 12 C21 17 18 24 11 29Z" fill="#5f9e55"/>` +
        `<path d="M11.5 27 C11.5 21 12 15 12 11.5" fill="none" stroke="#3f6e38" stroke-width="1"/>` + hl(7.5, 14.5, 1.4, 2.6);
      s += `<path d="M18 31 C21 26 25 22 30 20 M20.5 31 C23 27 26.5 24 31 22.5" fill="none" stroke="#8a7d4a" stroke-width="2.6"/>` +
        `<path d="M18 31 C21 26 25 22 30 20 M20.5 31 C23 27 26.5 24 31 22.5" fill="none" stroke="#ece3b4" stroke-width="1.3"/>`;
      for (let i = 0; i < 5; i++) { const [x, y] = polar(22.5, 9.5, 4.2, i * 2 * Math.PI / 5 - Math.PI / 2); s += `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="3" fill="#f2c82e" transform="rotate(${i * 72} ${x} ${y})"/>`; }
      return s + `<circle cx="22.5" cy="9.5" r="2.6" fill="#8e1f2a"/><circle cx="22.5" cy="9.5" r=".9" fill="#f6e58a" stroke="none"/>`;
    })(),
    fan_palm: (() => {
      // Footstool Palm: round pleated fan leaf on its stalk, a few small dark fruits
      let s = `<path d="M16 30 L16 17" fill="none" stroke="#6b7a3a" stroke-width="2.2"/>`;
      for (let i = 0; i < 9; i++) { const a = Math.PI * (1.06 + i * 0.1), [x1, y1] = polar(16, 17, 13, a - 0.055), [x2, y2] = polar(16, 17, 13, a + 0.055); s += `<path d="M16 17 L${x1} ${y1} L${x2} ${y2}Z" fill="${i % 2 ? '#4f9a48' : '#3f7f3a'}"/>`; }
      return s + dots([[21, 24], [23.6, 25.6], [21.8, 27.6]], 1.7, '#2a1c1c') + dots([[24, 23]], 1.5, '#8e2a22');
    })(),
    sugarcane:
      `<g transform="rotate(-10 12 16)"><rect x="9" y="2" width="5" height="28" rx="1" fill="#c9c35a"/><path d="M9 9 h5 M9 16 h5 M9 23 h5" fill="none" stroke="#8a4f7a" stroke-width="1.6"/></g>` +
      `<g transform="rotate(-32 22 22)"><rect x="17" y="18.5" width="10" height="5" rx="1" fill="#d8cf6e"/><path d="M22 18.5 v5" fill="none" stroke="#8a4f7a" stroke-width="1.6"/><ellipse cx="27" cy="21" rx="1.3" ry="2.5" fill="#fbf7e4"/></g>`,

    /* ---- Fauna-derived food ---- */
    raw_fish: fish('#4cc9e6', '#ffe066', `<path d="M15.5 10 C17 13.5 17 18.5 15.5 22" fill="none" stroke="#ffe066" stroke-width="1.6"/>` + hl(9, 12.4, 3, 1.1)),
    cooked_fish: fish('#c9843f', '#8a5a2a', `<path d="M11.5 11 L15 21 M15.5 10.5 L19 20 M19.5 11.5 L22 18" fill="none" stroke="#5a3415" stroke-width="1.3"/>`) + steam(13),
    smoked_fish: fish('#8a4b25', '#5e3015', `<path d="M10 16 H20" fill="none" stroke="#c98a4a" stroke-width="1"/>`) + `<path d="M15 6 q-2 -2 0 -4 M19 6.5 q-2 -2 0 -4" fill="none" stroke="#9aa0a0" stroke-width="1.2"/>`,
    cured_fish: bowl('#d9c9a3', '#f4e6dc',
      `<g fill="#f7ede6">` + [[10, 13.5], [14, 12.5], [18, 13], [12.5, 15.5], [16.5, 15.4]].map(([x, y]) => `<rect x="${x - 1.6}" y="${y - 1.4}" width="3.2" height="2.8" rx=".5"/>`).join('') + `</g>` +
      `<path d="M21 15 A4.5 4.5 0 0 1 29 13 Z" fill="#a6cc38"/>`),
    raw_crab: crab('#dc593b'),
    cooked_crab: crab('#f08a3c') + `<path d="M14 6 q-2 -2 0 -4 M18 6 q-2 -2 0 -4" fill="none" stroke="#c9d3d6" stroke-width="1.2"/>`,
    raw_rodent: drum('#e88a8a', `<path d="M8 9 C11 7 15 7 17 9" fill="none" stroke="#f8d6cf" stroke-width="1.4"/>` + hl(9, 12, 2.5, 1.2)),
    cooked_meat: drum('#a5592c', `<path d="M8 10 L11 13 M12 7.5 L16 11.5 M15.5 13 L17.5 15" fill="none" stroke="#5a2a10" stroke-width="1.1"/>` + hl(9, 9, 2.5, 1.2)),
    smoked_meat:
      [[6, 5, 12, 4, 14, 27, 8, 28, '#7a2f1e'], [14, 6, 20, 5.5, 21, 28, 15, 28.5, '#8a3a24'], [21, 7, 27, 7, 27, 27, 22, 28, '#6d2818']]
        .map(([a, b, c, d, e, f, g, h, col]) => `<path d="M${a} ${b} L${c} ${d} L${e} ${f} L${g} ${h}Z" fill="${col}"/>`).join('') +
      dots([[9, 10], [11, 18], [17, 12], [18, 21], [24, 14], [24.5, 22]], .7, '#f4f4f0'),

    /* ---- Materials ---- */
    firewood:
      [[16, 11.5], [10, 21.5], [22, 21.5]].map(([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="6" fill="#8c7a62"/><circle cx="${x}" cy="${y}" r="4.4" fill="#e1c393" stroke="none"/><circle cx="${x}" cy="${y}" r="2.3" fill="none" stroke="#b39466" stroke-width=".9"/>`).join(''),
    wet_wood:
      [[16, 11.5], [10, 21.5], [22, 21.5]].map(([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="6" fill="#4e4334"/><circle cx="${x}" cy="${y}" r="4.4" fill="#8f7a58" stroke="none"/><circle cx="${x}" cy="${y}" r="2.3" fill="none" stroke="#5e4f3a" stroke-width=".9"/>`).join('') +
      `<path d="M26 3 C28 6 29 8 27.5 9.5 C26 10.5 24.5 9 25 7 Z M5 4 C6.5 6.5 7 8 5.8 9 C4.6 9.8 3.4 8.6 4 7 Z" fill="#3b7fc4"/>`,
    clay:
      `<path d="M5 24 C4 18 9 13 16 13 C23 13 28 17 27 23 C26 27 7 28 5 24Z" fill="#b0683c"/>` +
      `<path d="M9 21 C11 18 15 17 19 18" fill="none" stroke="#d99a6a" stroke-width="1.4"/>` +
      `<path d="M20 23 C22 22 24 22 25 23" fill="none" stroke="#8a4a26" stroke-width="1.1"/>`,
    stones:
      `<path d="M9 18 L11 11 L17 9 L21 13 L19 17 L14 19Z" fill="#848884"/>` +
      `<path d="M3.5 27 L5 21 L10 18 L15 21 L16 27Z" fill="#6b6f6c"/>` +
      `<path d="M14 27 L15 19 L20 16 L26 18 L28.5 24 L26 27Z" fill="#5c605c"/>` +
      `<path d="M11.5 12 L16.5 10.4 M6 21.5 L9.6 19.2 M16 19.6 L19.8 17" fill="none" stroke="#c3c7c3" stroke-width="1"/>`,
    basalt:
      `<path d="M4 26 L6 17 L13 13 L19 16 L18 26Z" fill="#2e2e31"/>` +
      `<path d="M15 27 L17 15 L24 12 L29 18 L27 27Z" fill="#1f1f22"/>` +
      `<path d="M7 17.5 L12.5 14.2 M18 15.6 L23.4 13" fill="none" stroke="#6a6a70" stroke-width="1"/>` +
      `<circle cx="10" cy="21" r=".9" fill="#0c0c0e"/><circle cx="22" cy="21" r=".9" fill="#0c0c0e"/>`,
    obsidian:
      `<path d="M6 24 L9 11 L17 5 L26 10 L27 21 L17 28Z" fill="#16161c"/><path d="M10 13 L17 7 L24 11 M12 20 L18 12" fill="none" stroke="#6a6a80" stroke-width="1"/>` + hl(14, 11, 3, 1.2),
    obsidian_flake:
      [0, 1, 2].map(i => `<path d="M${5 + i * 8} 26 L${8 + i * 8} 8 L${11 + i * 8} 26Z" fill="#22222c"/><path d="M${8 + i * 8} 10 L${9 + i * 8} 24" stroke="#7a7a92" stroke-width=".8"/>`).join(''),
    driftwood_log:
      `<rect x="4" y="11" width="22" height="11" rx="4" fill="#b3a690"/><path d="M11 11.5 L9 6.5 L12.5 7 L14 11.5Z" fill="#a39680"/><ellipse cx="26" cy="16.5" rx="3.4" ry="5.5" fill="#d9cfbc"/><ellipse cx="26" cy="16.5" rx="1.6" ry="2.8" fill="none" stroke="#948770" stroke-width=".8"/>` +
      `<path d="M7 14.5 Q13 13 20 14.5 M9 19 Q15 17.8 22 19" fill="none" stroke="#857862" stroke-width=".9"/>`,
    dry_log:
      `<rect x="4" y="11" width="22" height="11" rx="2" fill="#b08a5c"/><ellipse cx="26" cy="16.5" rx="3.4" ry="5.5" fill="#ecd3a2"/><ellipse cx="26" cy="16.5" rx="1.6" ry="2.8" fill="none" stroke="#a87a48" stroke-width=".8"/>` +
      `<path d="M23.6 16.5 H28.4 M26 12.6 V20.4" stroke="#8a6038" stroke-width=".7"/><path d="M7 14 H20 M9 19 H22 M6 16.6 H13" stroke="#7a5630" stroke-width=".9"/>`,
    log:
      `<rect x="4" y="11" width="22" height="11" rx="2" fill="#8a6038"/><ellipse cx="26" cy="16.5" rx="3.4" ry="5.5" fill="#d8b27a"/><ellipse cx="26" cy="16.5" rx="1.6" ry="2.8" fill="none" stroke="#a87a48" stroke-width=".8"/>` +
      `<path d="M7 14 H20 M9 19 H22" stroke="#5e3b1a" stroke-width=".9"/>`,
    green_leaves:
      `<path d="M6 27 C5 18 10 9 19 6 C19 15 15 23 6 27Z" fill="#4f9a3c"/><path d="M6 27 C10 20 14 14 19 6" fill="none" stroke="#2e6b2a" stroke-width=".9"/>` +
      `<path d="M14 28 C15 20 20 14 27 12 C26 20 21 26 14 28Z" fill="#6ab04c"/><path d="M14 28 C18 22 22 17 27 12" fill="none" stroke="#3f7d32" stroke-width=".9"/>`,
    resin:
      drop(11, 5, 1.6, '#e8b43a') + drop(21, 10, 1.3, '#d89a2a') + drop(15, 15, 1.1, '#f0c858') + hl(9.5, 13, 1.4, 1),
    glue:
      `<path d="M8 12 H24 V25 C24 27 22 28 16 28 C10 28 8 27 8 25Z" fill="#5a3a1e"/><ellipse cx="16" cy="12" rx="8" ry="2.6" fill="#7a5028"/><path d="M15 12 C15 8 18 5 22 4" fill="none" stroke="#8a6038" stroke-width="1.6"/>`,
    rattan:
      `<path d="M5 28 C10 20 16 12 27 4" fill="none" stroke="#a8a85a" stroke-width="3"/><path d="M9 24 l2 -1 M14 18 l2 -1 M19 12 l2 -1 M23 8 l2 -1" stroke="#6a6a2a" stroke-width="1.2"/>` +
      `<path d="M4 23 C10 18 15 13 22 5" fill="none" stroke="#c2c27a" stroke-width="2.2"/>`,
    thorns:
      [[8, 22, -30], [16, 14, 10], [23, 22, 40], [12, 9, -60]].map(([x, y, a]) => `<path d="M${x} ${y} l3 -7 l2 6 Z" fill="#2a2620" transform="rotate(${a} ${x} ${y})"/>`).join(''),
    chonta:
      `<rect x="6" y="5" width="6" height="23" rx="1.5" fill="#5b4630" transform="rotate(-12 9 16)"/><rect x="16" y="5" width="6" height="23" rx="1.5" fill="#6b5238" transform="rotate(8 19 16)"/><path d="M9 8 V25 M19 8 V25" stroke="#3a2a1a" stroke-width=".8"/>`,
    spiny_root:
      `<path d="M7 27 L24 5 L28 8 L11 30Z" fill="#5b5446"/>` + dots([[12, 24], [15, 20.5], [18, 16.5], [21, 12.5], [24, 9], [14, 26], [17, 22], [20, 18], [23, 14]], .9, '#1e1a16'),
    rich_compost:
      `<path d="M4 26 C6 15 26 15 28 26Z" fill="#33241a"/>` + dots([[11, 22], [16, 19], [21, 22.5], [14, 24], [19, 25]], 1.3, '#6b4a2c') + `<path d="M9 18 c1 -3 3 -3 4 0 M19 17 c1 -2.5 3 -2.5 4 0 M14 16 c1 -3 3 -3 4 0" fill="none" stroke="#6fae3f" stroke-width="1.3"/>`,
    compost:
      `<path d="M4 26 C6 15 26 15 28 26Z" fill="#4a3523"/>` + dots([[11, 22], [16, 19], [21, 22.5], [14, 24], [19, 25]], 1.3, '#7a5a3a') + `<path d="M9 18 c1 -3 3 -3 4 0 M19 17 c1 -2.5 3 -2.5 4 0" fill="none" stroke="#8cb559" stroke-width="1.2"/>`,
    shellfish:
      `<path d="M5 22 C5 13 15 8 19 9 C25 11 27 17 26 22Z" fill="#7a5a8a"/><path d="M8 21 C10 15 14 12 18 11 M12 21.5 C13 17 16 14 20 13 M17 22 C18 19 20 17 23 16" fill="none" stroke="#b8a0c8" stroke-width="1"/>` +
      `<path d="M4 23 H27" stroke="#5a3a6a" stroke-width="1.5"/>`,
    octopus:
      `<ellipse cx="16" cy="11" rx="7" ry="6" fill="#c86a5a"/>` + [0, 1, 2, 3, 4].map(i => `<path d="M${10 + i * 3} 15 C${9 + i * 3} 21 ${12 + i * 3} 24 ${8 + i * 4} 28" fill="none" stroke="#c86a5a" stroke-width="2"/>`).join('') + dots([[13.5, 10], [18.5, 10]], 1, '#1a1a1a'),
    cooked_seafood: bowl('#c9843f', '#e8a070', dots([[11, 14], [15, 12.5], [19, 13.5], [13, 16], [18, 16]], 1.4, '#f0c0a0')) + steam(13),
    sailcloth:
      `<path d="M7 4 V28" stroke="#8a6038" stroke-width="1.8"/><path d="M8 5 C17 8 24 16 26 26 H8Z" fill="#efe6cf"/><path d="M8 14 C14 15 19 18 22 22 M8 20 C12 20 16 22 19 25" fill="none" stroke="#c8b890" stroke-width="1"/>`,
    moths: `<path d="M11 12 C5 6 2 10 4 14 C6 16 9 14 11 12Z" fill="#c9b48a"/><path d="M11 12 C17 6 20 10 18 14 C16 16 13 14 11 12Z" fill="#c9b48a"/><circle cx="6" cy="11" r="1" fill="#7a6644" stroke="none"/><circle cx="16" cy="11" r="1" fill="#7a6644" stroke="none"/><path d="M11 9 V16" stroke="#5a4630" stroke-width="1.6"/><path d="M10.5 9 l-2 -3 M11.5 9 l2 -3" fill="none" stroke="#5a4630" stroke-width=".7"/><path d="M21 22 C15 16 12 20 14 24 C16 26 19 24 21 22Z" fill="#c9b48a"/><path d="M21 22 C27 16 30 20 28 24 C26 26 23 24 21 22Z" fill="#c9b48a"/><circle cx="16" cy="21" r="1" fill="#7a6644" stroke="none"/><circle cx="26" cy="21" r="1" fill="#7a6644" stroke="none"/><path d="M21 19 V26" stroke="#5a4630" stroke-width="1.6"/><path d="M20.5 19 l-2 -3 M21.5 19 l2 -3" fill="none" stroke="#5a4630" stroke-width=".7"/>`,   // two pale night moths
    bottle:
      `<path d="M13 3 H19 V8 C19 10 23 11 23 15 V27 C23 28.5 22 29 21 29 H11 C10 29 9 28.5 9 27 V15 C9 11 13 10 13 8Z" fill="#9ac8b8" opacity=".9"/><rect x="12.5" y="2" width="7" height="3" rx="1" fill="#7a5a3a"/>` +
      `<path d="M9 18 H23 V27 C23 28.5 22 29 21 29 H11 C10 29 9 28.5 9 27Z" fill="#56b9ec" opacity=".75"/>` + hl(12, 14, 1.4, 3),
    cassava_flour: bowl('#b0683c', '#f2ead6', dots([[11, 14], [15, 12.5], [19, 13.5], [22, 15]], .8, '#ffffff')),
    cassava_bread:
      `<ellipse cx="16" cy="18" rx="12" ry="7.5" fill="#e0b878"/><ellipse cx="16" cy="16.5" rx="10.5" ry="5.8" fill="#f0d098"/>` + dots([[11, 16], [15, 14.5], [19, 16], [22, 17.5], [13, 19], [18, 18.5]], .9, '#b8864a'),
    roast_sweet_potato:
      `<path d="M5 18 C5 11 13 8 19 9 C25 10 28 14 27 18 C26 23 20 26 14 25 C8 24 5 22 5 18Z" fill="#a8452a"/><path d="M12 13 C15 12 19 12 22 14 C20 18 15 19 12 13Z" fill="#f08c2e"/>` + steam(13),
    fish_soup: bowl('#b0683c', '#e8d8a8', `<path d="M10 14 C13 12 18 12 21 14" fill="none" stroke="#c9843f" stroke-width="2"/>` + dots([[12, 15], [19, 15.5]], .9, '#6ab04c')) + steam(13),
    coconut_milk: cup('#f6f2e8', `<path d="M21 6 C24 4 27 6 26 9 C25 11 22 10 21 6Z" fill="#6b4a2b"/>`),
    fruit_mash: bowl('#b0683c', '#f2c840', dots([[11, 14], [15, 12.5], [19, 13.5], [22, 15]], 1.1, '#f08c2e')),
    struct_hut:
      `<path d="M3 15 L16 5 L29 15Z" fill="#8cb559"/><rect x="6" y="15" width="20" height="13" fill="#b0683c"/><rect x="5" y="27" width="22" height="2.5" fill="#2e2e31"/><rect x="13" y="19" width="6" height="9" fill="#6b4a2b"/>` +
      `<path d="M7 9.5 H25" stroke="#5f8a37" stroke-width="1"/>`,
    flint:
      `<path d="M7 25 L10 12 L18 6 L25 11 L26 20 L18 27Z" fill="#7a5f92"/>` +
      `<path d="M12 16 C14 13 18 12 21 14 M11 20 C14 17 19 16 23 18" fill="none" stroke="#d8c8ea" stroke-width="1.1"/>` +
      `<path d="M18 27 L26 20 L25 11" fill="none" stroke="#4f3c63" stroke-width="1.2"/>`,
    coconut_shell:
      `<path d="M4 15 H28 C28 23 22.5 28 16 28 C9.5 28 4 23 4 15Z" fill="#6b4a2b"/><path d="M6 15 H26 C25.5 21 21 25.5 16 25.5 C11 25.5 6.5 21 6 15Z" fill="#f2ece0"/><ellipse cx="16" cy="15" rx="12" ry="2.2" fill="#8ac8e0"/>` +
      `<path d="M7 20 l2 1 M11 24 l1.5 .5 M22 23 l1.5 -.8" stroke="#4a3220" stroke-width=".9"/>`,
    bamboo_shoot:
      `<path d="M11 29 C10 20 12 11 16 3 C20 11 22 20 21 29Z" fill="#c9b46a"/><path d="M11.5 23 C14 21 18 21 20.5 23 M12 17 C14.5 15 17.5 15 20 17 M13.5 11 C15 9.5 17 9.5 18.5 11" fill="none" stroke="#8a6a3a" stroke-width="1"/><path d="M16 3 C15 6 15.5 8 16 9" stroke="#6b7a3a" stroke-width="1"/>`,
    seawater:
      `<path d="M9 6 H23 V10 C23 12 26 14 26 18 V27 C26 28.5 25 29 24 29 H8 C7 29 6 28.5 6 27 V18 C6 14 9 12 9 10Z" fill="#cfe9f2"/><path d="M6 19 H26 V27 C26 28.5 25 29 24 29 H8 C7 29 6 28.5 6 27Z" fill="#2a8fb8"/><path d="M8 21 q2 -1.5 4 0 t4 0 t4 0 t4 0" fill="none" stroke="#e8f6fb" stroke-width="1"/><circle cx="20" cy="13" r="1" fill="#ffffff"/><circle cx="13" cy="15" r=".8" fill="#ffffff"/>`,
    raw_pot:
      `<path d="M9 10 H23 C26 14 27 19 25 24 C23 28 9 28 7 24 C5 19 6 14 9 10Z" fill="#b0683c" opacity=".75"/><path d="M8 10 H24" stroke="#8a4a28" stroke-width="2"/><path d="M9 17 C13 18 19 18 23 17" fill="none" stroke="#d89a6a" stroke-width="1" stroke-dasharray="1.5 1.2"/>`,
    dry_pot:
      `<path d="M9 10 H23 C26 14 27 19 25 24 C23 28 9 28 7 24 C5 19 6 14 9 10Z" fill="#d9a578"/><path d="M8 10 H24" stroke="#a8754a" stroke-width="2"/><path d="M9 17 C13 18 19 18 23 17" fill="none" stroke="#b98656" stroke-width="1.2"/>`,
    tool_tongs:
      `<path d="M8 29 L15 6 C15.5 4 17 4 17.5 6 L24 29" fill="none" stroke="#8cb559" stroke-width="2.4"/><path d="M14 10 H18.5" stroke="#5f8a37" stroke-width="1.2"/><circle cx="16" cy="27" r="3.4" fill="#6b6b6b"/><path d="M14 25 l1 -1.5 M17.5 24.5 l.8 -1.5" stroke="#ff9a26" stroke-width="1"/>`,
    tool_sandals:
      `<path d="M6 8 C6 4 13 4 13 8 V26 C13 29 6 29 6 26Z" fill="#9a7148"/><path d="M19 8 C19 4 26 4 26 8 V26 C26 29 19 29 19 26Z" fill="#9a7148"/><path d="M6 13 L13 10 M6 13 L13 16 M19 13 L26 10 M19 13 L26 16" stroke="#e0cc90" stroke-width="1.3"/>`,
    woven_mat:
      `<rect x="5" y="7" width="22" height="18" rx="1.5" fill="#b8a45a"/>` + [0, 1, 2, 3, 4].map(i => `<path d="M5 ${9.5 + i * 3.6} H27" stroke="#8a7838" stroke-width="1.2"/>`).join('') + [0, 1, 2, 3, 4, 5].map(i => `<path d="M${8 + i * 3.6} 7 V25" stroke="#d4c07a" stroke-width="1.4" stroke-dasharray="2 1.6"/>`).join(''),
    straw:
      [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="M${10 + i * 1.6} 28 C${9 + i * 1.8} 18 ${6 + i * 2.6} 10 ${4 + i * 3.2} 4" fill="none" stroke="${i % 2 ? '#d8c27a' : '#c2a858'}" stroke-width="1.5"/>`).join('') + `<path d="M9 19 H24" stroke="#7a5a2a" stroke-width="2"/>`,
    pandan_leaves:
      [0, 1, 2, 3].map(i => `<path d="M${6 + i * 5} 28 C${7 + i * 5} 18 ${9 + i * 5} 10 ${12 + i * 5} 4 L${13.5 + i * 5} 5 C${11 + i * 5} 11 ${9.5 + i * 5} 19 ${9 + i * 5} 28Z" fill="${i % 2 ? '#b89a5a' : '#a88a4a'}"/>`).join('') + `<path d="M8 22 l1.5 -.6 M13 16 l1.5 -.6 M18 11 l1.5 -.6" stroke="#5a4a2a" stroke-width=".8"/>`,
    latanier:
      `<path d="M16 28 V18" stroke="#7a6a3a" stroke-width="1.8"/><path d="M16 18 L3 10 L5 6 L9 4 L13 3 L16 3 L19 3 L23 4 L27 6 L29 10Z" fill="#8a9a4a"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = Math.PI * (1.05 + i * 0.13); return `<path d="M16 18 L${(16 + Math.cos(a) * 14).toFixed(1)} ${(18 + Math.sin(a) * 14).toFixed(1)}" stroke="#5a6a2a" stroke-width=".9"/>`; }).join(''),
    palm_fronds: (() => {
      const P0 = [4, 29], P1 = [9, 9], P2 = [28, 4];
      let lines = '';
      for (let i = 0; i < 9; i++) {
        const t = 0.12 + i * 0.1, u = 1 - t;
        const px = u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0], py = u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1];
        let tx = 2 * u * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]), ty = 2 * u * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
        const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
        const L = 7.5 - i * 0.55;
        [1, -1].forEach(sg => {
          const ex = px + (-ty * sg) * L + tx * L * 0.55, ey = py + (tx * sg) * L + ty * L * 0.55;
          lines += `M${r2(px)} ${r2(py)} L${r2(ex)} ${r2(ey)} `;
        });
      }
      return `<path d="${lines}" fill="none" stroke="${OL}" stroke-width="3"/><path d="${lines}" fill="none" stroke="#a3bf55" stroke-width="1.5"/>` +
        rod('M4 29 Q9 9 28 4', '#c9b46a', 1.4);
    })(),
    cordage: (() => {
      let ticks = '';
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, [x1, y1] = polar(16, 15, 7.8, a), [x2, y2] = polar(16, 15, 10.6, a + 0.3); ticks += `M${x1} ${y1} L${x2} ${y2} `; }
      return rod('M24 22 C29 25 28.5 28.5 25 30', '#c9a66b', 2.6) +
        `<circle cx="16" cy="15" r="11" fill="#c9a66b"/><path d="${ticks}" fill="none" stroke="#8c6a3a" stroke-width=".9"/>` +
        `<circle cx="16" cy="15" r="7.2" fill="#b8925a"/><circle cx="16" cy="15" r="3.6" fill="#8c6a3a"/>`;
    })(),
    sea_salt:
      `<path d="M3 27 C6 18 12 13 16 13 C20 13 26 18 29 27Z" fill="#f2f6f8"/>` +
      `<g fill="#dfe9ee">` + [[9, 22], [14, 18], [19, 19], [23, 23], [15, 24]].map(([x, y]) => `<rect x="${x - 1.4}" y="${y - 1.4}" width="2.8" height="2.8" transform="rotate(20 ${x} ${y})"/>`).join('') + `</g>` +
      `<path d="M24 5 v6 M21 8 h6 M22 6 l4 4 M26 6 l-4 4" fill="none" stroke="#56b9ec" stroke-width="1.1"/>`,
    raw_water:
      drop(16, 3, 3.7, '#8aa37c') + dots([[12.5, 19], [17, 23], [19.5, 18], [14.5, 25.5]], .9, '#5e6b3e') +
      `<path d="M9.5 21 q2 -1.5 4 0 t4 0 t4 0" fill="none" stroke="#c4d6b8" stroke-width="1"/>`,
    clean_water:
      drop(16, 3, 3.7, '#56b9ec') + hl(12.2, 19, 1.8, 3.6) +
      `<path d="M25 4 v5 M22.5 6.5 h5" fill="none" stroke="#ffffff" stroke-width="1.3"/>`,

    /* ---- Cooked & preserved ---- */
    cooked_rice: bowl('#c9643a', '#f4f1e0', dots([[10, 14], [13, 12.5], [16, 13.5], [19, 12.5], [22, 14], [14.5, 15.5], [18, 15.6]], .75, '#d9d4bf')) + steam(13),
    cooked_taro: leafPlate([[8, 18], [14, 16], [20, 17.5], [12, 21.5], [18, 21.8]].map(([x, y]) => `<rect x="${x - 2.6}" y="${y - 2.4}" width="5.2" height="4.8" rx="1" fill="#b4a2b8"/><path d="M${x - 1.5} ${y - .5} l3 1" fill="none" stroke="#5e4a5e" stroke-width=".9"/>`).join('')) + steam(13),
    cooked_cassava: leafPlate([[7, 13, 14, 22], [12, 12, 17, 22], [17, 12.5, 22, 22.5], [22, 13, 25, 22]].map(([a, b, c, d]) => `<path d="M${a} ${b} L${a + 3} ${b - 1} L${c} ${d} L${c - 3} ${d + .8}Z" fill="#f1dd8a"/>`).join('')) + steam(14),
    cooked_breadfruit:
      `<circle cx="16" cy="19" r="10" fill="#6a4a2a"/>` + dots([[10, 17], [21, 15], [13, 25], [22, 23]], 1.8, '#2e1f12') +
      `<ellipse cx="16" cy="14" rx="7" ry="2.6" fill="#f3e3b0"/>` + steam(13),
    cooked_shoots: bowl('#8cb559', '#e9dfa3', [[10, 13.5], [15, 12.5], [20, 13], [12.5, 15.5], [18, 15.5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1.5" fill="#f4ecbc"/><ellipse cx="${x}" cy="${y}" rx="1" ry=".6" fill="#d6c77e" stroke="none"/>`).join('')) + steam(13),
    dried_fruit:
      leafPlate(
        `<ellipse cx="10" cy="19" rx="5" ry="3.6" fill="#e8902f"/><path d="M7 18 q3 1.5 6 0 M7.5 20.5 q2.5 1 5 0" fill="none" stroke="#b8621a" stroke-width=".8"/>` +
        `<ellipse cx="21" cy="18" rx="5.5" ry="3.6" fill="#e9c33a"/><path d="M17.5 17 q3.5 1.5 7 0 M18 19.5 q3 1 6 0" fill="none" stroke="#b8901a" stroke-width=".8"/>` +
        `<ellipse cx="15.5" cy="14" rx="4.6" ry="3.2" fill="#d9772a"/><path d="M12.5 13.5 q3 1.4 6 0" fill="none" stroke="#a85a16" stroke-width=".8"/>`),
    sugared_fruit:
      `<path d="M9 9 H23 V27 C23 28.5 22 29.5 20.5 29.5 H11.5 C10 29.5 9 28.5 9 27Z" fill="#f6d68a"/>` +
      `<g fill="#f08c2e">` + [[12, 14], [16.5, 13], [20, 15.5], [13, 19], [18, 19.5], [12.5, 24], [17, 25], [20.5, 22]].map(([x, y]) => `<rect x="${x - 1.6}" y="${y - 1.5}" width="3.2" height="3" rx=".6"/>`).join('') + `</g>` +
      `<path d="M8 6 H24 L23 10 H9Z" fill="#c9a66b"/><path d="M10 10 H22" fill="none" stroke="#8c6a3a" stroke-width="1.4"/>` + hl(11, 18, .8, 5),
    electrolyte_drink:
      `<path d="M17 11 L22 2" fill="none" stroke="${OL}" stroke-width="3.4"/><path d="M17 11 L22 2" fill="none" stroke="#e85a8a" stroke-width="1.8"/>` +
      `<circle cx="14" cy="19" r="10" fill="#7ca146"/><ellipse cx="14" cy="12" rx="6" ry="2.2" fill="#f4f1e0"/>` +
      `<circle cx="25" cy="10" r="4.5" fill="#cfe04a"/><path d="M25 10 L25 6 M25 10 L28.8 11.2 M25 10 L22.6 13.3 M25 10 L21.2 9 M25 10 L27.4 13.4" fill="none" stroke="#f7f6c0" stroke-width=".8"/>` + hl(9.5, 17, 2, 3),
    soursop_tea: cup('#c9b87a', `<path d="M17 10 C19 5 23 3.5 26 4 C24 7 21 9 17 10Z" fill="#3f7d3a"/>`),
    lemongrass_tea: cup('#e3e08a', `<path d="M18 11 L24 1.5" fill="none" stroke="${OL}" stroke-width="2.8"/><path d="M18 11 L24 1.5" fill="none" stroke="#a8d878" stroke-width="1.3"/>`),
    ginger_tonic: cup('#e7a64a', `<ellipse cx="17.5" cy="9.5" rx="2.4" ry="1.4" fill="#f4dc7a"/>`),

    /* ---- Live fauna (target card & guide) ---- */
    fauna_fish: fish('#4cc9e6', '#ffe066', `<path d="M15.5 10 C17 13.5 17 18.5 15.5 22" fill="none" stroke="#ffe066" stroke-width="1.6"/>`) + `<path d="M2 28 q3.5 -3 7 0 t7 0 t7 0 t7 0" fill="none" stroke="#56b9ec" stroke-width="1.4"/>`,
    fauna_crab: crab('#dc593b'),
    fauna_rodent:
      rod('M6 22 C1 21 1 15 5 14', '#c9a07a', 1.2) +
      `<path d="M5 22 C5 15 11 11 18 12 C24 12.5 28 16 29 20 C27 22 25 23 21 23 H7 C6 23 5 22.6 5 22Z" fill="#f1ede4"/>` +
      `<path d="M17 12.1 C24 12.5 28 16 29 20 C27 22 25 23 21 23 C19 20 17 16 17 12.1Z" fill="#2a2522" stroke="none"/><path d="M7 14.5 C10 12.6 14 12 17 12.2" fill="none" stroke="#2a2522" stroke-width="2.2"/>` +
      `<circle cx="20" cy="12" r="3.2" fill="#2a2522"/><circle cx="20" cy="12" r="1.6" fill="#e8b4a6" stroke="none"/>` +
      `<circle cx="24.5" cy="17" r="1.1" fill="#f6f0e6" stroke="none"/><circle cx="29" cy="20" r="1" fill="#e88a8a"/>`,
    fauna_gecko: lizard('#7cd996', dots([[11, 20], [16, 18.6], [20.5, 17], [7, 22.8]], 1, '#f7e57c')),
    fauna_amethyst_spider:   // the mascot from above: amethyst carapace with glowing violet eyes, golden abdomen with a violet band, dark legs with gold knees
      [-1, 1].map(sd => [[-68, 14.5], [-30, 13], [18, 9.5], [52, 13]].map(([deg, L], i) => {   // legs I–IV: long, jointed, the knee bent forward
        const a = deg * Math.PI / 180, hx = 16 + sd * 2.4, hy = 11.2 + i * 1.1, kx = r2(hx + sd * Math.cos(a) * L * 0.42), ky = r2(hy + Math.sin(a) * L * 0.42 - 2.6), tx = r2(hx + sd * Math.cos(a) * L), ty = r2(hy + Math.sin(a) * L);
        return `<path d="M${hx} ${r2(hy)} L${kx} ${ky} L${tx} ${ty}" fill="none" stroke="#221a2e" stroke-width=".95" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${kx}" cy="${ky}" r=".75" fill="#e0a92e" stroke="none"/>`;
      }).join('')).join('') +
      `<ellipse cx="16" cy="21.6" rx="4.9" ry="5.9" fill="#d99a26"/><path d="M16 16.4 C17.4 18.6 17.5 22.6 16 26.9 C14.5 22.6 14.6 18.6 16 16.4Z" fill="#4e3380" stroke="none"/>` +
      `<path d="M14.8 19.4 l-2.2 -.9 M17.2 19.4 l2.2 -.9 M14.8 22.2 l-2.6 -.9 M17.2 22.2 l2.6 -.9 M15.1 24.8 l-2 -.9 M16.9 24.8 l2 -.9" stroke="#4e3380" stroke-width=".9"/>` +
      dots([[12.3, 20.4], [19.7, 20.4], [11.9, 23.2], [20.1, 23.2], [13.1, 25.7], [18.9, 25.7]], .6, '#f2e6c4') +
      `<ellipse cx="16" cy="12.4" rx="3.6" ry="3.9" fill="#5b4486"/><ellipse cx="16" cy="10.4" rx="2.4" ry="1.6" fill="#2c2040" stroke="none"/>` +
      dots([[15.2, 10], [16.8, 10]], .75, '#d6a6ff') + dots([[14, 10.8], [18, 10.8], [15.3, 11.2], [16.7, 11.2]], .45, '#d6a6ff'),
    fauna_cone_snail:
      `<path d="M4 16 L26 9 C30 12 30 20 26 23 Z" fill="#efe4c4"/><path d="M8 15 l2 -2 l2 2 Z M13 14 l2 -2.5 l2 2.5 Z M18 12.5 l2.5 -3 l2.5 3 Z M12 19 l2 -2 l2 2 Z M18 20 l2.5 -2.5 l2.5 2.5 Z M23 16 l1.5 -2 l1.5 2 Z" fill="#6a4224" stroke="none"/><path d="M26 9 C29 13 29 19 26 23" fill="none" stroke="#b8862e" stroke-width="1"/><path d="M4 16 l-2 0" stroke="#c88a80" stroke-width="1.4"/>`,
    fauna_stonefish:
      `<path d="M3 19 C5 12 12 9 19 10 C25 11 29 15 29 19 C27 23 22 25 15 25 C9 25 5 23 3 19Z" fill="#7a6a5a"/><path d="M8 11 l1.5 -3 l1.5 3 l1.5 -3.4 l1.5 3.4 l1.5 -3.6 l1.5 3.6 l1.5 -3.2 l1.5 3" fill="#c8705a"/>` +
      `<circle cx="9" cy="15" r="1.6" fill="#9a8a6a"/><circle cx="15" cy="20" r="1.8" fill="#5a4a3e"/><circle cx="21" cy="16" r="1.4" fill="#9a8a6a"/><circle cx="25.5" cy="18" r="1.1" fill="#15110e" stroke="none"/><path d="M27 21 q1.5 1 2 -1" fill="none" stroke="#3a2a22"/>`,
    fauna_flying_fox:
      `<path d="M16 15 C12 10 6 9 2 12 C4 13 5 15 5 17 C7 15.5 9 16 10 18 C11.5 16.5 13.5 16.5 16 18 C18.5 16.5 20.5 16.5 22 18 C23 16 25 15.5 27 17 C27 15 28 13 30 12 C26 9 20 10 16 15Z" fill="#2c201b"/>` +
      `<ellipse cx="16" cy="17.5" rx="3.6" ry="5" fill="#3a2a22"/><ellipse cx="16" cy="14" rx="3.3" ry="2.6" fill="#b07a3a"/><path d="M13.6 11.6 L14.2 9 L15.2 11.2 M18.4 11.6 L17.8 9 L16.8 11.2" fill="#2a1e18"/>` +
      `<path d="M16 16.8 L14.8 14.2 H17.2Z" fill="#4a3226"/><circle cx="14.8" cy="13.4" r=".75" fill="#15110e" stroke="none"/><circle cx="17.2" cy="13.4" r=".75" fill="#15110e" stroke="none"/>`,
    fauna_tortoise:
      `<rect x="7" y="20" width="4" height="6" rx="1.5" fill="#a8935c"/><rect x="20" y="20" width="4" height="6" rx="1.5" fill="#a8935c"/>` +
      `<ellipse cx="27" cy="18.5" rx="3.4" ry="2.6" fill="#a8935c"/><circle cx="28.3" cy="17.8" r=".8" fill="#1a1a1a" stroke="none"/>` +
      `<path d="M4 22 C4 13 10 8.5 15.5 8.5 C21 8.5 27 13 27 22Z" fill="#6e7d47"/>` +
      `<path d="M11 22 L12 14.5 L19 14.5 L20 22 M12 14.5 L9 10.8 M19 14.5 L22 10.8 M15.5 14.5 V8.6 M4.5 18 H11.4 M19.7 18 H26.6" fill="none" stroke="#4a5530" stroke-width="1"/>`,

    /* ---- Tools ---- */
    tool_hands:
      `<path d="M9 29 C7 25 6 20 6.5 16 L7.5 11 C8 9.5 10 9.5 10.2 11 L10.5 15 L10.5 6 C10.5 4.3 13 4.3 13 6 L13.2 13.5 L13.5 4.5 C13.5 2.8 16 2.8 16 4.5 L16.2 13.5 L16.6 5.5 C16.6 3.8 19 3.8 19.1 5.5 L19.4 14.5 L21.5 11.5 C22.6 10 25 11 24.2 13 L21 21 C20 25 19 27 18.5 29Z" fill="#e2b48b"/>`,
    tool_knife:
      `<path d="M14 18 L26 4.5 C29 4 29.5 7 28 9 L18 22Z" fill="#d7dee1"/><path d="M16 19 L27 6.5" fill="none" stroke="#ffffff" stroke-width=".9"/>` +
      rod('M12.4 16.4 L19.6 23.6', '#8a8f91', 1.6) + rod('M5 27 L14 20', '#6b4a2b', 3.6) + dots([[8, 24.8], [11, 22.5]], .7, '#d9cc98'),
    tool_lighter:
      `<path d="M18 7 C15 4.5 17 1.5 18.5 .8 C19 3 22 4 20.5 7Z" fill="#ffb74d"/>` +
      `<rect x="10" y="8" width="12" height="5.5" fill="#b0bec5"/><circle cx="13" cy="8.5" r="2" fill="#78909c"/>` +
      `<rect x="10" y="13" width="12" height="16" rx="2" fill="#c94a38"/>` + hl(13, 20, 1, 4),
    tool_spear:
      rod('M5 28 L23.5 9.5', '#9cc25f', 2.4) +
      `<path d="M21.5 8 L29.5 2.5 L24 10.5Z" fill="#e8dcc0"/>` +
      `<path d="M20.4 10.2 L23 12.8" fill="none" stroke="#a7844f" stroke-width="2.6"/>`,
    tool_canteen:
      rod('M10 9 C4 12 4 22 10 25', '#a7844f', 1.6) +
      `<rect x="10" y="5" width="12" height="24" rx="3" fill="#8cb559"/><path d="M10 17 H22" fill="none"/>` +
      `<rect x="13" y="1.8" width="6" height="4" rx="1" fill="#c9a66b"/>` + hl(13, 11, .9, 4),
    tool_machete:
      `<path d="M12 18 L25 4 C29 3.5 30 7 28 10 C24 15 19 19 15.5 21.5Z" fill="#9aa2a0"/><path d="M14 18.5 L26 6" fill="none" stroke="#d5dbd9" stroke-width=".9"/>` +
      rod('M4 28 L13 19.5', '#7c5c3b', 3.6) + `<path d="M8 23 l2 2 M10 21 l2 2" fill="none" stroke="#d9cc98" stroke-width="1.2"/>`,
    tool_firePlow:
      `<path d="M3 24 L24 18 L26 22 L5 28Z" fill="#b08a55"/><path d="M7 25 L23 20.5" fill="none" stroke="#5e4424" stroke-width="1.2"/>` +
      rod('M14 22 L26 4', '#c9a66b', 2.2) + dots([[8.5, 24.6], [10.5, 23.6]], 1, '#ff8a26') +
      `<path d="M7 20 q-2 -2 0 -4 q2 -2 0 -4" fill="none" stroke="#9aa0a0" stroke-width="1.1"/>`,
    tool_hoe:
      rod('M6 29 L22 7', '#8a6038', 2.6) + `<path d="M19 5 L29 8 L27.5 12 L20.5 9.5Z" fill="#7a5f92"/>` + `<path d="M19.5 8.5 l3 2.2" fill="none" stroke="#c9a66b" stroke-width="2.4"/>`,
    tool_adze:
      rod('M8 29 L19 6', '#8a6038', 2.6) + `<path d="M16 4.5 C22 2.5 27.5 6 29 13 C26.5 14 25 13.5 24.5 12 C22.5 9 20 8.8 17 9.5Z" fill="#6b5a52"/>`,
    tool_axe:
      rod('M7 29 L21 6', '#8a6038', 2.6) + `<path d="M17 4 C22 2 28 4 29 9 C25 9 21 11 19.5 13Z" fill="#2e2e31"/>` + `<path d="M18.5 8 l3 2" fill="none" stroke="#8a8a4a" stroke-width="2.4"/>`,
    tool_bow:
      `<path d="M8 3 C22 8 22 24 8 29" fill="none" stroke="#5b4630" stroke-width="2.6"/><path d="M8 3 V29" fill="none" stroke="#e8dcc0" stroke-width=".9"/>` +
      rod('M4 16 L27 16', '#a5c86a', 1.4) + `<path d="M26 13.5 L30 16 L26 18.5Z" fill="#5b4630"/>`,
    tool_hooks:
      rod('M24 3 L24 29', '#8cb559', 3.4) + `<ellipse cx="24" cy="15" rx="5" ry="7" fill="#c9a66b"/>` +
      `<path d="M19.6 12 Q24 14 28.4 12 M19 15 Q24 17 29 15 M19.6 18 Q24 20 28.4 18" fill="none" stroke="#7c5a2e" stroke-width="1.1"/>` +
      `<path d="M23 4 C17 1 11 3 11 9" fill="none" stroke="#8a6a3c" stroke-width="1.3"/>` +
      `<path d="M11 9 V20 C11 28 2.5 28 3 20 L3.4 16.5 L6 20" fill="none" stroke="#3a2a1c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M11 8.5 V12" fill="none" stroke="#c9a66b" stroke-width="3.4"/>`,
    tool_steelMachete:
      `<path d="M11.5 18.5 L24 4.5 C28 2.5 30.5 5 29 9 C25 14.5 19.5 19 15 21.5Z" fill="#c3ccd0"/><path d="M13.5 19 L25.5 6" fill="none" stroke="#ffffff" stroke-width=".9"/>` +
      rod('M4 28 L13 19.5', '#5a3f28', 3.8) + dots([[7, 25.2], [10, 22.4]], .8, '#d9cc98'),
    tool_ironHooks:
      `<path d="M22 4 C16 1 11 3 11 9" fill="none" stroke="#8a6a3c" stroke-width="1.3"/><ellipse cx="24" cy="15" rx="5" ry="7" fill="#c9a66b"/>` +
      `<path d="M19.6 12 Q24 14 28.4 12 M19 15 Q24 17 29 15 M19.6 18 Q24 20 28.4 18" fill="none" stroke="#7c5a2e" stroke-width="1.1"/>` +
      `<path d="M11 9 V20 C11 28 2.5 28 3 20 L3.4 16.5 L6 20" fill="none" stroke="#6b6664" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    tool_grater:
      `<path d="M7 27 L24 5 L28 8 L11 30Z" fill="#5b5446"/>` + dots([[12, 24], [15, 20.5], [18, 16.5], [21, 12.5], [24, 9], [14, 26], [17, 22], [20, 18], [23, 14]], .9, '#1e1a16'),
    tool_pot:
      `<path d="M6 12 H26 C27 22 23 29 16 29 C9 29 5 22 6 12Z" fill="#b4744a"/><rect x="5" y="9.5" width="22" height="3.5" rx="1.5" fill="#c98a5a"/>` + `<path d="M9 18 C12 19.5 20 19.5 23 18" fill="none" stroke="#8a5233" stroke-width="1"/>`,
    tool_flintSpear:
      rod('M5 28 L23.5 9.5', '#9cc25f', 2.4) + `<path d="M21.5 8 L29.5 2.5 L24 10.5Z" fill="#7a5f92"/>` + `<path d="M20.4 10.2 L23 12.8" fill="none" stroke="#8a8a4a" stroke-width="2.6"/>`,
    tool_chiliSpray:
      `<rect x="13" y="5" width="5" height="5.5" fill="#a7844f"/><path d="M18 6.5 H21" fill="none" stroke-width="1.6"/>` +
      `<rect x="10" y="10" width="11" height="19" rx="2.5" fill="#8cb559"/>` +
      `<path d="M13 16 C15 15.5 16 17 16.5 19 C17 21 18 22.5 19 23.5 C16.5 24 14 22.5 13.5 20 C13 18.5 12.6 17 13 16Z" fill="#e2352a"/>` +
      dots([[24, 4.5], [26.5, 6.5], [25.5, 2.5], [28.5, 4.8], [27.5, 8.6]], .9, '#f08a7a'),

    /* ---- Structures ---- */
    struct_campfire:
      [[5, 27], [10, 28.5], [16, 29], [22, 28.5], [27, 27]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="2" fill="#7d817d"/>`).join('') +
      rod('M6 26 L25 18', '#8a6038', 2.6) + rod('M26 26 L7 18', '#7a5230', 2.6) +
      `<path d="M16 23 C9 19 12 11 15 4.5 C16 8.5 19 8.5 18.5 5 C23 10 23 19 16 23Z" fill="#ff9a26"/>` +
      `<path d="M16 21.5 C13 18.5 14 14.5 16 11.5 C17 14.5 19 15.5 18.5 13.5 C20 16.5 19 20 16 21.5Z" fill="#ffe066" stroke="none"/>`,
    struct_shelter:
      `<path d="M2 28 L16 5 L30 28Z" fill="#b5a24f"/>` +
      `<path d="M9 16.5 L23 16.5 M6 22 L26 22 M12.5 11 L19.5 11" fill="none" stroke="#8a7a32" stroke-width="1"/>` +
      `<path d="M12 28 L16 19.5 L20 28Z" fill="#4a3a22"/>`,
    struct_garden:
      `<path d="M3 20 V24 L16 29 V25Z" fill="#8cb559"/><path d="M29 20 V24 L16 29 V25Z" fill="#79a34b"/>` +
      `<path d="M3 20 L16 15 L29 20 L16 25Z" fill="#6b4a2b"/>` +
      [[10, 19.5], [16, 17.3], [22, 19.5], [16, 22]].map(([x, y]) => `<path d="M${x} ${y} C${x - 1} ${y - 3} ${x - 3} ${y - 4} ${x - 4} ${y - 4} C${x - 3} ${y - 1.5} ${x - 1.5} ${y - .5} ${x} ${y}Z M${x} ${y} C${x + 1} ${y - 3} ${x + 3} ${y - 4} ${x + 4} ${y - 4} C${x + 3} ${y - 1.5} ${x + 1.5} ${y - .5} ${x} ${y}Z" fill="#7be078"/>`).join(''),
    struct_rain_collector:
      `<path d="M6 16 H26 L23 29 H9Z" fill="#8cb559"/><path d="M7.4 22 H24.6" fill="none" stroke="#5f8a37" stroke-width="1"/>` +
      `<ellipse cx="16" cy="16" rx="10" ry="2.6" fill="#4bc3e8"/>` +
      drop(9, 3, 1, '#56b9ec') + drop(16, 1, 1, '#56b9ec') + drop(23, 4, 1, '#56b9ec'),
    struct_fire_cover:
      rod('M7 13 V29', '#8a6a42', 1.6) + rod('M25 13 V29', '#8a6a42', 1.6) + `<path d="M3 14 L16 4 L29 14Z" fill="#b5a24f"/><path d="M8 10.5 H24" stroke="#8a7a32" stroke-width="1"/>` +
      `<path d="M16 28 C12 25 13.5 21.5 15.5 18.5 C16.2 21 18 21.5 17.6 19.6 C20 22.5 19.5 26.5 16 28Z" fill="#ff9a26"/><path d="M10 29 H22" stroke="#6b6b6b" stroke-width="2"/>`,
    struct_storage:
      rod('M9 19 L8 29.5', '#8cb559', 1.6) + rod('M23 19 L24 29.5', '#8cb559', 1.6) +
      `<rect x="6" y="11" width="20" height="9" rx="1" fill="#9a7148"/><path d="M6 15.5 H26 M12.5 11 V20 M19.5 11 V20" fill="none" stroke="#6b4a2b" stroke-width=".9"/>` +
      `<path d="M3.5 12 L16 3.5 L28.5 12Z" fill="#b5a24f"/>`,
    struct_drying_rack:
      rod('M7 5 V29', '#8cb559', 1.8) + rod('M25 5 V29', '#8cb559', 1.8) + rod('M5 8 H27', '#a5c86a', 1.6) +
      `<rect x="9.5" y="9" width="3.2" height="11" rx="1" fill="#a5452a"/><rect x="14.5" y="9" width="3.2" height="13" rx="1" fill="#d98057"/><rect x="19.5" y="9" width="3.2" height="10" rx="1" fill="#8a4b25"/>`,
    struct_fish_trap:
      `<path d="M2 28 q3.5 -3 7 0 t7 0 t7 0 t7 0" fill="none" stroke="#56b9ec" stroke-width="1.6"/>` +
      `<path d="M4 10 L26 13 C29 14 29 18 26 19 L4 22 C2 19 2 13 4 10Z" fill="#c9b07a"/>` +
      `<path d="M9 10.7 V21.3 M14 11.4 V20.6 M19 12 V20 M24 12.7 V19.3 M4 16 H27.8 M4 13 L26 14.5 M4 19 L26 17.6" fill="none" stroke="#8a7440" stroke-width=".8"/>` +
      `<ellipse cx="4" cy="16" rx="2" ry="6" fill="#6b5530"/>`,
    struct_rodent_snare:
      `<path d="M4 27 H28" fill="none" stroke="#6b4a2b" stroke-width="1.4"/>` +
      rod('M16 4 L16 27', '#9a7148', 2) +
      `<path d="M16 6 C23 8 25 17 21 25.5" fill="none" stroke="#d9cc98" stroke-width="1.4"/>` +
      `<ellipse cx="16" cy="26" rx="8" ry="2.6" fill="none" stroke="${OL}" stroke-width="2.8"/><ellipse cx="16" cy="26" rx="8" ry="2.6" fill="none" stroke="#d9cc98" stroke-width="1.4"/>`,
    struct_compost:
      `<path d="M3 28 H29 L27 18 H5Z" fill="#8a6038"/><path d="M4 23 H28" fill="none" stroke="#5e4424" stroke-width="1"/>` +
      `<path d="M6 18 C8 10 24 10 26 18Z" fill="#4a3523"/>` + dots([[11, 15], [16, 13], [21, 15.5], [14, 16.5]], 1.4, '#9cb84e') + dots([[18, 15], [12, 13]], 1.2, '#e0c040'),
    struct_oven:
      `<rect x="3" y="24" width="26" height="5" rx="1.5" fill="#2e2e31"/><path d="M5 24 C5 10 27 10 27 24Z" fill="#b4744a"/>` +
      `<path d="M12 24 C12 18 20 18 20 24Z" fill="#1e1410"/><rect x="18" y="8" width="3.5" height="5" fill="#9a6440"/>` + `<path d="M14 23 C15 21 17 21 18 23" fill="none" stroke="#ff9a26" stroke-width="1.2"/>`,
    struct_pest_border:
      `<path d="M2 28 C6 23 26 23 30 28Z" fill="#6b4a2b"/>` +
      `<path d="M6 25 C5 19 3 15 2 12 C5 15 7 19 8 24Z M8 25 C8 18 9 13 11 10 C10.5 15 10 20 10 25Z" fill="#a8d878"/>` +
      Array.from({ length: 6 }, (_, i) => { const [x, y] = polar(16, 15, 3.4, i * Math.PI / 3); return `<circle cx="${x}" cy="${y}" r="2.6" fill="#f39a1f"/>`; }).join('') +
      `<circle cx="16" cy="15" r="1.8" fill="#c9631a"/><path d="M16 18 V25" fill="none" stroke="#3d7a2f" stroke-width="1.4"/>` +
      `<path d="M23 12 C26 12 27 15 27.5 18 C28 21 29 23 30 24 C26.5 24.5 24 22 23.5 19 C23 16.5 22.5 14 23 12Z" fill="#e2352a"/>`,
    struct_well:
      rod('M8 3.5 V20', '#8a6038', 1.8) + rod('M24 3.5 V20', '#8a6038', 1.8) + rod('M6 5 H26', '#9a7148', 1.8) +
      `<path d="M5 19 V26.5 C5 30.5 27 30.5 27 26.5 V19Z" fill="#8f8a80"/>` +
      `<path d="M5 23 C9 25.2 23 25.2 27 23 M10.5 21.2 V24.8 M16 21.8 V29 M21.5 21.2 V24.8 M8 25 V28.5 M24 25 V28.5" fill="none" stroke="#5f5b54" stroke-width=".8"/>` +
      `<ellipse cx="16" cy="19" rx="11" ry="3.4" fill="#aaa498"/><ellipse cx="16" cy="19.3" rx="8" ry="2.2" fill="#3b7fa8"/>` +
      `<path d="M16 5 V12" fill="none" stroke="#d9cc98" stroke-width="1"/><path d="M13.2 12 H18.8 L18 16.5 H14Z" fill="#9a7148" stroke="${OL}" stroke-width=".8"/>`,
    struct_raft:
      `<path d="M1 26 q3.75 -3 7.5 0 t7.5 0 t7.5 0 t7.5 0" fill="none" stroke="#56b9ec" stroke-width="1.6"/>` +
      [10.5, 13.5, 16.5, 19.5, 22.5].map(y => `<rect x="3" y="${y}" width="26" height="2.8" rx="1.4" fill="#c9b86a" stroke="#7d6e34" stroke-width=".7"/>`).join('') +
      `<path d="M8 10 V25.5 M24 10 V25.5" fill="none" stroke="#6b4a2b" stroke-width="1.3"/>`,
    struct_raft_log:
      `<path d="M1 26 q3.75 -3 7.5 0 t7.5 0 t7.5 0 t7.5 0" fill="none" stroke="#56b9ec" stroke-width="1.6"/>` +
      [9, 14.5, 20].map(y => `<rect x="2.5" y="${y}" width="27" height="5.2" rx="2.6" fill="#b3a690" stroke="#6f6450" stroke-width=".8"/>`).join('') +
      `<path d="M9 8 V26 M23 8 V26" fill="none" stroke="#6b4a2b" stroke-width="1.6"/>`,
    struct_canoe:
      `<path d="M1 26 q3.75 -3 7.5 0 t7.5 0 t7.5 0 t7.5 0" fill="none" stroke="#56b9ec" stroke-width="1.6"/>` +
      rod('M10 18 L10 10 M22 18 L22 10', '#9a7148', 1.2) + rod('M6 10 H27', '#c9b86a', 1.6) +
      `<path d="M2 15 C7 23.5 25 23.5 30 15 C24 18 8 18 2 15Z" fill="#8b5a2b" stroke="${OL}" stroke-width=".9"/>` +
      `<path d="M5 15.6 C10 19 22 19 27 15.6" fill="none" stroke="#4a3020" stroke-width="1.4"/>`,
    struct_site:
      `<ellipse cx="16" cy="25" rx="13" ry="4.5" fill="#e3d3a4" stroke="#8a6038" stroke-width="1.2" stroke-dasharray="2.6 2"/>` +
      rod('M8 25.5 V14', '#9a7148', 1.5) + rod('M24 25.5 V14', '#9a7148', 1.5) +
      `<path d="M8 16 H24" fill="none" stroke="#f4ead0" stroke-width="1.1"/>` +
      rod('M16 26 V4', '#6b4a2b', 1.4) + `<path d="M16 4 L26 7.2 L16 10.4Z" fill="#e2352a" stroke="${OL}" stroke-width=".8"/>`,
    pile:
      `<path d="M3 27 C5 20 10 17 16 17 C22 17 27 20 29 27Z" fill="#9a7a52"/>` +
      rod('M7 22 L19 15', '#8a6038', 3) + `<circle cx="19" cy="15" r="2" fill="#e1c393"/>` +
      `<circle cx="22.5" cy="19" r="4.2" fill="#8b5a2b"/>` + dots([[23.5, 17.4], [25, 18.4]], .8, '#3a2410') +
      `<path d="M8 25 L10 21 L14 20.5 L15.5 24 L12 26Z" fill="#7d817d"/>` +
      `<path d="M14 14 C13.5 19 17 21.5 21 20.5 C20.5 20 20.4 19.6 20.6 19.1 C17.3 19.4 15.6 17 16 14Z" fill="#f3d23e"/>`
  };

  const ITEM_COLORS = {
    firewood: '#8a6038', wet_wood: '#5a4a36', stones: '#9a9a94', basalt: '#2e2e31', flint: '#c9b8d8', obsidian: '#16161c', obsidian_flake: '#2a2a34', clay: '#b0683c', palm_fronds: '#9cb84e', green_leaves: '#5f9a3e', log: '#8a6a44', driftwood_log: '#b3a690', dry_log: '#b08a5c', cordage: '#c9a66b', sea_salt: '#eef3f5',
    raw_water: '#7aa38a', clean_water: '#56b9ec', cooked_rice: '#f4f1e0', cooked_taro: '#b4a2b8', cooked_cassava: '#f1dd8a',
    cooked_breadfruit: '#8a5a33', cooked_shoots: '#e9dfa3', cooked_fish: '#c9843f', cured_fish: '#f4e6dc', cooked_crab: '#f08a3c',
    cooked_meat: '#a5592c', smoked_fish: '#8a4b25', smoked_meat: '#7a2f1e', dried_fruit: '#e8902f', sugared_fruit: '#f2b04a',
    electrolyte_drink: '#7ca146', soursop_tea: '#c9b87a', lemongrass_tea: '#e3e08a', ginger_tonic: '#e7a64a',
    raw_fish: '#4cc9e6', raw_crab: '#dc593b', raw_rodent: '#e88a8a',
    resin: '#e8c45a', glue: '#5a3a1e', rattan: '#a8a85a', thorns: '#2a2620', chonta: '#5b4630', spiny_root: '#5b5446', compost: '#4a3523',
    cassava_flour: '#f4efe0', cassava_bread: '#e0c088', roast_sweet_potato: '#c8662a', fish_soup: '#d9c9a0', coconut_milk: '#f6f4ee', fruit_mash: '#f0c040'
  };

  function color(id) {
    const p = PS.DATA && PS.DATA.PLANTS[id];
    if (p) return p.fruitColor || p.accent || p.color;
    return ITEM_COLORS[id] || '#c9a66b';
  }

  function fallback(id) {
    const letter = String(id || '?').charAt(0).toUpperCase();
    return `<circle cx="16" cy="16" r="11" fill="${color(id)}"/><text x="16" y="20.5" font-size="12" font-weight="700" text-anchor="middle" fill="${OL}" stroke="none" font-family="sans-serif">${letter}</text>`;
  }

  const UNKNOWN_BADGE = `<circle cx="25.5" cy="25.5" r="5.6" fill="#ebba62" stroke="${OL}" stroke-width="1.2"/><text x="25.5" y="28.6" font-size="8.5" font-weight="800" text-anchor="middle" fill="${OL}" stroke="none" font-family="sans-serif">?</text>`;

  /** Raw SVG for any icon key (item id, tool_*, struct_*, fauna_*, pile). */
  function html(key, size = 22, opts = {}) {
    let body = ICONS[key];
    if (!body && PS.guide && PS.guide.PIX[key]) {   // plants added later: the magnifier's fruit drawing, shrunk into the icon
      try { body = `<svg x="0" y="2" width="32" height="28" viewBox="10 0 180 140">${PS.guide.PIX[key].fruit()}</svg>`; } catch (e) { body = null; }
    }
    body = body || fallback(key);
    return `<svg class="ic${opts.cls ? ' ' + opts.cls : ''}" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">` +
      `<g stroke="${OL}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round">${body}</g>` +
      (opts.unknown ? UNKNOWN_BADGE : '') + `</svg>`;
  }

  /** Item icon that respects botany progress (unidentified plants get a "?" badge). */
  function forItem(id, size = 22) {
    const unknown = !!(PS.DATA && PS.DATA.PLANTS[id] && PS.state && PS.state.get && PS.state.get() && PS.state.getBotanyStage(id) === 0);
    return html(id, size, { unknown });
  }

  /** Icon on a soft rounded tile — used in inventory, crafting and guide cards. */
  function tile(key, size = 34, isItem = true) {
    return `<span class="ic-tile" style="width:${size + 8}px;height:${size + 8}px">${isItem ? forItem(key, size) : html(key, size)}</span>`;
  }

  return { html, forItem, tile, color, has: key => !!ICONS[key] };
})();
