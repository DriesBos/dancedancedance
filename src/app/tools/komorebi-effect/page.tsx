import type { Metadata } from 'next';
import PageTransition from '@/components/PageTransition';
import BlokTool from '@/components/tools/BlokTool/BlokTool';
import KomorebiLight from '@/components/tools/KomorebiLight/KomorebiLight';
import { getTool, toolPath } from '@/lib/tools';

const tool = getTool('komorebi-effect');
const title = `${tool.name} — A sunlight effect tool by Dries Bos`;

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
 * Komorebi Light: sunlight through leaves as a tunable WebGL effect, with
 * PNG, settings and snippet exports. Shader and settings live in lib/komorebi.
 */
export default function KomorebiLightPage() {
  return (
    <PageTransition>
      <h1 className="visuallyHidden">{title}</h1>
      <BlokTool title={tool.name}>
        <KomorebiLight />
      </BlokTool>
    </PageTransition>
  );
}
