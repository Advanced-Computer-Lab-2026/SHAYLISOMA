import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { notificationsApi, onNotificationsChanged } from './api';

const REFRESH_EVERY_MS = 60_000;

/**
 * REQ-5: unread count for the bell. Refreshes on page change, every minute, when the tab regains
 * focus, and whenever a notification is marked as read anywhere in the app.
 */
export function useUnreadCount() {
  const [count, setCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const { pathname } = useLocation();

  useEffect(() => {
    let active = true;
    notificationsApi
      .unreadCount()
      .then(({ data }) => active && setCount(data.count))
      // A failed badge refresh is not worth a toast; the next refresh will try again
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname, refreshKey]);

  useEffect(() => {
    const refresh = () => setRefreshKey((key) => key + 1);
    const timer = setInterval(refresh, REFRESH_EVERY_MS);
    window.addEventListener('focus', refresh);
    const stopListening = onNotificationsChanged(refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      stopListening();
    };
  }, []);

  return count;
}
