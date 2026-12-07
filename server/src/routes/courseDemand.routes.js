import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { showCourseDemand } from '../controllers/courseDemand.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// EF-10
router.get('/', requireAuth, requireRole(ROLES.COORDINATOR, ROLES.ADMIN), showCourseDemand);

export default router;
