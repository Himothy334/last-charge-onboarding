import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCharges } from '../lib/parser.ts';

const cases = [
  ['monthly repeat', ['09/04/2026', '10/04/2026', '11/04/2026'], true, '2026-12-05'],
  ['two monthly observations do not predict a date', ['10/04/2026', '11/04/2026'], true, null],
  ['same-day duplicate', ['11/05/2026', '11/05/2026'], false, null],
  ['three days apart', ['11/05/2026', '11/08/2026'], false, null],
  ['irregular repeat', ['08/05/2026', '10/12/2026', '11/13/2026'], false, null],
  ['missing years', ['10/05', '11/05'], false, null],
  ['invalid calendar date', ['02/30/2026', '03/30/2026'], false, null],
];

for (const [name, dates, recurring, estimate] of cases) {
  test(name, () => {
    const charges = parseCharges(dates.map((date) => `${date} EXAMPLE STREAM 15.49`).join('\n'));
    assert.equal(charges.length, 1);
    assert.equal(charges[0].recurring, recurring);
    assert.equal(charges[0].nextChargeDate, estimate);
  });
}
