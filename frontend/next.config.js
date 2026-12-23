const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  cacheStartUrl: false,
  dynamicStartUrl: false,
  publicExcludes: ['!noprecache/**/*', '!hero-candidates/**/*'],
  fallbacks: {
    document: '/offline',
  },
  workboxOptions: {
    disableDevLogs: true,
    runtimeCaching: [
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/_next/static/'),
        handler: 'CacheFirst',
        options: { cacheName: 'amani-static-v2', expiration: { maxEntries: 64, maxAgeSeconds: 86400 } },
      },
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/(icons|hero)\//.test(url.pathname),
        handler: 'CacheFirst',
        options: { cacheName: 'amani-images-v2', expiration: { maxEntries: 32, maxAgeSeconds: 86400 } },
      },
      // API, profils, reset et medias doivent toujours verifier l'etat serveur.
      { urlPattern: () => true, handler: 'NetworkOnly', method: 'GET', options: {} },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
};

module.exports = withPWA(nextConfig);
