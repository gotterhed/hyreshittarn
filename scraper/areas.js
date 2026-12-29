// Örebro districts mapped to the coarse zones used by the filter menu.
// Best-effort mapping; unknown districts fall back to keywords (norr/söder/...) or "Övrigt".
const ZONES = ['Centrum', 'Norr', 'Söder', 'Väster', 'Öster', 'Ytterområden'];

const DISTRICTS = {
  Centrum: ['centrum', 'city', 'innerstaden', 'gamla stan', 'stortorget', 'järntorget', 'slottet', 'centralt'],
  Norr: ['norr', 'centralt norr', 'nasta', 'lillån', 'hjärsta', 'mikael', 'längbro', 'mejeriet', 'norra bro', 'eklunda', 'kvarnfallet', 'hovsta', 'ånsta', 'norrby'],
  Väster: ['väster', 'vasastan', 'haga', 'markbacken', 'björkhaga', 'varberga', 'oxhagen', 'stjärnhusen', 'centralt väster', 'västhaga', 'vivalla', 'lundby', 'rosta', 'örnsro', 'eker', 'västra mark', 'baronbackarna', 'baronbacken', 'karlslund', 'kungsgärdet', 'västra nobelgatan', 'kristineberg', 'mosjö'],
  Söder: ['söder', 'halltorpsvägen', 'södermalm', 'sörby', 'sörbyängen', 'adolfsberg', 'hagaby', 'brickebacken', 'brickeberg', 'ladugårdsängen', 'södra ladugårdsängen', 'gustavsvik', 'holmen', 'mosås', 'lillängen', 'mellringe', 'tybble', 'varberga', 'nyhem', 'ekängen', 'tegelbruket', 'solhaga'],
  Öster: ['öster', 'universitetet', 'campus', 'studentcity', 'centralt öster', 'rynninge', 'näsby', 'bettorp', 'ormesta', 'norra ormesta', 'almby', 'ekeby-almby', 'kanalen', 'skebäck', 'tullhuset', 'rosendal', 'olaus petri', 'bettorp öster', 'kåvi', 'ladugårdsgärdet'],
  Ytterområden: ['glanshammar', 'odensbacken', 'vintrosa', 'garphyttan', 'stora mellösa', 'ekeby', 'latorp', 'kilsmo', 'täby', 'lillkyrka', 'hampetorp', 'ölmstad', 'gräve'],
};

const { CITIES, get: getCity } = require('../site/cities');

// Towns outside the covered kommuner – listings there are dropped (plus the other covered cities).
const OTHER_TOWNS = ['kumla', 'hallsberg', 'nora', 'karlskoga', 'lindesberg', 'askersund', 'fjugesta', 'arboga', 'laxå', 'degerfors', 'hällefors', 'kopparberg', 'frövi', 'pålsboda', 'vretstorp', 'västerås', 'eskilstuna', 'göteborg', 'stockholm', 'uppsala', 'lund', 'malmö', 'knivsta', 'karlstad', 'umeå', 'växjö', 'ystad', 'järfälla', 'partille', 'helsingborg', 'kungsbacka', 'borås', 'trollhättan', 'uddevalla', 'katrineholm', 'köping', 'norrköping', 'linköping', 'jönköping', 'mariestad', 'skövde', 'hjo', 'sala', 'gävle', 'sundsvall', 'luleå', 'trelleborg', 'kristianstad', 'karlskrona', 'landskrona', 'södertälje', 'nyköping', 'strängnäs', 'tranås', 'markaryd', 'vingåker', 'hallstahammar', 'kungsör', 'storå', 'guldsmedshyttan', 'hjulsjö', 'ramsberg', 'kil', 'kristinehamn',
  'mölndal', 'kungälv', 'lerum', 'härryda', 'alingsås', 'stenungsund', 'öckerö', 'motala', 'mjölby', 'finspång', 'åtvidaberg', 'söderköping',
  'nässjö', 'värnamo', 'vetlanda', 'habo', 'mullsjö', 'gislaved', 'enköping', 'surahammar', 'fagersta', 'arvika', 'säffle', 'grums', 'hammarö',
  'forshaga', 'munkfors', 'filipstad', 'torsby', 'sunne', 'ulricehamn', 'växjö', 'kalmar', 'halmstad', 'varberg', 'lidköping', 'vänersborg', 'tranås', 'eksjö', 'gnosjö',
  'alvesta', 'ljungby', 'älmhult', 'tingsryd', 'lessebo', 'hovmantorp', 'emmaboda', 'åseda', 'oskarshamn', 'nybro', 'valdemarsvik', 'kinna', 'svenljunga', 'tranemo', 'bollebygd', 'herrljunga', 'vårgårda',
  'laholm', 'falkenberg', 'hyltebruk', 'båstad', 'ängelholm', 'hässleholm', 'klippan', 'skara', 'falköping', 'bromölla', 'eslöv', 'färjestaden', 'gotland', 'visby'];

function norm(s) { return (s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
const wordRe = w => new RegExp(`(^|[^a-zåäö])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-zåäö]|$)`, 'i');

// Returns the first known district name found in the text, preferring longer names.
const ALL_DISTRICTS = Object.entries(DISTRICTS).flatMap(([zone, names]) => names.map(n => ({ zone, n })))
  .sort((a, b) => b.n.length - a.n.length);

// Örebro-specific keyword districts; other cities get districts from geocoding.
function findDistrict(text, cityId = 'orebro') {
  if (cityId !== 'orebro') return null;
  const t = norm(text);
  for (const d of ALL_DISTRICTS) if (wordRe(d.n).test(t)) return d;
  return null;
}

// Returns the name of a town outside cityId's kommun if the text names one (and not the city itself).
const otherCache = {};
function otherTown(text, cityId = 'orebro') {
  const city = getCity(cityId);
  const t = norm(text);
  const ex = city.exclude.find(n => wordRe(n).test(t));
  if (ex) return ex;
  if (city.towns.slice(0, 2).some(n => wordRe(n).test(t))) return null;
  const list = otherCache[city.id] || (otherCache[city.id] = [
    ...OTHER_TOWNS,
    ...CITIES.filter(c => c.id !== city.id).flatMap(c => [c.name.toLowerCase(), c.towns[1]]),
  ].filter(n => !city.towns.includes(n)));
  return list.find(town => wordRe(town).test(t)) || null;
}

// For sources that cover many towns: which covered city does this card belong to? (null = none of ours)
function detectCity(text, skip = []) {
  const t = norm(text).replace(/[-_/]/g, ' ');
  for (const c of CITIES) {
    if (skip.includes(c.id)) continue;
    if (!c.match.some(n => wordRe(n).test(t))) continue;
    if (c.exclude.some(n => wordRe(n).test(t))) continue;
    return c.id;
  }
  return null;
}

module.exports = { ZONES, DISTRICTS, findDistrict, otherTown, detectCity };
