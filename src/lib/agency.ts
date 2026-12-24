import { currentBrand } from './brand';
import { one, type Db } from './db';
import { DEFAULT_RULES } from './pricing';
import type { PricingRules } from './types';

export type Agency = {
  id: number; is_host: boolean; active: boolean; name: string; tagline: string; phone: string; email: string; website: string;
  address: string; state: string; gstin: string; logo: Buffer | null; logo_mime: string | null;
  color_primary: string; color_accent: string; gst_rate: number; sac: string; pricing: PricingRules;
  terms: string; cancellation: string; documents: string; payment_details: string; quote_prefix: string; invoice_prefix: string;
};
export async function getAgency(id: number, db?: Db): Promise<Agency> {
  const a = currentBrand((await one<Agency>('select * from agencies where id = $1', [id], db))!);
  return { ...a, pricing: { ...DEFAULT_RULES, ...a.pricing, markup: { ...DEFAULT_RULES.markup, ...a.pricing.markup } } };
}
/** GST may be charged only by a registered business. */
export const gstRateFor = (a: Agency) => (a.gstin ? a.gst_rate : 0);

export const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
