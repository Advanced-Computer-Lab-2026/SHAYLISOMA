import * as notificationService from '../services/notification.service.js';

// REQ-5 — every handler uses req.user._id, so users only reach their own notifications

export async function listMyNotifications(req, res) {
  const result = await notificationService.listMyNotifications(req.user._id, req.valid.query);
  res.json(result);
}

export async function countMyUnread(req, res) {
  const count = await notificationService.countMyUnread(req.user._id);
  res.json({ data: { count } });
}

export async function markAsRead(req, res) {
  const notification = await notificationService.markAsRead(req.user._id, req.valid.params.id);
  res.json({ data: notification, message: 'Marked as read' });
}

export async function markAllAsRead(req, res) {
  const updated = await notificationService.markAllAsRead(req.user._id);
  const message = updated
    ? `Marked ${updated} ${updated === 1 ? 'notification' : 'notifications'} as read`
    : 'You have no unread notifications';
  res.json({ data: { updated }, message });
}
