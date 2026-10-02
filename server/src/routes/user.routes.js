// Shared by Persons 2, 3 and 4. Keep `/me` routes ABOVE any `/:id` route, or Express would
// read "me" as an id.
import { Router } from 'express';
import * as profileController from '../controllers/profile.controller.js';
import * as userController from '../controllers/user.controller.js';
import { ROLES } from '../constants/enums.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import { accountActionSchema, listUsersQuery } from '../validators/user.validators.js';

const router = Router();

// REQ-4 (every role; no role check needed, the user can only ever load their own profile)
// REQ-15: includes the assigned Advisor for the authenticated Advising Student.
router.get('/me', requireAuth, profileController.getMyProfile);

// REQ-10: keep the own-profile route above the Administrator-only account routes.
router.use(requireAuth, requireRole(ROLES.ADMIN));
// REQ-10
router.get('/', validate(listUsersQuery, 'query'), userController.listUsers);
// REQ-10
router.get('/:id', validate(idParamsSchema, 'params'), userController.getUser);
// REQ-10
router.post(
  '/:id/activate',
  validate(idParamsSchema, 'params'),
  validate(accountActionSchema),
  userController.activateUser,
);
// REQ-10
router.post(
  '/:id/deactivate',
  validate(idParamsSchema, 'params'),
  validate(accountActionSchema),
  userController.deactivateUser,
);

export default router;
