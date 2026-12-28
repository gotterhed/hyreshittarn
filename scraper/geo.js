// Geocoding via OpenStreetMap Nominatim (max 1 request/second, results cached in git).
const fs = require('fs');
const path = require('path');

const CACHE_FILE = path.join(__dirname, 'cache', 'geo.json');
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch { cache = {}; }
let last = 0;
const { get: getCity } = require('../site/cities');

// Nominatim allows ~1 lookup/second. With many new addresses (e.g. a new city) the rest wait for the next run.
const MAX_LOOKUPS = +process.env.GEOCODE_MAX || 500;
let lookups = 0;

// Cache keys: Örebro keeps its old keys (plain address), other cities are prefixed with the city id.
async function geocode(address, cityId = 'orebro') {
  if (!address) return null;
  const city = getCity(cityId);
  const k = (city.id === 'orebro' ? '' : `${city.id}|`) + address.toLowerCase().trim();
  if (k in cache) return cache[k];
  if (process.env.SKIP_GEOCODE || lookups >= MAX_LOOKUPS) return null;
  lookups++;
  const wait = 1100 - (Date.now() - last);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  last = Date.now();
  const q = new URLSearchParams({ q: `${address}, ${city.kommun}, Sverige`, format: 'jsonv2', addressdetails: '1', limit: '1', countrycodes: 'se' });
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { 'User-Agent': 'Lagenhetsradarn/1.0 (rental listings aggregator, https://lagenhetsradarn.se)' } });
    if (!res.ok) return null; // don't cache transient errors
    const [hit] = await res.json();
    cache[k] = hit ? {
      lat: +(+hit.lat).toFixed(5),
      lon: +(+hit.lon).toFixed(5),
      suburb: hit.address && (hit.address.suburb || hit.address.city_district || hit.address.neighbourhood || hit.address.quarter) || null,
      ...(city.id === 'orebro' ? {} : {
        quarter: hit.address && (hit.address.neighbourhood || hit.address.quarter) || null,
        kommun: hit.address && hit.address.municipality || null,
      }),
    } : null;
    return cache[k];
  } catch {
    return null;
  }
}

// True when the address was looked up in the city's kommun and not found (cached miss).
function notFound(address, cityId = 'orebro') {
  if (!address) return false;
  const k = (cityId === 'orebro' ? '' : `${cityId}|`) + address.toLowerCase().trim();
  return k in cache && cache[k] === null;
}

function zoneFromPoint(lat, lon, noCentre, cityId = 'orebro') {
  const city = getCity(cityId);
  const [clat, clon] = city.center;
  const dy = (lat - clat) * 111.2;
  const dx = (lon - clon) * 111.2 * Math.cos(clat * Math.PI / 180);
  const dist = Math.hypot(dx, dy);
  if (dist < city.centreKm && !noCentre) return 'Centrum';
  if (dist > city.outerKm) return 'Ytterområden';
  const deg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360; // 0 = north
  if (deg >= 315 || deg < 45) return 'Norr';
  if (deg < 135) return 'Öster';
  if (deg < 225) return 'Söder';
  return 'Väster';
}

function saveGeoCache() {
  fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 1));
}

module.exports = { geocode, zoneFromPoint, saveGeoCache, notFound };


// ---------- ÖBO:s stadsdelar (polygoner från ÖBO:s karta "Våra stadsdelar") ----------
const OBO_KML = 'https://www.google.com/maps/d/kml?mid=17IYDubXgTYme6OqqXtMR-2Dp-mRzkwtA&forcekml=1';
const AREAS_FILE = path.join(__dirname, 'cache', 'obo-areas.json');
let AREAS = null;

