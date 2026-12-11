// import React, {
//   useCallback, useEffect, useMemo, useRef, useState,
// } from 'react';

// import DetailPanel from '../panels/DetailPanel';
// import QuotationModal from '../modals/QuotationModal';
// import PlanMap from '../map/PlanMap';
// import { LayersIcon } from './icons';

// import { useMapLayout } from '../../hooks/useMapLayout';
// import { useAuth } from '../../context/Authcontext';
// import { plotsForCustomer } from '../../lib/customerPlots';
// import { CANVAS, HAIR, MONO, MUTED, SANS } from '../../theme/tokens';
// import {
//   GOLD, GOLD_LINE, INK, INK_SOFT, NAVY_2, NAVY_3,
// } from '../../theme/compare';

// /* PlanMap calls onReady() unguarded, so it must always be a function.
//    Module level, so its identity never changes. */
// const noop = () => {};

// const NO_RESERVE = { right: 0, bottom: 0 };

// const overlay = {
//   position: 'absolute', inset: 0, zIndex: 50, display: 'grid',
//   placeItems: 'center', background: CANVAS, fontFamily: MONO,
//   fontSize: 13, textAlign: 'center', padding: 24,
// };

// /**
//  * One layout inside the compare page: its own map, selection, plot panel
//  * and quotation. Nothing here is shared with the other pane except what
//  * the page hands down (the search text and the quotations).
//  *
//  *   data       { layout, status, title } is lifted to the page
//  *   matches    lifted too, for the hit chips under the search box
//  */
// export default function PlanPane({
//   mapId, spec, query, quotes, selected, onSelect, onMatches, onData,
// }) {
//   const { user } = useAuth();
//   const mapRef = useRef(null);
//   const [quoting, setQuoting] = useState(false);
//   const [reserve, setReserve] = useState(NO_RESERVE);

//   const { layout, status, setStatus, error, loading } = useMapLayout(mapId);
//   const title = layout ? layout.meta.title : '';

//   const matches = useMemo(
//     () => plotsForCustomer(layout, query, quotes),
//     [layout, query, quotes],
//   );

//   useEffect(() => { onMatches(matches); }, [matches, onMatches]);
//   useEffect(() => { onData({ layout, status, title }); }, [layout, status, title, onData]);

//   const selPlot = selected && layout ? layout.byName.get(selected) : null;
//   const selLL = selPlot ? layout.toLL(selPlot.c[0], selPlot.c[1]) : null;

//   /* a plot number that exists in the other layout only */
//   useEffect(() => {
//     if (selected && layout && !layout.byName.has(selected)) onSelect(null);
//   }, [selected, layout, onSelect]);

//   useEffect(() => { setQuoting(false); }, [selected]);

//   const pick = useCallback(
//     (name) => onSelect(!name || name === selected ? null : name),
//     [onSelect, selected],
//   );

//   /* DetailPanel measures its own footprint and reports it; PlanMap frames
//      the plot in what is left. Only a real change is stored, so a stream of
//      identical reports cannot re-render the map. */
//   const onReserve = useCallback((r) => {
//     setReserve((cur) => (
//       cur.right === (r.right || 0) && cur.bottom === (r.bottom || 0)
//         ? cur
//         : { right: r.right || 0, bottom: r.bottom || 0 }
//     ));
//   }, []);

//   const searching = query.trim().length > 0;

//   return (
//     <section
//       style={{
//         position: 'relative', minWidth: 0, minHeight: 0, display: 'flex',
//         flexDirection: 'column', overflow: 'hidden', background: CANVAS,
//         border: `1px solid ${GOLD_LINE}`, borderRadius: 14,
//         boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
//       }}
//     >
//       <header style={{
//         flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 10,
//         padding: '10px 14px', minWidth: 0,
//         background: `linear-gradient(180deg, ${NAVY_3}, ${NAVY_2})`,
//         borderBottom: `1px solid ${GOLD_LINE}`,
//       }}>
//         <LayersIcon style={{ color: GOLD, flex: '0 0 auto' }} />
//         <div style={{
//           fontFamily: SANS, fontSize: 17, fontWeight: 600, letterSpacing: '0.07em',
//           textTransform: 'uppercase', color: INK, whiteSpace: 'nowrap',
//           overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
//         }}>
//           Layout {spec.letter}
//           <span style={{ color: INK_SOFT }}> — </span>
//           <span style={{ color: GOLD }}>{title || spec.label}</span>
//         </div>
//         <span style={{
//           marginLeft: 'auto', flex: '0 0 auto', font: `500 11px/1 ${MONO}`,
//           color: spec.color, border: `1px solid ${spec.color}`, borderRadius: 999,
//           padding: '5px 9px', whiteSpace: 'nowrap',
//         }}>
//           {spec.label}
//         </span>
//         {searching && matches && (
//           <span style={{
//             flex: '0 0 auto', font: `600 11px/1 ${MONO}`, color: '#1A1208',
//             background: GOLD, borderRadius: 999, padding: '5px 9px', whiteSpace: 'nowrap',
//           }}>
//             {matches.size} plot{matches.size === 1 ? '' : 's'}
//           </span>
//         )}
//       </header>

