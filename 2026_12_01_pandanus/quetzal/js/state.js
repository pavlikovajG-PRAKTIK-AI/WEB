/* Quetzal Divide: game state, saving and loading (browser storage and Ctrl+S to a file). */
window.QD = window.QD || {};
QD.state = (function () {
  const KEY = 'quetzal.save.v1', MORNING = 'quetzal.morning.v1', VERSION = 1;
  let s = null;
  const fresh = () => ({
    v: VERSION, phase: 'title', stage: 1, day: 1, minute: 330, km: 0, queue: [], qi: 0, energy: 100, food: 4, bars: 4, tablets: 10,
    wet: 0, rain: false, kit: {}, tries: {}, done: {}, found: {}, missed: [], burn: 0, walkH: 0, debt: 0, ate: 0, toll: {}, used: 0, eaten: 0, hard: false, stageDone: 0, camp: null, log: [], over: null, seen: {}
  });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
  function morning() { try { localStorage.setItem(MORNING, JSON.stringify(s)); } catch (e) { /* storage off */ } }
  function accept(text) {
    let d; try { d = JSON.parse(text); } catch (e) { return false; }
    if (!d || d.v !== VERSION || !(d.stage >= 1 && d.stage <= 16) || !isFinite(d.energy) || !Array.isArray(d.queue) || !d.found) return false;
    s = Object.assign(fresh(), d); QD.setRoute(s.hard); return true;
  }
  const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const load = () => { const t = read(KEY); return !!t && accept(t); };
  const loadMorning = () => { const t = read(MORNING); return !!t && accept(t); };
  function initFile(reload) {
    SaveFile.init({ name: () => 'QuetzalDivide_day' + s.day, id: () => KEY, data: () => JSON.stringify(s), toast: m => QD.ui.toast(m),
      load: f => f.text().then(t => { if (accept(t)) { save(); reload(); QD.ui.toast('Game loaded.'); } else QD.ui.toast('This file is not a saved game of Quetzal Divide.'); }) });
  }
  return { KEY, fresh, get: () => s, set: v => { s = v; QD.setRoute(v.hard); }, save, morning, load, loadMorning, accept, initFile, has: () => !!read(KEY), hasMorning: () => !!read(MORNING) };
})();
