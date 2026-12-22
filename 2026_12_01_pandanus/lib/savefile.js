/* Pandanus: save a game to a file on any disk and load it back. Shared by all the games.
   Ctrl+S asks for the place once (Chrome, Edge), then writes to the same file; a browser without the
   file picker (Firefox, Safari) downloads the file instead.
   SaveFile.init({ name: () => 'file name without .json', id: () => key of the game being played, data: () => text, load: file => {}, toast: text => {} }) */
window.SaveFile = (function () {
  let G = null, handle = null, handleId = null, busy = false;
  const TYPES = [{ description: 'Saved game', accept: { 'application/json': ['.json'] } }];
  const clean = n => String(n || 'game').replace(/[\\/:*?"<>|]+/g, '_');

  function download(text, name) {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    G.toast(`💾 Game saved as ${name} (in your downloads folder).`);
  }
  // ask = true: always choose the place; otherwise write to the file chosen before for this same game
  async function save(ask) {
    if (!G || busy) return false;
    busy = true;
    const name = clean(G.name()) + '.json', id = String(G.id());
    try {
      if (!window.showSaveFilePicker) { download(G.data(), name); return true; }
      if (ask || !handle || handleId !== id) {
        try { handle = await window.showSaveFilePicker({ suggestedName: name, types: TYPES }); handleId = id; }
        catch (e) {
          if (e && e.name === 'AbortError') return false;              // the player closed the window
          download(G.data(), name); return true;
        }
      }
      const w = await handle.createWritable(); await w.write(G.data()); await w.close();
      G.toast(`💾 Game saved to ${handle.name}. Ctrl+S saves to the same file again.`);
      return true;
    } catch (e) {
      handle = null; G.toast('⚠️ The game could not be saved to that file. Press Ctrl+S and choose another place.');
      return false;
    } finally { busy = false; }
  }
  function load() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none';
    inp.onchange = () => { const f = inp.files[0]; inp.remove(); if (f) G.load(f); };
    document.body.appendChild(inp); inp.click();
  }
  window.addEventListener('keydown', e => {
    if (!G || !(e.ctrlKey || e.metaKey) || e.altKey || (e.key || '').toLowerCase() !== 's') return;
    e.preventDefault(); e.stopImmediatePropagation();                  // not the browser's "save page", and no step back
    if (!e.repeat) save(false);
  }, true);
  return { init: g => { G = g; }, save, load };
})();
