import { Navigate, useLocation } from 'react-router-dom';
import { Spinner } from './ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/** Redirects guests to /login and returns them to the page they wanted. */
export default function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