//       <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
//         {layout && (
//           <PlanMap
//             mapKey={`pane-${spec.letter}`}
//             layout={layout}
//             mapRef={mapRef}
//             selected={selected}
//             onSelect={pick}
//             highlight={matches}
//             status={status}
//             reserve={reserve}
//             onReady={noop}
//           />
           
//         )}

//         {searching && matches && (
//           <div style={{
//             position: 'absolute', top: 10, left: 14, zIndex: 8, pointerEvents: 'none',
//             display: 'flex', alignItems: 'center', gap: 12, maxWidth: 'calc(100% - 90px)',
//             padding: '8px 12px', borderRadius: 10,
//             background: 'rgba(10,18,38,0.88)', border: `1px solid ${GOLD_LINE}`,
//             font: `500 12px/1 ${MONO}`, color: INK, whiteSpace: 'nowrap',
//           }}>
//             <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
//               <i style={{ width: 13, height: 13, borderRadius: 3, background: GOLD, flex: '0 0 auto' }} />
//               <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
//                 Customer plot ({query.trim()})
//               </span>
//             </span>
//             <span style={{ display: 'flex', alignItems: 'center', gap: 7, flex: '0 0 auto' }}>
//               <i style={{
//                 width: 13, height: 13, borderRadius: 3, background: '#F1ECE2',
//                 border: `1px solid ${HAIR}`,
//               }} />
//               Available plot
//             </span>
//           </div>
//         )}

//         <DetailPanel
//           plot={selPlot}
//           status={status}
//           setStatus={setStatus}
//           latLng={selLL}
//           onClose={() => onSelect(null)}
//           onQuote={() => setQuoting(true)}
//           onReserve={onReserve}
//         />

//         {layout && error && (
//           <div style={{
//             position: 'absolute', left: 14, right: 14, bottom: 14, zIndex: 6,
//             fontFamily: MONO, fontSize: 11, color: '#E0A33C', textAlign: 'center',
//             pointerEvents: 'none',
//           }}>
//             {error}
//           </div>
//         )}

//         {loading && <div style={{ ...overlay, color: MUTED }}>Reading {spec.label.toLowerCase()} map…</div>}

//         {!loading && !layout && (
//           <div style={{ ...overlay, color: '#E0A33C' }}>
//             Nothing to draw for the {spec.label.toLowerCase()} layout.
//             {error ? <><br />{error}</> : null}
//           </div>
//         )}
//       </div>

//       {quoting && selPlot && (
//         <QuotationModal
//           plot={selPlot}
//           user={user}
//           projectName={title}
//           onClose={() => setQuoting(false)}
//         />
//       )}
//     </section>
//   );
// }





























































// import React, {
//   useCallback, useEffect, useMemo, useRef, useState,
// } from 'react';

// import DetailPanel from '../panels/DetailPanel';
// import QuotationModal from '../modals/QuotationModal';
// import PlanMap from '../map/PlanMap';
// import { LayersIcon } from './icons';

// import { useMapLayout } from '../../hooks/useMapLayout';
// import { useAuth } from '../../context/Authcontext';
// import { plotsForCustomer } from '../../lib/customerPlots';
// import { CANVAS, HAIR, MONO, MUTED, SANS } from '../../theme/tokens';
// import {
//   GOLD, GOLD_LINE, INK, INK_SOFT, NAVY_2, NAVY_3,
// } from '../../theme/compare';

// /* PlanMap calls onReady() unguarded, so it must always be a function.
//    Module level, so its identity never changes. */
// const noop = () => {};

// const NO_RESERVE = { right: 0, bottom: 0 };

// const overlay = {
//   position: 'absolute', inset: 0, zIndex: 50, display: 'grid',
//   placeItems: 'center', background: CANVAS, fontFamily: MONO,
//   fontSize: 13, textAlign: 'center', padding: 24,
// };

// /**
//  * One layout inside the compare page: its own map, selection, plot panel
//  * and quotation.
//  *
//  *   data       { layout, status, title } is lifted to the page
//  *   matches    lifted too, for the hit chips under the search box
//  *
//  * CUSTOMER ASSIGNMENT (sanctioned pane only)
//  *   canAssign  true only for the SANCTIONED pane
//  *   customers  list built from the NOT-sanctioned layout
//  *              [{ id, oldPlot, name, phone, address }]
//  *   assigned   { [sanctionedPlotName]: customer }
//  *   onAssign   (plotName, customer | null) => void
//  *
//  * The quotation always receives the SANCTIONED plot, so area, rate and
//  * every total are calculated from the sanctioned plot, never the old one.
//  */
// export default function PlanPane({
//   mapId, spec, query, quotes, selected, onSelect, onMatches, onData,
//   canAssign = false, customers = null, assigned = null, onAssign = null,
// }) {
//   const { user } = useAuth();
//   const mapRef = useRef(null);
//   const [quoting, setQuoting] = useState(false);
//   const [reserve, setReserve] = useState(NO_RESERVE);

//   const { layout, status, setStatus, error, loading } = useMapLayout(mapId);
//   const title = layout ? layout.meta.title : '';

