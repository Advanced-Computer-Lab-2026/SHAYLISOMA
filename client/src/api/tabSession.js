// Each browser tab keeps its own login, so different accounts can be open at once (e.g. a
// coordinator in one tab and a student in another). sessionStorage is per tab and survives a
// reload; a new tab starts logged out. The httpOnly cookie is still set as a fallback.
const KEY = 'advisa.tabSession';

export function getTabToken() {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null; // storage blocked (private mode, strict settings): fall back to the cookie
  }
}

export function setTabToken(token) {
  if (!token) return;
  try {
    sessionStorage.setItem(KEY, token);
  } catch {
    // storage blocked: this tab simply shares the cookie session
  }
}

export function clearTabToken() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
