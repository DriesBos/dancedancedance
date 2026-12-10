'use client';

import MuxPlayerReact from '@mux/mux-player-react/lazy';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MuxPlayerRefAttributes } from '@mux/mux-player-react';
import '@/assets/styles/mux-player.css';

interface MuxPlayerProps {
  playbackId: string;
  poster?: string;
  loop?: boolean;
  pause?: number;
  aspectRatio?: string;
  className?: string;
}

export default function MuxPlayer({
  playbackId,
  poster,
  loop = false,
  aspectRatio,
  className,
}: MuxPlayerProps) {
  const playerRef = useRef<MuxPlayerRefAttributes | null>(null);
  // The lazy wrapper only mounts the real player once it nears the viewport,
  // so track it in state to run effects when it actually appears.
  const [player, setPlayer] = useState<MuxPlayerRefAttributes | null>(null);
  const handlePlayerRef = useCallback((node: MuxPlayerRefAttributes | null) => {
    playerRef.current = node;
    setPlayer(node);
  }, []);
  const [detectedAspectRatio, setDetectedAspectRatio] = useState<string>();

  useEffect(() => {
    if (aspectRatio) return;
    const player = playerRef.current;
    if (!player) return;

    const detectAspectRatio = () => {
      const video =
        player.media instanceof HTMLVideoElement
          ? player.media
          : player.querySelector('video');

      if (video?.videoWidth && video.videoHeight) {
        setDetectedAspectRatio(`${video.videoWidth} / ${video.videoHeight}`);
      }
    };

    detectAspectRatio();
    player.addEventListener('loadedmetadata', detectAspectRatio);
    return () => player.removeEventListener('loadedmetadata', detectAspectRatio);
  }, [aspectRatio, playbackId]);

  // Autoplaying videos keep decoding after they scroll away. Pause them while
  // off-screen and resume on return, so only visible videos cost anything.
  useEffect(() => {
    if (!player || typeof IntersectionObserver !== 'function') return;

    let pausedByScroll = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (!entry.isIntersecting) {
          if (!player.paused) {
            pausedByScroll = true;
            player.pause();
          }
          return;
        }
        if (pausedByScroll && !player.ended) {
          pausedByScroll = false;
          player.play()?.catch(() => {});
        }
      },
      // Resume a little before the video scrolls into view.
      { rootMargin: '200px 0px' },
    );
    observer.observe(player);

    return () => observer.disconnect();
  }, [player]);

  return (
    <MuxPlayerReact
      ref={handlePlayerRef}
      playbackId={playbackId}
      poster={poster}
      placeholder={
        // Full-size JPEG was ~90 KB; a 640 px WebP is a fraction of that.
        poster || `https://image.mux.com/${playbackId}/thumbnail.webp?time=0&width=640`
      }
      loop={loop}
      muted
      autoPlay
      playsInline
      preload="metadata"
      loading="viewport"
      streamType="on-demand"
      nohotkeys
      className={className}
      {...{ controls: false }}
      style={{
        width: '100%',
        aspectRatio: aspectRatio || detectedAspectRatio || '16 / 9',
      }}
    />
  );
}
