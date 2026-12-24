'use server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { attempt } from './result';
import { STATES } from '@/lib/agency';
import { checkPassword, hashPassword, logIn, logOut, SESSION_DAYS, setPassword } from '@/lib/auth';
import { many, one, tx } from '@/lib/db';
import { toPaise } from '@/lib/format';
import { PriceError } from '@/lib/pricing';
import { COOKIE, requireHostOwner, requireOwner, requireViewer } from '@/lib/session';
import { sniff } from '@/lib/uploads';

const id = z.number().int().positive();
const text = (max: number) => z.string().trim().max(max);
const password = z.string().min(10, 'Use at least 10 characters for the password').max(200);
const email = z.email('Enter a valid email address').max(200);

export async function login(f: FormData) {
  return attempt(async () => {
    const token = await logIn(String(f.get('email') ?? ''), String(f.get('password') ?? '').slice(0, 200));
    if (!token) throw new PriceError('That email and password do not match. After five wrong tries, wait 15 minutes.');
    (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIE !== '1', path: '/', maxAge: SESSION_DAYS * 86400 });
    redirect('/trips');
  });
}
export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await logOut(token);
  jar.delete(COOKIE);
  redirect('/login');
}
export async function changePassword(f: FormData) {
  const v = await requireViewer();
  return attempt(async () => {
    const next = password.parse(f.get('next'));
    const u = await one<{ password_hash: string }>('select password_hash from users where id=$1', [v.id]);
    if (!(await checkPassword(String(f.get('current') ?? '').slice(0, 200), u!.password_hash))) throw new PriceError('The current password is not right.');
    await setPassword(v.id, next, (await cookies()).get(COOKIE)?.value);
    return { message: 'Password changed. Other devices are logged out.' };
  });
}

export async function saveBrand(f: FormData) {
  const v = await requireOwner();
  return attempt(async () => {
    const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Choose a colour');
    const d = z.object({
      name: text(80).min(1, 'Enter the company name'), tagline: text(120), phone: text(80), email: text(120), website: text(120), address: text(300),
      state: z.string().refine((s) => s === '' || STATES.includes(s), 'Choose the state'), color_primary: color, color_accent: color,
      quote_prefix: z.string().trim().regex(/^[A-Za-z0-9]{1,5}$/, 'Use 1 to 5 letters or digits for the number prefix').toUpperCase(),
    }).parse(Object.fromEntries([...f].filter(([k]) => k !== 'logo')));
    await many('update agencies set name=$2,tagline=$3,phone=$4,email=$5,website=$6,address=$7,state=$8,color_primary=$9,color_accent=$10,quote_prefix=$11,invoice_prefix=$11 where id=$1',
      [v.agencyId, d.name, d.tagline, d.phone, d.email, d.website, d.address, d.state, d.color_primary, d.color_accent, d.quote_prefix]);
    const logo = f.get('logo');
    if (logo instanceof File && logo.size) {
      if (logo.size > 2 * 1024 * 1024) throw new PriceError('The logo is over 2 MB. The other details were saved.');
      const bytes = Buffer.from(await logo.arrayBuffer()), mime = sniff(bytes, logo.name);
      if (mime !== 'image/png' && mime !== 'image/jpeg') throw new PriceError('The logo must be a PNG or JPG. The other details were saved.');
      await many('update agencies set logo=$2, logo_mime=$3 where id=$1', [v.agencyId, bytes, mime]);
    }
    revalidatePath('/', 'layout');
    return { message: 'Saved. New PDFs use it from now on.' };
  });
}
export async function savePricing(f: FormData) {
  const v = await requireOwner();
  return attempt(async () => {
    const adjust = (k: string) => {
      const type = z.enum(['flat', 'percent']).parse(f.get(`${k}_type`));
      const value = z.coerce.number().min(0, 'Use zero or more').max(type === 'percent' ? 500 : 1e6).parse(f.get(k) || 0);
      return { type, value: type === 'flat' ? toPaise(value) : value };
    };
    const gstin = z.string().trim().toUpperCase().refine((g) => g === '' || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(g), 'That GSTIN does not look right').parse(f.get('gstin'));
    const gst = z.coerce.number().min(0).max(28).parse(f.get('gst_rate') || 0);
    const sac = z.string().trim().regex(/^\d{4,8}$/, 'Enter the SAC as digits').parse(f.get('sac'));
    await many('update agencies set pricing=$2, gstin=$3, gst_rate=$4, sac=$5 where id=$1',
      [v.agencyId, JSON.stringify({ markup: { hotel: adjust('hotel'), vehicle: adjust('vehicle'), activity: adjust('activity') }, commission: adjust('commission') }), gstin, gst, sac]);
    revalidatePath('/', 'layout');
    return { message: 'Saved. Quotations already made keep their price until you save them again.' };
  });
}
export async function saveTexts(f: FormData) {
  const v = await requireOwner();
  return attempt(async () => {
    const d = z.object({ documents: text(6000), cancellation: text(10000), terms: text(20000), payment_details: text(2000) }).parse(Object.fromEntries(f));
    await many('update agencies set documents=$2, cancellation=$3, terms=$4, payment_details=$5 where id=$1', [v.agencyId, d.documents, d.cancellation, d.terms, d.payment_details]);
    revalidatePath('/', 'layout');
    return { message: 'Saved.' };
  });
}

