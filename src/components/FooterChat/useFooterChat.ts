'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, ChatStatus } from '@/lib/chat/config';

const ID_KEY = 'footerChatId';
const SEEN_KEY = 'footerChatSeen';

const POLL_OPEN_MS = 5_000;
const POLL_CLOSED_MS = 30_000;
const STATUS_MS = 120_000;
// Polling stops this long after the last activity; coming back to the tab
// checks again.
const QUIET_MS = 15 * 60_000;

// localStorage throws when the browser blocks site data; the chat then simply
// forgets the conversation on reload.
const readItem = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeItem = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // See above.
  }
};

const countReplies = (messages: ChatMessage[]) =>
  messages.filter((message) => message.from === 'dries').length;

export type SendResult = 'sent' | 'limited' | 'failed';

export const useFooterChat = (isOpen: boolean) => {
  const [status, setStatus] = useState<ChatStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [seenReplies, setSeenReplies] = useState(0);
  const idRef = useRef<string | null>(null);
  const knownRef = useRef(0);
  const lastActivityRef = useRef(0);

  const showMessages = useCallback((next: ChatMessage[]) => {
    knownRef.current = next.length;
    lastActivityRef.current = Date.now();
    setMessages(next);
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/chat/status');
      if (response.ok) setStatus((await response.json()) as ChatStatus);
    } catch {
      // Keep the last known status.
    }
  }, []);

  const loadMessages = useCallback(async () => {
    const id = idRef.current;
    if (!id) return;
    try {
      const response = await fetch('/api/chat', {
        headers: { 'x-chat-id': id, 'x-chat-known': String(knownRef.current) },
      });
      if (!response.ok) return;
      const data = (await response.json()) as { messages: ChatMessage[] | null };
      if (!data.messages) return;
      if (data.messages.length === 0) {
        // Expired after 30 days: start fresh.
        idRef.current = null;
        writeItem(ID_KEY, null);
        writeItem(SEEN_KEY, null);
        setSeenReplies(0);
      }
      showMessages(data.messages);
    } catch {
      // Offline: the next poll tries again.
    }
  }, [showMessages]);

  useEffect(() => {
    idRef.current = readItem(ID_KEY);
    const refresh = () => {
      if (document.hidden) return;
      setSeenReplies(Number(readItem(SEEN_KEY)) || 0);
      lastActivityRef.current = Date.now();
      void loadStatus();
      void loadMessages();
    };
    const first = window.setTimeout(refresh, 0);
    const interval = window.setInterval(() => {
      if (!document.hidden) void loadStatus();
    }, STATUS_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [loadMessages, loadStatus]);

  useEffect(() => {
    const interval = window.setInterval(
      () => {
        if (document.hidden || Date.now() - lastActivityRef.current > QUIET_MS) return;
        void loadMessages();
      },
      isOpen ? POLL_OPEN_MS : POLL_CLOSED_MS,
    );
    return () => window.clearInterval(interval);
  }, [isOpen, loadMessages]);

  const replies = countReplies(messages);
  useEffect(() => {
    if (isOpen && replies > 0) writeItem(SEEN_KEY, String(replies));
  }, [isOpen, replies]);

  const markSeen = useCallback(() => setSeenReplies(replies), [replies]);

  const send = useCallback(
    async (text: string, contact: string, company: string): Promise<SendResult> => {
      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: idRef.current,
            text,
            contact,
            company,
            page: window.location.pathname,
          }),
        });
        if (response.status === 429) return 'limited';
        if (!response.ok) return 'failed';
        const data = (await response.json()) as { id: string; message: ChatMessage };
        const isSame = idRef.current === data.id;
        idRef.current = data.id;
        writeItem(ID_KEY, data.id);
        setMessages((current) => {
          const next = isSame ? current : [];
          return next.some((message) => message.id === data.message.id)
            ? next
            : [...next, data.message];
        });
        // Force the next poll to fetch everything, in case a reply crossed.
        knownRef.current = 0;
        lastActivityRef.current = Date.now();
        return 'sent';
      } catch {
        return 'failed';
      }
    },
    [],
  );

  return {
    status,
    messages,
    unread: isOpen ? 0 : Math.max(0, replies - seenReplies),
    markSeen,
    send,
  };
};
