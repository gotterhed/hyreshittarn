#!/usr/bin/env node
// Lägenhetsradarn scraper: visits every source, extracts listings, geocodes addresses and writes
// site/data/listings.json (+ sources.json with per-source status).
// Usage: node run.js [sourceId ...]
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const SOURCES = process.env.SOURCES_FILE ? require(path.resolve(process.env.SOURCES_FILE)) : require('./sources');
const { parseCard, parseRooms, parseSize, parseRent, parseDate } = require('./parse');
const { findDistrict, detectCity } = require('./areas');
const { geocode, zoneFromPoint, saveGeoCache, loadAreas, areaFor, notFound } = require('./geo');
const { CITIES } = require('../site/cities');
const { backdate, seed, settle, track, uniqueCards, dedupe } = require('./identity');
const { addStreetPhotos } = require('./streetview');

// OSM district names: "Innerstaden" etc. Drop administrative suffixes so the filter chips stay short.
const cleanDistrict = s => s ? s.replace(/\s+(stadsdel|stadsdelsområde|distrikt|församling)$/i, '').trim() : null;

const DATA_DIR = path.join(__dirname, '..', 'site', 'data');
const OUT = path.join(DATA_DIR, 'listings.json');
const OUT_SOURCES = path.join(DATA_DIR, 'sources.json');
const DETAIL_CACHE = path.join(__dirname, 'cache', 'details.json');
const SEEN_CACHE = path.join(__dirname, 'cache', 'seen.json');
const EXTRACT_SRC = fs.readFileSync(path.join(__dirname, 'extract.js'), 'utf8').replace(/if \(typeof module[\s\S]*$/, '');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

async function extract(page, opts = {}) {
  return page.evaluate(([src, o]) => { eval(src); return extractCards(o); }, [EXTRACT_SRC, opts]); // eslint-disable-line no-eval
}

async function open(page, url) {
  // One retry: with many tabs at once a slow site sometimes misses the first timeout.
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
    .catch(() => page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }));
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  // Bot check pages ("Ett ögonblick bara…", Cloudflare) usually pass by themselves after a few seconds.
  for (let i = 0; i < 3 && /ett ögonblick|just a moment|verifieras|checking your browser/i.test(await page.title().catch(() => '') + ' ' + await page.evaluate(() => document.body.innerText.slice(0, 200)).catch(() => '')); i++) {
    await sleep(5000);
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  }
  await dismissCookies(page);
}

async function dismissCookies(page) {
  for (const label of ['Avvisa alla', 'Neka alla', 'Avvisa', 'Neka', 'Avböj', 'Avböj alla', 'Tillåt endast nödvändiga', 'Endast nödvändiga', 'Acceptera nödvändiga', 'Godkänn nödvändiga', 'Acceptera endast nödvändiga', 'Endast nödvändiga cookies']) {
    const b = page.getByRole('button', { name: label, exact: true }).first();
    if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 2000 }).catch(() => {}); await sleep(300); return; }
  }
}

async function autoScroll(page, rounds = 8) {
  for (let i = 0; i < rounds; i++) {
    const before = await page.evaluate(() => document.body.innerText.length);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await sleep(1200);
    const after = await page.evaluate(() => document.body.innerText.length);
    if (after === before) break;
  }
}

