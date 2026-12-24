import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { many, one } from './db';
import type { Role } from './types';

const derive = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
export const SESSION_DAYS = 30;

export type Viewer = { id: number; name: string; email: string; role: Role; agencyId: number; agencyName: string; isHost: boolean; color_primary: string; color_accent: string };
export const isOwner = (v: Viewer) => v.role === 'owner';
export const isHostOwner = (v: Viewer) => v.isHost && v.role === 'owner';

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}
export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  const want = Buffer.from(hash, 'hex');
  return timingSafeEqual(want, await derive(password, Buffer.from(salt, 'hex'), 64));
}
const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
let decoy: Promise<string> | undefined;

/** Returns a session token, or null. Five wrong passwords lock the login for 15 minutes. */
export async function logIn(email: string, password: string): Promise<string | null> {
  const u = await one(
    `select u.id, u.password_hash, u.locked_until > now() as locked from users u join agencies a on a.id = u.agency_id
     where lower(u.email) = lower($1) and u.active and a.active`, [email.trim()]);
  const ok = await checkPassword(password, u?.password_hash ?? (await (decoy ??= hashPassword('decoy'))));
  if (!u || u.locked) return null;
  if (!ok) {
    await many(
      `update users set failed_logins = case when failed_logins >= 4 then 0 else failed_logins + 1 end,
       locked_until = case when failed_logins >= 4 then now() + interval '15 minutes' end where id = $1`, [u.id]);
    return null;
  }
  const token = randomBytes(32).toString('base64url');
  await many('update users set failed_logins = 0, locked_until = null where id = $1', [u.id]);
  await many('delete from sessions where expires_at < now()');
  await many(`insert into sessions values ($1, $2, now() + make_interval(days => $3))`, [hashToken(token), u.id, SESSION_DAYS]);
  return token;
}
export const logOut = (token: string) => many('delete from sessions where token_hash = $1', [hashToken(token)]);

export const viewerFor = (token: string) =>
  one<Viewer>(
    `select u.id, u.name, u.email, u.role, a.id as "agencyId", a.name as "agencyName", a.is_host as "isHost", a.color_primary, a.color_accent
     from sessions s join users u on u.id = s.user_id join agencies a on a.id = u.agency_id
     where s.token_hash = $1 and s.expires_at > now() and u.active and a.active`, [hashToken(token)]);

export async function setPassword(userId: number, password: string, keepToken?: string) {
  await many('update users set password_hash = $2, failed_logins = 0, locked_until = null where id = $1', [userId, await hashPassword(password)]);
  await many('delete from sessions where user_id = $1 and token_hash <> $2', [userId, keepToken ? hashToken(keepToken) : '']);
}
