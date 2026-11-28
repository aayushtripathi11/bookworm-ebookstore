import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CartProvider, useCart } from './CartContext.jsx';

const book = (id) => ({ id, title: `Book ${id}`, price: 100, writer: { name: 'A' }, cover: { bg: '#000', fg: '#fff' } });
const wrapper = ({ children }) => <CartProvider>{children}</CartProvider>;

describe('CartContext', () => {
  it('adds, merges quantities, updates and removes lines', () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.add(book(1)));
    act(() => result.current.add(book(1), 2));
    act(() => result.current.add(book(2)));
    expect(result.current.count).toBe(4);
    expect(result.current.items).toEqual([{ bookId: 1, quantity: 3 }, { bookId: 2, quantity: 1 }]);

    act(() => result.current.setQuantity(1, 1));
    expect(result.current.count).toBe(2);
    act(() => result.current.setQuantity(2, 0));
    expect(result.current.lines).toHaveLength(1);
    act(() => result.current.remove(1));
    expect(result.current.lines).toHaveLength(0);
  });

  it('caps quantity at 20 and sends only ids + quantities (never prices) to the server', () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.add(book(1), 99));
    expect(result.current.items).toEqual([{ bookId: 1, quantity: 20 }]);
  });

  it('persists to localStorage and ignores corrupted data', () => {
    const first = renderHook(() => useCart(), { wrapper });
    act(() => first.result.current.add(book(7)));
    first.unmount();
    const second = renderHook(() => useCart(), { wrapper });
    expect(second.result.current.count).toBe(1);
    second.unmount();

    localStorage.setItem('bookworm.cart.v1', '{not json');
    const third = renderHook(() => useCart(), { wrapper });
    expect(third.result.current.count).toBe(0);
  });
});
