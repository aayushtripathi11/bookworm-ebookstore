/** Thin fetch wrapper. Cookies carry the session; the server owns all prices and validation. */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Unable to reach the server. Please try again.');
  }
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON response
  }
  if (!res.ok) throw new ApiError(res.status, data?.error || 'Something went wrong');
  return data;
}

const qs = (params = {}) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
};

export const api = {
  me: () => request('GET', '/auth/me'),
  login: (body) => request('POST', '/auth/login', body),
  register: (body) => request('POST', '/auth/register', body),
  logout: () => request('POST', '/auth/logout'),

  categories: () => request('GET', '/categories'),
  publishers: () => request('GET', '/publishers'),
  writers: () => request('GET', '/writers'),
  languages: () => request('GET', '/languages'),
  books: (params) => request('GET', `/books${qs(params)}`),
  book: (id) => request('GET', `/books/${id}`),
  recommended: () => request('GET', '/books/recommended'),
  buyAgain: () => request('GET', '/books/buy-again'),
  addReview: (id, body) => request('POST', `/books/${id}/reviews`, body),

  quote: (body) => request('POST', '/cart/quote', body),
  addresses: () => request('GET', '/addresses'),
  placeOrder: (body) => request('POST', '/orders', body),
  orders: () => request('GET', '/orders'),
  cancelOrder: (id) => request('POST', `/orders/${id}/cancel`),

  wishlist: () => request('GET', '/wishlist'),
  addWish: (id) => request('PUT', `/wishlist/${id}`),
  removeWish: (id) => request('DELETE', `/wishlist/${id}`),
};
