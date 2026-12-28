// Every landlord / portal that Lägenhetsradarn reads.
// type:
//   momentum   – Momentum "Mina sidor" market (Angular app, paginated mat-cards)
//   realportal – Realportal "lediga objekt" pages
//   generic    – any page; cards are detected by extract.js
// Generic options:
//   cardSelector – CSS selector for cards (skips auto-detection)
//   linkPattern  – regex for listing links when the list only shows titles
//   embedFrame   – regex for iframe URLs (the landlord's own embed) whose cards are read too; never homeq.se
//   cityStrict   – drop listings whose address isn't found in the city's kommun (cards without town)
//   follow       – CSS selector for links to sub pages (e.g. one page per property) that hold the cards
//   clickText    – text of a button/link to click before extracting (tabs, "visa lediga")
//   detail       – open each new listing's own page to fill in missing fields (cached between runs)
//   multiCity    – landlord also has homes outside the city; keep only the city's kommun
//   paginate     – visit every page of a numbered pager (1 2 3 … Nästa)
//   loadMore     – click "Hämta fler"/"Visa fler" until all cards are shown (true or a regex for the button text)
//   textMustMatch – keep only cards whose text matches this regex
// city: which city the source belongs to (default 'orebro'). city '*' = the landlord lists homes in many towns on one
//   page; each card is placed in the covered city it names (others dropped). skipCities: cities covered by another source.
const enc = encodeURIComponent;
module.exports = [
  // Kommunalt
  { id: 'obo', name: 'ÖrebroBostäder (ÖBO)', site: 'https://www.obo.se', type: 'momentum', url: 'https://minasidor.obo.se/market/residential' },

  // Privata – Momentum
  { id: 'asplunds', name: 'Asplunds Fastigheter', site: 'https://asplundsfastigheter.se', type: 'momentum', url: 'https://minasidor.asplunds.se/market/residential', multiCity: true },
  { id: 'finfast', name: 'FinFast', site: 'https://finfast.se', type: 'momentum', url: 'https://minasidor.finfast.se/market/residential' },
  { id: 'botrygg', name: 'Botrygg', site: 'https://www.botrygg.se', type: 'momentum', url: 'https://kundsidor.botrygg.se/market/residential', multiCity: true },
  { id: 'melins', name: 'Melins Fastigheter', site: 'https://melinsfastigheter.se', type: 'momentum', url: 'https://minasidor.melinsfastigheter.se/market/residential' },
  { id: 'ragnfast', name: 'Ragnarssons Fastigheter', site: 'https://ragnfast.se', type: 'momentum', url: 'https://minasidor.ragnfast.se/market/residential', multiCity: true },
  { id: 'soderberg', name: 'LG Söderberg Fastigheter', site: 'https://www.soderberg.se', type: 'momentum', url: 'https://minasidor.soderberg.se/market/residential' },

  // Privata – Realportal
  { id: 'husherren', name: 'Husherren', site: 'https://www.husherren.se', type: 'realportal', url: 'https://husherren.realportal.nu/common/portal.php?menuid=109&pageid=117' },
  { id: 'gortz', name: 'Görtz Fastigheter', site: 'https://gortzfastigheter.se', type: 'generic', url: 'https://gortzfastigheter.se/hyresledigt/' },
  { id: 'kornboden', name: 'Kornboden Fastigheter', site: 'https://www.kornbodenfastigheter.se', type: 'generic', url: 'https://www.kornbodenfastigheter.se/lediga-lgh-orebro', linkPattern: '/lediga-lgh-orebro/(?!category)[^/]+$', detail: true },
  { id: 'arbonova', name: 'Arbonova Fastigheter', site: 'https://arbonovafastigheter.se', type: 'generic', url: 'https://arbonovafastigheter.se/lediga-lagenheter/' },
  { id: 'abramssons', name: 'Abramssons Fastighetsförvaltning', site: 'https://www.abramssons.se', type: 'generic', url: 'https://www.abramssons.se/lediga-lagenheter/', linkPattern: '/lagenheter/[a-z0-9-]+/?$', detail: true },
  { id: 'sjoborgs', name: 'Sjöborgs Fastigheter', site: 'https://www.sjoborgsfastigheter.se', type: 'realportal', url: 'https://farao.realportal.nu/common/portal.php?menuid=109&pageid=117', multiCity: true },

  // Privata – egna webbplatser
  { id: 'alvarpettersson', name: 'Alvar Petterssons Fastigheter', site: 'https://www.alvarpetterssons.se', type: 'generic', url: 'https://www.alvarpetterssons.se/hyresledigt/' },
  { id: 'behrn', name: 'Behrn Fastigheter', site: 'https://behrn.se', type: 'generic', url: 'https://behrn.se/hyresledigt/', clickText: 'Bostad' },
  { id: 'aqv', name: 'Carlsson & Åqvist', site: 'https://aqv.se', type: 'generic', url: 'https://aqv.se/hyresledigt/', linkPattern: 'ledig lägenhet', detail: true },
  { id: 'egeryds', name: 'Egeryds Fastigheter', site: 'https://egerydsfastigheter.se', type: 'generic', url: 'https://annonser.egerydsfastigheter.se/', multiCity: true },
  { id: 'ivarssons', name: 'Ivarssons Fastigheter', site: 'https://ivarssons.com', type: 'generic', url: 'https://ivarssons.com/?category__=hyreslagenheter' },
  { id: 'jebygg', name: 'JE Bygg & Fastigheter', site: 'https://www.je-bygg.se', type: 'generic', url: 'https://www.je-bygg.se/lediga-lagenheter-i-orebro/', linkPattern: '\\d\\s*rok.*i örebro', detail: true },
  { id: 'jebygg-student', name: 'JE Bygg & Fastigheter', site: 'https://www.je-bygg.se', type: 'generic', url: 'https://www.je-bygg.se/lediga-studentlagenheter/', listingType: 'student' },
  { id: 'karaffen', name: 'Karaffen', site: 'https://karaffen.com', type: 'generic', url: 'https://karaffen.com/hyresledigt/', follow: '.fastigheter-item a[href*="/fastighet/"]' },
  { id: 'infrigore', name: 'In Frigore', site: 'https://infrigore.se', type: 'generic', url: 'https://infrigore.se/lediga-lagenheter-orebro/' },
  { id: 'opettersson', name: 'O Pettersson Fastigheter', site: 'https://opetterssonfast.se', type: 'generic', url: 'https://opetterssonfast.se/' },
  { id: 'opfastigheter', name: 'OP Fastigheter', site: 'https://www.opfastigheter.se', type: 'generic', url: 'https://www.opfastigheter.se/bostader/' },
  { id: 'pgj', name: 'PG Jönsson Fastigheter', site: 'https://www.pgj.se', type: 'generic', url: 'https://www.pgj.se/sok-bostad-p-plats/' },
  { id: 'hermansson', name: 'Systrarna Hermansson', site: 'https://www.hermanssonfast.se', type: 'generic', url: 'https://www.hermanssonfast.se/#lediga-objekt', clickText: 'Lediga lägenheter', multiCity: true },
  { id: 'stigsdotter', name: 'Stigsdotter Fastigheter', site: 'https://stigsdotter-fastigheter.se', type: 'generic', url: 'https://stigsdotter-fastigheter.se/ledigt/', multiCity: true },
  { id: 'sodermalmstornet', name: 'Södermalmstornet', site: 'https://sodermalmstornet.se', type: 'generic', url: 'https://sodermalmstornet.se/ledigt/', multiCity: true },
  { id: 'theol', name: 'Theol Fastigheter', site: 'https://theolfastigheter.se', type: 'generic', url: 'https://theolfastigheter.se/lediga-lagenheter-orebro/' },
  { id: 'topflat', name: 'Topflat', site: 'https://topflat.se', type: 'generic', url: 'https://topflat.se/', multiCity: true },
  { id: 'orhus', name: 'Örhus Fastigheter', site: 'https://orhus.se', type: 'generic', url: 'https://orhus.se/ledigt/' },
  { id: 'dealbator', name: 'Dealbator', site: 'https://dealbator.se', type: 'generic', url: 'https://dealbator.se/ledigt/' },
  { id: 'norrpalatset', name: 'Norrpalatset', site: 'https://norrpalatset.se', type: 'generic', url: 'https://norrpalatset.se/lediga-lagenheter' },
  { id: 'lansgarden', name: 'Länsgården Fastigheter', site: 'https://lansgarden.se', type: 'generic', url: 'https://nybostad.lansgarden.se/ledigt/lagenhet', multiCity: true },
  { id: 'svenskakyrkan', name: 'Svenska kyrkans bostäder', site: 'https://www.svenskakyrkan.se/orebro/bo', type: 'generic', url: 'https://bostad.svenskakyrkaniorebro.se/bostad' },

  // Stora/nationella värdar
  { id: 'heimstaden', name: 'Heimstaden', site: 'https://heimstaden.com/se/', type: 'generic', url: 'https://heimstaden.com/se/sok-lagenhet/?text=%C3%B6rebro&display_mode=picture', multiCity: true },
  { id: 'lundbergs', name: 'Lundbergs Fastigheter', site: 'https://www.lundbergsfastigheter.se', type: 'generic', url: 'https://www.lundbergsfastigheter.se/lediga-lagenheter/orebro', multiCity: true, urlMustMatch: '/orebro/', scroll: true },

  // =====================================================================================================
  // Linköping
  // =====================================================================================================
  { city: 'linkoping', id: 'stangastaden', name: 'Stångåstaden', site: 'https://www.stangastaden.se', type: 'generic', url: 'https://www.stangastaden.se/sokledigt/ledigabostader/', paginate: true },
  { city: 'linkoping', id: 'studentbostader-lkpg', name: 'Studentbostäder i Linköping', site: 'https://www.studentbostader.se', type: 'generic', url: 'https://www.studentbostader.se/soker-bostad/lediga-bostader/', paginate: true, listingType: 'student' },
  { city: 'linkoping', id: 'lbb', name: 'LBB Fastighets AB', site: 'https://lbb-fastighet.se', type: 'generic', url: 'https://lbb-fastighet.se/sok-ledigt/' },
  { city: 'linkoping', id: 'linghembostad', name: 'Linghem Bostad', site: 'https://linghembostad.se', type: 'generic', url: 'https://linghembostad.se/manstorps-angar/' },
  { city: 'linkoping', id: 'refastigheter', name: 'RE Fastigheter', site: 'https://www.re-fastigheter.se', type: 'generic', url: 'https://www.re-fastigheter.se/sok-bostad/intresseanmalan-bostad' },
  { city: 'linkoping', id: 'lindstrands', name: 'Lindstrands Bygg', site: 'https://lindstrandsbygg.se', type: 'generic', url: 'https://lindstrandsbygg.se/objekt/', linkPattern: 'ledig-lagenhet', detail: true },
  { city: 'linkoping', id: 'pionero', name: 'Pionero Fastigheter', site: 'https://www.pionero.se', type: 'realportal', url: 'https://pionero.realportal.nu/common/portal.php?menuid=109&pageid=117' },
  { city: 'linkoping', id: 'wagell', name: 'Wagell Förvaltning', site: 'https://wagellforvaltning.se', type: 'generic', url: 'https://wagellforvaltning.se/objektkategorier/bostader/', linkPattern: '/objekt/[a-z0-9-]+/?$', detail: true },
  { city: 'linkoping', id: 'vasaparken', name: 'Vasaparken Fastighets AB', site: 'https://www.vasaparken.se', type: 'generic', url: 'https://www.vasaparken.se/bostad', embedFrame: 'filesusr\\.com', scroll: true },
  { city: 'linkoping', id: 'fastgruppen', name: 'Fastgruppen', site: 'https://www.fastgruppen.se', type: 'generic', url: 'https://www.fastgruppen.se/', multiCity: true },
  { city: 'linkoping', id: 'willhem-lkpg', name: 'Willhem', site: 'https://www.willhem.se', type: 'generic', url: 'https://www.willhem.se/sok-bostad/Linkoping/', multiCity: true, scroll: true, loadMore: true },
  { city: 'linkoping', id: 'heimstaden-lkpg', name: 'Heimstaden', site: 'https://heimstaden.com/se/', type: 'generic', url: `https://heimstaden.com/se/sok-lagenhet/?text=${enc('linköping')}&display_mode=picture`, multiCity: true, scroll: true, loadMore: true },

  // =====================================================================================================
  // Jönköping
  // =====================================================================================================
  { city: 'jonkoping', id: 'vatterhem', name: 'Vätterhem', site: 'https://www.vatterhem.se', type: 'generic', url: 'https://www.vatterhem.se/lediga-objekt' },
  { city: 'jonkoping', id: 'jnbostader', name: 'JN Bostäder', site: 'https://www.jn-bostader.se', type: 'generic', url: 'https://www.jn-bostader.se/hyresledigt/' },
  { city: 'jonkoping', id: 'muro', name: 'Muro Fastigheter', site: 'https://muro.se', type: 'generic', url: 'https://muro.se/lediga-lagenheter/' },
  { city: 'jonkoping', id: 'junehem', name: 'Junehem', site: 'https://www.junehem.se', type: 'generic', url: 'https://www.junehem.se/ledigt/lagenhet', loadMore: true },
  { city: 'jonkoping', id: 'tosito', name: 'Tosito', site: 'https://tosito.se', type: 'generic', url: 'https://tosito.se/hyra-lagenhet-jonkoping/' },
  { city: 'jonkoping', id: 'brandtornet', name: 'Brandtornet', site: 'https://brandtornet.se', type: 'generic', url: 'https://brandtornet.se/lediga-objekt/' },
  { city: 'jonkoping', id: 'romans', name: 'Romans Fastigheter', site: 'https://romansfastigheter.se', type: 'generic', url: 'https://romansfastigheter.se/lagenheter/' },
  { city: 'jonkoping', id: 'kindbergs', name: 'Kindbergs Förvaltning', site: 'https://kindbergs.se', type: 'generic', url: 'https://kindbergs.se/ledigt/', linkPattern: '\\d\\s*rok', detail: true },
  { city: 'jonkoping', id: 'm2gruppen', name: 'M2 Gruppen', site: 'https://www.m2gruppen.se', type: 'generic', url: 'https://www.m2gruppen.se/bostadsfeed/', multiCity: true },
  { city: 'jonkoping', id: 'willhem-jkpg', name: 'Willhem', site: 'https://www.willhem.se', type: 'generic', url: 'https://www.willhem.se/sok-bostad/Jonkoping/', multiCity: true, scroll: true, loadMore: true },
  { city: 'jonkoping', id: 'heimstaden-jkpg', name: 'Heimstaden', site: 'https://heimstaden.com/se/', type: 'generic', url: `https://heimstaden.com/se/sok-lagenhet/?text=${enc('jönköping')}&display_mode=picture`, multiCity: true, scroll: true, loadMore: true },

  // =====================================================================================================
  // Västerås
  // =====================================================================================================
  { city: 'vasteras', id: 'mimer', name: 'Mimer', site: 'https://www.mimer.nu', type: 'generic', url: 'https://www.mimer.nu/sok-ledigt/lediga-lagenheter/', scroll: true, loadMore: true },
  { city: 'vasteras', id: 'aroseken', name: 'Aroseken', site: 'https://www.aroseken.se', type: 'momentum', url: 'https://minasidor.aroseken.se/market/residential' },
  { city: 'vasteras', id: 'kvarnvreten', name: 'Kvarnvreten', site: 'https://kvarnvreten.se', type: 'generic', url: 'https://kvarnvreten.se/lediga-lagenheter/' },
  { city: 'vasteras', id: 'malarblocket', name: 'Mälarblocket', site: 'https://malarblocket.se', type: 'generic', url: 'https://malarblocket.se/lediga-lagenheter/' },
  { city: 'vasteras', id: 'imperia', name: 'Imperia Fastigheter', site: 'https://imperiafastigheter.se', type: 'generic', url: 'https://imperiafastigheter.se/lediga-lagenheter/', multiCity: true },
  { city: 'vasteras', id: 'mellinger', name: 'Mellinger Fastigheter', site: 'https://www.mellingerfastigheter.se', type: 'generic', url: 'https://www.mellingerfastigheter.se/lediga-lagenheter' },
  { city: 'vasteras', id: 'derbo', name: 'Derbo Förvaltning', site: 'https://www.derbo.se', type: 'generic', url: 'https://www.derbo.se/lediga-lagenheter' },
  { city: 'vasteras', id: 'sofienas', name: 'Sofienäs Fastighet', site: 'https://sofienas.se', type: 'generic', url: 'https://sofienas.se/lediga-l%C3%A4genheter-1557553' },
  { city: 'vasteras', id: 'wallinbygg', name: 'Wallin Bygg', site: 'https://www.wallinbygg.se', type: 'generic', url: 'https://www.wallinbygg.se/?page_id=12' },
  { city: 'vasteras', id: 'willhem-vas', name: 'Willhem', site: 'https://www.willhem.se', type: 'generic', url: 'https://www.willhem.se/sok-bostad/Vasteras/', multiCity: true, scroll: true, loadMore: true },
  { city: 'vasteras', id: 'heimstaden-vas', name: 'Heimstaden', site: 'https://heimstaden.com/se/', type: 'generic', url: `https://heimstaden.com/se/sok-lagenhet/?text=${enc('västerås')}&display_mode=picture`, multiCity: true, scroll: true, loadMore: true },

  // =====================================================================================================
  // Karlstad
  // =====================================================================================================
  { city: '*', id: 'alber', name: 'Albèr Fastigheter', site: 'https://alber.se', type: 'momentum', url: 'https://minasidor.alber.se/market/residential' },
  { city: 'karlstad', id: 'kbab', name: 'Karlstads Bostads AB (KBAB)', site: 'https://kbab.se', type: 'momentum', url: 'https://minasidor.kbab.se/market/residential' },
  { city: 'karlstad', id: 'karlstadshus', name: 'Stiftelsen Karlstadshus', site: 'https://www.stiftelsen-karlstadshus.se', type: 'generic', url: 'https://www.stiftelsen-karlstadshus.se/ledigt/lagenhet', loadMore: true },
  { city: 'karlstad', id: 'campushills', name: 'Campus Hills', site: 'https://campushills.se', type: 'generic', url: 'https://campushills.se/lediga-lagenheter/' },
  { city: 'karlstad', id: 'erna', name: 'Erna Fastigheter', site: 'https://ernafastigheter.se', type: 'generic', url: 'https://ernafastigheter.se/sok-lagenhet/', multiCity: true },
  { city: 'karlstad', id: 'ciab', name: 'CIAB Fastigheter', site: 'https://www.ciabfastigheter.se', type: 'generic', url: 'https://www.ciabfastigheter.se/lediga-lagenheter/' },
  { city: 'karlstad', id: 'linstad', name: 'Linstad Fastighets AB', site: 'https://www.linstad.se', type: 'generic', url: 'https://www.linstad.se/se-ledigt/' },
  { city: 'karlstad', id: 'profilinvest', name: 'Profil Invest', site: 'https://www.profilinvest.nu', type: 'generic', url: 'https://www.profilinvest.nu/objekt.php', multiCity: true },
  { city: 'karlstad', id: 'wermlandsinvest', name: 'Wermlands Invest', site: 'https://wermlandsinvest.se', type: 'generic', url: 'https://wermlandsinvest.se/bostader/lediga-bostader/' },
  { city: 'karlstad', id: 'karlstadhusab', name: 'KarlstadHus', site: 'https://www.karlstadhus.se', type: 'generic', url: 'https://www.karlstadhus.se/lediga-lagenheter/' },
  { city: 'karlstad', id: 'capriga', name: 'Capriga Fastigheter', site: 'https://capriga.se', type: 'generic', url: 'https://capriga.se/lediga-lagenheter/' },
  { city: 'karlstad', id: 'pfabostad', name: 'PFA Bostad', site: 'https://pfabostad.se', type: 'generic', url: 'https://pfabostad.se/lediga-objekt/', multiCity: true },
  { city: 'karlstad', id: 'pramkanalen', name: 'Pråmkanalen Fastigheter', site: 'https://pramkanalen.se', type: 'generic', url: 'https://pramkanalen.se/lediga-objekt/' },
  { city: 'karlstad', id: 'stenbron', name: 'Stenbron Fastigheter', site: 'https://stenbron.se', type: 'generic', url: 'https://stenbron.se/lediga-objekt/' },
  { city: 'karlstad', id: 'rohm', name: 'Rohm & Co Förvaltning', site: 'https://www.rohmforvaltning.se', type: 'generic', url: 'https://www.rohmforvaltning.se/lediga-lagenheter' },
  { city: 'karlstad', id: 'almen21', name: 'Almen 21', site: 'https://almen21.se', type: 'generic', url: 'https://almen21.se/alla-lagenheter' },
  { city: 'karlstad', id: 'willhem-ksd', name: 'Willhem', site: 'https://www.willhem.se', type: 'generic', url: 'https://www.willhem.se/sok-bostad/Karlstad/', multiCity: true, scroll: true, loadMore: true },
  { city: 'karlstad', id: 'heimstaden-ksd', name: 'Heimstaden', site: 'https://heimstaden.com/se/', type: 'generic', url: `https://heimstaden.com/se/sok-lagenhet/?text=${enc('karlstad')}&display_mode=picture`, multiCity: true, scroll: true, loadMore: true },

  // =====================================================================================================
  // Göteborg
  // Framtidenkoncernens bolag förmedlar via Boplats, men visar sina egna lediga lägenheter på sina Mina sidor (dem läser vi, inte Boplats).
  // =====================================================================================================
  { city: 'goteborg', id: 'bostadsbolaget', name: 'Bostadsbolaget', site: 'https://www.bostadsbolaget.se', type: 'generic', url: 'https://minasidor.bostadsbolaget.se/sok-ledigt/ledigt-boplats/' },
  { city: 'goteborg', id: 'poseidon', name: 'Poseidon', site: 'https://poseidon.goteborg.se', type: 'generic', url: 'https://minasidor.poseidon.goteborg.se/sok-ledigt/lediga-lagenheter/' },
  { city: 'goteborg', id: 'sgs', name: 'SGS Studentbostäder', site: 'https://www.sgs.se', type: 'momentum', url: 'https://minasidor.sgs.se/market/residential' },
  { city: 'goteborg', id: 'wallenstam', name: 'Wallenstam', site: 'https://www.wallenstam.se', type: 'generic', url: 'https://www.wallenstam.se/lediga-bostader/', scroll: true, loadMore: true },
  { city: 'goteborg', id: 'robertdicksons', name: 'Robert Dicksons Stiftelse', site: 'https://robertdicksons.se', type: 'generic', url: 'https://robertdicksons.se/ledigt/lagenhet', loadMore: true },
  { city: 'goteborg', id: 'derome', name: 'Derome Bostad', site: 'https://www.deromebostad.se', type: 'generic', url: 'https://www.deromebostad.se/sok-bostad/projekt/utslagsplatsen', multiCity: true },
  { city: 'goteborg', id: 'amlovs', name: 'Amlövs Fastighetsförvaltning', site: 'https://amlovs.se', type: 'generic', url: 'https://amlovs.se/lediga-lagenheter/' },
  { city: 'goteborg', id: 'sigillet', name: 'Sigillet Fastighet', site: 'https://sigillet-fastighet.se', type: 'generic', url: 'https://sigillet-fastighet.se/for-vara-hyresgaster/lediga-lagenheter/' },
  { city: 'goteborg', id: 'berzelius', name: 'Berzelius Fastigheter', site: 'https://berzeliusfastigheter.se', type: 'generic', url: 'https://berzeliusfastigheter.se/lediga-bostader/' },
  { city: 'goteborg', id: 'brorjohansson', name: 'Bror Johansson & Co', site: 'https://www.brorjohansson.se', type: 'generic', url: 'https://www.brorjohansson.se/lediga-objekt' },
  { city: 'goteborg', id: 'tffastigheter', name: 'TF Fastigheter', site: 'https://tf-fastigheter.se', type: 'generic', url: 'https://tf-fastigheter.se/lediga-lagenheter-2/' },
  { city: 'goteborg', id: 'vastkupan', name: 'Västkupan Fastigheter', site: 'https://www.vastkupan.com', type: 'generic', url: 'https://www.vastkupan.com/lediga-lagenheter/' },
  { city: 'goteborg', id: 'byggnadsbolaget', name: 'Byggnadsbolaget', site: 'https://www.byggnadsbolaget.com', type: 'generic', url: 'https://www.byggnadsbolaget.com/hyra-lagenhet/' },
  { city: 'goteborg', id: 'vattersnas', name: 'Vättersnäs Förvaltning', site: 'https://vattersnas.se', type: 'generic', url: 'https://vattersnas.se/lediga-lagenheter/lagenheter-i-goteborg/' },
  { city: 'goteborg', id: 'visionsgruppen', name: 'Visionsgruppen', site: 'https://www.visionsgruppen.se', type: 'generic', url: 'https://www.visionsgruppen.se/lagenheter/lediga-lagenheter-i-goteborg/' },
  { city: 'goteborg', id: 'willhem-gbg', name: 'Willhem', site: 'https://www.willhem.se', type: 'generic', url: 'https://www.willhem.se/sok-bostad/Goteborg/', multiCity: true, scroll: true, loadMore: true },
  { city: 'goteborg', id: 'heimstaden-gbg', name: 'Heimstaden', site: 'https://heimstaden.com/se/', type: 'generic', url: `https://heimstaden.com/se/sok-lagenhet/?text=${enc('göteborg')}&display_mode=picture`, multiCity: true, scroll: true, loadMore: true },

  // =====================================================================================================
  // Hyresvärdar med flera orter på samma sida: varje annons placeras i den stad den nämner.
  // =====================================================================================================
  { city: '*', id: 'trollangen', name: 'Trollängen Bostad', site: 'https://www.trollangen.se', type: 'generic', url: 'https://www.trollangen.se/vara-bostader/' },
  { city: '*', id: 'balder', name: 'Balder', site: 'https://www.balder.se', type: 'generic', url: 'https://www.balder.se/lediga-lagenheter', paginate: true },
  { city: '*', id: 'victoriahem', name: 'Victoriahem', site: 'https://www.victoriahem.se', type: 'generic', url: 'https://www.victoriahem.se/sok-ledigt/ledigt-just-nu/?sType=1', loadMore: '^\\s*Visa fler\\s*$' },
  { city: '*', id: 'rikshem', name: 'Rikshem', site: 'https://www.rikshem.se', type: 'generic', url: 'https://minasidor.rikshem.se/ledigt/lagenhet', loadMore: true },
  { city: '*', id: 'riksbyggen', name: 'Riksbyggen', site: 'https://www.riksbyggen.se', type: 'generic', url: 'https://www.riksbyggen.se/bostad/?choice=rent', paginate: true },
  { city: '*', id: 'kfastigheter', name: 'K-Fastigheter', site: 'https://www.k-fastigheter.se', type: 'generic', url: 'https://www.k-fastigheter.se/lediga-lagenheter/', scroll: true, loadMore: true },
  { city: 'vasteras', id: 'bostadvasteras', name: 'Bostad Västerås', site: 'https://www.bostadvasteras.se', type: 'generic', url: 'https://minasidor.bostadvasteras.se/ledigt/lagenhet', loadMore: true, multiCity: true },
  { city: '*', id: 'bostjarnan', name: 'Bostjärnan', site: 'https://www.bostjarnan.se', type: 'generic', url: 'https://minasidor.bostjarnan.se/ledigt/lagenhet', loadMore: true },
  { city: '*', id: 'cafastigheter', name: 'CA Fastigheter', site: 'https://cafastigheter.se', type: 'generic', url: 'https://minasidor.cafastigheter.se/ledigt/lagenhet', loadMore: true },
  { city: '*', id: 'nivika', name: 'Nivika', site: 'https://nivika.se', type: 'generic', url: 'https://minasidor.nivika.se/ledigt/lagenhet', loadMore: true },
  { city: '*', id: 'lffastighet', name: 'Länsförsäkringar Fastigheter', site: 'https://www.lffastighet.se', type: 'generic', url: 'https://www.lffastighet.se/ledigt/lagenhet', loadMore: true },
  { city: 'goteborg', id: 'kjellberg', name: 'Ivar Kjellberg Fastigheter', site: 'https://www.kjellberg.se', type: 'generic', url: 'https://bostad.kjellberg.se/ledigt/lagenhet', loadMore: true, cityStrict: true },
  { city: '*', id: 'hokerum', name: 'Hökerum Fastigheter', site: 'https://www.hokerumfastigheter.se', type: 'generic', url: 'https://www.hokerumfastigheter.se/hyr-lagenhet' },
  { city: '*', id: 'bygginvest', name: 'Jönköpings Bygginvest', site: 'https://bygginvest.eu', type: 'generic', url: 'https://bostad.bygginvest.eu/', loadMore: true },
  { city: '*', id: 'svenskahus', name: 'Svenska Hus', site: 'https://www.svenskahus.se', type: 'generic', url: 'https://www.svenskahus.se/bostader/lediga-bostader', scroll: true, loadMore: true },
  { city: '*', id: 'lansa', name: 'Lansa Fastigheter', site: 'https://www.lansa.se', type: 'generic', url: 'https://www.lansa.se/lediga-lagenheter/', scroll: true, loadMore: true },
  { city: '*', id: 'mannersons', name: 'Mannersons Fastigheter', site: 'https://mannersons.se', type: 'generic', url: 'https://mannersons.se/lediga-lagenheter/' },
  { city: '*', id: 'ikano', name: 'Ikano Bostad', site: 'https://www.ikanobostad.se', type: 'generic', url: 'https://www.ikanobostad.se/hyra-bostad/', scroll: true, loadMore: true },
  { city: '*', id: 'sbsstudent', name: 'SBS Studentbostäder', site: 'https://sbsstudent.se', type: 'generic', url: 'https://sbsstudent.se/lediga-bostader/', listingType: 'student', scroll: true, loadMore: true },
  { city: '*', id: 'k2a', name: 'K2A', site: 'https://k2a.se', type: 'generic', url: 'https://minasidor.k2a.se/ledigt/lagenhet', clickText: 'Hyresbostad', loadMore: true },
  { city: '*', id: 'akka', name: 'Akka Egendom', site: 'https://www.akkaegendom.se', type: 'generic', url: 'https://www.akkaegendom.se/ledigt', scroll: true },
  { city: '*', id: 'hemvist', name: 'Hemvist Förvaltning', site: 'https://www.hemvistforvaltning.se', type: 'generic', url: 'https://bostad.hemvistforvaltning.se/', loadMore: true },
  { city: '*', id: 'vshus', name: 'VS Hus', site: 'https://www.vs-hus.se', type: 'generic', url: 'https://www.vs-hus.se/ledigt/lagenhet', loadMore: true },
  { city: '*', id: 'fortinova', name: 'Fortinova', site: 'https://www.fortinova.se', type: 'generic', url: 'https://www.fortinova.se/lediga-lagenheter/', scroll: true, loadMore: true },
  { city: '*', id: 'vasterstaden', name: 'Västerstaden', site: 'https://www.vasterstaden.se', type: 'generic', url: 'https://www.vasterstaden.se/bostader/', scroll: true },
  { city: '*', id: 'ffastighet', name: 'FF Fastighetsservice', site: 'https://ff-fastighetsservice.se', type: 'generic', url: 'https://ff-fastighetsservice.se/tjanster/ledigalagenheter/' },
  // Botrygg och Lundbergs har egna Örebrokällor ovan; här tas övriga städer.
  { city: '*', id: 'botrygg-ovriga', name: 'Botrygg', site: 'https://www.botrygg.se', type: 'momentum', url: 'https://kundsidor.botrygg.se/market/residential', skipCities: ['orebro'] },
  { city: '*', id: 'lundbergs-ovriga', name: 'Lundbergs Fastigheter', site: 'https://www.lundbergsfastigheter.se', type: 'generic', url: 'https://www.lundbergsfastigheter.se/lediga-lagenheter', scroll: true, skipCities: ['orebro'] },

  // Marknadsplats som många värdar (Lansa, K2A, Stigsdotter m.fl.) annonserar på
  // HomeQ pausad 2026-12-17: deras användarvillkor förbjuder skrapning för söktjänster (katalogskydd).
  // HomeQ-värdar i Örebro (dec 2026): Lansa, Fastiella, Slättö, Riksbyggen, K2A, Sveafastigheter, Willhem, Akka, HSB, Boet m.fl.
  // Willhem visar ingen Örebro på egen sajt; K2A visar bara projektet Glidplanet (inga enskilda lägenheter).
  // { id: 'homeq', name: 'HomeQ', site: 'https://www.homeq.se', type: 'generic', url: 'https://www.homeq.se/search?selectedShapes=municipality.1880', marketplace: true, nextButton: 'button:has-text("arrow_forward_ios")' },
];
