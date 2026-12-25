const HOME_ROUTE = 'pages/index/index';
const SEARCH_ROUTE = 'pages/index/search';

export function isHomeProductSearch(pages) {
  const routes = pages.map((page) => page.route);
  const originRoutes = routes.slice(0, -1);
  const lastRoute = originRoutes[originRoutes.length - 1];
  if (lastRoute === HOME_ROUTE) return true;
  return originRoutes[originRoutes.length - 2] === HOME_ROUTE && lastRoute === SEARCH_ROUTE;
}
