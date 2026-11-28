import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import BookCover from '../components/BookCover.jsx';
import { EmptyState, ErrorMessage, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { formatDateTime, formatPrice, hoursLeft } from '../lib/format.js';

function OrderCard({ order, onChanged }) {
  const toast = useToast();
  const cart = useCart();
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const cancel = async () => {
    setBusy(true);
    try {
      await api.cancelOrder(order.id);
      toast.push(`Order #${order.id} cancelled. Your payment will be refunded.`, 'success');
      refresh();
      onChanged();
    } catch (err) {
      toast.push(err.message, 'error');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const buyAgain = () => {
    order.items.forEach(({ book }) => cart.add(book, 1));
    toast.push('Items added to your cart', 'success');
  };

  const cancelled = order.status === 'cancelled';
  return (
    <article className="bg-surface p-4" aria-label={`Order ${order.id}`}>
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3 text-xs">
        <div>
          <p className="text-sm font-medium">Order #{order.id}</p>
          <p className="text-muted">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="text-right">
          <span className={`inline-block px-2 py-0.5 text-[10px] uppercase ${cancelled ? 'bg-danger text-white' : 'bg-ok text-white'}`}>{order.status}</span>
          <p className="mt-1 text-sm font-semibold">{formatPrice(order.total)}</p>
        </div>
      </header>

      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {order.items.map(({ book, quantity, unitPrice }) => (
          <li key={book.id} className="flex gap-3">
            <Link to={`/books/${book.id}`} className="w-16 shrink-0 text-[0.5rem]"><BookCover book={book} /></Link>
            <div className="text-xs">
              <Link to={`/books/${book.id}`} className="text-sm font-medium hover:underline">{book.title}</Link>
              <p className="text-muted">Qty {quantity} · {formatPrice(unitPrice)}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs text-muted">
        {order.shipping.name}, {order.shipping.line1}, {order.shipping.city} {order.shipping.pin} · Paid with {order.payment?.detail}
        {order.payment?.status === 'refunded' && ' (refunded)'}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {order.canCancel && !confirming && (
          <button type="button" className="btn-danger" onClick={() => setConfirming(true)}>Cancel order</button>
        )}
        {confirming && (
          <>
            <span className="text-xs">Cancel this order and refund the payment?</span>
            <button type="button" className="btn-danger" onClick={cancel} disabled={busy}>{busy ? 'Cancelling...' : 'Yes, cancel'}</button>
            <button type="button" className="btn-secondary" onClick={() => setConfirming(false)} disabled={busy}>Keep order</button>
          </>
        )}
        <button type="button" className="btn-secondary" onClick={buyAgain}>Buy it again</button>
        {order.canCancel && <span className="text-xs text-muted">{hoursLeft(order.cancelDeadline)}h left to cancel</span>}
        {!order.canCancel && !cancelled && <span className="text-xs text-muted">Cancellation window (48h) has passed</span>}
      </div>
    </article>
  );
}

export default function OrdersPage() {
  const load = useCallback(() => api.orders(), []);
  const { data, loading, error, reload } = useAsync(load);

  return (
    <div className="mx-auto max-w-4xl px-4 py-4">
      <h1 className="mb-3 text-lg">My Orders</h1>
      {loading && <Spinner label="Loading your orders" />}
      {error && <ErrorMessage message={error} onRetry={reload} />}
      {data && data.orders.length === 0 && (
        <EmptyState title="You have not placed any orders yet"><Link to="/" className="text-link underline">Start shopping</Link></EmptyState>
      )}
      <div className="space-y-4">
        {data?.orders.map((o) => <OrderCard key={o.id} order={o} onChanged={reload} />)}
      </div>
    </div>
  );
}
