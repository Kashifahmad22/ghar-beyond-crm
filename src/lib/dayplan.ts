import { writeDays, type PlanFacts } from './gemini';
import type { StoredItem } from './quotes';
import type { Day } from './types';

export function planFacts(t: { destination: string; nights: number; children: number; items: StoredItem[]; days: Day[] }): PlanFacts {
  return {
    destination: t.destination, children: t.children > 0,
    days: Array.from({ length: t.nights + 1 }, (_, n) => {
      const day = n + 1;
      const stay = t.items.find((i) => i.kind === 'hotel' && i.day <= day && day < i.day + i.units);
      const place = (i?: StoredItem) => (i ? [i.info?.name ?? i.label, i.info?.area].filter(Boolean).join(', ') : '');
      return {
        day, title: t.days[n]?.title ?? '', stay: place(stay),
        activities: t.items.filter((i) => i.kind === 'activity' && i.day === day).map((i) => ({ name: place(i), description: i.info?.description ?? '' })),
        travel: t.items.filter((i) => i.kind === 'vehicle' && i.day === day).map((i) => [i.label, i.info?.option].filter(Boolean).join(', ')),
      };
    }),
  };
}

/** Used when Gemini is unavailable, so a plan can always be built. */
export function plainDays(f: PlanFacts): Day[] {
  return f.days.map((d, n) => {
    const first = n === 0, last = n === f.days.length - 1;
    const names = d.activities.map((a) => a.name);
    const title = d.title || (first ? `Arrival in ${f.destination}` : last ? 'Departure' : names[0] ? names.slice(0, 2).join(' and ') : 'Day at leisure');
    const text = [
      first && 'Arrive and check in.',
      ...d.activities.map((a) => a.description || `Visit ${a.name}.`),
      !first && !last && !names.length && 'Free time to explore at your own pace.',
      last && !first && 'Check out and begin the journey home.',
      d.stay && `Night at ${d.stay}.`,
    ].filter(Boolean).join(' ');
    return { title, description: text };
  });
}

/** Fills only the days nobody has written yet. */
export async function buildDays(t: Parameters<typeof planFacts>[0]): Promise<{ days: Day[]; byGemini: boolean }> {
  const facts = planFacts(t);
  const empty = facts.days.some((_, n) => !t.days[n]?.description);
  if (!empty) return { days: t.days.slice(0, t.nights + 1), byGemini: false };
  let drafted: Day[], byGemini = true;
  try { drafted = await writeDays(facts); } catch (e) {
    console.error('Day plan written without Gemini:', e instanceof Error ? e.message : e);
    drafted = plainDays(facts); byGemini = false;
  }
  return { byGemini, days: drafted.map((d, n) => (t.days[n]?.description ? t.days[n] : { title: t.days[n]?.title || d.title, description: d.description })) };
}

type Trip = Parameters<typeof planFacts>[0];
/** After an edit, clears the text of the days whose hotel, activities or place in the trip changed, so it is written afresh. */
export function clearChangedDays(before: Trip, after: Trip): Day[] {
  const facts = (t: Trip) => planFacts(t).days.map((d, n, all) => ({ text: JSON.stringify([t.destination, d.stay, d.activities, d.travel]), last: n === all.length - 1 }));
  const a = facts(before), b = facts(after);
  return b.map((d, n) => {
    const now = after.days[n] ?? { title: '', description: '' };
    if (!a[n]) return now.description === (before.days[n]?.description ?? '') ? { title: now.title, description: '' } : now;
    if (d.last !== a[n].last) return { title: '', description: '' };
    return d.text === a[n].text ? now : { title: now.title, description: '' };
  });
}
