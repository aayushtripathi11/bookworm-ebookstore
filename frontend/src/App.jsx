import { Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import { useTheme } from './hooks/useTheme.js';
import BookPage from './pages/BookPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CatalogPage from './pages/CatalogPage.jsx';
import ConfirmationPage from './pages/ConfirmationPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import PaymentPage from './pages/PaymentPage.jsx';
import WishlistPage from './pages/WishlistPage.jsx';
import WritersPage from './pages/WritersPage.jsx';

function NotFound() {
  return (
    <div className="mx-auto max-w-md p-8 text-center">
      <h1 className="text-lg">Page not found</h1>
      <Link to="/" className="mt-3 inline-block text-link underline">Back to the store</Link>
    </div>
  );
}

export default function App() {
  const { theme, toggle } = useTheme();
  return (
    <div className="min-h-screen bg-bg text-text">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-brand focus:p-2 focus:text-white">Skip to content</a>
      <Navbar theme={theme} onToggleTheme={toggle} />
      <div id="main">
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/books/:id" element={<BookPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/writers" element={<WritersPage />} />
          <Route path="/payment" element={<RequireAuth><PaymentPage /></RequireAuth>} />
          <Route path="/order-confirmation" element={<RequireAuth><ConfirmationPage /></RequireAuth>} />
          <Route path="/orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
          <Route path="/wishlist" element={<RequireAuth><WishlistPage /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
      <footer className="mt-8 border-t border-line px-4 py-4 text-center text-[10px] text-muted">
        Book Worm demo store · No real payments are processed
      </footer>
    </div>
  );
}
