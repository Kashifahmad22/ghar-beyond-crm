import type { NextConfig } from 'next';

const config: NextConfig = {
  serverExternalPackages: ['@react-pdf/renderer', 'exceljs', 'pg'],
  outputFileTracingIncludes: { '/**': ['./assets/**/*'] },
  experimental: { serverActions: { bodySizeLimit: '16mb' } },
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'same-origin' },
      ],
    }];
  },
};
export default config;
