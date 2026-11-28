import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../lib/password.js';
import { HttpError, unauthorized } from '../lib/errors.js';
import { clearAuthCookie, requireAuth, setAuthCookie, signToken } from '../middleware/auth.js';
import { schemas, validate } from '../middleware/validate.js';

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, giftPoints: u.gift_points });

export function authRoutes({ db, config }) {
  const r = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => !config.rateLimit,
    message: { error: 'Too many attempts, please try again later' },
  });

  r.post('/register', limiter, validate(schemas.register), async (req, res) => {
    const { name, email, password } = req.valid.body;
    const exists = await db.query('SELECT 1 FROM users WHERE email = $1', [email]);
    if (exists.rows.length) throw new HttpError(409, 'An account with this e-mail already exists');
    const { rows } = await db.query(
      'INSERT INTO users (email, password_hash, name) VALUES ($1,$2,$3) RETURNING id, email, name, role, gift_points',
      [email, hashPassword(password), name],
    );
    setAuthCookie(res, config, signToken(config, rows[0]));
    res.status(201).json({ user: publicUser(rows[0]) });
  });

  r.post('/login', limiter, validate(schemas.login), async (req, res) => {
    const { email, password } = req.valid.body;
    const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = rows[0];
    // Always run one hash verification so timing does not reveal whether the e-mail exists
    const ok = verifyPassword(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) throw unauthorized('Invalid e-mail or password');
    setAuthCookie(res, config, signToken(config, user));
    res.json({ user: publicUser(user) });
  });

  r.post('/logout', (_req, res) => {
    clearAuthCookie(res);
    res.status(204).end();
  });

  r.get('/me', async (req, res) => {
    if (!req.user) return res.json({ user: null }); // guest
    const { rows } = await db.query('SELECT id, email, name, role, gift_points FROM users WHERE id = $1', [req.user.id]);
    res.json({ user: rows[0] ? publicUser(rows[0]) : null });
  });

  r.get('/points', requireAuth, async (req, res) => {
    const { rows } = await db.query('SELECT gift_points FROM users WHERE id = $1', [req.user.id]);
    res.json({ giftPoints: rows[0]?.gift_points ?? 0 });
  });

  return r;
}
