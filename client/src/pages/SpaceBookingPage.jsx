import { useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import { api } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import { useAuth } from '../context/AuthContext';
import { HOUR_SLOTS, addHours, formatDate, overlaps, toDateInput } from '../lib/format';

export default function SpaceBookingPage() {
  const { user } = useAuth();
  const today = toDateInput();
  const [spaceId, setSpaceId] = useState('');
  const [date, setDate] = useState(today);
  const [start, setStart] = useState('');
  const [hours, setHours] = useState(1);
  const [msg, setMsg] = useState({ text: '' });
  const [busy, setBusy] = useState(false);

  const spaces = useAsync(() => api('/spaces'), []);
  const selectedSpace = spaceId || spaces.data?.[0]?.id || '';
  const dayBookings = useAsync(
    () => (selectedSpace ? api(`/bookings/space/${selectedSpace}?from=${date}`) : Promise.resolve([])),
    [selectedSpace, date],
  );
  const mine = useAsync(() => api('/bookings/mine'), []);

  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const slotState = (slot) => {
    const range = { startTime: slot, endTime: addHours(slot, 1) };
    const booking = dayBookings.data?.find((b) => overlaps(b, range));
    if (booking) return booking.userId === user.id ? 'mine' : 'taken';
    if (date === today && slot < nowTime.slice(0, 2) + ':00') return 'past';
    return 'free';
  };

  const selection = start ? { startTime: start, endTime: addHours(start, hours) } : null;
  const selectionClash = useMemo(
    () => selection && (selection.endTime > '20:00' || dayBookings.data?.some((b) => overlaps(b, selection))),
    [selection, dayBookings.data],
  );

  const submit = async () => {
    setBusy(true);
    setMsg({ text: '' });
    try {
      await api('/bookings', { method: 'POST', body: { spaceId: Number(selectedSpace), date, ...selection } });
      setMsg({ type: 'success', text: `Booked ${selection.startTime}–${selection.endTime} on ${formatDate(date)}.` });
      setStart('');
      dayBookings.reload();
      mine.reload();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
      dayBookings.reload();
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (id) => {
    try {
      await api(`/bookings/${id}/cancel`, { method: 'PATCH' });
      mine.reload();
      dayBookings.reload();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  const upcoming = mine.data?.filter((b) => b.status === 'CONFIRMED' && b.date >= today) ?? [];

  return (
    <>
      <PageHeader title="Book a workspace" subtitle="Repair, make and mend: Repair Café bench, woodwork shop, sewing studio and community room. Open 08:00–20:00, up to 4 hours." />
      <Alert type={msg.type} onClose={() => setMsg({ text: '' })}>{msg.text}</Alert>
      {spaces.loading ? <Spinner /> : (
        <div className="booking-layout">
          <section className="card">
            <div className="form-row">
              <label>Space
                <select value={selectedSpace} onChange={(e) => { setSpaceId(e.target.value); setStart(''); }}>
                  {spaces.data?.map((s) => <option key={s.id} value={s.id}>{s.name} (up to {s.capacity})</option>)}
                </select>
              </label>
              <label>Date
                <input type="date" min={today} value={date} onChange={(e) => { setDate(e.target.value); setStart(''); }} />
              </label>
            </div>
            <p className="muted small">{spaces.data?.find((s) => String(s.id) === String(selectedSpace))?.description}</p>

            <div className="slot-grid" role="group" aria-label="Time slots">
              {HOUR_SLOTS.map((slot) => {
                const state = slotState(slot);
                const selected = selection && slot >= selection.startTime && slot < selection.endTime;
                return (
                  <button
                    key={slot}
                    className={`slot slot-${state}${selected ? ' slot-selected' : ''}`}
                    disabled={state !== 'free'}
                    onClick={() => setStart(slot)}
                    title={state === 'taken' ? 'Already booked' : state === 'mine' ? 'Your booking' : ''}
                  >
                    {slot}
                    <span className="slot-label">{state === 'free' ? 'Free' : state === 'mine' ? 'Yours' : state === 'past' ? '—' : 'Booked'}</span>
                  </button>
                );
              })}
            </div>
            <div className="legend small muted">
              <span><i className="dot dot-free" /> Free</span>
              <span><i className="dot dot-taken" /> Booked</span>
              <span><i className="dot dot-mine" /> Yours</span>
            </div>

            {selection && (
              <div className="booking-confirm">
                <label>Duration
                  <select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
                    {[1, 2, 3, 4].map((h) => <option key={h} value={h}>{h} hour{h > 1 ? 's' : ''}</option>)}
                  </select>
                </label>
                <span>{selection.startTime} – {selection.endTime}</span>
                <button className="btn btn-primary" disabled={busy || selectionClash} onClick={submit}>
                  {selectionClash ? 'Overlaps another booking' : busy ? 'Booking…' : 'Confirm booking'}
                </button>
              </div>
            )}
          </section>

          <aside className="card">
            <h2 className="card-title">My upcoming bookings</h2>
            {upcoming.length === 0 ? (
              <EmptyState icon="🪑" title="Nothing booked yet" />
            ) : (
              <ul className="list compact">
                {upcoming.map((b) => (
                  <li key={b.id} className="list-row">
                    <div className="list-main">
                      <strong>{b.space.name}</strong>
                      <span className="muted small">{formatDate(b.date)} · {b.startTime}–{b.endTime}</span>
                    </div>
                    <StatusBadge status={b.status} />
                    <button className="btn btn-ghost btn-sm" onClick={() => cancel(b.id)}>Cancel</button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
