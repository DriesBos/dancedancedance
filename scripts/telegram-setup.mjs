// Connects the footer chat to its Telegram bot.
//
//   node scripts/telegram-setup.mjs
//     After you pressed Start in the bot: saves your chat id to .env.local.
//   node scripts/telegram-setup.mjs --webhook https://www.driesbos.com
//     Sends replies to the live site. Local dev then no longer receives them.
//   node scripts/telegram-setup.mjs --remove-webhook
//     Gives replies back to local dev.
import { createHmac } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const ENV_FILE = new URL('../.env.local', import.meta.url);
const env = readFileSync(ENV_FILE, 'utf8');
const read = (name) =>
  env.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1].trim().replace(/^(['"])(.*)\1$/, '$2');

const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const token = read('TELEGRAM_BOT_TOKEN');
if (!token) stop('Add TELEGRAM_BOT_TOKEN to .env.local first (from BotFather).');

const call = async (method, body = {}) => {
  // Errors are rewritten: the URL holds the token.
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => stop('Could not reach Telegram.'));
  const data = await response.json();
  if (!data.ok) stop(`Telegram ${method}: ${data.description}`);
  return data.result;
};

const bot = await call('getMe');
const [flag, url] = process.argv.slice(2);

if (flag === '--webhook') {
  if (!url?.startsWith('https://')) stop('Give the site address, such as https://www.driesbos.com');
  await call('setWebhook', {
    url: `${url.replace(/\/$/, '')}/api/chat/telegram`,
    allowed_updates: ['message'],
    // Same derivation as getWebhookSecret in src/lib/chat/telegram.ts.
    secret_token: createHmac('sha256', token).update('footer-chat-webhook').digest('hex'),
  });
  console.log(`@${bot.username} now sends replies to ${url}.`);
} else if (flag === '--remove-webhook') {
  await call('deleteWebhook');
  console.log(`Webhook removed. Replies to @${bot.username} go to local dev again.`);
} else if (flag) {
  stop(`Unknown option: ${flag}`);
} else {
  const starts = (await call('getUpdates', { allowed_updates: ['message'] }))
    .map((update) => update.message)
    .filter((message) => message?.chat.type === 'private' && message.text?.startsWith('/start'));
  const chats = new Map(starts.map(({ chat }) => [chat.id, chat]));
  if (chats.size === 0) stop(`Open https://t.me/${bot.username}, press Start, then run this again.`);
  if (chats.size > 1) {
    stop(
      `Several people pressed Start. Put your own id in TELEGRAM_CHAT_ID:\n${[...chats.values()]
        .map((chat) => `  ${chat.id}  ${chat.first_name ?? ''} ${chat.username ? `@${chat.username}` : ''}`)
        .join('\n')}`,
    );
  }

  const [chat] = chats.values();
  const line = `TELEGRAM_CHAT_ID=${chat.id}`;
  writeFileSync(
    ENV_FILE,
    /^TELEGRAM_CHAT_ID=.*$/m.test(env)
      ? env.replace(/^TELEGRAM_CHAT_ID=.*$/m, line)
      : `${env.trimEnd()}\n${line}\n`,
  );
  await call('setMyCommands', {
    commands: [
      { command: 'online', description: 'Show as available' },
      { command: 'away', description: 'Show as away' },
      { command: 'auto', description: 'Follow my hours and calendar' },
      { command: 'status', description: 'What the site shows now' },
    ],
  });
  console.log(`Connected @${bot.username} to ${chat.first_name ?? 'your'} chat. Restart pnpm dev.`);
}
