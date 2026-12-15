/* Financial gap: every dollar lowers the buyer's purchase price. Payment and required income are then worked out again
   from that lower price, with the same assumptions in every scenario. */
(function (root) {
  'use strict';
  const SFF = root.SFF = root.SFF || {};

  /* price = original price, units = units in the building, a = mortgage and rent assumptions, amount = gap amount */
  function scenario(price, units, a, amount) {
    const gap = Math.max(0, amount || 0);
    const adjusted = Math.max(0, price - gap);
    const downPayment = adjusted * a.downPct / 100;
    const loan = adjusted - downPayment;
    const cost = SFF.mortgage.monthlyCost(adjusted, loan, a);
    const rent = SFF.rental.monthly(units, a);
    const required = SFF.afford.requiredIncome(cost.total, rent.counted, a.thresholdPct);
    return { price, amount: gap, capped: gap > price, adjusted, downPayment, loan, cost, rent, required };
  }

  SFF.gap = { scenario };
})(typeof window !== 'undefined' ? window : globalThis);
