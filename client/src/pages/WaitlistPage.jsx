import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import ItemImage from '../components/ItemImage';
import { api } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import { formatDate, formatDateTime } from '../lib/format';

export default function WaitlistPage() {
  const { data, loading, error, reload } = useAsync(() => api('/waitlist/mine'), []);
  const [msg, setMsg] = useState({ text: '' });

  const run = async (fn, text) => {
    try {
      await fn();
      setMsg({ type: 'success', text });
      reload();
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    }
  };

  const active = data?.filter((e) => e.status === 'WAITING' || e.status === 'NOTIFIED') ?? [];
  const past = data?.filter((e) => !active.includes(e)) ?? [];

  return (
    <>
      <PageHeader title="My waitlist" subtitle="When a unit comes back, the first person in line gets it held for 48 hours." />
      <Alert type={msg.type} onClose={() => setMsg({ text: '' })}>{msg.text}</Alert>
      <Alert>{error?.message}</Alert>
      {loading && !data ? <Spinner /> : active.length === 0 ? (
        <EmptyState icon="⏳" title="You're not waiting for any items">
          When a item is checked out, open it and choose “Join waitlist”.
        </EmptyState>
      ) : (
        <ul className="list">
          {active.map((e) => (
            <li key={e.id} className={`list-row card${e.status === 'NOTIFIED' ? ' card-highlight' : ''}`}>
              <ItemImage item={e.item} size="sm" />
              <div className="list-main">
                <Link to={`/items/${e.item.id}`} className="list-title">{e.item.name}</Link>
                <span className="muted">
                  {e.status === 'NOTIFIED'
                    ? `Held for you until ${formatDateTime(e.reservedUntil)}`
                    : `Position #${e.position} · joined ${formatDate(e.createdAt)}`}
                </span>
              </div>
              <StatusBadge status={e.status} />
              <div className="row-actions">
                {e.status === 'NOTIFIED' && (
                  <button className="btn btn-accent btn-sm" onClick={() => run(() => api('/borrow-requests', { method: 'POST', body: { itemId: e.itemId } }), 'Borrow request sent!')}>
                    Borrow now
                  </button>
                )}
                <button className="btn btn-ghost btn-sm" onClick={() => run(() => api(`/waitlist/${e.id}`, { method: 'DELETE' }), 'Removed from waitlist.')}>
                  Leave
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <>
          <h2 className="section-title">History</h2>
          <ul className="list compact">
            {past.map((e) => (
              <li key={e.id} className="list-row">
                <Link to={`/items/${e.item.id}`} className="list-main">{e.item.name}</Link>
                <span className="muted small">{formatDate(e.createdAt)}</span>
                <StatusBadge status={e.status} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
