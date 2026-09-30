import http from '../../api/http';

// REQ-5 — every call resolves with the API envelope ({ data, meta?, message? })
export const notificationsApi = {
  list: ({ status = 'all', page = 1, limit = 20 } = {}) =>
    http.get('/notifications', { params: { status, page, limit } }),
  unreadCount: () => http.get('/notifications/unread-count'),
  markAsRead: (id) => http.post(`/notifications/${id}/read`),
  markAllAsRead: () => http.post('/notifications/read-all'),
};

// The bell and the Notifications page are far apart in the tree; after any change, one tells
// the other to refresh through this browser event instead of a new global store.
const CHANGED_EVENT = 'notifications:changed';

export const announceNotificationsChanged = () => window.dispatchEvent(new Event(CHANGED_EVENT));

export function onNotificationsChanged(listener) {
  window.addEventListener(CHANGED_EVENT, listener);
  return () => window.removeEventListener(CHANGED_EVENT, listener);
}
