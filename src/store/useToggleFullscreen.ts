'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '@/store/store';

/**
 * The site's fullscreen layout (the store's `fullscreen`) and a toggle for it.
 * The toggle scrolls to the top first and switches once there, so the layout
 * change doesn't jump. Used by the header icon and the tool panel's icon.
 */
export function useToggleFullscreen() {
  const { fullscreen, setFullscreen } = useStore(
    useShallow((state) => ({
      fullscreen: state.fullscreen,
      setFullscreen: state.setFullscreen,
    })),
  );
  const rafRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const cancel = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    const applyNextMode = () => {
      setFullscreen(!fullscreen);
    };

    cancel();

    if (window.scrollY <= 1) {
      applyNextMode();
      return;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });

    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      cancel();
      applyNextMode();
    };

    const checkTop = () => {
      if (window.scrollY <= 1) {
        settle();
        return;
      }
      rafRef.current = window.requestAnimationFrame(checkTop);
    };

    rafRef.current = window.requestAnimationFrame(checkTop);
    timeoutRef.current = window.setTimeout(settle, 1200);
  }, [cancel, fullscreen, setFullscreen]);

  useEffect(() => cancel, [cancel]);

  return { fullscreen, toggleFullscreen };
}
