// lib/plotArea.js — plot area exactly as the admin saved it.

import { SQFT } from './units';

const toNum = (v) => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
};

/* Area in m² as stored on the plot (doc.area, else plot.area). */
export const plotSqm = (plot) => {
  if (!plot) return 0;
  const fromDoc = toNum(plot.doc?.area);
  if (Number.isFinite(fromDoc) && fromDoc > 0) return fromDoc;
  const own = toNum(plot.area);
  return Number.isFinite(own) ? own : 0;
};

/* Area in sq ft as stored by the admin (areaSqFt).
   Calculated from m² only when the record has no stored value. */
export const plotSqft = (plot) => {
  if (!plot) return 0;
  const stored = [plot.doc?.areaSqFt, plot.areaSqFt]
    .map(toNum)
    .find((n) => Number.isFinite(n) && n > 0);
  if (stored !== undefined) return stored;
  return plotSqm(plot) * SQFT;
};