import { createHash, createHmac, randomBytes } from 'node:crypto';
import { isCalendarBusy } from './calendar';
import { isWithinHours, type ChatMessage } from './config';
import { getChatStorage } from './store';
import {
  callTelegram,
  getTelegramConfig,
  sendToDries,
  type TelegramUpdate,
} from './telegram';

const DAY_MS = 86_400_000;
const RETENTION_MS = 30 * DAY_MS;
const MAX_PER_MINUTE = 6;
const MAX_PER_DAY = 40;
const MAX_PER_DAY_ALL_VISITORS = 300;

const ID_PATTERN = /^[a-f0-9]{32}$/;

/** `<time>` from the last part of a `…/<time>-<suffix>` key. */
const timeOf = (key: string) =>
  Number(key.slice(key.lastIndexOf('/') + 1).split('-', 1)[0]);

const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The id is the only key to a conversation, so Telegram gets a short hash. */
const visitorName = (id: string) =>
  `Visitor ${createHash('sha256').update(id).digest('hex').slice(0, 4).toUpperCase()}`;

export const isConversationId = (id: unknown): id is string =>
  typeof id === 'string' && ID_PATTERN.test(id);

/** Returns null when the visitor already has all `known` messages. */
export const readConversation = async (id: string, known = 0) => {
  const storage = getChatStorage();
  const keys = await storage.list(`chat/${id}/`);
  if (keys.length > 0 && keys.length === known) return null;
  const messages = await Promise.all(keys.map((key) => storage.get(key)));
  return messages.filter(Boolean) as ChatMessage[];
};

/** Counts one message for this address. False when a limit is reached. */
export const takeRateLimit = async (ip: string) => {
  const storage = getChatStorage();
  const now = Date.now();
  const prefix = `rate/${dayOf(now)}/`;
  const hash = createHmac('sha256', getTelegramConfig()?.token ?? '')
    .update(ip)
    .digest('hex')
    .slice(0, 24);

  const today = await storage.list(prefix);
  const mine = today.filter((key) => key.startsWith(`${prefix}${hash}/`));
  const lastMinute = mine.filter((key) => timeOf(key) > now - 60_000);
  if (
    today.length >= MAX_PER_DAY_ALL_VISITORS ||
    mine.length >= MAX_PER_DAY ||
    lastMinute.length >= MAX_PER_MINUTE
  ) {
    return false;
  }

  await storage.set(`${prefix}${hash}/${now}-${randomBytes(3).toString('hex')}`, 1);
  return true;
};

export const addVisitorMessage = async ({
  id,
  text,
  contact,
  page,
}: {
  id?: string;
  text: string;
  contact: string;
  page: string;
}) => {
  const storage = getChatStorage();
  const isKnown = id ? (await storage.list(`chat/${id}/`)).length > 0 : false;
  const conversation = id && isKnown ? id : randomBytes(16).toString('hex');

  const details = [page && `on ${page}`, contact && `contact: ${contact}`].filter(Boolean);
  const header = `${visitorName(conversation)}${isKnown ? '' : ' (new)'}${
    details.length > 0 ? `, ${details.join(', ')}` : ''
  }`;
  const sent = await sendToDries(`${header}\n\n${text}`);

  const at = Date.now();
  const message: ChatMessage = { id: `v${sent.message_id}`, from: 'visitor', text, at };
  await Promise.all([
    storage.set(`link/${sent.message_id}`, { conversation, at }),
    storage.set(`chat/${conversation}/${at}-${message.id}`, message),
  ]);
  return { id: conversation, message };
};

/**
 * Drops messages older than 30 days and old rate limit entries. Does the work
 * at most once a day, so it is cheap to call often.
 */
