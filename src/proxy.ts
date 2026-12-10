import { NextResponse } from 'next/server';
import { IS_PREVIEW_BUILD } from '@/lib/site-preview';

// Pages and API routes are rendered by a Netlify function, which netlify.toml
// [[headers]] do not reach, so they get their headers here. Static files get
// the same list from netlify.toml. Keep the two in sync.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

// Static policy, no nonce: a per-request nonce would force dynamic rendering
// and defeat the cacheComponents / CDN caching. 'unsafe-inline' is needed for
// the inline UI-state script in layout.tsx and Next's inline RSC payloads.
const CONTENT_SECURITY_POLICY =
  [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.storyblok.com https://*.storyblokchina.cn https://image.mux.com https://www.google-analytics.com https://www.googletagmanager.com",
    "font-src 'self' data:",
    "connect-src 'self' https://api.storyblok.com https://*.storyblok.com https://*.storyblokchina.cn https://*.mux.com https://*.mux-data.com https://image.mux.com https://www.google-analytics.com https://region1.google-analytics.com https://stats.g.doubleclick.net",
    "media-src 'self' blob: https://*.mux.com https://*.storyblok.com https://*.storyblokchina.cn",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ].join('; ');

// Preview builds (PR previews, the develop deploy) can show draft projects and
// the social studio. Access is limited by Netlify itself (Project visibility →
// Private for previews, Netlify login required); here they only get noindex.
// Production builds skip it: IS_PREVIEW_BUILD is inlined as false there.
export function proxy() {
  const response = NextResponse.next();

  response.headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(name, value);
  }
  if (IS_PREVIEW_BUILD) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico|favicon-light.ico|favicon-dark.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2|css|js|map)$).*)',
    },
  ],
};
