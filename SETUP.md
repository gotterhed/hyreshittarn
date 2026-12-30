# Slå på inloggning och bevakningsmejl

> **Låst sajt:** annonserna ligger i Supabase-tabellen `feed` (RLS: bara inloggade får läsa). Skrapan laddar upp med service role (`scraper/publish.js`). HTTPS är påtvingat i Settings → Pages.

> **Status 2026-12-17: uppsatt.** Domän `lagenhetsradarn.se` (köpt hos Loopia, DNS hos Cloudflare gratis),
> Supabase-projekt `pspodizkefqrdodzqghp` (Stockholm), Resend-domän i EU. GitHub: secrets `RESEND_API_KEY`,
> `SUPABASE_SERVICE_ROLE_KEY`, variabel `SUPABASE_ANON_KEY`. Pages: källa GitHub Actions, egen domän.
> DNS-poster hos Cloudflare: 4 × A till 185.199.108–111.153 och `www` CNAME `gotterhed.github.io`, alla med proxy av
> (”DNS only”), samt Resends `resend._domainkey` (TXT), `send` och `rsend` (CNAME) och `_dmarc` (TXT).
> Guiden nedan beskriver hur det gjordes, om något behöver göras om.

## Hosting: flytt från GitHub Pages till Cloudflare

GitHub Pages får inte användas för att driva en verksamhet eller ta betalt, så sajten flyttas till Cloudflare Workers
(statiska filer, gratis utan tak på antal besök). Skrapningen körs kvar i GitHub Actions tills vidare.
Varje körning publicerar till båda ställena tills flytten är klar. Cloudflares gräns för antal byggen
gäller inte, eftersom filerna laddas upp färdiga med `wrangler deploy`.

1. **Nyckel:** Cloudflare → Manage Account → Account API Tokens → Create Token → mallen *Edit Cloudflare Workers*.
   Begränsa den till det egna kontot och zonen `lagenhetsradarn.se`.
2. **GitHub-hemligheter** (Settings → Secrets and variables → Actions): `CLOUDFLARE_API_TOKEN` och `CLOUDFLARE_ACCOUNT_ID`.
3. Kör workflowen. Kontrollera sajten på `lagenhetsradarn.<konto>.workers.dev` (inloggning går inte att testa där,
   Turnstile släpper bara igenom `lagenhetsradarn.se`).
4. Kontrollera i Cloudflare för `lagenhetsradarn.se`:
   - SSL/TLS → Edge Certificates: *Universal SSL* är aktivt för domänen och `*.lagenhetsradarn.se`.
   - Scrape Shield: stäng av *Email Address Obfuscation* (den lägger in ett skript som sajtens CSP blockerar).
   - Rules → Redirect Rules: mallen *Redirect from WWW to root*.
5. **Byt:** DNS → slå på proxy (orange moln) för de fyra A-posterna och `www`. Rör inte Resend- eller MX-posterna.
6. Testa startsidan, inloggning, `/admin`, `/priser` och `www`.

**Backa:** slå av proxyn (grått moln) på samma poster, så svarar GitHub Pages igen.
När allt fungerat några dagar: ta bort `deploy`-jobbet, stäng av Pages och ta bort GitHub ur raden om drift i `site/integritet.html`.

---

Allt är redan byggt. Det som saknas är konton och nycklar, och de skapar du själv. Räkna med ungefär 30 minuter.


## 0. Domän (rekommenderas)

Resend skickar bara mejl till andra mottagare än dig själv när avsändardomänen är verifierad.
Köp en domän, till exempel `hyreshittan.se`, hos Loopia, One.com eller Namecheap för runt 100–150 kr om året.

## 1. Supabase (inloggning + databas)

1. Skapa ett gratiskonto på https://supabase.com och välj **New project**. Välj region **Stockholm (eu-north-1)**.
2. Öppna **SQL Editor → New query**, klistra in hela `supabase/schema.sql` och tryck **Run**. Gör sedan samma sak med `admin.sql`, `hardening.sql`, `subscriptions.sql` och `security2.sql`, i den ordningen.
3. Gå till **Authentication → Sign In / Providers → Email**: låt *Enable Email provider* och *Confirm email* vara på, sätt *Minimum password length* till **10**.
4. Gå till **Authentication → URL Configuration**.
   - **Site URL:** sajtens adress, t.ex. `https://gotterhed.github.io/hyreshittarn/` (eller din domän).
   - **Redirect URLs:** lägg till samma adress.
5. Gå till **Authentication → Emails → SMTP Settings** och slå på **Custom SMTP** med Resend.
   Uppgifterna finns i steg 2. Supabase egen mejl klarar bara några få inloggningsmejl i timmen.
   - Host `smtp.resend.com`, port `465`, user `resend`, password = din Resend API-nyckel.
   - Sender: `Lägenhetsradarn <noreply@din-domän.se>`.
6. Gå till **Project Settings → API**. Där finns tre värden du behöver:
   - **Project URL**
   - **anon public** key (publik, får ligga på sajten)
   - **service_role** key (**hemlig!** Den ska bara läggas som GitHub-hemlighet)

