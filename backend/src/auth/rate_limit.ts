import { rateLimit } from 'express-rate-limit';

export const auth_rate_limit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: 'too_many_requests', message: 'too many attempts, try again later' },
    });
  },
});