//   /* Search also finds a sanctioned plot through the customer assigned to
//      it, so typing a customer's name lights up their NEW plot too. */
//   const matches = useMemo(() => {
//     const base = plotsForCustomer(layout, query, quotes);
//     const q = (query || '').trim().toLowerCase();
//     if (!canAssign || !assigned || !q) return base;
//     const extra = Object.entries(assigned)
//       .filter(([, c]) => c && `${c.name} ${c.phone}`.toLowerCase().includes(q))
//       .map(([plotName]) => plotName);
//     if (!extra.length) return base;
//     return new Set([...(base || []), ...extra]);
//   }, [layout, query, quotes, canAssign, assigned]);

//   useEffect(() => { onMatches(matches); }, [matches, onMatches]);
//   useEffect(() => { onData({ layout, status, title }); }, [layout, status, title, onData]);

//   const selPlot = selected && layout ? layout.byName.get(selected) : null;
//   const selLL = selPlot ? layout.toLL(selPlot.c[0], selPlot.c[1]) : null;
//   const customer = canAssign && assigned && selected ? assigned[selected] || null : null;

//   /* a plot number that exists in the other layout only */
//   useEffect(() => {
//     if (selected && layout && !layout.byName.has(selected)) onSelect(null);
//   }, [selected, layout, onSelect]);

//   useEffect(() => { setQuoting(false); }, [selected]);

//   const pick = useCallback(
//     (name) => onSelect(!name || name === selected ? null : name),
//     [onSelect, selected],
//   );

//   /* DetailPanel measures its own footprint and reports it. */
//   const onReserve = useCallback((r) => {
//     setReserve((cur) => (
//       cur.right === (r.right || 0) && cur.bottom === (r.bottom || 0)
//         ? cur
//         : { right: r.right || 0, bottom: r.bottom || 0 }
//     ));
//   }, []);

//   /* No handler, no control: the not-sanctioned pane gets null here, so
//      DetailPanel draws no "Add customer" at all. */
//   const onAssignCustomer = useMemo(() => (
//     canAssign && onAssign && selected
//       ? (c) => onAssign(selected, c)
//       : null
//   ), [canAssign, onAssign, selected]);

//   const searching = query.trim().length > 0;

//   return (
//     <section
//       style={{
//         position: 'relative', minWidth: 0, minHeight: 0, display: 'flex',
//         flexDirection: 'column', overflow: 'hidden', background: CANVAS,
//         border: `1px solid ${GOLD_LINE}`, borderRadius: 14,
//         boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
//       }}
//     >
//       <header style={{
//         flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 10,
//         padding: '10px 14px', minWidth: 0,
//         background: `linear-gradient(180deg, ${NAVY_3}, ${NAVY_2})`,
//         borderBottom: `1px solid ${GOLD_LINE}`,
//       }}>
//         <LayersIcon style={{ color: GOLD, flex: '0 0 auto' }} />
//         <div style={{
//           fontFamily: SANS, fontSize: 17, fontWeight: 600, letterSpacing: '0.07em',
//           textTransform: 'uppercase', color: INK, whiteSpace: 'nowrap',
//           overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
//         }}>
//           Layout {spec.letter}
//           <span style={{ color: INK_SOFT }}> — </span>
//           <span style={{ color: GOLD }}>{title || spec.label}</span>
//         </div>
//         <span style={{
//           marginLeft: 'auto', flex: '0 0 auto', font: `500 11px/1 ${MONO}`,
//           color: spec.color, border: `1px solid ${spec.color}`, borderRadius: 999,
//           padding: '5px 9px', whiteSpace: 'nowrap',
//         }}>
//           {spec.label}
//         </span>
//         {searching && matches && (
//           <span style={{
//             flex: '0 0 auto', font: `600 11px/1 ${MONO}`, color: '#1A1208',
//             background: GOLD, borderRadius: 999, padding: '5px 9px', whiteSpace: 'nowrap',
//           }}>
//             {matches.size} plot{matches.size === 1 ? '' : 's'}
//           </span>
//         )}
//       </header>

//       <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
//         {layout && (
//           <PlanMap
//             mapKey={`pane-${spec.letter}`}
//             layout={layout}
//             mapRef={mapRef}
//             selected={selected}
//             onSelect={pick}
//             highlight={matches}
//             status={status}
//             reserve={reserve}
//             onReady={noop}
//           />
//         )}

//         {searching && matches && (
//           <div style={{
//             position: 'absolute', top: 10, left: 14, zIndex: 8, pointerEvents: 'none',
//             display: 'flex', alignItems: 'center', gap: 12, maxWidth: 'calc(100% - 90px)',
//             padding: '8px 12px', borderRadius: 10,
//             background: 'rgba(10,18,38,0.88)', border: `1px solid ${GOLD_LINE}`,
//             font: `500 12px/1 ${MONO}`, color: INK, whiteSpace: 'nowrap',
//           }}>
//             <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
//               <i style={{ width: 13, height: 13, borderRadius: 3, background: GOLD, flex: '0 0 auto' }} />
//               <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
//                 Customer plot ({query.trim()})
//               </span>
//             </span>
//             <span style={{ display: 'flex', alignItems: 'center', gap: 7, flex: '0 0 auto' }}>
//               <i style={{
//                 width: 13, height: 13, borderRadius: 3, background: '#F1ECE2',
//                 border: `1px solid ${HAIR}`,
//               }} />
//               Available plot
//             </span>
//           </div>
//         )}

