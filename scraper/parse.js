// Turns a raw card ({title, text, url, img}) into a structured listing.
const { findDistrict, otherTown } = require('./areas');

const WORDNUM = { ett: 1, en: 1, två: 2, tre: 3, fyra: 4, fem: 5, sex: 6 };
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, maj: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dec: 12 };

const num = s => parseFloat(String(s).replace(/[\s\u00a0]/g, '').replace(',', '.'));

// Try each pattern in turn and take the first plausible value (a label like "Storlek: 1 rum, 24 m2" must not stop the search).
function firstValid(t, res, ok) {
  for (const re of res) {
    const m = t.match(re);
    if (m) { const v = num(m[1]); if (ok(v)) return v; }
  }
  return null;
}

function parseRooms(t) {
  const r = firstValid(t, [/\brum\s+(\d+(?:[.,]5)?)\s*r\.?o\.?k/i, /rum\s*:\s*(\d+(?:[.,]5)?)/i, /antal rum\s*:?\s*(\d+(?:[.,]5)?)/i, /(\d+(?:[.,]5)?)\s*(?:r\.?\s?o\.?\s?k\.?v?|rok|rkv|rk\b|r&k|rum)/i], v => v > 0 && v <= 10);
  if (r != null) return r;
  let m = t.match(/\b(ett|en|två|tre|fyra|fem|sex)\s+rum/i);
  if (m) return WORDNUM[m[1].toLowerCase()];
  if (/studentrum|korridorrum|endast rum|1\s*rkv/i.test(t)) return 1;
  return null;
}

function parseSize(t) {
  const s = firstValid(t, [/(?:storlek|boarea|yta|area)\s*:?\s*(\d+(?:[.,]\d+)?)/i, /(\d+(?:[.,]\d+)?)\s*(?:m2|m²|kvm|m\s2\b|sqm)/i, /storlek\s*\n?\s*(\d+(?:[.,]\d+)?)/i], v => v >= 8 && v <= 400);
  return s == null ? null : Math.round(s * 10) / 10;
}

function parseRent(t) {
  const cands = [];
  const re1 = /(?:hyra|månadshyra|periodhyra|kr\/mån)[^\d\n]{0,25}(\d{1,2}[\s\u00a0.]{0,2}\d{3})(?!\d|-\d)(?:[.,]\d{1,2})?/gi;
  const re2 = /(\d{1,2}[\s\u00a0.]?\d{3})(?:[.,]\d{1,2})?\s*(?:kr|:-|sek)/gi;
  let m;
  while ((m = re1.exec(t))) cands.push(m[1]);
  while ((m = re2.exec(t))) cands.push(m[1]);
  // "Ny hyra från 2027" är ett årtal: prövas sist.
  const year = c => /^20[23]\d$/.test(c);
  for (const c of [...cands.filter(c => !year(c)), ...cands.filter(year)]) {
    const v = num(c.replace(/\./g, ''));
    if (v >= 1500 && v <= 60000) return Math.round(v);
  }
  return null;
}