// ---------- adapters ----------
async function scrapeMomentum(page, src) {
  await open(page, src.url);
  await page.waitForSelector('mat-card, .no-results, app-market-object-list', { timeout: 20000 }).catch(() => {});
  const origin = new URL(src.url).origin;
  // Residential categories in the left menu (Bostad, Student, Senior, Ungdom, Poängfritt ...)
  const cats = await page.evaluate(() => [...document.querySelectorAll('a[href*="/market/"]')]
    .map(a => ({ href: a.href, text: a.innerText.trim().split('\n')[0] }))
    .filter(c => /bostad|student|senior|ungdom|poängfri|snabb|lägenhet/i.test(c.text) && !/bil|park|förråd|garage|lokal|mc|renover/i.test(c.text)));
  const urls = [{ href: src.url, text: 'Bostad' }, ...cats.filter(c => !c.href.startsWith(src.url))];
  const seen = new Set();
  const out = [];
  for (const cat of urls) {
    if (seen.has(cat.href)) continue; seen.add(cat.href);
    if (cat.href !== src.url) await open(page, cat.href);
    await page.waitForSelector('mat-card', { timeout: 12000 }).catch(() => {});
    const type = /student/i.test(cat.text) ? 'student' : /senior/i.test(cat.text) ? 'senior' : /ungdom/i.test(cat.text) ? 'ungdom' : null;
    for (let p = 0; p < 20; p++) {
      const cards = await page.evaluate(o => [...document.querySelectorAll('mat-card')].map(c => {
        // Bildadressen ger objektets id och visas som annonsbild direkt från hyresvärdens server.
        const img = c.querySelector('img');
        const src = img ? img.getAttribute('src') || '' : '';
        const id = (src.match(/objects\/([A-Za-z0-9]+)\//) || [])[1];
        const t = c.innerText.replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
        const lines = t.split('\n');
        return { title: lines[0], text: t, url: id ? `${location.origin}${location.pathname.replace(/\/$/, '')}/${id}` : null, img: id && src ? new URL(src, location.href).href : null, area: lines[1] };
      }), origin);
      for (const c of cards) out.push({ card: c, extra: { sourceType: type, address: c.title } });
      const next = page.locator('button.mat-mdc-paginator-navigation-next, button.mat-paginator-navigation-next').first();
      if (!(await next.isVisible().catch(() => false)) || (await next.isDisabled().catch(() => true))) break;
      const first = cards[0] && cards[0].title;
      await next.click();
      await page.waitForFunction(f => { const c = document.querySelector('mat-card'); return c && !c.innerText.startsWith(f); }, first, { timeout: 10000 }).catch(() => {});
    }
  }
  return out;
}

async function scrapeRealportal(page, src) {
  await open(page, src.url);
  const out = [];
  const visited = new Set([src.url]);
  const pages = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="pageno="]')]
    .filter(a => /^\d+$/.test(a.innerText.trim())).map(a => a.href))]);
  const collect = async () => (await extract(page, { cardSelector: '.lediga-object' })).forEach(c => {
    if (c.url) c.url = c.url.replace(/&(pageno|sort)=[^&]*/g, '');
    if (!out.some(o => o.card.url === c.url && o.card.text === c.text)) out.push({ card: c, extra: {} });
  });
  await collect();
  for (const u of pages.slice(0, 15)) {
    if (visited.has(u)) continue; visited.add(u);
    await open(page, u); await collect();
  }
  return out;
}

