import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { showOccupancy } from '../controllers/occupancy.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// EF-09
router.get('/', requireAuth, requireRole(ROLES.COORDINATOR, ROLES.ADMIN), showOccupancy);

export default router;
