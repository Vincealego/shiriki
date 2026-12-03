import { calculateFine } from './fine.util';

const due = new Date('2026-12-10T12:00:00Z');

describe('calculateFine', () => {
  it('charges nothing when returned on the due date', () => {
    expect(calculateFine(due, new Date('2026-12-10T08:00:00Z'), 10)).toEqual({ daysLate: 0, amount: 0 });
  });

  it('ignores time of day: 23:59 on the due date is still on time', () => {
    expect(calculateFine(due, new Date('2026-12-10T23:59:59Z'), 10).amount).toBe(0);
  });

  it('charges one day just after midnight the next day', () => {
    expect(calculateFine(due, new Date('2026-12-11T00:01:00Z'), 10)).toEqual({ daysLate: 1, amount: 10 });
  });

  it('never produces a negative fine for early returns', () => {
    expect(calculateFine(due, new Date('2026-12-01T10:00:00Z'), 10)).toEqual({ daysLate: 0, amount: 0 });
  });

  it('multiplies days late by the daily rate', () => {
    expect(calculateFine(due, new Date('2026-12-17T09:00:00Z'), 10)).toEqual({ daysLate: 7, amount: 70 });
  });

  it('handles month and year boundaries', () => {
    expect(calculateFine(new Date('2026-12-30T00:00:00Z'), new Date('2027-01-02T00:00:00Z'), 5).daysLate).toBe(3);
  });

  it('rounds fractional rates to 2 decimal places', () => {
    expect(calculateFine(due, new Date('2026-12-13T00:00:00Z'), 0.1).amount).toBe(0.3);
  });

  it('rejects a negative rate', () => {
    expect(() => calculateFine(due, due, -1)).toThrow();
  });
});
