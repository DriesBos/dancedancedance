'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ColorBurstText from '@/components/ColorBurstTypography/ColorBurstText';
import ChatPanel from './ChatPanel';
import { useFooterChat } from './useFooterChat';
import styles from './FooterChat.module.sass';

/**
 * Footer line that shows whether Dries is available and opens a chat. Messages
 * go to Dries's Telegram; replies come back here (src/lib/chat). Renders
 * nothing until the status is known, or when the chat isn't configured.
 */
export default function FooterChat() {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { status, messages, unread, markSeen, send } = useFooterChat(isOpen);
  const isEnabled = status?.enabled ?? false;
  const isAvailable = status?.available ?? false;
  const label = isAvailable ? 'Chat available' : 'Chat offline';

  const close = useCallback(() => {
    markSeen();
    setIsOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, [markSeen]);

  // "/" opens the chat from anywhere, except while typing.
  useEffect(() => {
    if (!isEnabled || isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.defaultPrevented) return;
      const { target } = event;
      if (
        target instanceof HTMLElement &&
        (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      setIsOpen(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEnabled, isOpen]);

  if (!isEnabled) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`cursorMessage linkAnimation ${styles.trigger}`}
        data-cursor-message={
          isAvailable ? 'Press [/] to chat' : 'Press [/] to leave a message'
        }
        aria-label={unread ? `${label}, ${unread} new` : label}
        data-available={isAvailable}
        aria-expanded={isOpen}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
      >
        {/* Keyed: the burst effect rewrites this text in the DOM, so a new label
            needs a new element. */}
        <ColorBurstText key={label}>{label}</ColorBurstText>
        {/* Same spot as the external link icon; new replies show as a count. */}
        {unread > 0 ? (
          <span className={styles.unread} aria-hidden="true">
            {unread}
          </span>
        ) : (
          <span
            className={`${styles.dot} ${styles.cornerDot}`}
            data-available={isAvailable}
            aria-hidden="true"
          />
        )}
      </button>
      {isOpen &&
        createPortal(
          <ChatPanel
            isAvailable={isAvailable}
            messages={messages}
            onSend={send}
            onClose={close}
          />,
          document.body,
        )}
    </>
  );
}
