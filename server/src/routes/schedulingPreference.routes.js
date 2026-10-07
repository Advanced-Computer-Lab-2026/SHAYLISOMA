// REQ-57, REQ-58
import { Router } from 'express';
import {
  getMySchedulingPreferences,
  getStudentSchedulingPreferences,
  saveMySchedulingPreferences,
} from '../controllers/schedulingPreference.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  schedulingPreferenceBody,
  schedulingPreferenceStudentParams,
} from '../validators/schedulingPreference.validators.js';

const router = Router();

router.use(requireAuth);

// REQ-57
router.get('/mine', getMySchedulingPreferences);

// REQ-57
router.put(
  '/mine',
  validate(schedulingPreferenceBody),
  saveMySchedulingPreferences,
);

router.get(
  '/students/:id',
  validate(schedulingPreferenceStudentParams, 'params'),
  getStudentSchedulingPreferences,
);

export default router;