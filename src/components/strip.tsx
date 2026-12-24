import { addDays, date } from '@/lib/format';
import type { TripItem } from '@/lib/types';

type Bar = { key: string; kind: string; label: string; from: number; span: number };
/** The trip at a glance: one column a day, and a dashed gap wherever a night has no hotel. */
export function Strip({ start, nights, items }: { start: string; nights: number; items: Pick<TripItem, 'id' | 'kind' | 'label' | 'day' | 'units' | 'option'>[] }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
  const days = nights + 1;
  const bars: Bar[] = items.filter((i) => i.kind !== 'other' && i.day <= days).map((i) => {
    const span = i.kind === 'hotel' || (i.kind === 'vehicle' && i.option?.includes('"day"')) ? i.units : 1;
    return { key: i.id, kind: i.kind, label: i.label, from: i.day, span: Math.min(span, days - i.day + 1) };
  });
  const covered = new Set(bars.filter((b) => b.kind === 'hotel').flatMap((b) => Array.from({ length: b.span }, (_, n) => b.from + n)));
  for (let n = 1; n <= nights; n++) if (!covered.has(n)) bars.push({ key: `gap${n}`, kind: 'hotel gap', label: 'No hotel', from: n, span: 1 });
  const rows: Bar[][] = [];
  for (const kind of ['hotel', 'vehicle', 'activity']) {
    const group: Bar[][] = [];
    for (const b of bars.filter((x) => x.kind.startsWith(kind)).sort((x, y) => x.from - y.from)) {
      const free = group.find((r) => r.every((x) => x.from + x.span <= b.from || b.from + b.span <= x.from));
      if (free) free.push(b); else group.push([b]);
    }
    rows.push(...group);
  }
  return (
    <div className="strip" tabIndex={0} role="region" aria-label="Trip by day"><div className="strip-grid" style={{ gridTemplateColumns: `repeat(${days}, minmax(5.5rem, 1fr))` }}>
      {Array.from({ length: days }, (_, n) => <div key={n} className="strip-day" style={{ gridColumn: n + 1, gridRow: 1 }}><b>Day {n + 1}</b>{date(addDays(start, n)).replace(/ \d{4}$/, '')}</div>)}
      {rows.flatMap((r, y) => r.map((b) => <div key={b.key} title={b.label} className={`strip-bar ${b.kind}`} style={{ gridColumn: `${b.from} / span ${b.span}`, gridRow: y + 2 }}><span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', width: 0, minWidth: '100%' }}>{b.label}</span></div>))}
    </div></div>
  );
}
