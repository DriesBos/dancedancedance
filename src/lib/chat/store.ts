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

// Previews and production keep separate conversations.
const blobStorage = (): ChatStorage => {
  const store = getStore({
    name: process.env.NEXT_PUBLIC_SITE_PREVIEW === '1' ? 'chat-preview' : 'chat',
    consistency: 'strong',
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
