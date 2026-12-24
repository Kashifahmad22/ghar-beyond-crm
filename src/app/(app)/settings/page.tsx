import Link from 'next/link';
import { saveBrand, savePricing, saveTexts } from '@/actions/admin';
import { ActionForm, Field, Select, Text } from '@/components/forms';
import { getAgency, STATES } from '@/lib/agency';
import { requireOwner } from '@/lib/session';
import type { Adjust } from '@/lib/types';
export const metadata = { title: 'Settings' };
const TABS = [['brand', 'Brand'], ['pricing', 'Pricing and GST'], ['texts', 'Terms and documents']];
export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const v = await requireOwner();
  const a = await getAgency(v.agencyId);
  const tab = TABS.find(([t]) => t === 'x') ? '' : ((await searchParams).tab ?? 'brand');
  const adjust = (key: string, label: string, x: Adjust, unit: string, hint?: string) => <>
    <Text label={label} name={key} type="number" min={0} step="any" w="w6" value={x.type === 'flat' ? x.value / 100 : x.value} hint={hint} />
    <Select label="Counted as" name={`${key}_type`} w="w6" value={x.type} options={[['flat', `₹ ${unit}`], ['percent', '% of the rate']]} /></>;
  const missing = [!a.gstin && 'GSTIN, so GST is not added yet', !a.state && 'State', !a.cancellation && 'Cancellation policy', !a.terms && 'Terms and conditions', !a.payment_details && 'Payment details'].filter(Boolean);
  return (
    <div className="narrow">
      <div className="head"><h1>Settings</h1></div>
      {missing.length > 0 && <div className="note warn" style={{ marginBottom: 'var(--s5)' }}><p className="strong">Still empty</p><ul>{missing.map((m) => <li key={String(m)}>{m}</li>)}</ul></div>}
      <nav className="tabs" aria-label="Settings">{TABS.map(([t, l]) => <Link key={t} href={`/settings?tab=${t}`} aria-current={t === tab ? 'page' : undefined}>{l}</Link>)}</nav>
      {tab === 'brand' && <ActionForm key="b" action={saveBrand} submit="Save brand">
        <Text label="Company name" name="name" w="w6" value={a.name} required /><Text label="Tagline" name="tagline" w="w6" value={a.tagline} />
        <Text label="Phone" name="phone" w="w6" value={a.phone} /><Text label="Email" name="email" w="w6" value={a.email} /><Text label="Website" name="website" w="w6" value={a.website} />
        <Select label="State" name="state" w="w6" value={a.state} options={['', ...STATES]} /><Text label="Address" name="address" value={a.address} />
        <Text label="Logo" name="logo" type="file" w="w6" accept="image/png,image/jpeg" hint={a.logo ? 'A logo is set. Choose a file to replace it.' : 'PNG or JPG, up to 2 MB.'} />
        <Text label="Prefix for numbers" name="quote_prefix" w="w6" value={a.quote_prefix} maxLength={5} hint="GB gives GB-2026-0001." />
        <Field label="Main colour" w="w6">{(id) => <input id={id} type="color" name="color_primary" defaultValue={a.color_primary} />}</Field>
        <Field label="Accent colour" w="w6">{(id) => <input id={id} type="color" name="color_accent" defaultValue={a.color_accent} />}</Field>
      </ActionForm>}
      {tab === 'pricing' && <ActionForm key="p" action={savePricing} submit="Save pricing">
        <p className="w12 field muted">Markup is added to every actual rate before anyone else sees a price. {v.isHost && 'Other agencies are charged your rate plus this markup.'}</p>
        {adjust('hotel', 'Hotel markup', a.pricing.markup.hotel, 'per room per night')}{adjust('vehicle', 'Vehicle markup', a.pricing.markup.vehicle, 'per day or trip')}{adjust('activity', 'Activity markup', a.pricing.markup.activity, 'per person or group')}
        {adjust('commission', 'Commission', a.pricing.commission, 'per booking', 'Added once to the whole trip.')}
        <Text label="GSTIN" name="gstin" w="w6" value={a.gstin} hint="GST is added only when this is filled in." /><Text label="GST rate, %" name="gst_rate" w="w3" type="number" min={0} max={28} step="any" value={a.gst_rate} /><Text label="SAC" name="sac" w="w3" value={a.sac} />
        <p className="w12 field muted small">Ask your accountant which GST rate and SAC apply to your packages.</p>
      </ActionForm>}
      {tab === 'texts' && <ActionForm key="t" action={saveTexts} submit="Save texts">
        <p className="w12 field muted">One point per line. An empty box is left off the PDF.</p>
        <Text label="Documents to carry" name="documents" value={a.documents} area /><Text label="Cancellation policy" name="cancellation" value={a.cancellation} area /><Text label="Terms and conditions" name="terms" value={a.terms} area rows={8} />
        <Text label="Payment details on the invoice" name="payment_details" value={a.payment_details} area hint="Bank account or UPI ID." />
      </ActionForm>}
    </div>
  );
}
