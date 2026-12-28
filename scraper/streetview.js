// Gatubilder från Mapillary (öppen licens CC BY-SA 4.0) till annonskorten.
// Aldrig hyresvärdens bilder och aldrig Google: bara Mapillary-bilder tagna från gatan, där kameran pekar mot adressen
// och där Mapillarys egen bildanalys hittar en byggnad som fyller en stor del av bilden. Hellre ingen bild än fel bild.
// Bilden laddas ner och läggs på vår egen sajt (site/streetview/), så besökarnas webbläsare kontaktar aldrig Mapillary/Meta.
// Kräver en Mapillary client token i MAPILLARY_TOKEN. Utan token används bara det som redan finns i cachen.
const fs = require('fs');
const path = require('path');

const CACHE_DIR = path.join(__dirname, 'cache');
const CACHE_FILE = path.join(CACHE_DIR, 'mapillary.json');
const IMG_DIR = path.join(CACHE_DIR, 'streetview');
const SITE_DIR = path.join(__dirname, '..', 'site', 'streetview');

// Höjs när urvalsreglerna skärps: äldre cacheposter visas inte och prövas om.
const RULES = 4;
const MAX_LOOKUPS = +process.env.MAPILLARY_MAX || 1500;   // nya uppslag per körning
const PARALLEL = 6;
const RETRY_NONE_DAYS = 45;                               // adresser utan bild provas igen efter så här länge
const FORGET_DAYS = 90;                                   // bilder som inte använts på så länge rensas
const MAX_DIST = 45;                                      // meter mellan kamera och adress
const MIN_DIST = 8;
const MAX_ANGLE = 30;                                     // grader mellan kamerans riktning och riktningen mot huset
const MIN_BUILDING = 0.15;                                // minst så stor del av bilden ska vara byggnad
const MIN_BUILDING_CENTRE = 0.35;                         // ... och minst halva mittfältet (där huset ska stå)
const CHECK_CANDIDATES = 5;                               // så många bästa kandidater per adress som bildanalyseras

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

// Bilder sorterade efter hur bra de borde visa huset: nära, kameran pekar mot adressen, helst ny. Inga 360-bilder.
function rankImages(images, target, now = Date.now()) {
  const out = [];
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
    out.push({ im, score: dist + diff * 0.8 + years * 3 });
  }
  return out.sort((a, b) => a.score - b.score).map(x => x.im);
}
const pickImage = (images, target, now) => rankImages(images, target, now)[0] || null;

// ---------- Mapillarys segmentering: geometrin är en base64-kodad vector tile (MVT), extent 4096 ----------
function decodeMvtRings(b64) {
  const buf = Buffer.from(b64, 'base64');
  const rings = [];
  let extent = 4096;
  const varint = (b, s) => { let r = 0, m = 1, p = s.p, c; do { c = b[p++]; r += (c & 0x7f) * m; m *= 128; } while (c & 0x80); s.p = p; return r; };
  const fields = (b, start, end, cb) => {
    const s = { p: start };
    while (s.p < end) {
      const key = varint(b, s), f = key >> 3, t = key & 7;
      if (t === 0) cb(f, t, varint(b, s));
      else if (t === 2) { const len = varint(b, s); cb(f, t, [s.p, s.p + len]); s.p += len; }
      else if (t === 5) s.p += 4;
      else if (t === 1) s.p += 8;
      else throw new Error('okänd protobuf-typ');
    }
  };
  fields(buf, 0, buf.length, (f, t, v) => {
    if (f !== 3 || t !== 2) return; // layer
    fields(buf, v[0], v[1], (lf, lt, lv) => {
      if (lf === 5 && lt === 0) extent = lv;
      if (lf !== 2 || lt !== 2) return; // feature
      fields(buf, lv[0], lv[1], (ff, ft, fv) => {
        if (ff !== 4 || ft !== 2) return; // geometry (packed)
        const s = { p: fv[0] };
        let x = 0, y = 0, ring = null;
        while (s.p < fv[1]) {
          const cmd = varint(buf, s), id = cmd & 7, n = cmd >> 3;
          if (id === 7) { if (ring) rings.push(ring); ring = null; continue; }
          for (let i = 0; i < n; i++) {
            const dx = varint(buf, s), dy = varint(buf, s);
            x += (dx >> 1) ^ -(dx & 1); y += (dy >> 1) ^ -(dy & 1);
            if (id === 1) { if (ring) rings.push(ring); ring = []; }
            ring.push([x, y]);
          }
        }
        if (ring) rings.push(ring);
      });
    });
  });
  return { rings, extent };
}

