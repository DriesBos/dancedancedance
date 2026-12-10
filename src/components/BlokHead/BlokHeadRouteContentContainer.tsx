'use client';

import { useStore } from '@/store/store';
import { useToggleFullscreen } from '@/store/useToggleFullscreen';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import BlokHeadRouteContent from './BlokHeadRouteContent';

interface Props {
  projects: Array<{
    slug: string;
    external_link?: { cached_url: string };
  }>;
}

const formatThemeLabel = (theme: string) =>
  theme
    .toUpperCase()
    .split(' ')
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ');

const BlokHeadRouteContentContainer = ({ projects }: Props) => {
  const { theme, cycleTheme } = useStore(
    useShallow((state) => ({
      theme: state.theme,
      cycleTheme: state.cycleTheme,
    })),
  );
  const { fullscreen, toggleFullscreen } = useToggleFullscreen();
  const themeLabel = formatThemeLabel(theme);
  const fullscreenLabel = fullscreen ? 'ON' : 'OFF';
  const [isThemeSpinning, setIsThemeSpinning] = useState(false);
  const [isAboutMixedHovered, setIsAboutMixedHovered] = useState(false);
  const themeSpinTimeoutRef = useRef<number | null>(null);

  const handleCycleTheme = useCallback(() => {
    cycleTheme();

    if (themeSpinTimeoutRef.current !== null) {
      window.clearTimeout(themeSpinTimeoutRef.current);
    }

    setIsThemeSpinning(false);
    requestAnimationFrame(() => {
      setIsThemeSpinning(true);
    });

    themeSpinTimeoutRef.current = window.setTimeout(() => {
      setIsThemeSpinning(false);
      themeSpinTimeoutRef.current = null;
    }, 700);
  }, [cycleTheme]);

  useEffect(() => {
    return () => {
      if (themeSpinTimeoutRef.current !== null) {
        window.clearTimeout(themeSpinTimeoutRef.current);
      }
    };
  }, []);

  return (
    <BlokHeadRouteContent
      projects={projects}
      themeLabel={themeLabel}
      fullscreen={fullscreen}
      fullscreenLabel={fullscreenLabel}
      isThemeSpinning={isThemeSpinning}
      isAboutMixedHovered={isAboutMixedHovered}
      onAboutMixedHoverChange={setIsAboutMixedHovered}
      onCycleTheme={handleCycleTheme}
      onToggleFullscreen={toggleFullscreen}
    />
  );
};

export default BlokHeadRouteContentContainer;
