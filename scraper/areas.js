// Örebro districts mapped to the coarse zones used by the filter menu.
// Best-effort mapping; unknown districts fall back to keywords (norr/söder/...) or "Övrigt".
const ZONES = ['Centrum', 'Norr', 'Söder', 'Väster', 'Öster', 'Ytterområden'];

const DISTRICTS = {
  Centrum: ['centrum', 'city', 'innerstaden', 'gamla stan', 'stortorget', 'järntorget', 'slottet', 'centralt'],
  Norr: ['norr', 'centralt norr', 'vasastan', 'haga', 'nasta', 'lillån', 'hjärsta', 'mikael', 'längbro', 'mejeriet', 'norra bro', 'eklunda', 'kvarnfallet', 'hovsta', 'ånsta', 'norrby'],
  Väster: ['väster', 'oxhagen', 'halltorpsvägen', 'stjärnhusen', 'centralt väster', 'västhaga', 'vivalla', 'lundby', 'rosta', 'örnsro', 'eker', 'västra mark', 'baronbackarna', 'baronbacken', 'karlslund', 'kungsgärdet', 'västra nobelgatan', 'kristineberg', 'mosjö'],
  Söder: ['söder', 'södermalm', 'sörby', 'sörbyängen', 'adolfsberg', 'hagaby', 'brickebacken', 'brickeberg', 'ladugårdsängen', 'södra ladugårdsängen', 'gustavsvik', 'holmen', 'mosås', 'lillängen', 'mellringe', 'tybble', 'universitetet', 'varberga', 'nyhem', 'ekängen', 'tegelbruket', 'solhaga'],
  Öster: ['öster', 'centralt öster', 'markbacken', 'rynninge', 'björkhaga', 'näsby', 'bettorp', 'ormesta', 'norra ormesta', 'almby', 'ekeby-almby', 'kanalen', 'skebäck', 'tullhuset', 'rosendal', 'olaus petri', 'bettorp öster', 'kåvi', 'ladugårdsgärdet'],
  Ytterområden: ['glanshammar', 'odensbacken', 'vintrosa', 'garphyttan', 'stora mellösa', 'ekeby', 'latorp', 'kilsmo', 'täby', 'lillkyrka', 'hampetorp', 'ölmstad', 'gräve'],
};

// Towns that are NOT in Örebro kommun – listings there are dropped.
const OTHER_TOWNS = ['kumla', 'hallsberg', 'nora', 'karlskoga', 'lindesberg', 'askersund', 'fjugesta', 'arboga', 'laxå', 'degerfors', 'hällefors', 'kopparberg', 'frövi', 'pålsboda', 'vretstorp', 'västerås', 'eskilstuna', 'göteborg', 'stockholm', 'uppsala', 'lund', 'malmö', 'knivsta', 'karlstad', 'umeå', 'växjö', 'ystad', 'järfälla', 'partille', 'helsingborg', 'kungsbacka', 'borås', 'trollhättan', 'uddevalla', 'katrineholm', 'köping', 'norrköping', 'linköping', 'jönköping', 'mariestad', 'skövde', 'hjo', 'sala', 'gävle', 'sundsvall', 'luleå', 'trelleborg', 'kristianstad', 'karlskrona', 'landskrona', 'södertälje', 'nyköping', 'strängnäs', 'tranås', 'markaryd', 'vingåker', 'hallstahammar', 'kungsör', 'storå', 'guldsmedshyttan', 'hjulsjö', 'ramsberg', 'kil', 'kristinehamn'];

function norm(s) { return (s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
const wordRe = w => new RegExp(`(^|[^a-zåäö])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-zåäö]|$)`, 'i');

// Returns the first known district name found in the text, preferring longer names.
const ALL_DISTRICTS = Object.entries(DISTRICTS).flatMap(([zone, names]) => names.map(n => ({ zone, n })))
  .sort((a, b) => b.n.length - a.n.length);

function findDistrict(text) {
  const t = norm(text);
  for (const d of ALL_DISTRICTS) if (wordRe(d.n).test(t)) return d;
  return null;
}

function otherTown(text) {
  const t = norm(text);
  if (/örebro/.test(t)) return null;
  return OTHER_TOWNS.find(town => wordRe(town).test(t)) || null;
}

module.exports = { ZONES, DISTRICTS, findDistrict, otherTown };
