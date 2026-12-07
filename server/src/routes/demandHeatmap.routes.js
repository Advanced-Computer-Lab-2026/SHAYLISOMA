import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { showDemandHeatmapMetadata } from '../controllers/demandHeatmap.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// EF-11 / EF-12
router.get(
  '/',
  requireAuth,
  requireRole(ROLES.COORDINATOR, ROLES.ADMIN),
  showDemandHeatmapMetadata,
);

export default router;
