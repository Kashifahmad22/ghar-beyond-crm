import { z } from 'zod';
import { dbProblem } from '@/lib/db-url';
import { ReadError } from '@/lib/gemini';
import { PriceError } from '@/lib/pricing';

export type Result<T = object> = ({ ok: true; message?: string } & T) | { ok: false; error: string };

export const firstIssue = (e: z.ZodError) => {
  const i = e.issues[0];
  const plain = /^(Invalid|Too|Expected|Unrecognized)/.test(i.message);
  return plain ? `Check the ${String(i.path.filter((p) => typeof p === 'string').at(-1) ?? 'form').replace(/_/g, ' ')}.` : `${i.message}.`.replace('..', '.');
};
/** Turns expected problems into a message for the form. Anything else is logged and stays generic. */
export async function attempt<T extends object>(work: () => Promise<T & { message?: string }>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await work()) };
  } catch (e) {
    if (e instanceof PriceError || e instanceof ReadError) return { ok: false, error: e.message };
    if (e instanceof z.ZodError) return { ok: false, error: firstIssue(e) };
    if (typeof e === 'object' && e && 'digest' in e) throw e; // redirect and notFound
    console.error(e);
    const db = dbProblem(e);
    if (db) return { ok: false, error: db };
    return { ok: false, error: 'Something went wrong and nothing was saved. Try again.' };
  }
}
