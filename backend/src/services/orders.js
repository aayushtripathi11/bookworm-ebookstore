import { badRequest, HttpError, notFound } from '../lib/errors.js';
import { getBooksByIds } from './catalog.js';
import { computeQuote } from './pricing.js';
import { processPayment } from './payment.js';

export const CANCEL_WINDOW_HOURS = 48;

function toAddressRow(a) {
  return {
    id: a.id,
    firstName: a.first_name,
    lastName: a.last_name,
    line1: a.line1,
    line2: a.line2 || '',
    city: a.city,
    pin: a.pin,
    state: a.state,
    country: a.country,
    phone: a.phone,
    email: a.email,
  };
}
export { toAddressRow };

export async function createAddress(db, userId, a) {
  const { rows } = await db.query(
    `INSERT INTO addresses (user_id, first_name, last_name, line1, line2, city, pin, state, country, phone, email)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [userId, a.firstName, a.lastName, a.line1, a.line2 || null, a.city, a.pin, a.state, a.country, a.phone, a.email],
  );
  return toAddressRow(rows[0]);
}

/**
 * Places an order atomically: reserve stock, redeem points, charge (simulated) payment, persist order.
 * Any failure (including a declined payment) rolls the whole transaction back.
 */
export async function placeOrder(db, userId, input) {
  return db.withTransaction(async (tx) => {
    // Resolve delivery address (must belong to the user)
    let address;
    if (input.addressId) {
      const { rows } = await tx.query('SELECT * FROM addresses WHERE id = $1 AND user_id = $2', [input.addressId, userId]);
      if (!rows[0]) throw badRequest('Selected address not found');
      address = toAddressRow(rows[0]);
    } else {
      address = input.saveAddress ? await createAddress(tx, userId, input.address) : { id: null, ...input.address, line2: input.address.line2 || '' };
    }

    const quote = await computeQuote(tx, userId, input);

    // Reserve stock atomically (guarded UPDATE prevents overselling)
    for (const line of quote.lines) {
      const r = await tx.query(
        'UPDATE books SET stock = stock - $1::int, copies_sold = copies_sold + $1::int WHERE id = $2 AND stock >= $1::int RETURNING id',
        [line.quantity, line.bookId],
      );
      if (r.rows.length === 0) throw badRequest(`"${line.title}" just went out of stock`);
    }

    // Redeem points and credit earned points in one guarded UPDATE
    const pts = await tx.query(
      'UPDATE users SET gift_points = gift_points - $1::int + $2::int WHERE id = $3 AND gift_points >= $1::int RETURNING gift_points',
      [quote.pointsRedeemed, quote.pointsEarned, userId],
    );
    if (pts.rows.length === 0) throw badRequest('Not enough gift points');

    const payment = processPayment(input.payment);
    if (payment.status !== 'paid') throw new HttpError(402, payment.message || 'Payment failed');

    const now = new Date();
    const estimated = new Date(now.getTime() + Math.max(quote.maxDeliveryDays, 1) * 86400000);
    const deadline = new Date(now.getTime() + CANCEL_WINDOW_HOURS * 3600000);
    const applied = quote.coupon?.applied ? quote.coupon.code : null;

    const o = await tx.query(
      `INSERT INTO orders (user_id, status, subtotal, tax, delivery_charge, discount, points_redeemed, points_earned, total,
                           coupon_code, ship_name, ship_line1, ship_line2, ship_city, ship_pin, ship_state, ship_country,
                           ship_phone, estimated_delivery, cancel_deadline)
       VALUES ($1,'confirmed',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
      [userId, quote.subtotal, quote.tax, quote.deliveryCharge, quote.discount, quote.pointsRedeemed, quote.pointsEarned,
        quote.total, applied, `${address.firstName} ${address.lastName}`, address.line1, address.line2 || null, address.city,
        address.pin, address.state, address.country, address.phone, estimated.toISOString(), deadline.toISOString()],
    );
    const orderId = o.rows[0].id;

    for (const line of quote.lines) {
      await tx.query('INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES ($1,$2,$3,$4)', [
        orderId, line.bookId, line.quantity, line.unitPrice,
      ]);
    }
    await tx.query(
      `INSERT INTO payments (order_id, method, status, amount, reference, detail) VALUES ($1,$2,'paid',$3,$4,$5)`,
      [orderId, input.payment.method, quote.total, payment.reference, payment.detail],
    );

    return getOrder(tx, userId, orderId);
  });
}

