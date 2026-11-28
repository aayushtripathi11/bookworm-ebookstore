import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import BookCover from '../components/BookCover.jsx';
import { EmptyState, ErrorMessage } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { deliveryText, formatPrice } from '../lib/format.js';

const EMPTY_ADDRESS = {
  firstName: '', lastName: '', line1: '', line2: '', city: '', pin: '', state: '', country: 'India', phone: '', email: '',
};

/** Client-side checks give instant feedback; the server re-validates everything. */
export function validateAddress(a) {
  const errors = {};
  if (!a.firstName.trim()) errors.firstName = 'First name is required';
  if (!a.lastName.trim()) errors.lastName = 'Last name is required';
  if (!a.line1.trim()) errors.line1 = 'Address is required';
  if (!a.city.trim()) errors.city = 'City is required';
  if (!/^\d{6}$/.test(a.pin)) errors.pin = 'PIN must be 6 digits';
  if (!a.state.trim()) errors.state = 'State is required';
  if (!/^\+?[0-9]{10,14}$/.test(a.phone.replace(/[\s-]/g, ''))) errors.phone = 'Enter a valid phone number';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) errors.email = 'Enter a valid e-mail';
  return errors;
}

function Field({ label, name, value, onChange, error, ...rest }) {
  return (
    <div>
      <label htmlFor={`addr-${name}`} className="label">{label}</label>
      <input
        id={`addr-${name}`} name={name} value={value} onChange={onChange} className="field"
        aria-invalid={Boolean(error)} aria-describedby={error ? `addr-${name}-err` : undefined} {...rest}
      />
      {error && <p id={`addr-${name}-err`} className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export default function CartPage() {
  const cart = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  // The latest server quote and the request key it answers; "quoting" is derived (key mismatch)
  const [quoteState, setQuoteState] = useState({ key: '', quote: null, error: '' });
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState('');
  const [redeem, setRedeem] = useState(false);

  const [addresses, setAddresses] = useState([]);
  const [useSaved, setUseSaved] = useState(false);
  const [savedId, setSavedId] = useState('');
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [errors, setErrors] = useState({});
  const [saveAddress, setSaveAddress] = useState(true);

  const redeemPoints = redeem && user ? 1_000_000 : 0;
  const quoteKey = JSON.stringify([cart.items, coupon, redeemPoints]);
  const { quote, error: quoteError } = quoteState;
  const quoting = quoteState.key !== quoteKey;

  // Price the cart on the server whenever items / coupon / points change
  useEffect(() => {
    if (cart.items.length === 0) return undefined; // empty state is rendered instead
    let cancelled = false;
    api.quote({ items: cart.items, couponCode: coupon || undefined, redeemPoints })
      .then(({ quote: q }) => { if (!cancelled) setQuoteState({ key: quoteKey, quote: q, error: '' }); })
      .catch((err) => { if (!cancelled) setQuoteState((s) => ({ ...s, key: quoteKey, error: err.message })); });
    return () => { cancelled = true; };
  }, [quoteKey, cart.items, coupon, redeemPoints]);

  useEffect(() => {
    if (!user) return;
    api.addresses().then(({ addresses: a }) => {
      setAddresses(a);
      if (a.length) { setUseSaved(true); setSavedId(String(a[0].id)); }
    }).catch(() => {});
  }, [user]);

  const onAddress = (e) => setAddress((a) => ({ ...a, [e.target.name]: e.target.value }));

  const proceed = () => {
    if (!user) return navigate('/login', { state: { from: '/cart' } });
    let chosen;
    if (useSaved && savedId) {
      chosen = { addressId: Number(savedId) };
    } else {
      const errs = validateAddress(address);
      setErrors(errs);
      if (Object.keys(errs).length) return undefined;
      chosen = { address: { ...address, line2: address.line2 || undefined, phone: address.phone.replace(/[\s-]/g, '') }, saveAddress };
    }
    // Hand over to the payment screen; the server re-prices at order time
    return navigate('/payment', { state: { checkout: { ...chosen, couponCode: coupon || undefined, redeemPoints: redeem ? 1_000_000 : 0 } } });
  };

  if (cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl p-4">
        <EmptyState title="Your cart is empty">
          <Link to="/" className="text-link underline">Browse the catalogue</Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-2 text-xs text-link"><Link to="/" className="underline">Home</Link> / <span className="text-muted">Checkout</span></nav>
      <h1 className="mb-3 text-lg">Shopping Cart</h1>

      <ul className="grid gap-3 bg-surface p-3 md:grid-cols-2" aria-label="Cart items">
        {cart.lines.map(({ book, quantity }) => (
          <li key={book.id} className="flex gap-3">
            <Link to={`/books/${book.id}`} className="w-28 shrink-0 text-xs"><BookCover book={book} /></Link>
            <div className="min-w-0 text-sm">
              <p className="font-medium">{book.title}</p>
              <p className="text-xs">by <span className="text-link">{book.writer.name}</span></p>
              <p className="mt-1 text-xs text-muted">{book.format}</p>
              <p className="mt-1 font-semibold">{formatPrice(book.price)}</p>
              <p className="text-[10px] text-muted">{deliveryText(book)}</p>
              <div className="mt-2 inline-flex items-center border border-line" role="group" aria-label={`Quantity for ${book.title}`}>
                <button type="button" className="px-3 py-1" aria-label="Decrease quantity" onClick={() => cart.setQuantity(book.id, quantity - 1)}>−</button>
                <output className="min-w-8 text-center text-sm" aria-live="polite">{quantity}</output>
                <button type="button" className="px-3 py-1" aria-label="Increase quantity" onClick={() => cart.setQuantity(book.id, quantity + 1)}>+</button>
              </div>
              <button type="button" onClick={() => cart.remove(book.id)} className="ml-3 text-xs text-link underline">Remove</button>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="bg-surface p-4" aria-label="Delivery address">
          <h2 className="mb-3">Address</h2>
          {!user && (
            <p className="mb-3 text-sm text-muted">
              <Link to="/login" state={{ from: '/cart' }} className="text-link underline">Sign in</Link> to place your order. Your cart will be kept.
            </p>
          )}
          {addresses.length > 0 && (
            <label className="mb-3 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={useSaved} onChange={(e) => setUseSaved(e.target.checked)} /> Use Saved Address
            </label>
          )}
          {useSaved && addresses.length > 0 ? (
            <fieldset className="space-y-2">
              <legend className="sr-only">Saved addresses</legend>
              {addresses.map((a) => (
                <label key={a.id} className="flex cursor-pointer gap-2 border border-line p-3 text-sm">
                  <input type="radio" name="saved" checked={savedId === String(a.id)} onChange={() => setSavedId(String(a.id))} />
                  <span>{a.firstName} {a.lastName}, {a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city} {a.pin}, {a.state}, {a.country} · {a.phone}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3" noValidate>
              <Field label="First Name" name="firstName" value={address.firstName} onChange={onAddress} error={errors.firstName} placeholder="First Name" autoComplete="given-name" />
              <Field label="Last Name" name="lastName" value={address.lastName} onChange={onAddress} error={errors.lastName} placeholder="Last Name" autoComplete="family-name" />
              <Field label="Address" name="line1" value={address.line1} onChange={onAddress} error={errors.line1} placeholder="Address Line 1" autoComplete="address-line1" />
              <Field label="Address Line 2" name="line2" value={address.line2} onChange={onAddress} placeholder="Address Line 2" autoComplete="address-line2" />
              <Field label="City" name="city" value={address.city} onChange={onAddress} error={errors.city} placeholder="City" autoComplete="address-level2" />
              <Field label="Pin" name="pin" value={address.pin} onChange={onAddress} error={errors.pin} placeholder="000000" inputMode="numeric" maxLength={6} autoComplete="postal-code" />
              <Field label="e-mail" name="email" type="email" value={address.email} onChange={onAddress} error={errors.email} placeholder="e-mail" autoComplete="email" />
              <Field label="Phone Number" name="phone" value={address.phone} onChange={onAddress} error={errors.phone} placeholder="+919876543210" inputMode="tel" autoComplete="tel" />
              <Field label="State" name="state" value={address.state} onChange={onAddress} error={errors.state} placeholder="State" autoComplete="address-level1" />
              <Field label="Country" name="country" value={address.country} onChange={onAddress} placeholder="India" autoComplete="country-name" />
              {user && (
                <label className="flex items-center gap-2 text-xs sm:col-span-3">
                  <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} /> Save this address for next time
                </label>
              )}
            </div>
          )}
        </section>

        <section className="bg-surface p-4" aria-label="Grand total">
          <h2 className="mb-3">Grand Total</h2>
          {quoteError && <ErrorMessage message={quoteError} />}
          {quote && (
            <dl className={`space-y-2 text-sm ${quoting ? 'opacity-60' : ''}`}>
              <div className="flex justify-between"><dt className="text-muted">Price ({cart.count} item{cart.count === 1 ? '' : 's'})</dt><dd>{formatPrice(quote.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Tax</dt><dd>{formatPrice(quote.tax)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Delivery Charges</dt><dd>{quote.deliveryCharge === 0 ? 'Free' : formatPrice(quote.deliveryCharge)}</dd></div>
              {quote.discount > 0 && <div className="flex justify-between text-ok"><dt>Discount ({quote.coupon?.code})</dt><dd>−{formatPrice(quote.discount)}</dd></div>}
              {quote.pointsRedeemed > 0 && <div className="flex justify-between text-ok"><dt>Gift points ({quote.pointsRedeemed})</dt><dd>−{formatPrice(quote.pointsRedeemed)}</dd></div>}
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Total Amount</dt><dd>{formatPrice(quote.total)}</dd></div>
              {quote.pointsEarned > 0 && <p className="text-xs text-muted">You will earn {quote.pointsEarned} gift point{quote.pointsEarned === 1 ? '' : 's'}.</p>}
            </dl>
          )}

          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => { e.preventDefault(); setCoupon(couponInput.trim().toUpperCase()); }}
          >
            <label htmlFor="coupon" className="sr-only">Coupon code</label>
            <input id="coupon" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} maxLength={30} placeholder="Apply Coupon" className="field" />
            <button type="submit" className="btn-primary">Apply</button>
          </form>
          {quote?.coupon && <p className={`mt-1 text-xs ${quote.coupon.applied ? 'text-ok' : 'text-danger'}`} role="status">{quote.coupon.message}</p>}
          {!quote?.coupon && <p className="mt-1 text-[10px] text-muted">Try WELCOME100 (₹100 off ₹400+) or BOOK10 (10% off ₹300+)</p>}

          {user && (
            <div className="mt-4 border-t border-line pt-3 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={redeem} onChange={(e) => setRedeem(e.target.checked)} disabled={!quote || quote.pointsBalance === 0} />
                Redeem gift points ({user.giftPoints} available)
              </label>
              {redeem && quote && <p className="mt-1 text-xs text-muted">Up to {quote.maxRedeemablePoints} points (max 50% of the bill, 1 point = ₹1).</p>}
            </div>
          )}

          <button type="button" onClick={proceed} disabled={!quote || quoting} className="btn-primary mt-4 w-full">
            {user ? 'Pay Now' : 'Sign in to checkout'}
          </button>
        </section>
      </div>
    </div>
  );
}
