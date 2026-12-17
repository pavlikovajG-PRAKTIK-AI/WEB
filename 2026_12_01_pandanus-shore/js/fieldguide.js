/* ============================================================================
   js/fieldguide.js — Field guide engine: draws the active biome's close-ups
   (leaf, bark/stem, fruit), its vocabulary hints, taste & touch tests and fibre plants.
   The species data live in the biome pack (js/biomes/<id>/guide.js); 100% offline.
   ============================================================================ */
window.PS = window.PS || {};

PS.guide = (function () {
  const G = (PS.BIOME && PS.BIOME.guide) || { PIX: {}, LENS: {}, SENSES: {}, FIBRE: {} };
  const { PIX, LENS, SENSES, FIBRE } = G;
  function picture(id, part) {
    const f = PIX[id] && PIX[id][part];
    let inner = '';
    try { inner = f ? f() : ''; } catch (e) { inner = ''; }
    return `<svg viewBox="0 0 200 140" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round"><rect width="200" height="140" fill="#f7f3e6"/>${inner}</svg>`;
  }
  return { PIX, LENS, SENSES, FIBRE, picture, isFibre: id => !!FIBRE[id] };
})();
