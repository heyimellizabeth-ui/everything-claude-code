'use strict';
// Run: node projects/ai-spend-audit/tests/calc.test.js
const assert = require('assert');
const { computeSavings, EXAMPLE_INPUT } = require('../js/calc.js');

let failures = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ok  ${name}`);
  } catch (err) {
    failures += 1;
    console.error(`  FAIL ${name}\n       ${err.message}`);
  }
}

test('example firm matches the figures printed in the hero ledger', () => {
  const r = computeSavings(EXAMPLE_INPUT);
  assert.strictEqual(Math.round(r.yearly.idle), 34752);
  assert.strictEqual(Math.round(r.yearly.duplicates), 9000);
  assert.strictEqual(Math.round(r.yearly.shadow), 7200);
  assert.strictEqual(Math.round(r.yearly.api), 10800);
  assert.strictEqual(Math.round(r.yearly.total), 61752);
  assert.strictEqual(Math.round(r.currentSpendYearly), 137280);
  assert.strictEqual(Math.round(r.share * 100), 45);
  assert.strictEqual(r.paybackMonths.toFixed(1), '1.3');
});

test('returns zeros and null payback for empty input', () => {
  const r = computeSavings({});
  assert.strictEqual(r.yearly.total, 0);
  assert.strictEqual(r.currentSpendYearly, 0);
  assert.strictEqual(r.share, 0);
  assert.strictEqual(r.paybackMonths, null);
});

test('treats non-numeric and negative values as zero', () => {
  const r = computeSavings({
    seats: [{ count: 'abc', price: -5, activePct: 50 }],
    expensedMonthly: -100,
    apiMonthly: '',
  });
  assert.strictEqual(r.yearly.total, 0);
});

test('caps active share and API cut at 100 percent', () => {
  const r = computeSavings({
    seats: [{ count: 10, price: 20, activePct: 150 }],
    apiMonthly: 1000,
    apiCutPct: 250,
  });
  assert.strictEqual(r.yearly.idle, 0);
  assert.strictEqual(r.yearly.api, 12000);
});

test('does not mutate the input', () => {
  const input = { seats: [{ count: 5, price: 10, activePct: 40 }] };
  const snapshot = JSON.stringify(input);
  computeSavings(input);
  assert.strictEqual(JSON.stringify(input), snapshot);
});

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`);
  process.exit(1);
}
console.log('\nAll calculator tests passed');
