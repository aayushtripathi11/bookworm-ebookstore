/** Error carrying an HTTP status and a client-safe message. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (m) => new HttpError(400, m);
export const unauthorized = (m = 'Authentication required') => new HttpError(401, m);
export const notFound = (m = 'Not found') => new HttpError(404, m);
