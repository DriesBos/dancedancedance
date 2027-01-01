'use client';

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import IconClose from '@/components/Icons/IconClose';
import {
  MAX_CONTACT_LENGTH,
  MAX_MESSAGE_LENGTH,
  type ChatMessage,
} from '@/lib/chat/config';
import { vibrate } from '@/lib/vibration';
import type { SendResult } from './useFooterChat';
import styles from './FooterChat.module.sass';

interface ChatPanelProps {
  isAvailable: boolean;
  messages: ChatMessage[];
  onSend: (text: string, contact: string, company: string) => Promise<SendResult>;
  onClose: () => void;
}

const ERRORS = {
  limited: 'That’s a lot of messages. Try again in a bit.',
  failed: 'Not sent. Try again, or mail hello@driesbos.com.',
};

export default function ChatPanel({
  isAvailable,
  messages,
  onSend,
  onClose,
}: ChatPanelProps) {
  const [text, setText] = useState('');
  const [contact, setContact] = useState('');
  const [company, setCompany] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hasMessages = messages.length > 0;

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  // The site listens on window for Escape (go home) and the arrows (next
  // project). While the chat is open, Escape closes it instead, and keys typed
  // in the panel stay in the panel.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (event.target instanceof Node && panelRef.current?.contains(event.target)) {
        event.stopPropagation();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Phones: the keyboard covers the page (interactiveWidget in layout.tsx), so
  // lift the panel above it.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;
      panelRef.current?.style.setProperty('--chat-keyboard', `${Math.max(0, covered)}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages]);

  const submit = async () => {
    const message = text.trim();
    if (!message || isSending) return;
    setIsSending(true);
    setError('');
    const result = await onSend(message, contact.trim(), company);
    setIsSending(false);
    if (result === 'sent') {
      vibrate();
      setText('');
    } else {
      setError(ERRORS[result]);
    }
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  // Enter sends, Shift+Enter adds a line.
  const handleTextKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void submit();
  };

  return (
    <div ref={panelRef} role="dialog" aria-label="Chat with Dries" className={styles.panel}>
      <div className={styles.head}>
        <p className={styles.status} data-available={isAvailable}>
          {isAvailable ? 'Chat available' : 'Chat offline'}
          <span
            className={`${styles.dot} ${styles.cornerDot}`}
            data-available={isAvailable}
            aria-hidden="true"
          />
        </p>
        <button
          type="button"
          className={`icon cursorMagnetic ${styles.close}`}
          onClick={onClose}
          aria-label="Close chat"
        >
          <IconClose />
        </button>
      </div>
      <div ref={logRef} className={styles.log} role="log" aria-live="polite">
        <p className={styles.message} data-from="dries">
          Let’s chat! If I’m not available, please leave your mail or other contact details.
        </p>
        {messages.map((message) => (
          <p key={message.id} className={styles.message} data-from={message.from}>
            <span className="visuallyHidden">
              {message.from === 'dries' ? 'Dries: ' : 'You: '}
            </span>
            {message.text}
          </p>
        ))}
      </div>
      <form className={styles.form} onSubmit={handleSubmit}>
        {!hasMessages && (
          <input
            type="text"
            className={styles.field}
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            placeholder="Mail or other contact (optional)"
            aria-label="Mail or other contact, optional"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={MAX_CONTACT_LENGTH}
          />
        )}
        <input
          type="text"
          name="company"
          value={company}
          onChange={(event) => setCompany(event.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className={styles.trap}
        />
        <div className={styles.compose}>
          <textarea
            ref={inputRef}
            className={styles.field}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleTextKeyDown}
            placeholder="Your message"
            aria-label="Your message"
            rows={1}
            maxLength={MAX_MESSAGE_LENGTH}
            enterKeyHint="send"
          />
          <button
            type="submit"
            className={`cursorInteract ${styles.send}`}
            disabled={isSending || !text.trim()}
          >
            {isSending ? 'Sending' : 'Send'}
          </button>
        </div>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
