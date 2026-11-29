/* Savings calculator logic. Pure, no DOM. Loaded in the browser and by node tests. */
(function (root) {
  'use strict';

  const MONTHS_PER_YEAR = 12;
  const SHADOW_CUT_SHARE = 0.5; // half of expensed subscriptions cancelled or moved to company plans
  const MAX_COUNT = 1e6;
  const MAX_MONEY = 1e9;

  /** Made-up 300-person firm. Seat prices are placeholders, not list prices. */
  const EXAMPLE_INPUT = Object.freeze({
    seats: Object.freeze([
      Object.freeze({ name: 'ChatGPT Business', count: 120, price: 25, activePct: 55 }),
      Object.freeze({ name: 'Microsoft 365 Copilot', count: 80, price: 28, activePct: 60 }),
      Object.freeze({ name: 'Claude Team', count: 40, price: 25, activePct: 65 }),
      Object.freeze({ name: 'Cursor Business', count: 25, price: 40, activePct: 70 }),
    ]),
    duplicatePeople: 30,
    droppedSeatPrice: 25,
    expensedMonthly: 1200,
    apiMonthly: 3000,
    apiCutPct: 30,
    auditFee: 6500,
  });

  /**
   * @param {unknown} value
   * @param {number} max
   * @returns {number} finite number clamped to [0, max]
   */
  function clamp(value, max) {
    if (value === '' || value === null || value === undefined) return 0;
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.min(Math.max(n, 0), max);
  }

  function sum(values) {
    return values.reduce((acc, v) => acc + v, 0);
  }

  /**
   * @param {object} input see EXAMPLE_INPUT for the shape
   * @returns {Readonly<{yearly: Readonly<{idle:number, duplicates:number, shadow:number, api:number, total:number}>,
   *   currentSpendYearly:number, share:number, paybackMonths:(number|null)}>}
   */
  function computeSavings(input) {
    const source = input || {};
    const seats = (Array.isArray(source.seats) ? source.seats : []).map((s) => ({
      count: clamp(s && s.count, MAX_COUNT),
      price: clamp(s && s.price, MAX_MONEY),
      active: clamp(s && s.activePct, 100) / 100,
    }));

    const seatSpendMonthly = sum(seats.map((s) => s.count * s.price));
    const idleMonthly = sum(seats.map((s) => s.count * (1 - s.active) * s.price));
    const duplicatesMonthly =
      clamp(source.duplicatePeople, MAX_COUNT) * clamp(source.droppedSeatPrice, MAX_MONEY);
    const expensedMonthly = clamp(source.expensedMonthly, MAX_MONEY);
    const apiSpendMonthly = clamp(source.apiMonthly, MAX_MONEY);
    const shadowMonthly = expensedMonthly * SHADOW_CUT_SHARE;
    const apiSavingMonthly = (apiSpendMonthly * clamp(source.apiCutPct, 100)) / 100;
    const fee = clamp(source.auditFee, MAX_MONEY);

    const yearly = Object.freeze({
      idle: idleMonthly * MONTHS_PER_YEAR,
      duplicates: duplicatesMonthly * MONTHS_PER_YEAR,
      shadow: shadowMonthly * MONTHS_PER_YEAR,
      api: apiSavingMonthly * MONTHS_PER_YEAR,
      total: (idleMonthly + duplicatesMonthly + shadowMonthly + apiSavingMonthly) * MONTHS_PER_YEAR,
    });
    const currentSpendYearly = (seatSpendMonthly + expensedMonthly + apiSpendMonthly) * MONTHS_PER_YEAR;

    return Object.freeze({
      yearly,
      currentSpendYearly,
      share: currentSpendYearly > 0 ? yearly.total / currentSpendYearly : 0,
      paybackMonths: yearly.total > 0 ? fee / (yearly.total / MONTHS_PER_YEAR) : null,
    });
  }

  const api = Object.freeze({ computeSavings, EXAMPLE_INPUT });
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.SeatcountCalc = api;
  }
})(typeof self !== 'undefined' ? self : this);
