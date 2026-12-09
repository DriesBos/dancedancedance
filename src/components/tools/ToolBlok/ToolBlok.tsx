import Link from 'next/link';
import GrainyGradient from '@/components/GrainyGradient/GrainyGradient';
import BlokSidePanels from '@/components/BlokSidePanels/BlokSidePanels';
import Row from '@/components/Row';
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
      <GrainyGradient variant="blok" />
      <BlokSidePanels />
      <Row>
        {tool.slides?.length ? (
          <div className={styles.slides}>
            <ColumnSlider
              blok={{
                _uid: `tool-${tool.slug}`,
                component: 'Column Slider',
                images: tool.slides.map((slide) => ({ ...slide })),
                speed: tool.slideSpeed,
                caption: tool.name,
              }}
              imageSizes="(max-width: 770px) 100vw, 40vw"
            />
          </div>
        ) : (
          <div className="column column-Image" data-caption="true">
            {tool.video ? (
              <ToolVideo
                src={tool.video}
                poster={tool.image}
                width={tool.imageWidth}
                height={tool.imageHeight}
                label={tool.imageAlt}
                className="imageItem"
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
