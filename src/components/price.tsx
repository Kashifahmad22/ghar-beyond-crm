import { rupees } from '@/lib/format';
import type { Price, PublicPrice } from '@/lib/types';
/** Draws whatever it was given. Staff are only ever given the public part. */
export function Sums({ price: p }: { price: Price | PublicPrice }) {
  return (
    <dl className="sums">
      {'cost' in p && <><dt>Actual cost</dt><dd>{rupees(p.cost)}</dd><dt>Markup</dt><dd>{rupees(p.net - p.cost)}</dd><dt>Commission</dt><dd>{rupees(p.commission)}</dd>
        {p.discount > 0 && <><dt>Discount</dt><dd>−{rupees(p.discount)}</dd></>}
        <dt className="strong">You earn</dt><dd className="strong">{rupees(p.taxable - p.cost)}</dd></>}
      <dt className="rule">Package price</dt><dd className="rule">{rupees(p.taxable)}</dd>
      {p.gst > 0 && <><dt>GST {p.gstRate}%</dt><dd>{rupees(p.gst)}</dd></>}
      {p.roundOff !== 0 && <><dt>Round off</dt><dd>{rupees(p.roundOff)}</dd></>}
    </dl>
  );
}
