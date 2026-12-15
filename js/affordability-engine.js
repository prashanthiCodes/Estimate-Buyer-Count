/* Required income, and how many households in each ACS income group reach it.
   A group the required income falls inside is UNCERTAIN: it is never split or allocated. */
(function (root) {
  'use strict';
  const SFF = root.SFF = root.SFF || {};

  const BINS5 = [
    { label: 'Below $25,000', short: '<$25K', lo: 0, hi: 25000 },
    { label: '$25,000–$50,000', short: '$25–50K', lo: 25000, hi: 50000 },
    { label: '$50,000–$75,000', short: '$50–75K', lo: 50000, hi: 75000 },
    { label: '$75,000–$100,000', short: '$75–100K', lo: 75000, hi: 100000 },
    { label: '$100,000 and above', short: '$100K+', lo: 100000, hi: Infinity }
  ];

  /* counted rent is added to household income, matching piti-calculator */
  function requiredIncome(monthlyTotal, countedRent, thresholdPct) {
    return Math.max(0, monthlyTotal / (thresholdPct / 100) - countedRent) * 12;
  }

  function classify(bin, required) {
    const r = Math.round(required * 100) / 100;
    if (bin.lo >= r) return 'eligible';
    if (bin.hi <= r) return 'ineligible';
    return 'uncertain';                        // includes the open-ended top group above $100,000
  }

  /* counts: households per bin. Any missing count makes the whole result unavailable, never zero. */
  function count(counts, required, bins) {
    bins = bins || BINS5;
    if (!counts || counts.length !== bins.length || counts.some(v => v == null || !isFinite(v))) return null;
    const r = { eligible: 0, uncertain: 0, ineligible: 0, total: 0, byBin: [] };
    bins.forEach((b, i) => {
      const c = classify(b, required);
      r[c] += counts[i]; r.total += counts[i]; r.byBin.push({ bin: b, n: counts[i], status: c });
    });
    r.conservative = r.eligible;               // every household in these groups clears the income
    r.upper = r.eligible + r.uncertain;        // if every uncertain household also cleared it
    return r;
  }

  /* owners and renters are separate households, so adding them never counts one twice */
  function combine(a, b) {
    if (!a || !b) return a || b || null;
    const r = {};
    ['eligible', 'uncertain', 'ineligible', 'total', 'conservative', 'upper'].forEach(k => { r[k] = a[k] + b[k]; });
    return r;
  }

  SFF.afford = { BINS5, requiredIncome, classify, count, combine };
})(typeof window !== 'undefined' ? window : globalThis);
