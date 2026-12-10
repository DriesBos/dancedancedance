import type { ISbStoriesParams } from '@storyblok/react/rsc';
import { cacheLife, cacheTag } from 'next/cache';
import { STORYBLOK_TAG_ALL, STORYBLOK_TAG_PROJECTS } from '@/lib/storyblok-cache';
import { fetchDraftStoryList, fetchPublishedStoryList } from '@/lib/storyblok-stories';
import { getStoryVersion } from '@/lib/storyblok-version';
import { toToolSlug } from '@/lib/tools';

export interface ProjectData {
  slug: string;
  year?: string;
  title?: string;
  category?: string[];
  highlight?: boolean;
  thumbnail?: {
    filename: string;
    alt?: string;
  };
  /**
   * Mux playback id of a short muted loop shown in the hover thumbnail, over
   * the thumbnail image. The asset needs a static MP4 rendition (highest).
   */
  thumbnail_video?: string;
  /**
   * Images the hover thumbnail cycles through, in place of the thumbnail
   * image (which stays the first frame and the mobile thumbnail).
   */
  thumbnail_slides?: { filename: string; alt?: string }[];
  external_link?: { cached_url: string };
  /** Set for a tool: the row opens /tools/<tool> instead of a project page. */
  tool?: string;
  // Only set in local draft mode, for stories that have never been published.
  draft?: boolean;
}

export type ProjectSlugData = Pick<ProjectData, 'slug' | 'external_link'>;

type StoryblokProjectStory = {
  slug: string;
  name: string;
  published_at?: string | null;
  content: {
    year?: string;
    title?: string;
    category?: string[];
    highlight?: boolean;
    thumbnail?: ProjectData['thumbnail'];
    thumbnail_video?: string;
    thumbnail_slides?: { filename?: string | null; alt?: string }[];
    external_link?: ProjectData['external_link'];
    tool?: string;
  };
};

const PROJECT_LIST_PARAMS = {
  starts_with: 'projects',
  sort_by: 'content.year:desc',
} satisfies ISbStoriesParams;

const toProjectData = (story: StoryblokProjectStory, version: 'draft' | 'published'): ProjectData => ({
  slug: story.slug,
  year: story.content.year,
  title: story.content.title || story.name,
  category: story.content.category,
  highlight: story.content.highlight,
  thumbnail: story.content.thumbnail,
  ...(story.content.thumbnail_slides?.some((slide) => slide.filename)
    ? {
        thumbnail_slides: story.content.thumbnail_slides.flatMap((slide) =>
          slide.filename ? [{ filename: slide.filename, alt: slide.alt }] : [],
        ),
      }
    : {}),
  ...(story.content.thumbnail_video?.trim()
    ? { thumbnail_video: story.content.thumbnail_video.trim() }
    : {}),
  external_link: story.content.external_link,
  ...(toToolSlug(story.content.tool) ? { tool: toToolSlug(story.content.tool) } : {}),
  ...(version === 'draft' && !story.published_at ? { draft: true } : {}),
});

// 'use cache' keys on arguments only, so keep the cached published path apart
// from the uncached draft path (same pattern as getCachedPageData).
async function fetchPublishedProjectData(): Promise<ProjectData[]> {
  'use cache';
  cacheLife('max');
  cacheTag(STORYBLOK_TAG_ALL, STORYBLOK_TAG_PROJECTS);

  const stories = await fetchPublishedStoryList<StoryblokProjectStory>(PROJECT_LIST_PARAMS, {
    tags: [STORYBLOK_TAG_PROJECTS],
  });

  return stories.map((story) => toProjectData(story, 'published'));
}

// Local draft mode only. The root layout reads this, and an uncached fetch
// there blocks the prerender of every route ("uncached data" warning), so it
// is cached too, but checked again in the background at most every second:
// a Storyblok edit shows up on the next reload but one. `stale` and `expire`
// stay at 5 minutes, the minimum for a cache to count as part of the shell.
async function fetchDraftProjectData(): Promise<ProjectData[]> {
  'use cache';
  cacheLife({ stale: 300, revalidate: 1, expire: 300 });
  cacheTag(STORYBLOK_TAG_ALL, STORYBLOK_TAG_PROJECTS);

  const stories = await fetchDraftStoryList<StoryblokProjectStory>(PROJECT_LIST_PARAMS);
  return stories.map((story) => toProjectData(story, 'draft'));
}

export async function fetchProjectData(): Promise<ProjectData[]> {
  return getStoryVersion() === 'published'
    ? fetchPublishedProjectData()
    : fetchDraftProjectData();
}

export async function fetchProjectSlugs(): Promise<ProjectSlugData[]> {
  const projects = await fetchProjectData();

  // Tools have no project page, so they stay out of previous/next.
  return projects.filter((project) => !project.tool).map(({ slug, external_link }) => ({
    slug,
    external_link,
  }));
}
