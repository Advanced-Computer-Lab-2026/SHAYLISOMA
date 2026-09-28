import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../validators/auth.validators.js';

const router = Router();

// REQ-1
router.post('/login', validate(loginSchema), authController.login);
// REQ-3 (no requireAuth: logging out must work even with an expired session)
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);

export default router;
