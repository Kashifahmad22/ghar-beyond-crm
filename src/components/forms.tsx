'use client';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import type { Result } from '@/actions/result';
import { shrinkPhoto } from '@/lib/shrink';

type Outcome = Result<{ id?: number }>;

/** Keeps what was typed when the server says no. */
export function ActionForm({ action, submit, busy, children, reset, go, maxMb, className = 'fields' }: {
  action: (f: FormData) => Promise<Outcome>; submit: string; busy?: string; children: ReactNode; reset?: boolean; go?: string; maxMb?: number; className?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Outcome>();
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setResult(undefined);
    start(async () => {
      try {
        const file = data.get('file');
        if (maxMb && file instanceof File) {
          const ready = await shrinkPhoto(file);
          if (ready.size > maxMb * 1024 * 1024) return setResult({ ok: false, error: `This file is over ${maxMb} MB. Split it or save it smaller.` });
          data.set('file', ready);
        }
        const r = await action(data);
        setResult(r);
        if (r?.ok && reset) form.current?.reset();
        if (r?.ok && go) router.push(go.endsWith("/") ? go + (r.id ?? "") : go);
      } catch (err) {
        if (err && typeof err === 'object' && 'digest' in err) throw err;
        setResult({ ok: false, error: 'The server did not answer. Check the connection and try again.' });
      }
    });
  };
  return (
    <form ref={form} onSubmit={onSubmit} className="stack">
      <div className={className}>{children}</div>
      <Message result={result} />
      <button className="btn" disabled={pending} aria-busy={pending}>{pending ? (busy ?? 'Saving') : submit}</button>
    </form>
  );
}
export function Message({ result }: { result?: Outcome }) {
  return <div aria-live="polite">{result && !result.ok ? <p className="note bad">{result.error}</p> : result?.ok && result.message ? <p className="note good">{result.message}</p> : null}</div>;
}
/** One click, one action. Asks first when `confirm` is given. */
export function ActionButton({ action, children, confirm, go, className = 'btn quiet', busy }: {
  action: () => Promise<Outcome>; children: ReactNode; confirm?: string; go?: string; className?: string; busy?: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Outcome>();
  const router = useRouter();
  const run = () => {
    if (confirm && !window.confirm(confirm)) return;
    start(async () => {
      const r = await action();
      if (!r) return; // the server is already sending the browser elsewhere
      setResult(r);
      if (r.ok && go) router.push(go.endsWith("/") ? go + (r.id ?? "") : go);
      else if (r.ok) router.refresh();
    });
  };
  return <><button type="button" className={className} onClick={run} disabled={pending} aria-busy={pending}>{pending && busy ? busy : children}</button><Message result={result} /></>;
}
export function Field({ label, w = 'w12', hint, children }: { label: string; w?: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className={`field ${w}`}><label htmlFor={id}>{label}</label>{children(id)}{hint && <span className="hint">{hint}</span>}</div>;
}
/** Exists because a page rendered on the server cannot hand Field a function. */
export const Color = ({ label, name, value }: { label: string; name: string; value: string }) =>
  <Field label={label} w="w6">{(id) => <input id={id} type="color" name={name} defaultValue={value} />}</Field>;
export function Text({ label, name, value, w, type = 'text', hint, required, area, ...rest }: {
  label: string; name: string; value?: string | number; w?: string; type?: string; hint?: string; required?: boolean; area?: boolean; [k: string]: unknown;
}) {
  return <Field label={label} w={w} hint={hint}>{(id) => area
    ? <textarea id={id} name={name} defaultValue={value} {...rest} />
    : <input id={id} name={name} type={type} defaultValue={value} required={required} {...rest} />}</Field>;
}
export function Select({ label, name, value, w, options, hint }: { label: string; name: string; value?: string; w?: string; hint?: string; options: (string | [string, string])[] }) {
  return <Field label={label} w={w} hint={hint}>{(id) => <select id={id} name={name} defaultValue={value}>{options.map((o) => { const [v, t] = typeof o === 'string' ? [o, o || 'Not set'] : o; return <option key={v} value={v}>{t}</option>; })}</select>}</Field>;
}
