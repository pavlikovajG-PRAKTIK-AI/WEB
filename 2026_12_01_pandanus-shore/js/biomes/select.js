/* ============================================================================
   js/biomes/select.js — Picks the active biome pack before the rules load.
   Packs register themselves in PS.BIOMES[id]. The choice: ?biome=<id> in the
   address, otherwise the last one used, otherwise 'indian-ocean'.
   ============================================================================ */
window.PS = window.PS || {};
PS.BIOMES = PS.BIOMES || {};
(function () {
  let id = null;
  try { id = new URLSearchParams(location.search).get('biome'); } catch (e) { /* no URL API */ }
  try { if (!id) id = localStorage.getItem('ps_biome'); } catch (e) { /* storage off */ }
  if (!id || !PS.BIOMES[id]) id = 'indian-ocean';
  try { localStorage.setItem('ps_biome', id); } catch (e) { /* storage off */ }
  PS.BIOME_ID = id;
  PS.BIOME = PS.BIOMES[id];
})();
