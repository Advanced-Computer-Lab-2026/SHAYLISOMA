import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';

// Every query below filters by `user`, so a user can only ever see or change their own notifications.

/** REQ-5: the user's notifications, newest first, plus how many are unread (for the badge). */
export async function listMyNotifications(userId, query) {
  const filter = { user: userId };
  if (query.status === 'unread') filter.isRead = false;

  const [result, unreadCount] = await Promise.all([
    paginate(Notification, filter, { query: { ...query, sort: '-createdAt' } }),
    Notification.countDocuments({ user: userId, isRead: false }),
  ]);
  return { data: result.data, meta: { ...result.meta, unreadCount } };
}

/** REQ-5: unread count for the bell in the top bar. */
export async function countMyUnread(userId) {
  return Notification.countDocuments({ user: userId, isRead: false });
}

/** REQ-5: mark one notification as read. Marking an already-read one again is harmless. */
export async function markAsRead(userId, notificationId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (updated) return updated;

  // Nothing changed: it is either already read, or not this user's notification
  const existing = await Notification.findOne({ _id: notificationId, user: userId });
  if (!existing) throw new AppError(404, 'This notification no longer exists');
  return existing;
}

/** REQ-5: mark every unread notification of the user as read. Returns how many changed. */
export async function markAllAsRead(userId) {
  const { modifiedCount } = await Notification.updateMany(
    { user: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );
  return modifiedCount;
}
