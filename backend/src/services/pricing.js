import { badRequest } from '../lib/errors.js';
import { fromPaise, toPaise } from '../lib/money.js';

export const TAX_RATE = 0.12;
export const FREE_DELIVERY_AT = 300; // INR, physical items only
export const DELIVERY_CHARGE = 40; // INR
export const POINT_VALUE = 1; // 1 gift point = INR 1
export const MAX_POINTS_SHARE = 0.5; // points may cover at most 50% of the payable amount
export const POINTS_EARN_PER = 100; // 1 point earned per INR 100 paid

/**
 * Server-side price calculation. The client NEVER supplies prices; only book ids + quantities.
 * @param db        query executor ({ query })
 * @param userId    number | null (guests cannot redeem points)
 * @param input     { items: [{bookId, quantity}], couponCode?, redeemPoints? }
 */
export async function computeQuote(db, userId, input) {
  const merged = new Map();
  for (const { bookId, quantity } of input.items) {
    merged.set(bookId, (merged.get(bookId) || 0) + quantity);
  }
  const ids = [...merged.keys()];
  if (ids.length === 0) throw badRequest('Cart is empty');

  const { rows } = await db.query(
    `SELECT id, title, price, stock, format, delivery_days FROM books WHERE id IN (${ids.map((_, i) => `$${i + 1}`).join(', ')})`,
    ids,
  );
  const byId = new Map(rows.map((r) => [r.id, r]));

  const lines = [];
  let subtotal = 0;
  let physical = 0;
  let maxDays = 0;
  for (const [bookId, quantity] of merged) {
    const b = byId.get(bookId);
    if (!b) throw badRequest(`Book ${bookId} does not exist`);
    if (b.stock < quantity) throw badRequest(`Only ${b.stock} copies of "${b.title}" are available`);
    const lineTotal = toPaise(b.price) * quantity;
    subtotal += lineTotal;
    if (b.format !== 'eBook') physical += lineTotal;
    maxDays = Math.max(maxDays, b.delivery_days);
    lines.push({ bookId, title: b.title, quantity, unitPrice: b.price, lineTotal: fromPaise(lineTotal) });
  }

  const tax = Math.round(subtotal * TAX_RATE);
  const delivery = physical === 0 || physical >= toPaise(FREE_DELIVERY_AT) ? 0 : toPaise(DELIVERY_CHARGE);

  // Coupon
  let discount = 0;
  let coupon = null;
  if (input.couponCode) {
    const code = input.couponCode.trim().toUpperCase();
    const { rows: found } = await db.query(
      'SELECT code, discount_type, value, min_subtotal FROM coupons WHERE code = $1 AND active = true',
      [code],
    );
    const c = found[0];
    if (!c) {
      coupon = { code, applied: false, message: 'Invalid coupon code' };
    } else if (subtotal < toPaise(c.min_subtotal)) {
      coupon = { code, applied: false, message: `Minimum order of \u20B9${c.min_subtotal} required` };
    } else {
      discount = c.discount_type === 'flat' ? toPaise(c.value) : Math.round((subtotal * c.value) / 100);
      discount = Math.min(discount, subtotal);
      coupon = { code, applied: true, message: 'Coupon applied' };
    }
  }

  const beforePoints = subtotal + tax + delivery - discount;

  // Gift points
  let pointsBalance = 0;
  if (userId) {
    const { rows: u } = await db.query('SELECT gift_points FROM users WHERE id = $1', [userId]);
    pointsBalance = u[0]?.gift_points ?? 0;
  }
  const maxByShare = Math.floor((beforePoints * MAX_POINTS_SHARE) / 100 / POINT_VALUE);
  const pointsRedeemed = Math.max(0, Math.min(input.redeemPoints || 0, pointsBalance, maxByShare));

  const total = beforePoints - pointsRedeemed * POINT_VALUE * 100;
  const pointsEarned = Math.floor(fromPaise(total) / POINTS_EARN_PER);

  return {
    lines,
    subtotal: fromPaise(subtotal),
    tax: fromPaise(tax),
    deliveryCharge: fromPaise(delivery),
    discount: fromPaise(discount),
    pointsRedeemed,
    pointsBalance,
    maxRedeemablePoints: Math.min(pointsBalance, maxByShare),
    pointsEarned,
    total: fromPaise(total),
    totalPaise: total,
    coupon,
    maxDeliveryDays: maxDays,
  };
}
