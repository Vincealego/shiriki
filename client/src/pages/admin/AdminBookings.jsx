import { useState } from 'react';
import PageHeader from '../../components/PageHeader';
import Spinner from '../../components/Spinner';
import Alert from '../../components/Alert';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { formatDate, toDateInput } from '../../lib/format';

export default function AdminBookings() {
  const [date, setDate] = useState(toDateInput());
  const [msg, setMsg] = useState({ text: '' });
  const { data, loading, reload } = useAsync(() => api(`/bookings/all${date ? `?date=${date}` : ''}`), [date]);

  const cancel = async (id) => {
    try {
      await api(`/bookings/${id}/cancel`, { method: 'PATCH' });
      reload();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  return (
    <>
      <PageHeader
        title="Space bookings"
        actions={
          <div className="form-row">
            <input type="date" aria-label="Filter by date" value={date} onChange={(e) => setDate(e.target.value)} />
            <button className="btn btn-ghost btn-sm" onClick={() => setDate('')}>Show all</button>
          </div>
        }
      />
      <Alert type={msg.type} onClose={() => setMsg({ text: '' })}>{msg.text}</Alert>
      {loading && !data ? <Spinner /> : data?.length === 0 ? (
        <EmptyState icon="🗓️" title={date ? `No bookings on ${formatDate(date)}` : 'No bookings yet'} />
      ) : data && (
        <div className="table-wrap card">
          <table className="table">
            <thead><tr><th>Space</th><th>Date</th><th>Time</th><th>Member</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.map((b) => (
                <tr key={b.id}>
                  <td data-label="Space">{b.space.name}</td>
                  <td data-label="Date">{formatDate(b.date)}</td>
                  <td data-label="Time">{b.startTime}–{b.endTime}</td>
                  <td data-label="Member">{b.user.name}</td>
                  <td data-label="Status"><StatusBadge status={b.status} /></td>
                  <td className="row-actions">
                    {b.status === 'CONFIRMED' && <button className="btn btn-danger-ghost btn-sm" onClick={() => cancel(b.id)}>Cancel</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
