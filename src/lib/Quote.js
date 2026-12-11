// lib/quote.js — the arithmetic behind a quotation, and nothing else.

import { sessionUid, sessionUser } from './Session';

/* strip commas so "1,50,000" parses as 150000, not 1 */
export const num = (v, d = 0) => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : d;
};

/* ── Defaults ─────────────────────────────────────────────────────── */
export const DOWN_PERCENT_DEFAULT = 20;
export const EMI_MONTHS_DEFAULT = 35;
export const EMI_DAY_DEFAULT = 20;

/* legacy exports, kept so other files that import them don't break */
export const AGREEMENT_PCT = 0.20;
export const REG_CAP = 3000000;
export const REG_PCT = 0.01;
export const REG_FIXED = 30000;
export const BOOKING_DEFAULT = 51000;
export const MUTATION_DEFAULT = 15000;
export const SOCIETY_DEFAULT = 13500;
export const STAMP_PCT_DEFAULT = 6;
export const DOWN_PAYMENT_OPTIONS = ['10%', '20%', '25%'];
export const DOWN_PAYMENT_DEFAULT = '20%';
export const autoRegistration = (total) => (
  total <= REG_CAP ? total * REG_PCT : REG_FIXED
);

export const userUid = (user) => user?.uid || user?.id || sessionUid();

