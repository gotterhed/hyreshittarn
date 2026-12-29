/* Orterna som Lägenhetsradarn täcker. Delas av sajten (window.HHCities) och skrapan (require). */
(function (root) {
  // center = stadens mittpunkt (för väderstreck och karta). centreKm/outerKm: gräns för Centrum resp. Ytterområden.
  // match = namn som räcker för att placera en annons i staden (källor som täcker flera orter).
  // exclude = grannkommuner som annonser ofta skriver ihop med stadens namn (t.ex. "Mölnlycke, Göteborg").
  // towns = orter och stadsdelar inom kommunen som annonser kan nämna i stället för stadens namn.
  const CITIES = [
    {
      id: 'orebro', name: 'Örebro', kommun: 'Örebro kommun', center: [59.2741, 15.2066], centreKm: 1.1, outerKm: 7,
      match: ['örebro', 'orebro'],
      exclude: [],
      towns: ['örebro', 'glanshammar', 'odensbacken', 'vintrosa', 'garphyttan', 'stora mellösa', 'latorp', 'kilsmo', 'täby', 'lillkyrka', 'hampetorp', 'ölmstad', 'gräve'],
    },
    {
      id: 'linkoping', name: 'Linköping', kommun: 'Linköpings kommun', center: [58.4108, 15.6214], centreKm: 1.2, outerKm: 7,
      match: ['linköping', 'linkoping', 'ljungsbro', 'malmslätt', 'linghem', 'sturefors', 'vikingstad'],
      exclude: [],
      towns: ['linköping', 'linkoping', 'linghem', 'ljungsbro', 'malmslätt', 'sturefors', 'vikingstad', 'bestorp', 'askeby', 'brokind', 'gistad', 'nykil', 'vreta kloster', 'skeda udde', 'bjärka-säby'],
    },
    {
      id: 'goteborg', name: 'Göteborg', kommun: 'Göteborgs kommun', center: [57.7072, 11.9668], centreKm: 2, outerKm: 10,
      match: ['göteborg', 'goteborg', 'gothenburg', 'angered', 'torslanda', 'västra frölunda', 'hisings backa', 'askim', 'kortedala', 'biskopsgården', 'bergsjön', 'tuve', 'majorna', 'hisingen'],
      exclude: ['mölnlycke', 'landvetter', 'härryda', 'ale', 'älvängen', 'nödinge', 'surte', 'bohus', 'kungälv', 'ytterby', 'mölndal', 'kållered', 'lindome', 'partille', 'sävedalen', 'öjersjö', 'lerum', 'gråbo', 'kungsbacka', 'öckerö', 'hönö', 'stenungsund', 'alingsås'],
      towns: ['göteborg', 'goteborg', 'gothenburg', 'gbg', 'angered', 'torslanda', 'västra frölunda', 'frölunda', 'hisings backa', 'hisings kärra', 'hisingen', 'askim', 'kortedala', 'gunnilse', 'olofstorp', 'hjuvik', 'säve', 'billdal', 'styrsö', 'vrångö', 'donsö', 'brännö', 'asperö', 'tuve', 'bergsjön', 'biskopsgården', 'högsbo', 'majorna', 'lundby', 'hammarkullen', 'gårdsten', 'lövgärdet', 'kungsladugård', 'linnéstaden', 'vasastaden', 'johanneberg', 'krokslätt', 'guldheden'],
    },
    {
      id: 'jonkoping', name: 'Jönköping', kommun: 'Jönköpings kommun', center: [57.7826, 14.1618], centreKm: 1.2, outerKm: 7,
      match: ['jönköping', 'jonkoping', 'huskvarna', 'bankeryd', 'gränna', 'norrahammar', 'taberg', 'tenhult'],
      exclude: [],
      towns: ['jönköping', 'jonkoping', 'huskvarna', 'bankeryd', 'gränna', 'norrahammar', 'taberg', 'tenhult', 'kaxholmen', 'hovslätt', 'visingsö', 'månsarp', 'skärstad', 'lekeryd', 'bottnaryd', 'ödestugu', 'öggestorp', 'ölmstad', 'barnarp'],
    },
    {
      id: 'vasteras', name: 'Västerås', kommun: 'Västerås kommun', center: [59.6099, 16.5448], centreKm: 1.2, outerKm: 7,
      match: ['västerås', 'vasteras', 'skultuna'],
      exclude: [],
      towns: ['västerås', 'vasteras', 'skultuna', 'irsta', 'barkarö', 'kärrbo', 'tillberga', 'dingtuna', 'hökåsen', 'gäddeholm', 'enhagen-ekbacken', 'kvicksund'],
    },
    {
      id: 'karlstad', name: 'Karlstad', kommun: 'Karlstads kommun', center: [59.3793, 13.5036], centreKm: 1.2, outerKm: 7,
      match: ['karlstad', 'skåre', 'vålberg', 'molkom'],
      exclude: [],
      towns: ['karlstad', 'skåre', 'vålberg', 'molkom', 'ulvsby', 'väse', 'edsvalla', 'skattkärr', 'alster', 'blombacka', 'vallargärdet'],
    },
    {
      id: 'vaxjo', name: 'Växjö', kommun: 'Växjö kommun', center: [56.8790, 14.8059], centreKm: 1.1, outerKm: 6,
      match: ['växjö', 'vaxjo', 'lammhult', 'ingelstad', 'rottne'],
      exclude: [],
      towns: ['växjö', 'vaxjo', 'lammhult', 'ingelstad', 'rottne', 'braås', 'gemla', 'åryd', 'furuby', 'värends nöbbele', 'åby', 'tävelsås', 'öja', 'ör'],
    },
    {
      id: 'norrkoping', name: 'Norrköping', kommun: 'Norrköpings kommun', center: [58.5909, 16.1903], centreKm: 1.2, outerKm: 7,
      match: ['norrköping', 'norrkoping', 'kolmården', 'krokek', 'skärblacka', 'svärtinge', 'kimstad'],
      exclude: [],
      towns: ['norrköping', 'norrkoping', 'kolmården', 'krokek', 'skärblacka', 'svärtinge', 'kimstad', 'åby', 'jursla', 'vånga', 'östra husby', 'arkösund', 'norsholm', 'strömsfors'],
    },
    {
      id: 'boras', name: 'Borås', kommun: 'Borås kommun', center: [57.7210, 12.9401], centreKm: 1.1, outerKm: 6,
      match: ['borås', 'boras', 'fristad', 'viskafors', 'sandared', 'dalsjöfors'],
      exclude: [],
      towns: ['borås', 'boras', 'fristad', 'viskafors', 'sandared', 'dalsjöfors', 'sandhult', 'rångedala', 'gånghester', 'brämhult', 'rydboholm', 'kinnarumma', 'svaneholm', 'målsryd', 'äspered', 'bredared', 'borgstena', 'sparsör', 'frufällan'],
    },
    {
      id: 'halmstad', name: 'Halmstad', kommun: 'Halmstads kommun', center: [56.6739, 12.8573], centreKm: 1.1, outerKm: 6,
      match: ['halmstad', 'oskarström', 'tylösand'],
      exclude: [],
      towns: ['halmstad', 'oskarström', 'tylösand', 'getinge', 'harplinge', 'steninge', 'kvibille', 'trönninge', 'eldsberga', 'fyllinge', 'åled', 'simlångsdalen', 'gullbrandstorp', 'haverdal', 'frösakull', 'holm', 'snöstorp'],
    },
  ];
  const byId = Object.fromEntries(CITIES.map(c => [c.id, c]));
  const api = { CITIES, byId, get: id => byId[id] || byId.orebro, DEFAULT: 'orebro' };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HHCities = api;
})(this);
