import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);

/** Wishlist is stored server-side per user, so it follows the member across devices. */
export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    api('/wishlist').then(setItems).catch(() => setItems([]));
  }, [user]);

  const ids = useMemo(() => new Set(items.map((i) => i.itemId)), [items]);

  const add = useCallback(async (itemId) => {
    const item = await api('/wishlist', { method: 'POST', body: { itemId } });
    setItems((prev) => (prev.some((i) => i.itemId === itemId) ? prev : [item, ...prev]));
  }, []);

  const remove = useCallback(async (itemId) => {
    setItems((prev) => prev.filter((i) => i.itemId !== itemId)); // optimistic
    await api(`/wishlist/${itemId}`, { method: 'DELETE' });
  }, []);

  const value = useMemo(() => ({ items, has: (id) => ids.has(id), add, remove }), [items, ids, add, remove]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => useContext(WishlistContext);
