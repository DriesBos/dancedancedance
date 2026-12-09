// The queue of approved posts: content/social/queue.json in the repo.
// Written by the studio's server actions in `next dev`, committed with the
// rest of the site, read by the publisher (and by preview builds, read-only).
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_SCHEDULE_SETTINGS, type SocialQueue } from './types';

export const SOCIAL_QUEUE_FILE = path.join(process.cwd(), 'content', 'social', 'queue.json');

const emptyQueue = (): SocialQueue => ({
  version: 1,
  settings: { ...DEFAULT_SCHEDULE_SETTINGS },
  items: [],
});

export async function readSocialQueue(): Promise<SocialQueue> {
  try {
    const queue = JSON.parse(await readFile(SOCIAL_QUEUE_FILE, 'utf8')) as Partial<SocialQueue>;
    return {
      version: 1,
      settings: { ...DEFAULT_SCHEDULE_SETTINGS, ...queue.settings },
      items: Array.isArray(queue.items) ? queue.items : [],
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyQueue();
    throw error;
  }
}

export async function writeSocialQueue(queue: SocialQueue) {
  await writeFile(SOCIAL_QUEUE_FILE, `${JSON.stringify(queue, null, 2)}\n`, 'utf8');
}