function parseDate(t) {
  if (/omgående|ledig nu|snarast|(?<!lägenhet |bostad )direkt/i.test(t)) return 'Omgående';
  let m = t.match(/(20\d{2})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  // Bara år och månad, t.ex. "2027-04" (Görtz): räknas som den 1:a i månaden
  m = t.match(/(?<![\d-])(20\d{2})-(0[1-9]|1[0-2])(?![\d-])/);
  if (m) return `${m[1]}-${m[2]}-01`;
  m = t.match(/(\d{1,2})\s+(jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec)[a-zé.]*,?\s*[–-]?\s*(20\d{2})/i);
  if (m) return `${m[3]}-${String(MONTHS[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = t.match(/(?:ledig|tillträde|inflytt)[^\n\d]{0,15}(\d{1,2})\/(\d{1,2})(?:[-\s/](20\d{2}|\d{2}))?/i);
  if (m) {
    const now = new Date();
    let y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : now.getFullYear();
    const mo = +m[2];
    if (!m[3] && mo < now.getMonth() + 1) y += 1;
    return `${y}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  if (/enligt ö\.?k|överenskommelse/i.test(t)) return 'Enligt ök';
  return null;
}

const STREET = /([A-ZÅÄÖ][a-zåäöéü]+(?:[ -][A-Za-zÅÄÖåäöéü]+){0,3}\.?\s+\d{1,3}(?:\s?[A-Za-z](?![a-zåäö]))?(?:\s?-\s?\d{1,3})?)/;

const fixCaps = s => (s && s === s.toUpperCase() && /[A-ZÅÄÖ]{3}/.test(s)) ? s.toLowerCase().replace(/(^|[\s-])([a-zåäö])/g, (m, a, b) => a + b.toUpperCase()) : s;

function parseAddress(title, text) {
  title = fixCaps(title); text = (text || '').split('\n').map(fixCaps).join('\n');
  const m0 = text.match(/adress\s*:\s*([^\n]+)/i);
  if (m0) return clean(m0[1]);
  for (const cand of [title, ...text.split('\n')]) {
    if (!cand) continue;
    const line = cand.replace(/^(ledig(t)?|lägenhet|bostad)\s*[·:–-]?\s*/i, '').replace(/^\d+(?:[.,]5)?\s*[-–]?\s*r\.?o\.?k\.?\s*[-–:]?\s*/i, '');
    if (/kr|kvm|m²|hyra|storlek|våning|inflytt|tillträde|tillgänglig/i.test(line) && !/gatan|vägen|gränd|allé|torg|backe|plan|stigen|parken/i.test(line)) continue;
    const m = line.match(STREET);
    if (m && !/^(Våning|Tillgänglig|Rum|Lgh|Objekt|Plan|Vån|Storlek|Hyra|Antal)\b/i.test(m[1])) return clean(m[1]);
  }
  return null;
}

function clean(s) {
  return s.replace(/\s*[|,].*$/, '').replace(/\s+/g, ' ').replace(/\s*(lgh|lägenhet)\s*\d+.*$/i, '').trim().slice(0, 80);
}

function parseType(t, sourceType) {
  if (/student/i.test(t) || sourceType === 'student') return 'Student';
  if (/senior|55\+|65\+|trygghetsboende/i.test(t) || sourceType === 'senior') return 'Senior';
  if (/ungdom/i.test(t) || sourceType === 'ungdom') return 'Ungdom';
  return 'Lägenhet';
}

const NOT_HOME = /\b(lokal|kontor|butik|garage|p-plats|parkering|bilplats|förråd|carport|mc-plats|verkstad|lager)\b/i;

function parseCard(card, source, extra = {}) {
  const text = [card.title, card.text, extra.detailText].filter(Boolean).join('\n');
  const head = [card.title, card.text].filter(Boolean).join('\n');
  if (NOT_HOME.test(head) && !/\b(rok|rum och kök|lägenhet)\b/i.test(head)) return null;
  if (/butikslokal|kontorslokal|affärslokal/i.test(head)) return null;

  const rooms = parseRooms(head) ?? parseRooms(text);
  const size = parseSize(head) ?? parseSize(text);
  const rent = parseRent(head) ?? parseRent(text);
  if (rooms == null && size == null) return null; // not a dwelling card

  const hint = extra.address && STREET.test(fixCaps(extra.address)) ? clean(fixCaps(extra.address)) : null;
  const address = hint || parseAddress(card.title, card.text) || parseAddress(extra.pageTitle || '', '') || extra.pageTitle || null;
  if (!address) return null;

  const city = source.city || 'orebro';
  const town = otherTown(head + '\n' + (extra.pageTitle || ''), city);
  if (town) return null;
  const district = findDistrict(head, city) || findDistrict(extra.detailText || '', city);

  return {
    source: source.id,
    city,
    landlord: extra.landlord || source.name,
    address,
    district: district ? titleCase(district.n) : null,
    zone: district ? district.zone : 'Övrigt',
    rooms,
    size,
    rent,
    availableFrom: parseDate(head) || parseDate(text),
    type: parseType(head, extra.sourceType || source.listingType),
    url: safeUrl((/\.(pdf|png|jpe?g|webp)(\?|$)/i.test(card.url || '') ? null : card.url) || extra.pageUrl || source.url, source.url), // planritningar är inte annonsen
    img: source.noImages ? null : cleanImg(card.img),
    snippet: snippet(card.text),
  };
}

// Länken till annonsen: bara vanliga webbadresser (aldrig javascript: eller data: från en främmande sida).
function safeUrl(u, fallback) {
  return typeof u === 'string' && /^https?:\/\//i.test(u) ? u : fallback;
}

// Hyresvärdens annonsbild: bara https-adresser till riktiga foton (inga loggor, ikoner eller platshållare).
function cleanImg(u) {
  if (!u || typeof u !== 'string' || !/^https:\/\//i.test(u) || u.length > 1000) return null;
  if (/logo|placeholder|no-?image|noimage|icon|sprite|avatar|\.svg(\?|$)|\.gif(\?|$)/i.test(u)) return null;
  return u;
}

function snippet(t) {
  const lines = (t || '').split('\n').map(s => s.trim()).filter(s => s.length > 40 && !/kr\/mån|kvm|m²/.test(s));
  return lines[0] ? lines[0].slice(0, 220) : null;
}

const titleCase = s => s.replace(/(^|[\s-])([a-zåäö])/g, (m, a, b) => a + b.toUpperCase());

module.exports = { parseCard, parseRooms, parseSize, parseRent, parseDate, parseAddress };
