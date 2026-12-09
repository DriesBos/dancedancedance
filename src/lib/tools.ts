/**
 * Tools that live at /tools/<slug>. Each one is a static route in
 * src/app/tools/<slug>/ that renders its tool inside <BlokTool>, between the
 * site header and footer. Add an entry here to list the tool on /tools, put
 * it in the sitemap and give its page a title and description.
 */
export type Tool = {
  slug: string;
  name: string;
  description: string;
  /**
   * Preview on /tools, an image in public/tools/. With `video`, it is the
   * video's poster, shown until the video plays.
   */
  image: string;
  /** Optional looping preview video (an MP4 URL): muted, inline. */
  video?: string;
  /**
   * Optional slides, shown with the site's slider block instead of the image.
   * Storyblok asset URLs, so the image service sizes them.
   */
  slides?: readonly { filename: string; alt: string }[];
  /** Milliseconds per slide. */
  slideSpeed?: number;
  imageWidth: number;
  imageHeight: number;
  imageAlt: string;
};

export const TOOLS = [
  {
    slug: 'tsunagi',
    name: 'Tsunagi Grid',
    description:
      'Grid tool for design, branding and interfaces. Create complex grid forms and play with square and organic styles. Export as file, data or generate an AI prompt.',
    image: '/tools/tsunagi.png',
    // The same frames as the project page's slider (Storyblok assets).
    slides: [
      {
        filename: 'https://a.storyblok.com/f/293064/2000x1500/e355b3b1b2/tsunagi-7x5-1-step.png',
        alt: 'Tsunagi Grid: a stepped block with a connected dot on a 7 by 5 grid',
      },
      {
        filename: 'https://a.storyblok.com/f/293064/2000x1500/4ea73c1e21/tsunagi-7x5-2-arch.png',
        alt: 'Tsunagi Grid: an arch on a 7 by 5 grid',
      },
      {
        filename: 'https://a.storyblok.com/f/293064/2000x1500/c81a855481/tsunagi-7x5-3-drop.png',
        alt: 'Tsunagi Grid: a block with a drop on a connector on a 7 by 5 grid',
      },
      {
        filename: 'https://a.storyblok.com/f/293064/2000x1500/faebd2a16b/tsunagi-7x5-4-link.png',
        alt: 'Tsunagi Grid: two blocks linked by a step on a 7 by 5 grid',
      },
      {
        filename: 'https://a.storyblok.com/f/293064/2000x1500/6403d74692/tsunagi-7x5-5-wave.png',
        alt: 'Tsunagi Grid: a wave on a 7 by 5 grid',
      },
    ],
    slideSpeed: 600,
    imageWidth: 2880,
    imageHeight: 1412,
    imageAlt:
      'Tsunagi Grid: a connected shape drawn on a 12 by 9 grid, with the settings panel on the right.',
  },
  {
    slug: 'komorebi-effect',
    name: 'Komorebi Light',
    description:
      'Sunlight through leaves as a living background. Tune the spots, leaves, wind, bloom and colours, then export a PNG, the settings or a snippet that runs it on any site.',
    // An 8 second seamless loop at the default settings, rendered headlessly
    // and hosted on Mux (also the project's hover thumbnail and first video).
    image: '/tools/komorebi-effect.jpg',
    video: 'https://stream.mux.com/n01qR01mKOiC3ajOSf1hd4yQ6CIoV9B3MIETDmgHbnxTU/highest.mp4',
    imageWidth: 1440,
    imageHeight: 706,
    imageAlt: 'Komorebi Light: soft spots of sunlight drifting on a pale grey ground.',
  },
  {
    slug: 'colorburst',
    name: 'ColorBurst Type',
    description:
      'The colour burst typography from this site as a tool. Type a message, size it, tune the colours and how the letters burst, then export a PNG or the settings.',
    image: '/tools/colorburst.png',
    imageWidth: 2880,
    imageHeight: 1412,
    imageAlt: 'ColorBurst Type: a large white message on black with a few letters burst into green, yellow and pink.',
  },
] as const satisfies readonly Tool[];

export type ToolSlug = (typeof TOOLS)[number]['slug'];

export const getTool = (slug: ToolSlug): Tool =>
  TOOLS.find((tool) => tool.slug === slug) as Tool;

export const toolPath = (slug: string) => `/tools/${slug}`;
