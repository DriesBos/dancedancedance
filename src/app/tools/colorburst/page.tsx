import type { Metadata } from 'next';
import PageTransition from '@/components/PageTransition';
import BlokTool from '@/components/tools/BlokTool/BlokTool';
import ColorBurstType from '@/components/tools/ColorBurstType/ColorBurstType';
import { getTool, toolPath } from '@/lib/tools';

const tool = getTool('colorburst');
const title = `${tool.name} — A colour burst typography tool by Dries Bos`;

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
 * ColorBurst Type: the site's colour burst typography as a tool. Type a
 * message, size it and tune the burst; export the settings or an AI prompt. The
 * burst is lib/colorBurst/engine.ts, shared with the site.
 */
export default function ColorBurstTypePage() {
  return (
    <PageTransition>
      <h1 className="visuallyHidden">{title}</h1>
      <BlokTool title={tool.name}>
        <ColorBurstType />
      </BlokTool>
    </PageTransition>
  );
}
