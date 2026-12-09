import type { Metadata } from 'next';
import PageTransition from '@/components/PageTransition';
import BlokTool from '@/components/tools/BlokTool/BlokTool';
import GridMaker from '@/components/tools/GridMaker/GridMaker';
import { getTool, toolPath } from '@/lib/tools';

const tool = getTool('tsunagi');
const title = `${tool.name} — A grid shape tool by Dries Bos`;

// The share images are the static opengraph-image.png and twitter-image.png
// next to this file.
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
 * Tsunagi Grid: draw shapes on a grid (menu shapes, branding, interface
 * forms) and export them. Geometry lives in lib/gridShape.
 */
export default function TsunagiPage() {
  return (
    <PageTransition>
      <h1 className="visuallyHidden">{title}</h1>
      <BlokTool title={tool.name}>
        <GridMaker />
      </BlokTool>
    </PageTransition>
  );
}
