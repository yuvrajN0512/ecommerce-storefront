/** How long delivery takes, worded the same way everywhere it is shown.
 *
 *  Two things can answer the question and they do not always agree. A rate
 *  carries a rough `2-4 days`; a delivery estimate rule works out real dates
 *  against the shop's own working days, cutoff and holidays. The rule is the
 *  better answer, so it wins wherever it exists -- and the day counts remain
 *  the fallback, because a shop with no rule has promised no date and should
 *  not pretend to one.
 *
 *  This lives apart from any component on purpose. The bag and the checkout
 *  both ask, and when each decided for itself they drifted: the bag said
 *  "About 2-4 days" while the checkout said "Arrives Tue 17 - Fri 20 Nov" for
 *  the same basket.
 */

export type DeliveryTiming = {
 estimated_min_days?: number | null;
 estimated_max_days?: number | null;
 delivery_estimate?: {
  dispatch_date: string;
  earliest_date: string;
  latest_date: string;
  cutoff_time: string;
 } | null;
};

const DAY = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

function readDate(iso: string | undefined) {
 if (!iso) return null;
 // Noon, so a timezone shift either way cannot move it to the day before.
 const when = new Date(`${iso}T12:00:00`);
 return Number.isNaN(when.getTime()) ? null : when;
}

/** "Tue 17 – Fri 20 Nov", or "2–4 days", or '' when nothing was promised. */
export function deliveryEstimate(quote: DeliveryTiming | null | undefined) {
 const dated = quote?.delivery_estimate;
 const earliest = readDate(dated?.earliest_date), latest = readDate(dated?.latest_date);
 if (latest) {
  return earliest && earliest.getTime() !== latest.getTime()
   ? `${DAY.format(earliest)} – ${DAY.format(latest)}`
   : DAY.format(latest);
 }
 const soonest = quote?.estimated_min_days, slowest = quote?.estimated_max_days;
 if (!slowest) return '';
 return soonest && soonest !== slowest ? `${soonest}–${slowest} days` : `${slowest} days`;
}

/** Whether that wording is a date rather than a count, so a caller can say
 *  "Arrives Tue 17 Nov" instead of "Estimated 2-4 days after dispatch". */
export function isDated(quote: DeliveryTiming | null | undefined) {
 return Boolean(quote?.delivery_estimate?.latest_date);
}
