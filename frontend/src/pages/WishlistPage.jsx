import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import BookCard from '../components/BookCard.jsx';
import { EmptyState, ErrorMessage, Spinner } from '../components/ui.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync } from '../hooks/useAsync.js';

export default function WishlistPage() {
  const cart = useCart();
  const toast = useToast();
  const load = useCallback(() => api.wishlist(), []);
  const { data, loading, error, reload } = useAsync(load);

  const remove = async (book) => {
    try {
      await api.removeWish(book.id);
      reload();
    } catch (err) {
      toast.push(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-4">
      <h1 className="mb-3 text-lg">My Wishlist</h1>
      {loading && <Spinner label="Loading your wishlist" />}
      {error && <ErrorMessage message={error} onRetry={reload} />}
      {data && data.books.length === 0 && (
        <EmptyState title="Your wishlist is empty"><Link to="/" className="text-link underline">Find something to read</Link></EmptyState>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {data?.books.map((b) => (
          <div key={b.id}>
            <BookCard book={b} />
            <div className="flex gap-2 bg-surface px-3 pb-3">
              <button type="button" className="btn-primary" onClick={() => { cart.add(b); toast.push('Added to your cart', 'success'); }} disabled={!b.inStock}>Add to Cart</button>
              <button type="button" className="btn-secondary" onClick={() => remove(b)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
