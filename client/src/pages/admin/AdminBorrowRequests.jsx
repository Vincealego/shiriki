import { useState } from 'react';
import PageHeader from '../../components/PageHeader';
import Spinner from '../../components/Spinner';
import Alert from '../../components/Alert';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { formatDate, formatMoney } from '../../lib/format';

const TABS = [
  ['REQUESTED', 'Pending'],
  ['APPROVED', 'On loan'],
  ['RETURNED', 'Returned'],
  ['REJECTED', 'Rejected'],
  ['', 'All'],
];

export default function AdminBorrowRequests() {
  const [status, setStatus] = useState('REQUESTED');
  const [msg, setMsg] = useState({ text: '' });
  const { data, loading, reload } = useAsync(() => api(`/borrow-requests${status ? `?status=${status}` : ''}`), [status]);

  const act = async (id, action) => {
    try {
      const r = await api(`/borrow-requests/${id}/${action}`, { method: 'PATCH' });
      let text = `Request ${action === 'return' ? 'marked returned' : `${action}d`}.`;
      if (action === 'return') {
        text += r.fineAmount > 0 ? ` ${r.daysLate} day(s) late, fine ${formatMoney(r.fineAmount)}.` : ' Returned on time.';
        if (r.waitlistNotifiedUserIds?.length) text += ' The next member on the waitlist has been notified.';
      }
      setMsg({ type: 'success', text });
      reload();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  return (
    <>
      <PageHeader title="Borrow requests" subtitle="Approve requests, check items back in, and see fines." />
      <div className="tabs" role="tablist">
        {TABS.map(([value, label]) => (
          <button key={label} role="tab" aria-selected={status === value} className={`tab${status === value ? ' active' : ''}`} onClick={() => setStatus(value)}>
            {label}
          </button>
        ))}
      </div>
      <Alert type={msg.type} onClose={() => setMsg({ text: '' })}>{msg.text}</Alert>
      {loading && !data ? <Spinner /> : data?.length === 0 ? (
        <EmptyState icon="✅" title="Nothing here" />
      ) : data && (
        <div className="table-wrap card">
          <table className="table">
            <thead><tr><th>Member</th><th>Item</th><th>Status</th><th>Requested</th><th>Due</th><th className="num">Fine</th><th /></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id} className={r.isOverdue ? 'row-danger' : ''}>
                  <td data-label="Member">{r.user.name}<div className="muted small">{r.user.email}</div></td>
                  <td data-label="Item">{r.item.name}</td>
                  <td data-label="Status"><StatusBadge status={r.status} overdue={r.isOverdue} /></td>
                  <td data-label="Requested">{formatDate(r.requestedAt)}</td>
                  <td data-label="Due">{formatDate(r.dueDate)}</td>
                  <td data-label="Fine" className="num">{r.status === 'RETURNED' ? formatMoney(r.fineAmount) : r.isOverdue ? formatMoney(r.currentFine) : '—'}</td>
                  <td className="row-actions">
                    {r.status === 'REQUESTED' && (
                      <>
                        <button className="btn btn-primary btn-sm" onClick={() => act(r.id, 'approve')}>Approve</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => act(r.id, 'reject')}>Reject</button>
                      </>
                    )}
                    {r.status === 'APPROVED' && <button className="btn btn-primary btn-sm" onClick={() => act(r.id, 'return')}>Mark returned</button>}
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
