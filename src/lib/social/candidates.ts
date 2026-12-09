import { getSiteUrl } from '@/lib/site-url';
import {
  parseStoryblokImageDimensions,
  STORYBLOK_FALLBACK_IMAGE_DIMENSIONS,
  transformStoryblokImageUrl,
} from '@/lib/storyblok-image';
import { fetchDraftStoryList, fetchPublishedStoryList } from '@/lib/storyblok-stories';
import { getStoryVersion } from '@/lib/storyblok-version';
import { excerptOf, markdownToPlain } from './caption';
import type { SocialMedia, SocialSource } from './types';

type Asset = { filename?: string | null; alt?: string | null };

type Blok = {
  component?: string;
  body?: Blok[];
  image?: Asset;
  images?: Asset[];
  placeholder?: Asset;
  mux_playback_id?: string;
  text?: string;
  more?: string;
  caption?: string;
  display?: string;
};

type ProjectStory = {
  slug: string;
  name: string;
  published_at?: string | null;
  content: Blok & {
    title?: string;
    year?: string;
    category?: string[];
    thumbnail?: Asset;
    thumbnail_slides?: Asset[];
    thumbnail_video?: string;
    external_link?: { cached_url?: string; url?: string };
  };
};

// Images are drawn at 1080 px wide; 1600 leaves room for the 9:16 crop.
const MEDIA_WIDTH = 1600;
const MEDIA_QUALITY = 85;

const toMedia = (asset: Asset | undefined, fallbackAlt: string): SocialMedia | null => {
  if (!asset?.filename) return null;
  const size = parseStoryblokImageDimensions(asset.filename) ?? STORYBLOK_FALLBACK_IMAGE_DIMENSIONS;
  return {
    url: transformStoryblokImageUrl(asset.filename, {
      width: MEDIA_WIDTH,
      quality: MEDIA_QUALITY,
      format: 'jpg',
    }),
    alt: asset.alt?.trim() || fallbackAlt,
    width: size.width,
    height: size.height,
  };
};

const muxPoster = (playbackId: string): SocialMedia => ({
  url: `https://image.mux.com/${playbackId}/thumbnail.jpg?width=${MEDIA_WIDTH}`,
  alt: '',
  width: 1920,
  height: 1080,
  muxPlaybackId: playbackId,
});

/** Every image, video poster and text field in the project's bloks, in page order. */
const walk = (bloks: Blok[] | undefined, found: { media: SocialMedia[]; text: string[] }, title: string) => {
  for (const blok of bloks ?? []) {
    switch (blok.component) {
      case 'Column Image': {
        const media = toMedia(blok.image, blok.caption || title);
        if (media) found.media.push(media);
        break;
      }
      case 'Column Slider':
        for (const image of blok.images ?? []) {
          const media = toMedia(image, blok.caption || title);
          if (media) found.media.push(media);
        }
        break;
      case 'Column Video':
        if (blok.placeholder?.filename) {
          const media = toMedia(blok.placeholder, blok.caption || title);
          if (media) found.media.push({ ...media, muxPlaybackId: blok.mux_playback_id });
        } else if (blok.mux_playback_id) {
          found.media.push({ ...muxPoster(blok.mux_playback_id), alt: blok.caption || title });
        }
        break;
      case 'Column Text':
        if (blok.text && blok.display !== 'mobile') found.text.push(blok.text);
        break;
      case 'Column Text Expandable':
        if (blok.text) found.text.push(blok.text);
        if (blok.more) found.text.push(blok.more);
        break;
    }
    if (blok.body) walk(blok.body, found, title);
  }
  return found;
};

const sameImage = (a: SocialMedia, b: SocialMedia) => a.url.split('/m/')[0] === b.url.split('/m/')[0];

export const projectToSource = (story: ProjectStory): SocialSource | null => {
  const { content } = story;
  const title = content.title?.trim() || story.name;
  const found = walk(content.body, { media: [], text: [] }, title);

  // Thumbnail first: it is the image the project is known by.
  const lead = [
    toMedia(content.thumbnail, title),
    ...(content.thumbnail_slides ?? []).map((slide) => toMedia(slide, title)),
  ].filter((media): media is SocialMedia => Boolean(media));
  const media: SocialMedia[] = [];
  for (const item of [...lead, ...found.media]) {
    if (!media.some((existing) => sameImage(existing, item))) media.push(item);
  }
  if (!media.length) return null;

  // Skip text that is only a credit list or a link line.
  const copy = found.text
    .map(markdownToPlain)
    .filter((text) => text.length > 60)
    .join('\n\n');

  return {
    projectSlug: story.slug,
    projectTitle: title,
    year: content.year,
    category: content.category ?? [],
    excerpt: excerptOf(copy),
    link: `${getSiteUrl()}/projects/${story.slug}`,
    media,
  };
};

const PROJECT_PARAMS = { starts_with: 'projects/', sort_by: 'content.year:desc' };

export async function fetchSocialSources(): Promise<SocialSource[]> {
  const stories =
    getStoryVersion() === 'draft'
      ? await fetchDraftStoryList<ProjectStory>(PROJECT_PARAMS)
      : await fetchPublishedStoryList<ProjectStory>(PROJECT_PARAMS);

  return stories
    .filter((story) => story.content?.component === 'Page Project')
    .map(projectToSource)
    .filter((source): source is SocialSource => Boolean(source));
}
