'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { removeItemAction, saveItemForm } from '@/actions/catalogue';
import type { Result } from '@/actions/result';
import { ActionButton, Message } from './forms';
import { toInput, type ItemForm as Item } from '@/lib/rate-form';
import { ItemFields } from './rate-editor';

export function ItemForm({ id, initial, destinations }: { id: number | null; initial: Item; destinations: string[] }) {
  const [v, setV] = useState(initial);
  const [result, setResult] = useState<Result>();
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveItemForm(id, toInput(v)); setResult(r); if (r.ok) router.push(`/rates?kind=${v.kind}`); }); }}>
      <ItemFields value={v} onChange={setV} destinations={destinations} />
      <Message result={result} />
      <div className="row">
        <button className="btn" disabled={pending}>{pending ? 'Saving' : 'Save'}</button>
        {id && <ActionButton className="btn danger" action={() => removeItemAction(id)} go={`/rates?kind=${v.kind}`} confirm={`Remove ${v.name} from the rate list? Trips already made are not changed.`}>Remove</ActionButton>}
      </div>
    </form>
  );
}
