'use client';

import Image from 'next/image';
import type { CSSProperties } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import {
  parseStoryblokImageDimensions,
  transformStoryblokImageUrl,
  warmStoryblokImage,
} from '@/lib/storyblok-image';
import { muxSmallMp4Url } from '@/lib/mux';
import type { ProjectData } from '@/lib/fetch-projects';
import styles from './ThumbnailWrapper.module.sass';

export type ThumbnailWrapperEvent = {
  projectSlug: string;
  id: number;
};

interface ThumbnailWrapperProps {
  projects: ProjectData[];
  hoverEvent: ThumbnailWrapperEvent | null;
  leaveEvent: ThumbnailWrapperEvent | null;
}

const HOVER_THUMBNAIL_EXIT_DURATION_MS = 300;
const HOVER_THUMBNAIL_EXIT_DELAY_MS = 950;
const HOVER_THUMBNAIL_LIFETIME_MS =
  HOVER_THUMBNAIL_EXIT_DELAY_MS + HOVER_THUMBNAIL_EXIT_DURATION_MS;
const HOVER_THUMBNAIL_DELAY_MS = 75;
const HOVER_THUMBNAIL_VIEWPORT_RATIO = 0.23;
const HOVER_THUMBNAIL_QUALITY = 55;
const HOVER_THUMBNAIL_FORMAT = 'webp';
const HOVER_THUMBNAIL_MAX_DEVICE_PIXEL_RATIO = 2;
const HOVER_THUMBNAIL_WARM_RESIZE_DELAY_MS = 150;
const HOVER_THUMBNAIL_MEDIA_QUERY = '(hover: hover) and (pointer: fine)';
const warmedHoverThumbnailSrcs = new Set<string>();

type HoverThumbnail = {
  id: number;
  projectSlug: string;
  src: string;
  /** A looping MP4 played over the image, when the project has one. */
  video?: string;
  /** Images cycled over the image (a simple slider, no indicator). */
  slides?: string[];
  alt: string;
  x: number;
  y: number;
  size: number;
  frameWidth: number;
  frameHeight: number;
  isLeaving: boolean;
  isLoaded: boolean;
  leaveEventId?: number;
};

type ThumbnailStyle = CSSProperties & {
  '--thumbnail-x': string;
  '--thumbnail-y': string;
  '--thumb-frame-width': string;
  '--thumb-frame-height': string;
};

const toPixels = (cssLength: string, remInPixels: number) => {
  const value = cssLength.trim();
  if (value.endsWith('rem')) return parseFloat(value) * remInPixels || 0;
  if (value.endsWith('px')) return parseFloat(value) || 0;
  return parseFloat(value) || 0;
};

const randomBetween = (min: number, max: number) =>
  min + Math.random() * (max - min);

const getProjectHoverThumbnail = (thumbnail?: ProjectData['thumbnail']) => {
  const filename = thumbnail?.filename;
  if (!filename) return undefined;

  const dimensions = parseStoryblokImageDimensions(filename);
  const aspectRatio = dimensions ? dimensions.width / dimensions.height : 4 / 3;

  return {
    filename,
    aspectRatio,
  };
};

const canUseHoverThumbnails = () =>
  window.matchMedia(HOVER_THUMBNAIL_MEDIA_QUERY).matches;

const toMilliseconds = (cssTime: string, fallback: number) => {
  const value = cssTime.trim();
  const parsed = parseFloat(value);
  if (!Number.isFinite(parsed)) return fallback;
  if (value.endsWith('ms')) return parsed;
  if (value.endsWith('s')) return parsed * 1000;
  return fallback;
};

const getThumbnailDelayMs = (element: HTMLElement | null) => {
  if (!element) return HOVER_THUMBNAIL_DELAY_MS;
  return toMilliseconds(
    getComputedStyle(element).getPropertyValue('--thumb-delay'),
    HOVER_THUMBNAIL_DELAY_MS,
  );
};

const getThumbnailLifetimeMs = (element: HTMLElement | null) => {
  if (!element) return HOVER_THUMBNAIL_LIFETIME_MS;
  const style = getComputedStyle(element);

  return (
    toMilliseconds(
      style.getPropertyValue('--thumb-exit-delay'),
      HOVER_THUMBNAIL_EXIT_DELAY_MS,
    ) +
    toMilliseconds(
      style.getPropertyValue('--thumb-exit-duration'),
      HOVER_THUMBNAIL_EXIT_DURATION_MS,
    )
  );
};

