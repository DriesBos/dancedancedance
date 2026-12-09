export type StoryblokVersion = 'draft' | 'published';

// Draft content (unpublished stories and unpublished edits) is only ever used
// by `next dev` with STORYBLOK_USE_DRAFT=true in .env.local. Production builds
// always read published content, whatever the env says.
export const getStoryVersion = (): StoryblokVersion => {
  const useDraftInDev =
    process.env.NODE_ENV === 'development' &&
    process.env.STORYBLOK_USE_DRAFT === 'true';

  return useDraftInDev ? 'draft' : 'published';
};
