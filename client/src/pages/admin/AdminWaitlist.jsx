import PageHeader from '../../components/PageHeader';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { formatDate, formatDateTime } from '../../lib/format';

export default function AdminWaitlist() {
  const { data, loading } = useAsync(() => api('/waitlist'), []);

  // Group entries into one queue per item.
  const queues = Object.values(
    (data ?? []).reduce((acc, e) => {
      (acc[e.itemId] ??= { item: e.item, entries: [] }).entries.push(e);
      return acc;
    }, {}),
  );

  return (
    <>
      <PageHeader title="Waitlists" subtitle="High-demand items and who is queueing for them, first come first served." />
      {loading ? <Spinner /> : queues.length === 0 ? (
        <EmptyState icon="🎉" title="No one is waiting for a item right now" />
      ) : (
        <div className="queue-grid">
          {queues.map(({ item, entries }) => (
            <section key={item.id} className="card">
              <h2 className="card-title">{item.name}</h2>
              <p className="muted small">{item.brand} · {item.availableUnits}/{item.totalUnits} on shelf · {entries.length} in queue</p>
              <ol className="queue">
                {entries.map((e) => (
                  <li key={e.id}>
                    <span>{e.user.name}</span>
                    <span className="muted small">
                      {e.status === 'NOTIFIED' ? `held until ${formatDateTime(e.reservedUntil)}` : `since ${formatDate(e.createdAt)}`}
                    </span>
                    <StatusBadge status={e.status} />
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
