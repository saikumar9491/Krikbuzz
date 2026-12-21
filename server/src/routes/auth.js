import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validateBody } from '../middleware/errorHandler.js';
import { loginUser, signupUser } from '../services/authService.js';

const signupSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(160),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80)
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(160),
  password: z.string().min(1, 'Password is required').max(128)
});

export function createAuthRouter({ env, auth }) {
  const router = Router();

  router.post(
    '/signup',
    validateBody(signupSchema),
    asyncHandler(async (req, res) => {
      const result = await signupUser(req.validatedBody, env);
      return res.status(201).json(result);
    })
  );

  router.post(
    '/login',
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const result = await loginUser(req.validatedBody, env);
      return res.status(200).json(result);
    })
  );

  router.get('/me', auth.requireAuth, (req, res) => {
    return res.status(200).json({ user: req.user });
  });

  return router;
}
