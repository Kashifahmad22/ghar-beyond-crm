import Link from 'next/link';
import { removeUpload, suggest, uploadSheet } from '@/actions/catalogue';
import { ActionButton, ActionForm, Text } from '@/components/forms';
import { Refresher } from '@/components/refresher';
import { destinationsOf } from '@/lib/catalogue';
import { requireOwner } from '@/lib/session';
import { listUploads } from '@/lib/uploads';

export const metadata = { title: 'Upload a rate sheet' };
const LABEL = { reading: 'Reading', ready: 'Ready to check', failed: 'Not read', saved: 'Saved' };
export default async function UploadPage() {
  const v = await requireOwner();
  const [uploads, destinations] = await Promise.all([listUploads(v.agencyId), destinationsOf(v.agencyId)]);
  return (
    <div className="narrow">
      {uploads.some((u) => u.status === 'reading' && !u.stuck) && <Refresher />}
      <div className="head"><div><h1>Upload a rate sheet</h1><p className="muted">Hotels, vehicles, activities and old itineraries. Gemini reads the file, then you check it. Nothing is saved before that.</p></div></div>
      <ActionForm action={uploadSheet} submit="Upload and read" busy="Uploading" go="/rates/uploads/">
        <Text label="File" name="file" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf,.pdf,.xlsx,.csv,.txt" hint="PDF, photo, Excel (.xlsx) or CSV, up to 15 MB." />
      </ActionForm>
      <section className="section"><h2>Find sightseeing for a place</h2>
        <ActionForm action={suggest} submit="Find places" busy="Starting" go="/rates/uploads/">
          <Text label="Destination" name="destination" w="w6" required list="dest" /><Text label="Area or town" name="area" w="w6" />
          <datalist id="dest">{destinations.map((d) => <option key={d} value={d} />)}</datalist>
        </ActionForm>
      </section>
      {uploads.length > 0 && <section className="section"><h2>Earlier uploads</h2><div className="scroll"><table>
        <thead><tr><th>File</th><th>Status</th><th><span className="visually-hidden">Remove</span></th></tr></thead>
        <tbody>{uploads.map((u) => <tr key={u.id}><td><Link href={`/rates/uploads/${u.id}`}>{u.name}</Link></td><td><span className={`status ${u.stuck ? 'failed' : u.status}`}>{u.stuck ? 'Not read' : LABEL[u.status]}</span></td>
          <td className="num"><ActionButton className="link bad" action={removeUpload.bind(null, u.id)} confirm={`Remove ${u.name}? Rates already saved from it stay.`}>Remove</ActionButton></td></tr>)}</tbody>
      </table></div></section>}
    </div>
  );
}
