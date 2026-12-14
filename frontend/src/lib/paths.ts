export const sitePath = (path = '/') => import.meta.env.BASE_URL + path.replace(/^\/+/, '');
export function currentRoute() {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const path = location.pathname.startsWith(base + '/') ? location.pathname.slice(base.length) : location.pathname;
  return path.replace(/\/+$/, '') || '/';
}
