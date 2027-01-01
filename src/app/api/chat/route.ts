import { NextRequest, NextResponse } from 'next/server';
import { MAX_CONTACT_LENGTH, MAX_MESSAGE_LENGTH } from '@/lib/chat/config';
import {
  addVisitorMessage,
  isConversationId,
  pullUpdatesInDevelopment,
  readConversation,
  takeRateLimit,
} from '@/lib/chat/conversations';
import { getTelegramConfig } from '@/lib/chat/telegram';

const MAX_BODY_LENGTH = 8000;

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const asText = (value: unknown, maxLength: number) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

// The id goes in a header, not the URL, so it stays out of request logs.
export async function GET(request: NextRequest) {
  const id = request.headers.get('x-chat-id');
  if (!isConversationId(id)) return json({ error: 'Invalid conversation' }, 400);
  if (!getTelegramConfig()) return json({ error: 'Chat is off' }, 503);

  try {
    await pullUpdatesInDevelopment();
    const known = Number(request.headers.get('x-chat-known')) || 0;
    return json({ messages: await readConversation(id, known) });
  } catch {
    console.error('[chat] read failed');
    return json({ error: 'Chat is unavailable' }, 502);
  }
}

export async function POST(request: NextRequest) {
  if (!getTelegramConfig()) return json({ error: 'Chat is off' }, 503);
  // Browsers always send this on a POST; it blocks forms on other sites.
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return json({ error: 'Forbidden' }, 403);

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_LENGTH) return json({ error: 'Too long' }, 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') throw new Error('Not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }

  // Honeypot: people never see this field.
  if (body.company) return json({ error: 'Invalid request' }, 400);

  const text = asText(body.text, MAX_MESSAGE_LENGTH);
  if (!text) return json({ error: 'Empty message' }, 400);
  const contact = asText(body.contact, MAX_CONTACT_LENGTH).replace(/\s+/g, ' ');

  try {
    // Set by Netlify itself, so a visitor can't fake it.
    const ip = request.headers.get('x-nf-client-connection-ip') ?? 'unknown';
    if (!(await takeRateLimit(ip))) return json({ error: 'Too many messages' }, 429);

    const { id, message } = await addVisitorMessage({
      id: isConversationId(body.id) ? body.id : undefined,
      text,
      contact,
      page: asText(body.page, 200).replace(/\s+/g, ' '),
    });
    return json({ id, message });
  } catch {
    console.error('[chat] send failed');
    return json({ error: 'Not delivered' }, 502);
  }
}
