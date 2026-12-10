'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useCallback, useEffect, useState } from 'react';
import IconArrow from '@/components/Icons/IconArrow';
import Row from './Row';
import NewMarker from './NewMarker';
import IconLinkOutside from './Icons/IconLinkOutside';
import BlokSidePanels from './BlokSidePanels/BlokSidePanels';
import ColorBurstText from '@/components/ColorBurstTypography/ColorBurstText';
import BlurImage from '@/components/BlurImage';
import type { ProjectData } from '@/lib/fetch-projects';
import { toolPath } from '@/lib/tools';
import { getSafeExternalHref } from '@/lib/safe-url';
import {
  parseStoryblokImageDimensions,
  STORYBLOK_FALLBACK_IMAGE_DIMENSIONS,
} from '@/lib/storyblok-image';
import styles from './BlokProject.module.sass';

interface Props {
  slug?: string;
  year?: string;
  title?: string;
  category?: string[];
  thumbnail?: ProjectData['thumbnail'];
  thumbnailPriority?: boolean;
  // Mux playback id of the hover video; on phones it plays over the thumbnail.
  thumbnailVideo?: string;
  stackTimelineItem?: boolean;
  external_link?: { cached_url: string };
  // A tool: the row opens the tool page instead of a project page.
  tool?: string;
  // Unpublished story, only shown in local draft mode.
  draft?: boolean;
  onProjectHover?: () => void;
  onProjectLeave?: () => void;
  // Makes each category a button that sorts the list by it.
  onCategoryClick?: (category: string) => void;
  activeCategory?: string | null;
}

// A project counts as new for one month after its "year" date. Checked after
// mount: the list is cached for a long time, so "now" must be the visitor's.
const useIsNewProject = (year?: string) => {
  const [isNew, setIsNew] = useState(false);

  useEffect(() => {
    if (!year) return;
    const date = new Date(`${year.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return;
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    setIsNew(date > oneMonthAgo);
  }, [year]);

  return isNew;
};

/**
 * The row's hover video, played muted over its thumbnail where the list shows
 * thumbnails inline (portrait touch screens). It only loads near the
 * viewport, pauses off screen, and stays off for reduced motion.
 */
const ThumbnailVideo = ({ playbackId }: { playbackId: string }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const inline = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const sync = () => {
      if (!inline.matches || reduced.matches) {
        video.pause();
        return;
      }
      if (visible) {
        setSrc(`https://stream.mux.com/${playbackId}/highest.mp4`);
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? false;
        sync();
      },
      { rootMargin: '200px 0px' },
    );
    observer.observe(video);
    inline.addEventListener('change', sync);
    reduced.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      inline.removeEventListener('change', sync);
      reduced.removeEventListener('change', sync);
    };
  }, [playbackId]);

  // Play once the source is set (the effect above runs before it is).
  useEffect(() => {
    if (src) videoRef.current?.play().catch(() => {});
  }, [src]);

  return (
    <video
      ref={videoRef}
      className={styles.projectThumbnailVideo}
      src={src ?? undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
    />
  );
};

