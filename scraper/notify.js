#!/usr/bin/env node
// Mejlar nya träffar till alla aktiva bevakningar. Körs efter run.js i GitHub Actions.
// Kräver miljövariablerna SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, MAIL_FROM och SITE_URL.
const fs = require('fs');
const path = require('path');
const { matches, describe } = require('../site/filter.js');

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, MAIL_FROM, SITE_URL, REPLY_TO } = process.env;
const DATA = path.join(__dirname, '..', 'site', 'data');
const MAX_PER_MAIL = 12;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n == null ? '–' : n.toLocaleString('sv-SE');

async function db(pathAndQuery, opts = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    ...opts,
    headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal', ...(opts.headers || {}) },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return res.status === 204 || opts.method ? null : res.json();
}

function mailHtml(search, hits) {
  const site = SITE_URL.replace(/\/$/, '');
  const rows = hits.slice(0, MAX_PER_MAIL).map(l => `
    <tr><td style="padding:14px 0;border-top:1px solid #eee">
      <div style="font:800 20px Arial,sans-serif;color:#1a1530">${l.rent ? fmt(l.rent) + ' kr/mån' : 'Hyra: se annonsen'}</div>
      <div style="font:700 16px Arial,sans-serif;color:#1a1530;margin-top:2px">${esc(l.address)}</div>
      <div style="font:14px Arial,sans-serif;color:#6d6880;margin-top:2px">${[l.district || l.zone, l.rooms != null && l.rooms + ' rum', l.size != null && l.size + ' m²', l.availableFrom && 'Inflytt ' + l.availableFrom].filter(Boolean).map(esc).join(' · ')}</div>
      <div style="font:14px Arial,sans-serif;color:#6d6880;margin-top:2px">${esc(l.landlord)}</div>
      <a href="${esc(l.url)}" style="display:inline-block;margin-top:8px;padding:9px 14px;border-radius:10px;background:#7b5cff;color:#fff;font:700 14px Arial,sans-serif;text-decoration:none">Gör intresseanmälan →</a>
    </td></tr>`).join('');
  const more = hits.length > MAX_PER_MAIL ? `<p style="font:14px Arial,sans-serif">…och ${hits.length - MAX_PER_MAIL} till på <a href="${site}/">Lägenhetsradarn</a>.</p>` : '';
  return `<!doctype html><html><body style="margin:0;background:#f7f4ef">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
  <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:18px;padding:24px">
    <tr><td style="font:800 26px Arial,sans-serif;color:#1a1530">Lägenhets<span style="color:#ff3d7f">radarn</span> 📡</td></tr>
    <tr><td style="font:16px Arial,sans-serif;color:#1a1530;padding:10px 0 6px">${hits.length === 1 ? 'En ny bostad' : `${hits.length} nya bostäder`} matchar din bevakning <b>${esc(search.name)}</b>. Var snabb, många hyresvärdar tittar på de första anmälningarna!</td></tr>
    ${rows}
    <tr><td>${more}<p style="font:12px Arial,sans-serif;color:#6d6880;margin-top:20px">Du får det här mejlet för att du bevakar ”${esc(describe(search.filters))}” på Lägenhetsradarn.
    <a href="${site}/#avsluta-${search.unsub_token}" style="color:#6d6880">Avsluta bevakningen</a></p></td></tr>
  </table></td></tr></table></body></html>`;
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !RESEND_API_KEY || !MAIL_FROM || !SITE_URL) {
    console.log('Notiser är inte konfigurerade (saknar hemligheter) – hoppar över.');
    return;
  }
  // Lagringstid enligt integritetspolicyn (24 mån utan inloggning)
  await db('rpc/cleanup_inactive', { method: 'POST', body: '{}' }).catch(e => console.error('cleanup:', e.message));
  const all = JSON.parse(fs.readFileSync(path.join(DATA, 'listings.json'), 'utf8')).listings;
  // Allt som dykt upp senaste dygnet, inte bara i den här hämtningen: misslyckas ett mejl går det i nästa körning.
  // Tabellen notified ser till att samma annons aldrig mejlas två gånger.
  const fresh = all.filter(l => Date.now() - Date.parse(l.firstSeen) < 24 * 36e5);
  if (!fresh.length) return console.log('Inga nya annonser – inga mejl.');
  const searches = await db('rpc/searches_to_notify?select=*'); // bara aktiva bevakningar från konton med abonnemang
  let sent = 0, failed = 0;
  for (const s of searches) {
   // Ett fel i en bevakning (t.ex. trasiga filter) får aldrig stoppa mejlen till alla andra.
   try {
    let hits = fresh.filter(l => Date.parse(l.firstSeen) > Date.parse(s.created_at) && matches(l, s.filters));
    if (!hits.length) continue;
    const done = await db(`notified?search_id=eq.${s.id}&listing_id=in.(${hits.map(h => `"${h.id}"`).join(',')})&select=listing_id`);
    const doneIds = new Set(done.map(d => d.listing_id));
    hits = hits.filter(h => !doneIds.has(h.id));
    if (!hits.length) continue;
    const subject = hits.length === 1
      ? `Ny bostad: ${hits[0].address}${hits[0].rooms ? `, ${hits[0].rooms} rum` : ''}${hits[0].rent ? `, ${fmt(hits[0].rent)} kr` : ''}`
      : `${hits.length} nya bostäder för ”${s.name}”`;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: MAIL_FROM, to: [s.email], subject, html: mailHtml(s, hits),
        ...(REPLY_TO ? { reply_to: REPLY_TO } : {}),
        headers: { 'List-Unsubscribe': `<${SITE_URL.replace(/\/$/, '')}/#avsluta-${s.unsub_token}>` },
      }),
    });
    if (!res.ok) { console.error(`Mejl till bevakning ${s.id} misslyckades: ${res.status} ${await res.text()}`); failed++; continue; }
    await db('notified', { method: 'POST', body: JSON.stringify(hits.map(h => ({ search_id: s.id, listing_id: h.id }))), headers: { Prefer: 'resolution=ignore-duplicates' } });
    await db(`saved_searches?id=eq.${s.id}`, { method: 'PATCH', body: JSON.stringify({ last_notified_at: new Date().toISOString() }) });
    sent++;
   } catch (e) { console.error(`Bevakning ${s.id} hoppades över: ${e.message}`); failed++; }
  }
  console.log(`${fresh.length} nya annonser, ${searches.length} bevakningar, ${sent} mejl skickade, ${failed} misslyckade.`);
  if (failed) process.exitCode = 1;
}

main().catch(e => { console.error(e); process.exit(1); });
