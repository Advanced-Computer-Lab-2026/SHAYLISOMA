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
  (response) => {
    if ((response.config?.method ?? 'get').toLowerCase() !== 'get') clearGetCache();
    return response.data;
  },
  async (error) => {
    const status = error.response?.status ?? 0;
    if ((error.config?.method ?? 'get').toLowerCase() !== 'get' || status === 401) {
      clearGetCache();
    }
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
const FRESH_MS = 12_000;
const MAX_STALE_MS = 60_000;
const inFlight = new Map();
const freshInFlight = new Map();
const responseCache = new Map();
let mutationEpoch = 0;
let peeking = false;

const plainGet = http.get.bind(http);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function normalizeParams(params) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) return params ?? null;
  const normalized = {};
  for (const key of Object.keys(params).sort()) {
    if (params[key] !== undefined) normalized[key] = params[key];
  }
  return normalized;
}

const makeCacheKey = (url, params) => JSON.stringify([getTabToken(), url, normalizeParams(params)]);

export function clearGetCache() {
  mutationEpoch += 1;
  inFlight.clear();
  freshInFlight.clear();
  responseCache.clear();
}

if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => responseCache.clear());
  window.addEventListener('notifications:changed', () => responseCache.clear());
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') responseCache.clear();
  });
}

const NOOP_PROMISE = Object.freeze({
  then() {
    return NOOP_PROMISE;
  },
  catch() {
    return NOOP_PROMISE;
  },
  finally() {
    return NOOP_PROMISE;
  },
});

export function peekCached(fetcher) {
  const prev = peeking;
  peeking = true;
  try {
    const result = fetcher();
    return result && '__cachedEnvelope' in result ? result.__cachedEnvelope : undefined;
  } catch {
    return undefined;
  } finally {
    peeking = prev;
  }
}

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
  if ((config.method ?? 'get').toLowerCase() !== 'get') clearGetCache();
  return config;
});

http.get = (url, config = {}) => {
  if (peeking) {
    if (config.signal || config.responseType || config.cache === false) return NOOP_PROMISE;
    const entry = responseCache.get(makeCacheKey(url, config.params));
    if (entry && Date.now() - entry.at < MAX_STALE_MS) {
      return {
        __cachedEnvelope: entry.value,
        then() {
          return this;
        },
        catch() {
          return this;
        },
        finally() {
          return this;
        },
      };
    }
    return NOOP_PROMISE;
  }

  if (config.signal || config.responseType) return plainGet(url, config);
  if (config.cache === false) {
    const tabToken = getTabToken();
    if (!config.dedupe || !tabToken) return plainGet(url, config);
    const key = makeCacheKey(url, config.params);
    if (freshInFlight.has(key)) return freshInFlight.get(key);
    // Share only a running request for the same account. Never store a protected response.
    const request = plainGet(url, config).finally(() => {
      if (freshInFlight.get(key) === request) freshInFlight.delete(key);
    });
    freshInFlight.set(key, request);
    return request;
  }
  const key = makeCacheKey(url, config.params);
  const fetchFresh = () => {
    if (!inFlight.has(key)) {
      const epoch = mutationEpoch;
      inFlight.set(
        key,
        getWithOneRetry(url, config)
          .then((value) => {
            if (epoch === mutationEpoch) responseCache.set(key, { value, at: Date.now() });
            return value;
          })
          .finally(() => inFlight.delete(key)),
      );
    }
    return inFlight.get(key);
  };

  const entry = responseCache.get(key);
  if (entry) {
    const age = Date.now() - entry.at;
    if (age < MAX_STALE_MS) {
      if (age >= FRESH_MS) fetchFresh().catch(() => {});
      const hit = Promise.resolve(entry.value);
      hit.cachedValue = entry.value;
      return hit;
    }
    responseCache.delete(key);
  }

  return fetchFresh();
};

export default http;
