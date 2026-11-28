import { z } from 'zod';
import { badRequest } from '../lib/errors.js';
import { expiryValid, luhnValid } from '../services/payment.js';

/** Validates req[source] with a zod schema; replaces it with the parsed (allow-listed) value. */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const first = result.error.issues[0];
      const where = first?.path?.length ? `${first.path.join('.')}: ` : '';
      return next(badRequest(`${where}${first?.message || 'Invalid request'}`));
    }
    // Express 5 makes req.query a getter; store parsed values separately.
    req.valid = { ...(req.valid || {}), [source]: result.data };
    next();
  };
}

const text = (max) => z.string().trim().min(1).max(max);

export const schemas = {
  register: z.object({
    name: text(80),
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(8).max(128),
  }),
  login: z.object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(128),
  }),
  bookQuery: z.object({
    category: z.string().regex(/^[a-z0-9-]+$/).max(60).optional(),
    q: z.string().trim().max(100).optional(),
    publisherId: z.coerce.number().int().positive().optional(),
    writerId: z.coerce.number().int().positive().optional(),
    language: z.string().max(40).optional(),
    format: z.enum(['Paperback', 'Hard Cover', 'eBook']).optional(),
    section: z.enum(['regular', 'bestseller', 'new']).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    sort: z.enum(['relevance', 'price_asc', 'price_desc', 'rating', 'newest']).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
  cartItems: z.object({
    items: z
      .array(z.object({ bookId: z.number().int().positive(), quantity: z.number().int().min(1).max(20) }))
      .min(1)
      .max(50),
    couponCode: z.string().trim().max(30).optional(),
    redeemPoints: z.number().int().min(0).max(1_000_000).optional(),
  }),
  address: z.object({
    firstName: text(60),
    lastName: text(60),
    line1: text(120),
    line2: z.string().trim().max(120).optional(),
    city: text(60),
    pin: z.string().trim().regex(/^\d{6}$/, 'PIN must be 6 digits'),
    state: text(60),
    country: text(60).default('India'),
    phone: z.string().trim().regex(/^\+?[0-9]{10,14}$/, 'Phone must be 10-14 digits'),
    email: z.string().trim().email().max(254),
  }),
  review: z.object({
    rating: z.number().int().min(1).max(5),
    body: text(100),
  }),
};

const cardPayment = (method) =>
  z.object({
    method: z.literal(method),
    cardNumber: z.string().regex(/^[0-9 -]{13,23}$/, 'Invalid card number').refine(luhnValid, 'Invalid card number'),
    nameOnCard: text(80),
    cvv: z.string().regex(/^\d{3,4}$/, 'Invalid CVV'),
    expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{4}$/, 'Expiry must be MM/YYYY').refine((v) => expiryValid(v), 'Card has expired'),
  });

export const paymentSchema = z.discriminatedUnion('method', [
  cardPayment('credit_card'),
  cardPayment('debit_card'),
  z.object({ method: z.literal('upi'), vpa: z.string().regex(/^[\w.-]{2,}@[a-zA-Z]{2,}$/, 'Invalid UPI id') }),
  z.object({ method: z.literal('wallet'), provider: z.enum(['PayWallet', 'QuickPay', 'BookWallet']) }),
]);

schemas.checkout = z.object({
  items: schemas.cartItems.shape.items,
  couponCode: schemas.cartItems.shape.couponCode,
  redeemPoints: schemas.cartItems.shape.redeemPoints,
  addressId: z.number().int().positive().optional(),
  address: schemas.address.optional(),
  saveAddress: z.boolean().optional(),
  payment: paymentSchema,
}).refine((v) => v.addressId || v.address, { message: 'A delivery address is required', path: ['address'] });
