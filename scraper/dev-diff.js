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
