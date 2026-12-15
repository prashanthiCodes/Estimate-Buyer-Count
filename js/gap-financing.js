/* Financial-gap structures. Three separate mechanics, never blended:
   'price'  buyer side: the amount lowers what the buyer pays
   'down'   buyer side: the price stays, the amount reduces the buyer's loan
   'dev'    developer side: the amount fills the development shortfall first; only what is left can lower the price */
(function (root) {
  'use strict';
  const SFF = root.SFF = root.SFF || {};

  /* g: { amount, devCost, equity, sellPct, priority: 'equity'|'sff', months } */
  function developer(price, g) {
    const keep = 1 - g.sellPct / 100;
    const contribution = Math.min(g.amount, g.devCost);
    const breakEven = keep > 0 ? (g.devCost - contribution) / keep : Infinity;  // price at which the other sources are made whole
    const target = Math.min(price, breakEven);                                  // never above the reference price
    const shortfallBefore = Math.max(0, g.devCost - price * keep);              // gap amount absorbed before the price can move
    const equity = Math.min(g.equity, g.devCost - contribution);
    const other = g.devCost - contribution - equity;
    const proceeds = target * keep;
    let left = proceeds;
    const pay = amt => { const p = Math.min(left, amt); left -= p; return p; };
    const toOther = pay(other);
    let toEquity, toSff;
    if (g.priority === 'sff') { toSff = pay(contribution); toEquity = pay(equity); }
    else { toEquity = pay(equity); toSff = pay(contribution); }
    return {
      devCost: g.devCost, contribution, equity, other, target, breakEven, proceeds,
      toOther, toEquity, toSff, surplus: left,
      unrecovered: contribution - toSff,
      equityShort: equity - toEquity, otherShort: other - toOther,
      unfunded: Math.max(0, (other - toOther) + (equity - toEquity)),
      shortfallBefore, priceCut: price - target, months: g.months
    };
  }

  /* one complete scenario: price + assumptions + gap structure -> payment and required income */
  function scenario(price, units, a, g) {
    const d = a.downPct / 100, amount = Math.max(0, g.amount || 0);
    let adjusted = price, loan, dev = null;
    if (g.structure === 'dev') {
      dev = developer(price, Object.assign({}, g, { amount }));
      adjusted = dev.target; loan = adjusted * (1 - d);
    } else if (g.structure === 'down') {
      loan = Math.max(0, price * (1 - d) - amount);
    } else {
      adjusted = Math.max(0, price - amount); loan = adjusted * (1 - d);
    }
    const cost = SFF.mortgage.monthlyCost(adjusted, loan, a);
    const rent = SFF.rental.monthly(units, a);
    const required = SFF.afford.requiredIncome(cost.total, rent.counted, a.thresholdPct);
    return { price, amount, adjusted, loan, cost, rent, required, dev };
  }

  /* smallest gap amount that brings a test to true (required income and price both fall as the amount rises) */
  function solve(price, units, a, g, test, max) {
    const at = amount => scenario(price, units, a, Object.assign({}, g, { amount }));
    if (test(at(0))) return 0;
    let lo = 0, hi = max || (g.structure === 'dev' ? g.devCost : price);
    if (!test(at(hi))) return null;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (test(at(m))) hi = m; else lo = m; }
    return hi;
  }
  const gapForIncome = (price, units, a, g, income) => solve(price, units, a, g, s => s.required <= income + 0.005);
  const gapForPrice = (price, units, a, g, target) => solve(price, units, a, g, s => s.adjusted <= target + 0.005);

  SFF.gap = { developer, scenario, gapForIncome, gapForPrice };
})(typeof window !== 'undefined' ? window : globalThis);
