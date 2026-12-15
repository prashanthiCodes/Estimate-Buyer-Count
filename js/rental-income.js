/* Rent from the units the buyer does not occupy (two-, three- and four-unit buildings). */
(function (root) {
  'use strict';
  const SFF = root.SFF = root.SFF || {};

  /* a: { rentOn, rentedUnits, rentPerUnit, vacancyPct, collectionPct, treatmentPct }; units = units in the building */
  function monthly(units, a) {
    const rented = Math.max(0, Math.min(units - 1, a.rentedUnits == null ? units - 1 : a.rentedUnits));
    const gross = rented * a.rentPerUnit;
    const collected = gross * (1 - a.vacancyPct / 100) * (1 - a.collectionPct / 100);
    return { rented, gross, collected, counted: a.rentOn && units > 1 ? collected * a.treatmentPct / 100 : 0 };
  }

  SFF.rental = { monthly };
})(typeof window !== 'undefined' ? window : globalThis);
