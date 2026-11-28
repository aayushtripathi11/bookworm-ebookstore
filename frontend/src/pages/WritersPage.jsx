import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { ErrorMessage, Spinner } from '../components/ui.jsx';
import { useAsync } from '../hooks/useAsync.js';

export default function WritersPage() {
  const load = useCallback(() => api.writers(), []);
  const { data, loading, error, reload } = useAsync(load);

  return (
    <div className="mx-auto max-w-5xl px-4 py-4">
      <h1 className="mb-3 text-lg">My Writers</h1>
      {loading && <Spinner label="Loading writers" />}
      {error && <ErrorMessage message={error} onRetry={reload} />}
      <ul className="grid gap-3 sm:grid-cols-2">
        {data?.writers.map((w) => (
          <li key={w.id} className="flex gap-3 bg-surface p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white" aria-hidden="true">
              {w.name.replace(/^(Dr\.|Chef|Swami)\s+/, '').split(' ').map((p) => p[0]).slice(0, 2).join('')}
            </div>
            <div className="min-w-0 text-sm">
              <p className="font-medium">{w.name}</p>
              <p className="line-clamp-3 text-xs text-muted">{w.bio}</p>
              <Link to={`/?writerId=${w.id}`} className="mt-1 inline-block text-xs text-link underline">
                {w.bookCount} book{w.bookCount === 1 ? '' : 's'}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
