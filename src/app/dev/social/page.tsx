import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import SocialStudio from '@/components/social/SocialStudio/SocialStudio';
import { fetchSocialSources } from '@/lib/social/candidates';
import { SOCIAL_STUDIO_ENABLED, SOCIAL_STUDIO_WRITABLE } from '@/lib/social/enabled';
import { readSocialQueue } from '@/lib/social/queue';

// Social studio: Instagram posts made from the Storyblok projects, reviewed
// here and approved into the queue (content/social/queue.json). Local dev
// and deploy previews only. See docs/social-studio.md.
export const metadata: Metadata = {
  title: 'Social studio',
  robots: { index: false, follow: false },
};

async function Studio() {
  await connection();
  const [sources, queue] = await Promise.all([
    fetchSocialSources().catch((error: unknown) => {
      console.error('Social studio: could not load projects', error);
      return null;
    }),
    readSocialQueue(),
  ]);

  return (
    <SocialStudio
      sources={sources ?? []}
      sourcesFailed={sources === null}
      initialQueue={queue}
      writable={SOCIAL_STUDIO_WRITABLE}
      now={new Date().toISOString()}
    />
  );
}

export default function SocialStudioPage() {
  if (!SOCIAL_STUDIO_ENABLED) notFound();

  return (
    <Suspense fallback={null}>
      <Studio />
    </Suspense>
  );
}
