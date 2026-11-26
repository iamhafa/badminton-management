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
      // permanent: false -> HTTP 307 (Temporary Redirect). Trang mặc định đã đổi 1 lần (trước là /calculator với 308,
      // trình duyệt từng ghé có thể vẫn nhớ redirect cũ), nên giữ 307 để lần sau đổi tiếp không bị kẹt cache.
      permanent: false,
    },
    {
      source: '/settings',
      destination: '/settings/groups',
      // permanent: false -> HTTP 307 (Temporary Redirect). Not cached long-term, so the browser
      // asks the server on every visit. Safe choice when the default tab may change later.
      permanent: false,
    },
  ],
};

export default nextConfig;
