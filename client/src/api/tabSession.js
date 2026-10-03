// Development only: each browser tab keeps its own login, so you can test several accounts at
// once (e.g. a coordinator in one tab and a student in another). sessionStorage is per tab.
// In production builds this does nothing and the app uses only the secure httpOnly cookie.
const KEY = 'advisa.tabSession';
const enabled = import.meta.env.DEV;

export function getTabToken() {
  if (!enabled) return null;
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null; // storage blocked (private mode, strict settings): fall back to the cookie
  }
}

export function setTabToken(token) {
  if (!enabled || !token) return;
  try {
    sessionStorage.setItem(KEY, token);
  } catch {
    // storage blocked: this tab simply shares the cookie session like before
  }
}

export function clearTabToken() {
  if (!enabled) return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
