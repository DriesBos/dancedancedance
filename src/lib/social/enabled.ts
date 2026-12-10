// The social studio exists in `next dev` and in Netlify deploy previews /
// branch deploys only. NEXT_PUBLIC_SOCIAL_STUDIO is set at build time in
// next.config.mjs for preview builds; production builds leave it unset, so
// /dev/social 404s there. Previews sit behind the password in src/proxy.ts.
export const SOCIAL_STUDIO_ENABLED =
  process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_SOCIAL_STUDIO === '1';

// The queue is a file in the repo, so it can only be changed where the repo
// is: on Dries's machine. Previews show it read-only.
export const SOCIAL_STUDIO_WRITABLE = process.env.NODE_ENV === 'development';