// Hur örebroare själva delar in stadsdelarna. Följer inte alltid kompassen: t.ex. Vasastan och
// Vivalla ligger nordväst om centrum men räknas till Väster.
const OBO_ZONES = {
  'Centrum': 'Centrum',
  'Norr': 'Norr', 'Lillån': 'Norr', 'Ölmbrotorp': 'Norr',
  'Vasastan': 'Väster', 'Vivalla': 'Väster', 'Baronbackarna': 'Väster', 'Varberga': 'Väster',
  'Markbacken': 'Väster', 'Björkhaga': 'Väster', 'Oxhagen': 'Väster', 'Västhaga': 'Väster',
  'Grönsångaregatan': 'Väster', 'Tengvallsgatan': 'Väster', 'Rosta/Stjärnhusen': 'Väster', 'Örnsro': 'Väster',
  'Öster': 'Öster', 'Näsby': 'Öster', 'Almby': 'Öster',
  'Tybble': 'Söder', 'Sörbyängen': 'Söder', 'Ladugårdsängen': 'Söder', 'Brickebacken': 'Söder',
  'Halltorpsvägen': 'Söder', 'Lindhult/Strömstorp': 'Söder', 'Adolf Mörners Plan': 'Söder',
  'Restalundsvägen': 'Söder', 'Studentcity': 'Söder', 'Campus': 'Söder',
  'Garphyttan': 'Ytterområden', 'Latorp': 'Ytterområden', 'Asker': 'Ytterområden', 'Brevens Bruk': 'Ytterområden',
  'Glanshammar': 'Ytterområden', 'Hampetorp': 'Ytterområden', 'Kilsmo': 'Ytterområden', 'Odensbacken': 'Ytterområden',
  'Vintrosa': 'Ytterområden', 'Mellösa': 'Ytterområden',
};

function parseKml(kml) {
  const areas = [];
  for (const pm of kml.split('<Placemark>').slice(1)) {
    const name = (pm.match(/<name>\s*(?:<!\[CDATA\[)?([^<\]]+)/) || [])[1];
    const polys = [...pm.matchAll(/<outerBoundaryIs>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/g)]
      .map(m => m[1].trim().split(/\s+/).map(p => p.split(',').map(Number)).map(([lon, lat]) => [lat, lon]));
    if (name && polys.length) areas.push({ name: name.trim(), polys });
  }
  return areas;
}

async function loadAreas() {
  if (AREAS) return AREAS;
  try {
    const res = await fetch(OBO_KML, { headers: { 'User-Agent': 'Mozilla/5.0 Lagenhetsradarn/1.0' } });
    if (!res.ok) throw new Error(res.status);
    AREAS = parseKml(await res.text());
    if (AREAS.length < 10) throw new Error('too few areas');
    fs.mkdirSync(path.dirname(AREAS_FILE), { recursive: true });
    fs.writeFileSync(AREAS_FILE, JSON.stringify(AREAS));
  } catch (e) {
    try { AREAS = JSON.parse(fs.readFileSync(AREAS_FILE, 'utf8')); } catch { AREAS = []; }
  }
  // Väderstreck per stadsdel: lokal indelning i första hand (OBO_ZONES), annars mittpunktens väderstreck.
  for (const a of AREAS) {
    const pts = a.polys.flat();
    a.lat = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    a.lon = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    a.zone = OBO_ZONES[a.name] || (a.name === 'Centrum' ? 'Centrum' : zoneFromPoint(a.lat, a.lon, true));
  }
  return AREAS;
}

function inPoly(lat, lon, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i], [yj, xj] = poly[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Returns the ÖBO area containing the point, or the nearest one within 1.2 km.
function areaFor(lat, lon) {
  if (!AREAS || !AREAS.length) return null;
  const hit = AREAS.find(a => a.polys.some(p => inPoly(lat, lon, p)));
  if (hit) return hit;
  let best = null, bd = 1.2;
  for (const a of AREAS) for (const p of a.polys) for (const [y, x] of p) {
    const d = Math.hypot((y - lat) * 111.2, (x - lon) * 111.2 * Math.cos(lat * Math.PI / 180));
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

module.exports.loadAreas = loadAreas;
module.exports.areaFor = areaFor;
module.exports.parseKml = parseKml;
module.exports.OBO_ZONES = OBO_ZONES;
