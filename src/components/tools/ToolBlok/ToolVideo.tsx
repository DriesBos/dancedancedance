'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A tool's looping preview on /tools. It plays only while on screen, so a
 * page with many tools only decodes the ones in view. The poster and video
 * load when the blok comes near the viewport, or right away with `eager`.
 */
export default function ToolVideo({
  src,
  smallSrc,
  poster,
  width,
  height,
  label,
  className,
  eager = false,
}: {
  src: string;
  /** Smaller file for phones; the same as `src` when there is none. */
  smallSrc: string;
  poster: string;
  width: number;
  height: number;
  label: string;
  className?: string;
  eager?: boolean;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [isNear, setIsNear] = useState(eager);

  useEffect(() => {
    const video = ref.current;
    if (!video || isNear) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setIsNear(true);
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [isNear]);

  useEffect(() => {
    const video = ref.current;
    if (!video || !isNear) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void video.play().catch(() => {});
      else video.pause();
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, [isNear]);

  return (
    <video
      ref={ref}
      poster={isNear ? poster : undefined}
      width={width}
      height={height}
      aria-label={label}
      muted
      loop
      playsInline
      preload="metadata"
      className={className}
      style={{ width: '100%', height: 'auto', display: 'block', aspectRatio: `${width} / ${height}` }}
    >
      {isNear && (
        <>
          {smallSrc !== src && (
            <source src={smallSrc} type="video/mp4" media="(max-width: 770px)" />
          )}
          <source src={src} type="video/mp4" />
        </>
      )}
    </video>
  );
}
