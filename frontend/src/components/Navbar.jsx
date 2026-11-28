import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

const linkClass = ({ isActive }) => `px-3 py-2 text-xs hover:text-text ${isActive ? 'text-text' : 'text-muted'}`;

export default function Navbar({ theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <nav className="mx-auto flex max-w-7xl items-center gap-1 px-4 py-2" aria-label="Main">
        <Link to="/" className="mr-3 flex items-center gap-2 text-sm font-semibold">
          <span aria-hidden="true">📖</span> Book Worm
        </Link>

        <div className="hidden items-center md:flex">
          <NavLink to="/orders" className={linkClass}>My Orders</NavLink>
          <NavLink to="/wishlist" className={linkClass}>My Wishlist</NavLink>
          <NavLink to="/writers" className={linkClass}>My Writers</NavLink>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={onToggleTheme} className="px-2 py-2 text-xs text-muted hover:text-text" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <Link to="/cart" className="relative px-2 py-2 text-lg" aria-label={`Shopping cart, ${count} items`}>
            <span aria-hidden="true">🛒</span>
            {count > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] text-white">{count}</span>
            )}
          </Link>
          {user ? (
            <div className="hidden items-center gap-2 md:flex">
              <span className="text-xs text-muted" title="Gift points">★ {user.giftPoints} pts</span>
              <span className="text-xs">{user.name}</span>
              <button type="button" onClick={handleLogout} className="px-2 py-1 text-xs text-link underline">Sign out</button>
            </div>
          ) : (
            <Link to="/login" className="hidden px-2 py-1 text-xs text-link underline md:block">Sign in</Link>
          )}
          <button
            type="button"
            className="px-2 py-2 text-lg md:hidden"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            ☰
          </button>
        </div>
      </nav>

      {open && (
        <div className="flex flex-col border-t border-line px-4 py-2 md:hidden">
          <NavLink to="/orders" className={linkClass} onClick={() => setOpen(false)}>My Orders</NavLink>
          <NavLink to="/wishlist" className={linkClass} onClick={() => setOpen(false)}>My Wishlist</NavLink>
          <NavLink to="/writers" className={linkClass} onClick={() => setOpen(false)}>My Writers</NavLink>
          {user ? (
            <button type="button" onClick={handleLogout} className="px-3 py-2 text-left text-xs text-link underline">
              Sign out ({user.name} · {user.giftPoints} pts)
            </button>
          ) : (
            <Link to="/login" className="px-3 py-2 text-xs text-link underline" onClick={() => setOpen(false)}>Sign in</Link>
          )}
        </div>
      )}
    </header>
  );
}
