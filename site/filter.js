/* Shared filter logic: used by the web app and by the notifier (scraper/notify.js). */
(function (root) {
  const DAY = 864e5;
  const Cities = typeof module !== 'undefined' && module.exports ? require('./cities') : root.HHCities;
  const CITY_NAMES = Object.fromEntries(((Cities && Cities.CITIES) || []).map(c => [c.id, c.name]));
  const roomKey = r => r == null ? null : (r >= 5 ? '5+' : String(Math.floor(r)));
  function moveDays(l, now) {
    if (!l.availableFrom || /omgående/i.test(l.availableFrom)) return 0;
    const t = Date.parse(l.availableFrom);
    return isNaN(t) ? null : Math.max(0, (t - (now || Date.now())) / DAY);
  }
  // S: filter state. skip: one filter key to ignore (for facet counts).
  // Saved searches from before multi-city have no city: they mean Örebro.
  function matches(l, S, skip) {
    if ((l.city || 'orebro') !== (S.city || 'orebro')) return false;
    if (S.q) {
      const hay = `${l.address} ${l.district || ''} ${l.textDistrict || ''} ${l.zone} ${l.landlord} ${l.snippet || ''}`.toLowerCase();
      if (!S.q.toLowerCase().split(/\s+/).every(w => hay.includes(w))) return false;
    }
    if (skip !== 'types' && S.types && S.types.length && !S.types.includes(l.type)) return false;
    if (skip !== 'zones' && S.zones && S.zones.length && !S.zones.includes(l.zone)) return false;
    if (skip !== 'districts' && S.districts && S.districts.length && !S.districts.includes(l.district)) return false;
    if (skip !== 'rooms' && S.rooms && S.rooms.length && !S.rooms.includes(roomKey(l.rooms))) return false;
    if (S.rentMax && S.rentMax < 25000 && l.rent != null && l.rent > S.rentMax) return false;
    if (S.sizeMin > 0 && (l.size == null || l.size < S.sizeMin)) return false;
    if (S.sizeMax && S.sizeMax < 150 && l.size != null && l.size > S.sizeMax) return false;
    if (S.move) {
      const d = moveDays(l);
      if (d == null) return false;
      if (S.move === 'now' ? d > 0 : d > +S.move) return false;
    }
    if (skip !== 'landlords' && S.landlords && S.landlords.length && !S.landlords.includes(l.landlord)) return false;
    return true;
  }
  // Short human description of a filter, e.g. "2–3 rum · Väster · max 9 000 kr"
  function describe(S) {
    const p = [];
    if (S.types && S.types.length) p.push(S.types.join('/'));
    if (S.rooms && S.rooms.length) p.push(`${S.rooms.join(', ')} rum`);
    if (S.districts && S.districts.length) p.push(S.districts.join(', '));
    else if (S.zones && S.zones.length) p.push(S.zones.join(', '));
    if (S.rentMax && S.rentMax < 25000) p.push(`max ${S.rentMax.toLocaleString('sv-SE')} kr`);
    if (S.sizeMin > 0) p.push(`minst ${S.sizeMin} m²`);
    if (S.q) p.push(`”${S.q}”`);
    if (S.landlords && S.landlords.length) p.push(S.landlords.length === 1 ? S.landlords[0] : `${S.landlords.length} hyresvärdar`);
    const cityName = (CITY_NAMES[S.city || 'orebro'] || 'Örebro');
    return p.length ? `${cityName}: ${p.join(' · ')}` : `Alla lediga bostäder i ${cityName}`;
  }
  const api = { matches, describe, roomKey, moveDays };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HHFilter = api;
})(this);
