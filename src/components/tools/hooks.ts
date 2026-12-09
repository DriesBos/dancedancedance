'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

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
