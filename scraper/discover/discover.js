#!/usr/bin/env node
// Hittar sidor med lediga lägenheter hos hyresvärdar (discover/candidates.js) och rapporterar hur många
// annonskort skrapan hittar på varje sida. Utvecklingsverktyg: används för att lägga till källor i sources.js.
// Usage: node discover/discover.js [city|namn ...]
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { parseCard } = require('../parse');
const { CITIES } = require('../../site/cities');
const CANDIDATES = require('./candidates');

const EXTRACT_SRC = fs.readFileSync(path.join(__dirname, '..', 'extract.js'), 'utf8').replace(/if \(typeof module[\s\S]*$/, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LINK_RE = /ledig|hyresledig|sök bostad|sök lägenhet|sok-bostad|sokledigt|sok-ledigt|lediga-|market\/residential|realportal|hyra bostad|hyr hos|bostäder|lägenheter|ledigt/i;
const BAD_RE = /lokal|parkering|garage|förråd|kontor|facebook|instagram|linkedin|mailto:|tel:|\.pdf$|nyproduktion|bostadsrätt|felanmälan|cookie|integritet|login|logga/i;

async function open(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  // Bot check pages ("Ett ögonblick bara…") usually pass by themselves after a few seconds.
  for (let i = 0; i < 3 && /ett ögonblick|just a moment|verifieras|checking your browser/i.test(await page.title().catch(() => '') + ' ' + await page.evaluate(() => document.body.innerText.slice(0, 200)).catch(() => '')); i++) {
    await sleep(5000);
    await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  }
  for (const label of ['Avvisa alla', 'Neka alla', 'Avvisa', 'Neka', 'Tillåt endast nödvändiga', 'Endast nödvändiga', 'Acceptera nödvändiga', 'Godkänn nödvändiga']) {
    const b = page.getByRole('button', { name: label, exact: true }).first();
    if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 2000 }).catch(() => {}); await sleep(300); break; }
  }
  for (let i = 0; i < 3; i++) { await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {}); await sleep(700); }
}

async function analyse(page, cand) {
  const cards = await page.evaluate(([src]) => { eval(src); return extractCards({}); }, [EXTRACT_SRC]).catch(() => []); // eslint-disable-line no-eval
  const mat = await page.$$eval('mat-card', e => e.length).catch(() => 0);
  const cities = cand.city === '*' ? CITIES.map(c => c.id) : [cand.city];
  const perCity = {};
  for (const c of cities) {
    const re = new RegExp(CITIES.find(x => x.id === c).towns.slice(0, 2).join('|'), 'i');
    perCity[c] = cards.filter(card => (cand.city !== '*' || re.test(`${card.title}\n${card.text}`))
      && parseCard(card, { id: 'x', name: cand.name, city: c, url: page.url() }, {})).length;
  }
  const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')).catch(() => '');
  // Where does the page get its listings from? (HomeQ iframe/script/links are reported, never read.)
  const embeds = await page.evaluate(() => ({
    iframes: [...document.querySelectorAll('iframe[src]')].map(f => { try { return new URL(f.src).hostname; } catch (e) { return ''; } }).filter(Boolean),
    homeqScripts: [...document.querySelectorAll('script[src]')].filter(x => /homeq/i.test(x.src)).length,
    homeqLinks: [...document.querySelectorAll('a[href*="homeq"]')].length,
  })).catch(() => ({}));
  return {
    url: page.url(), title: (await page.title().catch(() => '')).slice(0, 80), cards: cards.length, mat, parsed: perCity,
    momentum: /\/market\/residential/.test(page.url()) || mat > 0, chars: text.length, ...embeds,
    sample: cards.slice(0, 2).map(c => (c.text || '').replace(/\s+/g, ' ').slice(0, 150)),
    head: cards.length ? undefined : text.slice(0, 200),
  };
}

async function discover(ctx, cand) {
  const page = await ctx.newPage();
  const res = { city: cand.city, name: cand.name, home: cand.home, pages: [] };
  try {
    await open(page, cand.home);
    res.pages.push(await analyse(page, cand));
    const host = new URL(page.url()).hostname.replace(/^www\./, '').split('.').slice(-2).join('.');
    const links = await page.$$eval('a[href]', as => as.map(a => ({ t: (a.innerText || a.title || '').trim().replace(/\s+/g, ' ').slice(0, 50), h: a.href })));
    const seen = new Set([page.url().replace(/#.*$/, '')]);
    const cands = [];
    for (const l of links) {
      const h = l.h.replace(/#.*$/, '');
      if (seen.has(h) || !/^https?:/.test(h)) continue;
      if (!LINK_RE.test(l.t + ' ' + h) || BAD_RE.test(l.t + ' ' + h)) continue;
      let lh; try { lh = new URL(h).hostname; } catch { continue; }
      if (!lh.includes(host) && !/realportal|momentum|minasidor|mina-sidor|kundsidor|vitec|homepage|wpengine/.test(lh)) continue;
      seen.add(h);
      const score = (/ledig/i.test(l.t + h) ? 3 : 0) + (/market\/residential|realportal/i.test(h) ? 4 : 0) + (/lägenhet|bostad/i.test(l.t) ? 1 : 0);
      cands.push({ ...l, h, score });
    }
    cands.sort((a, b) => b.score - a.score);
    res.links = cands.slice(0, 10).map(l => `${l.t} -> ${l.h}`);
    for (const l of cands.slice(0, 5)) {
      try { await open(page, l.h); res.pages.push(await analyse(page, cand)); } catch (e) { res.pages.push({ url: l.h, error: String(e.message).split('\n')[0].slice(0, 120) }); }
    }
  } catch (e) {
    res.error = String(e.message || e).split('\n')[0].slice(0, 200);
  } finally { await page.close().catch(() => {}); }
  return res;
}

(async () => {
  const only = process.argv.slice(2).map(s => s.toLowerCase());
  const list = only.length ? CANDIDATES.filter(c => only.includes(c.city) || only.some(o => c.name.toLowerCase().includes(o))) : CANDIDATES;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ locale: 'sv-SE', userAgent: 'Mozilla/5.0 (compatible; Lagenhetsradarn/1.0; +https://lagenhetsradarn.se) Chrome/131 Safari/537.36', viewport: { width: 1366, height: 900 } });
  const queue = [...list];
  const results = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const c = queue.shift();
      const r = await discover(ctx, c);
      results.push(r);
      const best = r.pages.filter(p => p.parsed).sort((a, b) => Math.max(...Object.values(b.parsed)) - Math.max(...Object.values(a.parsed)))[0];
      console.log(`${r.error ? '✗' : '•'} [${c.city}] ${c.name}: ${best ? `${JSON.stringify(best.parsed)} @ ${best.url}` : r.error || 'inget'}`);
    }
  }));
  await browser.close();
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'out', 'discover.json'), JSON.stringify(results, null, 1));
  console.log('\n=== JSON ===');
  for (const r of results) console.log('DISCOVER ' + JSON.stringify(r));
})();
