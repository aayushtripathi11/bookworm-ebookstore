import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/';

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (mode === 'register' && !form.name.trim()) errs.name = 'Name is required';
    if (!EMAIL_RE.test(form.email)) errs.email = 'Enter a valid e-mail';
    if (mode === 'register' ? form.password.length < 8 : !form.password) errs.password = mode === 'register' ? 'Use at least 8 characters' : 'Password is required';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      if (mode === 'login') await login({ email: form.email, password: form.password });
      else await register({ name: form.name.trim(), email: form.email, password: form.password });
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = () => {
    setMode((m) => (m === 'login' ? 'register' : 'login'));
    setErrors({});
    setServerError('');
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-8">
      <form onSubmit={submit} noValidate className="w-full bg-surface p-6" aria-label={mode === 'login' ? 'Sign in' : 'Create account'}>
        <h1 className="text-lg">{mode === 'login' ? 'Sign in to Book Worm' : 'Create your account'}</h1>
        <p className="mt-1 text-xs text-muted">
          You can <Link to="/" className="text-link underline">continue as a guest</Link> to browse. Sign in to check out.
        </p>

        <div className="mt-4 space-y-3">
          {mode === 'register' && (
            <div>
              <label htmlFor="name" className="label">Name</label>
              <input id="name" className="field" value={form.name} onChange={set('name')} autoComplete="name" maxLength={80} aria-invalid={Boolean(errors.name)} />
              {errors.name && <p className="mt-1 text-xs text-danger">{errors.name}</p>}
            </div>
          )}
          <div>
            <label htmlFor="email" className="label">e-mail</label>
            <input id="email" type="email" className="field" value={form.email} onChange={set('email')} autoComplete="email" maxLength={254} aria-invalid={Boolean(errors.email)} />
            {errors.email && <p className="mt-1 text-xs text-danger">{errors.email}</p>}
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <input
              id="password" type="password" className="field" value={form.password} onChange={set('password')}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} maxLength={128} aria-invalid={Boolean(errors.password)}
            />
            {errors.password && <p className="mt-1 text-xs text-danger">{errors.password}</p>}
          </div>
        </div>

        {serverError && <p className="mt-3 border-l-4 border-danger bg-surface-2 px-3 py-2 text-sm" role="alert">{serverError}</p>}

        <button type="submit" disabled={busy} className="btn-primary mt-4 w-full">
          {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
        <button type="button" onClick={toggle} className="mt-3 w-full text-xs text-link underline">
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        </button>
      </form>
    </div>
  );
}
