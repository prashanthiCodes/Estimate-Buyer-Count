/* node tests/run-tests.mjs   (needs python3 + openpyxl only to create the synthetic loader fixtures) */
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
for (const f of ['mortgage-engine', 'rental-income', 'affordability-engine', 'gap-financing', 'tract-analysis', 'workbook-loader']) await import('../js/' + f + '.js');
const { mortgage, rental, afford, gap, tracts, workbook } = SFF;
let n = 0; const t = async (name, f) => { await f(); n++; console.log('ok  ', name); };
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);
const A = { ratePct: 6.5, years: 30, downPct: 5, taxPct: 1.5, insurance: 1700, pmiPct: 0.75, thresholdPct: 30, rentOn: false, rentedUnits: null, rentPerUnit: 1530, vacancyPct: 0, collectionPct: 0, treatmentPct: 75 };
const G = { structure: 'price', amount: 0, devCost: 300000, equity: 30000, sellPct: 0, priority: 'equity', months: 12 };
const O = [372, 577, 593, 448, 1287], R = [3773, 2137, 1363, 767, 990];

await t('amortization pays the loan to zero', () => {
  let b = 190000; const r = .065 / 12, p = 190000 * mortgage.paymentFactor(r, 360);
  for (let i = 0; i < 360; i++) b = b * (1 + r) - p; near(b, 0, .01); near(mortgage.paymentFactor(0, 360), 1 / 360, 1e-12);
});
await t('agrees with the existing calculator: $325,000 at 28% = $2,692/mo and $115,388/yr', () => {
  const s = gap.scenario(325000, 1, { ...A, thresholdPct: 28 }, G); near(s.cost.total, 2692, .5); near(s.required, 115388, .5);
});
await t('PMI only under 20% down', () => {
  assert.ok(mortgage.monthlyCost(1e5, 80001, A).pmi > 0); assert.equal(mortgage.monthlyCost(1e5, 80000, A).pmi, 0);
});
await t('brief example: $60,000 required', () => {
  const r = afford.count(R, 60000); assert.deepEqual(r.byBin.map(b => b.status), ['ineligible', 'ineligible', 'uncertain', 'eligible', 'eligible']);
  assert.equal(r.conservative, 1757); assert.equal(r.upper, 3120); assert.equal(r.eligible + r.uncertain + r.ineligible, 9030);
});
await t('income exactly on a group boundary is not uncertain', () => assert.equal(afford.count(R, 50000).uncertain, 0));
await t('above $100,000 the open-ended group is uncertain, never ruled out', () => { const r = afford.count(O, 122000); assert.equal(r.conservative, 0); assert.equal(r.upper, 1287); });
await t('a missing count makes the result unavailable, not zero', () => assert.equal(afford.count([1, null, 3, 4, 5], 6e4), null));
await t('owners and renters add without double counting', () => assert.equal(afford.combine(afford.count(O, 6e4), afford.count(R, 6e4)).total, 12307));
await t('price structure: amount lowers price, tax, loan', () => { const s = gap.scenario(2e5, 1, A, { ...G, amount: 5e4 }); assert.equal(s.adjusted, 150000); near(s.loan, 142500); near(s.cost.tax, 187.5); });
await t('down payment structure: price and tax unchanged, PMI drops out', () => { const s = gap.scenario(2e5, 1, A, { ...G, structure: 'down', amount: 5e4 }); assert.equal(s.adjusted, 2e5); near(s.loan, 140000); near(s.cost.tax, 250); assert.equal(s.cost.pmi, 0); });
await t('brief example: cost $300K, contribution $100K, sale $200K', () => {
  const d = gap.developer(200000, { ...G, amount: 100000 }); assert.equal(d.target, 200000); assert.equal(d.priceCut, 0); assert.equal(d.shortfallBefore, 100000);
  assert.equal(d.unfunded, 0); assert.equal(d.toSff, 0); assert.equal(d.other + d.equity + d.contribution, 300000);
});
await t('repayment priority changes who recovers capital, not the total', () => {
  const a = gap.developer(2e5, { ...G, amount: 1e5 }), b = gap.developer(2e5, { ...G, amount: 1e5, priority: 'sff' });
  assert.equal(b.toSff, 30000); assert.equal(b.equityShort, 30000); near(a.toOther + a.toEquity + a.toSff, b.toOther + b.toEquity + b.toSff);
});
await t('developer side: unfunded shortfall shown when the contribution is too small', () => assert.equal(gap.developer(2e5, { ...G, amount: 25000 }).unfunded, 75000));
await t('developer side: price falls only past the shortfall', () => { assert.equal(gap.scenario(2e5, 1, A, { ...G, structure: 'dev', amount: 120000 }).adjusted, 180000); });
await t('solver hits the income and price targets in every structure', () => {
  for (const structure of ['price', 'down', 'dev']) { const g = { ...G, structure }, x = gap.gapForIncome(2e5, 1, A, g, 5e4);
    near(gap.scenario(2e5, 1, A, { ...g, amount: x }).required, 5e4, 1); }
  near(gap.gapForPrice(2e5, 1, A, G, 150000), 50000, 1); near(gap.gapForPrice(2e5, 1, A, { ...G, structure: 'dev' }, 150000), 150000, 1);
  assert.equal(gap.gapForPrice(2e5, 1, A, { ...G, structure: 'down' }, 150000), null);
});
await t('eligibility never falls as the gap amount rises', () => { for (const structure of ['price', 'down', 'dev']) { let c = -1, u = -1;
  for (let x = 0; x <= 2e5; x += 1000) { const r = afford.count(R, gap.scenario(2e5, 1, A, { ...G, structure, amount: x }).required); assert.ok(r.conservative >= c && r.upper >= u); c = r.conservative; u = r.upper; } } });
