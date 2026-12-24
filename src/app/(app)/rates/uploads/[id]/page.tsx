import Link from 'next/link';
import { notFound } from 'next/navigation';
import { retryUpload } from '@/actions/catalogue';
import { ActionButton } from '@/components/forms';
import { Refresher } from '@/components/refresher';
import { Review } from '@/components/review';
import { destinationsOf } from '@/lib/catalogue';
import { requireOwner } from '@/lib/session';
import { getUpload } from '@/lib/uploads';

export const maxDuration = 300;
export const metadata = { title: 'Check a rate sheet' };
export default async function UploadReview({ params }: { params: Promise<{ id: string }> }) {
  const v = await requireOwner();
  const id = Number((await params).id);
  const u = Number.isSafeInteger(id) ? await getUpload(v.agencyId, id) : undefined;
  if (!u) notFound();
  const failed = u.status === 'failed' || u.stuck, canRetry = u.mime !== 'suggestions';
  return (
    <>
      <div className="head"><div><h1>{u.name}</h1>{u.status === 'ready' && <p className="muted">Open a row to correct it. Untick what you do not want.</p>}</div><Link href="/rates/upload">All uploads</Link></div>
      <div className="sheet">
      {u.status === 'reading' && !u.stuck && <><Refresher /><div className="empty"><h2>Gemini is reading this</h2><p>This takes from a few seconds to a few minutes. You can leave this page and come back.</p></div></>}
      {failed && <div className="stack narrow"><p className="note bad">{u.error || 'Reading stopped before it finished.'}</p>{canRetry ? <ActionButton className="btn" action={retryUpload.bind(null, u.id)} busy="Starting">Read it again</ActionButton> : <Link className="btn" href="/rates/upload">Start again</Link>}</div>}
      {u.status === 'saved' && <div className="empty"><h2>This one is saved</h2><p>Its entries are in your rate list, where you can change them.</p><Link className="btn" href="/rates">Open rates</Link></div>}
      {u.status === 'ready' && u.result && <Review id={u.id} data={u.result} destinations={await destinationsOf(v.agencyId)} />}
      </div>
    </>
  );
}
