// Avgör vilka annonser som är samma lägenhet: mellan hämtningar (så att inget blir "nytt" två gånger)
// och mellan källor (så att samma lägenhet inte visas eller mejlas dubbelt).
const HOUR = 36e5;
const REMEMBER = 30 * 24 * HOUR;  // en annons som försvinner och kommer tillbaka inom 30 dagar är inte ny
const SAME_AFTER = 6 * HOUR;      // byter annonsen länk känns den igen på adress, rum, storlek och hyra om den nyss syntes

const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9åäö]/g, '');
const homeKey = l => `${l.city || 'orebro'}|${norm(l.address)}|${l.rooms || ''}|${l.size ? Math.round(l.size) : ''}`;
const print = l => `${l.source}|${homeKey(l)}|${l.rent || ''}`;

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

// Minnet från en tidigare publicering (första gången, eller om cachen försvunnit).
const seed = (listings, at) => listings.map(l => ({ id: l.id, raw: l.id, print: print(l), first: l.firstSeen, last: at }));

// Ger varje annons id och firstSeen utifrån minnet. Returnerar det nya minnet.
function track(listings, memory, now) {
  const t = Date.parse(now);
  const kept = memory.filter(m => t - Date.parse(m.last) < REMEMBER);
  const byRaw = new Map();
  for (const m of kept) { byRaw.set(m.id, m); byRaw.set(m.raw, m); }
  const used = new Set();
  const rest = [];
  const take = (l, m) => { used.add(m); l.id = m.id; l.firstSeen = m.first; m.raw = l.raw; m.print = print(l); m.last = now; delete l.raw; };
  for (const l of listings) {
    l.raw = hash(`${l.source}|${l.url}|${homeKey(l)}`);
    const m = byRaw.get(l.raw);
    if (m && !used.has(m)) take(l, m); else rest.push(l);
  }
  // Okänt id: samma lägenhet med ny länk? Bara poster som försvunnit just nu får matchas, en gång var.
  const gone = new Map();
  for (const m of kept) if (!used.has(m) && t - Date.parse(m.last) < SAME_AFTER) gone.set(m.print, [...(gone.get(m.print) || []), m]);
  const ids = new Set(kept.map(m => m.id));
  for (const l of rest) {
    const m = (gone.get(print(l)) || []).shift();
    if (m) { take(l, m); continue; }
    let id = l.raw;
    for (let i = 2; ids.has(id); i++) id = hash(`${l.raw}|${i}`);
    ids.add(id);
    const e = { id, raw: l.raw, print: print(l), first: now, last: now };
    kept.push(e);
    l.id = id; l.firstSeen = now; delete l.raw;
  }
  return kept;
}

// Slår ihop dubbletter. Samma källa: bara exakt samma länk och uppgifter är en dubblett, för ett hus kan ha
// flera likadana lediga lägenheter. Olika källor: visa så många som den källa som har flest, inte summan.
// rank(source): lägre = hellre behålla (hyresvärdens egen sida före en förmedling).
function dedupe(listings, rank = () => 0) {
  const groups = new Map();
  const exact = new Set();
  for (const l of listings) {
    const x = `${l.source}|${l.url}|${homeKey(l)}|${l.rent || ''}`;
    if (exact.has(x)) continue;
    exact.add(x);
    const k = homeKey(l);
    if (!groups.has(k)) groups.set(k, new Map());
    const g = groups.get(k);
    if (!g.has(l.source)) g.set(l.source, []);
    g.get(l.source).push(l);
  }
  const out = [];
  for (const g of groups.values()) {
    const lists = [...g.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || b[1].length - a[1].length).map(e => e[1]);
    const keep = lists[0].slice();
    for (const other of lists.slice(1)) {
      other.forEach((l, i) => { if (i >= keep.length) keep.push(l); else if (l.firstSeen < keep[i].firstSeen) keep[i].firstSeen = l.firstSeen; });
    }
    out.push(...keep);
  }
  return out;
}

module.exports = { homeKey, print, seed, track, dedupe };
