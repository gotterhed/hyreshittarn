// Gatubilder från Mapillary (öppen licens CC BY-SA 4.0) till annonskorten.
// Aldrig hyresvärdens bilder och aldrig Google: bara Mapillary-bilder tagna från gatan, där kameran pekar mot adressen.
// Bilden laddas ner och läggs på vår egen sajt (site/streetview/), så besökarnas webbläsare kontaktar aldrig Mapillary/Meta.
// Kräver en Mapillary client token i MAPILLARY_TOKEN. Utan token används bara det som redan finns i cachen.
const fs = require('fs');
const path = require('path');

const CACHE_DIR = path.join(__dirname, 'cache');
const CACHE_FILE = path.join(CACHE_DIR, 'mapillary.json');
const IMG_DIR = path.join(CACHE_DIR, 'streetview');
const SITE_DIR = path.join(__dirname, '..', 'site', 'streetview');

const MAX_LOOKUPS = +process.env.MAPILLARY_MAX || 400;   // nya uppslag per körning
const RETRY_NONE_DAYS = 45;                               // adresser utan bild provas igen efter så här länge
const FORGET_DAYS = 90;                                   // bilder som inte använts på så länge rensas
const MAX_DIST = 70;                                      // meter mellan kamera och adress
const MIN_DIST = 6;
const MAX_ANGLE = 45;                                     // grader mellan kamerans riktning och riktningen mot huset

const DAY = 864e5;
const R = 6371000;
const rad = d => d * Math.PI / 180;

function distance([lat1, lon1], [lat2, lon2]) {
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function bearing([lat1, lon1], [lat2, lon2]) {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

const angleDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// Väljer den bild som bäst visar huset: nära, kameran pekar mot adressen, helst ny. Inga 360-bilder.
function pickImage(images, target, now = Date.now()) {
  let best = null;
  for (const im of images) {
    if (im.is_pano || !im.thumb_1024_url) continue;
    const g = (im.computed_geometry || im.geometry || {}).coordinates;
    const heading = im.computed_compass_angle ?? im.compass_angle;
    if (!g || heading == null) continue;
    const pos = [g[1], g[0]];
    const dist = distance(pos, target);
    if (dist > MAX_DIST || dist < MIN_DIST) continue;
    const diff = angleDiff(heading, bearing(pos, target));
    if (diff > MAX_ANGLE) continue;
    const years = im.captured_at ? (now - im.captured_at) / (365 * DAY) : 10;
    const score = dist + diff * 0.6 + years * 4;
    if (!best || score < best.score) best = { im, score };
  }
  return best && best.im;
}

function bbox([lat, lon], m) {
  const dLat = m / 111320, dLon = m / (111320 * Math.cos(rad(lat)));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map(v => v.toFixed(6)).join(',');
}

async function lookup(target, token) {
  const q = new URLSearchParams({
    access_token: token,
    fields: 'id,geometry,computed_geometry,compass_angle,computed_compass_angle,captured_at,creator,is_pano,thumb_1024_url',
    bbox: bbox(target, MAX_DIST),
    limit: '200',
  });
  const res = await fetch(`https://graph.mapillary.com/images?${q}`);
  if (!res.ok) throw new Error(`Mapillary ${res.status}`);
  const { data = [] } = await res.json();
  return pickImage(data, target);
}

async function download(url, file) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`bild ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 2000) throw new Error('för liten bild');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
}

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

// Sätter l.photo = { src, by, url, date } på annonser där det finns en passande gatubild.
async function addStreetPhotos(listings, { token = process.env.MAPILLARY_TOKEN, now = Date.now() } = {}) {
  const cache = readJson(CACHE_FILE, {});
  let lookups = 0, found = 0, errors = 0;
  fs.rmSync(SITE_DIR, { recursive: true, force: true });
  fs.mkdirSync(SITE_DIR, { recursive: true });
  const copied = new Set();

  for (const l of listings) {
    delete l.photo;
    if (l.lat == null || l.lon == null) continue;
    const key = `${(+l.lat).toFixed(5)},${(+l.lon).toFixed(5)}`;
    let c = cache[key];
    const stale = !c || (c.none && now - c.checked > RETRY_NONE_DAYS * DAY);
    if (stale && token && lookups < MAX_LOOKUPS && errors < 5) {
      lookups++;
      try {
        const im = await lookup([+l.lat, +l.lon], token);
        if (im) {
          await download(im.thumb_1024_url, path.join(IMG_DIR, `${im.id}.jpg`));
          c = cache[key] = {
            id: String(im.id),
            by: (im.creator && im.creator.username) || null,
            date: im.captured_at ? new Date(im.captured_at).toISOString().slice(0, 7) : null,
            checked: now,
          };
        } else c = cache[key] = { none: true, checked: now };
      } catch (e) {
        errors++;
        console.log(`Mapillary: ${l.address}: ${e.message}`);
      }
    }
    if (!c || c.none) continue;
    const file = path.join(IMG_DIR, `${c.id}.jpg`);
    if (!fs.existsSync(file)) { delete cache[key]; continue; } // bilden försvann ur cachen: hämtas igen nästa körning
    c.used = now;
    if (!copied.has(c.id)) { fs.copyFileSync(file, path.join(SITE_DIR, `${c.id}.jpg`)); copied.add(c.id); }
    l.photo = { src: `streetview/${c.id}.jpg`, by: c.by, date: c.date, url: `https://www.mapillary.com/app/?pKey=${c.id}` };
    found++;
  }

  // Rensa: glöm gamla uppslag och ta bort bildfiler som ingen post längre pekar på.
  for (const [k, c] of Object.entries(cache)) if (now - (c.used || c.checked || 0) > FORGET_DAYS * DAY) delete cache[k];
  const keep = new Set(Object.values(cache).filter(c => !c.none).map(c => `${c.id}.jpg`));
  if (fs.existsSync(IMG_DIR)) for (const f of fs.readdirSync(IMG_DIR)) if (!keep.has(f)) fs.rmSync(path.join(IMG_DIR, f));

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
  console.log(`Gatubilder (Mapillary): ${found} annonser med bild, ${lookups} nya uppslag${token ? '' : ' (ingen MAPILLARY_TOKEN, bara cache)'}`);
}

module.exports = { addStreetPhotos, pickImage, bearing, distance };
