import sitemap from '@/app/sitemap';
import { getSiteUrl } from '@/lib/site-url';
import { IS_PREVIEW_BUILD } from '@/lib/site-preview';
import { normalizeStorySlug } from '@/lib/storyblok-cache';

// The CDN purge runs alongside the webhook response. A page requested before it
// lands would be served from the old cache and then purged again.
const PURGE_DELAY_MS = 3000;
const CONCURRENCY = 6;
const PAGE_TIMEOUT_MS = 15000;

/**
 * A Storyblok publish expires every page, so the next visitor to each one waits
 * for a rebuild (0.7-1.4 s). This requests every page once, right after the
 * publish, so visitors get the rebuilt copy from the cache. Pages for `slugs`
 * (the stories just published) go first. Never throws: a page that fails is
 * rebuilt on its next visit, as before.
 */
export async function warmPages(slugs: string[]): Promise<void> {
  if (IS_PREVIEW_BUILD || process.env.NODE_ENV !== 'production') return;

  try {
    await new Promise((resolve) => setTimeout(resolve, PURGE_DELAY_MS));

    const baseUrl = getSiteUrl();
    const changed = slugs.map((slug) => {
      const path = normalizeStorySlug(slug);
      return path === 'home' ? baseUrl : `${baseUrl}/${path}`;
    });
    const all = (await sitemap()).map((entry) => entry.url);
    const queue = Array.from(new Set([baseUrl, ...changed, ...all]));
    const total = queue.length;
    let failed = 0;

    const worker = async () => {
      for (let url = queue.shift(); url; url = queue.shift()) {
        try {
          const response = await fetch(url, {
            cache: 'no-store',
            signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
          });
          // Read to the end so the cache stores the whole page.
          await response.arrayBuffer();
          if (!response.ok) failed += 1;
        } catch {
          failed += 1;
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    console.log(`Warmed ${total - failed} of ${total} pages after a publish`);
  } catch (error) {
    console.error('Error warming pages:', error);
  }
}
