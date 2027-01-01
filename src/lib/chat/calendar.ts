import { getChatStorage } from './store';

// Server only. Reads when Dries is busy from a small Google Apps Script
// (scripts/calendar-status.gs) that runs in his account and returns only start
// and end times. CALENDAR_STATUS_URL is private. Without it, or when Google is
// down, the chat follows the fixed hours in config.ts.

const REFRESH_MS = 5 * 60_000;

type BusyTimes = { at: number; busy: [start: number, end: number][] };

const fetchBusyTimes = async (url: string): Promise<BusyTimes> => {
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  });
  const data = (await response.json()) as { busy?: unknown };
  if (!Array.isArray(data.busy)) throw new Error('Unexpected calendar response');
  return { at: Date.now(), busy: data.busy as BusyTimes['busy'] };
};

export const isCalendarBusy = async (now = Date.now()) => {
  const url = process.env.CALENDAR_STATUS_URL;
  if (!url) return false;

  const storage = getChatStorage();
  let times = (await storage.get('calendar')) as BusyTimes | null;
  if (!times || times.at < now - REFRESH_MS) {
    try {
      times = await fetchBusyTimes(url);
      await storage.set('calendar', times);
    } catch {
      // The error can hold the private URL, so don't log it. The last known
      // times cover 24 hours ahead and are still good.
      console.error('[chat] calendar could not be read');
    }
  }
  return times?.busy.some(([start, end]) => start <= now && now < end) ?? false;
};
