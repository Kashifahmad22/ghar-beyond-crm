export type Kind = 'hotel' | 'vehicle' | 'activity';
export type Basis = 'room_night' | 'day' | 'trip' | 'person' | 'group';
export type Role = 'owner' | 'staff';

export type Rate = {
  room_type: string; meal_plan: string; food: string; route: string; basis: Basis;
  valid_from: string | null; valid_to: string | null;
  amount: number; extra_adult: number | null; child_bed: number | null; child_no_bed: number | null;
};

export type Adjust = { type: 'flat' | 'percent'; value: number }; // flat: paise. percent: 12.5 means 12.5%
export type PricingRules = { markup: Record<Kind, Adjust>; commission: Adjust };

export type TripItem = {
  id: string; kind: Kind | 'other';
  itemId?: number; option?: string;
  label: string;
  day: number; // 1 is the first day of the trip
  units: number; // nights for a hotel, days for a vehicle
  qty: number; // rooms, vehicles or people
  extraAdults: number; childBed: number; childNoBed: number;
  amount?: number; // paise, only for 'other'
};

export type PriceLine = { id: string; label: string; cost: number; net: number };
export type Price = {
  lines: PriceLine[]; cost: number; net: number; commission: number; discount: number;
  taxable: number; gstRate: number; gst: number; roundOff: number; total: number; warnings: string[];
};
export type PublicPrice = Pick<Price, 'taxable' | 'gstRate' | 'gst' | 'roundOff' | 'total'>;

export type Day = { title: string; description: string };
export type Traveller = { name: string; gender: string; age: string };

/** What a picker may know about a catalogue entry. No amounts, ever. */
export type CatalogueChoice = {
  id: number; kind: Kind; destination: string; area: string; name: string; stars: number | null; seats: number | null;
  description: string; options: { key: string; label: string; basis: Basis }[];
};
