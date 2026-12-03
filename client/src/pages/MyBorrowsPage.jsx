import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import { api } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import { formatDate, formatMoney } from '../lib/format';
import ImpactStats from '../components/ImpactStats';

export default function MyBorrowsPage() {
  const { data, loading, error } = useAsync(() => api('/borrow-requests/mine'), []);
  const impact = useAsync(() => api('/impact/me'), []);
  const outstanding = data?.reduce((sum, r) => sum + (r.status === 'RETURNED' ? r.fineAmount : r.currentFine || 0), 0) ?? 0;

  return (
    <>
      <PageHeader title="My loans" subtitle="Track your borrow requests, due dates and any late fees." />
      {impact.data?.loans > 0 && (
        <section className="impact-band impact-band-personal" aria-label="Your impact">
          <h2 className="impact-heading">Your impact by borrowing instead of buying</h2>
          <ImpactStats impact={impact.data} />
        </section>
      )}
      {outstanding > 0 && (
        <Alert type="warning">You have {formatMoney(outstanding)} in late fees. Please return overdue items and settle up with a steward.</Alert>
      )}
      <Alert>{error?.message}</Alert>
      {loading ? <Spinner /> : data?.length === 0 ? (
        <EmptyState icon="📖" title="No loans yet">Find something in the <Link to="/">catalog</Link>.</EmptyState>
      ) : (
        data && (
          <div className="table-wrap card">
            <table className="table">
              <thead><tr><th>Item</th><th>Status</th><th>Requested</th><th>Due</th><th>Returned</th><th className="num">Fine</th></tr></thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id} className={r.isOverdue ? 'row-danger' : ''}>
                    <td data-label="Item"><Link to={`/items/${r.item.id}`}>{r.item.name}</Link></td>
                    <td data-label="Status"><StatusBadge status={r.status} overdue={r.isOverdue} /></td>
                    <td data-label="Requested">{formatDate(r.requestedAt)}</td>
                    <td data-label="Due">{formatDate(r.dueDate)}</td>
                    <td data-label="Returned">{formatDate(r.returnedAt)}</td>
                    <td data-label="Fine" className="num">
                      {r.status === 'RETURNED' ? formatMoney(r.fineAmount) : r.isOverdue ? `${formatMoney(r.currentFine)} so far` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </>
  );
}
