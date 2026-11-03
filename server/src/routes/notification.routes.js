import { Router } from 'express';
import * as notificationController from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import { listNotificationsQuery } from '../validators/notification.validators.js';

const router = Router();

// REQ-5: every role has notifications, so login is the only requirement
router.use(requireAuth);

// REQ-117, REQ-119, REQ-120, REQ-121: generated alerts use this existing private inbox.
router.get(
  '/',
  validate(listNotificationsQuery, 'query'),
  notificationController.listMyNotifications,
);
router.get('/unread-count', notificationController.countMyUnread);
router.post('/read-all', notificationController.markAllAsRead);
router.post('/:id/read', validate(idParamsSchema, 'params'), notificationController.markAsRead);

export default router;
