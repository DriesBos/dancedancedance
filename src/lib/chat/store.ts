import { getStore } from '@netlify/blobs';

// Key/value storage for the chat: Netlify Blobs when deployed, plain memory in
// `next dev` (conversations are gone after a restart).
//
//   chat/<conversation>/<time>-<suffix>  one message
//   link/<telegram message id>           which conversation a message belongs to
//   rate/<day>/<hashed ip>/<time>-<rnd>  one entry per visitor message
//   availability                         override set with /online and /away
//   calendar                             busy times, refreshed every 5 minutes
//   cleanup                              when old entries were last removed
export type ChatStorage = {
  get: (key: string) => Promise<unknown>;
  set: (key: string, value: unknown) => Promise<void>;
  remove: (key: string) => Promise<void>;
  list: (prefix: string) => Promise<string[]>;
};

const memory = ((
  globalThis as typeof globalThis & { __chatMemory?: Map<string, unknown> }
).__chatMemory ??= new Map<string, unknown>());

const memoryStorage: ChatStorage = {
  get: async (key) => memory.get(key) ?? null,
  set: async (key, value) => void memory.set(key, value),
  remove: async (key) => void memory.delete(key),
  list: async (prefix) => [...memory.keys()].filter((key) => key.startsWith(prefix)).sort(),
};

// Next.js copies every fetch response so it can share it within a request. The
// Blobs client waits for an unread response to be discarded (a key that doesn't
// exist), and that never finishes while the copy is open: the request hangs. So
// read each response in full first. The signal also limits a slow call.
const blobFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  const body = await response.arrayBuffer();
  return new Response(body.byteLength > 0 ? body : null, {
    status: response.status,
    headers: response.headers,
  });
};

// Previews and production keep separate conversations.
const blobStorage = (): ChatStorage => {
  const store = getStore({
    name: process.env.NEXT_PUBLIC_SITE_PREVIEW === '1' ? 'chat-preview' : 'chat',
    consistency: 'strong',
    fetch: blobFetch,
  });

  return {
    get: (key) => store.get(key, { type: 'json' }),
    set: async (key, value) => {
      await store.setJSON(key, value);
    },
    remove: (key) => store.delete(key),
    list: async (prefix) =>
      (await store.list({ prefix })).blobs.map((blob) => blob.key).sort(),
  };
};

export const getChatStorage = () =>
  process.env.NODE_ENV === 'development' ? memoryStorage : blobStorage();