await t('rental income: off, on, vacancy, collection, unit cap', () => {
  assert.equal(rental.monthly(3, A).counted, 0); near(rental.monthly(3, { ...A, rentOn: true }).counted, 2295);
  near(rental.monthly(3, { ...A, rentOn: true, vacancyPct: 10, collectionPct: 5 }).counted, 3060 * .9 * .95 * .75); assert.equal(rental.monthly(1, { ...A, rentOn: true }).counted, 0);
  assert.equal(rental.monthly(2, { ...A, rentedUnits: 9 }).rented, 1);
});
await t('every input changes the result', () => { const a = { ...A, rentOn: true, vacancyPct: 5, collectionPct: 5 }, b = gap.scenario(4e5, 3, a, G).required;
  for (const [k, v] of Object.entries({ ratePct: 7, years: 15, downPct: 10, taxPct: 2, insurance: 2500, pmiPct: 1, thresholdPct: 28, rentOn: false, rentedUnits: 1, rentPerUnit: 900, vacancyPct: 9, collectionPct: 9, treatmentPct: 50 }))
    assert.notEqual(gap.scenario(4e5, 3, { ...a, [k]: v }, G).required, b, k); });
await t('GEOID forms', () => { for (const v of [17031843400, '17031843400', '1400000US17031843400', 8434, '8434.00', 843400]) assert.equal(workbook.geoid(v), '17031843400'); assert.equal(workbook.geoid('9999'), null); });
vm.runInThisContext(fs.readFileSync(path.join(here, '../data/data.js'), 'utf8'));
const DATA = SFF.DATA, whole = tracts.place(DATA, 'all');
await t('published data: every workbook check passed and totals match the brief', () => {
  assert.equal(DATA.status, 'workbook'); assert.equal(DATA.tracts.length, 14); assert.ok(DATA.validation.every(v => v.status !== 'fail'));
  assert.deepEqual(whole.owner, O); assert.deepEqual(whole.renter, R);
});
/* expected values were recomputed from the workbook in Python, sharing no code with the dashboard */
const look = (place, k, a = {}, amount = 0) => { const ty = tracts.TYPES.find(x => x.key === k), s = gap.scenario(place.prices[ty.price].median, ty.units, { ...A, ...a }, { ...G, amount });
  const r = afford.count(place.renter, s.required), o = afford.count(place.owner, s.required); return [Math.round(s.required), r.conservative, r.upper, o.conservative, o.upper]; };
