/** Generated book cover (no image assets): title + author on the seeded colours. */
export default function BookCover({ book, className = '' }) {
  return (
    <div
      className={`flex aspect-[3/4] flex-col items-center justify-between overflow-hidden p-3 text-center ${className}`}
      style={{ backgroundColor: book.cover.bg, color: book.cover.fg }}
      role="img"
      aria-label={`Cover of ${book.title} by ${book.writer.name}`}
    >
      <span className="line-clamp-4 text-[0.95em] font-extrabold uppercase leading-tight tracking-wide">{book.title}</span>
      <span className="my-1 h-8 w-8 rounded-full border-4 opacity-80" style={{ borderColor: book.cover.fg }} aria-hidden="true" />
      <span className="text-[0.65em] font-semibold uppercase tracking-wider">{book.writer.name}</span>
    </div>
  );
}
