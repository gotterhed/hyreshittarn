# Lägenhetsradarn 📡🏠

Alla lediga hyresrätter i Örebro, Linköping, Göteborg, Jönköping, Västerås, Karlstad, Växjö, Norrköping, Borås och Halmstad på ett ställe.
Lägenhetsradarn läser av de kommunala bostadsbolagen och städernas privata hyresvärdar löpande och visar annonserna i en enkel, filtrerbar portal med direktlänkar
till hyresvärdens egen intresseanmälan.

## Så funkar det

```
GitHub Actions (varje timme 08–18 svensk tid)
  └─ scraper/run.js  ── Playwright öppnar varje källa i sources.js
       ├─ momentum    ÖBO, Asplunds, FinFast, Botrygg, Melins, Ragnarssons, Söderberg
       ├─ realportal  Husherren, Sjöborgs
       └─ generic     övriga hyresvärdars egna sidor + HomeQ
     → parse.js tolkar rum, kvm, hyra, inflytt, adress
     → geo.js geokodar adressen (OpenStreetMap) och räknar ut område (Centrum/Norr/Söder/Väster/Öster)
     → site/data/listings.json
  └─ webbappen i site/ publiceras på Cloudflare Workers (och GitHub Pages tills flytten är klar, se SETUP.md)
```

Webbappen (`site/`) är ren HTML/CSS/JS utan byggsteg. Den laddar `data/listings.json` och filtrerar i webbläsaren.

Inloggning och bevakningsmejl (Supabase + Resend) slås på enligt [SETUP.md](SETUP.md).

## Städer

Orterna definieras i `site/cities.js` (delas av sajten och skrapan). Varje källa i `sources.js` har `city`;
`city: '*'` betyder att hyresvärden visar flera orter på samma sida och att varje annons placeras i den
stad den nämner. Örebros stadsdelar kommer från ÖBO:s karta, övriga städers från OpenStreetMap.

För att hitta en ny stads hyresvärdar: lägg startsidor i `scraper/discover/candidates.js` och skriv
`discover` i `scraper/dev-test.txt` (eller `run <källid ...>` för att provköra källor). Workflowen
"Testa källor" körs då på `claude/*`-grenar och skriver resultatet i loggen utan att publicera något.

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
