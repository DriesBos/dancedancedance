// True in preview builds (deploy previews and the develop branch deploy), set
// at build time in next.config.mjs. Never true in a production build.
export const IS_PREVIEW_BUILD = process.env.NEXT_PUBLIC_SITE_PREVIEW === '1';
