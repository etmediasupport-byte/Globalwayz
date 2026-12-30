import { Router } from 'express';
import {
  codeCheckRateLimiter,
  codeRateLimiter,
  loginRateLimiter,
} from '../../middlewares/rateLimiter.js';
import { validate } from '../../middlewares/validate.js';
import {
  login,
  logout,
  register,
  sendCode,
  session,
  startTracking,
  stopTracking,
} from './auth.controller.js';
import {
  codeRequestSchema,
  loginSchema,
  registrationSchema,
  trackingSchema,
} from './auth.validation.js';

export const authRouter = Router();

authRouter.post('/login', loginRateLimiter, validate({ body: loginSchema }), login);
authRouter.post('/logout', logout);
authRouter.get('/session', session);

// For customers: see customers.service.js.
authRouter.post('/codes', validate({ body: codeRequestSchema }), codeRateLimiter, sendCode);
authRouter.post(
  '/tracking',
  validate({ body: trackingSchema }),
  codeCheckRateLimiter,
  startTracking,
);
authRouter.delete('/tracking', stopTracking);
authRouter.post(
  '/register',
  validate({ body: registrationSchema }),
  codeCheckRateLimiter,
  register,
);
