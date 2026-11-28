import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api/client.js';
import { AuthProvider } from '../context/AuthContext.jsx';
import { CartProvider } from '../context/CartContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import CartPage from './CartPage.jsx';
import LoginPage from './LoginPage.jsx';

vi.mock('../api/client.js', () => ({
  api: {
    me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn(), quote: vi.fn(), addresses: vi.fn(),
  },
}));

const book = { id: 1, title: 'Joy of Minimalism', price: 149, format: 'Paperback', estimatedDelivery: '2030-01-05T00:00:00Z',
  writer: { id: 1, name: 'Daniel Reed' }, cover: { bg: '#facc15', fg: '#111' } };

const quote = { lines: [], subtotal: 149, tax: 17.88, deliveryCharge: 40, discount: 0, pointsRedeemed: 0, pointsBalance: 0,
  maxRedeemablePoints: 0, pointsEarned: 1, total: 206.88, coupon: null };

function renderApp(ui, { cart } = {}) {
  if (cart) localStorage.setItem('bookworm.cart.v1', JSON.stringify(cart));
  return render(
    <MemoryRouter>
      <ToastProvider><AuthProvider><CartProvider>{ui}</CartProvider></AuthProvider></ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  api.me.mockResolvedValue({ user: null });
  api.quote.mockResolvedValue({ quote });
  api.addresses.mockResolvedValue({ addresses: [] });
});

describe('CartPage', () => {
  it('shows the empty state when there is nothing in the cart', async () => {
    renderApp(<CartPage />);
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument();
  });

  it('shows the server-computed totals and asks guests to sign in', async () => {
    renderApp(<CartPage />, { cart: [{ book, quantity: 1 }] });
    expect(await screen.findByText('₹206.88')).toBeInTheDocument();
    expect(screen.getByText('Tax')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in to checkout/i })).toBeInTheDocument();
    expect(api.quote).toHaveBeenCalledWith(expect.objectContaining({ items: [{ bookId: 1, quantity: 1 }] }));
  });

  it('updates quantity in the cart', async () => {
    const user = userEvent.setup();
    renderApp(<CartPage />, { cart: [{ book, quantity: 1 }] });
    await screen.findByText('₹206.88');
    await user.click(screen.getByRole('button', { name: /increase quantity/i }));
    expect(screen.getByRole('group', { name: /quantity for joy/i })).toHaveTextContent('2');
    await waitFor(() => expect(api.quote).toHaveBeenLastCalledWith(expect.objectContaining({ items: [{ bookId: 1, quantity: 2 }] })));
  });

  it('validates the delivery address before proceeding to payment', async () => {
    const user = userEvent.setup();
    api.me.mockResolvedValue({ user: { id: 1, name: 'Asha', email: 'a@b.co', giftPoints: 0 } });
    renderApp(<CartPage />, { cart: [{ book, quantity: 1 }] });
    await screen.findByText('₹206.88');
    await user.click(await screen.findByRole('button', { name: /pay now/i }));
    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('PIN must be 6 digits')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid e-mail')).toBeInTheDocument();
  });
});

describe('LoginPage', () => {
  it('shows validation errors without calling the API', async () => {
    const user = userEvent.setup();
    renderApp(<LoginPage />);
    await user.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid e-mail')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(api.login).not.toHaveBeenCalled();
  });

  it('shows a server error for bad credentials', async () => {
    const user = userEvent.setup();
    api.login.mockRejectedValue(new Error('Invalid e-mail or password'));
    renderApp(<LoginPage />);
    await user.type(await screen.findByLabelText('e-mail'), 'a@b.co');
    await user.type(screen.getByLabelText('Password'), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid e-mail or password');
  });

  it('switches to registration and enforces the password length', async () => {
    const user = userEvent.setup();
    renderApp(<LoginPage />);
    await user.click(await screen.findByRole('button', { name: /create an account/i }));
    await user.type(screen.getByLabelText('Name'), 'Asha');
    await user.type(screen.getByLabelText('e-mail'), 'a@b.co');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Use at least 8 characters')).toBeInTheDocument();
    expect(api.register).not.toHaveBeenCalled();
  });
});
