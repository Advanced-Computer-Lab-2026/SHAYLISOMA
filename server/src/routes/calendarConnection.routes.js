import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/enums.js';
import {
  calendarCallbackQuery,
  emptyCalendarBody,
} from '../validators/calendarConnection.validators.js';
import * as controller from '../controllers/calendarConnection.controller.js';

const router = Router();
// REQ-116: callback uses single-use browser-bound state; cookie login may be a different tab's user.
router.get('/google/callback', validate(calendarCallbackQuery, 'query'), controller.callback);
router.use(requireAuth, requireRole(ROLES.STUDENT));
// REQ-116
router.get('/google', controller.status);
// REQ-116
router.post('/google/connect', validate(emptyCalendarBody), controller.connect);
// REQ-116
router.post('/google/sync', validate(emptyCalendarBody), controller.sync);
// REQ-116
router.delete('/google', validate(emptyCalendarBody), controller.disconnect);
export default router;
