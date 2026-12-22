import { revalidatePath, revalidateTag } from 'next/cache';
import { after, NextRequest, NextResponse } from 'next/server';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { getStoryblokApi } from '@/lib/storyblok';
import {
  STORYBLOK_TAG_ALL,
  STORYBLOK_TAG_CV,
  STORYBLOK_TAG_PROJECTS,
  getStoryblokTagsForSlug,
  normalizeStorySlug,
} from '@/lib/storyblok-cache';
import { warmPages } from '@/lib/warm-pages';

type StoryblokWebhookPayload = {
  action?: string;
  full_slug?: string;
  slug?: string;
  story?: {
    full_slug?: string;
    slug?: string;
  };
  stories?: Array<{
    full_slug?: string;
    slug?: string;
  }>;
};

const hashSecret = (secret: string): Buffer =>
  createHash('sha256').update(secret).digest();

const safeCompare = (a: string, b: string) =>
  timingSafeEqual(hashSecret(a), hashSecret(b));

// Storyblok signs each webhook with the "Webhook secret" set in Settings →
// Webhooks: `webhook-signature` = hex HMAC-SHA1 of the raw body. When a
// signature is sent it is the only thing checked. Plans without a webhook
// secret field can't sign, so an unsigned request may carry the secret in
// `?secret=` on the webhook URL (it does show up in request logs), and manual
// calls (curl) can send it in `x-webhook-secret`.
const isAuthorized = (
  request: NextRequest,
  rawBody: string,
  configuredSecret: string,
) => {
  const signature = request.headers.get('webhook-signature');
  if (signature) {
    const expected = createHmac('sha1', configuredSecret)
      .update(rawBody)
      .digest('hex');
    return safeCompare(signature.trim().toLowerCase(), expected);
  }

  const providedSecret =
    request.headers.get('x-webhook-secret') ??
    request.nextUrl.searchParams.get('secret');
  return providedSecret ? safeCompare(providedSecret, configuredSecret) : false;
};

const extractSlugs = (payload: StoryblokWebhookPayload): string[] => {
  const slugs = new Set<string>();
  const addSlug = (value?: string) => {
    if (!value) return;
    slugs.add(normalizeStorySlug(value));
  };

  addSlug(payload.full_slug);
  addSlug(payload.slug);
  addSlug(payload.story?.full_slug);
  addSlug(payload.story?.slug);

  if (Array.isArray(payload.stories)) {
    for (const story of payload.stories) {
      addSlug(story?.full_slug);
      addSlug(story?.slug);
    }
  }

  return Array.from(slugs);
};

const flushStoryblokMemoryCache = () => {
  const flushedCaches: string[] = [];

  const tryFlush = (preview: boolean, label: string) => {
    try {
      const api = getStoryblokApi(preview) as { flushCache?: () => void };
      if (typeof api.flushCache === 'function') {
        api.flushCache();
        flushedCaches.push(label);
      }
    } catch {
      // Ignore missing token/config errors. Revalidation should still continue.
    }
  };

  tryFlush(false, 'published');
  tryFlush(true, 'preview');

  return flushedCaches;
};

export async function POST(request: NextRequest) {
  const configuredSecret = process.env.STORYBLOK_REVALIDATE_SECRET;
  if (!configuredSecret) {
    return NextResponse.json(
      { error: 'Missing STORYBLOK_REVALIDATE_SECRET' },
      { status: 500 },
    );
  }

  const rawBody = await request.text();
  if (!isAuthorized(request, rawBody, configuredSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let payload: StoryblokWebhookPayload = {};
  try {
    payload = JSON.parse(rawBody) as StoryblokWebhookPayload;
  } catch {
    // Ignore non-JSON payloads and fall back to global invalidation.
  }

  const slugs = extractSlugs(payload);

  const tags = new Set<string>([STORYBLOK_TAG_ALL, STORYBLOK_TAG_CV]);
  for (const slug of slugs) {
    for (const tag of getStoryblokTagsForSlug(slug)) {
      tags.add(tag);
    }
  }

  if (slugs.length === 0) {
    // Safe fallback: revalidate project list cache too if webhook payload doesn't include slugs.
    tags.add(STORYBLOK_TAG_PROJECTS);
  }

  for (const tag of tags) {
    revalidateTag(tag, 'max');
  }

  const paths = new Set<string>(['/', '/projects']);
  for (const slug of slugs) {
    if (slug === 'home') {
      paths.add('/');
    } else {
      paths.add(`/${slug}`);
    }

    if (slug === 'projects' || slug.startsWith('projects/')) {
      paths.add('/projects');
    }
  }

  for (const path of paths) {
    revalidatePath(path);
  }
  revalidatePath('/', 'layout');

  const flushedCaches = flushStoryblokMemoryCache();

  // Rebuild the expired pages now, after the response, so visitors don't wait.
  after(() => warmPages(slugs));

  return NextResponse.json({
    revalidated: true,
    action: payload.action || 'unknown',
    slugs,
    tags: Array.from(tags),
    paths: Array.from(paths),
    flushedCaches,
    now: new Date().toISOString(),
  });
}
