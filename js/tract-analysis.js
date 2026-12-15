/* Geography: tract list, price lookup, and the same model run tract by tract. */
(function (root) {
  'use strict';
  const SFF = root.SFF = root.SFF || {};

  const TRACTS = ['17031290900', '17031291200', '17031291600', '17031292200', '17031292400', '17031292500', '17031838600',
    '17031838700', '17031841500', '17031843000', '17031843100', '17031843300', '17031843400', '17031844700']
    .map(g => ({ geoid: g, number: g.slice(5, 9), name: 'Tract ' + g.slice(5, 9) }));

  /* three- and four-unit homes share one reference price; separate medians are not supplied */
  const TYPES = [
    { key: 'sf', label: 'Single-family', noun: 'single-family home', units: 1, price: 'sf' },
    { key: 'u2', label: 'Two-unit', noun: 'two-unit building', units: 2, price: 'u2' },
    { key: 'u3', label: 'Three-unit', noun: 'three-unit building', units: 3, price: 'u34' },
    { key: 'u4', label: 'Four-unit', noun: 'four-unit building', units: 4, price: 'u34' }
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

  SFF.tracts = { TRACTS, TYPES, PRICE_CATS, sample, sum, median, community, place };
})(typeof window !== 'undefined' ? window : globalThis);
