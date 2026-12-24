// Omgång 4b: Göteborg, följdsidor. Tidigare omgångar finns i git-historiken.
const C = (city, name, home, extra = {}) => ({ city, name, home, ...extra });
module.exports = [
  C('goteborg', 'visionsgruppen-gbg', 'https://www.visionsgruppen.se/vara-lagenheter/'),
  C('goteborg', 'lundgrens-minne', 'https://stiftelsenlundgrensminne.se/'),
  C('goteborg', 'holgerblomstrand-lgh', 'https://www.holgerblomstrand.se/fastighetsbestand/lagenheter/'),
  C('goteborg', 'kmab-soka', 'https://www.kmab.se/'),
  C('goteborg', 'vattersnas-gbg', 'https://vattersnas.se/lediga-lagenheter/lagenheter-i-goteborg/'),
  C('goteborg', 'bygg-gota-bostader', 'https://bygg-gota.se/bostader/'),
  C('goteborg', 'almgren-bostader', 'https://almgrenfastigheter.se/bostader/'),
  C('goteborg', 'skanses-ko', 'https://www.skansesfastigheter.se/hyra-bostad/'),
  C('goteborg', 'gz-ko', 'https://gzforvaltning.realportal.nu/'),
];
