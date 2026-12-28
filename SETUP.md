# Slå på inloggning och bevakningsmejl

> **Låst sajt:** annonserna ligger i Supabase-tabellen `feed` (RLS: bara inloggade får läsa). Skrapan laddar upp med service role (`scraper/publish.js`). HTTPS är påtvingat i Settings → Pages.

> **Status 2026-12-17: uppsatt.** Domän `lagenhetsradarn.se` (köpt hos Loopia, DNS hos Cloudflare gratis),
> Supabase-projekt `pspodizkefqrdodzqghp` (Stockholm), Resend-domän i EU. GitHub: secrets `RESEND_API_KEY`,
> `SUPABASE_SERVICE_ROLE_KEY`, variabel `SUPABASE_ANON_KEY`. Pages: källa GitHub Actions, egen domän.
> DNS-poster hos Cloudflare: 4 × A till 185.199.108–111.153 och `www` CNAME `gotterhed.github.io`, alla med proxy av
> (”DNS only”), samt Resends `resend._domainkey` (TXT), `send` och `rsend` (CNAME) och `_dmarc` (TXT).
> Guiden nedan beskriver hur det gjordes, om något behöver göras om.

Allt är redan byggt. Det som saknas är konton och nycklar, och de skapar du själv. Räkna med ungefär 30 minuter.
Sajten ligger kvar på GitHub Pages och behöver ingen annan server.

## 0. Domän (rekommenderas)

Resend skickar bara mejl till andra mottagare än dig själv när avsändardomänen är verifierad.
Köp en domän, till exempel `hyreshittan.se`, hos Loopia, One.com eller Namecheap för runt 100–150 kr om året.
Peka den gärna mot GitHub Pages också. Det görs under Settings → Pages → Custom domain.

## 1. Supabase (inloggning + databas)

1. Skapa ett gratiskonto på https://supabase.com och välj **New project**. Välj region **Stockholm (eu-north-1)**.
2. Öppna **SQL Editor → New query**, klistra in hela `supabase/schema.sql` och tryck **Run**. Gör sedan samma sak med `admin.sql`, `hardening.sql` och `subscriptions.sql`, i den ordningen.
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
3. Var 15:e minut hämtar GitHub Actions nya annonser. Därefter jämför `scraper/notify.js` de nya annonserna med alla aktiva bevakningar från konton med betalplan och mejlar träffarna via Resend. Samma annons mejlas aldrig två gånger.
4. Varje mejl har en länk för att avsluta bevakningen. Under **Mina bevakningar** på sajten kan man också pausa, visa eller ta bort bevakningar.

## Gatubilder från Mapillary

Annonskorten visar en gatubild av huset från [Mapillary](https://www.mapillary.com), där bilderna har öppen licens (CC BY-SA 4.0). Hyresvärdens bilder och Google används aldrig. `scraper/streetview.js` letar upp en bild tagen 8–45 meter från adressen där kameran pekar mot huset och där Mapillarys bildanalys hittar en byggnad som fyller minst 15 % av bilden och 35 % av mittfältet. Bilder som bara visar träd, gata eller parkering sorteras bort. Den laddas ner och läggs den på sajten under `streetview/`. Varje bild visar fotografens namn, Mapillary och licensen, med länk till originalet. Där ingen bild finns visas ikonen som förut.

1. Logga in på https://www.mapillary.com/dashboard/developers och tryck **Register application** (namn t.ex. Lägenhetsradarn, inga särskilda behörigheter behövs).
2. Kopiera **Client Token** (börjar med `MLY|`).
3. Lägg den som secret `MAPILLARY_TOKEN` i GitHub (Settings → Secrets and variables → Actions).

Utan token körs allt som vanligt, bara utan nya bilder.

## Google Street View (reserv)

Där Mapillary saknar en bild som visar huset visar korten en bild från Google Street View Static API. Googles villkor gör att bilden inte får sparas hos oss. Den hämtas direkt från Google i besökarens webbläsare och visas bara på korten, aldrig i kartvyn. Google väljer närmaste panorama inom 50 meter och riktar kameran mot adressen. Finns inget panorama visas ikonen.

1. Skapa ett projekt i Google Cloud Console, lägg in ett betalkort och aktivera **Street View Static API**.
2. Skapa en API-nyckel. Begränsa den till webbplatserna `https://lagenhetsradarn.se/*` och `https://www.lagenhetsradarn.se/*` och till API:t Street View Static API.
3. Sätt ett tak under **APIs & Services → Street View Static API → Quotas**: *Requests per day* = 330. Då stannar det inom de 10 000 gratisbilderna i månaden. Lägg gärna också en budgetvarning på 1 USD under Billing.
4. Lägg nyckeln som GitHub-*variabel* (inte secret) `GOOGLE_MAPS_KEY`. Den hamnar i `config.js` och är publik, vilket är meningen med en webbläsarnyckel.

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