const getThumbnailSize = (
  viewportWidth: number,
  viewportHeight: number,
  padding: number,
  remInPixels: number,
) => {
  const viewportFit = Math.max(
    0,
    Math.min(viewportWidth, viewportHeight) - padding * 2,
  );
  const preferredSize = Math.max(
    18 * remInPixels,
    viewportWidth * HOVER_THUMBNAIL_VIEWPORT_RATIO - padding,
  );

  return Math.min(viewportFit, 36 * remInPixels, preferredSize);
};

const getThumbnailViewportState = () => {
  const rootStyle = getComputedStyle(document.documentElement);
  const remInPixels = parseFloat(rootStyle.fontSize) || 16;
  const rawPadding = toPixels(
    rootStyle.getPropertyValue('--spacing-base'),
    remInPixels,
  );
  const padding = Math.min(
    rawPadding,
    window.innerWidth / 2,
    window.innerHeight / 2,
  );
  const thumbnailSize = getThumbnailSize(
    window.innerWidth,
    window.innerHeight,
    padding,
    remInPixels,
  );

  return { padding, size: thumbnailSize };
};

const getRandomThumbnailPosition = () => {
  const { padding, size } = getThumbnailViewportState();
  const maxX = Math.max(padding, window.innerWidth - size - padding);
  const maxY = Math.max(padding, window.innerHeight - size - padding);

  return {
    x: randomBetween(padding, maxX),
    y: randomBetween(padding, maxY),
    size,
  };
};

const getThumbnailFrameSize = (size: number, aspectRatio: number) => {
  const isLandscapeThumbnail = aspectRatio >= 1;

  return {
    frameWidth: isLandscapeThumbnail ? size : size * aspectRatio,
    frameHeight: isLandscapeThumbnail ? size / aspectRatio : size,
  };
};

const getHoverThumbnailAssetWidth = (frameWidth: number) =>
  Math.max(
    1,
    Math.ceil(
      frameWidth *
        Math.min(
          HOVER_THUMBNAIL_MAX_DEVICE_PIXEL_RATIO,
          Math.max(1, window.devicePixelRatio || 1),
        ),
    ),
  );

const getHoverThumbnailImageSrc = (filename: string, frameWidth: number) => {
  const assetWidth = getHoverThumbnailAssetWidth(frameWidth);

  return transformStoryblokImageUrl(filename, {
    width: assetWidth,
    quality: HOVER_THUMBNAIL_QUALITY,
    format: HOVER_THUMBNAIL_FORMAT,
    noUpscale: true,
  });
};

const HOVER_SLIDE_MS = 600;

/** The hover thumbnail's slider: stacked images, one shown at a time. */
function HoverSlides({ srcs }: { srcs: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (srcs.length < 2) return undefined;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % srcs.length),
      HOVER_SLIDE_MS,
    );
    return () => window.clearInterval(timer);
  }, [srcs.length]);

  return (
    <>
      {srcs.map((src, slide) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          className={`${styles.thumbnailSlide} mediaFilter`}
          data-active={slide === index ? 'true' : 'false'}
          decoding="async"
        />
      ))}
    </>
  );
}

