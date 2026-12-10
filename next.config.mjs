// Preview builds are deploy previews (PRs) and the develop branch deploy, both
// built by .github/workflows/netlify-deploy.yml. Netlify sets CONTEXT; the
// workflow also sets SITE_PREVIEW=1 so this never depends on the CLI alone. A
// production build is never a preview, whatever else is set.
const isPreviewBuild =
  process.env.CONTEXT !== 'production' &&
  (process.env.CONTEXT === 'deploy-preview' ||
    process.env.CONTEXT === 'branch-deploy' ||
    process.env.SITE_PREVIEW === '1');

// Draft Storyblok content on a preview build: only when the build also sets
// STORYBLOK_USE_DRAFT=true (the develop job does). `next dev` reads that
// variable directly, see src/lib/storyblok-version.ts.
const previewDrafts = isPreviewBuild && process.env.STORYBLOK_USE_DRAFT === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    // Preview flags, inlined at build time. Read on the server (proxy.ts,
    // robots.ts, storyblok-version.ts) and in the social studio. They hold no
    // secrets: the preview password and token are runtime env vars.
    NEXT_PUBLIC_SITE_PREVIEW: isPreviewBuild ? '1' : '',
    NEXT_PUBLIC_SITE_PREVIEW_DRAFTS: previewDrafts ? '1' : '',
    // The social studio (/dev/social) ships in preview builds only.
    NEXT_PUBLIC_SOCIAL_STUDIO: isPreviewBuild ? '1' : '',
  },
  // The studio reads the post queue from the repo at request time.
  outputFileTracingIncludes: {
    '/dev/social': ['./content/social/**'],
    '/dev/social/render': ['./content/social/**'],
  },
  cacheComponents: true,
  // `max` is redefined to one year so the route `s-maxage` Netlify derives
  // matches STORYBLOK_REVALIDATE_SECONDS; freshness comes from the webhook
  // purge (src/lib/storyblok-cache.ts), not the clock.
  cacheLife: {
    max: { stale: 300, revalidate: 31536000, expire: 31536000 },
  },
  devIndicators: false,
  // `pnpm dev` (bound to 0.0.0.0): lets a phone on the same network load dev assets and HMR
  // via the Mac's LAN IP or Bonjour name. Dev server only.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
  experimental: {
    // ~15 KB of CSS in five files blocked first paint (Lighthouse: ~240 ms on
    // mobile). HTML is edge-cached and soft navigations don't refetch it, so
    // shipping the CSS inline costs little.
    inlineCss: true,
  },
  poweredByHeader: false,
  images: {
    loader: 'custom',
    loaderFile: './src/lib/storyblok-image-loader.ts',
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.storyblok.com',
        pathname: '/f/**',
        search: '',
      },
      {
        protocol: 'https',
        hostname: '**.storyblokchina.cn',
        pathname: '/f/**',
        search: '',
      },
    ],
    minimumCacheTTL: 86400,
    qualities: [50, 60, 70, 75, 80, 90],
  },
};

export default nextConfig;
