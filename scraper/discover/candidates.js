// Omgång 4: Göteborg, mindre privata hyresvärdar (hyrabostad, hemie, allahyresratter, ledigalagenheter m.fl.).
// Tidigare omgångar finns i git-historiken.
const C = (city, name, home, extra = {}) => ({ city, name, home, ...extra });
const L = (city, ...doms) => doms.map(d => C(city, d, `https://www.${d}/`));
module.exports = [
  ...L('goteborg', 'alexanderssons.se', 'almgrenfastigheter.se', 'amhult2.se', 'arthurwjohanson.se', 'bohlinbygg.se',
    'bonara.se', 'bygg-gota.se', 'ekebofastighet.se', 'ernstrosen.se', 'guldheden.com', 'glbygg.se', 'gzetterberg.se',
    'holgerblomstrand.se', 'kabfastigheter.se', 'kmab.se', 'kallfelt.se', 'nordinbostad.se', 'opfastigheter.se',
    'sahlinfastigheter.se', 'saxborn.se', 'skandiafastigheter.se', 'skansesfastigheter.se', 'stenfastigheter.com',
    'stiftelsenlundgrensminne.se', 'shfab.com', 'vivamusapartments.se', 'vastsvenskahem.se', 'vastralinden.se',
    'vattersnas.se', 'lundborg.se', 'wikowia.se', 'prastgardsangen.se', 'visionsgruppen.se', 'fastlandet.se',
    'dalavikrederi.se', 'goteborgslokaler.se', 'bygg-centralen.se', 'sfab-gh.se', 'tobisson.se', 'sveafastigheter.se',
    'tornet.se', 'torslandafastigheter.se', 'higab.se', 'silvereken.se', 'boakt.se', 'kbforvaltning.se',
    'kjellberg.se', 'familjebostader.goteborg.se', 'ernstrosen.se/hyra-bostad'),
  C('goteborg', 'newsec-hyresgaster', 'https://hyresgaster.newsec.se/'),
];
