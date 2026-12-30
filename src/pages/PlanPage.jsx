// import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// import { useMatch, useNavigate, useParams } from 'react-router-dom';
// import {
//   collection, doc, getDocs, onSnapshot, query, updateDoc, where,
// } from 'firebase/firestore';

// import Toolbar from '../components/panels/Toolbar';
// import DetailPanel from '../components/panels/DetailPanel';
// import QuotationModal from '../components/modals/QuotationModal';
// import PlanMap, { DOWN_MS } from '../components/map/PlanMap';

// import { useMapLayout } from '../hooks/useMapLayout';
// import { usePlotFilters } from '../hooks/usePlotFilters';
// import { useAuth } from '../context/Authcontext';
// import { SHARE_ROOT } from '../lib/share';
// import { ACCENT, BODY, CANVAS, HAIR, MONO, MUTED, SANS } from '../theme/tokens';
// import { db } from '../firebase/config';

// /* >>> CHECK THIS PATH: the file that exports SANCTIONED_IDS,
//    NOT_SANCTIONED_IDS and PLOT_SOURCE (your "Site settings" file).
//    Copy the same import line that useMapLayout.js uses. */
// import { SANCTIONED_IDS, NOT_SANCTIONED_IDS, PLOT_SOURCE } from '../config/site';

// /* Plots live in maps/<id>/<PLOT_SOURCE.name>  (currently "plots") */
// const PLOTS_SUB = PLOT_SOURCE.name;

// const normName = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
// const normPhone = (s) => String(s || '').replace(/\D/g, '').slice(-10);

// const PHONE_BP = 600;
// const TABLET_BP = 1024;

// function Curtain({ tone = MUTED, children }) {
//   return (
//     <div style={{
//       position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
//       background: CANVAS, color: tone, fontFamily: MONO, fontSize: 13,
//       zIndex: 50, padding: 28, textAlign: 'center', lineHeight: 1.7,
//     }}>
//       <div style={{ maxWidth: 460, width: '100%' }}>{children}</div>
//     </div>
//   );
// }

// /* Firestore ref for a plot: by known doc id when the layout carries one,
//    otherwise by looking the plot up through its plotNo. */
// async function resolvePlotRef(mapId, plot) {
//   const col = collection(db, 'maps', mapId, PLOTS_SUB);
//   const knownId = plot.docId || plot.id || (plot.doc && plot.doc.id);
//   if (knownId) return doc(col, String(knownId));

//   const plotNo = (plot.doc && plot.doc.plotNo) || plot.name;
//   const snap = await getDocs(query(col, where('plotNo', '==', plotNo)));
//   if (snap.empty) throw new Error(`No plot document found for plotNo "${plotNo}"`);
//   return snap.docs[0].ref;
// }

// export default function PlanPage({ share = false }) {
//   const { mapId } = useParams();
//   const { user } = useAuth();
//   const navigate = useNavigate();

//   /* The Nth sanctioned map is paired with the Nth not-sanctioned map.
//      Owners are picked from that paired map. No pair = no owner box. */
//   const pairIdx = SANCTIONED_IDS.indexOf(mapId);
//   const customerMapId = !share && pairIdx >= 0 ? (NOT_SANCTIONED_IDS[pairIdx] || '') : '';

//   const mapRef = useRef(null);
//   const flightRef = useRef(0);
//   const prevSelRef = useRef(null);

//   const root = share ? SHARE_ROOT : '/maps';
//   const base = `${root}/${encodeURIComponent(mapId)}`;
//   const plotPath = useCallback(
//     (name) => `${base}/plot/${encodeURIComponent(name)}`,
//     [base],
//   );

//   const plotMatch = useMatch(`${root}/:mapId/plot/:plotName/*`);
//   const rawQuoteMatch = useMatch(`${root}/:mapId/plot/:plotName/quote`);
//   const selected = plotMatch ? decodeURIComponent(plotMatch.params.plotName) : null;
//   const quoteMatch = share ? null : rawQuoteMatch;

//   const [showNumbers, setShowNumbers] = useState(true);
//   const [showStatus, setShowStatus] = useState(false);

//   const { layout, status, setStatus, error, loading } = useMapLayout(mapId);
//   const filters = usePlotFilters(layout, status);

//   const fitWholePlan = useCallback(() => {
//     const map = mapRef.current;
//     if (!map || !window.google || !layout) return;
//     const b = new window.google.maps.LatLngBounds();
//     layout.features.forEach((f) => f.pts.forEach((p) => b.extend(layout.toLL(p[0], p[1]))));
//     map.fitBounds(b, 48);
//   }, [layout]);

