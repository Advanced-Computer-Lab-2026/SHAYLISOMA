import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { notificationsApi, onNotificationsChanged } from './api';

const REFRESH_EVERY_MS = 60_000;
// A page change refreshes the badge only if it is older than this, so clicking through pages
// doesn't add a request that competes with each page's own data
const PAGE_CHANGE_REFRESH_AFTER_MS = 30_000;

/**
 * REQ-5: unread count for the bell. Refreshes on page change (at most every 30s), every minute,
 * when the tab regains focus, and whenever a notification is marked as read anywhere in the app.
 */
export function useUnreadCount() {
  const [count, setCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const { pathname } = useLocation();
  const loadedAt = useRef(0); // set only once a count has actually arrived
  const lastRefreshKey = useRef(refreshKey);

  useEffect(() => {
    const byPageChange = lastRefreshKey.current === refreshKey;
    lastRefreshKey.current = refreshKey;
    if (byPageChange && Date.now() - loadedAt.current < PAGE_CHANGE_REFRESH_AFTER_MS) {
      return undefined;
    }
    let active = true;
    notificationsApi
      .unreadCount()
      .then(({ data }) => {
        if (!active) return;
        loadedAt.current = Date.now();
        setCount(data.count);
      })
      // A failed badge refresh is not worth a toast; the next refresh will try again
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname, refreshKey]);

  useEffect(() => {
    const refresh = () => setRefreshKey((key) => key + 1);
    const refreshWhenVisible = () => {
      if (!document.hidden) refresh();
    };
    const refreshOnFocus = () => {
      if (Date.now() - loadedAt.current >= PAGE_CHANGE_REFRESH_AFTER_MS) refreshWhenVisible();
    };
    const timer = setInterval(refreshWhenVisible, REFRESH_EVERY_MS);
    window.addEventListener('focus', refreshOnFocus);
    document.addEventListener('visibilitychange', refreshOnFocus);
    const stopListening = onNotificationsChanged(refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refreshOnFocus);
      document.removeEventListener('visibilitychange', refreshOnFocus);
      stopListening();
    };
  }, []);

  return count;
}
