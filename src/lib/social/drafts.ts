// Drafts from a source: client-safe, so the studio can switch templates
// without a round trip.
import { draftAltText, draftCaption, draftHashtags } from './caption';
import {
  type SocialMedia,
  type SocialPostDraft,
  type SocialSource,
  type SocialTemplate,
  socialPostId,
} from './types';

const TEMPLATE_MEDIA: Record<SocialTemplate, number> = {
  cover: 1,
  carousel: 6,
  text: 1,
  grid: 4,
};

/** The templates that make sense for a source: a carousel needs 3+ images, a grid 4, a text card copy. */
export const templatesFor = (source: SocialSource): SocialTemplate[] => [
  ...(source.media.length >= 3 ? (['carousel'] as const) : []),
  'cover',
  ...(source.media.length >= 4 ? (['grid'] as const) : []),
  ...(source.excerpt.length >= 80 ? (['text'] as const) : []),
];

export const draftPost = (source: SocialSource, template: SocialTemplate): SocialPostDraft => {
  const count = Math.min(TEMPLATE_MEDIA[template], source.media.length);
  return {
    id: socialPostId(source.projectSlug, template),
    source,
    template,
    format: 'portrait',
    theme: template === 'text' ? 'dark' : 'light',
    mediaIndexes: Array.from({ length: count }, (_, index) => index),
    headline: source.projectTitle,
    quote: source.excerpt,
    caption: draftCaption(source, template),
    hashtags: draftHashtags(source),
    altText: draftAltText(source, template),
  };
};

/** Switch a draft to another template, keeping what was edited by hand. */
export const switchTemplate = (
  post: SocialPostDraft,
  template: SocialTemplate,
): SocialPostDraft => {
  const fresh = draftPost(post.source, template);
  const old = draftPost(post.source, post.template);
  return {
    ...fresh,
    format: post.format,
    headline: post.headline,
    quote: post.quote,
    hashtags: post.hashtags,
    caption: post.caption === old.caption ? fresh.caption : post.caption,
    altText: post.altText === old.altText ? fresh.altText : post.altText,
    mediaIndexes: post.mediaIndexes.length >= fresh.mediaIndexes.length
      ? post.mediaIndexes.slice(0, Math.max(fresh.mediaIndexes.length, 1))
      : fresh.mediaIndexes,
  };
};

export type SocialSlide =
  | { kind: 'cover'; media: SocialMedia | null }
  | { kind: 'image'; media: SocialMedia }
  | { kind: 'grid'; media: SocialMedia[] }
  | { kind: 'text' }
  | { kind: 'end' };

export const slidesOf = (post: SocialPostDraft): SocialSlide[] => {
  const media = post.mediaIndexes
    .map((index) => post.source.media[index])
    .filter((item): item is SocialMedia => Boolean(item));
  switch (post.template) {
    case 'cover':
      return [{ kind: 'cover', media: media[0] ?? null }];
    case 'text':
      return [{ kind: 'text' }];
    case 'grid':
      return [{ kind: 'grid', media: media.slice(0, 4) }];
    case 'carousel':
      // Instagram carousels hold 10 slides: cover + up to 8 images + end card.
      return [
        { kind: 'cover', media: media[0] ?? null },
        ...media.slice(1, 9).map((item) => ({ kind: 'image' as const, media: item })),
        { kind: 'end' },
      ];
  }
};
