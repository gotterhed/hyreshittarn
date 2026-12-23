// Fylls i när Supabase-projektet finns (se SETUP.md). Värdena här är publika och får ligga på sajten.
window.HH_CONFIG = {
  supabaseUrl: 'https://pspodizkefqrdodzqghp.supabase.co',
  supabaseAnonKey: '',  // fylls i automatiskt från GitHub-variabeln SUPABASE_ANON_KEY vid publicering
  turnstileSiteKey: '',  // Cloudflare Turnstile (captcha), från GitHub-variabeln TURNSTILE_SITE_KEY. Tom = ingen captcha.
  // Visas i integritetspolicyn
  controller: '',                   // personuppgiftsansvarig (ditt namn eller företagsnamn)
  contactEmail: '',                 // t.ex. kontakt@lagenhetsradarn.se
};