//         <DetailPanel
//           plot={selPlot}
//           status={status}
//           setStatus={setStatus}
//           latLng={selLL}
//           onClose={() => onSelect(null)}
//           onQuote={() => setQuoting(true)}
//           onReserve={onReserve}
//           customer={customer}
//           customers={canAssign ? customers : null}
//           onAssignCustomer={onAssignCustomer}
//         />

//         {layout && error && (
//           <div style={{
//             position: 'absolute', left: 14, right: 14, bottom: 14, zIndex: 6,
//             fontFamily: MONO, fontSize: 11, color: '#E0A33C', textAlign: 'center',
//             pointerEvents: 'none',
//           }}>
//             {error}
//           </div>
//         )}

//         {loading && <div style={{ ...overlay, color: MUTED }}>Reading {spec.label.toLowerCase()} map…</div>}

//         {!loading && !layout && (
//           <div style={{ ...overlay, color: '#E0A33C' }}>
//             Nothing to draw for the {spec.label.toLowerCase()} layout.
//             {error ? <><br />{error}</> : null}
//           </div>
//         )}
//       </div>

//       {quoting && selPlot && (
//         <QuotationModal
//           plot={selPlot}
//           customer={customer}
//           user={user}
//           projectName={title}
//           onClose={() => setQuoting(false)}
//         />
//       )}
//     </section>
//   );
// }
