export const removeExpired = async () => {
  const storage = getChatStorage();
  const now = Date.now();
  const last = (await storage.get('cleanup')) as { at: number } | null;
  if (last && last.at > now - DAY_MS) return;
  await storage.set('cleanup', { at: now });

  const [chats, links, rates] = await Promise.all([
    storage.list('chat/'),
    storage.list('link/'),
    storage.list('rate/'),
  ]);
  const expired = [
    ...chats.filter((key) => timeOf(key) < now - RETENTION_MS),
    ...rates.filter((key) => timeOf(key) < now - 2 * DAY_MS),
  ];
  for (const key of links) {
    const link = (await storage.get(key)) as { at: number } | null;
    if (link && link.at < now - RETENTION_MS) expired.push(key);
  }
  await Promise.all(expired.map((key) => storage.remove(key)));
};

export const isAvailable = async () => {
  const override = (await getChatStorage().get('availability')) as
    | { available: boolean }
    | null;
  if (override) return override.available;
  return isWithinHours(new Date()) && !(await isCalendarBusy());
};

const HELP =
  'Messages from your site arrive here. Use Telegram’s Reply on a message to answer that visitor.\n\n/online shows you as available\n/away shows you as away\n/auto follows your hours and calendar\n/status shows what the site says now';

const runCommand = async (command: string) => {
  const storage = getChatStorage();
  switch (command) {
    case '/online':
      await storage.set('availability', { available: true });
      return 'You now show as available, until you send /away or /auto. The site follows within a minute or two.';
    case '/away':
      await storage.set('availability', { available: false });
      return 'You now show as away, until you send /online or /auto. The site follows within a minute or two.';
    case '/auto':
      await storage.remove('availability');
      return `Following your hours and calendar again. Right now that is: ${(await isAvailable()) ? 'available' : 'away'}.`;
    case '/status':
      return `The site shows you as ${(await isAvailable()) ? 'available' : 'away'}.`;
    default:
      return HELP;
  }
};

/** Handles one message Dries sent to the bot. Safe to run twice (retries). */
export const handleTelegramUpdate = async ({ message }: TelegramUpdate) => {
  // Anyone can find the bot; only Dries's own chat may answer visitors.
  if (!message || String(message.chat.id) !== getTelegramConfig()?.chatId) return;

  const text = message.text?.trim();
  if (text?.startsWith('/')) {
    await sendToDries(await runCommand(text.toLowerCase().replace(/[\s@].*$/s, '')));
    return;
  }

  const storage = getChatStorage();
  const repliedTo = message.reply_to_message?.message_id;
  const link = repliedTo
    ? ((await storage.get(`link/${repliedTo}`)) as { conversation: string } | null)
    : null;
  if (!link) {
    await sendToDries(
      'Not sent: use Telegram’s Reply on a visitor’s message, so I know who it is for.',
      message.message_id,
    );
    return;
  }
  if (!text) {
    await sendToDries('Not sent: the site chat only shows text.', message.message_id);
    return;
  }

  // Telegram dates are whole seconds; +999 keeps a quick reply after its question.
  const at = message.date * 1000 + 999;
  const reply: ChatMessage = { id: `d${message.message_id}`, from: 'dries', text, at };
  await storage.set(`chat/${link.conversation}/${at}-${reply.id}`, reply);
};

// Telegram can't reach localhost, so `next dev` fetches replies itself. This
// stops working once the webhook is set: then replies only reach production.
const dev = globalThis as typeof globalThis & {
  __chatPoll?: Promise<void>;
  __chatOffset?: number;
};

export const pullUpdatesInDevelopment = async () => {
  if (process.env.NODE_ENV !== 'development') return;
  dev.__chatPoll ??= (async () => {
    const updates = await callTelegram<TelegramUpdate[]>('getUpdates', {
      offset: dev.__chatOffset ?? 0,
      allowed_updates: ['message'],
    });
    for (const update of updates) {
      dev.__chatOffset = update.update_id + 1;
      await handleTelegramUpdate(update);
    }
  })()
    .catch((error: Error) => console.warn(`[chat] ${error.message}`))
    .finally(() => {
      dev.__chatPoll = undefined;
    });
  await dev.__chatPoll;
};