await t('published data: community results match the independent recalculation', () => {
  assert.deepEqual([whole.prices.sf.median, whole.prices.u2.median, whole.prices.u34.median], [200000, 265000, 280000]);
  assert.deepEqual(look(whole, 'sf'), [68454, 1757, 3120, 1735, 2328]); assert.deepEqual(look(whole, 'sf', {}, 75000), [44909, 3120, 5257, 2328, 2905]);
  assert.deepEqual(look(whole, 'u2'), [88860, 990, 1757, 1287, 1735]); assert.deepEqual(look(whole, 'u2', { rentOn: true }), [75090, 990, 1757, 1287, 1735]);
  assert.deepEqual(look(whole, 'u3', { rentOn: true }), [66029, 1757, 3120, 1735, 2328]); assert.deepEqual(look(whole, 'u4', { rentOn: true }), [52259, 1757, 3120, 1735, 2328]);
});
await t('published data: tract results match the independent recalculation', () => {
  const at = n => DATA.tracts.find(x => x.number === n);
  assert.deepEqual(look(at('2909'), 'sf'), [68454, 236, 558, 111, 201]); assert.deepEqual(look(at('2925'), 'sf'), [60448, 309, 534, 243, 330]);
  assert.deepEqual(look(at('8431'), 'sf'), [168207, 0, 77, 0, 97]); assert.deepEqual(look(at('8387'), 'u2'), [91214, 23, 106, 68, 174]);
  assert.deepEqual(look(at('2925'), 'u3'), [54798, 309, 534, 243, 330]); assert.deepEqual(look(at('8434'), 'u4'), [38944, 37, 134, 177, 199]);
  assert.equal(at('8386').prices.sf.median, null); assert.equal(at('8386').prices.sf.count, 0);
});

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sff-'));
const open = async v => { const f = path.join(tmp, v + '.xlsx'); execFileSync('python3', [path.join(here, 'make_synthetic_workbook.py'), f, v]);
  const b = fs.readFileSync(f); return workbook.load(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), v); };
for (const v of ['a', 'b']) await t(`loader reads synthetic workbook, layout ${v}`, async () => {
  const d = await open(v); const bad = d.validation.filter(x => x.status !== 'pass'); assert.deepEqual(bad, []);
  const c = tracts.community(d); assert.deepEqual(c.owner, O); assert.deepEqual(c.renter, R);
  assert.deepEqual([c.prices.sf.count, c.prices.u2.count, c.prices.u34.count], [134, 544, 243]); assert.equal(d.original.acsColumns.length, 222);
  assert.ok(d.tracts.every(x => ['sf', 'u2', 'u34'].every(k => !x.prices[k].recalculated)));
  const none = d.tracts.filter(x => x.prices.sf.count === 0); none.forEach(x => assert.equal(x.prices.sf.median, null));
});
await t('loader reports a blank count and a price discrepancy, and overwrites neither', async () => {
  const d = await open('c'); const f = d.validation.filter(x => x.status === 'fail').map(x => x.name).join('|');
  assert.match(f, /No missing income counts/); assert.match(f, /Two-unit medians/); assert.equal(d.tracts[1].owner[0], null);
  const i = 3, calc = d.original.u24Rows.slice(1).filter(r => workbook.geoid(r[4]) === d.tracts[i].geoid && r[3] === 2).map(r => r[2]);
  near(d.tracts[i].prices.u2.median, tracts.median(calc) + 5000);
});
await t('prohibited wording is absent from the page and scripts', () => {
  const bad = new RegExp('sub' + 'sid', 'i'); for (const dir of ['..', '../js', '../docs', '../data']) for (const f of fs.readdirSync(path.join(here, dir))) if (/\.(js|html|css|md|json)$/.test(f)) assert.ok(!bad.test(fs.readFileSync(path.join(here, dir, f), 'utf8')), f); });
console.log(`\n${n} tests passed`);
