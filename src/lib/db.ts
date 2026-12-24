import pg from 'pg';

pg.types.setTypeParser(20, Number); // bigint: paise and ids, far below 2^53
pg.types.setTypeParser(1700, Number); // numeric: GST rate
pg.types.setTypeParser(1082, (v) => v); // date stays "2026-12-24"

const g = globalThis as unknown as { gbPool?: pg.Pool };
export const pool = (g.gbPool ??= new pg.Pool({
  connectionString: process.env.DATABASE_URL, max: 10,
  ssl: /sslmode=require/.test(process.env.DATABASE_URL ?? '') ? true : undefined,
}));
// Hosted databases close idle connections. The pool opens a new one, so this only needs a note.
if (!pool.listenerCount('error')) pool.on('error', (e) => console.warn('Idle database connection closed:', e.message));

export type Db = Pick<pg.PoolClient, 'query'>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function many<T = any>(sql: string, args: unknown[] = [], db: Db = pool): Promise<T[]> {
  return (await db.query(sql, args)).rows as T[];
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function one<T = any>(sql: string, args: unknown[] = [], db: Db = pool): Promise<T | undefined> {
  return (await many<T>(sql, args, db))[0];
}
export async function tx<T>(fn: (db: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  let broken = false;
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => { broken = true; });
    throw e;
  } finally {
    c.release(broken);
  }
}
