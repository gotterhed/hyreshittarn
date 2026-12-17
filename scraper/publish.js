// Laddar upp senaste annonserna till Supabase-tabellen feed (rad 1), där bara inloggade kan läsa dem.
// Kräver SUPABASE_URL och SUPABASE_SERVICE_ROLE_KEY. Läser site/data/listings.json och sources.json.
const fs = require('fs');
const path = require('path');

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const DATA = path.join(__dirname, '..', 'site', 'data');

(async () => {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) { console.error('SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY saknas'); process.exit(1); }
  const listings = JSON.parse(fs.readFileSync(path.join(DATA, 'listings.json'), 'utf8'));
  let sources = [];
  try { sources = JSON.parse(fs.readFileSync(path.join(DATA, 'sources.json'), 'utf8')).sources || []; } catch {}
  const data = { ...listings, sources };
  const res = await fetch(`${SUPABASE_URL}/rest/v1/feed?on_conflict=id`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({ id: 1, data, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) { console.error(`Uppladdning misslyckades: ${res.status} ${await res.text()}`); process.exit(1); }
  console.log(`Publicerade ${(listings.listings || []).length} annonser till Supabase.`);
})();