async function hydrateOrders(db, orderRows) {
  if (orderRows.length === 0) return [];
  const ids = orderRows.map((o) => o.id);
  const ph = ids.map((_, i) => `$${i + 1}`).join(', ');
  const [{ rows: items }, { rows: pays }] = await Promise.all([
    db.query(`SELECT order_id, book_id, quantity, unit_price FROM order_items WHERE order_id IN (${ph}) ORDER BY id`, ids),
    db.query(`SELECT order_id, method, status, reference, detail FROM payments WHERE order_id IN (${ph}) ORDER BY id`, ids),
  ]);
  const books = await getBooksByIds(db, [...new Set(items.map((i) => i.book_id))]);
  const bookById = new Map(books.map((b) => [b.id, b]));
  const now = Date.now();

  return orderRows.map((o) => ({
    id: o.id,
    status: o.status,
    createdAt: new Date(o.created_at).toISOString(),
    estimatedDelivery: new Date(o.estimated_delivery).toISOString(),
    cancelDeadline: new Date(o.cancel_deadline).toISOString(),
    cancelledAt: o.cancelled_at ? new Date(o.cancelled_at).toISOString() : null,
    canCancel: o.status === 'confirmed' && now <= new Date(o.cancel_deadline).getTime(),
    subtotal: o.subtotal,
    tax: o.tax,
    deliveryCharge: o.delivery_charge,
    discount: o.discount,
    pointsRedeemed: o.points_redeemed,
    pointsEarned: o.points_earned,
    total: o.total,
    couponCode: o.coupon_code,
    shipping: {
      name: o.ship_name, line1: o.ship_line1, line2: o.ship_line2 || '', city: o.ship_city,
      pin: o.ship_pin, state: o.ship_state, country: o.ship_country, phone: o.ship_phone,
    },
    items: items
      .filter((i) => i.order_id === o.id)
      .map((i) => ({ book: bookById.get(i.book_id), quantity: i.quantity, unitPrice: i.unit_price })),
    payment: pays.filter((p) => p.order_id === o.id).map((p) => ({
      method: p.method, status: p.status, reference: p.reference, detail: p.detail,
    }))[0] || null,
  }));
}

export async function listOrders(db, userId) {
  const { rows } = await db.query('SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC, id DESC', [userId]);
  return hydrateOrders(db, rows);
}

export async function getOrder(db, userId, orderId) {
  const { rows } = await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [orderId, userId]);
  if (!rows[0]) throw notFound('Order not found');
  return (await hydrateOrders(db, rows))[0];
}

/** Cancels within the 48h window: restores stock + points, refunds payment. */
export async function cancelOrder(db, userId, orderId) {
  return db.withTransaction(async (tx) => {
    const { rows } = await tx.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [orderId, userId]);
    const o = rows[0];
    if (!o) throw notFound('Order not found');
    if (o.status !== 'confirmed') throw badRequest('Order is already cancelled');
    if (Date.now() > new Date(o.cancel_deadline).getTime()) {
      throw badRequest(`Orders can only be cancelled within ${CANCEL_WINDOW_HOURS} hours of purchase`);
    }

    await tx.query("UPDATE orders SET status = 'cancelled', cancelled_at = $2 WHERE id = $1", [orderId, new Date().toISOString()]);

    const { rows: items } = await tx.query('SELECT book_id, quantity FROM order_items WHERE order_id = $1', [orderId]);
    for (const i of items) {
      await tx.query('UPDATE books SET stock = stock + $1::int, copies_sold = copies_sold - $1::int WHERE id = $2', [i.quantity, i.book_id]);
    }
    // give back redeemed points, take back earned points (never below zero)
    await tx.query(
      `UPDATE users SET gift_points = GREATEST(0, gift_points + $1::int - $2::int) WHERE id = $3`,
      [o.points_redeemed, o.points_earned, userId],
    );
    await tx.query("UPDATE payments SET status = 'refunded' WHERE order_id = $1", [orderId]);

    return getOrder(tx, userId, orderId);
  });
}


