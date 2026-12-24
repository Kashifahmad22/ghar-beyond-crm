/** Hosting dashboards keep quotes, names and `psql` exactly as pasted. This leaves only the address. */
export const cleanUrl = (raw = '') => raw.match(/postgres(?:ql)?:\/\/[^\s'"]+/)?.[0] ?? '';

/** What to fix when the database, not the person, is the problem. Never includes the address itself. */
export function dbProblem(e: unknown): string | null {
  if (typeof e !== 'object' || !e) return null;
  const { code = '', message = '' } = e as { code?: string; message?: string };
  if (!cleanUrl(process.env.DATABASE_URL)) return 'The database is not connected. Add DATABASE_URL to the server settings, then restart the app.';
  if (['28P01', '28000'].includes(code)) return 'The database refused the password in DATABASE_URL. Copy the connection string again.';
  if (['42P01', '42703'].includes(code)) return 'The database has no tables yet. Run "npm run setup" with the same DATABASE_URL.';
  if (['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'ECONNRESET', '3D000', '08P01', '57P03'].includes(code) || /connection terminated|timeout exceeded|insecure|endpoint/i.test(message))
    return 'The app cannot reach its database. Check DATABASE_URL in the server settings, then try again.';
  return null;
}
