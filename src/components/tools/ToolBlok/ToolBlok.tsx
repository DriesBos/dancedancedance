import Link from 'next/link';
import BlokSidePanels from '@/components/BlokSidePanels/BlokSidePanels';
import Row from '@/components/Row';
import { muxMp4Url, muxSmallMp4Url } from '@/lib/mux';
import { toolPath, type Tool } from '@/lib/tools';
import ColumnSlider from '@/components/storyblok/ColumnSlider';
import ToolVideo from './ToolVideo';
import styles from './ToolBlok.module.sass';

/** One tool on /tools: a blok that is a link as a whole. */
export default function ToolBlok({
  tool,
  index,
  count,
}: {
  tool: Tool;
  index: number;
  /** Number of tools on the page, for the stacking order. */
  count: number;
}) {
  const href = toolPath(tool.slug);

  return (
    <Link
      href={href}
      prefetch={true}
      className={`blok blok-Animate cursorInteract ${styles.blok}`}
      data-stack-item="true"
      // Earlier bloks sit above later ones, as on project pages, so each top
      // side panel tucks behind the blok before it.
      style={{ zIndex: count - index }}
    >
      <BlokSidePanels />
      <Row>
        {tool.slides?.length ? (
          // A direct child of .row, like the image column, so the shared
          // column and caption padding rules apply to it too.
          <ColumnSlider
            blok={{
              _uid: `tool-${tool.slug}`,
              component: 'Column Slider',
              images: tool.slides.map((slide) => ({ ...slide })),
              speed: tool.slideSpeed,
              caption: tool.name,
            }}
            imageSizes="100vw"
          />
        ) : (
          <div className="column column-Image" data-caption="true">
            {tool.video ? (
              <ToolVideo
                src={muxMp4Url(tool.video)}
                smallSrc={muxSmallMp4Url(tool.video)}
                poster={tool.image}
                width={tool.imageWidth}
                height={tool.imageHeight}
                label={tool.imageAlt}
                className="imageItem"
                // The first two bloks can be on screen before hydration.
                eager={index < 2}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tool.image}
                alt={tool.imageAlt}
                width={tool.imageWidth}
                height={tool.imageHeight}
                loading={index === 0 ? 'eager' : 'lazy'}
                className="imageItem"
                style={{ width: '100%', height: 'auto' }}
              />
            )}
            <div className="column-Caption">{tool.name}</div>
          </div>
        )}
      </Row>
    </Link>
  );
}
