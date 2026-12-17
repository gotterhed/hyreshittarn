# Lägenhetsradarn 📡🏠

Alla lediga hyresrätter i Örebro på ett ställe. Lägenhetsradarn läser av ÖBO och stadens privata
hyresvärdar var 15:e minut och visar annonserna i en enkel, filtrerbar portal med direktlänkar
till hyresvärdens egen intresseanmälan.

## Så funkar det

```
GitHub Actions (var 15:e min)
  └─ scraper/run.js  ── Playwright öppnar varje källa i sources.js
       ├─ momentum    ÖBO, Asplunds, FinFast, Botrygg, Melins, Ragnarssons, Söderberg
       ├─ realportal  Husherren, Sjöborgs
       └─ generic     övriga hyresvärdars egna sidor + HomeQ
     → parse.js tolkar rum, kvm, hyra, inflytt, adress
     → geo.js geokodar adressen (OpenStreetMap) och räknar ut område (Centrum/Norr/Söder/Väster/Öster)
     → site/data/listings.json
  └─ publiceras med GitHub Pages tillsammans med webbappen i site/
```

Webbappen (`site/`) är ren HTML/CSS/JS utan byggsteg. Den laddar `data/listings.json` och filtrerar i webbläsaren.

Inloggning och bevakningsmejl (Supabase + Resend) slås på enligt [SETUP.md](SETUP.md).

## Lägga till en hyresvärd

Lägg till en rad i `scraper/sources.js`. För de flesta sidor räcker `type: 'generic'` och en `url`;
annonserna hittas automatiskt. Testa med:

```bash
cd scraper && npm install && npx playwright install chromium
node run.js <id>        # kör bara den källan
npm test                # testar tolkningen av annonstexter
```

## Köra lokalt

```bash
cd scraper && node run.js         # hämtar allt till site/data/
cd ../site && python3 -m http.server 8000
```

## Lägga till fler städer

Källorna och områdesindelningen (`scraper/areas.js`) är skrivna för Örebro. En ny stad blir en egen
källista + områdesfil, och `city` i datat styr vilken stad appen visar.
