import type { Metadata } from 'next';
import PageTransition from '@/components/PageTransition';
// Static, as on the Storyblok pages: it sets `data-stack-timeline-ready`.
import StackTimelineBehavior from '@/components/StackTimelineBehavior';
import ToolBlok from '@/components/tools/ToolBlok/ToolBlok';
import { TOOLS } from '@/lib/tools';

const title = 'Tools by Dries Bos';
const description =
  'Free tools for designers and developers, made by Dries Bos while building websites and products.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/tools' },
  openGraph: {
    type: 'website',
    url: '/tools',
    siteName: 'Dries Bos',
    locale: 'en_US',
    title,
    description,
  },
};

// Same as the Storyblok routes: the root layout's project list is a dynamic
// hole in draft mode (revalidates every second), which the footer's
// prefetch={true} link to /tools reported as "dynamic data during
// prefetching". The page itself is static.
export const instant = false;

/** /tools: one blok per tool in lib/tools.ts; each blok opens its tool. */
export default function ToolsPage() {
  return (
    <PageTransition>
      {/* The scroll stack-lift between bloks, as on home, about and projects. */}
      <StackTimelineBehavior />
      <h1 className="visuallyHidden">{title}</h1>
      <div className="page page-General page-Tools">
        {TOOLS.map((tool, index) => (
          <ToolBlok key={tool.slug} tool={tool} index={index} count={TOOLS.length} />
        ))}
      </div>
    </PageTransition>
  );
}