/* ── Dates (local time only; toISOString shifts a day in IST) ─────── */
export const dateIn = (d) => {
  if (!d) return '';
  const x = d.toDate ? d.toDate() : new Date(d);
  if (Number.isNaN(x.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
};

export const dateOut = (s) => (s ? new Date(`${s}T00:00:00`) : null);

/* `offset` months after `base`, on a fixed day, clamped to the month's
   length (day 31 in February becomes 28/29, not 3 March) */
export const monthOnDay = (base, offset, day) => {
  const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(day, last));
};

/* ── Form ─────────────────────────────────────────────────────────── */
/* Area kept as measured, to 2 decimals (no whole-number rounding).
   Number(...) drops trailing zeros: 1200.00 → "1200", 1234.567 → "1234.57" */
const areaText = (v) => (v ? String(Number(Number(v).toFixed(2))) : '');

export function emptyForm({ plotNo = '', areaSqft = 0, projectName = '' } = {}) {
  return {
    quotationDate: dateIn(new Date()),
    customerName: '',
    address: '',
    mouza: '',
    khasra: '',
    plotNumber: plotNo,
    plotSize: areaText(areaSqft),
    projectName,
    ratePerSqFt: '',
    totalPlotAmount: '',
    downPaymentPercent: String(DOWN_PERCENT_DEFAULT),
    downPayment: '',
    emiMonths: String(EMI_MONTHS_DEFAULT),
    emiDay: String(EMI_DAY_DEFAULT),
    saleDeedDate: '',
    totalEdited: false,
    downPaymentEdited: false,
    saleDeedEdited: false,
  };
}

/**
 * total     = size × rate                 (or typed override)
 * down      = total × down%               (or typed override)
 * balance   = total − down
 * emi       = balance ÷ months
 * first EMI = month after the quotation date, on emiDay
 * last EMI  = first EMI + (months − 1) months
 * sale deed = last EMI                    (or typed override)
 */
export function derive(f) {
  const total = f.totalEdited
    ? num(f.totalPlotAmount)
    : num(f.plotSize) * num(f.ratePerSqFt);
  const autoDown = Math.max(0, (total * num(f.downPaymentPercent)) / 100);
  const down = f.downPaymentEdited ? num(f.downPayment) : autoDown;
  const balance = Math.max(0, total - down);

  const months = Math.max(1, Math.floor(num(f.emiMonths)) || 1);
  const day = Math.min(31, Math.max(1, Math.floor(num(f.emiDay)) || EMI_DAY_DEFAULT));
  const emi = balance / months;

  const base = dateOut(f.quotationDate) || new Date();
  const firstEmi = monthOnDay(base, 1, day);
  const lastEmi = monthOnDay(base, months, day);
  const saleDeed = f.saleDeedEdited ? dateOut(f.saleDeedDate) : lastEmi;

  return {
    total, autoDown, down, balance, months, day, emi,
    firstEmi, lastEmi, saleDeed,
  };
}

/* ── Date serialisation ───────────────────────────────────────────── */
const pad = (n, w = 2) => String(n).padStart(w, '0');

const isoLocal = (d) => (d instanceof Date && !Number.isNaN(d.getTime())
  ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    + `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`
  : null);

const DATE_KEYS = [
  'quotationDate', 'bookingDate', 'downPaymentDate', 'saleDeederDate',
  'firstEmiDate', 'lastEmiDate',
];

export const serializeDates = (doc) => {
  const out = { ...doc };
  DATE_KEYS.forEach((k) => { if (k in out) out[k] = isoLocal(out[k]); });
  return out;
};

/* ── Record shape ─────────────────────────────────────────────────────
   Old keys are reused where the meaning is the same (totalPlotAmount,
   downPayment, loanAmount = balance, saleDeederDate) so the existing
   list and Flutter app keep working. finalTotalAmount is the total, so
   anything that still shows it shows something sensible. */
export function toDoc(f, d, user) {
  const stored = sessionUser();
  return {
    customerName: (f.customerName || '').trim(),
    address: (f.address || '').trim(),
    mouza: (f.mouza || '').trim(),
    khasra: (f.khasra || '').trim(),
    projectName: (f.projectName || '').trim(),
    plotNumber: (f.plotNumber || '').trim(),
    plotSize: num(f.plotSize),
    ratePerSqFt: num(f.ratePerSqFt),
    totalPlotAmount: Math.round(d.total),
    downPaymentPercent: num(f.downPaymentPercent),
    downPayment: Math.round(d.down),
    loanAmount: Math.round(d.balance),          // balance payment
    emiMonths: d.months,
    emiDay: d.day,
    emiAmount: Math.round(d.emi),
    finalTotalAmount: Math.round(d.total),
    quotationDate: dateOut(f.quotationDate) || new Date(),
    firstEmiDate: d.firstEmi,
    lastEmiDate: d.lastEmi,
    saleDeederDate: d.saleDeed,                 // real field name, typo and all
    totalEdited: !!f.totalEdited,
    downPaymentEdited: !!f.downPaymentEdited,
    saleDeedEdited: !!f.saleDeedEdited,
    createdByUid: userUid(user),
    createdByName: user?.name || user?.displayName || stored?.name || '',
  };
}

const asDate = (v) => {
  if (!v) return null;
  const x = v.toDate ? v.toDate() : new Date(v);
  return Number.isNaN(x.getTime()) ? null : x;
};

/** Firestore record → plain object for lists and the printout. */
export function fromDoc(data, id) {
  const total = Number(data.totalPlotAmount) || 0;
  const down = Number(data.downPayment) || 0;
  const balance = Number(data.loanAmount) || 0;
  return {
    id,
    customerName: data.customerName || '',
    mobileNumber: data.mobileNumber || '',          // old records only
    address: data.address || '',
    mouza: data.mouza || '',
    khasra: data.khasra || '',
    projectName: data.projectName || '',
    plotNumber: data.plotNumber || '',
    plotSize: Number(data.plotSize) || 0,
    ratePerSqFt: Number(data.ratePerSqFt) || 0,
    totalPlotAmount: total,
    downPayment: down,
    downPaymentPercent: data.downPaymentPercent != null
      ? Number(data.downPaymentPercent)
      : (total > 0 && down > 0 ? Math.round((down / total) * 100) : DOWN_PERCENT_DEFAULT),
    loanAmount: balance,
    balanceAmount: balance,
    emiMonths: Number(data.emiMonths) || EMI_MONTHS_DEFAULT,
    emiDay: Number(data.emiDay) || EMI_DAY_DEFAULT,
    emiAmount: Number(data.emiAmount) || 0,
    finalTotalAmount: Number(data.finalTotalAmount) || total,
    quotationDate: asDate(data.quotationDate) || new Date(),
    firstEmiDate: asDate(data.firstEmiDate),
    lastEmiDate: asDate(data.lastEmiDate),
    saleDeederDate: asDate(data.saleDeederDate),
    totalEdited: data.totalEdited,
    downPaymentEdited: data.downPaymentEdited,
    saleDeedEdited: data.saleDeedEdited,
    createdByUid: data.createdByUid || data.employeeId || '',
    createdByName: data.createdByName || '',
  };
}

/** An existing record back into form state, for editing. */
export function toForm(q) {
  return {
    ...emptyForm(),
    quotationDate: dateIn(q.quotationDate),
    customerName: q.customerName,
    address: q.address,
    mouza: q.mouza || '',
    khasra: q.khasra || '',
    projectName: q.projectName,
    plotNumber: q.plotNumber,
    plotSize: areaText(q.plotSize),
    ratePerSqFt: String(q.ratePerSqFt || ''),
    totalPlotAmount: String(q.totalPlotAmount || 0),
    downPaymentPercent: String(q.downPaymentPercent ?? DOWN_PERCENT_DEFAULT),
    downPayment: String(q.downPayment || 0),
    emiMonths: String(q.emiMonths ?? EMI_MONTHS_DEFAULT),
    emiDay: String(q.emiDay ?? EMI_DAY_DEFAULT),
    saleDeedDate: dateIn(q.saleDeederDate),
    /* old records have no flags: keep their saved numbers as overrides */
    totalEdited: q.totalEdited ?? true,
    downPaymentEdited: q.downPaymentEdited ?? true,
    saleDeedEdited: q.saleDeedEdited ?? !!q.saleDeederDate,
  };
}