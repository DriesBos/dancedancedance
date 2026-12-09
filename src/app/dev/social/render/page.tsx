import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import SocialPost from '@/components/social/SocialPost/SocialPost';
import { fetchSocialSources } from '@/lib/social/candidates';
import { draftPost } from '@/lib/social/drafts';
import { SOCIAL_STUDIO_ENABLED } from '@/lib/social/enabled';
import { readSocialQueue } from '@/lib/social/queue';
import { SOCIAL_TEMPLATES, type SocialTemplate } from '@/lib/social/types';
import styles from './page.module.sass';

// One slide of a post at full size (1080 wide), for `pnpm social:export`
// and for checking a post 1:1. /dev/social/render?id=<post id>&slide=<n>
// (a query, not a [id] segment: the site layout reads the pathname, which a
// dynamic segment would leave unknown in the prerendered shell).
export const metadata: Metadata = {
  title: 'Social post',
  robots: { index: false, follow: false },
};

type RenderProps = {
  searchParams: Promise<{ id?: string; slide?: string }>;
};

async function findPost(id: string) {
  const queue = await readSocialQueue();
  const queued = queue.items.find((item) => item.id === id);
  if (queued) return queued;

  // Not queued yet: the default draft for that project and template.
  const [slug, template] = id.split('--');
  if (!SOCIAL_TEMPLATES.includes(template as SocialTemplate)) return null;
  const source = (await fetchSocialSources()).find((item) => item.projectSlug === slug);
  return source ? draftPost(source, template as SocialTemplate) : null;
}

async function Render({ searchParams }: RenderProps) {
  await connection();
  const { id, slide } = await searchParams;
  const post = id ? await findPost(id) : null;
  if (!post) notFound();

  return (
    <div className={styles.render}>
      <SocialPost post={post} slide={Number(slide) || 0} />
    </div>
  );
}

export default function SocialRenderPage(props: RenderProps) {
  if (!SOCIAL_STUDIO_ENABLED) notFound();

  return (
    <Suspense fallback={null}>
      <Render {...props} />
    </Suspense>
  );
}
