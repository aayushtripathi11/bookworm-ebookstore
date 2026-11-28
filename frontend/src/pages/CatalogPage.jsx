import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import BookCard from '../components/BookCard.jsx';
import CategorySidebar from '../components/CategorySidebar.jsx';
import { EmptyState, ErrorMessage, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { formatDateTime } from '../lib/format.js';

const FORMATS = ['Paperback', 'Hard Cover', 'eBook'];
const PRICE_RANGES = [
  { label: 'All', min: '', max: '' },
  { label: 'Under ₹200', min: '', max: '200' },
  { label: '₹200 – ₹400', min: '200', max: '400' },
  { label: 'Over ₹400', min: '400', max: '' },
];
const SORTS = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'newest', label: 'Newest' },
];

function Section({ title, hint, books }) {
  if (!books?.length) return null;
  return (
    <section className="mt-6" aria-label={title}>
      <h2 className="mb-2 text-sm font-medium">{title}{hint && <span className="ml-2 text-xs font-normal text-muted">{hint}</span>}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {books.map((b) => <BookCard key={b.id} book={b} />)}
      </div>
    </section>
  );
}

function Select({ label, value, onChange, children }) {
  return (
    <label className="block text-xs text-muted">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="field mt-1">{children}</select>
    </label>
  );
}

export default function CatalogPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const q = params.get('q') || '';
  const writerId = params.get('writerId') || '';
  const publisherId = params.get('publisherId') || '';
  const language = params.get('language') || '';
  const format = params.get('format') || '';
  const sort = params.get('sort') || 'relevance';
  const range = params.get('range') || '0';
  const filtered = Boolean(category || q || writerId || publisherId || language || format || range !== '0');

  // Keep the search box in sync when the URL changes (e.g. "Clear filters"); adjusting state during render
  const [search, setSearch] = useState(q);
  const [syncedQ, setSyncedQ] = useState(q);
  if (q !== syncedQ) {
    setSyncedQ(q);
    setSearch(q);
  }

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value && value !== (key === 'sort' ? 'relevance' : key === 'range' ? '0' : '')) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const meta = useAsync(useCallback(async () => {
    const [publishers, languages] = await Promise.all([api.publishers(), api.languages()]);
    return { publishers: publishers.publishers, languages: languages.languages };
  }, []));

  const { min, max } = PRICE_RANGES[Number(range)] || PRICE_RANGES[0];
  const list = useAsync(useCallback(
    () => api.books({ category, q, writerId, publisherId, language, format, sort, minPrice: min, maxPrice: max }),
    [category, q, writerId, publisherId, language, format, sort, min, max],
  ));

  // Home-only rails (no filters applied)
  const rails = useAsync(useCallback(async () => {
    const [recommended, bestsellers, fresh, again] = await Promise.all([
      api.recommended(),
      api.books({ section: 'bestseller', limit: 3, sort: 'rating' }),
      api.books({ section: 'new', limit: 3, sort: 'newest' }),
      user ? api.buyAgain() : Promise.resolve({ books: [] }),
    ]);
    return { recommended, bestsellers: bestsellers.books, fresh: fresh.books, again: again.books };
  }, [user]));

  const submitSearch = (e) => {
    e.preventDefault();
    update('q', search.trim());
  };

  const clearFilters = () => {
    setParams({}, { replace: true });
    setSearch('');
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 md:flex-row">
      <CategorySidebar />
      <main className="min-w-0 flex-1">
        <form onSubmit={submitSearch} role="search" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <label className="col-span-2 block text-xs text-muted lg:col-span-1">
            Search
            <input
              type="search" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100}
              placeholder="Search you want to read here" className="field mt-1"
            />
          </label>
          <Select label="Language" value={language} onChange={(v) => update('language', v)}>
            <option value="">All</option>
            {meta.data?.languages.map((l) => <option key={l}>{l}</option>)}
          </Select>
          <Select label="Format (Paperback, ebook etc)" value={format} onChange={(v) => update('format', v)}>
            <option value="">All</option>
            {FORMATS.map((f) => <option key={f}>{f}</option>)}
          </Select>
          <Select label="Brand (publisher)" value={publisherId} onChange={(v) => update('publisherId', v)}>
            <option value="">All</option>
            {meta.data?.publishers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Select label="Price Range" value={range} onChange={(v) => update('range', v)}>
            {PRICE_RANGES.map((r, i) => <option key={r.label} value={i}>{r.label}</option>)}
          </Select>
          <Select label="Sort by" value={sort} onChange={(v) => update('sort', v)}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          <button type="submit" className="btn-primary self-end">Search</button>
          {filtered && <button type="button" onClick={clearFilters} className="btn-secondary self-end">Clear filters</button>}
        </form>

        {!filtered ? (
          <>
            {rails.loading && <Spinner label="Loading recommendations" />}
            {rails.error && <div className="mt-4"><ErrorMessage message={rails.error} onRetry={rails.reload} /></div>}
            {rails.data && (
              <>
                <Section
                  title="Recommended for You"
                  hint={rails.data.recommended.personalized ? 'Based on your order history' : 'Top rated picks'}
                  books={rails.data.recommended.books}
                />
                {rails.data.again.length > 0 && (
                  <section className="mt-6" aria-label="Buy it again">
                    <h2 className="mb-2 text-sm font-medium">Buy it again <span className="ml-2 text-xs font-normal text-muted">From your order history</span></h2>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {rails.data.again.map((b) => (
                        <div key={b.id}>
                          <BookCard book={b} />
                          <p className="bg-surface px-3 pb-2 text-xs text-muted">Last ordered {formatDateTime(b.lastOrderedAt)}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                <Section title="Bestsellers this Month" books={rails.data.bestsellers} />
                <Section title="New Launches" books={rails.data.fresh} />
              </>
            )}
            <h2 className="mb-2 mt-8 text-sm font-medium">All books</h2>
          </>
        ) : (
          <h2 className="mb-2 mt-6 text-sm font-medium">{list.data ? `${list.data.books.length} result${list.data.books.length === 1 ? '' : 's'}` : 'Results'}</h2>
        )}

        {list.loading && <Spinner label="Loading books" />}
        {list.error && <ErrorMessage message={list.error} onRetry={list.reload} />}
        {list.data && list.data.books.length === 0 && (
          <EmptyState title="No books match your filters">Try a different search or clear the filters.</EmptyState>
        )}
        {list.data && list.data.books.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.data.books.map((b) => <BookCard key={b.id} book={b} />)}
          </div>
        )}
      </main>
    </div>
  );
}
