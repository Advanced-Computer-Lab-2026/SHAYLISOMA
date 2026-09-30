import { Router } from 'express';
import * as walletController from '../controllers/wallet.controller.js';
import { STUDENT_TYPES } from '../constants/enums.js';
import { requireAuth, requireStudentType } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listTransactionsQuery } from '../validators/wallet.validators.js';

const router = Router();

// REQ-89: only Advising Students have a wallet (403 for everyone else, including Normal Students)
router.use(requireAuth, requireStudentType(STUDENT_TYPES.ADVISING));

router.get('/', walletController.getMyBalance);
router.get(
  '/transactions',
  validate(listTransactionsQuery, 'query'),
  walletController.listMyTransactions,
);

export default router;