export default function ThumbnailWrapper({
  projects,
  hoverEvent,
  leaveEvent,
}: ThumbnailWrapperProps) {
  const [hoverThumbnails, setHoverThumbnails] = useState<HoverThumbnail[]>([]);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const thumbnailIdRef = useRef(0);
  const thumbnailWrapperRef = useRef<HTMLDivElement | null>(null);
  const removeTimersRef = useRef<number[]>([]);
  const pendingHoverTimerRef = useRef<number | null>(null);
  const pendingHoverSlugRef = useRef<string | null>(null);
  const handledHoverEventIdRef = useRef<number | null>(null);
  const handledLeaveEventIdRef = useRef<number | null>(null);

  const thumbnailBySlug = useMemo(() => {
    const thumbnails = new Map<
      string,
      {
        filename: string;
        alt: string;
        aspectRatio: number;
        video?: string;
        slides?: string[];
      }
    >();

    projects.forEach((project) => {
      const thumbnail = getProjectHoverThumbnail(project.thumbnail);
      if (!thumbnail) return;
      thumbnails.set(project.slug, {
        filename: thumbnail.filename,
        alt: project.thumbnail?.alt || project.title || '',
        aspectRatio: thumbnail.aspectRatio,
        video: project.thumbnail_video
          ? muxSmallMp4Url(project.thumbnail_video)
          : undefined,
        slides: project.thumbnail_slides?.map((slide) => slide.filename),
      });
    });

    return thumbnails;
  }, [projects]);

  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  useEffect(() => {
    if (!canUseHoverThumbnails() || thumbnailBySlug.size === 0) {
      return undefined;
    }

    const warmThumbnails = () => {
      const { size } = getThumbnailViewportState();

      thumbnailBySlug.forEach((thumbnail) => {
        const { frameWidth } = getThumbnailFrameSize(
          size,
          thumbnail.aspectRatio,
        );
        const assetWidth = getHoverThumbnailAssetWidth(frameWidth);

        warmStoryblokImage(
          thumbnail.filename,
          {
            width: assetWidth,
            quality: HOVER_THUMBNAIL_QUALITY,
            format: HOVER_THUMBNAIL_FORMAT,
            noUpscale: true,
            fetchPriority: 'low',
          },
          warmedHoverThumbnailSrcs,
        );
        thumbnail.slides?.forEach((slide) => {
          warmStoryblokImage(
            slide,
            {
              width: assetWidth,
              quality: HOVER_THUMBNAIL_QUALITY,
              format: HOVER_THUMBNAIL_FORMAT,
              noUpscale: true,
              fetchPriority: 'low',
            },
            warmedHoverThumbnailSrcs,
          );
        });
      });
    };

    let resizeTimer: number | null = null;
    const scheduleWarmThumbnails = () => {
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }

      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        warmThumbnails();
      }, HOVER_THUMBNAIL_WARM_RESIZE_DELAY_MS);
    };

    const idleCallback =
      'requestIdleCallback' in window
        ? (window.requestIdleCallback as (callback: () => void) => number)
        : (callback: () => void) => window.setTimeout(callback, 1);
    let idleTimer = idleCallback(warmThumbnails);
    window.addEventListener('resize', scheduleWarmThumbnails);

    return () => {
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
      }
      const cancelIdleCallback = (
        window as Window & { cancelIdleCallback?: (id: number) => void }
      ).cancelIdleCallback;
      if (cancelIdleCallback) cancelIdleCallback(idleTimer);
      else window.clearTimeout(idleTimer);
      window.removeEventListener('resize', scheduleWarmThumbnails);
    };
  }, [thumbnailBySlug]);

  useEffect(() => {
    return () => {
      if (pendingHoverTimerRef.current !== null) {
        window.clearTimeout(pendingHoverTimerRef.current);
      }
      removeTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  // The home route tree stays mounted (hidden) across navigation and this layer
  // portals into <body>, so thumbnails left active when the user clicked
  // through would stay visible on the next page and replay their entrance on
  // return. React runs effect cleanups when a tree is hidden, so clearing in
  // the cleanup covers hide, unmount and route change alike.
  const pathname = usePathname();
  useEffect(() => {
    return () => {
      if (pendingHoverTimerRef.current !== null) {
        window.clearTimeout(pendingHoverTimerRef.current);
        pendingHoverTimerRef.current = null;
        pendingHoverSlugRef.current = null;
      }
      removeTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      removeTimersRef.current = [];
      setHoverThumbnails([]);
    };
  }, [pathname]);

  useEffect(() => {
    if (!hoverEvent || handledHoverEventIdRef.current === hoverEvent.id) return;
    handledHoverEventIdRef.current = hoverEvent.id;

    if (pendingHoverTimerRef.current !== null) {
      window.clearTimeout(pendingHoverTimerRef.current);
    }
    pendingHoverTimerRef.current = null;
    pendingHoverSlugRef.current = null;

    const thumbnail = thumbnailBySlug.get(hoverEvent.projectSlug);
    if (!thumbnail) return;

    pendingHoverSlugRef.current = hoverEvent.projectSlug;
    pendingHoverTimerRef.current = window.setTimeout(() => {
      pendingHoverTimerRef.current = null;
      pendingHoverSlugRef.current = null;

      const id = thumbnailIdRef.current + 1;
      thumbnailIdRef.current = id;
      const { x, y, size } = getRandomThumbnailPosition();
      const { frameWidth, frameHeight } = getThumbnailFrameSize(
        size,
        thumbnail.aspectRatio,
      );

      setHoverThumbnails((items) => [
        // Replace this project's previous thumbnail, including one still exiting.
        ...items.filter((item) => item.projectSlug !== hoverEvent.projectSlug),
        {
          id,
          projectSlug: hoverEvent.projectSlug,
          src: getHoverThumbnailImageSrc(thumbnail.filename, frameWidth),
          video: thumbnail.video,
          slides: thumbnail.slides?.map((filename) =>
            getHoverThumbnailImageSrc(filename, frameWidth),
          ),
          alt: thumbnail.alt,
          x,
          y,
          size,
          frameWidth,
          frameHeight,
          isLeaving: false,
          isLoaded: false,
        },
      ]);
    }, getThumbnailDelayMs(thumbnailWrapperRef.current));
  }, [hoverEvent, thumbnailBySlug]);

  useEffect(() => {
    if (!leaveEvent || handledLeaveEventIdRef.current === leaveEvent.id) return;
    handledLeaveEventIdRef.current = leaveEvent.id;

    if (
      pendingHoverSlugRef.current === leaveEvent.projectSlug &&
      pendingHoverTimerRef.current !== null
    ) {
      window.clearTimeout(pendingHoverTimerRef.current);
      pendingHoverTimerRef.current = null;
      pendingHoverSlugRef.current = null;
    }

    setHoverThumbnails((items) =>
      items.map((item) =>
        item.projectSlug === leaveEvent.projectSlug && !item.leaveEventId
          ? { ...item, isLeaving: true, leaveEventId: leaveEvent.id }
          : item,
      ),
    );

    const timer = window.setTimeout(() => {
      setHoverThumbnails((items) =>
        items.filter((item) => item.leaveEventId !== leaveEvent.id),
      );
      removeTimersRef.current = removeTimersRef.current.filter(
        (timerId) => timerId !== timer,
      );
    }, getThumbnailLifetimeMs(thumbnailWrapperRef.current));

    removeTimersRef.current.push(timer);
  }, [leaveEvent]);

  const thumbnailLayer = (
    <div
      ref={thumbnailWrapperRef}
      className={styles.thumbnailWrapper}
      aria-hidden="true"
    >
      {hoverThumbnails.map((thumbnail) => {
        const thumbnailStyle: ThumbnailStyle = {
          '--thumbnail-x': `${thumbnail.x}px`,
          '--thumbnail-y': `${thumbnail.y}px`,
          '--thumb-frame-width': `${thumbnail.frameWidth}px`,
          '--thumb-frame-height': `${thumbnail.frameHeight}px`,
        };

        return (
          <div
            key={thumbnail.id}
            className={`${styles.thumbnailItem} ${
              thumbnail.isLeaving ? styles.thumbnailItemLeaving : ''
            }`}
            style={thumbnailStyle}
          >
            <div
              className={`${styles.thumbnailImage} ${
                thumbnail.isLoaded ? styles.thumbnailImageLoaded : ''
              }`}
            >
              <Image
                className="imageItem"
                src={thumbnail.src}
                alt={thumbnail.alt}
                fill
                sizes="(max-width: 770px) calc(100vw - var(--spacing-base) * 2), 23vw"
                loading="eager"
                fetchPriority="high"
                unoptimized
                onLoad={() => {
                  setHoverThumbnails((items) =>
                    items.map((item) =>
                      item.id === thumbnail.id
                        ? { ...item, isLoaded: true }
                        : item,
                    ),
                  );
                }}
              />
              {thumbnail.slides?.length ? (
                <HoverSlides srcs={thumbnail.slides} />
              ) : null}
              {thumbnail.video ? (
                <video
                  className={`${styles.thumbnailVideo} mediaFilter`}
                  src={thumbnail.video}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                />
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );

  return portalTarget ? createPortal(thumbnailLayer, portalTarget) : null;
}
