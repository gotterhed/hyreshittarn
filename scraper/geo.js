// Geocoding via OpenStreetMap Nominatim (max 1 request/second, results cached in git).
const fs = require('fs');
const path = require('path');

const CACHE_FILE = path.join(__dirname, 'cache', 'geo.json');
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch { cache = {}; }
let last = 0;

// Örebro, Stortorget
const CENTER = { lat: 59.2741, lon: 15.2066 };

async function geocode(address) {
  if (!address) return null;
  const k = address.toLowerCase().trim();
  if (k in cache) return cache[k];
  const wait = 1100 - (Date.now() - last);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  last = Date.now();
  const q = new URLSearchParams({ q: `${address}, Örebro kommun, Sverige`, format: 'jsonv2', addressdetails: '1', limit: '1', countrycodes: 'se' });
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { 'User-Agent': 'Hyreshittan/1.0 (rental listings aggregator for Orebro)' } });
    if (!res.ok) return null; // don't cache transient errors
    const [hit] = await res.json();
    cache[k] = hit ? {
      lat: +(+hit.lat).toFixed(5),
      lon: +(+hit.lon).toFixed(5),
      suburb: hit.address && (hit.address.suburb || hit.address.city_district || hit.address.neighbourhood || hit.address.quarter) || null,
    } : null;
    return cache[k];
  } catch {
    return null;
  }
}

function zoneFromPoint(lat, lon) {
  const dy = (lat - CENTER.lat) * 111.2;
  const dx = (lon - CENTER.lon) * 111.2 * Math.cos(CENTER.lat * Math.PI / 180);
  const dist = Math.hypot(dx, dy);
  if (dist < 1.1) return 'Centrum';
  if (dist > 7) return 'Ytterområden';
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

module.exports = { geocode, zoneFromPoint, saveGeoCache };
