export function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-muted" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand" aria-hidden="true" />
      <span className="text-sm">{label}...</span>
    </div>
  );
}

export function ErrorMessage({ message, onRetry }) {
  return (
    <div className="border-l-4 border-danger bg-surface px-4 py-3 text-sm" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 text-link underline">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="bg-surface px-6 py-12 text-center">
      <p className="text-lg">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Stars({ value, label = true }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-1 text-gold" aria-label={`Rated ${value} out of 5`}>
      <span aria-hidden="true">{'★'.repeat(full)}{'☆'.repeat(5 - full)}</span>
      {label && <span className="text-xs text-muted">{value.toFixed(1)}</span>}
    </span>
  );
}
