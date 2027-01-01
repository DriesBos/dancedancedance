import { createHash, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { handleTelegramUpdate } from '@/lib/chat/conversations';
import {
  getTelegramConfig,
  getWebhookSecret,
  type TelegramUpdate,
} from '@/lib/chat/telegram';

const hash = (value: string) => createHash('sha256').update(value).digest();

// Telegram calls this for every message sent to the bot. Registered with
// scripts/telegram-setup.mjs. An error status makes Telegram try again.
export async function POST(request: NextRequest) {
  const config = getTelegramConfig();
  const secret = request.headers.get('x-telegram-bot-api-secret-token') ?? '';
  if (!config || !timingSafeEqual(hash(secret), hash(getWebhookSecret(config.token)))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await handleTelegramUpdate((await request.json()) as TelegramUpdate);
    return NextResponse.json({ ok: true });
  } catch {
    console.error('[chat] webhook failed');
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
