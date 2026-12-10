// Elastic buffer: spread the approved posts so the queue lasts about
// `targetDays`, but post at least `minPerWeek` and at most `maxPerWeek`.
// A deep queue posts faster, a thin one stretches out. The schedule is
// computed, never stored: approving or skipping a post re-plans the rest.
//
// No path aliases or runtime imports here, so schedule.source.test.mjs can
// import it directly with Node's type stripping.
import type { SocialQueueItem, SocialScheduleSettings } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

export type SocialSlot = { id: string; at: string };

export type SocialSchedule = {
  pending: number;
  /** Days between posts at the current depth. */
  intervalDays: number;
  perWeek: number;
  slots: SocialSlot[];
  /** When the last approved post goes out (null when the queue is empty). */
  runsOutAt: string | null;
  /** Days from now until the queue is empty. */
  daysCovered: number;
  /** True when the queue runs out within settings.warnDays. */
  low: boolean;
};

/** Offset of timeZone from UTC at `date`, in ms (positive east of UTC). */
const zoneOffset = (date: Date, timeZone: string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - (date.getTime() - date.getMilliseconds());
};

/** Calendar day (y, m, d, weekday) of `date` in timeZone. */
const zonedDay = (date: Date, timeZone: string) => {
  const local = new Date(date.getTime() + zoneOffset(date, timeZone));
  return {
    year: local.getUTCFullYear(),
    month: local.getUTCMonth(),
    day: local.getUTCDate(),
    weekday: local.getUTCDay(),
  };
};

/** The instant of HH:MM on a calendar day in timeZone. */
const atLocalTime = (
  day: { year: number; month: number; day: number },
  time: string,
  timeZone: string,
) => {
  const [hours, minutes] = time.split(':').map(Number);
  const guess = new Date(Date.UTC(day.year, day.month, day.day, hours || 0, minutes || 0));
  // Two passes settle DST edges.
  let instant = new Date(guess.getTime() - zoneOffset(guess, timeZone));
  instant = new Date(guess.getTime() - zoneOffset(instant, timeZone));
  return instant;
};

/**
 * First posting moment at or after `from` on an allowed weekday, at
 * settings.time, and on a later calendar day than `notOn` (one post a day).
 */
const nextPostingMoment = (
  from: Date,
  settings: SocialScheduleSettings,
  notOn: string | null,
) => {
  const allowed = new Set(settings.weekdays.length ? settings.weekdays : [0, 1, 2, 3, 4, 5, 6]);
  for (let offset = 0; offset < 14; offset += 1) {
    const day = zonedDay(new Date(from.getTime() + offset * DAY_MS), settings.timeZone);
    const key = `${day.year}-${day.month}-${day.day}`;
    if (!allowed.has(day.weekday) || key === notOn) continue;
    const moment = atLocalTime(day, settings.time, settings.timeZone);
    if (moment.getTime() >= from.getTime()) return { moment, key };
  }
  // Unreachable with at least one allowed weekday; fall back to `from`.
  return { moment: from, key: null };
};

export const intervalDaysFor = (pending: number, settings: SocialScheduleSettings) => {
  const shortest = 7 / Math.max(settings.maxPerWeek, settings.minPerWeek, 0.01);
  const longest = 7 / Math.max(settings.minPerWeek, 0.01);
  if (pending <= 0) return longest;
  const stretched = settings.targetDays / pending;
  return Math.min(longest, Math.max(shortest, stretched));
};

export function planSchedule(
  items: SocialQueueItem[],
  settings: SocialScheduleSettings,
  now: Date = new Date(),
): SocialSchedule {
  const approved = items.filter((item) => item.status === 'approved');
  const lastPublished = Math.max(
    -Infinity,
    ...items.map((item) => (item.publishedAt ? Date.parse(item.publishedAt) : NaN)).filter(Number.isFinite),
  );

  const intervalDays = intervalDaysFor(approved.length, settings);
  const intervalMs = intervalDays * DAY_MS;

  // The first post waits for the interval since the last one, never earlier than now.
  let cursor = new Date(
    Math.max(now.getTime(), Number.isFinite(lastPublished) ? lastPublished + intervalMs : 0),
  );
  let lastKey: string | null = null;
  const slots: SocialSlot[] = approved.map((item) => {
    const { moment, key } = nextPostingMoment(cursor, settings, lastKey);
    lastKey = key;
    cursor = new Date(moment.getTime() + intervalMs - DAY_MS / 2);
    return { id: item.id, at: moment.toISOString() };
  });

  const runsOutAt = slots.at(-1)?.at ?? null;
  const daysCovered = runsOutAt
    ? Math.max(0, Math.round((Date.parse(runsOutAt) - now.getTime()) / DAY_MS))
    : 0;

  return {
    pending: approved.length,
    intervalDays: Math.round(intervalDays * 10) / 10,
    perWeek: Math.round((7 / intervalDays) * 10) / 10,
    slots,
    runsOutAt,
    daysCovered,
    low: daysCovered < settings.warnDays,
  };
}

/** The approved post that is due at `now`, if any (for the publisher). */
export function duePost(
  items: SocialQueueItem[],
  settings: SocialScheduleSettings,
  now: Date = new Date(),
) {
  const [first] = planSchedule(items, settings, now).slots;
  // planSchedule never plans before now, so compare against the plan made
  // just after the last post instead: due when its slot has passed.
  if (!first) return null;
  const plannedFromLastPost = planSchedule(items, settings, new Date(0)).slots[0];
  const at = Date.parse(plannedFromLastPost?.at ?? first.at);
  return at <= now.getTime() ? items.find((item) => item.id === first.id) ?? null : null;
}
