import { BuilderPage } from '@/components/builder-page';
import { requireViewer } from '@/lib/session';
export const metadata = { title: 'New trip' };
export default async function NewTrip() {
  const v = await requireViewer();
  return <><div className="head"><h1>New trip</h1></div><BuilderPage viewer={v} initial={{ title: '', destination: '', start_date: '', nights: 3, adults: 2, children: 0, pets: '', travellers: [], items: [], days: [], inclusions: '', exclusions: '', notes: '', discount: 0 }} /></>;
}
