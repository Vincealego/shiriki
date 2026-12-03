import { useState } from 'react';

/** Item photo, or a tinted tile with the category icon when there is no photo. */
export default function ItemImage({ item, size = 'md' }) {
  const [failed, setFailed] = useState(false);
  if (item.imageUrl && !failed) {
    return (
      <img className={`thumb thumb-${size}`} src={item.imageUrl} alt={item.name} loading="lazy" onError={() => setFailed(true)} />
    );
  }
  const hue = [...(item.category?.name ?? item.name)].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
  return (
    <div className={`thumb thumb-${size} thumb-fallback`} style={{ '--hue': hue }} role="img" aria-label={item.name}>
      <span className="thumb-icon" aria-hidden>{item.category?.icon ?? '📦'}</span>
    </div>
  );
}
