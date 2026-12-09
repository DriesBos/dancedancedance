// Captions, hashtags and alt text written from the project's CMS data.
// Plain templates for now; an AI pass (variants in Dries's voice) can replace
// draftCaption later without touching the studio.
import type { SocialSource, SocialTemplate } from './types';

const BASE_HASHTAGS = [
  'webdesign',
  'creativedevelopment',
  'interactiondesign',
  'webdevelopment',
  'freelancedesigner',
];

const MAX_HASHTAGS = 12;
const EXCERPT_LENGTH = 320;

const hashtag = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '');

/** Markdown from a Storyblok text field to plain text. */
export const markdownToPlain = (markdown: string) =>
  markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/(\*\*|__|\*|_|~~|`)/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** The first paragraphs up to about `length` characters, cut at a sentence end. */
export const excerptOf = (text: string, length = EXCERPT_LENGTH) => {
  const flat = text.replace(/\s*\n+\s*/g, ' ').trim();
  if (flat.length <= length) return flat;
  const cut = flat.slice(0, length);
  const sentenceEnd = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (sentenceEnd > length * 0.4) return cut.slice(0, sentenceEnd + 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
};

export const draftHashtags = (source: SocialSource) => {
  const tags = [
    hashtag(source.projectTitle),
    ...source.category.map(hashtag),
    ...BASE_HASHTAGS,
  ].filter(Boolean);
  return [...new Set(tags)].slice(0, MAX_HASHTAGS);
};

const TEMPLATE_LEAD: Record<SocialTemplate, string> = {
  cover: '',
  carousel: 'Swipe through →',
  text: '',
  grid: '',
};

export const draftCaption = (source: SocialSource, template: SocialTemplate) => {
  const heading = [source.projectTitle, source.year && `(${source.year})`]
    .filter(Boolean)
    .join(' ');
  const lines = [
    heading,
    source.excerpt,
    source.category.length ? source.category.join(' · ') : '',
    TEMPLATE_LEAD[template],
    `Full project on driesbos.com, link in bio.`,
  ];
  return lines.filter(Boolean).join('\n\n');
};

export const draftAltText = (source: SocialSource, template: SocialTemplate) => {
  const what = template === 'text' ? 'Text card' : template === 'grid' ? 'Image grid' : 'Image';
  const media = source.media[0]?.alt?.trim();
  return [`${what} for ${source.projectTitle}${source.year ? ` (${source.year})` : ''}`, media]
    .filter(Boolean)
    .join(': ');
};

export const hashtagLine = (hashtags: string[]) => hashtags.map((tag) => `#${tag}`).join(' ');

/** The caption as it goes to Instagram: text, a blank line, then the hashtags. */
export const fullCaption = (caption: string, hashtags: string[]) =>
  [caption.trim(), hashtagLine(hashtags)].filter(Boolean).join('\n\n');
