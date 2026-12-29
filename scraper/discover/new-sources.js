// Källor för kartläggningen av nya städer: alla rikskällor plus de stora värdarnas stadssidor.
const { NEW } = require('./new-cities');
const enc = encodeURIComponent;
const ascii = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
module.exports = [
  ...require('../sources').filter(s => s.city === '*'),
  ...NEW.flatMap(c => [
    { city: c.id, id: `willhem-${c.id}`, name: 'Willhem', site: 'https://www.willhem.se', type: 'generic', url: `https://www.willhem.se/sok-bostad/${ascii(c.name)}/`, multiCity: true, scroll: true, loadMore: true },
    { city: c.id, id: `heimstaden-${c.id}`, name: 'Heimstaden', site: 'https://heimstaden.com/se/', type: 'generic', url: `https://heimstaden.com/se/sok-lagenhet/?text=${enc(c.name.toLowerCase())}&display_mode=picture`, multiCity: true, scroll: true, loadMore: true },
  ]),
];
