'use client';
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { CatalogueChoice } from '@/lib/types';

/** A searchable dropdown, grouped by area. */
export function Combo({ label, choices, onPick, placeholder }: { label: string; choices: CatalogueChoice[]; onPick: (c: CatalogueChoice) => void; placeholder: string }) {
  const id = useId();
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [at, setAt] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return choices.filter((c) => { const t = `${c.name} ${c.area} ${c.destination} ${c.stars ?? ''} star`.toLowerCase(); return words.every((w) => t.includes(w)); }).slice(0, 80);
  }, [q, choices]);
  const pick = (c?: CatalogueChoice) => { if (!c) return; onPick(c); setQ(''); setOpen(false); };
  const move = (n: number) => { setOpen(true); setAt(n); requestAnimationFrame(() => listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })); };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(open ? Math.min(at + 1, found.length - 1) : 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(Math.max(at - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (open) pick(found[at]); }
    else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <div className="field w12"><label htmlFor={id}>{label}</label>
      <div className="combo">
        <input id={id} role="combobox" autoComplete="off" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open && found[at] ? `${id}-${found[at].id}` : undefined}
          value={q} placeholder={placeholder} onFocus={() => { setOpen(true); setAt(0); }} onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }} onKeyDown={key} />
        {open && <ul id={`${id}-list`} role="listbox" aria-label={label} ref={listRef} onMouseDown={(e) => e.preventDefault()}>
          {found.length === 0 && <li className="muted">{choices.length ? 'Nothing matches that.' : 'Nothing in the rate list for this destination yet.'}</li>}
          {found.map((c, n) => [
            (n === 0 || found[n - 1].area !== c.area) && <li key={`a${n}`} className="area" role="presentation">{c.area || c.destination}</li>,
            <li key={c.id} id={`${id}-${c.id}`} role="option" aria-selected={n === at} onMouseEnter={() => setAt(n)} onClick={() => pick(c)}>{c.name} <span className="muted small">{[c.stars && `${c.stars} star`, c.seats && `${c.seats} seats`].filter(Boolean).join(', ')}</span></li>,
          ])}
        </ul>}
      </div>
    </div>
  );
}
