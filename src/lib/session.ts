import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { isHostOwner, isOwner, viewerFor, type Viewer } from './auth';

export const COOKIE = 'gb_session';

export const currentViewer = cache(async (): Promise<Viewer | undefined> => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? viewerFor(token) : undefined;
});
export async function requireViewer() {
  const v = await currentViewer();
  if (!v) redirect('/login');
  return v;
}
/** Owner pages answer "not found" to everyone else. */
export async function requireOwner() {
  const v = await requireViewer();
  if (!isOwner(v)) notFound();
  return v;
}
export async function requireHostOwner() {
  const v = await requireViewer();
  if (!isHostOwner(v)) notFound();
  return v;
}