//   const zoomTo = useCallback((plot) => {
//     const map = mapRef.current;
//     if (!map || !window.google || !layout) return;
//     const b = new window.google.maps.LatLngBounds();
//     plot.pts.forEach((p) => b.extend(layout.toLL(p[0], p[1])));

//     const w = window.innerWidth;
//     const h = window.innerHeight;

//     let padding;
//     if (w <= PHONE_BP) {
//       padding = { top: 90, bottom: Math.round(h * 0.62), left: 56, right: 56 };
//     } else if (w <= TABLET_BP) {
//       padding = { top: 90, bottom: Math.round(h * 0.42), left: 72, right: 72 };
//     } else {
//       padding = { top: 130, bottom: 130, left: 110, right: 380 };
//     }
//     map.fitBounds(b, padding);
//   }, [layout]);

//   const selPlot = selected && layout ? layout.byName.get(selected) : null;
//   const selLL = selPlot ? layout.toLL(selPlot.c[0], selPlot.c[1]) : null;

//   useEffect(() => {
//     if (selected && layout && !layout.byName.has(selected)) {
//       navigate(base, { replace: true });
//     }
//   }, [selected, layout, navigate, base]);

//   useEffect(() => {
//     const prev = prevSelRef.current;
//     prevSelRef.current = selected;

//     clearTimeout(flightRef.current);
//     if (!selPlot) return undefined;

//     if (prev) flightRef.current = setTimeout(() => zoomTo(selPlot), DOWN_MS);
//     else zoomTo(selPlot);

//     return () => clearTimeout(flightRef.current);
//   }, [selected, selPlot, zoomTo]);

//   useEffect(() => {
//     if (!selPlot) return undefined;
//     let timer = 0;
//     const onResize = () => {
//       clearTimeout(timer);
//       timer = setTimeout(() => zoomTo(selPlot), 120);
//     };
//     window.addEventListener('resize', onResize);
//     window.addEventListener('orientationchange', onResize);
//     const vv = window.visualViewport;
//     if (vv) vv.addEventListener('resize', onResize);
//     return () => {
//       clearTimeout(timer);
//       window.removeEventListener('resize', onResize);
//       window.removeEventListener('orientationchange', onResize);
//       if (vv) vv.removeEventListener('resize', onResize);
//     };
//   }, [selPlot, zoomTo]);

//   const onSelect = useCallback((name) => {
//     if (!name) { navigate(base); return; }
//     navigate(name === selected ? base : plotPath(name));
//   }, [navigate, selected, base, plotPath]);

//   /* ───────────────────────────── OWNER ───────────────────────────── */
//   const [customers, setCustomers] = useState([]);
//   const [patches, setPatches] = useState({});

//   /* owner box only on maps that have a not-sanctioned pair */
//   const ownerEnabled = !share && !!customerMapId;

//   /* DEBUG (remove later): shows why the owner box is on or off */
//   useEffect(() => {
//     console.log('[owner] pairing', {
//       mapId, share, pairIdx, customerMapId, SANCTIONED_IDS, NOT_SANCTIONED_IDS,
//       plotsCollection: `maps/${mapId}/${PLOTS_SUB}`,
//     });
//   }, [mapId, share, pairIdx, customerMapId]);

//   /* owner pick-list: people from the paired not-sanctioned map */
//   useEffect(() => {
//     if (!customerMapId) { setCustomers([]); return undefined; }
//     let alive = true;
//     (async () => {
//       try {
//         const snap = await getDocs(collection(db, 'maps', customerMapId, PLOTS_SUB));
//         if (!alive) return;
//         const list = snap.docs
//           .map((d) => ({ id: d.id, ...d.data() }))
//           .filter((d) => d.type === 'plot' && d.ownerName && String(d.ownerName).trim())
//           .map((d) => ({
//             id: d.id,
//             name: String(d.ownerName).trim(),
//             phone: d.contactPhone || d.phone || '',
//             email: d.email || d.contactEmail || '',
//             address: d.address || '',
//             oldPlot: d.plotNo || d.srNo || '',
//           }));
//         console.log('[owner] customers loaded', list.length, 'from', `maps/${customerMapId}/${PLOTS_SUB}`);
//         setCustomers(list);
//       } catch (e) {
//         console.error('[owner] list load failed', e);
//       }
//     })();
//     return () => { alive = false; };
//   }, [customerMapId]);

