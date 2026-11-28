import { describe, expect, it } from 'vitest';
import { buildPayment, luhnValid } from './PaymentPage.jsx';

const validCard = { cardNumber: '4242 4242 4242 4242', nameOnCard: 'Asha Rao', cvv: '123', expiry: '12/2099', vpa: '', provider: 'PayWallet' };

describe('payment validation', () => {
  it('accepts Luhn-valid numbers only', () => {
    expect(luhnValid('4242 4242 4242 4242')).toBe(true);
    expect(luhnValid('4242 4242 4242 4243')).toBe(false);
    expect(luhnValid('12')).toBe(false);
  });

  it('validates credit/debit card fields', () => {
    expect(buildPayment('credit_card', validCard).errors).toEqual({});
    const bad = buildPayment('debit_card', { ...validCard, cardNumber: '1111', cvv: '1', expiry: '01/2001', nameOnCard: ' ' }).errors;
    expect(Object.keys(bad).sort()).toEqual(['cardNumber', 'cvv', 'expiry', 'nameOnCard']);
  });

  it('validates UPI ids', () => {
    expect(buildPayment('upi', { ...validCard, vpa: 'asha@okbank' }).errors).toEqual({});
    expect(buildPayment('upi', { ...validCard, vpa: 'not-a-vpa' }).errors.vpa).toBeTruthy();
  });

  it('validates wallet provider', () => {
    expect(buildPayment('wallet', validCard).errors).toEqual({});
    expect(buildPayment('wallet', { ...validCard, provider: 'Unknown' }).errors.provider).toBeTruthy();
  });

  it('only sends the fields for the chosen method', () => {
    expect(Object.keys(buildPayment('upi', validCard).payment).sort()).toEqual(['method', 'vpa']);
  });
});
