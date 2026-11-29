import { useEffect, useState } from 'react';

export type Route = {
  path: string;
  query: URLSearchParams;
};

function parseHash(rawHash: string): Route {
  const raw = rawHash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  return {
    path: path.replace(/\/+$/, '') || '/',
    query: new URLSearchParams(queryPart),
  };
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}

/** Builds an href that is safe with GitHub Pages and hash based routing. */
export function href(to: string): string {
  return `#${to.startsWith('/') ? to : `/${to}`}`;
}

export function navigate(to: string): void {
  window.location.hash = to.startsWith('/') ? to : `/${to}`;
}
