import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAsync } from '../hooks/useAsync.js';

/** Category list (left rail on desktop, horizontal scroller on mobile). */
export default function CategorySidebar() {
  const load = useCallback(() => api.categories(), []);
  const { data, loading, error } = useAsync(load);
  const [params] = useSearchParams();
  const active = params.get('category') || '';

  const cls = (isActive) =>
    `block whitespace-nowrap px-3 py-2 text-xs ${isActive ? 'border-l-2 border-brand bg-surface-2 text-text' : 'text-muted hover:bg-surface-2 hover:text-text'}`;

  return (
    <nav aria-label="Categories" className="flex overflow-x-auto bg-surface md:block md:w-48 md:shrink-0 md:overflow-visible">
      <Link to="/" className={cls(active === '')} aria-current={active === '' ? 'page' : undefined}>All</Link>
      {loading && <span className="px-3 py-2 text-xs text-muted">Loading...</span>}
      {error && <span className="px-3 py-2 text-xs text-danger">Categories unavailable</span>}
      {data?.categories.map((c) => (
        <Link key={c.id} to={`/?category=${c.slug}`} className={cls(active === c.slug)} aria-current={active === c.slug ? 'page' : undefined}>
          {c.name}
        </Link>
      ))}
    </nav>
  );
}
