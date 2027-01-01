import { createHmac } from 'node:crypto';

// Server only. TELEGRAM_BOT_TOKEN is a secret: it is part of every API URL, so
// never log a URL or a raw fetch error from here.

export type TelegramUpdate = {
  update_id: number;
  message?: {
    message_id: number;
    date: number;
    text?: string;
    chat: { id: number };
    reply_to_message?: { message_id: number };
  };
};

export const getTelegramConfig = () => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  return token && chatId ? { token, chatId } : null;
};

// Telegram sends this back with each webhook call. Derived from the token, so
// it needs no variable of its own. Keep in sync with scripts/telegram-setup.mjs.
export const getWebhookSecret = (token: string) =>
  createHmac('sha256', token).update('footer-chat-webhook').digest('hex');

export const callTelegram = async <T>(
  method: string,
  body: Record<string, unknown>,
): Promise<T> => {
  const config = getTelegramConfig();
  if (!config) throw new Error('Telegram is not configured');

  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${config.token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error(`Telegram ${method} could not be reached`);
  }
  if (!response.ok) throw new Error(`Telegram ${method} failed: ${response.status}`);
  return ((await response.json()) as { result: T }).result;
};

export const sendToDries = (text: string, replyTo?: number) =>
  callTelegram<{ message_id: number }>('sendMessage', {
    chat_id: getTelegramConfig()?.chatId,
    text,
    link_preview_options: { is_disabled: true },
    ...(replyTo
      ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } }
      : {}),
  });
