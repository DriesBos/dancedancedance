export type StoryblokVersion = 'draft' | 'published';

// Draft content (unpublished stories and unpublished edits) is used in two
// places only:
// - `next dev` with STORYBLOK_USE_DRAFT=true in .env.local;
// - preview builds made with STORYBLOK_USE_DRAFT=true (the develop branch
//   deploy). next.config.mjs inlines NEXT_PUBLIC_SITE_PREVIEW_DRAFTS for those
//   and never for a production build, so production always reads published
//   content, whatever the env says at runtime.
export const getStoryVersion = (): StoryblokVersion => {
  const useDraftInDev =
    process.env.NODE_ENV === 'development' &&
    process.env.STORYBLOK_USE_DRAFT === 'true';
  const useDraftInPreview = process.env.NEXT_PUBLIC_SITE_PREVIEW_DRAFTS === '1';

  return useDraftInDev || useDraftInPreview ? 'draft' : 'published';
};
