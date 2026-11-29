/* Wires the savings calculator form to SeatcountCalc. */
(function () {
  'use strict';

  const SEAT_ROWS = 4;
  const form = document.getElementById('calc-form');
  const status = document.getElementById('calc-status');
  if (!form || !window.SeatcountCalc) return;

  const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat('en-IE', { style: 'percent', maximumFractionDigits: 0 });

  function value(name) {
    const field = form.elements.namedItem(name);
    return field ? field.value : '';
  }

  function readInput() {
    const seats = Array.from({ length: SEAT_ROWS }, (_, i) => ({
      count: value(`seat-count-${i}`),
      price: value(`seat-price-${i}`),
      activePct: value(`seat-active-${i}`),
    }));
    return {
      seats,
      duplicatePeople: value('duplicatePeople'),
      droppedSeatPrice: value('droppedSeatPrice'),
      expensedMonthly: value('expensedMonthly'),
      apiMonthly: value('apiMonthly'),
      apiCutPct: value('apiCutPct'),
      auditFee: value('auditFee'),
    };
  }

  function formatPayback(months) {
    if (months === null) return 'n/a';
    if (months < 1) return 'under 1 month';
    return `${months.toFixed(1)} months`;
  }

  function markInvalidFields() {
    const numbers = Array.from(form.querySelectorAll('input[type="number"]'));
    const invalid = numbers.filter((field) => !field.checkValidity());
    numbers.forEach((field) => {
      if (field.checkValidity()) field.removeAttribute('aria-invalid');
      else field.setAttribute('aria-invalid', 'true');
    });
    status.textContent = invalid.length
      ? 'Some values are below 0 or above 100%. They are counted at the nearest allowed value.'
      : '';
  }

  function render() {
    const r = window.SeatcountCalc.computeSavings(readInput());
    const outputs = {
      total: euro.format(r.yearly.total),
      idle: euro.format(r.yearly.idle),
      duplicates: euro.format(r.yearly.duplicates),
      shadow: euro.format(r.yearly.shadow),
      api: euro.format(r.yearly.api),
      current: euro.format(r.currentSpendYearly),
      share: percent.format(r.share),
      payback: formatPayback(r.paybackMonths),
    };
    form.querySelectorAll('[data-out]').forEach((node) => {
      const text = outputs[node.dataset.out];
      if (text !== undefined && node.textContent !== text) node.textContent = text;
    });
    markInvalidFields();
  }

  form.addEventListener('input', render);
  form.addEventListener('submit', (event) => event.preventDefault());
  // Native reset restores the HTML defaults; render after the browser applies them.
  form.addEventListener('reset', () => window.requestAnimationFrame(render));
  render();
})();