//   /* Live view of who is already allocated in THIS (sanctioned) map:
//      { [plotDocId]: { customerId, plotNo } }. Live, so an allocation made
//      by another staff member disappears from the picker without a reload. */
//   const [allocated, setAllocated] = useState({});
//   useEffect(() => {
//     if (!ownerEnabled) { setAllocated({}); return undefined; }
//     const unsub = onSnapshot(
//       collection(db, 'maps', mapId, PLOTS_SUB),
//       (snap) => {
//         const next = {};
//         snap.docs.forEach((d) => {
//           const data = d.data();
//           if (data.ownerName && String(data.ownerName).trim()) {
//             next[d.id] = {
//               customerId: data.ownerCustomerId ? String(data.ownerCustomerId) : '',
//               name: data.ownerName ? normName(data.ownerName) : '',
//               oldPlot: data.ownerOldPlot ? String(data.ownerOldPlot) : '',
//               phone: normPhone(data.contactPhone),
//               plotNo: data.plotNo != null ? String(data.plotNo) : '',
//             };
//           }
//         });
//         setAllocated(next);
//       },
//       (e) => console.error('[owner] allocation listener failed', e),
//     );
//     return unsub;
//   }, [ownerEnabled, mapId]);

//   /* the plot as the panel should see it: stored doc + this session's edits */
//   const plotView = useMemo(() => {
//     if (!selPlot) return null;
//     const p = patches[selPlot.name];
//     if (!p) return selPlot;
//     return { ...selPlot, doc: { ...(selPlot.doc || {}), ...p } };
//   }, [selPlot, patches]);

//   /* the owner record attached to the selected plot, rebuilt from the
//      fields stored on the plot doc, so it survives a reload */
//   const customer = useMemo(() => {
//     if (share || !plotView) return null;
//     const d = plotView.doc || {};
//     if (!d.ownerName || !String(d.ownerName).trim()) return null;
//     return {
//       id: d.ownerCustomerId || '',
//       name: String(d.ownerName).trim(),
//       phone: d.contactPhone || '',
//       email: d.contactEmail || '',
//       address: '',
//       oldPlot: d.ownerOldPlot || '',
//     };
//   }, [share, plotView]);

//   /* Owners already allocated to OTHER plots. The selected plot is left
//      out, so its own owner can still be changed or re-picked. */
//   const takenOwnerIds = useMemo(() => {
//     const s = new Set();
//     if (!ownerEnabled) return s;
//     const selKnownId = selPlot
//       ? String(selPlot.docId || selPlot.id || (selPlot.doc && selPlot.doc.id) || '')
//       : '';
//     const selPlotNo = selPlot
//       ? String((selPlot.doc && selPlot.doc.plotNo) || selPlot.name)
//       : '';
//     Object.entries(allocated).forEach(([docId, a]) => {
//       const isSelected = selPlot && (
//         (selKnownId && docId === selKnownId) || (a.plotNo && a.plotNo === selPlotNo)
//       );
//       if (!isSelected) {
//         /* an owner is identified by id, and also by the old plot they came
//            from, which covers plots allocated before ids were stored */
//         if (a.customerId) s.add(a.customerId);
//         if (a.oldPlot) s.add(`old:${a.oldPlot}`);
//         if (a.name) s.add(`name:${a.name}`);
//         if (a.phone && a.phone.length === 10) s.add(`phone:${a.phone}`);
//       }
//     });
//     return s;
//   }, [ownerEnabled, allocated, selPlot]);

//   /* Attach / detach the owner. Only three fields on the plot's own
//      document (maps/<id>/<plots>/<plot>) are written: ownerName,
//      contactPhone (mobile) and contactEmail. No other collection.
//      Remove writes empty values back. Must rethrow so the panel can show
//      the message. */
//   const handleAssignCustomer = useCallback(async (c) => {
//     if (!selPlot) return;
//     const plotName = selPlot.name;

//     /* same owner can't be allocated to a second plot, whether picked from
//        the list or typed in here (matched by id, old plot, name or mobile) */
//     if (c && (
//       (c.id && takenOwnerIds.has(String(c.id)))
//       || (c.oldPlot && takenOwnerIds.has(`old:${c.oldPlot}`))
//       || (c.name && takenOwnerIds.has(`name:${normName(c.name)}`))
//       || (normPhone(c.phone).length === 10 && takenOwnerIds.has(`phone:${normPhone(c.phone)}`))
//     )) {
//       throw new Error(`${c.name} is already allocated to another plot.`);
//     }

