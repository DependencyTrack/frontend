// Router hrefs include the base the app is deployed under, but router.push expects paths below it.
export function routerPath(pathname, base) {
  if (!base || (pathname !== base && !pathname.startsWith(`${base}/`))) {
    return pathname;
  }
  return pathname.slice(base.length) || '/';
}