async function scrapeGeneric(page, src) {
  await open(page, src.url);
  if (src.clickText) {
    await page.getByText(src.clickText, { exact: false }).first().click({ timeout: 5000 }).catch(() => {});
    await sleep(2500);
  }
  if (src.scroll) await autoScroll(page);
  const out = [];
  if (src.follow) {
    const subs = [...new Set(await page.$$eval(src.follow, as => as.map(a => a.href)))];
    for (const u of subs.slice(0, 40)) {
      await open(page, u);
      const pageTitle = await page.evaluate(() => (document.querySelector('h1') || {}).innerText || '');
      for (const c of await extract(page, {})) out.push({ card: c, extra: { pageTitle, pageUrl: u } });
    }
    return out;
  }
  await autoScroll(page, src.scroll ? 8 : 2);
  if (src.loadMore) await clickLoadMore(page, src.loadMore);
  if (src.paginate) return scrapePages(page, src);
  const seen = new Set();
  for (let p = 0; p < (src.nextButton ? 12 : 1); p++) {
    const cards = await extract(page, { cardSelector: src.cardSelector, linkPattern: src.linkPattern });
    // The landlord's own embed in an iframe (e.g. a Wix HTML block). Never a frame served by homeq.se.
    if (src.embedFrame && p === 0) {
      const re = new RegExp(src.embedFrame, 'i');
      for (const f of page.frames()) {
        if (f === page.mainFrame() || !re.test(f.url()) || /homeq\.se/i.test(f.url())) continue;
        cards.push(...await extract(f, { cardSelector: src.cardSelector, linkPattern: src.linkPattern }).catch(() => []));
      }
      for (const c of cards) if (!c.url) c.url = src.url;
    }
    let added = 0;
    for (const c of cards) {
      const k = (c.url || '') + '|' + c.text.slice(0, 80);
      if (seen.has(k)) continue;
      seen.add(k); added++;
      out.push({ card: c, extra: {} });
    }
    if (!src.nextButton || !added) break;
    const next = page.locator(src.nextButton).last();
    if (!(await next.isVisible().catch(() => false)) || (await next.isDisabled().catch(() => false))) break;
    await next.click({ timeout: 5000 }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    await sleep(1500);
  }
  if (!out.length) out.debug = await page.evaluate(() => `${document.title} | ${document.body.innerText.length} chars | ${document.body.innerText.replace(/\s+/g, ' ').slice(0, 160)}`);
  return out;
}

// "Hämta fler" / "Visa fler" buttons that append more cards to the same page.
async function clickLoadMore(page, label) {
  const re = label === true ? /(hämta|visa|ladda)\s+fler|ladda\s+mer/i : new RegExp(label, 'i');
  for (let i = 0; i < 40; i++) {
    const btn = page.locator('a, button').filter({ hasText: re }).first();
    if (!(await btn.isVisible().catch(() => false))) break;
    const before = await page.evaluate(() => document.body.innerText.length);
    await btn.click({ timeout: 5000 }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await sleep(800);
    if (await page.evaluate(() => document.body.innerText.length) === before) break;
  }
}

// Numbered pagination links (1 2 3 … Nästa): visit every page that the pager links to.
async function scrapePages(page, src) {
  const out = [];
  const seen = new Set();
  const visited = new Set([page.url()]);
  const pagesSeen = new Set();
  const collect = async () => {
    const cards = await extract(page, { cardSelector: src.cardSelector, linkPattern: src.linkPattern });
    // Sida 1 länkas ofta igen från sidnumren. Med länkar som byts vid varje laddning (?refid=) skulle den räknas dubbelt.
    const sig = cards.map(c => c.text).join('\n--\n');
    if (pagesSeen.has(sig)) return;
    pagesSeen.add(sig);
    for (const c of cards) {
      const k = (c.url || '') + '|' + c.text.slice(0, 80);
      if (!seen.has(k)) { seen.add(k); out.push({ card: c, extra: {} }); }
    }
  };
  await collect();
  const pagerLinks = () => page.evaluate(() => [...document.querySelectorAll('a[href]')]
    .filter(a => /^\s*(\d{1,2}|nästa|next|›|»)\s*$/i.test(a.innerText) && !/^(#|javascript:)/.test(a.getAttribute('href')))
    .map(a => a.href.replace(/#.*$/, '')));
  const queue = [...new Set(await pagerLinks())];
  while (queue.length && visited.size < 30) {
    const u = queue.shift();
    if (visited.has(u)) continue;
    visited.add(u);
    await open(page, u);
    await collect();
    for (const n of await pagerLinks()) if (!visited.has(n) && !queue.includes(n)) queue.push(n);
  }
  return out;
}

const ADAPTERS = { momentum: scrapeMomentum, realportal: scrapeRealportal, generic: scrapeGeneric };

// ---------- detail pages ----------
async function enrichDetail(ctx, item, cache) {
  const url = item.card.url;
  if (!url) return;
  if (!cache[url]) {
    const page = await ctx.newPage();
    try {
      await open(page, url);
      cache[url] = await page.evaluate(() => {
        document.querySelectorAll('script,style,header,footer,nav,form').forEach(e => e.remove());
        const main = document.querySelector('main, article, .entry-content, #content') || document.body;
        const og = document.querySelector('meta[property="og:image"]');
        return { text: main.innerText.replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n+/g, '\n').slice(0, 4000), h1: (document.querySelector('h1') || {}).innerText || '', img: og ? og.content : null };
      });
      cache[url].fetched = new Date().toISOString();
    } catch (e) {
      cache[url] = { text: '', error: String(e.message || e).slice(0, 200) };
    } finally { await page.close(); }
  }
  const d = cache[url];
  item.extra.detailText = d.text;
  if (!item.card.title && d.h1) item.card.title = d.h1;
  if (!item.card.img && d.img) item.card.img = d.img;
  const lm = (d.text || '').match(/(?:hyresvärd|fastighetsägare|annonsör|förvaltare)\s*:?\s*\n?\s*([^\n]{3,60})/i);
  if (lm) item.extra.landlord = lm[1].trim();
}

// ---------- main ----------
async function main() {
  const only = process.argv.slice(2);
  const sources = only.length ? SOURCES.filter(s => only.includes(s.id)) : SOURCES;
  const prev = readJson(OUT, { listings: [] });
  const prevSources = readJson(OUT_SOURCES, { sources: [] });
  const detailCache = readJson(DETAIL_CACHE, {});

  const browser = await chromium.launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {});
  const ctx = await browser.newContext({ locale: 'sv-SE', userAgent: 'Mozilla/5.0 (compatible; Lagenhetsradarn/1.0; +https://lagenhetsradarn.se) Chrome/131 Safari/537.36', viewport: { width: 1366, height: 900 } });
  const status = [];
  let listings = [];

  // Several sources at a time (each in its own tab) so that all cities fit in one run.
  const CONCURRENCY = +process.env.CONCURRENCY || 4;
  const queue = [...sources];
  const results = new Map();
  async function worker() {
    while (queue.length) {
      const src = queue.shift();
      const t0 = Date.now();
      const page = await ctx.newPage();
      let raw = [];
      let error = null;
      try {
        raw = await ADAPTERS[src.type](page, src);
        if (src.detail) for (const item of raw) await enrichDetail(ctx, item, detailCache);
      } catch (e) {
        error = String(e.message || e).split('\n')[0].slice(0, 300);
      } finally { await page.close().catch(() => {}); }

      const parsed = [];
      for (const { card, extra } of raw) {
        if (src.urlMustMatch && !(new RegExp(src.urlMustMatch, 'i').test(card.url || ''))) continue;
        if (src.textMustMatch && !(new RegExp(src.textMustMatch, 'i').test(`${card.title}\n${card.text}`))) continue;
        let s2 = src;
        if (src.city === '*') {
          // Source covering many towns: place each card in the covered city it names (or drop it).
          const city = detectCity(`${card.title}\n${card.text}\n${card.url || ''}\n${extra.pageTitle || ''}`, src.skipCities);
          if (!city) continue;
          s2 = { ...src, city };
        }
        const l = parseCard(card, s2, extra);
        if (!l) continue;
        if (src.marketplace) { l.via = src.name; l.landlord = 'Annan hyresvärd'; }
        parsed.push(l);
      }
      const perCity = {};
      for (const l of parsed) perCity[l.city] = (perCity[l.city] || 0) + 1;
      results.set(src.id, { parsed, status: { id: src.id, name: src.name, city: src.city || 'orebro', perCity, site: src.site, url: src.url, count: parsed.length, raw: raw.length, ok: !error, error, debug: raw.debug, ms: Date.now() - t0, checkedAt: new Date().toISOString() } });
      console.log(`${error ? '✗' : '✓'} ${(src.city || 'orebro').slice(0, 9).padEnd(9)} ${src.id.padEnd(22)} ${String(parsed.length).padStart(3)} listings (${raw.length} cards) ${error || raw.debug || ''}`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  for (const src of sources) {
    const r = results.get(src.id);
    status.push(r.status);
    listings.push(...r.parsed);
  }
  await browser.close();

  // Partial run: keep listings from sources not scraped this time.
  if (only.length) listings.push(...prev.listings.filter(l => !only.includes(l.source)));

  // Geocode. Örebro: district = ÖBO:s stadsdel (point-in-polygon), zone from the area.
  // Other cities: district = the OpenStreetMap stadsdel (suburb) of the address, zone = väderstreck of the district's midpoint.
  await loadAreas();
  for (const l of listings) {
    l.city = l.city || 'orebro';
    l.textDistrict = l.district;
    const g = await geocode(l.address, l.city);
    if (!g) { l.district = null; if (l.lat == null) continue; } else { l.lat = g.lat; l.lon = g.lon; }
    if (l.city !== 'orebro') {
      l.district = g && cleanDistrict(g.suburb || g.quarter) || null;
      continue;
    }
    if (!g) continue;
    const area = areaFor(g.lat, g.lon);
    if (area) { l.district = area.name; l.zone = area.zone; continue; }
    l.district = null; // only ÖBO:s stadsdelsnamn are used as districts
    if (l.zone === 'Övrigt' || !l.zone) {
      const d = g.suburb && findDistrict(g.suburb);
      l.zone = d ? d.zone : zoneFromPoint(g.lat, g.lon);
    }
  }
  // Zones for the other cities: one väderstreck per stadsdel (its listings' midpoint), else the address itself.
  const mid = new Map();
  for (const l of listings) {
    if (l.city === 'orebro' || l.lat == null || !l.district) continue;
    const k = `${l.city}|${l.district}`;
    const m = mid.get(k) || { lat: 0, lon: 0, n: 0 };
    m.lat += l.lat; m.lon += l.lon; m.n++;
    mid.set(k, m);
  }
  for (const l of listings) {
    if (l.city === 'orebro') continue;
    const m = l.district && mid.get(`${l.city}|${l.district}`);
    if (m) l.zone = zoneFromPoint(m.lat / m.n, m.lon / m.n, false, l.city);
    else if (l.lat != null) l.zone = zoneFromPoint(l.lat, l.lon, false, l.city);
    else l.zone = 'Övrigt';
  }
  saveGeoCache();

  // Sources with cityStrict: drop listings whose address doesn't exist in the city's kommun
  // (used for landlords whose cards don't name the town).
  const strict = new Set(sources.filter(s => s.cityStrict).map(s => s.id));
  if (strict.size) {
    const before = listings.length;
    listings = listings.filter(l => !(strict.has(l.source) && notFound(l.address, l.city)));
    if (listings.length < before) console.log(`cityStrict: tog bort ${before - listings.length} annonser utanför kommunen`);
  }

  // Don't wipe a source that failed this run: keep its previous listings
  for (const s of status) {
    if (s.ok) continue;
    const kept = prev.listings.filter(l => l.source === s.id);
    listings.push(...kept.map(l => ({ ...l })));
    s.count = kept.length; s.stale = true;
  }

  // Id och "först sedd" (identity.js), sedan bort med dubbletter mellan källor.
  const now = new Date().toISOString();
  const memory = readJson(SEEN_CACHE, null) || seed(prev.listings, prev.updatedAt || now);
  console.log(`Rättade "först sedd" för ${backdate(memory)} annonser`);
  const before = listings.length;
  listings = uniqueCards(listings);
  const seen = track(listings, memory, now);
  // En källa som just lagts till: hela dess lista är inte nyinkommen, så inga "ny"-märken eller bevakningsmejl för den.
  const known = new Set(prevSources.sources.map(s => s.id));
  if (known.size) settle(listings, seen, new Set(sources.filter(s => !known.has(s.id)).map(s => s.id)), now);
  const agents = new Set(sources.filter(s => s.marketplace || s.agent).map(s => s.id));
  listings = dedupe(listings, id => agents.has(id) ? 1 : 0);
  console.log(`Dubbletter: tog bort ${before - listings.length} av ${before}`);
  listings.sort((a, b) => b.firstSeen.localeCompare(a.firstSeen) || (a.rent || 1e9) - (b.rent || 1e9));

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(DETAIL_CACHE), { recursive: true });
  // keep detail cache bounded to urls still listed
  const live = new Set(listings.map(l => l.url));
  for (const u of Object.keys(detailCache)) if (!live.has(u)) delete detailCache[u];
  fs.writeFileSync(DETAIL_CACHE, JSON.stringify(detailCache));
  fs.writeFileSync(SEEN_CACHE, JSON.stringify(seen));
  const mergedStatus = only.length ? [...prevSources.sources.filter(s => !only.includes(s.id)), ...status] : status;
  // Hyresvärdens annonsbild: bara adressen sparas, bilden visas direkt från hyresvärdens server (inga egna kopior).
  // Samma bild på flera annonser från samma källa är en logga eller standardbild, inte en bild på bostaden.
  const imgCount = new Map();
  for (const l of listings) if (l.img) imgCount.set(`${l.source}|${l.img}`, (imgCount.get(`${l.source}|${l.img}`) || 0) + 1);
  listings = listings.map(l => ({ ...l, img: l.img && imgCount.get(`${l.source}|${l.img}`) <= 2 ? l.img : null, city: l.city || 'orebro' }));
  const withImg = listings.filter(l => l.img);
  const imgBySource = {};
  for (const l of withImg) imgBySource[l.source] = (imgBySource[l.source] || 0) + 1;
  console.log(`Annonsbilder från hyresvärdarna: ${withImg.length} av ${listings.length} annonser (${Object.entries(imgBySource).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}:${n}`).join(' ')})`);
  if (withImg.length) console.log(`Annonsbilder, stickprov: ${withImg.filter((_, i) => i % Math.ceil(withImg.length / 6) === 0).map(l => l.img).join(' ')}`);
  // Annonser utan egen bild: gatubild från Mapillary (CC BY-SA) utifrån adressens koordinater.
  await addStreetPhotos(listings.filter(l => !l.img));
  fs.writeFileSync(OUT, JSON.stringify({ updatedAt: now, cities: CITIES.map(c => c.id), count: listings.length, listings }, null, 1));
  // New listings this run (for notify.js). Empty on the very first run so nobody gets flooded.
  const freshList = prev.listings.length ? listings.filter(l => l.firstSeen === now) : [];
  const fresh = freshList.map(l => l.id);
  fs.writeFileSync(path.join(DATA_DIR, 'new.json'), JSON.stringify({ at: now, ids: fresh }));
  const perSource = freshList.reduce((m, l) => { m[l.source] = (m[l.source] || 0) + 1; return m; }, {});
  console.log(`${fresh.length} new listings this run ${JSON.stringify(perSource)}`);
  fs.writeFileSync(OUT_SOURCES, JSON.stringify({ updatedAt: now, sources: mergedStatus }, null, 1));
  console.log(`\n${listings.length} listings written to ${OUT}`);
}

module.exports = { parseRooms, parseSize, parseRent, parseDate };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
