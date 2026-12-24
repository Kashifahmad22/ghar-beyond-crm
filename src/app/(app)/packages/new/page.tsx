import { PackageForm } from '@/components/package-form';
import { requireOwner } from '@/lib/session';
export const metadata = { title: 'New package' };
export default async function NewPackage() { await requireOwner(); return <><div className="head"><h1>New package</h1></div><div className="sheet narrow"><PackageForm id={null} initial={{ title: '', destination: '', nights: 3, days: [], inclusions: '', exclusions: '' }} /></div></>; }
