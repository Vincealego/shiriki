import { addHours, overlaps, weekDays, HOUR_SLOTS } from './format';

describe('booking helpers (mirror the backend overlap rule)', () => {
  it('detects overlapping ranges', () => {
    expect(overlaps({ startTime: '10:00', endTime: '12:00' }, { startTime: '11:00', endTime: '13:00' })).toBe(true);
  });
  it('treats back-to-back ranges as NOT overlapping', () => {
    expect(overlaps({ startTime: '10:00', endTime: '11:00' }, { startTime: '11:00', endTime: '12:00' })).toBe(false);
  });
  it('adds hours to a HH:mm time', () => {
    expect(addHours('09:00', 2)).toBe('11:00');
  });
  it('offers hourly slots from 08:00 to 19:00', () => {
    expect(HOUR_SLOTS[0]).toBe('08:00');
    expect(HOUR_SLOTS.at(-1)).toBe('19:00');
  });
  it('builds a Monday-start week', () => {
    const week = weekDays('2026-12-03'); // a Thursday
    expect(week[0]).toBe('2026-11-30');
    expect(week).toHaveLength(7);
  });
});