//     const fields = {
//       ownerName: c ? String(c.name || '').trim() : '',
//       contactPhone: c ? String(c.phone || '').trim() : '',
//       contactEmail: c ? String(c.email || '').trim() : '',
//     };

//     try {
//       const plotRef = await resolvePlotRef(mapId, selPlot);

//       /* last check against Firestore itself, in case another person
//          saved this owner a moment ago */
//       if (c && fields.ownerName) {
//         const dup = await getDocs(query(
//           collection(db, 'maps', mapId, PLOTS_SUB),
//           where('ownerName', '==', fields.ownerName),
//         ));
//         const other = dup.docs.find((d) => d.id !== plotRef.id);
//         if (other) {
//           throw new Error(
//             `${c.name} is already allocated to plot ${other.data().plotNo || other.id}.`,
//           );
//         }
//       }

//       await updateDoc(plotRef, fields);
//     } catch (e) {
//       console.error('[owner] save failed', e);
//       throw e;
//     }

//     setPatches((prev) => ({ ...prev, [plotName]: { ...prev[plotName], ...fields } }));
//   }, [selPlot, mapId, takenOwnerIds]);

//   return (
//     <div style={{
//       width: '100%', height: '100dvh', position: 'relative',
//       display: 'flex', flexDirection: 'column', background: CANVAS, color: '#E7E1D5',
//       fontFamily: BODY, overflow: 'hidden',
//     }}>
//       <style>{`
//         * { -webkit-tap-highlight-color: transparent; }
//         input::placeholder { color: #5F6B78; }
//         *:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
//         .toolbar { display: flex; align-items: center; gap: 8px; padding: 9px 14px;
//           border-bottom: 1px solid ${HAIR}; flex-wrap: wrap; }
//         .toolbar .spacer { margin-left: auto; }
//         .toolbar-count { font-family: ${MONO}; font-size: 12px; color: ${MUTED}; }
//         .gm-style img { max-width: none; }

//         @media (max-width: ${TABLET_BP}px) {
//           .toolbar { gap: 7px; padding: 8px 12px; }
//         }

//         @media (max-width: ${PHONE_BP}px) {
//           .toolbar { gap: 6px; padding: 8px 10px; overflow-x: auto; flex-wrap: nowrap;
//             -webkit-overflow-scrolling: touch; }
//           .toolbar > * { flex: 0 0 auto; }
//           .toolbar .spacer { margin-left: 6px; }
//           .toolbar .area-label { display: none; }
//         }

//         @media (max-width: 380px) {
//           .toolbar { gap: 4px; padding: 7px 8px; }
//           .toolbar-count { font-size: 11px; }
//         }
//       `}</style>

//       <Toolbar
//         filters={filters}
//         layout={layout}
//         showNumbers={showNumbers}
//         setShowNumbers={setShowNumbers}
//         showStatus={showStatus}
//         setShowStatus={setShowStatus}
//         onFitPlan={() => { navigate(base); fitWholePlan(); }}
//         onBack={share ? null : () => navigate('/')}
//       />

//       <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
//         {layout && (
//           <PlanMap
//             share={share}
//             layout={layout}
//             mapRef={mapRef}
//             selected={selected}
//             onSelect={onSelect}
//             matches={filters.matches}
//             status={status}
//             showNumbers={showNumbers}
//             showStatus={showStatus}
//             onReady={fitWholePlan}
//           />
//         )}

//         <DetailPanel
//           plot={plotView}
//           status={status}
//           setStatus={share ? null : setStatus}
//           latLng={selLL}
//           onClose={() => navigate(base)}
//           onQuote={share ? null : () => navigate(`${plotPath(selected)}/quote`)}
//           customer={ownerEnabled ? customer : null}
//           customers={ownerEnabled ? customers : null}
//           takenOwnerIds={ownerEnabled ? takenOwnerIds : null}
//           onAssignCustomer={ownerEnabled ? handleAssignCustomer : null}
//           onOwnerName={null}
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

//         {loading && <Curtain>Reading map...</Curtain>}

//         {!loading && !layout && (
//           <Curtain tone="#E0A33C">
//             <div style={{
//               fontFamily: SANS, fontSize: 20, letterSpacing: '0.08em',
//               textTransform: 'uppercase', color: ACCENT, marginBottom: 12,
//             }}>
//               Nothing to draw
//             </div>
//           </Curtain>
//         )}
//       </div>

