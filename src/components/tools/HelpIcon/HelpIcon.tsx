'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './HelpIcon.module.sass';

type Place = { left: number; top?: number; bottom?: number };

const CARD_WIDTH = 240;
const EDGE = 8;

/**
 * A small question mark after a label, for touch screens: a press opens a
 * helper card next to it; a press anywhere else, Escape or scrolling closes
 * it. With a mouse, tools use <HintCard> instead, so this is hidden on
 * devices with a fine pointer. Never put it inside a <label>.
 */
export default function HelpIcon({ label, text }: { label: string; text: string }) {
  const [place, setPlace] = useState<Place | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const open = place !== null;

  useEffect(() => {
    if (!open) return;
    const close = () => setPlace(null);
    const onDown = (event: PointerEvent) => {
      if (event.target instanceof Node && buttonRef.current?.contains(event.target)) return;
      close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // Handled: the page's Escape (back to /tools) waits for the next one.
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, { capture: true, passive: true });
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, { capture: true });
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const toggle = () => {
    if (open) {
      setPlace(null);
      return;
    }
    const box = buttonRef.current?.getBoundingClientRect();
    if (!box) return;
    const left = Math.max(EDGE, Math.min(box.left, window.innerWidth - CARD_WIDTH - EDGE));
    // Below the mark, or above it in the lower part of the screen.
    setPlace(
      box.bottom > window.innerHeight * 0.7
        ? { left, bottom: window.innerHeight - box.top + 4 }
        : { left, top: box.bottom + 4 },
    );
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={toggle}
        className={styles.button}
        data-open={open ? 'true' : 'false'}
      >
        <span aria-hidden="true">?</span>
      </button>
      {place
        ? createPortal(
            <div role="tooltip" style={place} className={styles.card}>
              {text}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
