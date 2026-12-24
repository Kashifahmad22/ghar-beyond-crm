import { afterEach, expect, it, vi } from 'vitest';
import { cleanUrl, dbProblem } from '@/lib/db-url';

const url = 'postgresql://me:p%40ss@ep-x-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
afterEach(() => vi.unstubAllEnvs());
it('finds the address however it was pasted', () => {
  for (const s of [url, `"${url}"`, `'${url}' `, `DATABASE_URL=${url}`, `DATABASE_URL="${url}"\n`, `psql '${url}'`]) expect(cleanUrl(s)).toBe(url);
  expect(cleanUrl('')).toBe(''); expect(cleanUrl()).toBe('');
});
it('says what to fix without showing the address', () => {
  vi.stubEnv('DATABASE_URL', '');
  expect(dbProblem({ code: 'ECONNREFUSED' })).toContain('Add DATABASE_URL');
  vi.stubEnv('DATABASE_URL', url);
  expect(dbProblem({ code: 'ENOTFOUND' })).toContain('cannot reach');
  expect(dbProblem({ code: '28P01' })).toContain('password');
  expect(dbProblem({ code: '42P01' })).toContain('npm run setup');
  expect(dbProblem(new Error('anything else'))).toBeNull();
});
