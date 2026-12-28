/* Lägenhetsradarn – front end. Loads data/listings.json and filters it in the browser. */
(() => {
  const $ = s => document.querySelector(s);
  const ZONES = ['Norr', 'Väster', 'Centrum', 'Öster', 'Söder', 'Ytterområden', 'Övrigt'];
  const TYPES = ['Lägenhet', 'Student', 'Senior', 'Ungdom'];
  const ROOMS = ['1', '2', '3', '4', '5+'];
  const MOVE = [{ v: 'now', t: 'Ledig nu' }, { v: '30', t: 'Inom 1 mån' }, { v: '90', t: 'Inom 3 mån' }];
  const EMOJI = ['🏠', '🏡', '🏢', '🛋️', '🪴', '🔑', '🏘️'];
  const GRADS = ['#ffe1d6,#ffc2d6', '#e3dcff,#c9f1ff', '#fff2b8,#ffd6c2', '#d9f7c6,#c9f1ff', '#ffd6ec,#e3dcff'];
  const DAY = 864e5;
  // In a Claude Artifact remote images and map tiles are blocked: show illustrated placeholders, hide the map.
  const SNAPSHOT = !!window.HH_SNAPSHOT;

  const FAV_KEY = 'hh:favs';
  const SEEN_KEY = 'hh:lastVisit';
  const STATE_KEY = 'hh:filters';
  const CITY_KEY = 'hh:city';
  const Cities = window.HHCities;
  const favs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]'));
  const lastVisit = +localStorage.getItem(SEEN_KEY) || 0;

  const defaults = () => ({ city: localStorage.getItem(CITY_KEY) || Cities.DEFAULT, q: '', types: [], zones: [], districts: [], rooms: [], rentMax: 25000, sizeMin: 0, sizeMax: 150, move: '', landlords: [], onlyNew: false, onlyFav: false, sort: 'new' });
  let S = Object.assign(defaults(), readHash() || JSON.parse(localStorage.getItem(STATE_KEY) || 'null') || {});
  if (!Cities.byId[S.city]) S.city = Cities.DEFAULT;
  const inCity = l => (l.city || 'orebro') === S.city;
  let DATA = [];
  let SOURCES = [];
  let view = 'grid';
  let map, layer;

  // ---------- helpers ----------
  const fmt = n => n == null ? '–' : n.toLocaleString('sv-SE');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const roomKey = r => r == null ? null : (r >= 5 ? '5+' : String(Math.floor(r)));
  let BASE = 0; // first import: everything shares the earliest firstSeen and isn't "new"
  const isNew = l => Date.parse(l.firstSeen) > BASE + 6e4 && Date.now() - Date.parse(l.firstSeen) < DAY;
  const hashStr = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0;
  function moveDays(l) {
    if (!l.availableFrom || /omgående/i.test(l.availableFrom)) return 0;
    const t = Date.parse(l.availableFrom);
    return isNaN(t) ? null : Math.max(0, (t - Date.now()) / DAY);
  }
  function niceDate(d) {
    if (!d) return null;
    if (!/^\d{4}-/.test(d)) return d;
    const t = new Date(d);
    if (t - Date.now() < 0) return 'Omgående';
    return t.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', year: t.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
  }
  function ago(iso) {
    const m = Math.round((Date.now() - Date.parse(iso)) / 6e4);
    if (m < 1) return 'nyss';
    if (m < 60) return `${m} min sedan`;
    const h = Math.round(m / 60);
    return h < 24 ? `${h} h sedan` : `${Math.round(h / 24)} d sedan`;
  }
  function readHash() {
    if (!location.hash.startsWith('#f=')) return null;
    try { return JSON.parse(decodeURIComponent(location.hash.slice(3))); } catch { return null; }
  }
  function save() {
    localStorage.setItem(STATE_KEY, JSON.stringify(S));
    const diff = Object.fromEntries(Object.entries(S).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(defaults()[k])));
    history.replaceState(null, '', Object.keys(diff).length ? '#f=' + encodeURIComponent(JSON.stringify(diff)) : location.pathname);
  }
  const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];

  // ---------- filtering ----------
  function matches(l, skip) {
    if (!HHFilter.matches(l, S, skip)) return false;
    if (S.onlyNew && !isNew(l)) return false;
    if (S.onlyFav && !favs.has(l.id)) return false;
    return true;
  }
  const SORTS = {
    new: (a, b) => b.firstSeen.localeCompare(a.firstSeen) || (a.rent ?? 1e9) - (b.rent ?? 1e9),
    rentAsc: (a, b) => (a.rent ?? 1e9) - (b.rent ?? 1e9),
    rentDesc: (a, b) => (b.rent ?? -1) - (a.rent ?? -1),
    sizeDesc: (a, b) => (b.size ?? -1) - (a.size ?? -1),
    date: (a, b) => (moveDays(a) ?? 1e9) - (moveDays(b) ?? 1e9),
    sqm: (a, b) => ((a.rent && a.size) ? a.rent / a.size : 1e9) - ((b.rent && b.size) ? b.rent / b.size : 1e9),
  };
  const countBy = (list, f) => list.reduce((m, l) => { const k = f(l); if (k != null) m[k] = (m[k] || 0) + 1; return m; }, {});

  // ---------- rendering ----------
  function renderFilters() {
    const c = skip => DATA.filter(l => matches(l, skip));
    const tc = countBy(c('types'), l => l.type);
    $('#types').innerHTML = TYPES.map(t => `<button class="chip ${S.types.includes(t) ? 'on' : ''}" data-k="types" data-v="${t}">${t}<span class="n">${tc[t] || 0}</span></button>`).join('');
    const zc = countBy(c('zones'), l => l.zone);
    $('#zones').innerHTML = ZONES.filter(z => z !== 'Övrigt' || zc[z] || S.zones.includes(z)).map(z => `<button class="zone ${S.zones.includes(z) ? 'on' : ''}" data-k="zones" data-v="${z}" data-z="${z}">${z === 'Ytterområden' ? 'Ytterområden' : z}<small>${zc[z] || 0} st</small></button>`).join('');
    const dc = countBy(c('districts'), l => l.district);
    const CD = DATA.filter(inCity);
    const dl = Object.keys(countBy(CD.filter(l => !S.zones.length || S.zones.includes(l.zone)), l => l.district))
      .sort((a, b) => (dc[b] || 0) - (dc[a] || 0) || a.localeCompare(b, 'sv'));
    $('#districts').innerHTML = dl.map(d => `<button class="chip ${S.districts.includes(d) ? 'on' : ''} ${dc[d] ? '' : 'zero'}" data-k="districts" data-v="${esc(d)}">${esc(d)}<span class="n">${dc[d] || 0}</span></button>`).join('') || '<small>Inga stadsdelar ännu</small>';
    $('#districtCount').textContent = S.districts.length ? `(${S.districts.length})` : '';
    const rc = countBy(c('rooms'), l => roomKey(l.rooms));
    $('#rooms').innerHTML = ROOMS.map(r => `<button class="chip ${S.rooms.includes(r) ? 'on' : ''}" data-k="rooms" data-v="${r}">${r}<span class="n">${rc[r] || 0}</span></button>`).join('');
    $('#moveIn').innerHTML = MOVE.map(m => `<button class="chip ${S.move === m.v ? 'on' : ''}" data-k="move" data-v="${m.v}">${m.t}</button>`).join('');
    const lc = countBy(c('landlords'), l => l.landlord);
    const ll = Object.keys(countBy(CD, l => l.landlord)).sort((a, b) => (lc[b] || 0) - (lc[a] || 0) || a.localeCompare(b, 'sv'));
    $('#landlords').innerHTML = ll.map(n => `<label><input type="checkbox" data-k="landlords" data-v="${esc(n)}" ${S.landlords.includes(n) ? 'checked' : ''}>${esc(n)}<span class="n">${lc[n] || 0}</span></label>`).join('');
    $('#rent').value = S.rentMax;
    $('#rentOut').textContent = S.rentMax >= 25000 ? 'Ingen gräns' : `${fmt(S.rentMax)} kr`;
    $('#sizeMin').value = S.sizeMin; $('#sizeMax').value = S.sizeMax;
    $('#sizeOut').textContent = `${S.sizeMin}–${S.sizeMax >= 150 ? '150+' : S.sizeMax} m²`;
    $('#citySel').value = S.city;
    document.querySelectorAll('.cityName').forEach(e => { e.textContent = Cities.get(S.city).name; });
    $('#q').value = S.q; $('#sort').value = S.sort; $('#onlyNew').checked = S.onlyNew; $('#onlyFav').checked = S.onlyFav;
  }

  function placeholder(l) {
    const h = hashStr(l.id || l.address);
    const [a, b] = GRADS[h % GRADS.length].split(',');
    return `<div class="ph" style="background:linear-gradient(135deg,${a},${b})"><span>${EMOJI[h % EMOJI.length]}</span></div>`;
  }

  // Gatubild: i första hand Mapillary (CC BY-SA 4.0, sparad på vår egen sajt), annars Google Street View
  // (laddas direkt från Google, får inte sparas och visas bara på korten, aldrig i kartvyn). Saknas båda visas ikonen.
  const GOOGLE_KEY = (window.HH_CONFIG || {}).googleMapsKey || '';
  function googlePhoto(l) {
    if (!GOOGLE_KEY || l.lat == null || l.lon == null) return '';
    const loc = `${(+l.lat).toFixed(5)},${(+l.lon).toFixed(5)}`;
    const q = new URLSearchParams({ size: '640x400', location: loc, radius: '50', source: 'outdoor', fov: '80', pitch: '5', return_error_code: 'true', key: GOOGLE_KEY });
    const pano = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${loc}`;
    return `<img src="https://maps.googleapis.com/maps/api/streetview?${esc(q.toString())}" alt="Gatubild vid ${esc(l.address)}" loading="lazy" decoding="async" class="street" referrerpolicy="strict-origin-when-cross-origin">
        <span class="credit" role="link" tabindex="0" data-href="${esc(pano)}" title="Gatubild från Google Street View. Bilden kan visa grannhuset.">📷 Google Street View</span>`;
  }
  function photo(l) {
    const p = l.photo;
    if (!p || !/^streetview\/[\w-]+\.jpg$/.test(p.src)) return googlePhoto(l);
    const by = p.by ? esc(p.by) : 'okänd';
    return `<img src="${p.src}" alt="Gatubild vid ${esc(l.address)}" loading="lazy" decoding="async" class="street">
        <span class="credit" role="link" tabindex="0" data-href="${esc(p.url)}" title="Gatubild från Mapillary${p.date ? ', tagen ' + esc(p.date) : ''}. Licens CC BY-SA 4.0. Bilden kan visa grannhuset.">📷 ${by} · Mapillary · CC BY-SA</span>`;
  }

  function card(l, i) {
    const badges = [];
    if (isNew(l)) badges.push('<span class="badge new">✨ Ny</span>');
    else if (lastVisit && Date.parse(l.firstSeen) > Math.max(lastVisit, BASE + 6e4)) badges.push('<span class="badge new">Ny sedan sist</span>');
    if (l.type !== 'Lägenhet') badges.push(`<span class="badge ${l.type.toLowerCase()}">${l.type}</span>`);
    const facts = [l.rooms != null && `${String(l.rooms).replace('.', ',')} rum`, l.size != null && `${String(l.size).replace('.', ',')} m²`, niceDate(l.availableFrom) && `📅 ${niceDate(l.availableFrom)}`].filter(Boolean);
    const where = [l.district, l.zone !== 'Övrigt' && l.district !== l.zone ? l.zone : null].filter(Boolean).join(' · ');
    return `<a class="card" href="${esc(l.url)}" target="_blank" rel="noopener" style="animation-delay:${Math.min(i, 12) * 35}ms">
      <div class="media">${placeholder(l)}${photo(l)}
        <div class="badges">${badges.join('')}</div>
        <button class="fav ${favs.has(l.id) ? 'on' : ''}" data-fav="${l.id}" aria-label="Spara">${favs.has(l.id) ? '♥' : '♡'}</button>
      </div>
      <div class="body">
        <div class="price">${l.rent ? `${fmt(l.rent)} <small>kr/mån</small>` : '<small>Hyra: se annonsen</small>'}</div>
        <div class="addr">${esc(l.address)}</div>
        ${where ? `<div class="where">📍 ${esc(where)}</div>` : ''}
        <div class="facts">${facts.map(f => `<span class="fact">${esc(f)}</span>`).join('')}</div>
        <div class="landlord"><span>${esc(l.landlord)}${l.via ? ` <small>via ${esc(l.via)}</small>` : ''}</span><span class="cta">Anmäl intresse ↗</span></div>
      </div>
    </a>`;
  }

  function renderActive() {
    const items = [];
    if (S.q) items.push(['q', null, `”${S.q}”`]);
    for (const k of ['types', 'zones', 'districts', 'rooms', 'landlords']) for (const v of S[k]) items.push([k, v, k === 'rooms' ? `${v} rum` : v]);
    if (S.rentMax < 25000) items.push(['rentMax', null, `Max ${fmt(S.rentMax)} kr`]);
    if (S.sizeMin > 0 || S.sizeMax < 150) items.push(['size', null, `${S.sizeMin}–${S.sizeMax} m²`]);
    if (S.move) items.push(['move', null, MOVE.find(m => m.v === S.move).t]);
    $('#activeFilters').innerHTML = items.map(([k, v, t]) => `<button class="af" data-rm="${k}" data-v="${esc(v ?? '')}">${esc(t)} <b>✕</b></button>`).join('');
  }

  function render() {
    const list = DATA.filter(l => matches(l)).sort(SORTS[S.sort] || SORTS.new);
    $('#count').textContent = list.length;
    $('#applyCount').textContent = list.length;
    const nNew = list.filter(isNew).length;
    $('#newCount').hidden = !nNew;
    $('#newCount').textContent = `${nNew} nya senaste dygnet`;
    $('#empty').hidden = list.length > 0;
    renderFilters();
    renderActive();
    if (view === 'grid') $('#grid').innerHTML = list.map(card).join('');
    else renderMap(list);
    save();
  }

  function renderMap(list) {
    if (!window.L) return setTimeout(() => renderMap(list), 300);
    if (!map) {
      map = L.map('map', { scrollWheelZoom: true }).setView(Cities.get(S.city).center, 12);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap, &copy; CARTO' }).addTo(map);
      layer = L.layerGroup().addTo(map);
    }
    layer.clearLayers();
    const pts = [];
    for (const l of list) {
      if (l.lat == null) continue;
      pts.push([l.lat, l.lon]);
      const icon = L.divIcon({ className: '', html: `<div class="pin ${isNew(l) ? 'new' : ''}">${l.rent ? Math.round(l.rent / 100) / 10 + 'k' : '?'}</div>`, iconSize: null });
      L.marker([l.lat, l.lon], { icon }).addTo(layer).bindPopup(`<b>${esc(l.address)}</b><br>${l.rooms ?? '?'} rum · ${l.size ?? '?'} m² · ${l.rent ? fmt(l.rent) + ' kr' : ''}<br>${esc(l.landlord)}<br><a href="${esc(l.url)}" target="_blank" rel="noopener">Anmäl intresse ↗</a>`);
    }
    setTimeout(() => { map.invalidateSize(); if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 14 }); else map.setView(Cities.get(S.city).center, 12); }, 50);
  }

  // Sources of the chosen city. Sources covering many towns (city '*') count only their homes in this city.
  const citySources = () => SOURCES
    .map(s => (s.city === '*' ? { ...s, count: (s.perCity || {})[S.city] || 0 } : s))
    .filter(s => (s.city || 'orebro') === S.city || (s.city === '*' && s.count));
  function renderSources() {
    const src = citySources();
    $('#srcCount').textContent = src.length;
    $('#sources').innerHTML = src.slice().sort((a, b) => a.name.localeCompare(b.name, 'sv')).map(s =>
      `<li><a href="${esc(s.site || s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a> – ${s.ok ? `${s.count} st` : `<span class="err">kunde inte läsas senast</span>`}</li>`).join('');
  }

  function updateLive(updatedAt) {
    if (SNAPSHOT) {
      $('#liveText').textContent = `Ögonblicksbild ${new Date(updatedAt).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' })} · ${DATA.length} bostäder`;
      return;
    }
    const next = Math.max(0, 15 - Math.round((Date.now() - Date.parse(updatedAt)) / 6e4) % 15);
    const src = citySources();
    $('#liveText').textContent = `Uppdaterad ${ago(updatedAt)} · ${DATA.filter(inCity).length} bostäder från ${src.filter(s => s.ok && s.count).length || '–'} hyresvärdar`;
    $('#live').title = `Senast hämtat ${new Date(updatedAt).toLocaleString('sv-SE')}. Nästa hämtning om ca ${next} min.`;
  }

  // ---------- events ----------
  // Gatubild som inte går att ladda: ta bort den så att ikonen syns (ingen inline-onerror, CSP:n tillåter inte det).
  document.addEventListener('error', e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains('street')) return;
    img.parentNode.querySelector('.credit')?.remove();
    img.remove();
  }, true);
  document.addEventListener('click', e => {
    const credit = e.target.closest('.credit[data-href]');
    if (credit) {
      e.preventDefault(); e.stopPropagation();
      window.open(credit.dataset.href, '_blank', 'noopener');
      return;
    }
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.preventDefault(); e.stopPropagation();
      const id = fav.dataset.fav;
      favs.has(id) ? favs.delete(id) : favs.add(id);
      localStorage.setItem(FAV_KEY, JSON.stringify([...favs]));
      fav.classList.toggle('on'); fav.textContent = favs.has(id) ? '♥' : '♡';
      if (S.onlyFav) render();
      return;
    }
    const b = e.target.closest('button[data-k]');
    if (b) {
      const { k, v } = b.dataset;
      S[k] = k === 'move' ? (S.move === v ? '' : v) : toggle(S[k], v);
      if (k === 'zones') S.districts = [];
      return render();
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const k = rm.dataset.rm, v = rm.dataset.v;
      if (k === 'q') S.q = '';
      else if (k === 'rentMax') S.rentMax = 25000;
      else if (k === 'size') { S.sizeMin = 0; S.sizeMax = 150; }
      else if (k === 'move') S.move = '';
      else S[k] = S[k].filter(x => x !== v);
      return render();
    }
    const vb = e.target.closest('[data-view]');
    if (vb) {
      view = vb.dataset.view;
      document.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('on', x === vb));
      $('#grid').hidden = view !== 'grid'; $('#map').hidden = view !== 'map';
      return render();
    }
  });
  document.addEventListener('change', e => {
    const k = e.target.dataset.k;
    if (k) { S[k] = toggle(S[k], e.target.dataset.v); render(); }
  });
  let qt;
  $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value.trim(); render(); }, 150); });
  $('#rent').addEventListener('input', e => { S.rentMax = +e.target.value; render(); });
  $('#sizeMin').addEventListener('input', e => { S.sizeMin = Math.min(+e.target.value, S.sizeMax - 5); render(); });
  $('#sizeMax').addEventListener('input', e => { S.sizeMax = Math.max(+e.target.value, S.sizeMin + 5); render(); });
  $('#sort').addEventListener('change', e => { S.sort = e.target.value; render(); });
  $('#onlyNew').addEventListener('change', e => { S.onlyNew = e.target.checked; render(); });
  $('#onlyFav').addEventListener('change', e => { S.onlyFav = e.target.checked; render(); });
  $('#reset').addEventListener('click', () => { S = Object.assign(defaults(), { city: S.city }); render(); });
  // Byt stad: områden, stadsdelar och hyresvärdar hör till staden, så de nollställs.
  const citySel = $('#citySel');
  citySel.innerHTML = Cities.CITIES.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  function setCity(id, fromUser) {
    if (!Cities.byId[id] || id === S.city) return;
    S = Object.assign(S, { city: id, zones: [], districts: [], landlords: [], q: '' });
    if (fromUser) localStorage.setItem(CITY_KEY, id);
    if (map) map.setView(Cities.get(id).center, 12);
    renderSources();
    if (lastUpdated) updateLive(lastUpdated);
    render();
  }
  citySel.addEventListener('change', e => setCity(e.target.value, true));
  const drawer = open => { $('#filters').classList.toggle('open', open); $('#scrim').hidden = !open; };
  $('#openFilters').addEventListener('click', () => drawer(true));
  $('#closeFilters').addEventListener('click', () => drawer(false));
  $('#applyFilters').addEventListener('click', () => drawer(false));
  $('#scrim').addEventListener('click', () => drawer(false));
  window.addEventListener('scroll', () => $('#hero').classList.toggle('compact', scrollY > 80), { passive: true });

  // Used by account.js (bevakningar)
  window.HH = {
    getFilters: () => { const { sort, onlyFav, onlyNew, ...f } = S; return JSON.parse(JSON.stringify(f)); },
    applyFilters: f => { S = Object.assign(defaults(), { city: Cities.DEFAULT }, f, { sort: S.sort }); renderSources(); render(); scrollTo({ top: 0, behavior: 'smooth' }); },
    // account.js: the user's home city from signup, used until the user picks another city here.
    setHomeCity: id => { if (!localStorage.getItem(CITY_KEY) && !readHash()) setCity(id, false); },
    getCity: () => S.city,
    // "Mitt konto": the user picked a new home city.
    setCity: id => { localStorage.setItem(CITY_KEY, id); setCity(id, true); },
    countMatches: f => DATA.filter(l => HHFilter.matches(l, f)).length,
  };

  // ---------- data ----------
  // Locked mode (Supabase configured): listings come from the database and only logged-in users get them.
  // account.js calls HH.setData(...) after login. Otherwise (artifact snapshot / no config) read the JSON files.
  const CFG = window.HH_CONFIG || {};
  const LOCKED = !SNAPSHOT && !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  let firstData = true;
  let lastUpdated = null;
  function setData(d) {
    lastUpdated = d.updatedAt;
    DATA = d.listings || [];
    BASE = DATA.length ? Math.min(...DATA.map(l => Date.parse(l.firstSeen))) : 0;
    SOURCES = d.sources || SOURCES;
    renderSources();
    updateLive(d.updatedAt);
    render();
    if (firstData) { firstData = false; setTimeout(() => localStorage.setItem(SEEN_KEY, Date.now()), 5000); }
  }
  window.HH.setData = setData;
  window.HH.clearData = () => { DATA = []; render(); };
  window.HH.locked = LOCKED;
  async function load() {
    if (LOCKED) return;
    try {
      const [d, s] = await Promise.all([
        fetch('data/listings.json', { cache: 'no-cache' }).then(r => r.json()),
        fetch('data/sources.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({ sources: [] })),
      ]);
      setData({ ...d, sources: s.sources || [] });
    } catch (e) {
      $('#liveText').textContent = 'Kunde inte hämta annonser just nu';
      console.error(e);
    }
  }
  if (SNAPSHOT) document.querySelector('.seg').style.display = 'none';
  $('#grid').innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton"></div>').join('');
  load();
  if (!SNAPSHOT && !LOCKED) setInterval(load, 5 * 60 * 1000); // pick up new scrapes without reload
})();
