const assert = require('assert');
const { backdate, settle, track, uniqueCards, dedupe, seed } = require('./identity');
const L = (o = {}) => ({ source: 'a', city: 'orebro', address: 'Storgatan 1', rooms: 2, size: 50, rent: 7000, url: 'https://a/1', ...o });
const at = h => new Date(Date.UTC(2027, 0, 1) + h * 36e5).toISOString();
const run = (mem, list, h) => { const m = track(list, mem, at(h)); return [m, list.filter(l => l.firstSeen === at(h)).length]; };

let [m, n] = run([], [L()], 0); assert.equal(n, 1);
[m, n] = run(m, [L()], 1); assert.equal(n, 0, 'samma annons');
[m, n] = run(m, [L({ url: 'https://a/1?s=2' })], 2); assert.equal(n, 0, 'ny länk');
[m, n] = run(m, [L({ url: 'https://a/1?s=2' })], 3); assert.equal(n, 0, 'nya länken består');
[m, n] = run(m, [], 4); [m, n] = run(m, [L({ url: 'https://a/1?s=2' })], 100); assert.equal(n, 0, 'tillbaka efter fyra dygn');
[m, n] = run(m, [L({ url: 'https://a/1?s=2' }), L({ url: 'https://a/2' })], 101); assert.equal(n, 1, 'likadan granne är ny');
[m, n] = run(m, [L({ url: 'https://a/3' }), L({ url: 'https://a/2' })], 150); assert.equal(n, 1, 'annan lägenhet två dygn senare är ny');
{ let [q] = run([], [L()], 18); let k; [q, k] = run(q, [L({ url: 'https://a/1?s=9' })], 32); assert.equal(k, 0, 'ny länk efter nattuppehållet är inte ny'); }
const two = [L({ url: 'https://a/2' }), L({ url: 'https://a/2' })]; track(two, m, at(151)); assert.notEqual(two[0].id, two[1].id);
assert.equal(track([], seed([{ ...L(), id: 'q', firstSeen: at(0) }], at(0)), at(24 * 31)).length, 0, 'glöms efter 30 dagar');

const both = [L({ source: 'formedling', url: 'https://f/1', firstSeen: at(0) }), L({ source: 'vard', firstSeen: at(5) })];
const d = dedupe(both, s => s === 'formedling' ? 1 : 0);
assert.equal(d.length, 1); assert.equal(d[0].source, 'vard'); assert.equal(d[0].firstSeen, at(0), 'inte ny när den andra källan hinner ikapp');
assert.equal(dedupe([L(), L({ url: 'https://a/2' })]).length, 2, 'två likadana i samma hus är inte dubbletter');
assert.equal(uniqueCards([L(), L()]).length, 1);
assert.equal(dedupe([L({ firstSeen: at(0) }), L({ source: 'b', rent: 9000, firstSeen: at(0) })]).length, 2, 'olika hyra är olika lägenheter');
// Två likadana med samma länk behåller sina id:n i samma ordning.
const p1 = [L({ url: 'x' }), L({ url: 'x', rent: 8000 })]; const pm = track(p1, [], at(0));
const p2 = [L({ url: 'x' }), L({ url: 'x', rent: 8000 })]; track(p2, pm, at(1));
assert.deepEqual(p2.map(l => l.id), p1.map(l => l.id));
const mk = (src, n, first) => Array.from({ length: n }, (_, i) => ({ id: src + first + i, raw: '', print: `${src}|x`, first, last: first }));
const old = '2026-12-28T15:08:00.000Z', mem = [...mk('hel', 20, old), ...mk('stor', 60, '2026-12-20T00:00:00.000Z'), ...mk('stor', 6, old)];
backdate(mem); assert.ok(mem.filter(m => m.print[0] === 'h').every(m => m.first < '2026-12-18')); assert.equal(mem.filter(m => m.first === old).length, 6);
assert.equal(backdate(mk('ny', 20, at(0))), 0);
// En nytillagd källas första lista är inte ny, men det som kommer därefter är det.
const s1 = [L({ source: 'nykälla' }), L()]; let sm = track(s1, [], at(0)); settle(s1, sm, new Set(['nykälla']), at(0));
assert.deepEqual(s1.map(l => l.firstSeen === at(0)), [false, true]);
const s2 = [L({ source: 'nykälla' }), L({ source: 'nykälla', url: 'https://a/9', address: 'Storgatan 9' })]; track(s2, sm, at(1));
assert.deepEqual(s2.map(l => l.firstSeen === at(1)), [false, true]);
console.log('identity: ok');
