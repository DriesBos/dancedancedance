// Social studio (/dev/social): post candidates made from Storyblok projects,
// and the queue of approved posts in content/social/queue.json.
// See docs/social-studio.md.

export const SOCIAL_TEMPLATES = ['cover', 'carousel', 'text', 'grid'] as const;
export type SocialTemplate = (typeof SOCIAL_TEMPLATES)[number];

export const SOCIAL_FORMATS = ['portrait', 'square', 'story'] as const;
export type SocialFormat = (typeof SOCIAL_FORMATS)[number];

export const SOCIAL_THEMES = ['light', 'dark'] as const;
export type SocialTheme = (typeof SOCIAL_THEMES)[number];

// Instagram sizes: feed 4:5 and 1:1, story/reel 9:16.
export const SOCIAL_FORMAT_SIZE: Record<SocialFormat, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
};

export const SOCIAL_TEMPLATE_LABEL: Record<SocialTemplate, string> = {
  cover: 'Cover',
  carousel: 'Carousel',
  text: 'Text card',
  grid: 'Grid',
};

export const SOCIAL_FORMAT_LABEL: Record<SocialFormat, string> = {
  portrait: '4:5',
  square: '1:1',
  story: '9:16',
};

export type SocialMedia = {
  url: string;
  alt: string;
  width: number;
  height: number;
  /** Set for a Mux video; url is then its poster frame. */
  muxPlaybackId?: string;
};

/** What a post is made of: the project's content, independent of the template. */
export type SocialSource = {
  projectSlug: string;
  projectTitle: string;
  year?: string;
  category: string[];
  /** Plain-text excerpt of the project copy, for the text card and the caption. */
  excerpt: string;
  link: string;
  media: SocialMedia[];
};

/** The editable post: source + template choices + caption. */
export type SocialPostDraft = {
  /** `<projectSlug>--<template>`, stable across reloads. */
  id: string;
  source: SocialSource;
  template: SocialTemplate;
  format: SocialFormat;
  theme: SocialTheme;
  /** Indexes into source.media, in slide order. */
  mediaIndexes: number[];
  /** Headline on the image (defaults to the project title). */
  headline: string;
  /** Text on the text card. */
  quote: string;
  caption: string;
  hashtags: string[];
  altText: string;
};

export type SocialQueueStatus = 'approved' | 'published' | 'failed';

export type SocialQueueItem = SocialPostDraft & {
  status: SocialQueueStatus;
  approvedAt: string;
  publishedAt?: string;
  /** Instagram media id, once the publisher has posted it. */
  instagramId?: string;
  error?: string;
};

export type SocialQueue = {
  version: 1;
  /** Posting rules for the elastic buffer (see schedule.ts). */
  settings: SocialScheduleSettings;
  items: SocialQueueItem[];
};

export type SocialScheduleSettings = {
  /** Fewest posts a week, however thin the queue. */
  minPerWeek: number;
  /** Most posts a week, however deep the queue. */
  maxPerWeek: number;
  /** How many days the queue should last before it runs dry. */
  targetDays: number;
  /** Warn when the queue runs out within this many days. */
  warnDays: number;
  /** Weekdays posts may go out on, 0 = Sunday … 6 = Saturday. */
  weekdays: number[];
  /** Local posting time, HH:MM in timeZone. */
  time: string;
  timeZone: string;
};

export const DEFAULT_SCHEDULE_SETTINGS: SocialScheduleSettings = {
  minPerWeek: 1,
  maxPerWeek: 3,
  targetDays: 30,
  warnDays: 21,
  weekdays: [1, 2, 3, 4, 5, 6, 0],
  time: '18:00',
  timeZone: 'Europe/Amsterdam',
};

export const socialPostId = (projectSlug: string, template: SocialTemplate) =>
  `${projectSlug}--${template}`;
