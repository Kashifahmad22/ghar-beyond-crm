import ExcelJS from 'exceljs';
import { destinationsOf } from './catalogue';
import { many, one } from './db';
import { today } from './format';
import { extraction, ReadError, readSheet, suggestSights, type Extraction } from './gemini';

export const MAX_BYTES = 15 * 1024 * 1024;
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Decides the type from the content, not from the name the browser sent. */
export function sniff(b: Buffer, name: string): string | null {
  const head = b.subarray(0, 12).toString('latin1');
  if (head.startsWith('%PDF-')) return 'application/pdf';
  if (head.startsWith('\x89PNG')) return 'image/png';
  if (head.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return 'image/webp';
  if (head.startsWith('PK') && /\.xlsx$/i.test(name)) return XLSX;
  if (/\.(csv|txt)$/i.test(name) && !b.includes(0)) return 'text/csv';
  return null;
}

async function sheetText(bytes: Buffer) {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(bytes as unknown as ArrayBuffer); } catch { throw new ReadError('This Excel file could not be opened. Save it again as .xlsx, or upload a PDF.'); }
  const out: string[] = [];
  wb.eachSheet((ws) => {
    out.push(`## Sheet: ${ws.name}`);
    ws.eachRow((row) => {
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (c) => { cells.push((c.value instanceof Date ? c.value.toISOString().slice(0, 10) : c.text ?? '').toString().replace(/\s+/g, ' ')); });
      out.push(cells.join(' | '));
    });
  });
  return out.join('\n').slice(0, 800_000);
}

export type Upload = { id: number; name: string; mime: string; status: 'reading' | 'ready' | 'failed' | 'saved'; result: Extraction | null; error: string; created_at: Date; stuck: boolean };
const COLS = `id, name, mime, status, result, error, created_at, (status='reading' and started_at < now() - interval '7 minutes') as stuck`;

export const getUpload = (agencyId: number, id: number) => one<Upload>(`select ${COLS} from uploads where agency_id=$1 and id=$2`, [agencyId, id]);
export const listUploads = (agencyId: number) =>
  many<Omit<Upload, 'result'>>(`select id, name, mime, status, error, created_at, (status='reading' and started_at < now() - interval '7 minutes') as stuck from uploads where agency_id=$1 order by id desc limit 30`, [agencyId]);

export const addUpload = async (agencyId: number, userId: number, name: string, mime: string, bytes: Buffer | null) =>
  (await one<{ id: number }>('insert into uploads (agency_id,user_id,name,mime,bytes) values ($1,$2,$3,$4,$5) returning id', [agencyId, userId, name.slice(0, 200), mime, bytes]))!.id;

async function finish(id: number, work: () => Promise<Extraction>) {
  try {
    const r = extraction.parse(await work());
    if (!r.items.length && !r.packages.length) throw new ReadError('No hotel, vehicle, activity or package was found in this file.');
    await many(`update uploads set status='ready', result=$2, error='' where id=$1`, [id, JSON.stringify(r)]);
  } catch (e) {
    if (!(e instanceof ReadError)) console.error('Reading upload', id, e);
    await many(`update uploads set status='failed', error=$2 where id=$1`, [id, e instanceof ReadError ? e.message : 'Something went wrong while reading this file. Try again.']);
  }
}
export async function readUpload(agencyId: number, id: number) {
  const u = await one<{ mime: string; bytes: Buffer }>(`update uploads set status='reading', started_at=now(), error='' where agency_id=$1 and id=$2 and status in ('reading','failed') returning mime, bytes`, [agencyId, id]);
  if (!u?.bytes) return;
  await finish(id, async () => {
    const known = await destinationsOf(agencyId);
    if (u.mime === XLSX) return readSheet({ text: await sheetText(u.bytes) }, known, today());
    if (u.mime === 'text/csv') return readSheet({ text: u.bytes.toString('utf8').slice(0, 800_000) }, known, today());
    return readSheet({ mime: u.mime, bytes: u.bytes }, known, today());
  });
}
export const readSuggestions = (id: number, destination: string, area: string, have: string[]) => finish(id, () => suggestSights(destination, area, have));
