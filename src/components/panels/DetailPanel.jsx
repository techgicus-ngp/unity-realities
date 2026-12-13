import React, { useCallback, useEffect, useRef, useState } from 'react';
import { plotSqft, plotSqm } from '../../lib/plotArea';
import { straightSides } from '../../lib/geometry';
import { STATUS } from '../../theme/status';
import { MONO, SANS } from '../../theme/tokens';

/* Light "paper" panel. Header / scroll body / footer; rail on laptop,
   corner-docked chip/card on tablet and phone. Measures itself and
   reports the band it occupies through onReserve.

   SHARED LINKS: onQuote, setStatus, onAssignCustomer and onOwnerName
   arrive as null there. Nothing here asks whether it is a share — it
   just doesn't draw a control it has no handler for.

   OWNER (sanctioned layout only)
     customer          the person attached to this plot, or null
     customers         picker list from the not-sanctioned layout
     takenOwnerIds     Set of customer ids already allocated to OTHER
                       plots. Those owners are hidden from the picker.
     onAssignCustomer  (customer | null) => void, null = no control
     onOwnerName       (name: string) => void — called with the picked
                       person's name (or '' on Remove) so the parent can
                       write it into the plot's doc.ownerName field */
const HAIR = 'rgba(20, 24, 32, 0.11)';
const HAIR_SOFT = 'rgba(20, 24, 32, 0.06)';
const TEXT_MAIN = '#161B24';
const TEXT_MUTED = '#6B7280';
const TEXT_FAINT = '#8A93A0';
const ACCENT = '#2C5A4F';
const ACCENT_DEEP = '#23483F';
const ACCENT_BG = 'rgba(44, 90, 79, 0.07)';
const FIELD = 'rgba(255, 255, 255, 0.5)';
const PAPER = 'rgba(255, 255, 255, 0.94)';

const DOCK_BP = 1024;   // at or below this the panel docks to a corner

const BLANK_OWNER = {
  id: '', name: '', phone: '', email: '', address: '', oldPlot: '',
};

/* Area exactly as stored — not rounded to a whole number.
   Shown with 2 decimals, e.g. 1,145.80 */
