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
      'The colour burst typography from this site as a tool. Type a message, size it, tune the colours and how the letters burst, then export the settings or an AI prompt that builds it.',
    // A 10 second loop (4:3) of a cursor passing over the default text,
    // rendered headlessly. Hosted on Mux (also the project's hover thumbnail and first video).
    image: '/tools/colorburst.png',
    video: 'https://stream.mux.com/h9xpixFjuW01u4QnidF8dFoygmVTySnmvMD9HOc5029ms/highest.mp4',
    imageWidth: 1440,
    imageHeight: 1080,
    imageAlt: 'ColorBurst Type: a white paragraph centred on black, with letters around the cursor burst into green, yellow, pink and purple.',
  },
  {
    slug: 'auguries',
    name: 'Auguries',
    description:
      'A flock of birds flying through a sky for each time of day, scattering from your cursor. Tune the flock, the pointer and the sky, then export a PNG, the settings, a snippet or an AI prompt.',
    // A 10 second seamless loop at the default settings (4:3), rendered
    // headlessly with a narrower camera so the birds read larger; the poster is its first frame. Hosted on Mux (also the project's hover thumbnail and first video).
    image: '/tools/auguries.png',
    video: 'https://stream.mux.com/YhvGB4kWvjbjpyTwCO9u1LAnUlCc01LexPAnRfnaYQ2U/highest.mp4',
    imageWidth: 1440,
    imageHeight: 1080,
    imageAlt: 'Auguries: a flock of black birds flying across a blue morning sky.',
  },
  {
    slug: 'radiant',
    name: 'Radiant',
    description:
      'Sun rays radiating from a centre disc. Set the number of rays, taper them, make the ends uneven or run them to the edge, pick a colour scheme, then export a PNG, an SVG, the settings, a snippet or an AI prompt.',
    // A 10 second loop (4:3): the rays grow out from the centred sun and
    // draw back in, rendered headlessly. Hosted on Mux (also the project's hover thumbnail and first video).
    image: '/tools/radiant.png',
    video: 'https://stream.mux.com/oWKx02XO02SlKQsPmRn4GQguDdYYxWvqL6Mn9kyb3R02ms/highest.mp4',
    imageWidth: 1440,
    imageHeight: 1080,
    imageAlt: 'Radiant: fine gold rays radiating from a dark disc in the centre, on black, inside a border.',
  },
  {
    slug: 'segments',
    name: 'Segments',
    description:
      'A frame cut again and again by straight lines, drawn as it splits. Tune the angle and how evenly the cuts fall, the lines, fills and colours, then export a PNG, the settings, a snippet or an AI prompt.',
    // A 10 second loop (4:3) of a drawing being cut, with primary colour
    // fills, rendered headlessly. Hosted on Mux (also the project's hover thumbnail and first video).
    image: '/tools/segments.png',
    video: 'https://stream.mux.com/JwkdvVFN5OXL02FDaotJVB027es1sazuKvO77oK5OuFxw/highest.mp4',
    imageWidth: 1440,
    imageHeight: 1080,
    imageAlt: 'Segments: a white frame split into rectangles by thin black lines, some filled red, yellow and blue.',
  },
] as const satisfies readonly Tool[];

export type ToolSlug = (typeof TOOLS)[number]['slug'];

export const getTool = (slug: ToolSlug): Tool =>
  TOOLS.find((tool) => tool.slug === slug) as Tool;

export const toolPath = (slug: string) => `/tools/${slug}`;

const TOOL_SLUGS = new Set<string>(TOOLS.map((tool) => tool.slug));

/**
 * A Storyblok project's `tool` field, checked against the tools here. A set
 * field turns the project into a link to the tool: the work list opens the
 * tool and /projects/<slug> redirects to it. Unknown values are ignored, so a
 * typo leaves an ordinary project.
 */
export const toToolSlug = (value: unknown): ToolSlug | undefined =>
  typeof value === 'string' && TOOL_SLUGS.has(value.trim()) ? (value.trim() as ToolSlug) : undefined;
