// lib/plotArea.js — plot area exactly as the admin saved it.
// Nothing is calculated: sq m and sq ft are both shown as stored.

const toNum = (v) => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
};

/* first positive number among the given values */
const firstStored = (values) => {
  const hit = values.map(toNum).find((n) => Number.isFinite(n) && n > 0);
  return hit ?? 0;
};

/* Area in m² as stored on the plot (doc.area, else plot.area). */
export const plotSqm = (plot) => {
  if (!plot) return 0;
  return firstStored([plot.doc?.area, plot.area]);
};

/* Area in sq ft as stored by the admin. The doc is checked first, since
   that is what the admin edits. Add the admin's field name here if it
   uses a different one. */
const SQFT_KEYS = ['areaSqFt', 'areaSqft', 'sqft', 'sqFt', 'areaInSqft', 'area_sqft'];

export const plotSqft = (plot) => {
  if (!plot) return 0;
  return firstStored([
    ...SQFT_KEYS.map((k) => plot.doc?.[k]),
    ...SQFT_KEYS.map((k) => plot[k]),
  ]);
};