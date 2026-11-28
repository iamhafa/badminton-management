import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typedRoutes: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // Trình duyệt và công cụ khác vẫn tự gọi /favicon.ico ở gốc site; file thật nằm trong public/favicon/.
  rewrites: () => [
    {
      source: '/favicon.ico',
      destination: '/favicon/favicon.ico',
    },
  ],
  redirects: () => [
    {
      source: '/',
      destination: '/statistics',
      permanent: false,
    },
    {
      source: '/settings',
      destination: '/settings/groups',
      permanent: false,
    },
  ],
};

export default nextConfig;
