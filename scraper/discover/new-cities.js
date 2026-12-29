// Kandidatstäder (dec 2026). Laddas bara av kartläggningen (node -r ./discover/new-cities.js), aldrig av sajten.
const { CITIES, byId } = require('../../site/cities');
const c = (id, name, extra = [], kommun = `${name}s kommun`) => ({ id, name, kommun, center: null, centreKm: 1.2, outerKm: 7, match: [name.toLowerCase()], exclude: [], towns: [name.toLowerCase(), id, ...extra] });
const NEW = [
  c('umea', 'Umeå', ['holmsund', 'sävar', 'hörnefors', 'obbola', 'ersboda'], 'Umeå kommun'),
  c('vaxjo', 'Växjö', ['ingelstad', 'rottne', 'lammhult', 'braås', 'gemla'], 'Växjö kommun'),
  c('norrkoping', 'Norrköping', ['åby', 'kolmården', 'krokek', 'skärblacka', 'svärtinge', 'kimstad']),
  c('uppsala', 'Uppsala', ['storvreta', 'björklinge', 'bälinge', 'gottsunda', 'sävja'], 'Uppsala kommun'),
  c('lund', 'Lund', ['södra sandby', 'dalby', 'genarp', 'veberöd']),
  c('halmstad', 'Halmstad', ['oskarström', 'getinge', 'tylösand', 'steninge']),
  c('boras', 'Borås', ['fristad', 'viskafors', 'sandared', 'dalsjöfors', 'fritsla'], 'Borås kommun'),
  c('gavle', 'Gävle', ['valbo', 'bomhus', 'forsbacka', 'hedesunda', 'sätra'], 'Gävle kommun'),
  c('kalmar', 'Kalmar', ['lindsdal', 'smedby', 'rinkabyholm', 'ljungbyholm', 'trekanten']),
  c('sundsvall', 'Sundsvall', ['njurunda', 'matfors', 'kvissleby', 'sundsbruk', 'alnö']),
  c('lulea', 'Luleå', ['gammelstad', 'råneå', 'södra sunderbyn', 'porsön'], 'Luleå kommun'),
  c('skovde', 'Skövde', ['skultorp', 'stöpen', 'tidan'], 'Skövde kommun'),
  c('kristianstad', 'Kristianstad', ['åhus', 'tollarp', 'degeberga', 'fjälkinge', 'önnestad']),
  c('eskilstuna', 'Eskilstuna', ['torshälla', 'hällbybrunn', 'kvicksund'], 'Eskilstuna kommun'),
  c('helsingborg', 'Helsingborg', ['ödåkra', 'rydebäck', 'påarp', 'mörarp', 'gantofta']),
  c('trollhattan', 'Trollhättan', ['sjuntorp', 'upphärad', 'velanda']),
  c('ostersund', 'Östersund', ['brunflo', 'torvalla', 'lugnvik']),
  c('karlskrona', 'Karlskrona', ['lyckeby', 'rödeby', 'nättraby', 'jämjö'], 'Karlskrona kommun'),
];
for (const n of NEW) if (!byId[n.id]) { CITIES.push(n); byId[n.id] = n; }
module.exports = { NEW };
