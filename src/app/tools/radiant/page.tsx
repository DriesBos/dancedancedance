import type { Metadata } from 'next';
import PageTransition from '@/components/PageTransition';
import BlokTool from '@/components/tools/BlokTool/BlokTool';
import Radiant from '@/components/tools/Radiant/Radiant';
import { getTool, toolPath } from '@/lib/tools';

const tool = getTool('radiant');
const title = `${tool.name} — A sun rays tool by Dries Bos`;

export const metadata: Metadata = {
  title,
  description: tool.description,
  alternates: { canonical: toolPath(tool.slug) },
  openGraph: {
    type: 'website',
    url: toolPath(tool.slug),
    siteName: 'Dries Bos',
    locale: 'en_US',
    title: tool.name,
    description: tool.description,
  },
  twitter: {
    card: 'summary_large_image',
    title: tool.name,
    description: tool.description,
  },
};

/**
 * Radiant: the rays from the site's old RADIANT theme, as a tool with
 * tapering, uneven ends and colour schemes, and PNG, SVG, settings, snippet
 * and prompt exports. Geometry and settings live in lib/radiant.
 */
export default function RadiantPage() {
  return (
    <PageTransition>
      <h1 className="visuallyHidden">{title}</h1>
      <BlokTool title={tool.name}>
        <Radiant />
      </BlokTool>
    </PageTransition>
  );
}
