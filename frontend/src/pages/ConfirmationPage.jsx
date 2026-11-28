import { Link, Navigate, useLocation } from 'react-router-dom';
import BookCover from '../components/BookCover.jsx';
import { deliveryText, formatDateTime, formatPrice } from '../lib/format.js';

export default function ConfirmationPage() {
  const { state } = useLocation();
  const order = state?.order;
  if (!order) return <Navigate to="/orders" replace />;

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#0f2a4a] p-4">
      <section className="w-full max-w-2xl bg-surface p-6 text-center" aria-labelledby="done-title">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ok text-2xl text-white" aria-hidden="true">✓</div>
        <h1 id="done-title" className="mt-4 text-sm">Your purchase of the following reads is successful</h1>
        <p className="mt-1 text-xs text-muted">Order #{order.id} · Payment {order.payment?.reference}</p>

        <ul className="mt-5 grid gap-4 text-left sm:grid-cols-2">
          {order.items.map(({ book, quantity, unitPrice }) => (
            <li key={book.id} className="flex gap-3">
              <div className="w-24 shrink-0 text-[0.6rem]"><BookCover book={book} /></div>
              <div className="min-w-0 text-xs">
                <p className="text-sm font-medium">{book.title}</p>
                <p className="text-muted">by {book.writer.name}</p>
                <p className="mt-1 text-muted">{book.format}{quantity > 1 ? ` · Qty ${quantity}` : ''}</p>
                <p className="mt-1 text-base font-semibold">{formatPrice(unitPrice)}</p>
                <p className="text-[10px] text-muted">{deliveryText({ ...book, estimatedDelivery: order.estimatedDelivery })}</p>
              </div>
            </li>
          ))}
        </ul>

        <dl className="mx-auto mt-5 max-w-xs space-y-1 border-t border-line pt-3 text-left text-xs">
          <div className="flex justify-between"><dt className="text-muted">Total paid</dt><dd className="font-semibold">{formatPrice(order.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Paid with</dt><dd>{order.payment?.detail}</dd></div>
          {order.pointsEarned > 0 && <div className="flex justify-between"><dt className="text-muted">Gift points earned</dt><dd>{order.pointsEarned}</dd></div>}
        </dl>
        <p className="mt-3 text-xs text-muted">
          You can cancel this order until {formatDateTime(order.cancelDeadline)} (within 48 hours) from <Link to="/orders" className="text-link underline">My Orders</Link>.
        </p>

        <Link to="/" className="btn-primary mt-5">Continue your Shopping</Link>
      </section>
    </div>
  );
}
