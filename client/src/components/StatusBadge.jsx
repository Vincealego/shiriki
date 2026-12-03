const MAP = {
  REQUESTED: ['Requested', 'info'],
  APPROVED: ['On loan', 'success'],
  REJECTED: ['Rejected', 'neutral'],
  RETURNED: ['Returned', 'neutral'],
  CONFIRMED: ['Confirmed', 'success'],
  CANCELLED: ['Cancelled', 'neutral'],
  WAITING: ['Waiting', 'info'],
  NOTIFIED: ['Ready for you', 'accent'],
  FULFILLED: ['Borrowed', 'success'],
  EXPIRED: ['Hold expired', 'neutral'],
};

export default function StatusBadge({ status, overdue }) {
  if (overdue) return <span className="badge badge-danger">Overdue</span>;
  const [label, tone] = MAP[status] ?? [status, 'neutral'];
  return <span className={`badge badge-${tone}`}>{label}</span>;
}
