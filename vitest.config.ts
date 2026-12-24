import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    include: ['tests/**/*.test.ts'],
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://gb:gb@localhost:5432/gb_test' },
    fileParallelism: false,
  },
});
