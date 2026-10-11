import axios from 'axios';
import { getTabToken } from './tabSession';

/** Every failed request becomes an ApiError: { status, message, errors: [{ field, message }] } */
export class ApiError extends Error {
  constructor(status, message, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }

  /** { email: 'Use your GUC email', … } — handy for showing server errors under form fields */
  get fieldErrors() {
    return Object.fromEntries(this.errors.map((e) => [e.field, e.message]));
  }
}

const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 20000,
});

// Send this tab's own session (see tabSession.js); the cookie still goes along
http.interceptors.request.use((config) => {
  const token = getTabToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let handleUnauthorized = null;
export const MEMBERSHIP_LOST_EVENT = 'advisa:membership-lost';

/** AuthProvider registers this so an expired session logs the user out everywhere. */
export function setUnauthorizedHandler(handler) {
  handleUnauthorized = handler;
}

http.interceptors.response.use(
  // Resolve with the API envelope directly: { data, meta?, message? }
  (response) => response.data,
  async (error) => {
    const status = error.response?.status ?? 0;
    let body = error.response?.data ?? {};
    // File downloads (responseType 'blob') get their JSON error back as a Blob: read it so the
    // user sees the server's reason, not a generic message (e.g. the transcript PDF, REQ-56)
    if (typeof Blob !== 'undefined' && body instanceof Blob) {
      try {
        body = JSON.parse(await body.text());
      } catch {
        body = {};
      }
    }
    const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
    const message =
      body.message ??
      (timedOut
        ? 'The server is taking too long to answer. Please try again.'
        : status === 0
          ? 'Cannot reach the server. Check your connection and that the API is running.'
          : status >= 500
            ? // No reason in the answer: the API is down or restarting (in development Vite answers for it)
              "The server isn't responding right now. Make sure it's running, then try again."
            : 'Something went wrong. Please try again.');

    // Pass { skipAuthRedirect: true } in the request config to opt out (login, /me)
    if (status === 401 && handleUnauthorized && !error.config?.skipAuthRedirect) {
      handleUnauthorized();
    }
    // REQ-12: an advisor removed while logged in still has the old user in memory; tell the
    // auth provider to reload it so the advising links disappear without a page reload
    if (status === 403 && /not in the advising system/i.test(message)) {
      window.dispatchEvent(new Event(MEMBERSHIP_LOST_EVENT));
    }

    const apiError = new ApiError(status, message, body.errors ?? []);
    apiError.timedOut = timedOut;
    return Promise.reject(apiError);
  },
);

// GET requests are safe to share and to repeat:
// - identical GETs made at the same moment share one network call (React's StrictMode runs every
//   page's effects twice in development, and some pages load the same list from two places);
// - a GET that never reached the server (connection blip, API restarting) is retried once.
const inFlight = new Map();
const plainGet = http.get.bind(http);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getWithOneRetry(url, config) {
  try {
    return await plainGet(url, config);
  } catch (error) {
    if (error.status !== 0 || error.timedOut) throw error;
    await wait(800);
    return plainGet(url, config);
  }
}

// After any change (POST/PATCH/DELETE), later GETs must not join a request that started before it
http.interceptors.request.use((config) => {
  if (config.method !== 'get') inFlight.clear();
  return config;
});

http.get = (url, config = {}) => {
  if (config.signal || config.responseType) return plainGet(url, config); // downloads, cancellable
  const key = JSON.stringify([getTabToken(), url, config.params ?? null]);
  if (!inFlight.has(key)) {
    inFlight.set(
      key,
      getWithOneRetry(url, config).finally(() => inFlight.delete(key)),
    );
  }
  return inFlight.get(key);
};

export default http;
