/**
 * Normalizes a router-relative redirect target to `path?query#hash`.
 * Returns undefined if the target could leave the app's origin.
 */
export function toAppPath(redirectUrl) {
  if (typeof redirectUrl !== 'string' || !/^\/[^/\\]/.test(redirectUrl)) {
    return undefined;
  }
  try {
    const url = new URL(redirectUrl, window.location.origin);
    // Resolving dot segments can bring back a leading `//`, as in `/.//host`.
    return url.origin === window.location.origin &&
      !url.pathname.startsWith('//')
      ? url.pathname + url.search + url.hash
      : undefined;
  } catch {
    return undefined;
  }
}
