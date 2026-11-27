import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as homeController from '../controllers/home.controller.js';

const router = Router();

router.get('/', requireAuth, homeController.getHome);

export default router;
