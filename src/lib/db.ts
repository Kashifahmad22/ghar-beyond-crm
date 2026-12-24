import pg from 'pg';

pg.types.setTypeParser(20, Number); // bigint: paise and ids, far below 2^53
pg.types.setTypeParser(1700, Number); // numeric: GST rate
pg.types.setTypeParser(1082, (v) => v); // date stays "2026-12-24"

const g = globalThis as unknown as { gbPool?: pg.Pool };
export const pool = (g.gbPool ??= new pg.Pool({
  connectionString: process.env.DATABASE_URL, max: 10,
  ssl: /sslmode=require/.test(process.env.DATABASE_URL ?? '') ? true : undefined,
}));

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
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
