// The elastic buffer: a deep queue posts faster, a thin one stretches out,
// within the min/max a week. Imports schedule.ts through Node's type stripping.
import assert from 'node:assert/strict';
import test from 'node:test';
import { duePost, intervalDaysFor, planSchedule } from './schedule.ts';

const settings = {
  minPerWeek: 1,
  maxPerWeek: 3,
  targetDays: 30,
  warnDays: 21,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  time: '18:00',
  timeZone: 'Europe/Amsterdam',
};
const NOW = new Date('2026-12-09T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const queued = (count, extra = []) => [
  ...extra,
  ...Array.from({ length: count }, (_, index) => ({ id: `p${index}`, status: 'approved' })),
];

test('a thin queue posts once a week, a deep one three times a week', () => {
  assert.equal(intervalDaysFor(2, settings), 7);
  assert.equal(intervalDaysFor(6, settings), 5);
  assert.equal(intervalDaysFor(20, settings), 7 / 3);
});

test('slots are one per day at the posting time, the first one from now', () => {
  const plan = planSchedule(queued(6), settings, NOW);
  assert.equal(plan.slots.length, 6);
  assert.equal(plan.slots[0].at, '2026-12-09T17:00:00.000Z');
  const days = new Set(plan.slots.map((slot) => slot.at.slice(0, 10)));
  assert.equal(days.size, 6);
  for (const slot of plan.slots) assert.match(slot.at, /T17:00:00/);
  const gaps = plan.slots.slice(1).map((slot, i) => (Date.parse(slot.at) - Date.parse(plan.slots[i].at)) / DAY);
  for (const gap of gaps) assert.ok(gap >= 4.5 && gap <= 5.5, `gap ${gap}`);
  assert.ok(plan.daysCovered >= 25 && plan.daysCovered <= 30, `covered ${plan.daysCovered}`);
  assert.equal(plan.low, false);
});

test('a thin queue warns', () => {
  const plan = planSchedule(queued(2), settings, NOW);
  assert.equal(plan.low, true);
  assert.equal(planSchedule([], settings, NOW).low, true);
});

test('the next post waits for the interval after the last published one', () => {
  const published = { id: 'old', status: 'published', publishedAt: '2026-12-08T17:00:00Z' };
  const plan = planSchedule(queued(2, [published]), settings, NOW);
  assert.equal(plan.slots[0].at, '2026-12-15T17:00:00.000Z');
  assert.equal(duePost(queued(2, [published]), settings, NOW), null);
  assert.equal(duePost(queued(2, [published]), settings, new Date('2026-12-15T17:30:00Z'))?.id, 'p0');
});

test('the first post ever is due straight away', () => {
  assert.equal(duePost(queued(3), settings, NOW)?.id, 'p0');
});

test('summer time keeps the local posting time', () => {
  const plan = planSchedule(queued(1), settings, new Date('2026-07-01T08:00:00Z'));
  assert.equal(plan.slots[0].at, '2026-07-01T16:00:00.000Z');
});
