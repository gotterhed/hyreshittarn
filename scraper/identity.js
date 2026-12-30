// Avgör vilka annonser som är samma lägenhet: mellan hämtningar (så att inget blir "nytt" två gånger)
// och mellan källor (så att samma lägenhet inte visas eller mejlas dubbelt).
const HOUR = 36e5;
const REMEMBER = 30 * 24 * HOUR;  // en annons som försvinner och kommer tillbaka inom 30 dagar är inte ny
const SAME_AFTER = 16 * HOUR;     // (nattuppehållet är 14 timmar) byter annonsen länk känns den igen på adress, rum, storlek och hyra om den nyss syntes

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
  for (const m of kept) for (const k of [m.id, m.raw]) if (!byRaw.has(k)) byRaw.set(k, m);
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

// Första hämtningen från en ny källa: annonserna låg ute redan innan vi började läsa, så de räknas inte som nya.
function settle(listings, memory, newSources, now) {
  const first = new Date(Date.parse(now) - 72 * HOUR).toISOString();
  const ids = new Set();
  for (const l of listings) if (newSources.has(l.source) && l.firstSeen === now) { l.firstSeen = first; ids.add(l.id); }
  for (const m of memory) if (ids.has(m.id)) m.first = first;
  return ids.size;
}

// Samma kort två gånger på en källas sidor. Körs före track, så att id:n inte byter plats.
function uniqueCards(listings) {
  const exact = new Set();
  return listings.filter(l => {
    const x = `${l.source}|${l.url}|${homeKey(l)}|${l.rent || ''}`;
    return !exact.has(x) && exact.add(x);
  });
}

// Samma lägenhet hos två källor: samma adress, rum och storlek, och hyran skiljer högst 2 % (eller saknas hos den ena).
// Inom en källa rörs inget, för ett hus kan ha flera likadana lediga lägenheter.
// rank(source): lägre = behålls hellre (hyresvärdens egen sida före en förmedling).
const sameRent = (a, b) => !a || !b || Math.abs(a - b) <= 0.02 * Math.max(a, b);
function dedupe(listings, rank = () => 0) {
  const groups = new Map();
  for (const l of listings) {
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
      const free = keep.slice();   // varje behållen annons kan bara motsvara en annons per källa
      for (const l of other) {
        const i = free.findIndex(k => sameRent(k.rent, l.rent));
        if (i < 0) { keep.push(l); continue; }
        const [k] = free.splice(i, 1);
        if (l.firstSeen < k.firstSeen) k.firstSeen = l.firstSeen;
      }
    }
    out.push(...keep);
  }
  return out;
}

// Engångsrättning: före 2026-12-28 22:45 fick en källas hela lista ny "först sedd" när sidan varit nere eller bytt länkar.
// Minst fem annonser och en femtedel av källan i samma hämtning räknas därför inte som nya. Kan tas bort 2027.
const FIXED = Date.parse('2026-12-28T22:44:00Z');
function backdate(memory) {
  const src = m => m.print.split('|')[0];
  const count = f => memory.reduce((c, m) => c.set(f(m), (c.get(f(m)) || 0) + 1), new Map());
  const all = count(src), batch = count(m => `${src(m)}|${m.first}`);
  const wrong = memory.filter(m => Date.parse(m.first) < FIXED && batch.get(`${src(m)}|${m.first}`) >= Math.max(5, all.get(src(m)) / 5));
  for (const m of wrong) m.first = new Date(Date.parse('2026-12-17T00:00:00Z')).toISOString();
  return wrong.length;
}

module.exports = { backdate, homeKey, print, seed, settle, track, uniqueCards, dedupe };
