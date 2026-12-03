export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

export const formatMoney = (n) => `KES ${Number(n || 0).toFixed(2)}`;

/** YYYY-MM-DD in the user's local timezone. */
export const toDateInput = (d = new Date()) => {
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Hourly slots shown in the booking grid (library opens 08:00, closes 20:00). */
export const HOUR_SLOTS = Array.from({ length: 12 }, (_, i) => `${String(8 + i).padStart(2, '0')}:00`);

/** Same overlap rule the backend uses: a.start < b.end && a.end > b.start. */
export const overlaps = (a, b) => a.startTime < b.endTime && a.endTime > b.startTime;

export const addHours = (time, h) => `${String(Number(time.slice(0, 2)) + h).padStart(2, '0')}:${time.slice(3)}`;

/** Monday-start week containing the given date, as YYYY-MM-DD strings. */
export const weekDays = (dateStr) => {
  const d = new Date(`${dateStr}T00:00:00`);
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday);
    x.setDate(monday.getDate() + i);
    return toDateInput(x);
  });
};
