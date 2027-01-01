// Footer chat settings. Safe to import in client components: no secrets here.

// The hours of Dries's Google booking page ("30 min with Dries"), in
// TIME_ZONE. Google has no way to read those, so change them here too. Busy
// times and days off come from the calendar itself, see calendar.ts.
export const TIME_ZONE = 'Europe/Lisbon';
const WEEKDAY_HOURS = { from: 7, until: 22 };
const HOURS: Record<string, { from: number; until: number } | undefined> = {
  Mon: WEEKDAY_HOURS,
  Tue: WEEKDAY_HOURS,
  Wed: WEEKDAY_HOURS,
  Thu: WEEKDAY_HOURS,
  Fri: WEEKDAY_HOURS,
  Sun: { from: 9, until: 11 },
};

export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_CONTACT_LENGTH = 200;

export type ChatMessage = {
  id: string;
  from: 'visitor' | 'dries';
  text: string;
  at: number;
};

export type ChatStatus = { enabled: boolean; available: boolean };

export const isWithinHours = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  const hours = HOURS[part('weekday')];
  const hour = Number(part('hour'));

  return hours !== undefined && hour >= hours.from && hour < hours.until;
};
