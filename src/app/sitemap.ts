import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site-url';
import { fetchPublishedStoryList } from '@/lib/storyblok-stories';
import { TOOLS, toToolSlug, toolPath } from '@/lib/tools';

type StoryblokStoryListItem = {
  slug?: string;
  full_slug?: string;
  is_folder?: boolean;
  published_at?: string;
  updated_at?: string;
  content?: { tool?: string };
};

const getPublishedEntries = async (
  baseUrl: string,
): Promise<MetadataRoute.Sitemap> => {
  try {
    const stories = await fetchPublishedStoryList<StoryblokStoryListItem>();

    return stories
      .filter(
        // A project with a tool set only redirects to the tool, listed below.
        (story) =>
          !story.is_folder && !!story.slug && story.slug !== 'home' && !toToolSlug(story.content?.tool),
      )
      .map((story) => {
        const path = (story.full_slug || story.slug || '').replace(/^\/+|\/+$/g, '');
        const lastModified = story.updated_at || story.published_at;

        return {
          url: `${baseUrl}/${path}`,
          ...(lastModified ? { lastModified: new Date(lastModified) } : {}),
        };
      });
  } catch (error) {
    console.error('Error generating sitemap entries:', error);
    return [];
  }
};

// The home page lists every project, so it changes whenever one does.
const getLatestModified = (entries: MetadataRoute.Sitemap) =>
  entries.reduce<Date | undefined>((latest, entry) => {
    if (!(entry.lastModified instanceof Date)) return latest;
    return !latest || entry.lastModified > latest ? entry.lastModified : latest;
  }, undefined);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const storyEntries = await getPublishedEntries(baseUrl);
  const homeLastModified = getLatestModified(storyEntries);

  return [
    {
      url: baseUrl,
      ...(homeLastModified ? { lastModified: homeLastModified } : {}),
    },
    ...storyEntries,
    { url: `${baseUrl}/tools` },
    ...TOOLS.map((tool) => ({ url: `${baseUrl}${toolPath(tool.slug)}` })),
  ];
}