import React, {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';

import DetailPanel from '../panels/DetailPanel';
import QuotationModal from '../modals/QuotationModal';
import PlanMap from '../map/PlanMap';
import { LayersIcon } from './icons';

import { useMapLayout } from '../../hooks/useMapLayout';
import { useAuth } from '../../context/Authcontext';
import { plotsForCustomer } from '../../lib/customerPlots';
import { CANVAS, HAIR, MONO, MUTED, SANS } from '../../theme/tokens';
import {
  GOLD, GOLD_LINE, INK, INK_SOFT, NAVY_2, NAVY_3,
} from '../../theme/compare';

/* PlanMap calls onReady() unguarded, so it must always be a function.
   Module level, so its identity never changes. */
const noop = () => {};

const NO_RESERVE = { right: 0, bottom: 0 };

/* The customer card lives at the TOP of the pane, never at the bottom.
   DetailPanel therefore gets customer={null}; it still receives the
   customers list and the assign handler, so "Add customer" keeps working. */
const SHOW_CUSTOMER_IN_PANEL = false;

/* Below this pane width the layout switches to its compact (phone) form. */
const COMPACT_W = 520;

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const CSS = `
@keyframes pp-rise {
  from { opacity: 0; transform: translateY(14px) scale(0.985); }
  to   { opacity: 1; transform: none; }
}
@keyframes pp-drop {
  from { opacity: 0; transform: translateY(-10px) scale(0.97); }
  to   { opacity: 1; transform: none; }
}
@keyframes pp-slide-in {
  from { opacity: 0; transform: translateX(18px) scale(0.97); }
  to   { opacity: 1; transform: none; }
}
@keyframes pp-pop {
  0%   { transform: scale(0.6); opacity: 0; }
  60%  { transform: scale(1.12); opacity: 1; }
  100% { transform: scale(1); }
}
@keyframes pp-pulse {
  0%   { box-shadow: 0 0 0 0 var(--pp-dot, rgba(255,255,255,.5)); }
  70%  { box-shadow: 0 0 0 7px transparent; }
  100% { box-shadow: 0 0 0 0 transparent; }
}
@keyframes pp-sheen {
  0%   { transform: translateX(-120%); }
  100% { transform: translateX(320%); }
}
@keyframes pp-shimmer {
  0%   { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
@keyframes pp-scan {
  0%   { transform: translateY(-10%); opacity: 0; }
  15%  { opacity: 1; }
  85%  { opacity: 1; }
  100% { transform: translateY(110%); opacity: 0; }
}
@keyframes pp-spin { to { transform: rotate(360deg); } }
@keyframes pp-float {
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(-4px); }
}

.pp-pane {
  animation: pp-rise .6s ${EASE} both;
  transition: box-shadow .4s ${EASE}, border-color .4s ${EASE};
}
.pp-pane:hover {
  box-shadow: 0 18px 50px rgba(0,0,0,.5), 0 0 0 1px ${GOLD_LINE}, 0 0 38px -8px rgba(212,175,90,.28) !important;
}

.pp-head::after {
  content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 1px;
  background: linear-gradient(90deg, transparent, ${GOLD}, transparent);
  opacity: .75;
}
.pp-head::before {
  content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 28%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.07), transparent);
  animation: pp-sheen 5.5s ease-in-out infinite;
  pointer-events: none;
}

.pp-badge {
  display: inline-grid; place-items: center; flex: 0 0 auto;
  width: 34px; height: 34px; border-radius: 10px;
  background: linear-gradient(145deg, rgba(212,175,90,.22), rgba(212,175,90,.04));
  border: 1px solid ${GOLD_LINE};
  box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 6px 16px rgba(0,0,0,.35);
  transition: transform .35s ${EASE};
}
.pp-pane:hover .pp-badge { transform: rotate(-6deg) scale(1.06); }

.pp-status {
  display: inline-flex; align-items: center; gap: 7px; flex: 0 0 auto;
  border-radius: 999px; padding: 6px 11px 6px 9px; white-space: nowrap;
  background: rgba(255,255,255,.04);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  transition: transform .25s ${EASE}, background .25s ease;
}
.pp-status:hover { transform: translateY(-1px); background: rgba(255,255,255,.08); }
.pp-dot {
  width: 7px; height: 7px; border-radius: 50%;
  animation: pp-pulse 2.2s ease-out infinite;
}

.pp-count {
  animation: pp-pop .45s ${EASE} both;
  box-shadow: 0 0 18px -2px rgba(212,175,90,.6);
}

.pp-glass {
  background: linear-gradient(160deg, rgba(18,28,54,.82), rgba(8,14,30,.78));
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  border: 1px solid ${GOLD_LINE};
  box-shadow: 0 12px 30px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.07);
}

.pp-legend { animation: pp-drop .5s ${EASE} both; }

.pp-cust {
  animation: pp-slide-in .55s ${EASE} both;
  transition: transform .3s ${EASE}, box-shadow .3s ease;
}
.pp-cust:hover { transform: translateY(-2px); }
.pp-cust.pp-compact { animation-name: pp-drop; }

.pp-avatar {
  width: 38px; height: 38px; border-radius: 12px; flex: 0 0 auto;
  display: grid; place-items: center;
  font: 700 14px/1 ${SANS}; letter-spacing: .04em; color: #1A1208;
  background: linear-gradient(135deg, #F6DE9A, ${GOLD} 55%, #A9802F);
  box-shadow: 0 6px 14px rgba(212,175,90,.35), inset 0 1px 0 rgba(255,255,255,.55);
}

.pp-chip-btn {
  appearance: none; cursor: pointer; border: 1px solid ${GOLD_LINE};
  background: rgba(255,255,255,.04); color: ${INK};
  height: 30px; min-width: 30px; padding: 0 9px; border-radius: 9px;
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  font: 600 11px/1 ${MONO}; text-decoration: none;
  transition: transform .2s ${EASE}, background .2s ease, border-color .2s ease, color .2s ease;
  -webkit-tap-highlight-color: transparent;
}
.pp-chip-btn:hover { background: rgba(212,175,90,.16); border-color: ${GOLD}; transform: translateY(-1px); }
.pp-chip-btn:active { transform: scale(.94); }
.pp-chip-btn.pp-danger:hover { background: rgba(224,90,90,.18); border-color: #E05A5A; color: #FFB4B4; }
.pp-chip-btn:focus-visible { outline: 2px solid ${GOLD}; outline-offset: 2px; }

.pp-toast { animation: pp-drop .45s ${EASE} both; }

.pp-overlay {
  animation: pp-rise .4s ${EASE} both;
  background:
    radial-gradient(60% 50% at 50% 40%, rgba(212,175,90,.10), transparent 70%),
    ${CANVAS};
}
.pp-grid {
  position: absolute; inset: 0; opacity: .5; pointer-events: none;
  background-image:
    linear-gradient(rgba(212,175,90,.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(212,175,90,.07) 1px, transparent 1px);
  background-size: 36px 36px;
  -webkit-mask-image: radial-gradient(circle at 50% 45%, #000 20%, transparent 75%);
          mask-image: radial-gradient(circle at 50% 45%, #000 20%, transparent 75%);
}
.pp-scanline {
  position: absolute; left: 0; right: 0; top: 0; height: 100%; pointer-events: none;
}
.pp-scanline::after {
  content: ''; position: absolute; left: 0; right: 0; height: 2px; top: 0;
  background: linear-gradient(90deg, transparent, ${GOLD}, transparent);
  box-shadow: 0 0 22px 4px rgba(212,175,90,.45);
  animation: pp-scan 2.4s ${EASE} infinite;
}
.pp-ring {
  width: 46px; height: 46px; border-radius: 50%;
  border: 2px solid rgba(212,175,90,.18); border-top-color: ${GOLD};
  animation: pp-spin .9s linear infinite;
}
.pp-skel {
  height: 8px; border-radius: 6px;
  background: linear-gradient(90deg, rgba(255,255,255,.04) 25%, rgba(212,175,90,.22) 50%, rgba(255,255,255,.04) 75%);
  background-size: 200% 100%;
  animation: pp-shimmer 1.6s linear infinite;
}
.pp-empty-icon { animation: pp-float 3s ease-in-out infinite; }

@media (prefers-reduced-motion: reduce) {
  .pp-pane, .pp-legend, .pp-cust, .pp-toast, .pp-overlay, .pp-count,
  .pp-head::before, .pp-dot, .pp-scanline::after, .pp-ring, .pp-skel,
  .pp-empty-icon { animation: none !important; }
  .pp-pane, .pp-cust, .pp-chip-btn, .pp-status, .pp-badge { transition: none !important; }
}
`;

const initials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

const PhoneIcon = (p) => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
  </svg>
);
const PinIcon = (p) => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" />
  </svg>
);
const CloseIcon = (p) => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2.4" strokeLinecap="round" {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

