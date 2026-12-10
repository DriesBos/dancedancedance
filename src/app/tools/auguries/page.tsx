import type { Metadata } from 'next';
import PageTransition from '@/components/PageTransition';
import BlokTool from '@/components/tools/BlokTool/BlokTool';
import Auguries from '@/components/tools/Auguries/Auguries';
import { getTool, toolPath } from '@/lib/tools';

const tool = getTool('auguries');
const title = `${tool.name} — A flocking birds tool by Dries Bos`;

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
 * Auguries: the flock of birds from the site's old Auguries theme, as a
 * tunable WebGL2 tool with PNG, settings, snippet and prompt exports.
 * Simulation, shaders and settings live in lib/auguries.
 */
export default function AuguriesPage() {
  return (
    <PageTransition>
      <h1 className="visuallyHidden">{title}</h1>
      <BlokTool title={tool.name}>
        <Auguries />
      </BlokTool>
    </PageTransition>
  );
}
