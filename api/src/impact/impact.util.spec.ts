import { computeImpact, LoanForImpact } from './impact.util';

const loan = (status: LoanForImpact['status'], co2 = 10, value = 1000): LoanForImpact => ({
  status,
  item: { co2PerLoanKg: co2, replacementValue: value },
});

describe('computeImpact (SDG 12 metrics)', () => {
  it('is zero with no loans', () => {
    expect(computeImpact([])).toEqual({ loans: 0, co2SavedKg: 0, moneySavedKes: 0 });
  });

  it('counts loans that happened (APPROVED and RETURNED)', () => {
    expect(computeImpact([loan('APPROVED'), loan('RETURNED')])).toEqual({ loans: 2, co2SavedKg: 20, moneySavedKes: 2000 });
  });

  it('ignores requests that never went out (REQUESTED, REJECTED)', () => {
    expect(computeImpact([loan('REQUESTED'), loan('REJECTED'), loan('RETURNED')]).loans).toBe(1);
  });

  it('rounds CO2 to one decimal and money to whole shillings', () => {
    const r = computeImpact([loan('RETURNED', 1.26, 999.6), loan('RETURNED', 2.01, 0.2)]);
    expect(r).toEqual({ loans: 2, co2SavedKg: 3.3, moneySavedKes: 1000 });
  });

  it('never lets bad data make impact negative', () => {
    expect(computeImpact([loan('RETURNED', -5, -100)])).toEqual({ loans: 1, co2SavedKg: 0, moneySavedKes: 0 });
  });
});
