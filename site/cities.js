/* Orterna som Lägenhetsradarn täcker. Delas av sajten (window.HHCities) och skrapan (require). */
(function (root) {
  // center = stadens mittpunkt (för väderstreck och karta). centreKm/outerKm: gräns för Centrum resp. Ytterområden.
  // towns = orter och stadsdelar inom kommunen som annonser kan nämna i stället för stadens namn.
  const CITIES = [
    {
      id: 'orebro', name: 'Örebro', kommun: 'Örebro kommun', center: [59.2741, 15.2066], centreKm: 1.1, outerKm: 7,
      towns: ['örebro', 'glanshammar', 'odensbacken', 'vintrosa', 'garphyttan', 'stora mellösa', 'latorp', 'kilsmo', 'täby', 'lillkyrka', 'hampetorp', 'ölmstad', 'gräve'],
    },
    {
      id: 'linkoping', name: 'Linköping', kommun: 'Linköpings kommun', center: [58.4108, 15.6214], centreKm: 1.2, outerKm: 7,
      towns: ['linköping', 'linkoping', 'linghem', 'ljungsbro', 'malmslätt', 'sturefors', 'vikingstad', 'bestorp', 'askeby', 'brokind', 'gistad', 'nykil', 'vreta kloster', 'skeda udde', 'bjärka-säby'],
    },
    {
      id: 'goteborg', name: 'Göteborg', kommun: 'Göteborgs kommun', center: [57.7072, 11.9668], centreKm: 2, outerKm: 10,
      towns: ['göteborg', 'goteborg', 'gothenburg', 'gbg', 'angered', 'torslanda', 'västra frölunda', 'frölunda', 'hisings backa', 'hisings kärra', 'hisingen', 'askim', 'kortedala', 'gunnilse', 'olofstorp', 'hjuvik', 'säve', 'billdal', 'styrsö', 'vrångö', 'donsö', 'brännö', 'asperö', 'tuve', 'bergsjön', 'biskopsgården', 'högsbo', 'majorna', 'lundby', 'hammarkullen', 'gårdsten', 'lövgärdet', 'kungsladugård', 'linnéstaden', 'vasastaden', 'johanneberg', 'krokslätt', 'guldheden'],
    },
    {
      id: 'jonkoping', name: 'Jönköping', kommun: 'Jönköpings kommun', center: [57.7826, 14.1618], centreKm: 1.2, outerKm: 7,
      towns: ['jönköping', 'jonkoping', 'huskvarna', 'bankeryd', 'gränna', 'norrahammar', 'taberg', 'tenhult', 'kaxholmen', 'hovslätt', 'visingsö', 'månsarp', 'skärstad', 'lekeryd', 'bottnaryd', 'ödestugu', 'öggestorp', 'ölmstad', 'barnarp'],
    },
    {
      id: 'vasteras', name: 'Västerås', kommun: 'Västerås kommun', center: [59.6099, 16.5448], centreKm: 1.2, outerKm: 7,
      towns: ['västerås', 'vasteras', 'skultuna', 'irsta', 'barkarö', 'kärrbo', 'tillberga', 'dingtuna', 'hökåsen', 'gäddeholm', 'enhagen-ekbacken', 'kvicksund'],
    },
    {
      id: 'karlstad', name: 'Karlstad', kommun: 'Karlstads kommun', center: [59.3793, 13.5036], centreKm: 1.2, outerKm: 7,
      towns: ['karlstad', 'skåre', 'vålberg', 'molkom', 'ulvsby', 'väse', 'edsvalla', 'skattkärr', 'alster', 'blombacka', 'vallargärdet'],
    },
  ];
  const byId = Object.fromEntries(CITIES.map(c => [c.id, c]));
  const api = { CITIES, byId, get: id => byId[id] || byId.orebro, DEFAULT: 'orebro' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HHCities = api;
})(this);
