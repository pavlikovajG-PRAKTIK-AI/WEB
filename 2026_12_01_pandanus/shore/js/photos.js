/* ============================================================================
   js/photos.js — Real photographs for identified species (field guide / atlas).
   Food plants show their fruit (or crop), the others their leaves.
   Photos come from Wikimedia Commons (free licences only), are loaded in the
   player's browser when online, and are always shown with author, licence and
   a link to the file page. The chosen photo is remembered in localStorage.
   Search terms: the biome pack's PHOTO table, otherwise "<scientific> fruit|leaves".
   ============================================================================ */
window.PS = window.PS || {};

PS.photos = (function () {
  const API = 'https://commons.wikimedia.org/w/api.php';
  const KEY = id => `ps_photo_${PS.BIOME_ID || 'x'}_${id}`;
  const FREE = /^(cc0|cc[ -]by|cc[ -]by-sa|public domain|pd\b|pd-|attribution|gfdl|fal)/i;
  const pending = {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const strip = html => { const d = document.createElement('div'); d.innerHTML = html || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };

  function plantOf(id) { return PS.DATA.PLANTS[id] || PS.DATA.JUNGLE_PLANTS[id]; }
  /** Fruit of a food plant, leaves of the others. */
  function partOf(id) { const p = PS.DATA.PLANTS[id]; return p && !p.poison && p.kcal > 0 ? 'fruit' : 'leaves'; }
  function query(id) {
    const own = ((PS.BIOME && PS.BIOME.PHOTO) || {})[id];
    if (own) return own;
    const p = plantOf(id); return `${(p && p.scientific) || id} ${partOf(id)}`;
  }
  function load(id) { try { return JSON.parse(localStorage.getItem(KEY(id)) || 'null'); } catch (e) { return null; } }
  function save(id, v) { try { localStorage.setItem(KEY(id), JSON.stringify(v)); } catch (e) { /* storage full or off */ } }

  /** Ask Commons for freely licensed photos matching the search; keep up to 8. */
  async function fetchList(id) {
    const q = `${query(id)} filetype:bitmap`;
    const url = `${API}?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(q)}` +
      `&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|ObjectName`;
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
    const js = await r.json(), pages = Object.values((js.query && js.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    return pages.map(pg => {
      const ii = pg.imageinfo && pg.imageinfo[0]; if (!ii || !/jpe?g|png/i.test(ii.mime || '')) return null;
      const m = ii.extmetadata || {}, lic = strip(m.LicenseShortName && m.LicenseShortName.value);
      if (!FREE.test(lic)) return null;
      return { src: ii.thumburl || ii.url, page: ii.descriptionurl, artist: strip(m.Artist && m.Artist.value).slice(0, 80) || 'unknown author', lic, licUrl: (m.LicenseUrl && m.LicenseUrl.value) || '', title: (pg.title || '').replace(/^File:/, '') };
    }).filter(Boolean).slice(0, 8);
  }

  function figure(id, big) {
    const p = plantOf(id), part = partOf(id), c = load(id), cls = big ? 'ps-photo big' : 'ps-photo';
    const cap = `${part === 'fruit' ? 'Fruit' : 'Leaves'} of <i>${esc(p ? p.scientific : id)}</i>`;
    if (c && c.list && c.list.length) {
      const ph = c.list[(c.i || 0) % c.list.length];
      return `<figure class="${cls}" data-photo="${id}"><img src="${esc(ph.src)}" alt="${esc((p && p.name) || id)}: ${part}" loading="lazy" onerror="PS.photos.broken('${id}')">
        <figcaption>${cap}. Photo: ${esc(ph.artist)}, <a href="${esc(ph.licUrl || ph.page)}" target="_blank" rel="noopener">${esc(ph.lic)}</a>, <a href="${esc(ph.page)}" target="_blank" rel="noopener">Wikimedia Commons</a>
        ${big && c.list.length > 1 ? `<button class="btn btn-sm" onclick="PS.photos.next('${id}')">↻ Another photo (${((c.i || 0) % c.list.length) + 1}/${c.list.length})</button>` : ''}</figcaption></figure>`;
    }
    const msg = c && c.none ? 'No free photo found on Wikimedia Commons.' : (navigator.onLine === false ? 'The photo loads from Wikimedia Commons when you are online.' : 'Loading a photo from Wikimedia Commons…');
    return `<figure class="${cls} empty" data-photo="${id}"><div class="ps-photo-ph">📷</div><figcaption>${cap}. ${msg}${big && c && (c.none || c.err) ? ` <button class="btn btn-sm" onclick="PS.photos.retry('${id}')">Try again</button>` : ''}</figcaption></figure>`;
  }
  function refresh(id) { document.querySelectorAll(`figure[data-photo="${id}"]`).forEach(f => { f.outerHTML = figure(id, f.classList.contains('big')); }); }

  /** Fill the empty photo slots inside `root` (fetching once per species). */
  function hydrate(root) {
    (root || document).querySelectorAll('figure.ps-photo.empty').forEach(f => {
      const id = f.dataset.photo, c = load(id);
      if ((c && (c.list && c.list.length || (c.none && Date.now() - c.t < 7 * 864e5) || (c.err && Date.now() - c.t < 6e4))) || pending[id] || navigator.onLine === false) return;
      pending[id] = fetchList(id).then(list => { save(id, list.length ? { list, i: 0, t: Date.now() } : { none: true, t: Date.now() }); })
        .catch(() => { save(id, { err: true, none: false, t: Date.now() }); })
        .finally(() => { delete pending[id]; refresh(id); });
    });
  }
  function next(id) { const c = load(id); if (!c || !c.list) return; c.i = ((c.i || 0) + 1) % c.list.length; save(id, c); refresh(id); }
  function retry(id) { try { localStorage.removeItem(KEY(id)); } catch (e) { /* */ } refresh(id); hydrate(); }
  /** A photo that no longer loads: try the next one, or fetch the list again. */
  function broken(id) { const c = load(id); if (c && c.list && c.list.length > 1) { c.list.splice((c.i || 0) % c.list.length, 1); c.i = 0; save(id, c); refresh(id); } }

  return { figure, hydrate, next, retry, broken, partOf, query };
})();
