import type { Metadata } from 'next';
import PageTransition from '@/components/PageTransition';
import BlokTool from '@/components/tools/BlokTool/BlokTool';
import Segments from '@/components/tools/Segments/Segments';
import { getTool, toolPath } from '@/lib/tools';

const tool = getTool('segments');
const title = `${tool.name} — A generative line tool by Dries Bos`;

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
 * Segments: the polygon splitting drawing from the site's old SEGMENTS
 * theme, as a seedable canvas tool with PNG, settings, snippet and prompt
 * exports. The engine and settings live in lib/segments.
 */
export default function SegmentsPage() {
  return (
    <PageTransition>
      <h1 className="visuallyHidden">{title}</h1>
      <BlokTool title={tool.name}>
        <Segments />
      </BlokTool>
    </PageTransition>
  );
}
