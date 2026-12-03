/**
 * SDG 12 impact maths, kept as a pure function so it is trivially unit-testable.
 *
 * Every loan that actually happened (APPROVED = out now, RETURNED = done) is one purchase a
 * member did not have to make. For each we count:
 *  - co2SavedKg: the item's estimated embodied-carbon saving per loan
 *  - moneySavedKes: the item's replacement value (what buying it new would have cost)
 * Requested/rejected loans count for nothing.
 */
export interface LoanForImpact {
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'RETURNED';
  item: { co2PerLoanKg: number; replacementValue: number };
}

export interface ImpactTotals {
  loans: number;
  co2SavedKg: number;
  moneySavedKes: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function computeImpact(loans: LoanForImpact[]): ImpactTotals {
  const counted = loans.filter((l) => l.status === 'APPROVED' || l.status === 'RETURNED');
  return {
    loans: counted.length,
    co2SavedKg: round1(counted.reduce((sum, l) => sum + Math.max(0, l.item.co2PerLoanKg), 0)),
    moneySavedKes: Math.round(counted.reduce((sum, l) => sum + Math.max(0, l.item.replacementValue), 0)),
  };
}
