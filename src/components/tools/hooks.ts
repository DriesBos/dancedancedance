'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const noopSubscribe = () => () => {};

/**
 * False during server render and hydration, true after. Use it for values
 * only the browser has (localStorage, document.body) instead of setting
 * state in a mount effect.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** A keydown listener on window that always calls the latest handler. */
export function useKeydown(handler: (event: KeyboardEvent) => void) {
  const savedHandler = useRef(handler);

  useEffect(() => {
    savedHandler.current = handler;
  }, [handler]);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => savedHandler.current(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}

/**
 * The tools' mobile breakpoint, as in their Sass: at this width and below the
 * settings panel lies over the whole stage instead of next to it.
 */
const NARROW_QUERY = '(max-width: 770px)';

/**
 * Open state for a tool's <ToolPanel>: open on wide screens, closed on narrow
 * ones so the stage shows first. Browser only, like the tools that use it.
 */
export function usePanelOpen() {
  return useState(() => !window.matchMedia(NARROW_QUERY).matches);
}
