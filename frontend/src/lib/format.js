const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const formatPrice = (n) => inr.format(n);

export const formatDeliveryDate = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
};

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** "Delivery by Mon 21 Jul", or "Instant download" for eBooks. */
export const deliveryText = (book) =>
  book.format === 'eBook' ? 'Instant download' : `Delivery by ${formatDeliveryDate(book.estimatedDelivery)}`;

export const hoursLeft = (iso) => Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 3600000));

/** Formats a card number as groups of 4 while typing. */
export const formatCardNumber = (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();

/** Formats MM/YYYY while typing. */
export const formatExpiry = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 6);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};
