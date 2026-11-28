import { randomBytes } from 'node:crypto';

/**
 * Simulated payment gateway. NO real money moves and NO card data is persisted:
 * only the method, a reference id and a masked detail (last 4 / masked VPA) are returned.
 * Test card 4000 0000 0000 0002 is always declined.
 */

export function luhnValid(number) {
  const digits = number.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

export function expiryValid(mmYYYY, now = new Date()) {
  const m = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(mmYYYY);
  if (!m) return false;
  const month = Number(m[1]);
  const year = Number(m[2]);
  const y = now.getUTCFullYear();
  const mo = now.getUTCMonth() + 1;
  return year > y || (year === y && month >= mo);
}

const mask = (vpa) => {
  const [name, host] = vpa.split('@');
  return `${name.slice(0, 2)}***@${host}`;
};

/** @returns {{ status: 'paid'|'failed', reference: string, detail: string, message?: string }} */
export function processPayment(payment) {
  const reference = `BW-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
  switch (payment.method) {
    case 'credit_card':
    case 'debit_card': {
      const digits = payment.cardNumber.replace(/\D/g, '');
      const detail = `${payment.method === 'credit_card' ? 'Credit' : 'Debit'} card ending ${digits.slice(-4)}`;
      if (digits === '4000000000000002') {
        return { status: 'failed', reference, detail, message: 'Your card was declined' };
      }
      return { status: 'paid', reference, detail };
    }
    case 'upi':
      return { status: 'paid', reference, detail: mask(payment.vpa) };
    case 'wallet':
      return { status: 'paid', reference, detail: payment.provider };
    default:
      return { status: 'failed', reference, detail: '', message: 'Unsupported payment method' };
  }
}
