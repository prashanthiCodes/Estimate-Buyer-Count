/* node tools/build-data.mjs path/to/North_Lawndale_2024_14_Tracts_ACS_and_Sales.xlsx
   Validates the workbook and writes data/data.js plus traceable JSON copies of the source rows. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
for (const f of ['tract-analysis', 'workbook-loader']) await import('../js/' + f + '.js');
const file = process.argv[2], out = process.argv.slice(3).find(x => !x.startsWith('--')) || path.join(root, 'data');
if (!file) { console.error('Usage: node tools/build-data.mjs <workbook.xlsx> [output folder]'); process.exit(2); }
const b = fs.readFileSync(file);
const d = await SFF.workbook.load(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), path.basename(file));
const mark = { pass: 'PASS ', fail: 'FAIL ', note: 'CHECK' };
d.validation.forEach(v => console.log(mark[v.status], `[${v.group}]`, v.name, v.detail ? '- ' + v.detail : ''));
const rows = (head, body) => body.map(r => Object.fromEntries(head.map((h, i) => [h || 'col_' + (i + 1), r[i] ?? null])));
const w = (n, s) => { fs.writeFileSync(path.join(out, n), s); console.log('wrote', n); };
w('data.js', `/* GENERATED from ${path.basename(file)} by tools/build-data.mjs. Do not edit. */\nSFF.DATA = ${JSON.stringify(SFF.workbook.slim(d))};\n`);
w('acs_2024_tracts.json', JSON.stringify(rows(d.original.acsColumns, d.original.acsRows), null, 1));
w('property_prices_2020_2024.json', JSON.stringify({ tracts: d.tracts.map(t => ({ GEOID: t.geoid, TRACT_NUMBER: t.number, DISPLAY_NAME: t.name, COMMUNITY: 'North Lawndale', prices: t.prices })), pooled: d.pooledPrices }, null, 1));
/* Sale-by-sale records (parcel numbers, coordinates, prices) are not needed by the page. They are written only on request,
   so they are not published by accident. */
if (process.argv.includes('--with-sales')) { w('sfh_sales.json', JSON.stringify(d.original.sfhRows)); w('twofour_sales.json', JSON.stringify(d.original.u24Rows)); }
process.exitCode = d.validation.some(v => v.status === 'fail') ? 1 : 0;
