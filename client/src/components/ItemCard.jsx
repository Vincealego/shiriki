import { Link } from 'react-router-dom';
import ItemImage from './ItemImage';
import AvailabilityBadge from './AvailabilityBadge';

export default function ItemCard({ item }) {
  return (
    <Link to={`/items/${item.id}`} className="item-card">
      <ItemImage item={item} />
      <div className="item-card-body">
        <h3 className="item-card-title">{item.name}</h3>
        <p className="muted">{item.brand ?? item.category?.name ?? ' '}</p>
        <div className="item-card-meta">
          {item.category && <span className="tag">{item.category.name}</span>}
          <AvailabilityBadge item={item} />
        </div>
      </div>
    </Link>
  );
}
