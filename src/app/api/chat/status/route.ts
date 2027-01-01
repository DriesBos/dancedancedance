import { after, connection, NextResponse } from 'next/server';
import {
  isAvailable,
  pullUpdatesInDevelopment,
  removeExpired,
} from '@/lib/chat/conversations';
import type { ChatStatus } from '@/lib/chat/config';
import { getTelegramConfig } from '@/lib/chat/telegram';

// The footer hides the chat when `enabled` is false: without the Telegram
// variables, or when storage is down, a message could not be delivered.
export async function GET() {
  await connection();

  let status: ChatStatus = { enabled: false, available: false };
  if (getTelegramConfig()) {
    try {
      await pullUpdatesInDevelopment();
      status = { enabled: true, available: await isAvailable() };
      after(() => removeExpired().catch(() => console.error('[chat] cleanup failed')));
    } catch {
      console.error('[chat] status failed');
    }
  }

  return NextResponse.json(status, {
    headers: {
      'Cache-Control': 'no-cache',
      // Shared by all visitors, so page views don't each run a function.
      'Netlify-CDN-Cache-Control': 'public, s-maxage=60',
    },
  });
}
