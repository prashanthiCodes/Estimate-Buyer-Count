/* Geography: tract list, property types, community totals, and a quiet integrity check on the data. */
(function (root) {
  'use strict';
  const SFF = root.SFF = root.SFF || {};

  const TRACTS = ['17031290900', '17031291200', '17031291600', '17031292200', '17031292400', '17031292500', '17031838600',
    '17031838700', '17031841500', '17031843000', '17031843100', '17031843300', '17031843400', '17031844700']
    .map(g => ({ geoid: g, number: g.slice(5, 9), name: 'Tract ' + g.slice(5, 9) }));

  /* three- and four-unit homes are one type because they share one reference price.
     units = most units the type can have; rented = units rented out unless the user changes it */
  const TYPES = [
    { key: 'sf', label: 'Single Family Homes', noun: 'single-family home', units: 1, rented: 0, price: 'sf' },
    { key: 'u2', label: '2 Unit', noun: '2-unit building', units: 2, rented: 1, price: 'u2' },
    { key: 'u34', label: '3 or 4 Unit', noun: '3- or 4-unit building', units: 4, rented: 2, price: 'u34' }
  ];
  const PRICE_CATS = { sf: 'Single-family', u2: 'Two-unit', u34: 'Three-/four-unit combined' };

  /* display thresholds for small samples: a presentation choice, documented in docs/methodology.md */
  function sample(n) {
    if (n == null) return null;
    if (n < 5) return { level: 'very-low', text: 'Very few sales' };
    if (n < 10) return { level: 'low', text: 'Few sales' };
    return { level: 'ok', text: '' };
  }

  const sum = a => a.some(v => v == null) ? null : a.reduce((x, y) => x + y, 0);
  function median(v) {
    if (!v.length) return null;
    const s = v.slice().sort((a, b) => a - b), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /* community totals come from the tract records whenever those are loaded */
  function community(data) {
    if (!data.tracts) return data.community;
    const add = k => [0, 1, 2, 3, 4].map(i => sum(data.tracts.map(t => t[k] ? t[k][i] : null)));
    return { owner: add('owner'), renter: add('renter'), prices: data.pooledPrices };
  }
  function place(data, geoid) {
    if (!geoid || geoid === 'all') return Object.assign({ name: 'North Lawndale' }, community(data));
    return (data.tracts || []).find(t => t.geoid === geoid) || null;
  }

  /* runs when the page opens; problems go to the browser console, and missing values stay missing on the page */
  function verify(data) {
    const bad = [], t = data.tracts || [];
    if (t.length !== TRACTS.length || TRACTS.some(x => t.filter(y => y.geoid === x.geoid).length !== 1)) bad.push('tract list is not the 14 North Lawndale tracts');
    t.forEach(x => {
      ['owner', 'renter'].forEach(k => { if (!x[k] || x[k].length !== 5 || x[k].some(v => typeof v !== 'number' || v < 0)) bad.push(x.name + ': ' + k + ' income counts incomplete'); });
      Object.keys(PRICE_CATS).forEach(k => { const p = x.prices && x.prices[k]; if (!p || (p.median == null) !== !p.count) bad.push(x.name + ': ' + k + ' price and sales count disagree'); });
    });
    Object.keys(PRICE_CATS).forEach(k => { if (!data.pooledPrices || sum(t.map(x => x.prices[k].count)) !== data.pooledPrices[k].count) bad.push(k + ': tract sales do not add up to the community total'); });
    return bad;
  }

  SFF.tracts = { verify, TRACTS, TYPES, PRICE_CATS, sample, sum, median, community, place };
})(typeof window !== 'undefined' ? window : globalThis);
