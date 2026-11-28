import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const STORAGE_KEY = 'bookworm.cart.v1';
const MAX_QTY = 20;

/** The cart only stores { book (for display), quantity }. Prices are always re-quoted by the server. */
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((l) => l?.book?.id && Number.isInteger(l.quantity) && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [lines, setLines] = useState(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines]);

  const add = useCallback((book, quantity = 1) => {
    setLines((prev) => {
      const found = prev.find((l) => l.book.id === book.id);
      if (found) return prev.map((l) => (l === found ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + quantity) } : l));
      return [...prev, { book, quantity: Math.min(MAX_QTY, quantity) }];
    });
  }, []);

  const setQuantity = useCallback((bookId, quantity) => {
    setLines((prev) =>
      quantity <= 0
        ? prev.filter((l) => l.book.id !== bookId)
        : prev.map((l) => (l.book.id === bookId ? { ...l, quantity: Math.min(MAX_QTY, quantity) } : l)),
    );
  }, []);

  const remove = useCallback((bookId) => setLines((prev) => prev.filter((l) => l.book.id !== bookId)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      items: lines.map((l) => ({ bookId: l.book.id, quantity: l.quantity })),
      add,
      setQuantity,
      remove,
      clear,
    }),
    [lines, add, setQuantity, remove, clear],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
