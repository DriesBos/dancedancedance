'use client';

import { useEffect, useState } from 'react';
import {
  COLORS,
  LIGHT_ICON_COLORS,
  REPLACEMENTS,
} from '@/components/ColorBurstTypography/ColorBurstTypography';
import { LIGHT_THEME } from '@/lib/theme';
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
const NewMarker = ({ className }: { className?: string }) => {
  const [bursts, setBursts] = useState<(Burst | undefined)[]>(() =>
    LETTERS.map(() => undefined),
  );

  useEffect(() => {
    setBursts(LETTERS.map(randomBurst));
    const interval = window.setInterval(() => {
      setBursts((previous) => [randomBurst(), ...previous.slice(0, -1)]);
    }, STEP_MS);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <sup className={className}>
      <span className="visuallyHidden">new</span>
      <span aria-hidden="true">
        {LETTERS.map((letter, index) => {
          const burst = bursts[index];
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
