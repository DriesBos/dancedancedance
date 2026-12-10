'use server';

import { SOCIAL_STUDIO_WRITABLE } from '@/lib/social/enabled';
import { readSocialQueue, writeSocialQueue } from '@/lib/social/queue';
import type {
  SocialPostDraft,
  SocialQueue,
  SocialQueueItem,
  SocialScheduleSettings,
} from '@/lib/social/types';

// Queue edits from the studio. Only `next dev` writes: the queue is a repo
// file, so a change is a diff Dries reviews and commits.
const assertWritable = () => {
  if (!SOCIAL_STUDIO_WRITABLE) throw new Error('The social queue is read-only here.');
};

const update = async (change: (queue: SocialQueue) => SocialQueue | void) => {
  assertWritable();
  const queue = await readSocialQueue();
  const next = change(queue) ?? queue;
  await writeSocialQueue(next);
  return next;
};

/** Approve a draft (or save edits to a queued post). New posts go to the end of the queue. */
export async function saveSocialPost(post: SocialPostDraft) {
  return update((queue) => {
    const existing = queue.items.find((item) => item.id === post.id);
    if (existing) {
      Object.assign(existing, post);
      return;
    }
    const item: SocialQueueItem = {
      ...post,
      status: 'approved',
      approvedAt: new Date().toISOString(),
    };
    queue.items.push(item);
  });
}

export async function removeSocialPost(id: string) {
  return update((queue) => {
    queue.items = queue.items.filter((item) => item.id !== id || item.status === 'published');
  });
}

/** Move an approved post one place up or down among the approved posts. */
export async function moveSocialPost(id: string, direction: -1 | 1) {
  return update((queue) => {
    const index = queue.items.findIndex((item) => item.id === id);
    if (index < 0) return;
    let target = index + direction;
    while (queue.items[target] && queue.items[target]?.status !== 'approved') target += direction;
    const [moving, other] = [queue.items[index], queue.items[target]];
    if (!moving || !other) return;
    queue.items[index] = other;
    queue.items[target] = moving;
  });
}

/** Mark a post as posted by hand (until the Instagram publisher does this). */
export async function markSocialPostPublished(id: string) {
  return update((queue) => {
    const item = queue.items.find((entry) => entry.id === id);
    if (!item) return;
    item.status = 'published';
    item.publishedAt = new Date().toISOString();
    delete item.error;
  });
}

export async function saveSocialSettings(settings: SocialScheduleSettings) {
  return update((queue) => {
    queue.settings = settings;
  });
}
