// Omgång 7 (2026-12-29): stora värdar som inte gick att läsa i omgång 6. Omgång 6 (339 webbplatser) finns i git-historiken.
// Kräver node -r ./discover/new-cities.js.
const C = (city, name, home) => ({ city, name, home });
module.exports = [
  C('boras', 'Bostäder i Borås', 'https://bostader.boras.se/'),
  C('kristianstad', 'ABK', 'https://www.abk.se/'),
  C('skovde', 'Skövdebostäder', 'https://www.skovdebostader.se/'),
  C('trollhattan', 'Eidar', 'https://www.eidar.se/bostad/jag-soker-ledigt/bostad-direkt/'),
  C('uppsala', 'Uppsalahem', 'https://www.uppsalahem.se/ledigt/'),
  C('uppsala', 'Studentstaden', 'https://studentstaden.se/'),
  C('vaxjo', 'Växjöbostäder', 'https://vaxjobostader.se/'),
  C('halmstad', 'Jana Fastigheter', 'https://janafastigheter.se/'),
  C('gavle', 'Neobo', 'https://www.neobo.se/'),
  C('gavle', 'SBF', 'https://sbfbostad.se/'),
];
