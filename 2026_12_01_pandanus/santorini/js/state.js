/* Thera: game state, saving and loading (browser storage and Ctrl+S to a file). */
window.TH = window.TH || {};
TH.state = (function () {
  const KEY = 'thera.save.v2', VERSION = 2;
  let s = null;
  function createInitial() {
    return {
      v: VERSION, stage: 0, minute: TH.STAGES[0].minute, arrived: false,   // arrived = the story card of this stop has been read
      player: { x: -3, z: 186.3, yaw: -1.6, pitch: -0.02 },
      clues: {},        // clue id -> { stage, tries }
      omen: false,      // the false clue has been heard
      assembly: null,   // { i, mistakes, log: [] }
      cargo: null, over: null,   // over: 'sailed' | 'stayed' | 'late'
      found: {}, frescoes: {}, read: {}, notes: { sequence: true, townplan: true, island: true }, shots: {},
      controls: { freeMouse: true, sensitivity: 1.0, smoothness: 0.72, invertY: false, deadzone: 0.28 }, sound: true, volume: 0.7
    };
  }
  const get = () => s, set = v => { s = v; };
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(s)); return true; }
    catch (e) { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, s, { shots: {} }))); return true; } catch (e2) { return false; } }
  }
  function accept(text) {
    let d; try { d = JSON.parse(text); } catch (e) { return false; }
    if (!d || d.v !== VERSION || !(d.stage >= 0 && d.stage < TH.STAGES.length) || !d.player || !isFinite(d.player.x) || !isFinite(d.player.z)) return false;
    const base = createInitial(); for (const k in base) if (d[k] === undefined) d[k] = base[k];
    s = d; return true;
  }
  function load() { let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { /* no storage */ } return !!raw && accept(raw); }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  function initFile() {
    if (!window.SaveFile) return;
    SaveFile.init({ name: () => 'Thera_stop' + (s.stage + 1), id: () => KEY, data: () => JSON.stringify(s), toast: m => TH.ui.toast(m),
      load: f => f.text().then(t => { if (accept(t)) { save(); location.reload(); } else TH.ui.toast('This file is not a saved game of Thera.'); }) });
  }
  return { KEY, VERSION, createInitial, get, set, save, load, accept, clear, initFile };
})();
