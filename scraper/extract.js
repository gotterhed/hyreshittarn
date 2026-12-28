// Generic in-page listing extractor. Runs inside a rendered page (Playwright page.evaluate).
// Finds repeated "listing cards" by looking for elements that mention rooms, size and rent,
// and returns raw cards: [{title, text, url, img}]. Field parsing happens in Node (parse.js).
// eslint-disable-next-line no-unused-vars
function extractCards(opts) {
  opts = opts || {};
  const ROOM = /(\d+(?:[.,]5)?)\s*(?:r\.?o\.?k\.?v?|rok|rum|room|rk\b|r&k)|(?:ett|två|tre|fyra|fem)\s*rum|\brkv\b|studentrum|korridorrum/i;
  const SIZE = /(\d+(?:[.,]\d+)?)\s*(?:m2|m²|kvm|m\s2\b|sqm|kvadrat)/i;
  const RENT = /(\d{1,2}[\s\u00a0.]?\d{3})(?:[.,]\d{1,2})?\s*(?:kr|:-|sek)|hyra[^\d]{0,25}(\d{1,2}[\s\u00a0.]?\d{3})/i;
  const abs = h => { try { return new URL(h, location.href).href; } catch (e) { return null; } };
  const visible = e => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  let cards;

  if (opts.cardSelector) {
    cards = [...document.querySelectorAll(opts.cardSelector)];
  } else if (opts.linkPattern) {
    // Listing pages that only show titles linking to detail pages.
    const re = new RegExp(opts.linkPattern, 'i');
    const seen = new Set();
    cards = [];
    for (const a of document.querySelectorAll('a[href]')) {
      const txt = (a.innerText || a.getAttribute('title') || '').trim();
      if (!re.test(txt) && !re.test(a.getAttribute('href'))) continue;
      const href = abs(a.getAttribute('href'));
      if (!href || seen.has(href) || href === location.href) continue;
      seen.add(href);
      cards.push(a.closest('article, li, .card, [class*=item], [class*=post]') || a);
    }
  } else {
    const all = [...document.body.querySelectorAll('*')].filter(e => {
      if (/^(SCRIPT|STYLE|NOSCRIPT|SVG|HEAD|OPTION|SELECT|NAV|HEADER|FOOTER)$/.test(e.tagName)) return false;
      if (!visible(e)) return false;
      const t = e.innerText || '';
      if (t.length > 900 || t.length < 10) return false;
      return [ROOM.test(t), SIZE.test(t), RENT.test(t)].filter(Boolean).length >= 2;
    });
    const cnt = (re, t) => (t.match(new RegExp(re.source, 'gi')) || []).length;
    const single = all.filter(e => { const t = e.innerText; return cnt(SIZE, t) <= 1 && cnt(RENT, t) <= 1; });
    cards = single.filter(e => !single.some(o => o !== e && o.contains(e)));
    // Climb to the card container: go up while the parent holds no other card.
    cards = cards.map(e => {
      let p = e;
      while (p.parentElement && p.parentElement !== document.body) {
        const par = p.parentElement;
        if (cards.filter(c => par.contains(c)).length > 1) break;
        p = par;
      }
      return p;
    });
    cards = [...new Set(cards)].filter(c => !cards.some(o => o !== c && o.contains(c)));
  }

  return cards.map(c => {
    const links = [c.closest('a[href]'), ...c.querySelectorAll('a[href]')].filter(Boolean)
      .filter(a => !/^(mailto|tel|javascript):/i.test(a.getAttribute('href')) && a.getAttribute('href') !== '#');
    const pref = links.find(a => /intresse|läs mer|mer info|visa|detalj/i.test(a.innerText)) || links[0];
    const url = pref ? abs(pref.getAttribute('href')) : null;
    // Annonsbilden: bara adressen sparas, själva bilden visas direkt från hyresvärdens server.
    const img = c.querySelector('img');
    let imgSrc = img ? abs(img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-lazy-src') || '') : null;
    if (!imgSrc || imgSrc.startsWith('data:')) {
      const bg = [c, ...c.querySelectorAll('*')].map(x => getComputedStyle(x).backgroundImage).find(b => b && b.startsWith('url('));
      imgSrc = bg ? abs(bg.slice(5, -2).replace(/^["']|["']$/g, '')) : null;
    }
    const h = c.querySelector('h1,h2,h3,h4,h5,[class*=title],[class*=head],[class*=address],[class*=adress],strong,b');
    return {
      title: (h ? h.innerText : '').trim().slice(0, 160),
      text: (c.innerText || '').replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, 1200),
      url,
      img: imgSrc,
    };
  });
}

if (typeof module !== 'undefined') module.exports = { extractCards };