const taken = (e: unknown) => (e as { code?: string })?.code === '23505';
export async function addUser(f: FormData) {
  const v = await requireOwner();
  return attempt(async () => {
    const d = z.object({ name: text(80).min(1, 'Enter a name'), email, password, role: z.enum(['owner', 'staff']) }).parse(Object.fromEntries(f));
    try {
      await many('insert into users (agency_id,name,email,password_hash,role) values ($1,$2,$3,$4,$5)', [v.agencyId, d.name, d.email, await hashPassword(d.password), d.role]);
    } catch (e) { if (taken(e)) throw new PriceError('That email already has a login.'); throw e; }
    revalidatePath('/team');
    return { message: `${d.name} can log in now. Share the password with them yourself.` };
  });
}
export async function setUserActive(userId: number, active: boolean) {
  const v = await requireOwner();
  return attempt(async () => {
    if (userId === v.id) throw new PriceError('You cannot switch off your own login.');
    await many('update users set active=$3 where agency_id=$1 and id=$2', [v.agencyId, id.parse(userId), z.boolean().parse(active)]);
    if (!active) await many('delete from sessions where user_id in (select id from users where agency_id=$1 and id=$2)', [v.agencyId, userId]);
    revalidatePath('/team');
    return {};
  });
}
export async function resetPassword(userId: number, f: FormData) {
  const v = await requireOwner();
  return attempt(async () => {
    const next = password.parse(f.get('password'));
    if (userId === v.id) throw new PriceError('Change your own password on the Account page.');
    if (!(await one('select 1 from users where agency_id=$1 and id=$2', [v.agencyId, id.parse(userId)]))) throw new PriceError('That login no longer exists.');
    await setPassword(userId, next);
    return { message: 'New password set.' };
  });
}
export async function addAgency(f: FormData) {
  await requireHostOwner();
  return attempt(async () => {
    const d = z.object({ agency: text(80).min(1, 'Enter the agency’s name'), name: text(80).min(1, 'Enter the owner’s name'), email, password }).parse(Object.fromEntries(f));
    const hash = await hashPassword(d.password);
    try {
      await tx(async (db) => {
        const prefix = d.agency.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'Q';
        const a = await one<{ id: number }>('insert into agencies (name, quote_prefix, invoice_prefix) values ($1,$2,$2) returning id', [d.agency, prefix], db);
        await db.query(`insert into users (agency_id,name,email,password_hash,role) values ($1,$2,$3,$4,'owner')`, [a!.id, d.name, d.email, hash]);
      });
    } catch (e) { if (taken(e)) throw new PriceError('That email already has a login.'); throw e; }
    revalidatePath('/agencies');
    return { message: `${d.agency} is ready. Share the login with ${d.name} yourself.` };
  });
}
export async function setAgencyActive(agencyId: number, active: boolean) {
  await requireHostOwner();
  return attempt(async () => {
    await many('update agencies set active=$2 where id=$1 and not is_host', [id.parse(agencyId), z.boolean().parse(active)]);
    revalidatePath('/agencies');
    return {};
  });
}
