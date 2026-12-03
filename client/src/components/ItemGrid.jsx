import ItemCard from './ItemCard';

export default function ItemGrid({ items }) {
  return (
    <div className="item-grid">
      {items.map((b) => <ItemCard key={b.id} item={b} />)}
    </div>
  );
}