const BlokProject = ({
  slug,
  year,
  title,
  category,
  thumbnail,
  thumbnailPriority = false,
  thumbnailVideo,
  stackTimelineItem = false,
  external_link,
  tool,
  draft = false,
  onProjectHover,
  onProjectLeave,
  onCategoryClick,
  activeCategory = null,
}: Props) => {
  const router = useRouter();
  const isNew = useIsNewProject(year);
  const hasPrefetchedRef = useRef(false);
  const href = tool ? toolPath(tool) : slug ? `/projects/${slug}` : null;
  const externalHref = getSafeExternalHref(external_link?.cached_url);
  const projectLabel = title || 'project';
  const thumbnailDimensions = thumbnail?.filename
    ? parseStoryblokImageDimensions(thumbnail.filename) ??
      STORYBLOK_FALLBACK_IMAGE_DIMENSIONS
    : null;

  const prefetchProject = useCallback(() => {
    if (!href || hasPrefetchedRef.current) return;
    router.prefetch(href);
    hasPrefetchedRef.current = true;
  }, [href, router]);

  const handleMouseEnter = () => {
    prefetchProject();
    onProjectHover?.();
  };

  // Leading four digits, not Date: "2023" parses as UTC midnight and reads as
  // 2022 in negative offsets, which also mismatched the UTC-rendered server HTML.
  const displayYear = year ? year.slice(0, 4) : null;
  const categoryLabel = category?.map((item) => item.toLowerCase()).join(', ');

  return (
    <div
      className={`blok blok-Project ${styles.card} ${draft ? styles.projectDraft : ''}`}
      data-project-list-stack-item={stackTimelineItem ? true : undefined}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={onProjectLeave}
      onTouchStart={prefetchProject}
    >
      {stackTimelineItem ? <BlokSidePanels /> : null}
      {href && (
        <Link
          href={href}
          className={`${styles.cardLink} cursorInteract`}
          aria-label={tool ? `Open the ${projectLabel} tool` : `View ${projectLabel}`}
          // Prefetched on hover, touch and focus instead (prefetchProject);
          // viewport prefetch fetched every visible project on page load.
          prefetch={false}
          onFocus={prefetchProject}
        />
      )}
      {thumbnail?.filename && thumbnailDimensions ? (
        <div
          className={`${styles.projectThumbnail} ${
            thumbnailPriority ? styles.projectThumbnailFirst : ''
          }`}
        >
          <BlurImage
            src={thumbnail.filename}
            alt=""
            width={thumbnailDimensions.width}
            height={thumbnailDimensions.height}
            sizes="(orientation: portrait) and (pointer: coarse) and (max-width: 770px) calc(100vw - 2rem), (orientation: portrait) and (pointer: coarse) 88vw, 1px"
            className={styles.projectThumbnailImage}
            quality={70}
            loading={thumbnailPriority ? 'eager' : 'lazy'}
            // The first thumbnail is the mobile LCP image.
            fetchPriority={thumbnailPriority ? 'high' : undefined}
          />
          {thumbnailVideo ? <ThumbnailVideo playbackId={thumbnailVideo} /> : null}
        </div>
      ) : null}
      <Row>
        <div className="column column-Left">
          {displayYear && (
            <div className="column column-Year">
              <ColorBurstText>{displayYear.toString()}</ColorBurstText>
            </div>
          )}
          {title && (
            <div className="column column-Project">
              <ColorBurstText>{title}</ColorBurstText>
              {isNew && <NewMarker className={styles.projectNew} />}
            </div>
          )}
        </div>
        <div className="column column-Right">
          {categoryLabel && (
            <div className="column column-Category">
              {onCategoryClick && category ? (
                category.map((item, index) => {
                  const label = item.toLowerCase();
                  return (
                    <span key={item}>
                      {index > 0 && ', '}
                      <button
                        type="button"
                        className={`${styles.categoryButton} cursorInteract hoverUnderlineTrigger`}
                        data-active={
                          activeCategory?.toLowerCase() === label
                        }
                        aria-pressed={
                          activeCategory?.toLowerCase() === label
                        }
                        data-underlined={
                          activeCategory?.toLowerCase() === label
                        }
                        aria-label={`Show ${label} work first`}
                        onClick={() => onCategoryClick(item)}
                      >
                        <span className="hoverUnderline">
                          <ColorBurstText>{label}</ColorBurstText>
                        </span>
                      </button>
                    </span>
                  );
                })
              ) : (
                <ColorBurstText>{categoryLabel}</ColorBurstText>
              )}
            </div>
          )}
          <div className="column column-Icons">
            {externalHref && (
              <a
                className="icon icon-ExternalLink cursorMagnetic"
                href={externalHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visit ${projectLabel} website`}
                data-active="true"
              >
                <IconLinkOutside />
              </a>
            )}
            <div className="icon" aria-hidden="true">
              <IconArrow />
            </div>
          </div>
        </div>
      </Row>
    </div>
  );
};

export default BlokProject;
