// Owner: Person 6 (Course offerings) — Reqs 22–27
import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/enums.js';
import {
  createOfferingSchema,
  listOfferingsQuery,
  updateOfferingSchema,
  updateSlotSchema,
} from '../validators/courseOffering.validators.js';
import * as courseOfferingController from '../controllers/courseOffering.controller.js';

const router = Router();

// All endpoints restricted to Admin
router.use(requireAuth, requireRole(ROLES.ADMIN));

// REQ-22: Create
router.post('/', validate(createOfferingSchema), courseOfferingController.create);

// REQ-23: List and Detail
router.get('/', validate(listOfferingsQuery, 'query'), courseOfferingController.list);
router.get('/:id', courseOfferingController.get);

// REQ-25: Update
router.patch('/:id', validate(updateOfferingSchema), courseOfferingController.update);
router.patch('/slots/:slotId', validate(updateSlotSchema), courseOfferingController.updateSlot);

// REQ-26: Delete
router.delete('/:id', courseOfferingController.remove);
router.delete('/slots/:slotId', courseOfferingController.removeSlot);

export default router;
