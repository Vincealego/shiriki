import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ItemImage from '../components/ItemImage';
import AvailabilityBadge from '../components/AvailabilityBadge';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import { api } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import { formatDateTime } from '../lib/format';

const CONDITION = { NEW: 'Like new', GOOD: 'Good', FAIR: 'Fair - works, shows wear' };

export default function ItemDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isSteward } = useAuth();
  const wishlist = useWishlist();
  const [msg, setMsg] = useState({ type: 'success', text: '' });
  const [busy, setBusy] = useState(false);

  const item = useAsync(() => api(`/items/${id}`), [id]);
  const wl = useAsync(() => (user && !isSteward ? api(`/waitlist/item/${id}`) : Promise.resolve(null)), [id, user, isSteward]);

  const act = async (fn, success) => {
    setBusy(true);
    setMsg({ text: '' });
    try {
      await fn();
      setMsg({ type: 'success', text: success });
      await Promise.all([item.reload(), wl.reload()]);
    } catch (e) {
      setMsg({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  if (item.loading && !item.data) return <Spinner />;
  if (item.error) return <Alert>{item.error.message}</Alert>;
  const b = item.data;
  const entry = wl.data?.entry;
  const saved = wishlist.has(b.id);

  const borrow = () => act(() => api('/borrow-requests', { method: 'POST', body: { itemId: b.id } }), 'Request sent! A steward will confirm it and arrange pick-up.');
  const joinWaitlist = () => act(() => api('/waitlist', { method: 'POST', body: { itemId: b.id } }), "You're on the waitlist. When one comes back, we'll hold it for you.");
  const leaveWaitlist = () => act(() => api(`/waitlist/${entry.id}`, { method: 'DELETE' }), 'You left the waitlist.');

  return (
    <div className="item-detail">
      <button className="btn btn-ghost btn-sm back" onClick={() => navigate(-1)}>← Back</button>
      <div className="item-detail-grid">
        <ItemImage item={b} size="lg" />
        <div>
          <h1>{b.name}</h1>
          {b.brand && <p className="lead">{b.brand}</p>}
          <div className="item-card-meta">
            {b.category && <span className="tag">{b.category.icon} {b.category.name}</span>}
            <AvailabilityBadge item={b} />
            {b.waitlistCount > 0 && <span className="badge badge-info">{b.waitlistCount} on waitlist</span>}
          </div>
          {b.description && <p className="description">{b.description}</p>}

          {b.co2PerLoanKg > 0 && (
            <p className="impact-note">
              ♻️ Borrowing this instead of buying saves about <strong>{b.co2PerLoanKg} kg CO₂e</strong> and{' '}
              <strong>KES {Number(b.replacementValue).toLocaleString()}</strong>.
            </p>
          )}

          <dl className="meta-list">
            <dt>Asset tag</dt><dd>{b.assetTag}</dd>
            <dt>Condition</dt><dd>{CONDITION[b.condition] ?? b.condition}</dd>
            <dt>Units</dt><dd>{b.availableUnits} of {b.totalUnits} on the shelf</dd>
            <dt>Loan period</dt><dd>7 days</dd>
          </dl>

          <Alert type={msg.type} onClose={() => setMsg({ text: '' })}>{msg.text}</Alert>

          {!user && (
            <p className="muted"><Link to="/login" state={{ from: `/items/${b.id}` }}>Log in</Link> to borrow, save or join the waitlist.</p>
          )}

          {user && !isSteward && (
            <div className="actions">
              {entry?.status === 'NOTIFIED' ? (
                <div className="hold-banner">
                  <strong>One is being held for you!</strong>
                  <span>Request it before {formatDateTime(entry.reservedUntil)} or it passes to the next neighbour in line.</span>
                  <button className="btn btn-accent" disabled={busy} onClick={borrow}>Borrow my held item</button>
                </div>
              ) : entry?.status === 'WAITING' ? (
                <div className="waitlist-box">
                  <span>You are <strong>#{entry.position}</strong> on the waitlist.</span>
                  <button className="btn btn-ghost" disabled={busy} onClick={leaveWaitlist}>Leave waitlist</button>
                </div>
              ) : b.availableUnits > 0 ? (
                <button className="btn btn-primary" disabled={busy} onClick={borrow}>Request to borrow</button>
              ) : (
                <button className="btn btn-accent" disabled={busy} onClick={joinWaitlist}>
                  Join waitlist{wl.data?.queueLength ? ` (${wl.data.queueLength} ahead)` : ''}
                </button>
              )}
              <button
                className="btn btn-ghost"
                onClick={() => (saved ? wishlist.remove(b.id) : wishlist.add(b.id)).catch((e) => setMsg({ type: 'error', text: e.message }))}
              >
                {saved ? '✓ Saved' : '+ Save for later'}
              </button>
            </div>
          )}
          {isSteward && <Link className="btn btn-ghost" to="/admin/items">Manage in admin</Link>}
        </div>
      </div>
    </div>
  );
}
