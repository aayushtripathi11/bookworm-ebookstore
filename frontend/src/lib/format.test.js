import { describe, expect, it } from 'vitest';
import { formatCardNumber, formatExpiry, formatPrice, deliveryText } from './format.js';

describe('format helpers', () => {
  it('formats INR prices', () => {
    expect(formatPrice(399)).toBe('₹399');
    expect(formatPrice(468.96)).toBe('₹468.96');
  });

  it('groups card numbers and formats expiry as MM/YYYY while typing', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42a42')).toBe('4242');
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('122030')).toBe('12/2030');
    expect(formatExpiry('12/20')).toBe('12/20');
  });

  it('shows instant download for eBooks and a delivery date otherwise', () => {
    expect(deliveryText({ format: 'eBook', estimatedDelivery: '2030-01-01T00:00:00Z' })).toBe('Instant download');
    expect(deliveryText({ format: 'Paperback', estimatedDelivery: '2030-01-07T12:00:00Z' })).toMatch(/^Delivery by /);
  });
});
