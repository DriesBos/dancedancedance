// Netlify sets CONTEXT at build time: the social studio (/dev/social) is
// built into deploy previews and branch deploys, never into production.
const socialStudio =
  process.env.CONTEXT === 'deploy-preview' || process.env.CONTEXT === 'branch-deploy' ? '1' : '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_SOCIAL_STUDIO: socialStudio,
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
