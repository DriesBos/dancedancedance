'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './HintCard.module.sass';

/**
 * The helper card for a tool: follows the cursor over anything with
 * `data-hint` after a short pause, and sits next to a control that has
 * keyboard focus (`data-hint` or `data-focus-hint`). Hides on press, so it
 * never covers a drag. Mount it once per tool, after hydration. It renders
 * on <body>: the blok's perspective and entrance transform would otherwise
 * become the containing block of a fixed element.
 */
export default function HintCard() {
  const [text, setText] = useState('');
  const cardRef = useRef<HTMLDivElement | null>(null);
  const pointRef = useRef({ x: 0, y: 0 });

  const place = () => {
    const card = cardRef.current;
    if (!card) return;
    const { x, y } = pointRef.current;
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    let left = x + 20;
    let top = y + 24;
    if (left + width > window.innerWidth - 8) left = x - 20 - width;
    if (top + height > window.innerHeight - 8) top = y - 20 - height;
    card.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
  };

  // The card's size changes with its text, so place it again before paint.
  useLayoutEffect(place, [text]);

  useEffect(() => {
    let timer = 0;
    let current: Element | null = null;
    // The element pressed last: its hint stays away until the pointer leaves it.
    let muted: Element | null = null;
    let pressed = false;

    const hide = () => {
      window.clearTimeout(timer);
      current = null;
      setText('');
    };
    const onMove = (event: PointerEvent) => {
      pointRef.current = { x: event.clientX, y: event.clientY };
      if (pressed) return;
      const target =
        event.target instanceof Element ? event.target.closest('[data-hint]') : null;
      if (target !== muted) muted = null;
      if (target !== current) {
        hide();
        current = target;
        const hint = target?.getAttribute('data-hint');
        if (hint && target !== muted) timer = window.setTimeout(() => setText(hint), 300);
      }
      place();
    };
    const onDown = () => {
      pressed = true;
      muted = current;
      hide();
    };
    const onUp = () => {
      pressed = false;
    };
    const onFocus = (event: FocusEvent) => {
      const element = event.target;
      if (!(element instanceof Element) || !element.matches(':focus-visible')) return;
      const target = element.closest('[data-hint], [data-focus-hint]');
      const hint =
        target?.getAttribute('data-hint') ?? target?.getAttribute('data-focus-hint');
      if (!target || !hint) return;
      const box = element.getBoundingClientRect();
      pointRef.current = { x: box.left - 20, y: box.bottom - 18 };
      window.clearTimeout(timer);
      current = target;
      setText(hint);
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', hide);
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', hide);
      window.removeEventListener('scroll', hide);
    };
  }, []);

  return createPortal(
    <div
      ref={cardRef}
      role="tooltip"
      className={styles.card}
      data-visible={text ? 'true' : 'false'}
    >
      {text}
    </div>,
    document.body,
  );
}