/**
 * One layout inside the compare page: its own map, selection, plot panel
 * and quotation.
 *
 *   data       { layout, status, title } is lifted to the page
 *   matches    lifted too, for the hit chips under the search box
 *
 * CUSTOMER ASSIGNMENT (sanctioned pane only)
 *   canAssign  true only for the SANCTIONED pane
 *   customers  list built from the NOT-sanctioned layout
 *              [{ id, oldPlot, name, phone, address }]
 *   assigned   { [sanctionedPlotName]: customer }
 *   onAssign   (plotName, customer | null) => void
 *
 * The quotation always receives the SANCTIONED plot, so area, rate and
 * every total are calculated from the sanctioned plot, never the old one.
 */
export default function PlanPane({
  mapId, spec, query, quotes, selected, onSelect, onMatches, onData,
  canAssign = false, customers = null, assigned = null, onAssign = null,
}) {
  const { user } = useAuth();
  const mapRef = useRef(null);
  const rootRef = useRef(null);
  const [quoting, setQuoting] = useState(false);
  const [reserve, setReserve] = useState(NO_RESERVE);
  const [compact, setCompact] = useState(false);

  const { layout, status, setStatus, error, loading } = useMapLayout(mapId);
  const title = layout ? layout.meta.title : '';

  /* Track the pane's own width, so phones and narrow split views get the
     compact layout even when the window itself is wide. */
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => {
      setCompact(entry.contentRect.width < COMPACT_W);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* Search also finds a sanctioned plot through the customer assigned to
     it, so typing a customer's name lights up their NEW plot too. */
  const matches = useMemo(() => {
    const base = plotsForCustomer(layout, query, quotes);
    const q = (query || '').trim().toLowerCase();
    if (!canAssign || !assigned || !q) return base;
    const extra = Object.entries(assigned)
      .filter(([, c]) => c && `${c.name} ${c.phone}`.toLowerCase().includes(q))
      .map(([plotName]) => plotName);
    if (!extra.length) return base;
    return new Set([...(base || []), ...extra]);
  }, [layout, query, quotes, canAssign, assigned]);

  useEffect(() => { onMatches(matches); }, [matches, onMatches]);
  useEffect(() => { onData({ layout, status, title }); }, [layout, status, title, onData]);

  const selPlot = selected && layout ? layout.byName.get(selected) : null;
  const selLL = selPlot ? layout.toLL(selPlot.c[0], selPlot.c[1]) : null;
  const customer = canAssign && assigned && selected ? assigned[selected] || null : null;

  /* a plot number that exists in the other layout only */
  useEffect(() => {
    if (selected && layout && !layout.byName.has(selected)) onSelect(null);
  }, [selected, layout, onSelect]);

  useEffect(() => { setQuoting(false); }, [selected]);

  const pick = useCallback(
    (name) => onSelect(!name || name === selected ? null : name),
    [onSelect, selected],
  );

  /* DetailPanel measures its own footprint and reports it. */
  const onReserve = useCallback((r) => {
    setReserve((cur) => (
      cur.right === (r.right || 0) && cur.bottom === (r.bottom || 0)
        ? cur
        : { right: r.right || 0, bottom: r.bottom || 0 }
    ));
  }, []);

  /* No handler, no control: the not-sanctioned pane gets null here, so
     DetailPanel draws no "Add customer" at all. */
  const onAssignCustomer = useMemo(() => (
    canAssign && onAssign && selected
      ? (c) => onAssign(selected, c)
      : null
  ), [canAssign, onAssign, selected]);

  const removeCustomer = useCallback(() => {
    if (onAssign && selected) onAssign(selected, null);
  }, [onAssign, selected]);

  const searching = query.trim().length > 0;
  const showLegend = searching && matches;
  const showCustomerCard = Boolean(customer && selPlot);

  /* ---------- small view pieces ---------- */

  const legend = showLegend && (
    <div
      className="pp-glass pp-legend"
      style={{
        display: 'flex', alignItems: 'center', gap: compact ? 10 : 14,
        maxWidth: '100%', padding: '8px 12px', borderRadius: 12,
        font: `500 ${compact ? 11 : 12}px/1 ${MONO}`, color: INK,
        whiteSpace: 'nowrap', width: 'fit-content', pointerEvents: 'none',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
        <i style={{
          width: 13, height: 13, borderRadius: 4, flex: '0 0 auto',
          background: `linear-gradient(135deg, #F6DE9A, ${GOLD})`,
          boxShadow: '0 0 10px rgba(212,175,90,.7)',
        }} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          Customer plot ({query.trim()})
        </span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 7, flex: '0 0 auto' }}>
        <i style={{
          width: 13, height: 13, borderRadius: 4, background: '#F1ECE2',
          border: `1px solid ${HAIR}`,
        }} />
        Available
      </span>
    </div>
  );

  const customerCard = showCustomerCard && (
    <div
      key={`${selected}-${customer.id || customer.name}`}
      className={`pp-glass pp-cust${compact ? ' pp-compact' : ''}`}
      style={{
        pointerEvents: 'auto', borderRadius: 14, padding: 10,
        display: 'flex', alignItems: 'center', gap: 11,
        width: compact ? '100%' : 'min(320px, 100%)', minWidth: 0,
        boxSizing: 'border-box',
      }}
    >
      <div className="pp-avatar">{initials(customer.name)}</div>

      <div style={{ minWidth: 0, flex: 1, display: 'grid', gap: 5 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, minWidth: 0,
        }}>
          <span style={{
            font: `600 14px/1.1 ${SANS}`, color: INK, whiteSpace: 'nowrap',
            overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
          }}>
            {customer.name}
          </span>
          {customer.oldPlot ? (
            <span style={{
              flex: '0 0 auto', font: `500 10px/1 ${MONO}`, color: GOLD,
              border: `1px solid ${GOLD_LINE}`, borderRadius: 999, padding: '3px 7px',
              whiteSpace: 'nowrap',
            }}>
              Old {customer.oldPlot}
            </span>
          ) : null}
        </div>

        {customer.phone ? (
          <span style={{
            display: 'flex', alignItems: 'center', gap: 6, color: INK_SOFT,
            font: `500 11.5px/1.1 ${MONO}`, minWidth: 0,
          }}>
            <PhoneIcon style={{ flex: '0 0 auto', color: GOLD }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {customer.phone}
            </span>
          </span>
        ) : null}

        {customer.address ? (
          <span style={{
            display: 'flex', alignItems: 'center', gap: 6, color: INK_SOFT,
            font: `500 11px/1.1 ${MONO}`, minWidth: 0,
          }}>
            <PinIcon style={{ flex: '0 0 auto', color: GOLD }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {customer.address}
            </span>
          </span>
        ) : null}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: '0 0 auto' }}>
        {customer.phone ? (
          <a
            className="pp-chip-btn"
            href={`tel:${String(customer.phone).replace(/[^\d+]/g, '')}`}
            aria-label={`Call ${customer.name}`}
            title="Call"
          >
            <PhoneIcon />
          </a>
        ) : null}
        {canAssign && onAssign ? (
          <button
            type="button"
            className="pp-chip-btn pp-danger"
            onClick={removeCustomer}
            aria-label="Remove customer from this plot"
            title="Remove customer"
          >
            <CloseIcon />
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <section
      ref={rootRef}
      className="pp-pane"
      style={{
        position: 'relative', minWidth: 0, minHeight: 0, display: 'flex',
        flexDirection: 'column', overflow: 'hidden', background: CANVAS,
        border: `1px solid ${GOLD_LINE}`, borderRadius: compact ? 16 : 18,
        boxShadow: '0 12px 36px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.02)',
        isolation: 'isolate',
      }}
    >
      <style>{CSS}</style>

      {/* ───────────── header ───────────── */}
      <header
        className="pp-head"
        style={{
          position: 'relative', overflow: 'hidden', flex: '0 0 auto',
          display: 'flex', alignItems: 'center', gap: compact ? 9 : 12,
          padding: compact ? '9px 11px' : '12px 16px', minWidth: 0,
          background: `
            radial-gradient(120% 220% at 0% 0%, rgba(212,175,90,.16), transparent 55%),
            linear-gradient(180deg, ${NAVY_3}, ${NAVY_2})`,
        }}
      >
        <span className="pp-badge">
          <LayersIcon style={{ color: GOLD }} />
        </span>

        <div style={{ minWidth: 0, flex: 1, display: 'grid', gap: 4 }}>
          <span style={{
            font: `500 ${compact ? 9.5 : 10.5}px/1 ${MONO}`, letterSpacing: '0.22em',
            textTransform: 'uppercase', color: INK_SOFT, whiteSpace: 'nowrap',
          }}>
            Layout {spec.letter}
          </span>
          <span style={{
            fontFamily: SANS, fontSize: compact ? 15 : 18, fontWeight: 700,
            letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1.1,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
            background: `linear-gradient(90deg, ${INK}, ${GOLD})`,
            WebkitBackgroundClip: 'text', backgroundClip: 'text',
            WebkitTextFillColor: 'transparent', color: GOLD,
          }}>
            {title || spec.label}
          </span>
        </div>

        {searching && matches && (
          <span
            key={matches.size}
            className="pp-count"
            style={{
              flex: '0 0 auto', font: `700 11px/1 ${MONO}`, color: '#1A1208',
              background: `linear-gradient(135deg, #F6DE9A, ${GOLD})`,
              borderRadius: 999, padding: '6px 10px', whiteSpace: 'nowrap',
            }}
          >
            {matches.size} plot{matches.size === 1 ? '' : 's'}
          </span>
        )}

        <span
          className="pp-status"
          style={{
            font: `600 ${compact ? 10 : 11}px/1 ${MONO}`, color: spec.color,
            border: `1px solid ${spec.color}`,
            '--pp-dot': spec.color,
          }}
        >
          <i className="pp-dot" style={{ background: spec.color }} />
          {spec.label}
        </span>
      </header>

      {/* ───────────── map stage ───────────── */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        {layout && (
          <PlanMap
            mapKey={`pane-${spec.letter}`}
            layout={layout}
            mapRef={mapRef}
            selected={selected}
            onSelect={pick}
            highlight={matches}
            status={status}
            reserve={reserve}
            onReady={noop}
          />
        )}

        {/* soft vignette keeps floating UI readable over any map tile */}
        {layout && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2,
              background: `
                linear-gradient(180deg, rgba(6,10,22,.34), transparent 90px),
                radial-gradient(120% 90% at 50% 50%, transparent 62%, rgba(6,10,22,.28))`,
            }}
          />
        )}

        {/* floating info column (top) — legend, and on phones the customer card */}
        {layout && (showLegend || (compact && showCustomerCard)) && (
          <div
            style={{
              position: 'absolute', top: 10, left: compact ? 10 : 14,
              right: compact ? 10 : 'auto', zIndex: 8, pointerEvents: 'none',
              display: 'flex', flexDirection: 'column', gap: 8,
              maxWidth: compact ? 'none' : 'calc(100% - 360px)',
              alignItems: 'flex-start',
            }}
          >
            {legend}
            {compact && customerCard}
          </div>
        )}

        {/* wide screens: customer card floats top-right */}
        {layout && !compact && showCustomerCard && (
          <div style={{
            position: 'absolute', top: 10, right: 14, zIndex: 9,
            pointerEvents: 'none', width: 'min(320px, calc(100% - 28px))',
            display: 'flex', justifyContent: 'flex-end',
          }}>
            {customerCard}
          </div>
        )}

        <DetailPanel
          plot={selPlot}
          status={status}
          setStatus={setStatus}
          latLng={selLL}
          onClose={() => onSelect(null)}
          onQuote={() => setQuoting(true)}
          onReserve={onReserve}
          customer={SHOW_CUSTOMER_IN_PANEL ? customer : null}
          customers={canAssign ? customers : null}
          onAssignCustomer={onAssignCustomer}
        />

        {/* errors sit at the top so the bottom sheet never covers them */}
        {layout && error && (
          <div
            className="pp-toast pp-glass"
            role="status"
            style={{
              position: 'absolute', top: compact ? 'auto' : 10, bottom: 'auto',
              left: '50%', transform: 'translateX(-50%)', zIndex: 10,
              ...(compact ? { top: showCustomerCard || showLegend ? 'auto' : 10 } : null),
              maxWidth: 'calc(100% - 28px)', padding: '8px 14px', borderRadius: 999,
              fontFamily: MONO, fontSize: 11, color: '#F2B84B',
              borderColor: 'rgba(242,184,75,.45)', textAlign: 'center',
              pointerEvents: 'none',
              ...(compact && (showCustomerCard || showLegend)
                ? { top: 'auto', bottom: 'auto', display: 'none' } : null),
            }}
          >
            {error}
          </div>
        )}

        {/* loading */}
        {loading && (
          <div
            className="pp-overlay"
            style={{
              position: 'absolute', inset: 0, zIndex: 50, display: 'grid',
              placeItems: 'center', fontFamily: MONO, fontSize: 12,
              textAlign: 'center', padding: 24, color: MUTED, overflow: 'hidden',
            }}
          >
            <div className="pp-grid" />
            <div className="pp-scanline" />
            <div style={{ position: 'relative', display: 'grid', gap: 16, justifyItems: 'center' }}>
              <div className="pp-ring" />
              <div style={{ letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                Reading {spec.label.toLowerCase()} map
              </div>
              <div style={{ display: 'grid', gap: 7, width: 170 }}>
                <div className="pp-skel" style={{ width: '100%' }} />
                <div className="pp-skel" style={{ width: '72%' }} />
                <div className="pp-skel" style={{ width: '46%' }} />
              </div>
            </div>
          </div>
        )}

        {/* empty / failed */}
        {!loading && !layout && (
          <div
            className="pp-overlay"
            style={{
              position: 'absolute', inset: 0, zIndex: 50, display: 'grid',
              placeItems: 'center', fontFamily: MONO, fontSize: 12.5,
              textAlign: 'center', padding: 24, color: '#F2B84B', overflow: 'hidden',
            }}
          >
            <div className="pp-grid" />
            <div style={{ position: 'relative', display: 'grid', gap: 10, justifyItems: 'center', maxWidth: 340 }}>
              <div className="pp-empty-icon" style={{
                width: 54, height: 54, borderRadius: 16, display: 'grid', placeItems: 'center',
                border: '1px solid rgba(242,184,75,.4)', background: 'rgba(242,184,75,.08)',
              }}>
                <LayersIcon style={{ color: '#F2B84B' }} />
              </div>
              <div style={{ lineHeight: 1.5 }}>
                Nothing to draw for the {spec.label.toLowerCase()} layout.
                {error ? <><br /><span style={{ color: INK_SOFT }}>{error}</span></> : null}
              </div>
            </div>
          </div>
        )}
      </div>

      {quoting && selPlot && (
        <QuotationModal
          plot={selPlot}
          customer={customer}
          user={user}
          projectName={title}
          onClose={() => setQuoting(false)}
        />
      )}
    </section>
  );
}