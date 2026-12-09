import type { ISbStoriesParams } from '@storyblok/react/rsc';
import { STORYBLOK_REVALIDATE_SECONDS, STORYBLOK_TAG_ALL } from '@/lib/storyblok-cache';
import { withPublishedStoryblokCv } from '@/lib/storyblok-cv';
import { getOptionalStoryblokApi, getStoryblokAccessToken } from '@/lib/storyblok';

export type PublishedStoryListItem = {
  slug?: string;
  is_folder?: boolean;
  published_at?: string | null;
  updated_at?: string;
};

type FetchPublishedStoryListOptions = {
  tags?: string[];
};

type StoryblokStoriesResponse<TStory> = {
  data?: {
    stories?: TStory[];
  };
};

const STORYBLOK_STORIES_PER_PAGE = 100;

export async function fetchPublishedStoryList<
  TStory extends PublishedStoryListItem = PublishedStoryListItem,
>(
  params: ISbStoriesParams = {},
  { tags = [] }: FetchPublishedStoryListOptions = {},
): Promise<TStory[]> {
  const storyblokApi = getOptionalStoryblokApi(false);
  if (!storyblokApi) {
    console.warn('Storyblok API not initialized, returning empty story list');
    return [];
  }

  const publishedToken = getStoryblokAccessToken(false);
  const paramsWithCv = await withPublishedStoryblokCv(
    {
      version: 'published',
      is_startpage: false,
      ...params,
    },
    publishedToken,
  );

  const cacheOptions = {
    cache: 'force-cache' as const,
    next: {
      revalidate: STORYBLOK_REVALIDATE_SECONDS,
      tags: [STORYBLOK_TAG_ALL, ...tags],
    },
  };

  const fetchStoryPage = async (
    page: number,
  ): Promise<StoryblokStoriesResponse<TStory>> =>
    (await storyblokApi.get(
      'cdn/stories',
      {
        ...paramsWithCv,
        per_page: STORYBLOK_STORIES_PER_PAGE,
        page,
      },
      cacheOptions,
    )) as StoryblokStoriesResponse<TStory>;

  const stories: TStory[] = [];

  for (let page = 1; ; page += 1) {
    const pageStories = (await fetchStoryPage(page)).data?.stories ?? [];
    stories.push(...pageStories);

    if (pageStories.length < STORYBLOK_STORIES_PER_PAGE) break;
  }

  return stories;
}

// Local development only (see getStoryVersion): every story in its latest
// draft state, unpublished ones included. Uses the preview token and plain
// no-store fetches, like fetchStory('draft'): the Storyblok client reads
// Date.now() for throttling, which Cache Components rejects outside 'use cache'.
export async function fetchDraftStoryList<
  TStory extends PublishedStoryListItem = PublishedStoryListItem,
>(params: Record<string, string> = {}): Promise<TStory[]> {
  const token = getStoryblokAccessToken(true);
  if (!token) {
    console.warn('Missing Storyblok preview token, returning empty story list');
    return [];
  }

  const stories: TStory[] = [];

  for (let page = 1; ; page += 1) {
    const query = new URLSearchParams({
      version: 'draft',
      is_startpage: 'false',
      ...params,
      per_page: `${STORYBLOK_STORIES_PER_PAGE}`,
      page: `${page}`,
      token,
    });
    const response = await fetch(`https://api.storyblok.com/v2/cdn/stories?${query}`, {
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`Storyblok draft story list failed: ${response.status} ${response.statusText}`);
    }
    const pageStories = ((await response.json()) as { stories?: TStory[] }).stories ?? [];
    stories.push(...pageStories);

    if (pageStories.length < STORYBLOK_STORIES_PER_PAGE) break;
  }

  return stories;
}
