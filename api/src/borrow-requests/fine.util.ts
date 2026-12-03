import { DAY_MS, startOfUtcDay } from '../common/date.util';

/** Late fee per day (KES). Keeps shared tools circulating - SDG 12 only works if items come back. */
export const DEFAULT_FINE_PER_DAY = 50;

export interface FineResult {
  daysLate: number;
  amount: number;
}

/**
 * Overdue fine = whole calendar days late x rate.
 * - Returned on or before the due date -> 0 (never negative).
 * - Time of day is ignored: returning at 23:59 on the due date is on time,
 *   returning at 00:01 the next day is 1 day late.
 * Computed on the backend only - the client never sends a fine amount.
 */
export function calculateFine(
  dueDate: Date,
  returnedAt: Date,
  finePerDay: number = DEFAULT_FINE_PER_DAY,
): FineResult {
  if (finePerDay < 0) throw new Error('finePerDay cannot be negative');
  const daysLate = Math.max(0, Math.round((startOfUtcDay(returnedAt) - startOfUtcDay(dueDate)) / DAY_MS));
  const amount = Math.round(daysLate * finePerDay * 100) / 100;
  return { daysLate, amount };
}
