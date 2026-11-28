import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import BookCover from '../components/BookCover.jsx';
import { ErrorMessage, Spinner, Stars } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { deliveryText, formatDateTime, formatPrice } from '../lib/format.js';

function ReviewForm({ bookId, onDone }) {
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (rating < 1) return setError('Please choose a star rating');
    if (!body.trim()) return setError('Please write a short review');
    setBusy(true);
    setError('');
    try {
      await api.addReview(bookId, { rating, body: body.trim() });
      setBody('');
      setRating(0);
      toast.push('Thanks for your review', 'success');
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface p-4" noValidate>
      <label className="label" htmlFor="review-body">Leave Your Review <span className="float-right">{body.length}/100</span></label>
      <textarea
        id="review-body" value={body} maxLength={100} rows={3} onChange={(e) => setBody(e.target.value)}
        placeholder="Placeholder text" className="field resize-none"
      />
      <div className="mt-2 flex items-center justify-between">
        <div role="radiogroup" aria-label="Your rating" className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
              onClick={() => setRating(n)} className={`px-0.5 text-xl ${n <= rating ? 'text-gold' : 'text-muted'}`}
            >
              {n <= rating ? '★' : '☆'}
            </button>
          ))}
        </div>
        <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Submitting...' : 'Submit →'}</button>
      </div>
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
    </form>
  );
}

export default function BookPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const cart = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [wishIds, setWishIds] = useState([]); // ids on the signed-in user's wishlist
  const wished = Boolean(user) && wishIds.includes(Number(id));

  const load = useCallback(() => api.book(id), [id]);
  const { data, loading, error, reload } = useAsync(load);

  // Load which books are already on the signed-in user's wishlist
  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    api.wishlist()
      .then(({ books }) => { if (!cancelled) setWishIds(books.map((b) => b.id)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user]);

  if (loading) return <Spinner label="Loading book" />;
  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-4">
        <ErrorMessage message={error} onRetry={reload} />
        <Link to="/" className="mt-4 inline-block text-link underline">Back to catalogue</Link>
      </div>
    );
  }

  const { book, writer, related, reviews } = data;

  const addToCart = () => {
    cart.add(book);
    toast.push(`"${book.title}" added to your cart`, 'success');
  };

  const toggleWish = async () => {
    if (!user) return navigate('/login', { state: { from: `/books/${book.id}` } });
    try {
      if (wished) await api.removeWish(book.id);
      else await api.addWish(book.id);
      setWishIds((ids) => (wished ? ids.filter((x) => x !== book.id) : [...ids, book.id]));
      toast.push(wished ? 'Removed from wishlist' : 'Added to wishlist', 'success');
    } catch (err) {
      toast.push(err.message, 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-link">
        <Link to="/" className="underline">Home</Link>
        {book.categories[0] && <> / <Link to={`/?category=${book.categories[0].slug}`} className="underline">{book.categories[0].name}</Link></>}
        <> / <span className="text-muted">{book.title}</span></>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
        <div>
          <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
            <BookCover book={book} className="w-56 max-w-full self-start text-lg" />
            <div className="text-sm">
              <h1 className="text-xl font-semibold">{book.title}</h1>
              <p className="mt-1">by <Link to={`/?writerId=${book.writer.id}`} className="text-link underline">{book.writer.name}</Link></p>
              <p className="mt-2 text-muted">{book.description}</p>
              <p className="mt-3 text-xs">Published by <Link to={`/?publisherId=${book.publisher.id}`} className="text-link underline">{book.publisher.name}</Link></p>
              <p className="mt-2 text-xs">{book.format}</p>
              <p className="text-xs text-link">{book.categories.map((c) => c.name).join(', ')}</p>
              <p className="mt-3 text-2xl font-bold">{formatPrice(book.price)}</p>
              <p className="text-xs text-muted">{deliveryText(book)}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={addToCart} disabled={!book.inStock} className="btn-primary">
                  {book.inStock ? 'Add to Cart' : 'Out of stock'}
                </button>
                <button type="button" onClick={toggleWish} className="btn-secondary" aria-pressed={wished}>
                  {wished ? '♥ In Wishlist' : '♡ Add to Wishlist'}
                </button>
              </div>

              <dl className="mt-5 flex flex-wrap gap-6 text-xs">
                <div><dt className="text-muted">Language</dt><dd>{book.language}</dd></div>
                <div><dt className="text-muted">Rating</dt><dd><Stars value={book.rating} /></dd></div>
                <div><dt className="text-muted">Sells</dt><dd>{book.copiesSold} copies sold</dd></div>
              </dl>
            </div>
          </div>

          <section className="mt-8" aria-label="About the writer">
            <h2 className="mb-3 text-sm font-medium">About the writer</h2>
            <div className="flex gap-4 bg-surface p-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-white" aria-hidden="true">
                {writer.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
              </div>
              <div className="text-sm">
                <p className="font-medium">{writer.name}</p>
                <p className="mt-1 text-xs text-muted">{writer.bio}</p>
              </div>
            </div>
          </section>

          <section className="mt-8" aria-label="Reviews">
            <h2 className="mb-3 text-sm font-medium">Reviews</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {user ? (
                <ReviewForm bookId={book.id} onDone={reload} />
              ) : (
                <div className="bg-surface p-4 text-sm text-muted">
                  <Link to="/login" state={{ from: `/books/${book.id}` }} className="text-link underline">Sign in</Link> to leave a review.
                </div>
              )}
              <ul className="space-y-3">
                {reviews.length === 0 && <li className="text-sm text-muted">No reviews yet. Be the first!</li>}
                {reviews.map((r) => (
                  <li key={r.id} className="bg-surface p-3 text-sm">
                    <p className="font-medium">{r.author}</p>
                    <p className="mt-1 text-xs text-muted">{r.body}</p>
                    <div className="mt-1 flex items-center justify-between">
                      <Stars value={r.rating} label={false} />
                      <span className="text-[10px] text-muted">{formatDateTime(r.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <aside aria-label="Related reads">
          <h2 className="mb-3 text-sm font-medium">Related Reads</h2>
          <ul className="space-y-3">
            {related.length === 0 && <li className="text-xs text-muted">No related books yet.</li>}
            {related.map((b) => (
              <li key={b.id} className="flex gap-3 bg-surface p-2">
                <Link to={`/books/${b.id}`} className="w-16 shrink-0 text-[0.6rem]" aria-label={`View ${b.title}`}><BookCover book={b} /></Link>
                <div className="min-w-0 text-xs">
                  <Link to={`/books/${b.id}`} className="block truncate text-sm font-medium hover:underline">{b.title}</Link>
                  <p className="text-muted">by {b.writer.name}</p>
                  <p className="mt-1 font-semibold">{formatPrice(b.price)}</p>
                  <p className="text-[10px] text-muted">{deliveryText(b)}</p>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
