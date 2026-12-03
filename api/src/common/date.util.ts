export const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight UTC of the given instant - lets us count whole calendar days. */
export function startOfUtcDay(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}
