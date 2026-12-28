// Jämför två hämtningar av samma källor: vilka annonser bytte id, och varför? Används av workflowen "Testa källor".
const fs = require('fs');
const [a, b] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')).listings);
const ids = l => new Set(l.map(x => x.id));
const A = ids(a), B = ids(b);
const gone = a.filter(x => !B.has(x.id));
const fresh = b.filter(x => !A.has(x.id));
const per = l => l.reduce((m, x) => { m[x.source] = (m[x.source] || 0) + 1; return m; }, {});
console.log(`Första ${a.length}, andra ${b.length}, nya ${fresh.length}, borta ${gone.length}`);
console.log('Nya per källa', JSON.stringify(per(fresh)), '\nBorta per källa', JSON.stringify(per(gone)));
const show = x => JSON.stringify({ url: x.url, address: x.address, rooms: x.rooms, size: x.size, rent: x.rent });
for (const s of Object.keys(per(fresh))) {
  for (const x of fresh.filter(y => y.source === s).slice(0, 4)) console.log(`+ ${s} ${show(x)}`);
  for (const x of gone.filter(y => y.source === s).slice(0, 4)) console.log(`- ${s} ${show(x)}`);
}

// Möjliga dubbletter mellan källor: samma gata och nummer hos två källor i samma stad.
const street = x => `${x.city}|${String(x.address).toLowerCase().replace(/(\d)\s*[a-zåäö]?\b.*$/, '$1')}`;
const g = {};
for (const x of b) (g[street(x)] = g[street(x)] || []).push(x);
const pairs = {}, ex = {};
for (const list of Object.values(g)) {
  const src = [...new Set(list.map(x => x.source))].sort();
  if (src.length < 2) continue;
  const k = src.join('+'); pairs[k] = (pairs[k] || 0) + 1;
  if ((ex[k] = ex[k] || []).length < 3) ex[k].push(list.slice(0, 6).map(x => `${x.source}: ${x.address} ${x.rooms}r ${x.size}m2 ${x.rent}kr ${x.availableFrom}`));
}
console.log('Samma adress hos flera källor', JSON.stringify(pairs));
for (const [k, v] of Object.entries(ex)) for (const e of v) console.log(`= ${k} ${JSON.stringify(e)}`);
