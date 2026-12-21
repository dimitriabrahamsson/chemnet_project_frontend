import { useCallback, useEffect, useRef } from 'react';

type UrlParams = Record<string, string | boolean | undefined>;

/**
 * Keeps a page's search in the address bar (e.g. /chemicals?q=bisphenol+A) so
 * results can be shared or bookmarked and the back button returns to the
 * previous search.
 *
 * `onUrlSearch` is called with the current query parameters on first load and
 * whenever the user moves through history. Call the returned `writeUrl` after
 * a search to record it.
 */
export function useUrlSearch(onUrlSearch: (params: URLSearchParams) => void) {
  const callbackRef = useRef(onUrlSearch);
  callbackRef.current = onUrlSearch;

  useEffect(() => {
    const handle = () => callbackRef.current(new URLSearchParams(window.location.search));
    handle();
    window.addEventListener('popstate', handle);
    return () => window.removeEventListener('popstate', handle);
  }, []);

  return useCallback((values: UrlParams) => {
    const params = new URLSearchParams();
    Object.entries(values).forEach(([key, value]) => {
      if (value === undefined || value === false || value === '') return;
      params.set(key, value === true ? '1' : value);
    });
    const query = params.toString();
    const url = `${window.location.pathname}${query ? `?${query}` : ''}`;
    if (url !== `${window.location.pathname}${window.location.search}`) {
      window.history.pushState(null, '', url);
    }
  }, []);
}
