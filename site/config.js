// Fylls i när Supabase-projektet finns (se SETUP.md). Värdena här är publika och får ligga på sajten.
window.HH_CONFIG = {
  supabaseUrl: 'https://pspodizkefqrdodzqghp.supabase.co',
  supabaseAnonKey: '',  // fylls i automatiskt från GitHub-variabeln SUPABASE_ANON_KEY vid publicering
  turnstileSiteKey: '0x4AAAAAAHFQQL5gKK_MbyHX',  // Cloudflare Turnstile (captcha), publik nyckel. GitHub-variabeln TURNSTILE_SITE_KEY ersätter den om den finns. Tom = ingen captcha.
  googleMapsKey: '',  // Google Street View Static API (webbläsarnyckel, låst till lagenhetsradarn.se). Fylls i från GitHub-variabeln GOOGLE_MAPS_KEY. Tom = bara Mapillary.
  // Visas i integritetspolicyn
  controller: '',                   // personuppgiftsansvarig (ditt namn eller företagsnamn)
  contactEmail: '',                 // t.ex. kontakt@lagenhetsradarn.se
};