//       {quoteMatch && selPlot && (
//         <QuotationModal
//           plot={selPlot}
//           user={user}
//           projectName={layout ? layout.meta.title : ''}
//           onClose={() => navigate(plotPath(selected))}
//         />
//       )}
//     </div>
//   );
// }




import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMatch, useNavigate, useParams } from 'react-router-dom';
import {
  collection, doc, getDocs, onSnapshot, query, updateDoc, where,
} from 'firebase/firestore';

import Toolbar from '../components/panels/Toolbar';
import DetailPanel from '../components/panels/DetailPanel';
import QuotationModal from '../components/modals/QuotationModal';
import PlanMap, { DOWN_MS } from '../components/map/PlanMap';
import LayoutSheet from '../components/map/LayoutSheet';
import { sheetFor } from '../config/layoutSheets';
import { loadMapMeta } from '../firebase/mapRepo';

import { useMapLayout } from '../hooks/useMapLayout';
import { usePlotFilters } from '../hooks/usePlotFilters';
import { useAuth } from '../context/Authcontext';
import { SHARE_ROOT } from '../lib/share';
import { ACCENT, BODY, CANVAS, HAIR, MONO, MUTED, SANS } from '../theme/tokens';
import { db } from '../firebase/config';

/* >>> CHECK THIS PATH: the file that exports SANCTIONED_IDS,
   NOT_SANCTIONED_IDS and PLOT_SOURCE (your "Site settings" file).
   Copy the same import line that useMapLayout.js uses. */
import { SANCTIONED_IDS, NOT_SANCTIONED_IDS, PLOT_SOURCE } from '../config/site';

/* Plots live in maps/<id>/<PLOT_SOURCE.name>  (currently "plots") */
const PLOTS_SUB = PLOT_SOURCE.name;

const normName = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const normPhone = (s) => String(s || '').replace(/\D/g, '').slice(-10);

const PHONE_BP = 600;
const TABLET_BP = 1024;

function Curtain({ tone = MUTED, children }) {
  return (
    <div style={{
      position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
      background: CANVAS, color: tone, fontFamily: MONO, fontSize: 13,
      zIndex: 50, padding: 28, textAlign: 'center', lineHeight: 1.7,
    }}>
      <div style={{ maxWidth: 460, width: '100%' }}>{children}</div>
    </div>
  );
}

/* Firestore ref for a plot: by known doc id when the layout carries one,
   otherwise by looking the plot up through its plotNo. */
async function resolvePlotRef(mapId, plot) {
  const col = collection(db, 'maps', mapId, PLOTS_SUB);
  const knownId = plot.docId || plot.id || (plot.doc && plot.doc.id);
  if (knownId) return doc(col, String(knownId));

  const plotNo = (plot.doc && plot.doc.plotNo) || plot.name;
  const snap = await getDocs(query(col, where('plotNo', '==', plotNo)));
  if (snap.empty) throw new Error(`No plot document found for plotNo "${plotNo}"`);
  return snap.docs[0].ref;
}

