import { useCallback, useEffect, useState } from 'react';
import { clearGetCache, peekCached } from '../api/http';

/**
 * Loads data with consistent loading / error / reload handling on every page.
 *
 *   const { data, meta, loading, error, reload } = useFetch(() => coursesApi.list(filters), [filters]);
 *
 * `fetcher` must return the API envelope ({ data, meta? }) — which is what our http client resolves.
 */
export function useFetch(fetcher, deps = []) {
  const [state, setState] = useState(() => {
    const cached = peekCached(fetcher);
    if (cached !== undefined) {
      return {
        data: cached?.data ?? null,
        meta: cached?.meta ?? null,
        loading: false,
        error: null,
      };
    }
    return { data: null, meta: null, loading: true, error: null };
  });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return undefined;
        const pending = fetcher();
        if (!(pending && 'cachedValue' in pending)) {
          setState((prev) => ({ ...prev, loading: true, error: null }));
        }
        return pending;
      })
      .then((result) => {
        if (!active || result === undefined) return;
        setState({
          data: result?.data ?? null,
          meta: result?.meta ?? null,
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (active) setState((prev) => ({ ...prev, loading: false, error }));
      });
    return () => {
      active = false;
    };
    // `fetcher` is a new function every render; the caller controls re-fetching through `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadKey]);

  const reload = useCallback(() => {
    clearGetCache();
    setReloadKey((key) => key + 1);
  }, []);

  return { ...state, reload };
}
