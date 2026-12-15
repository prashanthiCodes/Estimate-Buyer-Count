/* Reads North_Lawndale_2024_14_Tracts_ACS_and_Sales.xlsx (no outside library, nothing leaves the browser),
   validates it, and returns the dataset the dashboard runs on. tools/build-data.mjs uses this same file. */
(function (root) {
  'use strict';
  const SFF = root.SFF = root.SFF || {};

  /* ---------- .xlsx reader: zip + sheet XML -> arrays of cell values ---------- */
  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), td = new TextDecoder();
    let e = buf.byteLength - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('This file is not a readable .xlsx workbook.');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const files = {};
    for (let i = 0; i < n; i++) {
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true),
        nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true),
        off = dv.getUint32(p + 42, true), name = td.decode(u8.subarray(p + 46, p + 46 + nl));
      files[name] = async () => {
        const s = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
        const raw = u8.subarray(s, s + size);
        if (method === 0) return td.decode(raw);
        return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      };
      p += 46 + nl + xl + cl;
    }
    return files;
  }
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const unesc = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, k) =>
    k[0] === '#' ? String.fromCodePoint(k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : +k.slice(1)) : (ENT[k] || m));
  const texts = x => unesc([...x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''));
  const attr = (s, k) => { const m = new RegExp('(?:^|\\s)' + k + '="([^"]*)"').exec(s); return m ? unesc(m[1]) : null; };
  const colIndex = ref => [...ref.replace(/\d+/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

  async function readXlsx(buf) {
    const f = await unzip(buf);
    if (!f['xl/workbook.xml']) throw new Error('This file is not a readable .xlsx workbook.');
    const wb = await f['xl/workbook.xml'](), rels = await f['xl/_rels/workbook.xml.rels']();
    const target = {};
    for (const m of rels.matchAll(/<Relationship\b([^>]*)>/g)) target[attr(m[1], 'Id')] = attr(m[1], 'Target');
    const shared = f['xl/sharedStrings.xml']
      ? [...(await f['xl/sharedStrings.xml']()).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => texts(m[1] || '')) : [];
    const sheets = {};
    for (const m of wb.matchAll(/<sheet\b([^>]*)>/g)) {
      const t = target[attr(m[1], 'r:id')]; if (!t) continue;
      const part = f[t[0] === '/' ? t.slice(1) : 'xl/' + t]; if (!part) continue;
      const rows = [];
      for (const r of (await part()).matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
        const row = []; let next = 0;
        for (const c of (r[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
          const ref = attr(c[1], 'r'), i = ref ? colIndex(ref) : next, type = attr(c[1], 't'), body = c[2] || '';
          next = i + 1;
          const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body);
          let val = null;
          if (type === 'inlineStr') val = texts(body);
          else if (v) val = type === 's' ? shared[+v[1]] : type === 'str' ? unesc(v[1]) : type === 'e' ? null
            : type === 'b' ? v[1] === '1' : Number(v[1]);
          row[i] = val === '' ? null : val;
        }
        rows.push(Array.from(row, x => x === undefined ? null : x));
      }
      sheets[attr(m[1], 'name')] = rows;
    }
    return sheets;
  }

  /* ---------- helpers ---------- */
  const KNOWN = new Set(SFF.tracts.TRACTS.map(t => t.geoid));
  /* accepts 17031843400, "1400000US17031843400", 843400, 8434, "8434.00"; returns an 11-digit GEOID or null */
  function geoid(v) {
    if (v == null) return null;
    const s = String(v).trim().replace(/^.*US/, '').replace(/\.0+$/, '');
    if (/^\d{11}$/.test(s)) return s;
    const t = s.replace(/\D/g, '');
    const c = t.length === 4 ? '17031' + t + '00' : t.length === 6 ? '17031' + t : null;
    return c && KNOWN.has(c) ? c : null;
  }
  /* blank or non-numeric stays null, never zero */
  const num = v => {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v !== 'string') return null;
    const s = v.replace(/[$,\s]/g, '');
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
  };
  const lc = v => v == null ? '' : String(v).trim().toLowerCase();

  function headerRow(rows, test) {
    const i = rows.slice(0, 25).findIndex(test);
    if (i < 0) return null;
    return { i, head: rows[i].map(v => v == null ? '' : String(v).trim()), body: rows.slice(i + 1).filter(r => r.some(v => v != null)) };
  }
  /* the column holding the most recognizable North Lawndale tract ids */
  function tractColumn(rows) {
    const hits = [];
    rows.forEach(r => r.forEach((v, i) => { if (KNOWN.has(geoid(v))) hits[i] = (hits[i] || 0) + 1; }));
    let best = -1; hits.forEach((n, i) => { if (best < 0 || n > hits[best]) best = i; });
    return best;
  }

  const OWN = ['Own_HH_Inc_LT_25K_E', 'Own_HH_Inc_25K_50K_E', 'Own_HH_Inc_50K_75K_E', 'Own_HH_Inc_75K_100K_E', 'Own_HH_Inc_100K_More_E'];
  const RENT = OWN.map(s => s.replace('Own', 'Rent'));
  const SHEETS = { acs: 'ACS_2024_14_Tracts', sfh: 'SFH_Sales', u24: 'TwoFour_Sales', list: 'Tract_List', readme: 'Read_Me', med: '2020_2024_Tract_Median_Prices' };
  const EXPECT = { total: 12307, owner: 3277, renter: 9030, own: [372, 577, 593, 448, 1287], rent: [3773, 2137, 1363, 767, 990], sf: 134, u2: 544, u34: 243, cols: 222 };

  /* ---------- sheets -> dataset + validation report ---------- */
  function build(sheets, fileName) {
    const { TRACTS, median, sum } = SFF.tracts, log = [];
    const check = (group, name, ok, detail) => { log.push({ group, name, status: ok === true ? 'pass' : ok === false ? 'fail' : 'note', detail: detail || '' }); return ok; };
    const same = (a, b) => a.length === b.length && a.every((v, i) => v != null && Math.abs(v - b[i]) < 0.5);
    const fmt = n => n == null ? 'missing' : n.toLocaleString('en-US');

    const found = k => Object.keys(sheets).find(s => s.trim().toLowerCase() === SHEETS[k].toLowerCase());
    const absent = Object.keys(SHEETS).filter(k => !found(k));
    check('Workbook', 'All six worksheets present', !absent.length, absent.length ? 'Not found: ' + absent.map(k => SHEETS[k]).join(', ') : '');
    ['acs', 'sfh', 'u24'].forEach(k => { if (!found(k)) throw new Error(`Worksheet "${SHEETS[k]}" was not found. Sheets in this file: ${Object.keys(sheets).join(', ')}.`); });

    /* ACS */
    const A = headerRow(sheets[found('acs')], r => OWN.concat(RENT).every(c => r.some(v => lc(v) === lc(c))));
    if (!A) throw new Error(`The ten income columns (for example ${OWN[0]}) were not found in ${SHEETS.acs}.`);
    const gi = tractColumn(A.body), at = c => A.head.findIndex(h => lc(h) === lc(c));
    if (gi < 0) throw new Error(`No North Lawndale tract ids were found in ${SHEETS.acs}.`);
    const acsRows = A.body.filter(r => geoid(r[gi])), ids = acsRows.map(r => geoid(r[gi]));
    check('ACS', 'Exactly 14 tract records', acsRows.length === 14, `${acsRows.length} records`);
    check('ACS', 'GEOIDs are unique and match the 14 tracts', new Set(ids).size === ids.length && TRACTS.every(t => ids.includes(t.geoid)),
      TRACTS.filter(t => !ids.includes(t.geoid)).map(t => t.name + ' missing').join(', '));
    const nCols = A.head.filter(Boolean).length;
    check('ACS', 'All original columns read', nCols === EXPECT.cols ? true : null, `${nCols} columns (brief says ${EXPECT.cols})`);

    const tracts = TRACTS.map(t => {
      const r = acsRows.find(x => geoid(x[gi]) === t.geoid) || [];
      return Object.assign({}, t, { owner: OWN.map(c => num(r[at(c)])), renter: RENT.map(c => num(r[at(c)])), prices: {} });
    });
    const blanks = tracts.flatMap(t => t.owner.concat(t.renter)).filter(v => v == null).length;
    check('ACS', 'No missing income counts', !blanks, blanks ? `${blanks} blank cells kept as missing, not zero` : '');

    /* household totals: find the workbook's own total columns, then compare them with the income groups */
    const own = tracts.map(t => sum(t.owner)), ren = tracts.map(t => sum(t.renter)), all = own.map((v, i) => v == null || ren[i] == null ? null : v + ren[i]);
    const column = i => tracts.map(t => { const r = acsRows.find(x => geoid(x[gi]) === t.geoid); return r ? num(r[i]) : null; });
    const isBin = h => OWN.concat(RENT).some(c => lc(c) === lc(h));
    [['Owner income groups add up to the owner total', own, /own/i], ['Renter income groups add up to the renter total', ren, /rent/i],
      ['Owners plus renters equal total households', all, /tot|hh|house|occ/i]].forEach(([name, calc, re]) => {
      const c = A.head.map((h, i) => ({ h, i })).filter(x => x.h && !isBin(x.h) && same(column(x.i), calc));
      const hit = c.find(x => re.test(x.h)) || c[0];
      check('ACS', name, hit ? true : null, hit ? `Matches column ${hit.h} in all 14 tracts`
        : 'No workbook column equals the sum in every tract. Check the total columns by hand.');
    });
    const colSum = k => [0, 1, 2, 3, 4].map(i => sum(tracts.map(t => t[k][i])));
    const so = colSum('owner'), sr = colSum('renter');
    check('ACS', 'Community totals match the project brief', same(so, EXPECT.own) && same(sr, EXPECT.rent),
      `${fmt(sum(so))} owners, ${fmt(sum(sr))} renters (brief: ${fmt(EXPECT.owner)} and ${fmt(EXPECT.renter)})`);

    /* sales */
    function sales(k, unitsNeeded) {
      const S = headerRow(sheets[found(k)], r => r.some(v => lc(v) === 'hp') && r.some(v => lc(v) === 'tract_fips_2020'));
      if (!S) throw new Error(`Columns hp and TRACT_FIPS_2020 were not found in ${SHEETS[k]}.`);
      const ix = c => S.head.findIndex(h => lc(h) === c.toLowerCase());
      if (unitsNeeded && ix('House_Units') < 0) throw new Error(`Column House_Units was not found in ${SHEETS[k]}.`);
      return S.body.map(r => ({ geoid: geoid(r[ix('TRACT_FIPS_2020')]), price: num(r[ix('hp')]), units: ix('House_Units') < 0 ? null : num(r[ix('House_Units')]),
        year: ix('Doc_Year') < 0 ? null : num(r[ix('Doc_Year')]), deed: ix('Doc_Num') < 0 ? null : r[ix('Doc_Num')] }));
    }
    const sfh = sales('sfh'), u24 = sales('u24', true);
    const cats = { sf: sfh, u2: u24.filter(r => r.units === 2), u34: u24.filter(r => r.units === 3 || r.units === 4) };
    const names = SFF.tracts.PRICE_CATS, recs = sfh.concat(u24);
    Object.keys(cats).forEach(k => check('Sales', `${names[k]} transactions`, cats[k].length === EXPECT[k], `${cats[k].length} records (brief: ${EXPECT[k]})`));
    const odd = u24.length - cats.u2.length - cats.u34.length;
    check('Sales', 'Every two-to-four-unit sale has 2, 3 or 4 units', !odd, odd ? `${odd} records with another unit count` : '');
    const stray = recs.filter(r => !KNOWN.has(r.geoid)).length, noPrice = recs.filter(r => r.price == null).length;
    check('Sales', 'Every sale matches one of the 14 tracts', !stray, stray ? `${stray} records outside the tract list` : '');
    check('Sales', 'Every sale has a price', !noPrice, noPrice ? `${noPrice} records without a price` : '');
    const years = [...new Set(recs.map(r => r.year).filter(y => y != null))].sort();
    check('Sales', 'Full transaction period kept, no year filter', years.length > 1 ? true : null, years.length ? `Years in the records: ${years.join(', ')}` : 'Doc_Year not found');

    /* one deed can cover several buildings; each row then carries the price of the whole package. Reported, not changed. */
    const deeds = {}; recs.forEach(r => { if (r.deed != null) deeds[r.deed] = (deeds[r.deed] || 0) + 1; });
    const multi = Object.values(deeds).filter(n => n > 1);
    if (Object.keys(deeds).length) check('Sales', 'Each sale covers one property', multi.length ? null : true, multi.length ? `${multi.length} deeds cover several properties (${multi.reduce((a, b) => a + b, 0)} rows). Each row shows the price of the whole package. They are kept, as in the supplied medians.` : '');

    const recalc = {}, pooled = {};
    Object.keys(cats).forEach(k => {
      recalc[k] = TRACTS.map(t => { const v = cats[k].filter(r => r.geoid === t.geoid && r.price != null).map(r => r.price); return { median: median(v), count: v.length }; });
      const v = cats[k].filter(r => KNOWN.has(r.geoid) && r.price != null).map(r => r.price);
      pooled[k] = { median: median(v), count: v.length };
    });

    /* supplied median sheet: authoritative. Columns are matched by name, then by value when names are unclear. */
    const supplied = {}; let medNote = '';
    if (found('med')) {
      const rows = sheets[found('med')], mi = tractColumn(rows), first = rows.findIndex(r => KNOWN.has(geoid(r[mi])));
      if (mi >= 0 && first > 0) {
        const above = rows.slice(Math.max(0, first - 2), first);
        const width = Math.max(...rows.map(r => r.length));
        /* carry a merged group heading across the columns it spans */
        const heads = Array.from({ length: width }, (_, i) => above.map((r, ri) => {
          if (r[i] != null) return String(r[i]);
          if (ri === above.length - 1) return '';
          let j = i; while (j >= 0 && r[j] == null) j--;
          return j > mi ? String(r[j]) : '';
        }).join(' ').replace(/20\d\d/g, ' '));
        const value = i => TRACTS.map(t => { const r = rows.find(x => geoid(x[mi]) === t.geoid); return r ? num(r[i]) : null; });
        const typeOf = h => /sfh|single|\bsf\b|sf_/i.test(h) ? 'sf'
          : /three|3\D{0,12}4|34|four(?!.*two)/i.test(h) && !/two.{0,6}four|2\D{1,4}4/i.test(h) ? 'u34'
          : /two|duplex|2/i.test(h) && !/four|4/i.test(h) ? 'u2' : null;
        const close = (a, b) => a.every((v, i) => (v == null || (b[i] === 0 && v === 0)) ? (b[i] == null || b[i] === 0) : b[i] != null && Math.abs(v - b[i]) <= 1);
        Object.keys(cats).forEach(k => {
          const pick = kind => {
            const named = heads.map((h, i) => ({ h, i })).filter(x => x.i !== mi && typeOf(x.h) === k
              && (kind === 'median' ? /med/i.test(x.h) : !/med|mean|avg|average|min|max/i.test(x.h) && /count|sales|trans|num|obs|^n\b|_n\b|\bn_|\bn\b|#/i.test(x.h)));
            const target = recalc[k].map(x => x[kind]);
            const byValue = () => heads.map((h, i) => i).filter(i => i !== mi && value(i).some(v => v != null) && close(value(i), target))[0];
            if (named.length) return (named.find(x => close(value(x.i), target)) || named[0]).i;
            return byValue();
          };
          const m = pick('median'), c = pick('count');
          if (m !== undefined) supplied[k] = { median: value(m), count: c === undefined ? null : value(c), cols: [heads[m].trim(), c === undefined ? '' : heads[c].trim()] };
        });
      } else medNote = 'The sheet layout was not recognized.';
    } else medNote = 'The sheet is not in this workbook.';

    Object.keys(cats).forEach(k => {
      const s = supplied[k];
      const diffs = [];
      TRACTS.forEach((t, i) => {
        const calc = recalc[k][i], m = s ? s.median[i] : null, c = s && s.count ? s.count[i] : null;
        const blankMedian = m == null || (m === 0 && !calc.count);
        if (s) {
          if (blankMedian !== (calc.median == null) || (!blankMedian && Math.abs(m - calc.median) > 1)) diffs.push(`${t.name}: sheet ${blankMedian ? 'blank' : '$' + fmt(m)}, recalculated ${calc.median == null ? 'none' : '$' + fmt(calc.median)}`);
          if (s.count && (c || 0) !== calc.count) diffs.push(`${t.name}: sheet count ${c == null ? 'blank' : c}, recalculated ${calc.count}`);
        }
        /* the supplied figure is shown even when it disagrees; the disagreement is reported, not overwritten */
        tracts[i].prices[k] = s ? { median: blankMedian ? null : m, count: c == null ? calc.count : c } : { median: calc.median, count: calc.count, recalculated: true };
      });
      check('Prices', `${names[k]} medians and counts match the supplied summary`, s ? (s.count ? !diffs.length : (diffs.length ? false : null)) : null,
        s ? (diffs.join('; ') || (s.count ? '' : 'Medians match. Count column not recognized, so counts come from the records.')) : `Summary not used: ${medNote || 'column not recognized.'} Medians recalculated from the records.`);
    });

    return {
      status: 'workbook', source: fileName || 'workbook', tracts, pooledPrices: pooled, validation: log,
      original: { acsColumns: A.head, acsRows, sfhRows: sheets[found('sfh')], u24Rows: sheets[found('u24')] }
    };
  }

  async function load(buf, name) { return build(await readXlsx(buf), name); }
  /* what the dashboard needs, without the bulky original rows */
  function slim(d) { const o = Object.assign({}, d); delete o.original; return o; }
  SFF.workbook = { load, build, readXlsx, geoid, slim };
})(typeof window !== 'undefined' ? window : globalThis);