export default function PlanPage({ share = false }) {
  const { mapId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  /* The Nth sanctioned map is paired with the Nth not-sanctioned map.
     Owners are picked from that paired map. No pair = no owner box. */
  const pairIdx = SANCTIONED_IDS.indexOf(mapId);
  const customerMapId = !share && pairIdx >= 0 ? (NOT_SANCTIONED_IDS[pairIdx] || '') : '';

  const mapRef = useRef(null);
  const flightRef = useRef(0);
  const prevSelRef = useRef(null);

  const root = share ? SHARE_ROOT : '/maps';
  const base = `${root}/${encodeURIComponent(mapId)}`;
  const plotPath = useCallback(
    (name) => `${base}/plot/${encodeURIComponent(name)}`,
    [base],
  );

  const plotMatch = useMatch(`${root}/:mapId/plot/:plotName/*`);
  const rawQuoteMatch = useMatch(`${root}/:mapId/plot/:plotName/quote`);
  const selected = plotMatch ? decodeURIComponent(plotMatch.params.plotName) : null;
  const quoteMatch = share ? null : rawQuoteMatch;

  const [showNumbers, setShowNumbers] = useState(true);
  const [showStatus, setShowStatus] = useState(false);

  const { layout, status, setStatus, error, loading } = useMapLayout(mapId);
  const filters = usePlotFilters(layout, status);

  /* layout sheet for this map, picked by the map's name */
  const [sheetData, setSheetData] = useState(null);
  const [sheetOpenFor, setSheetOpenFor] = useState(null);
  const sheet = sheetData?.mapId === mapId ? sheetData : null;
  const sheetOpen = sheetOpenFor === mapId;
  const closeSheet = useCallback(() => setSheetOpenFor(null), []);
  useEffect(() => {
    let alive = true;
    loadMapMeta(mapId).then((m) => {
      const name = m.name || m.title;
      const src = sheetFor(name);
      if (alive && src) setSheetData({ mapId, src, title: name });
    });
    return () => { alive = false; };
  }, [mapId]);

  const fitWholePlan = useCallback(() => {
    const map = mapRef.current;
    if (!map || !window.google || !layout) return;
    const b = new window.google.maps.LatLngBounds();
    layout.features.forEach((f) => f.pts.forEach((p) => b.extend(layout.toLL(p[0], p[1]))));
    map.fitBounds(b, 48);
  }, [layout]);

  const zoomTo = useCallback((plot) => {
    const map = mapRef.current;
    if (!map || !window.google || !layout) return;
    const b = new window.google.maps.LatLngBounds();
    plot.pts.forEach((p) => b.extend(layout.toLL(p[0], p[1])));

    const w = window.innerWidth;
    const h = window.innerHeight;

    let padding;
    if (w <= PHONE_BP) {
      padding = { top: 90, bottom: Math.round(h * 0.62), left: 56, right: 56 };
    } else if (w <= TABLET_BP) {
      padding = { top: 90, bottom: Math.round(h * 0.42), left: 72, right: 72 };
    } else {
      padding = { top: 130, bottom: 130, left: 110, right: 380 };
    }
    map.fitBounds(b, padding);
  }, [layout]);

  const selPlot = selected && layout ? layout.byName.get(selected) : null;
  const selLL = selPlot ? layout.toLL(selPlot.c[0], selPlot.c[1]) : null;

  useEffect(() => {
    if (selected && layout && !layout.byName.has(selected)) {
      navigate(base, { replace: true });
    }
  }, [selected, layout, navigate, base]);

  useEffect(() => {
    const prev = prevSelRef.current;
    prevSelRef.current = selected;

    clearTimeout(flightRef.current);
    if (!selPlot) return undefined;

    if (prev) flightRef.current = setTimeout(() => zoomTo(selPlot), DOWN_MS);
    else zoomTo(selPlot);

    return () => clearTimeout(flightRef.current);
  }, [selected, selPlot, zoomTo]);

  useEffect(() => {
    if (!selPlot) return undefined;
    let timer = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => zoomTo(selPlot), 120);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    const vv = window.visualViewport;
    if (vv) vv.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      if (vv) vv.removeEventListener('resize', onResize);
    };
  }, [selPlot, zoomTo]);

  const onSelect = useCallback((name) => {
    if (!name) { navigate(base); return; }
    navigate(name === selected ? base : plotPath(name));
  }, [navigate, selected, base, plotPath]);

  /* ───────────────────────────── OWNER ───────────────────────────── */
  const [customers, setCustomers] = useState([]);
  const [patches, setPatches] = useState({});

  /* owner box only on maps that have a not-sanctioned pair */
  const ownerEnabled = !share && !!customerMapId;

  /* DEBUG (remove later): shows why the owner box is on or off */
  // useEffect(() => {
  //   console.log('[owner] pairing', {
  //     mapId, share, pairIdx, customerMapId, SANCTIONED_IDS, NOT_SANCTIONED_IDS,
  //     plotsCollection: `maps/${mapId}/${PLOTS_SUB}`,
  //   });
  // }, [mapId, share, pairIdx, customerMapId]);

  /* owner pick-list: people from the paired not-sanctioned map */
  useEffect(() => {
    let alive = true;
    if (!customerMapId) {
      Promise.resolve().then(() => { if (alive) setCustomers([]); });
      return () => { alive = false; };
    }
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'maps', customerMapId, PLOTS_SUB));
        if (!alive) return;
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((d) => d.type === 'plot' && d.ownerName && String(d.ownerName).trim())
          .map((d) => ({
            id: d.id,
            name: String(d.ownerName).trim(),
            phone: d.contactPhone || d.phone || '',
            email: d.email || d.contactEmail || '',
            address: d.address || '',
            oldPlot: d.plotNo || d.srNo || '',
          }));
        console.log('[owner] customers loaded', list.length, 'from', `maps/${customerMapId}/${PLOTS_SUB}`);
        setCustomers(list);
      } catch (e) {
        console.error('[owner] list load failed', e);
      }
    })();
    return () => { alive = false; };
  }, [customerMapId]);

  /* Live view of who is already allocated in THIS (sanctioned) map:
     { [plotDocId]: { customerId, plotNo } }. Live, so an allocation made
     by another staff member disappears from the picker without a reload. */
  const [allocated, setAllocated] = useState({});
  useEffect(() => {
    if (!ownerEnabled) return undefined;
    const unsub = onSnapshot(
      collection(db, 'maps', mapId, PLOTS_SUB),
      (snap) => {
        const next = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.ownerName && String(data.ownerName).trim()) {
            next[d.id] = {
              customerId: data.ownerCustomerId ? String(data.ownerCustomerId) : '',
              name: data.ownerName ? normName(data.ownerName) : '',
              oldPlot: data.ownerOldPlot ? String(data.ownerOldPlot) : '',
              phone: normPhone(data.contactPhone),
              plotNo: data.plotNo != null ? String(data.plotNo) : '',
            };
          }
        });
        setAllocated(next);
      },
      (e) => console.error('[owner] allocation listener failed', e),
    );
    return unsub;
  }, [ownerEnabled, mapId]);

  /* the plot as the panel should see it: stored doc + this session's edits */
  const plotView = useMemo(() => {
    if (!selPlot) return null;
    const p = patches[selPlot.name];
    if (!p) return selPlot;
    return { ...selPlot, doc: { ...(selPlot.doc || {}), ...p } };
  }, [selPlot, patches]);

  /* the owner record attached to the selected plot, rebuilt from the
     fields stored on the plot doc, so it survives a reload */
  const customer = useMemo(() => {
    if (share || !plotView) return null;
    const d = plotView.doc || {};
    if (!d.ownerName || !String(d.ownerName).trim()) return null;
    return {
      id: d.ownerCustomerId || '',
      name: String(d.ownerName).trim(),
      phone: d.contactPhone || '',
      email: d.contactEmail || '',
      address: '',
      oldPlot: d.ownerOldPlot || '',
    };
  }, [share, plotView]);

  /* Owners already allocated to OTHER plots. The selected plot is left
     out, so its own owner can still be changed or re-picked. */
  const takenOwnerIds = useMemo(() => {
    const s = new Set();
    if (!ownerEnabled) return s;
    const selKnownId = selPlot
      ? String(selPlot.docId || selPlot.id || (selPlot.doc && selPlot.doc.id) || '')
      : '';
    const selPlotNo = selPlot
      ? String((selPlot.doc && selPlot.doc.plotNo) || selPlot.name)
      : '';
    Object.entries(allocated).forEach(([docId, a]) => {
      const isSelected = selPlot && (
        (selKnownId && docId === selKnownId) || (a.plotNo && a.plotNo === selPlotNo)
      );
      if (!isSelected) {
        /* an owner is identified by id, and also by the old plot they came
           from, which covers plots allocated before ids were stored */
        if (a.customerId) s.add(a.customerId);
        if (a.oldPlot) s.add(`old:${a.oldPlot}`);
        if (a.name) s.add(`name:${a.name}`);
        if (a.phone && a.phone.length === 10) s.add(`phone:${a.phone}`);
      }
    });
    return s;
  }, [ownerEnabled, allocated, selPlot]);

  /* Attach / detach the owner. Only three fields on the plot's own
     document (maps/<id>/<plots>/<plot>) are written: ownerName,
     contactPhone (mobile) and contactEmail. No other collection.
     Remove writes empty values back. Must rethrow so the panel can show
     the message. */
  const handleAssignCustomer = useCallback(async (c) => {
    if (!selPlot) return;
    const plotName = selPlot.name;

    /* same owner can't be allocated to a second plot, whether picked from
       the list or typed in here (matched by id, old plot, name or mobile) */
    if (c && (
      (c.id && takenOwnerIds.has(String(c.id)))
      || (c.oldPlot && takenOwnerIds.has(`old:${c.oldPlot}`))
      || (c.name && takenOwnerIds.has(`name:${normName(c.name)}`))
      || (normPhone(c.phone).length === 10 && takenOwnerIds.has(`phone:${normPhone(c.phone)}`))
    )) {
      throw new Error(`${c.name} is already allocated to another plot.`);
    }

    const fields = {
      ownerName: c ? String(c.name || '').trim() : '',
      contactPhone: c ? String(c.phone || '').trim() : '',
      contactEmail: c ? String(c.email || '').trim() : '',
    };

    try {
      const plotRef = await resolvePlotRef(mapId, selPlot);

      /* last check against Firestore itself, in case another person
         saved this owner a moment ago */
      if (c && fields.ownerName) {
        const dup = await getDocs(query(
          collection(db, 'maps', mapId, PLOTS_SUB),
          where('ownerName', '==', fields.ownerName),
        ));
        const other = dup.docs.find((d) => d.id !== plotRef.id);
        if (other) {
          throw new Error(
            `${c.name} is already allocated to plot ${other.data().plotNo || other.id}.`,
          );
        }
      }

      await updateDoc(plotRef, fields);
    } catch (e) {
      console.error('[owner] save failed', e);
      throw e;
    }

    setPatches((prev) => ({ ...prev, [plotName]: { ...prev[plotName], ...fields } }));
  }, [selPlot, mapId, takenOwnerIds]);

  return (
    <div style={{
      width: '100%', height: '100dvh', position: 'relative',
      display: 'flex', flexDirection: 'column', background: CANVAS, color: '#E7E1D5',
      fontFamily: BODY, overflow: 'hidden',
    }}>
      <style>{`
        * { -webkit-tap-highlight-color: transparent; }
        input::placeholder { color: #5F6B78; }
        *:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
        .toolbar { display: flex; align-items: center; gap: 8px; padding: 9px 14px;
          border-bottom: 1px solid ${HAIR}; flex-wrap: wrap; }
        .toolbar .spacer { margin-left: auto; }
        .toolbar-count { font-family: ${MONO}; font-size: 12px; color: ${MUTED}; }
        .gm-style img { max-width: none; }

        @media (max-width: ${TABLET_BP}px) {
          .toolbar { gap: 7px; padding: 8px 12px; }
        }

        @media (max-width: ${PHONE_BP}px) {
          .toolbar { gap: 6px; padding: 8px 10px; overflow-x: auto; flex-wrap: nowrap;
            -webkit-overflow-scrolling: touch; }
          .toolbar > * { flex: 0 0 auto; }
          .toolbar .spacer { margin-left: 6px; }
          .toolbar .area-label { display: none; }
        }

        @media (max-width: 380px) {
          .toolbar { gap: 4px; padding: 7px 8px; }
          .toolbar-count { font-size: 11px; }
        }
      `}</style>

      <Toolbar
        filters={filters}
        layout={layout}
        showNumbers={showNumbers}
        setShowNumbers={setShowNumbers}
        showStatus={showStatus}
        setShowStatus={setShowStatus}
        onFitPlan={() => { navigate(base); fitWholePlan(); }}
        onBack={share ? null : () => navigate('/')}
        onSheet={sheet ? () => setSheetOpenFor(mapId) : null}
      />

      <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
        {layout && (
          <PlanMap
            share={share}
            layout={layout}
            mapRef={mapRef}
            selected={selected}
            onSelect={onSelect}
            matches={filters.matches}
            status={status}
            showNumbers={showNumbers}
            showStatus={showStatus}
            onReady={fitWholePlan}
          />
        )}

        <DetailPanel
          plot={plotView}
          status={status}
          setStatus={share ? null : setStatus}
          latLng={selLL}
          onClose={() => navigate(base)}
          onQuote={share ? null : () => navigate(`${plotPath(selected)}/quote`)}
          customer={ownerEnabled ? customer : null}
          customers={ownerEnabled ? customers : null}
          takenOwnerIds={ownerEnabled ? takenOwnerIds : null}
          onAssignCustomer={ownerEnabled ? handleAssignCustomer : null}
          onOwnerName={null}
        />

        {layout && error && (
          <div style={{
            position: 'absolute', left: 14, right: 14, bottom: 14, zIndex: 6,
            fontFamily: MONO, fontSize: 11, color: '#E0A33C', textAlign: 'center',
            pointerEvents: 'none',
          }}>
            {error}
          </div>
        )}

        {loading && <Curtain>Reading map...</Curtain>}

        {!loading && !layout && (
          <Curtain tone="#E0A33C">
            <div style={{
              fontFamily: SANS, fontSize: 20, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: ACCENT, marginBottom: 12,
            }}>
              Nothing to draw
            </div>
          </Curtain>
        )}
      </div>

      {sheet && sheetOpen && (
        <LayoutSheet src={sheet.src} title={sheet.title} onClose={closeSheet} />
      )}

      {quoteMatch && selPlot && (
        <QuotationModal
          plot={selPlot}
          user={user}
          projectName={layout ? layout.meta.title : ''}
          onClose={() => navigate(plotPath(selected))}
        />
      )}
    </div>
  );
}