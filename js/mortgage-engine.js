/* Mortgage, tax, insurance and PMI math. No DOM, no D3: runs in the browser and in Node.
   Same formulas as piti-calculator/piti.js so the two tools agree (checked in tests/run-tests.mjs). */
(function (root) {
  'use strict';
  const SFF = root.SFF = root.SFF || {};

  /* monthly payment per dollar borrowed, fully amortizing */
  function paymentFactor(monthlyRate, months) {
    if (monthlyRate === 0) return 1 / months;
    const g = Math.pow(1 + monthlyRate, months);
    return monthlyRate * g / (g - 1);
  }

  /* a: { ratePct, years, taxPct, insurance, pmiPct }. price = what the buyer pays; loan = amount financed */
  function monthlyCost(price, loan, a) {
    const principalInterest = loan * paymentFactor(a.ratePct / 100 / 12, a.years * 12);
    const tax = price * a.taxPct / 100 / 12;
    const insurance = a.insurance / 12;
    const ltv = price > 0 ? loan / price : 0;
    const pmi = ltv > 0.8 + 1e-9 ? loan * a.pmiPct / 100 / 12 : 0;   // estimated only when under 20% down
    return { principalInterest, tax, insurance, pmi, ltv, total: principalInterest + tax + insurance + pmi };
  }

  SFF.mortgage = { paymentFactor, monthlyCost };
})(typeof window !== 'undefined' ? window : globalThis);