// Andel av bilden (och av mittfältet, mittersta tredjedelen på bredden) som täcks av en polygon-uppsättning.
// Räknas på ett rutnät, så hål och överlapp blir rätt.
function coverage(polys, extent, grid = 64) {
  let all = 0, mid = 0, midN = 0;
  const inside = (px, py) => {
    let c = false;
    for (const { rings } of polys) for (const r of rings) {
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [xi, yi] = r[i], [xj, yj] = r[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
      }
    }
    return c;
  };
  for (let gy = 0; gy < grid; gy++) for (let gx = 0; gx < grid; gx++) {
    const px = (gx + 0.5) * extent / grid, py = (gy + 0.5) * extent / grid;
    const isMid = gx >= grid / 3 && gx < grid * 2 / 3;
    if (isMid) midN++;
    if (inside(px, py)) { all++; if (isMid) mid++; }
  }
  return { all: all / (grid * grid), mid: mid / midN };
}

const isBuilding = v => /^construction--structure--building/.test(v || '');

const STATS = { noImages: 0, noCandidates: 0, checked: 0, noDetections: 0, noBuilding: 0, tooSmall: 0, ok: 0, values: {}, shares: [] };

async function buildingShare(id, token) {
  const q = new URLSearchParams({ access_token: token, fields: 'value,geometry' });
  const res = await fetch(`https://graph.mapillary.com/${id}/detections?${q}`);
  if (!res.ok) throw new Error(`Mapillary detections ${res.status}`);
  const { data = [] } = await res.json();
  if (STATS.checked < 30) for (const d of data) STATS.values[d.value] = (STATS.values[d.value] || 0) + 1;
  const raw = data.filter(d => isBuilding(d.value) && d.geometry);
  const polys = raw.map(d => { try { return decodeMvtRings(d.geometry); } catch (e) { STATS.decodeErrors = (STATS.decodeErrors || 0) + 1; return null; } }).filter(Boolean);
  const share = polys.length ? { ...coverage(polys, polys[0].extent), analysed: true } : { all: 0, mid: 0, analysed: data.length > 0 };
  // Felsökning: några råa byggnadsgeometrier i loggen, så att avkodningen kan kontrolleras.
  if (raw.length && (STATS.dumped || 0) < 4) {
    STATS.dumped = (STATS.dumped || 0) + 1;
    const pts = polys.flatMap(p => p.rings.flat());
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    console.log(`Gatubilder, felsökning ${id}: ${raw.length} byggnader, ${polys.length} avkodade, extent ${polys[0] && polys[0].extent}, x ${Math.min(...xs)}..${Math.max(...xs)}, y ${Math.min(...ys)}..${Math.max(...ys)}, andel ${share.all.toFixed(3)}/${share.mid.toFixed(3)}`);
    console.log(`Gatubilder, rå geometri ${id}: ${raw.slice(0, 3).map(d => d.geometry).join(' ')}`);
  }
  return share;
}

const showsHouse = s => s.all >= MIN_BUILDING && s.mid >= MIN_BUILDING_CENTRE;

function bbox([lat, lon], m) {
  const dLat = m / 111320, dLon = m / (111320 * Math.cos(rad(lat)));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map(v => v.toFixed(6)).join(',');
}

