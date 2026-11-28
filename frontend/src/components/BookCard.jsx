import { Link } from 'react-router-dom';
import BookCover from './BookCover.jsx';
import { deliveryText, formatPrice } from '../lib/format.js';

/** Horizontal book card used in catalogue rows (cover left, details right), as in the wireframes. */
export default function BookCard({ book }) {
  return (
    <article className="card flex gap-3 p-3 transition-colors hover:bg-surface-2">
      <Link to={`/books/${book.id}`} className="w-24 shrink-0 text-xs" aria-label={`View ${book.title}`}>
        <BookCover book={book} />
      </Link>
      <div className="min-w-0 flex-1 text-sm">
        <h3 className="truncate font-medium">
          <Link to={`/books/${book.id}`} className="hover:underline">{book.title}</Link>
        </h3>
        <p className="text-xs">
          by <Link to={`/?writerId=${book.writer.id}`} className="text-link underline">{book.writer.name}</Link>
        </p>
        <p className="mt-1 line-clamp-2 text-xs text-muted">{book.description}</p>
        <p className="mt-2 text-xs">{book.format}</p>
        <p className="text-xs text-link">
          {book.categories.map((c) => c.name).join(', ')}
        </p>
        <p className="mt-2 text-base font-semibold">{formatPrice(book.price)}</p>
        <p className="text-xs text-muted">{deliveryText(book)}</p>
        {!book.inStock && <p className="text-xs text-danger">Out of stock</p>}
      </div>
    </article>
  );
}