const fmtArea = (v) => (Number.isFinite(v) ? v : 0).toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default function DetailPanel({
  plot, status, setStatus, onClose, onQuote, latLng, onReserve,
  customer = null, customers = null, onAssignCustomer = null,
  onOwnerName = null,
  takenOwnerIds = null,
}) {
  const [collapsed, setCollapsed] = useState(true);
  const [side, setSide] = useState('right');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);   // owner details being filled in
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [dock, setDock] = useState(
    () => typeof window !== 'undefined'
      && window.matchMedia(`(max-width: ${DOCK_BP}px)`).matches,
  );
  const boxRef = useRef(null);
  const reserveRef = useRef(onReserve);

  useEffect(() => { reserveRef.current = onReserve; }, [onReserve]);

  /* a new plot starts with the picker shut */
  useEffect(() => {
    setPicking(false);
    setQ('');
    setError('');
    setSaving(false);
    setForm(null);
  }, [plot && plot.name]);

  /* rail or dock — same breakpoint the stylesheet uses */
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia(`(max-width: ${DOCK_BP}px)`);
    const onChange = (e) => setDock(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  /* Tell the map what it can't have. Measured, not declared. Nothing is
     reserved for a closed chip. */
  useEffect(() => {
    const send = reserveRef.current;
    if (!send) return undefined;
    const el = boxRef.current;
    if (!plot || !el) { send({ right: 0, bottom: 0 }); return undefined; }

    const measure = () => {
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      if (dock) {
        if (collapsed) { send({ right: 0, bottom: 0 }); return; }
        if (side === 'right' && r.width <= vw * 0.62) {
          send({ right: Math.round(Math.max(vw - r.left, 0)), bottom: 0 });
        } else {
          send({ right: 0, bottom: Math.round(Math.max(vh - r.top, 0)) });
        }
        return;
      }

      send({
        right: r.height > vh * 0.55 ? Math.round(Math.max(vw - r.left, 0)) : 0,
        bottom: 0,
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [plot, dock, collapsed, side]);

  /* give the space back when the panel goes away for good */
  useEffect(() => () => {
    if (reserveRef.current) reserveRef.current({ right: 0, bottom: 0 });
  }, []);

  const toggle = useCallback(() => setCollapsed((v) => !v), []);
  const flip = useCallback(() => setSide((s) => (s === 'right' ? 'left' : 'right')), []);

  /* Attach / detach the owner, and store the name into ownerName.
     onAssignCustomer may return a promise (Firestore write). If it
     rejects (e.g. owner already allocated elsewhere) the picker stays
     open and the message is shown. Remove clears the owner. */
  const assignOwner = useCallback(async (c) => {
    setError('');
    setSaving(true);
    try {
      if (onAssignCustomer) await onAssignCustomer(c);
      if (onOwnerName) onOwnerName(c && c.name ? String(c.name).trim() : '');
      setPicking(false);
      setQ('');
      setForm(null);
    } catch (e) {
      setError(
        (e && e.message) || 'Could not save the owner. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }, [onAssignCustomer, onOwnerName]);

  if (!plot) return null;

  const sides = straightSides(plot.sides);
  const st = status[plot.name] || 'available';
  const stMeta = STATUS[st];

  const doc = plot.doc || {};
  /* stored values, same as the admin — calculated only if missing */
  const sqm = plotSqm(plot);
  const sqft = plotSqft(plot);

  const figures = [
    { label: 'Area', value: fmtArea(sqft), unit: 'sq ft' },
    { label: 'Area', value: fmtArea(sqm), unit: 'm²' },
    { label: 'Frontage', value: sides[sides.length - 1].toFixed(2), unit: 'm' },
    { label: 'Perimeter', value: plot.sides.reduce((s, v) => s + v, 0).toFixed(2), unit: 'm' },
  ];

  /* The Owner row shows the attached person's name when there is one,
     otherwise whatever ownerName already holds. Blank fields stay off. */
  const ownerValue = (customer && customer.name) || doc.ownerName;

  const details = [
    ['Dimensions', doc.dimensions],
    ['Facing', doc.facing],
    ['Owner', ownerValue],
    /* the owner box below shows the owner's phone, so don't repeat it */
    ['Phone', customer && customer.phone ? '' : doc.contactPhone, 'tel'],
    ['Notes', doc.notes],
  ].filter(([, v]) => v && String(v).trim());

  /* The rest of the attached owner's record (name is in the Owner row). */
  const customerRows = customer ? [
    ['Phone', customer.phone, 'tel'],
    ['Email', customer.email, 'mailto'],
    ['Address', customer.address],
    ['Old plot', customer.oldPlot],
  ].filter(([, v]) => v && String(v).trim()) : [];

  /* Owners already allocated to another plot are not offered again.
     The owner attached to THIS plot is never in takenOwnerIds (the
     parent leaves the current plot out), so Change owner still works. */
  const normName = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const normPhone = (s) => String(s || '').replace(/\D/g, '').slice(-10);
  const isTaken = (c) => !!takenOwnerIds && (
    takenOwnerIds.has(String(c.id))
    || (!!c.oldPlot && takenOwnerIds.has(`old:${c.oldPlot}`))
    || (!!c.name && takenOwnerIds.has(`name:${normName(c.name)}`))
    || (normPhone(c.phone).length === 10 && takenOwnerIds.has(`phone:${normPhone(c.phone)}`))
  );
  const available = (customers || []).filter((c) => !isTaken(c));

  const setF = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  /* validate the details, then store them on the plot */
  const saveForm = () => {
    const name = String(form.name || '').trim();
    const email = String(form.email || '').trim();
    if (!name) { setError('Enter the customer name.'); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    assignOwner({
      ...form,
      name,
      email,
      phone: String(form.phone || '').trim(),
    });
  };

  const pickList = available.filter((c) => (
    `${c.name} ${c.phone} ${c.oldPlot} ${c.address}`
      .toLowerCase()
      .includes(q.trim().toLowerCase())
  ));

  const pinLabel = doc.layoutName
    ? `Plot ${plot.name} — ${doc.layoutName}`
    : `Plot ${plot.name}`;

  const coordText = latLng
    ? `${latLng.lat.toFixed(6)}, ${latLng.lng.toFixed(6)}`
    : null;

  const mapUrl = latLng
    ? `https://www.google.com/maps/search/?api=1&query=${latLng.lat.toFixed(6)},${latLng.lng.toFixed(6)}`
    : null;

  const more = details.length + customerRows.length + (latLng ? 1 : 0)
    + (onAssignCustomer && !customer ? 1 : 0);

  const showQuick = !!(mapUrl || onQuote);
  const showFoot = !!(onQuote || setStatus);

  return (
    <>
      <style>{`
        @keyframes panelIn {
          from { transform: translateX(16px); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        @keyframes dockIn {
          from { transform: translateY(12px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }

        .pp {
          position: absolute;
          top: 14px; right: 14px;
          width: 324px;
          max-height: calc(100% - 28px);
          display: flex;
          flex-direction: column;
          background: ${PAPER};
          border: 1px solid ${HAIR};
          border-radius: 14px;
          box-shadow:
            0 1px 2px rgba(20, 24, 32, 0.08),
            0 16px 40px -12px rgba(20, 24, 32, 0.28);
          z-index: 12;
          box-sizing: border-box;
          overflow: hidden;
          animation: panelIn 0.28s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
          .pp {
            background: rgba(255, 255, 255, 0.8);
            -webkit-backdrop-filter: blur(20px) saturate(160%);
            backdrop-filter: blur(20px) saturate(160%);
          }
        }
        .pp::before {
          content: ''; position: absolute; left: 0; top: 0; bottom: 0;
          width: 3px; background: var(--st); opacity: 0.9;
        }

        .pp-head {
          flex: 0 0 auto;
          display: flex; align-items: center; gap: 10px;
          padding: 13px 12px 13px 18px;
          border-bottom: 1px solid ${HAIR_SOFT};
        }
        .pp-title { min-width: 0; }
        .pp-id { display: flex; align-items: baseline; gap: 7px; min-width: 0; }
        .pp-pre {
          font-family: ${SANS}; font-size: 12px; font-weight: 500;
          color: ${TEXT_FAINT}; flex: 0 0 auto;
        }
        .pp-name {
          font-family: ${MONO}; font-size: 26px; font-weight: 600;
          color: ${TEXT_MAIN}; line-height: 1.05; letter-spacing: -0.02em;
          font-variant-numeric: tabular-nums;
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .pp-status {
          display: inline-flex; align-items: center; gap: 6px; margin-top: 6px;
          font-family: ${SANS}; font-size: 12px; font-weight: 500;
          color: ${TEXT_MUTED}; white-space: nowrap;
        }
        .pp-status i {
          width: 6px; height: 6px; border-radius: 50%;
          background: var(--st); flex: 0 0 auto;
        }
        .pp-mini {
          display: none; flex: 0 0 auto;
          font-family: ${MONO}; font-size: 12.5px; font-weight: 600;
          color: ${TEXT_MAIN}; font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .pp-mini em { font-style: normal; font-weight: 500; color: ${TEXT_FAINT}; }
        .pp-sep { display: none; width: 1px; height: 24px; background: ${HAIR}; flex: 0 0 auto; }

        .pp-quick {
          display: none; flex: 0 0 auto;
          border: 1px solid ${HAIR}; border-radius: 9px;
          overflow: hidden; background: ${FIELD};
        }
        .pp-quick > * {
          width: 36px; height: 32px; border: none; background: none;
          border-left: 1px solid ${HAIR_SOFT};
          display: flex; align-items: center; justify-content: center;
          color: ${ACCENT}; cursor: pointer; text-decoration: none;
          -webkit-tap-highlight-color: transparent; touch-action: manipulation;
          transition: background 0.14s ease;
        }
        .pp-quick > *:first-child { border-left: none; }
        .pp-quick > *:hover { background: ${ACCENT_BG}; }
        .pp-quick > *:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: -2px; }

        .pp-tools { flex: 0 0 auto; margin-left: auto; display: flex; align-items: center; }
        .pp-btn {
          flex: 0 0 auto;
          background: none; border: none; color: ${TEXT_FAINT}; cursor: pointer;
          width: 30px; height: 30px; border-radius: 8px;
          display: flex; align-items: center; justify-content: center; gap: 3px;
          line-height: 1;
          -webkit-tap-highlight-color: transparent; touch-action: manipulation;
          transition: background 0.14s ease, color 0.14s ease;
        }
        .pp-btn:hover { background: rgba(20,24,32,0.05); color: ${TEXT_MAIN}; }
        .pp-btn:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 1px; }
        .pp-min { width: auto; min-width: 30px; padding: 0 6px; }
        .pp-count {
          font-family: ${SANS}; font-size: 11px; font-weight: 600;
          font-variant-numeric: tabular-nums;
        }
        .pp-flip { display: none; }

        .pp-body {
          flex: 1 1 auto; min-height: 0;
          overflow-y: auto; -webkit-overflow-scrolling: touch;
          overscroll-behavior: contain;
          padding: 14px 16px 16px 18px;
        }

        .pp-figs {
          display: grid; grid-template-columns: 1fr 1fr;
          border: 1px solid ${HAIR}; border-radius: 10px;
          background: ${FIELD}; overflow: hidden;
        }
        .pp-fig {
          padding: 9px 12px; min-width: 0;
          border-top: 1px solid ${HAIR_SOFT};
          border-left: 1px solid ${HAIR_SOFT};
        }
        .pp-fig:nth-child(-n+2) { border-top: none; }
        .pp-fig:nth-child(odd) { border-left: none; }
        .pp-fig-k {
          font-family: ${SANS}; font-size: 11px; font-weight: 500;
          color: ${TEXT_FAINT}; margin-bottom: 2px;
        }
        .pp-fig-v {
          font-family: ${MONO}; font-size: 15px; font-weight: 600; color: ${TEXT_MAIN};
          font-variant-numeric: tabular-nums;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .pp-fig-u {
          font-family: ${SANS}; font-size: 11px; font-weight: 500;
          color: ${TEXT_FAINT}; margin-left: 4px;
        }

        .pp-rows { margin-top: 14px; }
        .pp-row {
          display: grid; grid-template-columns: 76px 1fr; gap: 12px;
          padding: 8px 0; border-top: 1px solid ${HAIR_SOFT};
        }
        .pp-row:first-child { border-top: none; padding-top: 2px; }
        .pp-row-k {
          font-family: ${SANS}; font-size: 12px; font-weight: 500;
          color: ${TEXT_FAINT}; padding-top: 1px;
        }
        .pp-row-v {
          font-family: ${MONO}; font-size: 12.5px; color: ${TEXT_MAIN};
          min-width: 0; word-break: break-word; line-height: 1.5;
        }
        .pp-row-v a { color: ${ACCENT}; text-decoration: none; }
        .pp-row-v a:hover { text-decoration: underline; }

        /* ---- owner attached from the not-sanctioned layout ---- */
        .pp-cust {
          margin-top: 14px; padding: 10px 12px 12px;
          border: 1px solid rgba(44, 90, 79, 0.3); border-radius: 10px;
          background: ${ACCENT_BG};
        }
        .pp-cust-h {
          font-family: ${SANS}; font-size: 11px; font-weight: 600;
          letter-spacing: 0.06em; text-transform: uppercase; color: ${ACCENT};
          margin-bottom: 6px;
        }
        .pp-cust .pp-row:first-of-type { border-top: none; padding-top: 2px; }
        .pp-cust-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
        .pp-cust-btn {
          padding: 7px 12px; border-radius: 8px; cursor: pointer;
          border: 1px solid rgba(44, 90, 79, 0.4); background: ${FIELD}; color: ${ACCENT};
          font-family: ${SANS}; font-size: 12px; font-weight: 600;
          -webkit-tap-highlight-color: transparent; touch-action: manipulation;
        }
        .pp-cust-btn:hover { background: ${ACCENT_BG}; }
        .pp-cust-btn:disabled { opacity: 0.55; cursor: default; }
        .pp-cust-btn[data-solid="1"] { background: ${ACCENT}; color: #fff; border-color: ${ACCENT}; }
        .pp-cust-btn[data-solid="1"]:hover { background: ${ACCENT_DEEP}; }
        .pp-cust-btn[data-quiet="1"] { color: ${TEXT_MUTED}; border-color: ${HAIR}; }
        .pp-cust-in {
          width: 100%; box-sizing: border-box; padding: 9px 10px; margin-top: 4px;
          font-family: ${SANS}; font-size: 16px; color: ${TEXT_MAIN};
          border: 1px solid ${HAIR}; border-radius: 8px; background: #fff;
        }
        .pp-cust-in:focus { outline: 2px solid ${ACCENT}; outline-offset: -1px; }
        .pp-cust-lbl {
          display: block; margin-top: 8px;
          font-family: ${SANS}; font-size: 11px; font-weight: 600; color: ${TEXT_MUTED};
        }
        .pp-cust-list { max-height: 190px; overflow-y: auto; margin-top: 6px; }
        .pp-cust-item {
          display: block; width: 100%; text-align: left; margin-top: 6px;
          padding: 8px 10px; border: 1px solid ${HAIR}; border-radius: 9px;
          background: #fff; cursor: pointer;
          -webkit-tap-highlight-color: transparent; touch-action: manipulation;
        }
        .pp-cust-item:hover { background: ${ACCENT_BG}; border-color: rgba(44, 90, 79, 0.35); }
        .pp-cust-item:disabled { opacity: 0.55; cursor: default; }
        .pp-cust-n {
          display: block; font-family: ${SANS}; font-size: 12.5px; font-weight: 600;
          color: ${TEXT_MAIN}; line-height: 1.3;
        }
        .pp-cust-s {
          display: block; font-family: ${MONO}; font-size: 11px; color: ${TEXT_FAINT};
          line-height: 1.4; margin-top: 2px; word-break: break-word;
        }
        .pp-cust-empty {
          font-family: ${SANS}; font-size: 12px; color: ${TEXT_FAINT};
          padding: 10px 2px;
        }
        .pp-cust-err {
          font-family: ${SANS}; font-size: 12px; color: #B3261E;
          padding: 8px 2px 0; line-height: 1.4;
        }

        .pp-loc {
          display: flex; align-items: center; gap: 11px;
          margin-top: 14px; padding: 10px 12px;
          border: 1px solid ${HAIR}; border-radius: 10px; background: ${FIELD};
          text-decoration: none; cursor: pointer;
          -webkit-tap-highlight-color: transparent; touch-action: manipulation;
          transition: background 0.14s ease, border-color 0.14s ease;
        }
        .pp-loc:hover { background: ${ACCENT_BG}; border-color: rgba(44, 90, 79, 0.35); }
        .pp-loc:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 1px; }
        .pp-loc-i { flex: 0 0 auto; color: ${ACCENT}; }
        .pp-loc-t { min-width: 0; }
        .pp-loc-n {
          display: block; font-family: ${SANS}; font-size: 12.5px; font-weight: 600;
          color: ${TEXT_MAIN}; line-height: 1.3;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .pp-loc-v {
          display: block; font-family: ${MONO}; font-size: 11px; color: ${TEXT_FAINT};
          font-variant-numeric: tabular-nums; line-height: 1.4; margin-top: 2px;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .pp-loc-go { margin-left: auto; flex: 0 0 auto; color: ${TEXT_FAINT}; }

        .pp-foot {
          flex: 0 0 auto;
          padding: 12px 16px calc(14px + env(safe-area-inset-bottom, 0px)) 18px;
          border-top: 1px solid ${HAIR_SOFT};
        }
        .pp-cta {
          width: 100%; padding: 11px 14px; background: ${ACCENT}; border: none;
          border-radius: 9px; color: #FFFFFF;
          font-family: ${SANS}; font-size: 13.5px; font-weight: 600;
          letter-spacing: 0.005em; cursor: pointer;
          box-shadow: 0 1px 2px rgba(20, 24, 32, 0.16);
          transition: background 0.14s ease, transform 0.1s ease;
          -webkit-tap-highlight-color: transparent; touch-action: manipulation;
        }
        .pp-cta:hover { background: ${ACCENT_DEEP}; }
        .pp-cta:active { transform: translateY(1px); }
        .pp-cta:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }

        /* ---- laptop and up: the rail ---- */
        @media (min-width: ${DOCK_BP + 1}px) {
          .pp[data-collapsed="1"] { max-height: none; }
          .pp[data-collapsed="1"] .pp-body,
          .pp[data-collapsed="1"] .pp-foot { display: none; }
          .pp[data-collapsed="1"] .pp-head { border-bottom: none; }
        }
        @media (min-width: ${DOCK_BP + 1}px) and (max-width: 1240px) {
          .pp { width: 302px; }
          .pp-name { font-size: 24px; }
        }

        /* ---- tablet and phone: docked to a corner ---- */
        @media (max-width: ${DOCK_BP}px) {
          .pp {
            top: auto; left: auto;
            right: 12px;
            bottom: calc(12px + env(safe-area-inset-bottom, 0px));
            width: min(344px, calc(100vw - 24px));
            max-height: min(62vh, 470px);
            box-shadow:
              0 1px 2px rgba(10, 14, 20, 0.12),
              0 14px 32px -10px rgba(10, 14, 20, 0.4);
            animation: dockIn 0.24s cubic-bezier(0.16, 1, 0.3, 1);
            transition: max-height 0.26s cubic-bezier(0.16, 1, 0.3, 1);
          }
          .pp[data-side="left"] { left: 12px; right: auto; }

          .pp[data-collapsed="1"] { width: auto; max-height: none; }
          .pp[data-collapsed="1"] .pp-body,
          .pp[data-collapsed="1"] .pp-foot { display: none; }
          .pp[data-collapsed="1"] .pp-head {
            border-bottom: none; padding: 8px 8px 8px 16px;
          }
          .pp[data-collapsed="1"] .pp-title { display: flex; align-items: center; gap: 10px; }
          .pp[data-collapsed="1"] .pp-status { margin-top: 0; }
          .pp[data-collapsed="1"] .pp-mini { display: block; }
          .pp[data-collapsed="1"] .pp-sep { display: block; }
          .pp[data-collapsed="1"] .pp-quick { display: flex; }
          .pp[data-collapsed="1"] .pp-name { font-size: 19px; }

          .pp-head { padding: 10px 10px 10px 16px; }
          .pp-name { font-size: 22px; }
          .pp-flip { display: flex; }

          .pp-body { padding: 13px 14px 14px 16px; }
          .pp-fig-v { font-size: 14px; }
          .pp-foot { padding: 11px 14px calc(13px + env(safe-area-inset-bottom, 0px)) 16px; }
        }

        @media (max-width: 430px) {
          .pp { right: 9px; bottom: calc(9px + env(safe-area-inset-bottom, 0px)); }
          .pp[data-side="left"] { left: 9px; }
          .pp[data-collapsed="1"] .pp-status span { display: none; }
          .pp[data-collapsed="1"] .pp-head { padding: 8px 6px 8px 14px; }
          .pp[data-collapsed="1"] .pp-title { gap: 9px; }
          .pp-quick > * { width: 34px; }
          .pp-row { grid-template-columns: 68px 1fr; gap: 10px; }
        }

        @media (max-height: 460px) and (max-width: 900px) {
          .pp { width: min(320px, calc(100vw - 24px)); max-height: 84vh; }
        }

        @media (prefers-reduced-motion: reduce) {
          .pp { animation: none; transition: none; }
          .pp-cta, .pp-btn, .pp-loc, .pp-quick > * { transition: none; }
        }
      `}</style>

      <div
        className="pp"
        key={plot.name}
        ref={boxRef}
        style={{ '--st': stMeta.dot }}
        data-collapsed={collapsed ? '1' : '0'}
        data-side={side}
        role="dialog"
        aria-label={`Plot ${plot.name}`}
      >
        <div className="pp-head">
          <div className="pp-title">
            <div className="pp-id">
              <span className="pp-pre">Plot</span>
              <span className="pp-name">{plot.name}</span>
            </div>
            <span className="pp-status">
              <i />
              <span>{stMeta.label}</span>
            </span>
          </div>

          <span className="pp-sep" />
          <span className="pp-mini">
            {fmtArea(sqft)}
            <em> sq ft</em>
          </span>

          {showQuick && (
            <div className="pp-quick">
              {mapUrl && (
                <a
                  href={mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open location in Google Maps"
                  aria-label={`Open location of ${pinLabel} in Google Maps`}
                >
                  <svg
                    width="15" height="15" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                  >
                    <path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 0 1 16 0z" />
                    <circle cx="12" cy="10" r="2.6" />
                  </svg>
                </a>
              )}
              {onQuote && (
                <button
                  type="button"
                  onClick={onQuote}
                  title="Build quotation"
                  aria-label="Build quotation"
                >
                  <svg
                    width="15" height="15" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                  >
                    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                    <path d="M14 3v5h5M9 13h6M9 17h4" />
                  </svg>
                </button>
              )}
            </div>
          )}

          <div className="pp-tools">
            <button
              type="button"
              className="pp-btn pp-flip"
              onClick={flip}
              title={side === 'right' ? 'Move to left corner' : 'Move to right corner'}
              aria-label={side === 'right' ? 'Move panel to left corner' : 'Move panel to right corner'}
            >
              <svg
                width="15" height="15" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
              >
                <path d="M8 7 4 11l4 4M16 7l4 4-4 4M4 11h16" />
              </svg>
            </button>
            <button
              type="button"
              className="pp-btn pp-min"
              onClick={toggle}
              aria-expanded={!collapsed}
              title={collapsed ? 'Show full record' : 'Collapse'}
              aria-label={collapsed ? `Show full record, ${more} more fields` : 'Collapse'}
            >
              <svg
                width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.2"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                style={{ transform: collapsed ? 'none' : 'rotate(180deg)' }}
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
              {collapsed && more > 0 && <span className="pp-count">{more}</span>}
            </button>
            <button
              type="button"
              className="pp-btn"
              onClick={onClose}
              aria-label="Close plot details"
            >
              <svg
                width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.2"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="pp-body">
          <div className="pp-figs">
            {figures.map((f, i) => (
              <div className="pp-fig" key={i}>
                <div className="pp-fig-k">{f.label}</div>
                <div className="pp-fig-v">
                  {f.value}
                  <span className="pp-fig-u">{f.unit}</span>
                </div>
              </div>
            ))}
          </div>

          {details.length > 0 && (
            <div className="pp-rows">
              {details.map(([label, value, kind]) => (
                <div className="pp-row" key={label}>
                  <span className="pp-row-k">{label}</span>
                  <span className="pp-row-v">
                    {kind === 'tel'
                      ? <a href={`tel:${String(value).replace(/\s+/g, '')}`}>{value}</a>
                      : value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* ── OWNER: sanctioned layout only ────────────────────────
              Drawn when an owner is already attached, or when there is
              a handler to attach one. Owners already allocated to other
              plots are hidden from the picker (takenOwnerIds). */}
          {/* {(customer || onAssignCustomer) && (
            <div className="pp-cust">
              <div className="pp-cust-h">Owner</div>

              {customerRows.map(([label, value, kind]) => (
                <div className="pp-row" key={label}>
                  <span className="pp-row-k">{label}</span>
                  <span className="pp-row-v">
                    {kind === 'tel' && (
                      <a href={`tel:${String(value).replace(/\s+/g, '')}`}>{value}</a>
                    )}
                    {kind === 'mailto' && <a href={`mailto:${value}`}>{value}</a>}
                    {kind !== 'tel' && kind !== 'mailto' && value}
                  </span>
                </div>
              ))}

              {!customer && !picking && !form && (
                <div className="pp-cust-empty">
                  No owner attached to this plot yet.
                </div>
              )}

              {onAssignCustomer && !picking && !form && (
                <div className="pp-cust-actions">
                  <button
                    type="button"
                    className="pp-cust-btn"
                    data-solid={customer ? '0' : '1'}
                    disabled={saving}
                    onClick={() => { setError(''); setPicking(true); }}
                  >
                    {customer ? 'Change owner' : '+ Add Owner'}
                  </button>
                  {customer && (
                    <button
                      type="button"
                      className="pp-cust-btn"
                      disabled={saving}
                      onClick={() => { setError(''); setForm({ ...customer }); }}
                    >
                      Edit details
                    </button>
                  )}
                  {customer && (
                    <button
                      type="button"
                      className="pp-cust-btn"
                      data-quiet="1"
                      disabled={saving}
                      onClick={() => assignOwner(null)}
                    >
                      {saving ? 'Removing…' : 'Remove'}
                    </button>
                  )}
                </div>
              )}

              {onAssignCustomer && picking && (
                <div>
                  <input
                    className="pp-cust-in"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search name, phone or old plot"
                    autoFocus
                  />
                  <div className="pp-cust-list">
                    {pickList.length === 0 && (
                      <div className="pp-cust-empty">
                        {(customers || []).length === 0
                          ? 'No owners found in the not sanctioned layout.'
                          : available.length === 0
                            ? 'All owners are already allocated to plots.'
                            : 'No owner matches.'}
                      </div>
                    )}
                    {pickList.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="pp-cust-item"
                        disabled={saving}
                        onClick={() => { setError(''); assignOwner(c); }}
                      >
                        <span className="pp-cust-n">
                          {c.name} · old plot {c.oldPlot}
                        </span>
                        <span className="pp-cust-s">
                          {[c.phone, c.email, c.address].filter(Boolean).join(' · ') || '—'}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="pp-cust-actions">
                    <button
                      type="button"
                      className="pp-cust-btn"
                      data-quiet="1"
                      disabled={saving}
                      onClick={() => { setPicking(false); setQ(''); setError(''); }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="pp-cust-btn"
                      disabled={saving}
                      onClick={() => {
                        setError('');
                        setPicking(false);
                        setQ('');
                        setForm({ ...BLANK_OWNER });
                      }}
                    >
                      Type details manually
                    </button>
                  </div>
                </div>
              )}

              {onAssignCustomer && form && !picking && (
                <div>
                  {available.length > 0 && (
                    <button
                      type="button"
                      className="pp-cust-btn"
                      data-quiet="1"
                      disabled={saving}
                      onClick={() => { setError(''); setPicking(true); }}
                    >
                      Choose from customer list
                    </button>
                  )}
                  <label className="pp-cust-lbl" htmlFor="own-name">Customer name</label>
                  <input
                    id="own-name"
                    className="pp-cust-in"
                    value={form.name || ''}
                    onChange={setF('name')}
                    placeholder="Full name"
                    autoFocus
                  />
                  <label className="pp-cust-lbl" htmlFor="own-phone">Mobile number</label>
                  <input
                    id="own-phone"
                    className="pp-cust-in"
                    type="tel"
                    inputMode="tel"
                    value={form.phone || ''}
                    onChange={setF('phone')}
                    placeholder="10-digit mobile number"
                  />
                  <label className="pp-cust-lbl" htmlFor="own-email">Email</label>
                  <input
                    id="own-email"
                    className="pp-cust-in"
                    type="email"
                    inputMode="email"
                    value={form.email || ''}
                    onChange={setF('email')}
                    placeholder="name@example.com"
                  />
                  <div className="pp-cust-actions">
                    <button
                      type="button"
                      className="pp-cust-btn"
                      data-solid="1"
                      disabled={saving}
                      onClick={saveForm}
                    >
                      {saving ? 'Saving…' : 'Save owner'}
                    </button>
                    <button
                      type="button"
                      className="pp-cust-btn"
                      data-quiet="1"
                      disabled={saving}
                      onClick={() => { setForm(null); setError(''); }}
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}

              {error && <div className="pp-cust-err" role="alert">{error}</div>}
            </div>
          )} */}

          {latLng && (
            <a
              className="pp-loc"
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open location of ${pinLabel} in Google Maps`}
            >
              <svg
                className="pp-loc-i"
                width="15" height="15" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
              >
                <path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 0 1 16 0z" />
                <circle cx="12" cy="10" r="2.6" />
              </svg>
              <span className="pp-loc-t">
                <span className="pp-loc-n">{pinLabel}</span>
                <span className="pp-loc-v">{coordText}</span>
              </span>
              <svg
                className="pp-loc-go"
                width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
              >
                <path d="M7 17 17 7M9 7h8v8" />
              </svg>
            </a>
          )}
        </div>

        {showFoot && (
          <div className="pp-foot">
            {onQuote && (
              <button type="button" className="pp-cta" onClick={onQuote}>
                Build quotation
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}