import { useCallback, useEffect, useState } from 'react';

/**
 * Minimal hash router (#/overview, #/financials, ...). Keeps the page on refresh and works on static hosting.
 * @param {string[]} routes allowed route names
 * @param {string} fallback route used for unknown hashes
 */
export function useHashRoute(routes, fallback) {
  const readRoute = useCallback(() => {
    const name = window.location.hash.replace(/^#\/?/, '');
    return routes.includes(name) ? name : fallback;
  }, [routes, fallback]);

  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const handleChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', handleChange);
    return () => window.removeEventListener('hashchange', handleChange);
  }, [readRoute]);

  const navigate = useCallback((next) => {
    window.location.hash = `/${next}`;
  }, []);

  return [route, navigate];
}
