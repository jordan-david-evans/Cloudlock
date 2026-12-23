import { SITE } from './seo.js';

const SITE_HOST = new URL(SITE).hostname;

function publicPath(path) {
  if (path === '/index.html') return '/';
  return path.replace(/^(\/(?:heroes|stats)(?:\/[^/]+)?)\/$/, '$1');
}

/** Every page is a static file. The Worker only keeps each one at a single address. */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, hostname } = url;
    const preview = hostname.endsWith('.workers.dev');
    const reference = /^\/(?:heroes|stats)(?:\/|$)/.test(pathname) || pathname === '/sitemap.xml';
    const normalized = publicPath(pathname);
    if (hostname === 'www.' + SITE_HOST || (hostname === SITE_HOST && url.protocol === 'http:') ||
      normalized !== pathname || (reference && preview)) {
      if (hostname === 'www.' + SITE_HOST || hostname === SITE_HOST || preview) {
        url.protocol = 'https:';
        url.hostname = SITE_HOST;
      }
      url.pathname = normalized;
      return Response.redirect(url, 301);
    }
    const asset = await env.ASSETS.fetch(request);
    if (pathname !== '/' || !preview) return asset;
    // Keep access to builds saved in this browser on the original Worker origin.
    const response = new Response(asset.body, asset);
    response.headers.set('X-Robots-Tag', 'noindex');
    return response;
  }
};
