// vite.config.js define VITE_SITE_URL en el build (también para sitemap.xml y robots.txt).
// Los textos de cada página están en seoPages.js.

export const SITE_URL = (import.meta.env.VITE_SITE_URL || window.location.origin)
  .trim()
  .replace(/\/+$/, '');

/** Convierte una ruta relativa en URL absoluta usando SITE_URL. */
export function absoluteUrl(pathOrUrl = '/') {
  if (!pathOrUrl) return SITE_URL;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}
