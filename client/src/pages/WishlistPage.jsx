import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import ItemImage from '../components/ItemImage';
import AvailabilityBadge from '../components/AvailabilityBadge';

export default function WishlistPage() {
  const { items, remove } = useWishlist();
  return (
    <>
      <PageHeader title="My wishlist" subtitle="Items you've saved for later." />
      {items.length === 0 ? (
        <EmptyState icon="🔖" title="Your wishlist is empty">
          Browse the <Link to="/">catalog</Link> and tap “+ Wishlist” on any item.
        </EmptyState>
      ) : (
        <ul className="list">
          {items.map(({ item }) => (
            <li key={item.id} className="list-row card">
              <ItemImage item={item} size="sm" />
              <div className="list-main">
                <Link to={`/items/${item.id}`} className="list-title">{item.name}</Link>
                <span className="muted">{item.brand}</span>
              </div>
              <AvailabilityBadge item={item} />
              <button className="btn btn-ghost btn-sm" onClick={() => remove(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
