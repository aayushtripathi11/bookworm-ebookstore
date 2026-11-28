import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { formatCardNumber, formatExpiry, formatPrice } from '../lib/format.js';

const METHODS = [
  { id: 'credit_card', label: 'Credit Card' },
  { id: 'debit_card', label: 'Debit card' },
  { id: 'upi', label: 'UPI' },
  { id: 'wallet', label: 'Wallet' },
];
const WALLETS = ['PayWallet', 'QuickPay', 'BookWallet'];

export function luhnValid(number) {
  const digits = number.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (dbl) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

function expiryOk(v) {
  const m = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(v);
  if (!m) return false;
  const now = new Date();
  const y = Number(m[2]);
  return y > now.getFullYear() || (y === now.getFullYear() && Number(m[1]) >= now.getMonth() + 1);
}

/** Returns { errors, payment } where payment is the API payload when valid. */
export function buildPayment(method, f) {
  const errors = {};
  if (method === 'credit_card' || method === 'debit_card') {
    if (!luhnValid(f.cardNumber)) errors.cardNumber = 'Enter a valid card number';
    if (!f.nameOnCard.trim()) errors.nameOnCard = 'Name on card is required';
    if (!/^\d{3,4}$/.test(f.cvv)) errors.cvv = 'Enter the 3 or 4 digit CVV';
    if (!expiryOk(f.expiry)) errors.expiry = 'Enter a valid future date (MM/YYYY)';
    return { errors, payment: { method, cardNumber: f.cardNumber, nameOnCard: f.nameOnCard.trim(), cvv: f.cvv, expiry: f.expiry } };
  }
  if (method === 'upi') {
    if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(f.vpa)) errors.vpa = 'Enter a valid UPI id, e.g. name@bank';
    return { errors, payment: { method, vpa: f.vpa } };
  }
  if (!WALLETS.includes(f.provider)) errors.provider = 'Choose a wallet';
  return { errors, payment: { method, provider: f.provider } };
}

function Input({ id, label, error, ...rest }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} className="field" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
      {error && <p id={`${id}-err`} className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export default function PaymentPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const cart = useCart();
  const { refresh } = useAuth();
  const checkout = state?.checkout;

  const [method, setMethod] = useState('credit_card');
  const [fields, setFields] = useState({ cardNumber: '', nameOnCard: '', cvv: '', expiry: '', vpa: '', provider: WALLETS[0] });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');

  if (!checkout || cart.lines.length === 0) return <Navigate to="/cart" replace />;

  const set = (name) => (e) => {
    let v = e.target.value;
    if (name === 'cardNumber') v = formatCardNumber(v);
    if (name === 'expiry') v = formatExpiry(v);
    if (name === 'cvv') v = v.replace(/\D/g, '').slice(0, 4);
    setFields((f) => ({ ...f, [name]: v }));
  };

  const pay = async (e) => {
    e.preventDefault();
    if (busy) return;
    const { errors: errs, payment } = buildPayment(method, fields);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setServerError('');
    try {
      const { order } = await api.placeOrder({ ...checkout, items: cart.items, payment });
      cart.clear();
      refresh();
      navigate('/order-confirmation', { replace: true, state: { order } });
    } catch (err) {
      setServerError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#0f2a4a] p-4">
      <form onSubmit={pay} noValidate className="w-full max-w-2xl bg-surface" aria-label="Complete payment">
        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-4 py-3 text-sm">
          <h1>Complete Payment</h1>
          <PayableAmount checkout={checkout} items={cart.items} />
        </div>
        <div className="grid sm:grid-cols-[9rem_1fr]">
          <div role="tablist" aria-label="Payment method" className="flex bg-surface-2 sm:block">
            {METHODS.map((m) => (
              <button
                key={m.id} type="button" role="tab" aria-selected={method === m.id}
                onClick={() => { setMethod(m.id); setErrors({}); setServerError(''); }}
                className={`flex-1 px-4 py-3 text-left text-xs sm:block sm:w-full ${method === m.id ? 'border-brand bg-surface text-text sm:border-l-2' : 'text-muted hover:text-text'}`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="p-4" role="tabpanel">
            {(method === 'credit_card' || method === 'debit_card') && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input id="cardNumber" label="Card Number" value={fields.cardNumber} onChange={set('cardNumber')} error={errors.cardNumber} placeholder="XXXX-XXXX-XXXX-XXXX" inputMode="numeric" autoComplete="cc-number" />
                <Input id="nameOnCard" label="Name on Card" value={fields.nameOnCard} onChange={set('nameOnCard')} error={errors.nameOnCard} placeholder="Name" autoComplete="cc-name" maxLength={80} />
                <Input id="cvv" label="CVV" value={fields.cvv} onChange={set('cvv')} error={errors.cvv} placeholder="XXX" inputMode="numeric" type="password" autoComplete="cc-csc" />
                <Input id="expiry" label="Date of Expiry" value={fields.expiry} onChange={set('expiry')} error={errors.expiry} placeholder="MM/YYYY" inputMode="numeric" autoComplete="cc-exp" />
              </div>
            )}
            {method === 'upi' && (
              <Input id="vpa" label="UPI ID" value={fields.vpa} onChange={set('vpa')} error={errors.vpa} placeholder="name@bank" autoComplete="off" maxLength={60} />
            )}
            {method === 'wallet' && (
              <fieldset>
                <legend className="label">Choose a wallet</legend>
                <div className="space-y-2">
                  {WALLETS.map((w) => (
                    <label key={w} className="flex cursor-pointer items-center gap-2 border border-line p-3 text-sm">
                      <input type="radio" name="wallet" checked={fields.provider === w} onChange={() => setFields((f) => ({ ...f, provider: w }))} /> {w}
                    </label>
                  ))}
                </div>
                {errors.provider && <p className="mt-1 text-xs text-danger">{errors.provider}</p>}
              </fieldset>
            )}

            <p className="mt-3 text-[10px] text-muted">Demo store: no real payment is taken and card details are never stored. Test decline card: 4000 0000 0000 0002.</p>
            {serverError && <p className="mt-3 border-l-4 border-danger bg-surface-2 px-3 py-2 text-sm" role="alert">{serverError}</p>}
            <div className="mt-4 text-right">
              <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Processing...' : 'Pay Now'}</button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

/** Shows the server-computed payable amount for the pending checkout. */
function PayableAmount({ checkout, items }) {
  const [amount, setAmount] = useState(null);
  const itemsKey = JSON.stringify(items);
  useEffect(() => {
    let cancelled = false;
    api.quote({ items: JSON.parse(itemsKey), couponCode: checkout.couponCode, redeemPoints: checkout.redeemPoints })
      .then(({ quote }) => { if (!cancelled) setAmount(quote.total); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [checkout, itemsKey]);
  return <strong>Payable Amount: {amount === null ? '...' : formatPrice(amount)}</strong>;
}
