// Every landlord / portal that Lägenhetsradarn reads.
// type:
//   momentum   – Momentum "Mina sidor" market (Angular app, paginated mat-cards)
//   realportal – Realportal "lediga objekt" pages
//   generic    – any page; cards are detected by extract.js
// Generic options:
//   cardSelector – CSS selector for cards (skips auto-detection)
//   linkPattern  – regex for listing links when the list only shows titles
//   follow       – CSS selector for links to sub pages (e.g. one page per property) that hold the cards
//   clickText    – text of a button/link to click before extracting (tabs, "visa lediga")
//   detail       – open each new listing's own page to fill in missing fields (cached between runs)
//   multiCity    – landlord also has homes outside Örebro; keep only Örebro kommun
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

  // Marknadsplats som många värdar (Lansa, K2A, Stigsdotter m.fl.) annonserar på
  // HomeQ pausad 2026-12-17: deras användarvillkor förbjuder skrapning för söktjänster (katalogskydd).
  // HomeQ-värdar i Örebro (dec 2026): Lansa, Fastiella, Slättö, Riksbyggen, K2A, Sveafastigheter, Willhem, Akka, HSB, Boet m.fl.
  // Willhem visar ingen Örebro på egen sajt; K2A visar bara projektet Glidplanet (inga enskilda lägenheter).
  // { id: 'homeq', name: 'HomeQ', site: 'https://www.homeq.se', type: 'generic', url: 'https://www.homeq.se/search?selectedShapes=municipality.1880', marketplace: true, nextButton: 'button:has-text("arrow_forward_ios")' },
];
