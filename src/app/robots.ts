import type { MetadataRoute } from 'next';
import { IS_PREVIEW_BUILD } from '@/lib/site-preview';
import { getSiteUrl } from '@/lib/site-url';

export default function robots(): MetadataRoute.Robots {
  // Previews (PRs, the develop deploy) must never be indexed: they can show
  // draft projects. proxy.ts adds X-Robots-Tag for the same reason.
  if (IS_PREVIEW_BUILD) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    };
  }

  const siteUrl = getSiteUrl();

  return {
    rules: {
      userAgent: '*',
      allow: '/',
    },
    sitemap: [`${siteUrl}/sitemap.xml`],
  };
}
