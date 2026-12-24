'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { z } from 'zod';
import { attempt, firstIssue } from './result';
import { itemInput, mergeItems, packageInput, removeItem, saveItem, savePackage } from '@/lib/catalogue';
import { many, one, tx } from '@/lib/db';
import { ReadError } from '@/lib/gemini';
import { requireOwner } from '@/lib/session';
import { addUpload, MAX_BYTES, readSuggestions, readUpload, sniff } from '@/lib/uploads';

const id = z.number().int().positive();
const parse = <T extends z.ZodType>(schema: T, value: unknown, name: string): z.output<T> => {
  const r = schema.safeParse(value);
  if (!r.success) throw new ReadError(`${name || 'Unnamed row'}: ${firstIssue(r.error)}`);
  return r.data;
};

export async function uploadSheet(f: FormData) {
  const v = await requireOwner();
  return attempt(async () => {
    const file = f.get('file');
    if (!(file instanceof File) || !file.size) throw new ReadError('Choose a file first.');
    if (file.size > MAX_BYTES) throw new ReadError('This file is over 15 MB. Split it or save it smaller.');
    const bytes = Buffer.from(await file.arrayBuffer());
    const mime = sniff(bytes, file.name);
    if (!mime) throw new ReadError('Upload a PDF, a photo (JPG, PNG or WebP), an Excel .xlsx file or a CSV.');
    const made = await addUpload(v.agencyId, v.id, file.name, mime, bytes);
    after(() => readUpload(v.agencyId, made));
    return { id: made };
  });
}
export async function suggest(f: FormData) {
  const v = await requireOwner();
  return attempt(async () => {
    const { destination, area } = z.object({ destination: z.string().trim().min(1, 'Enter a destination').max(80), area: z.string().trim().max(80) }).parse(Object.fromEntries(f));
    const have = (await many<{ name: string }>(`select name from catalogue where agency_id=$1 and kind='activity' and active and lower(destination)=lower($2)`, [v.agencyId, destination])).map((r) => r.name);
    const made = await addUpload(v.agencyId, v.id, `Sightseeing in ${area || destination}`, 'suggestions', null);
    after(() => readSuggestions(made, destination, area, have));
    return { id: made };
  });
}
export async function retryUpload(uploadId: number) {
  const v = await requireOwner();
  return attempt(async () => {
    const u = await one<{ id: number }>(`update uploads set status='reading', started_at=now(), error='' where agency_id=$1 and id=$2 and bytes is not null and status in ('failed','reading') returning id`, [v.agencyId, id.parse(uploadId)]);
    if (!u) throw new ReadError('This one cannot be read again. Start a new one.');
    after(() => readUpload(v.agencyId, u.id));
    revalidatePath(`/rates/uploads/${u.id}`);
    return {};
  });
}
export async function saveReview(uploadId: number, data: { items: unknown[]; packages: unknown[] }) {
  const v = await requireOwner();
  return attempt(async () => {
    const items = z.array(z.unknown()).max(3000).parse(data.items).map((i) => parse(itemInput, i, (i as { name?: string })?.name ?? ''));
    const packages = z.array(z.unknown()).max(200).parse(data.packages).map((p) => parse(packageInput, p, (p as { title?: string })?.title ?? ''));
    if (!items.length && !packages.length) throw new ReadError('Nothing is ticked, so there is nothing to save.');
    await tx(async (db) => {
      const u = await one(`update uploads set status='saved' where agency_id=$1 and id=$2 and status='ready' returning id`, [v.agencyId, id.parse(uploadId)], db);
      if (!u) throw new ReadError('This upload has already been saved.');
      await mergeItems(v.agencyId, items, db);
      for (const p of packages) await savePackage(v.agencyId, p, db);
    });
    revalidatePath('/', 'layout');
    return { kind: items[0]?.kind ?? null };
  });
}
export async function removeUpload(uploadId: number) {
  const v = await requireOwner();
  return attempt(async () => { await many('delete from uploads where agency_id=$1 and id=$2', [v.agencyId, id.parse(uploadId)]); revalidatePath('/rates', 'layout'); return {}; });
}
export async function saveItemForm(itemId: number | null, data: unknown) {
  const v = await requireOwner();
  return attempt(async () => {
    const item = parse(itemInput, data, (data as { name?: string })?.name ?? '');
    try {
      await saveItem(v.agencyId, item, itemId ? id.parse(itemId) : undefined);
    } catch (e) {
      const clash = e instanceof Error && (e.message === 'DUPLICATE' || (e as { code?: string }).code === '23505');
      if (clash) throw new ReadError(`${item.name} is already in the list for this place. Open that one instead.`);
      throw e;
    }
    revalidatePath('/rates', 'layout');
    return { kind: item.kind };
  });
}
export async function removeItemAction(itemId: number) {
  const v = await requireOwner();
  const done = await attempt(async () => { await removeItem(v.agencyId, id.parse(itemId)); revalidatePath('/rates', 'layout'); return {}; });
  if (done.ok) redirect('/rates');
  return done;
}
export async function savePackageForm(packageId: number | null, data: unknown) {
  const v = await requireOwner();
  return attempt(async () => {
    const p = parse(packageInput, data, (data as { title?: string })?.title ?? '');
    if (!packageId && (await one('select 1 from packages where agency_id=$1 and lower(title)=lower($2)', [v.agencyId, p.title]))) throw new ReadError('A package with this title already exists.');
    await tx((db) => savePackage(v.agencyId, p, db, packageId ? id.parse(packageId) : undefined));
    revalidatePath('/packages');
    return {};
  });
}
export async function removePackage(packageId: number) {
  const v = await requireOwner();
  const done = await attempt(async () => { await many('delete from packages where agency_id=$1 and id=$2', [v.agencyId, id.parse(packageId)]); revalidatePath('/packages'); return {}; });
  if (done.ok) redirect('/packages');
  return done;
}