## 2. Resend (mejlutskick)

1. Skapa ett konto på https://resend.com.
2. Välj **Domains → Add domain**, lägg till din domän och lägg in DNS-posterna hos domänleverantören. Vänta tills domänen är verifierad.
3. Välj **API Keys → Create API key** med behörigheten "Sending access".

## 3. Lägg in nycklarna

**På sajten.** Redigera `site/config.js` i GitHub direkt i webbläsaren:

```js
window.HH_CONFIG = {
  supabaseUrl: 'https://xxxx.supabase.co',
  supabaseAnonKey: 'eyJ...anon-nyckeln...',
};
```

**I GitHub.** Gå till repot → Settings → Secrets and variables → Actions.

| Typ | Namn | Värde |
|---|---|---|
| Secret | `SUPABASE_URL` | Project URL |
| Secret | `SUPABASE_SERVICE_ROLE_KEY` | service_role-nyckeln |
| Secret | `RESEND_API_KEY` | Resend-nyckeln |
| Variable | `MAIL_FROM` | `Lägenhetsradarn <notiser@din-domän.se>` |
| Variable | `SITE_URL` | sajtens adress, t.ex. `https://hyreshittan.se` |

## Så fungerar det

1. En besökare trycker **Logga in → Skapa konto**, anger mejl och lösenord (minst 10 tecken), godkänner integritetspolicyn och bekräftar via ett mejl. Glömt lösenord och Radera konto finns inbyggt.
2. Besökaren ställer in sina filter och trycker **🔔 Bevaka sökningen**. Filtren sparas i Supabase. Kräver betalplan (tabellen `subscriptions`, se `supabase/subscriptions.sql`); då är antalet fritt. Gratiskonton kan inte bevaka.
3. Varje timme mellan 08 och 18 (svensk tid) hämtar GitHub Actions nya annonser. Därefter jämför `scraper/notify.js` de nya annonserna med alla aktiva bevakningar från konton med betalplan och mejlar träffarna via Resend. Samma annons mejlas aldrig två gånger.
4. Varje mejl har en länk för att avsluta bevakningen. Under **Mina bevakningar** på sajten kan man också pausa, visa eller ta bort bevakningar.

## Gatubilder från Mapillary

Annonser utan egen bild visar en gatubild av huset från [Mapillary](https://www.mapillary.com), där bilderna har öppen licens (CC BY-SA 4.0). Hyresvärdens bilder och Google används aldrig. `scraper/streetview.js` letar upp en bild tagen 8–45 meter från adressen där kameran pekar mot huset och där Mapillarys bildanalys hittar en byggnad som fyller minst 15 % av bilden och 35 % av mittfältet. Bilder som bara visar träd, gata eller parkering sorteras bort. Den laddas ner och läggs den på sajten under `streetview/`. Varje bild visar fotografens namn, Mapillary och licensen, med länk till originalet. Där ingen bild finns visas ikonen som förut.

1. Logga in på https://www.mapillary.com/dashboard/developers och tryck **Register application** (namn t.ex. Lägenhetsradarn, inga särskilda behörigheter behövs).
2. Kopiera **Client Token** (börjar med `MLY|`).
3. Lägg den som secret `MAPILLARY_TOKEN` i GitHub (Settings → Secrets and variables → Actions).

Utan token körs allt som vanligt, bara utan nya bilder.

## Hyresvärdarnas annonsbilder

Korten visar i första hand hyresvärdens egen annonsbild. Skrapan sparar bara bildens adress (från annonskortet eller sidans `og:image`). Bilden visas direkt från hyresvärdens server och kopieras aldrig till oss. Det följer EU-domstolens praxis om länkning (Svensson C-466/12, BestWater C-348/13): att visa ett fritt tillgängligt verk från källan är ingen ny överföring till allmänheten. Det gäller dock inte om man kringgår tekniska skydd (VG Bild-Kunst C-392/19). Därför skickas webbläsarens vanliga referrer, och blockerar en hyresvärd inbäddning visas ikonen i stället. Vill en hyresvärd inte ha med sina bilder sätter man `noImages: true` på källan i `sources.js`. Samma bild på fler än två annonser från samma källa räknas som logga eller standardbild och visas inte.

## Integritet (GDPR)

`site/integritet.html` är integritetspolicyn. Fyll i `controller` (ditt namn eller företag) och `contactEmail` i `site/config.js` så visas de i policyn. Samtycke loggas med version och tidpunkt på kontot, konton kan raderas av användaren själv och inaktiva konton raderas efter 24 månader.

## Kostnad

Allt ryms i gratisnivåerna vid normal användning:

- **Supabase:** 50 000 användare.
- **Resend:** 3 000 mejl i månaden och 100 om dagen. Vid fler mejl kostar Resend cirka 20 USD i månaden.
- **GitHub:** gratis när repot är publikt.

Domänen är den enda fasta kostnaden.

## Pushnotiser (nästa steg)

Webbpush i mobilen kan byggas på samma grund: en service worker på sajten, en `push_subscriptions`-tabell och utskick från `notify.js`.
På iPhone fungerar webbpush bara om man först lagt sajten på hemskärmen.
