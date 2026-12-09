import type { Metadata } from 'next';
import PageTransition from '@/components/PageTransition';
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

/** /tools: one blok per tool in lib/tools.ts; each blok opens its tool. */
export default function ToolsPage() {
  return (
    <PageTransition>
      <h1 className="visuallyHidden">{title}</h1>
      <div className="page page-General page-Tools">
        {TOOLS.map((tool, index) => (
          <ToolBlok key={tool.slug} tool={tool} index={index} count={TOOLS.length} />
        ))}
      </div>
    </PageTransition>
  );
}
