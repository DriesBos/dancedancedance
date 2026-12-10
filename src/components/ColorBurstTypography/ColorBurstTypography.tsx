'use client';

import { useEffect } from 'react';
import { COLORS, createColorBurst, REPLACEMENTS } from '@/lib/colorBurst/engine';
import { isColorBurstTheme, LIGHT_THEME } from '@/lib/theme';
import { useStore } from '@/store/store';
import {
  observeColorBurstSources,
  splitColorBurst,
  unsplitColorBurst,
} from './splitColorBurst';

// The burst itself lives in lib/colorBurst/engine.ts (the ColorBurst Type
// tool runs it too). This component decides where it runs on the site.
export { COLORS, REPLACEMENTS };
export const ICON_COLORS = ['#85AF00', '#FFCC00', '#FB9CFD', '#A19BFF'] as const;
export const LIGHT_ICON_COLORS = ['#85AF00', '#FB9CFD', '#A19BFF'] as const;

const TIMED_BURST_MIN_MS = 15_000;
const TIMED_BURST_MAX_MS = 30_000;

const ICON_TARGETS = '.icon, .hasExternalIcon svg';
const COLOR_ONLY_TARGETS = `${ICON_TARGETS}, [data-color-burst-shape]`;
const PROJECT_NAV_TARGET = '.column-Icons_NextPrev';
const SURFACE_TARGETS = [
  '.blok-Head',
  '.blok-Footer',
  '.blok-Exp',
  '.blok-Intro',
  '.blok-Filter',
  '.blok-ProjectList .blok-Project',
  '[data-color-burst="true"]',
  '.column-Caption',
  '[data-color-burst-indicators]',
  '.icon',
  '.hasExternalIcon svg',
].join(', ');

const getBurstColor = (target: HTMLElement) => {
  const colors = target.matches(COLOR_ONLY_TARGETS)
    ? document.body.dataset.theme === LIGHT_THEME
      ? LIGHT_ICON_COLORS
      : ICON_COLORS
    : COLORS;

  return colors[Math.floor(Math.random() * colors.length)] ?? colors[0];
};

const ColorBurstTypography = () => {
  const theme = useStore((state) => state.theme);

  useEffect(() => {
    const source = document.querySelector<HTMLElement>('main');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    if (!source || !finePointer.matches || !isColorBurstTheme(theme)) return;

    const engine = createColorBurst({
      colorFor: getBurstColor,
      isColorOnly: (element) => element.matches(COLOR_ONLY_TARGETS),
    });

    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let activeSurface: HTMLElement | null = null;
    let timedBurstTimeout = 0;

    const scheduleTimedBurst = () => {
      timedBurstTimeout = window.setTimeout(
        () => {
          engine.burst(
            [...source.querySelectorAll<HTMLElement>('[data-color-burst-timed]')].flatMap(
              splitColorBurst,
            ),
          );
          scheduleTimedBurst();
        },
        TIMED_BURST_MIN_MS + Math.random() * (TIMED_BURST_MAX_MS - TIMED_BURST_MIN_MS),
      );
    };

    const updateProximity = () => {
      frame = 0;
      const surface = activeSurface;
      const characters = surface
        ? [
            ...(surface.matches(COLOR_ONLY_TARGETS) ? [surface] : []),
            ...surface.querySelectorAll<HTMLElement>(`.cbc, ${COLOR_ONLY_TARGETS}`),
          ]
        : [];

      engine.update(
        characters,
        pointerX,
        pointerY,
        (anchor) => anchor.closest<HTMLElement>('p') ?? surface,
      );
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      const surface =
        event.target instanceof Element
          ? (event.target.closest<HTMLElement>(PROJECT_NAV_TARGET) ??
            event.target.closest<HTMLElement>(SURFACE_TARGETS))
          : null;
      // Characters are split on first use of a surface, not server-rendered.
      if (surface && surface !== activeSurface) splitColorBurst(surface);
      activeSurface = surface;
      if (!frame) frame = window.requestAnimationFrame(updateProximity);
    };

    const handlePointerLeave = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      activeSurface = null;
      engine.restoreAll();
    };

    const stopObservingSources = observeColorBurstSources(source);
    scheduleTimedBurst();

    source.addEventListener('pointermove', handlePointerMove);
    source.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      source.removeEventListener('pointermove', handlePointerMove);
      source.removeEventListener('pointerleave', handlePointerLeave);
      window.clearTimeout(timedBurstTimeout);
      if (frame) window.cancelAnimationFrame(frame);
      engine.destroy();
      stopObservingSources();
      unsplitColorBurst(source);
    };
  }, [theme]);

  return null;
};

export default ColorBurstTypography;
