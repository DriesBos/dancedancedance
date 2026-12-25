'use client';

import { useEffect, useRef, useState } from 'react';
import {
  COLORS,
  LIGHT_ICON_COLORS,
  REPLACEMENTS,
} from '@/components/ColorBurstTypography/ColorBurstTypography';
import { isColorBurstTheme, LIGHT_THEME } from '@/lib/theme';
import { useStore } from '@/store/store';
import styles from './NewMarker.module.sass';

const LETTERS = Array.from('NEW');
const STEP_MS = 180;
// Same odds as a cursor burst in ColorBurstTypography.
const REPLACEMENT_CHANCE = 0.5;
const BORDER_CHANCE = 0.1;

type Burst = { color: string; replace: boolean; border: boolean };

// Same palettes as the color burst: yellow and orange read badly on light.
const randomBurst = (): Burst => {
  const colors =
    document.body.dataset.theme === LIGHT_THEME ? LIGHT_ICON_COLORS : COLORS;
  return {
    color: colors[Math.floor(Math.random() * colors.length)] ?? colors[0],
    replace: Math.random() < REPLACEMENT_CHANCE,
    border: Math.random() < BORDER_CHANCE,
  };
};

// "NEW" footnote marker that keeps running the cursor's type burst: random
// burst colors, letters swapped for their number forms (E → 3) and the odd
// outlined letter. Each new burst enters on the left and moves right.
// Night has no color burst: there it's a plain "NEW" in the muted red.
const NewMarker = ({ className }: { className?: string }) => {
  const isBursting = useStore((state) => isColorBurstTheme(state.theme));
  const [bursts, setBursts] = useState<(Burst | undefined)[]>(() =>
    LETTERS.map(() => undefined),
  );

  const markerRef = useRef<HTMLElement | null>(null);

  // Only tick while the marker is on screen and the tab is visible: each
  // step is a React re-render every 180ms.
  useEffect(() => {
    if (!isBursting) return;

    setBursts(LETTERS.map(randomBurst));

    let interval: number | null = null;
    let onScreen = typeof IntersectionObserver !== 'function';

    const sync = () => {
      const shouldRun = onScreen && !document.hidden;
      if (shouldRun && interval === null) {
        interval = window.setInterval(() => {
          setBursts((previous) => [randomBurst(), ...previous.slice(0, -1)]);
        }, STEP_MS);
      } else if (!shouldRun && interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    };

    const marker = markerRef.current;
    const observer =
      marker && typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(([entry]) => {
            onScreen = entry?.isIntersecting ?? false;
            sync();
          })
        : null;
    if (marker) observer?.observe(marker);
    document.addEventListener('visibilitychange', sync);
    sync();

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      if (interval !== null) window.clearInterval(interval);
    };
  }, [isBursting]);

  return (
    <sup ref={markerRef} className={className}>
      <span className="visuallyHidden">new</span>
      <span aria-hidden="true">
        {LETTERS.map((letter, index) => {
          const burst = isBursting ? bursts[index] : undefined;
          const replacement = REPLACEMENTS[letter];
          return (
            <span
              key={letter}
              className={styles.letter}
              data-border={burst?.border ? 'true' : undefined}
              style={{ color: burst?.color }}
            >
              {burst?.replace && replacement ? replacement : letter}
            </span>
          );
        })}
      </span>
    </sup>
  );
};

export default NewMarker;
