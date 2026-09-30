// Shared by Persons 2, 3 and 4. Keep `/me` routes ABOVE any `/:id` route, or Express would
// read "me" as an id.
import { Router } from 'express';
import * as profileController from '../controllers/profile.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// REQ-4 (every role; no role check needed, the user can only ever load their own profile)
router.get('/me', requireAuth, profileController.getMyProfile);

export default router;