async function lookup(target, token) {
  const q = new URLSearchParams({
    access_token: token,
    fields: 'id,geometry,computed_geometry,compass_angle,computed_compass_angle,captured_at,creator,is_pano,thumb_1024_url',
    bbox: bbox(target, MAX_DIST),
    limit: '500',
  });
  const res = await fetch(`https://graph.mapillary.com/images?${q}`);
  if (!res.ok) throw new Error(`Mapillary ${res.status}`);
  const { data = [] } = await res.json();
  if (!data.length) { STATS.noImages++; return null; }
  const ranked = rankImages(data, target).slice(0, CHECK_CANDIDATES);
  if (!ranked.length) { STATS.noCandidates++; return null; }
  for (const im of ranked) {
    const share = await buildingShare(im.id, token);
    STATS.checked++;
    if (!share.analysed) STATS.noDetections++;
    else if (!share.all) STATS.noBuilding++;
    else STATS.shares.push(share);
    if (showsHouse(share)) { STATS.ok++; return { im, share }; }
    if (share.analysed && share.all) STATS.tooSmall++;
  }
  return null;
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
const keyOf = l => `${(+l.lat).toFixed(5)},${(+l.lon).toFixed(5)}`;

// Sätter l.photo = { src, by, url, date } på annonser där det finns en gatubild som visar ett hus.
async function addStreetPhotos(listings, { token = process.env.MAPILLARY_TOKEN, now = Date.now() } = {}) {
  const cache = readJson(CACHE_FILE, {});
  const valid = c => c && c.rules === RULES;
  const stale = c => !valid(c) || (c.none && now - c.checked > RETRY_NONE_DAYS * DAY);

  // Nya uppslag, flera samtidigt.
  const todo = [...new Map(listings.filter(l => l.lat != null && l.lon != null && stale(cache[keyOf(l)])).map(l => [keyOf(l), l])).values()];
  let lookups = 0, errors = 0;
  if (token) {
    const queue = todo.slice(0, MAX_LOOKUPS);
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      for (let l; (l = queue.shift()) && errors < 20;) {
        const key = keyOf(l);
        lookups++;
        try {
          const hit = await lookup([+l.lat, +l.lon], token);
          if (hit) {
            await download(hit.im.thumb_1024_url, path.join(IMG_DIR, `${hit.im.id}.jpg`));
            cache[key] = {
              id: String(hit.im.id),
              by: (hit.im.creator && hit.im.creator.username) || null,
              date: hit.im.captured_at ? new Date(hit.im.captured_at).toISOString().slice(0, 7) : null,
              building: +hit.share.all.toFixed(2),
              rules: RULES, checked: now,
            };
          } else cache[key] = { none: true, rules: RULES, checked: now };
        } catch (e) {
          errors++;
          console.log(`Mapillary: ${l.address}: ${e.message}`);
        }
      }
    }));
  }

  fs.rmSync(SITE_DIR, { recursive: true, force: true });
  fs.mkdirSync(SITE_DIR, { recursive: true });
  const copied = new Set();
  let found = 0;
  for (const l of listings) {
    delete l.photo;
    if (l.lat == null || l.lon == null) continue;
    const key = keyOf(l);
    const c = cache[key];
    if (!valid(c) || c.none) continue; // bara bilder som klarat de nuvarande reglerna visas
    const file = path.join(IMG_DIR, `${c.id}.jpg`);
    if (!fs.existsSync(file)) { delete cache[key]; continue; } // bilden försvann ur cachen: hämtas igen nästa körning
    c.used = now;
    if (!copied.has(c.id)) { fs.copyFileSync(file, path.join(SITE_DIR, `${c.id}.jpg`)); copied.add(c.id); }
    l.photo = { src: `streetview/${c.id}.jpg`, by: c.by, date: c.date, url: `https://www.mapillary.com/app/?pKey=${c.id}` };
    found++;
  }

  // Rensa: glöm gamla uppslag och poster från äldre regler, och ta bort bildfiler som ingen post längre pekar på.
  for (const [k, c] of Object.entries(cache)) {
    if (now - (c.used || c.checked || 0) > FORGET_DAYS * DAY) delete cache[k];
    else if (!valid(c) && !todo.length) delete cache[k];
  }
  const keep = new Set(Object.values(cache).filter(c => valid(c) && !c.none).map(c => `${c.id}.jpg`));
  if (fs.existsSync(IMG_DIR)) for (const f of fs.readdirSync(IMG_DIR)) if (!keep.has(f)) fs.rmSync(path.join(IMG_DIR, f));

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
  const left = Math.max(0, todo.length - lookups);
  console.log(`Gatubilder (Mapillary): ${found} annonser med bild, ${lookups} nya uppslag, ${left} kvar till nästa körning${token ? '' : ' (ingen MAPILLARY_TOKEN, bara cache)'}`);
  if (lookups) {
    const q = (a, f) => a.length ? a.map(f).sort((x, y) => x - y).filter((_, i, arr) => [0.1, 0.25, 0.5, 0.75, 0.9].some(p => i === Math.floor(p * (arr.length - 1)))).map(v => v.toFixed(2)).join('/') : '-';
    const top = Object.entries(STATS.values).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, n]) => `${k}:${n}`).join(' ');
    console.log(`Gatubilder, statistik: inga bilder ${STATS.noImages}, inga kandidater ${STATS.noCandidates}, analyserade ${STATS.checked}, utan analys ${STATS.noDetections}, utan byggnad ${STATS.noBuilding}, för liten byggnad ${STATS.tooSmall}, godkända ${STATS.ok}, avkodningsfel ${STATS.decodeErrors || 0}`);
    console.log(`Gatubilder, byggnadsandel hela bilden (10/25/50/75/90 %): ${q(STATS.shares, s => s.all)}, mittfältet: ${q(STATS.shares, s => s.mid)}`);
    console.log(`Gatubilder, vanligaste klasser: ${top}`);
  }
  const sample = [...copied].slice(0, 25);
  if (sample.length) console.log(`Gatubilder, stickprov: ${sample.join(' ')}`);
}

module.exports = { addStreetPhotos, pickImage, rankImages, decodeMvtRings, coverage, showsHouse, bearing, distance };
