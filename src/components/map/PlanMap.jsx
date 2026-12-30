

// import React, {
//   useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
// } from 'react';
// import { createPortal } from 'react-dom';

// import PlanContent from './PlanContent';
// import DimensionOverlay from './DimensionOverlay';
// import FilterPanel from './FilterPanel';
// import StatusLegend from './Statuslegend';
// import MapToggles from './Maptoggles';

// import { useGoogleMaps } from '../../hooks/useGoogleMaps';
// import { usePlanCamera } from '../../hooks/usePlanCamera';
// import { usePlanOverlay } from '../../hooks/usePlanOverlay';
// import {
//   useMapZoom, MAP_MIN_Z, MAP_MAX_Z, VIRTUAL_MAX_Z, PINCH_GAIN,
// } from '../../hooks/useMapZoom';

// import { GOOGLE_MAP_STYLE_ID, PAD, MAX_SHEET } from '../../config/site';
// import { clamp } from '../../lib/units';
// import { quadMatrix } from '../../lib/matrix';
// import { pathWithHoles } from '../../lib/geometry';
// import { EMPTY_FILTERS } from '../../lib/filters';
// import {
//   ACCENT, CANVAS, HAIR, LIFT_H, MAX_TILT, MONO,
//   SEL_STROKE, SELECTED_FILL, WALL_EDGE, WALL_FILL,
// } from '../../theme/tokens';

// import '../../styles/home.css';

// export const DOWN_MS = 190;   // the old plot sinking
// export const UP_MS = 430;     // the new one rising
// export const FLY_MS = 900;    // the camera closing in on a pick
// export const REAIM_MS = 320;  // the same pick re-aimed once a panel opens
// export const REFIT_MS = 260;  // the frame settling after a tilt
// export const easeOut = (t) => 1 - (1 - t) ** 3;

// /* Slow at both ends. Used by the opening move, which has to start and
//    finish from a standstill — easeOut alone leaves at full speed, which
//    is the jerk on the first frame. */
// export const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2);

// /* ── THE COLOUR BEHIND THE MAP ───────────────────────────────────────
//    Shown in three places, and they must agree or a seam appears at the
//    edge of the frame: before the tiles land, in the gaps a turned
//    camera opens at the corners, and under the container while it is
//    oversized for a raised plot.

//    Black rather than CANVAS so the satellite imagery has no visible
//    frame around it. Everything else in this file stays on CANVAS on
//    purpose — the panels, the compass, the wall fills and the label
//    boxes all sit OVER imagery, and at full black their text and their
//    borders stop reading. */
// const MAP_BG = '#000';

// const SVG_NS = 'http://www.w3.org/2000/svg';

// /* The map pool: one map per mapKey, built once and only re-parented. */
// const MAP_POOL = (() => {
//   if (typeof window === 'undefined') return {};
//   if (!window.__PLAN_MAP_POOL__) window.__PLAN_MAP_POOL__ = {};
//   return window.__PLAN_MAP_POOL__;
// })();

// /* ── ONE PLACE FRAMES THE MAP ────────────────────────────────────────
//    This file. fitPlan for the whole layout, flyTo for a pick, and
//    nothing else may call fitBounds or setZoom on this map — a second
//    fitBounds from a parent runs afterwards and silently wins, which is
//    what used to leave a picked plot small in the middle of the frame
//    however tight the close-up was made.

//    Space taken by chrome is DECLARED, not framed around: pass `reserve`
//    ({ left, right, top, bottom } in screen px) and flyTo aims off centre
//    by that much. The toolbar's fit button gets fitPlan back through
//    `fitRef` rather than reimplementing it.

//    ALL HAND ZOOM (pinch, wheel, + / −, double-tap, the lens past
//    Google's limit) lives in hooks/useMapZoom.js. */

// /* ── TWO CAMERAS, ONE AT A TIME ──────────────────────────────────────
//    A PICKED PLOT: the map CONTAINER is CSS-transformed by camRef, which
//    is what puts the raised block, its walls, the scrim and the plan in
//    one space that turns together.

//    THE UNPICKED MAP: Google's own camera turns instead — real heading
//    and tilt — so the imagery goes round a full 360° with the plan riding
//    on it, and because nothing is CSS-transformed the container needs no
//    oversizing and there is no padding at all in that state.

//    They must never both be off square at once, or the block would lean
//    by the sum. flyTo unwinds the native camera to north and flat across
//    the flight in, so the CSS camera takes over from square.

//    THE NATIVE HALF NEEDS A VECTOR MAP: GOOGLE_MAP_STYLE_ID must be a Map
//    ID whose style is Vector. On raster, heading and tilt are accepted
//    and ignored. */

// const RAD = Math.PI / 180;
// const NATIVE_MAX_TILT_DEG = Math.min(MAX_TILT / RAD, 67.5);  // vector cap
// const NATIVE_SPIN_DEG_PER_S = 10;                            // a lap in 36s
// const NATIVE_IDLE_MS = 2500;
// const NATIVE_SPIN_PER_PX = 0.4;   // degrees of heading per px of drag
// const NATIVE_TILT_PER_PX = 0.3;

// /* ── THE OPENING ───────────────────────────────────────────────────
//    IT OPENS FLAT AND NORTH-UP, and stays that way until a hand moves
//    it. The opening move is OFF; these turn it back on:

//      INTRO_LEAN   true and the camera eases over to INTRO_TILT_DEG once
//                   the fit has landed, instead of holding flat.
//      INTRO_LAPS   0 = hands only · 1 = one lap then stop · Infinity =
//                   it keeps turning until someone touches the map.

//    Any of it is abandoned the moment anyone touches the map, and none of
//    it runs for someone who has asked for reduced motion. */
// const INTRO_LEAN = false;
// const INTRO_LAPS = 0;

// /* Prints the renderer and whether a test turn took. Off in anything a
//    customer will see. */
// const CAMERA_DEBUG = false;
// const INTRO_WAIT_MS = 700;
// const INTRO_TILT_DEG = 45;
// const INTRO_PULL = 0.35;
// const INTRO_MS = 1600;
// const SPIN_TAU_MS = 900;

// /* The last stretch of a counted lap, in degrees, over which the speed
//    is taken off. */
// const SPIN_TAPER_DEG = 60;

// /* The close-up. See the original notes: GUTTER must cover
//    DimensionOverlay's off + txt; CLOSE_BOOST is the knob if a pick is
//    not close enough; FLY_MAX_Z must not exceed MAP_MAX_Z. */
// const GUTTER = 1.8;
// const LIFT_RESERVE = 0.4;
// const CLOSE_BOOST = 1.6;          // desktop
// const CLOSE_BOOST_TABLET = 1.85;
// const CLOSE_BOOST_PHONE = 2.1;
// const SLACK = 1.0;
// const LIFT_BIAS = 0.5;
// const FLY_MIN_Z = 17;
// const FLY_MAX_Z = 24;

// /* The vertical budget is squashed by cos(tilt). Floored so a camera
//    tilted right over cannot drive the fit to nothing. */
// const MIN_CT = 0.35;

// /* ── THE DIMENSION FIGURES ────────────────────────────────────────
//    Screen-space figures. OFF BY DEFAULT — DimensionOverlay is better
//    (fillet runs, extension lines, name + area). Turning this on skips
//    DimensionOverlay automatically. */
// const SCREEN_DIMS = false;
// const DIM_FONT = 12;
// const DIM_OFFSET = 24;
// const DIM_MIN_EDGE = 34;
// const DIM_PAD = 120;

// /* How far the CSS camera must be off square before the container counts
//    as turned. */
// const TURNED_EPS = 0.001;

// /* Clear ground kept around the whole layout when framing it, in screen
//    px. Top and bottom cover the logo header and the Filters button. */
// const FIT_PAD        = { top: 84, right: 0, bottom: 0,  left: 0 };
// const FIT_PAD_TABLET = { top: 70, right: 0, bottom: 40, left: 0 };
// const FIT_PAD_NARROW = { top: 56, right: 0, bottom: 52, left: 0 };
// const NARROW_PX = 600;    // phone
// const TABLET_PX = 1024;   // tablet, and a narrow desktop window

// /* Phone resizes arrive in bursts; collapsed into one call. */
// const RESIZE_SETTLE_MS = 120;

// const reducedMotion = () => {
//   if (typeof window === 'undefined' || !window.matchMedia) return false;
//   try {
//     return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
//   } catch (err) {
//     return false;
//   }
// };

// /* env() fallback inside the calc for older WebKit. */
// const safeArea = (side, base) => `calc(${base}px + env(safe-area-inset-${side}, 0px))`;

// /* A pick opens FLAT — straight down, north up. Set false to keep the
//    heading and tilt the user arrived with. */
// const TOP_VIEW_ON_PICK = true;

// const wrapDeg = (d) => ((d % 360) + 360) % 360;

// /* radians, folded to the short way round */
// const wrapRad = (r) => {
//   const two = Math.PI * 2;
//   return (((r + Math.PI) % two) + two) % two - Math.PI;
// };

// /* The plan is held still while the view turns. */
// const PlanContentMemo = React.memo(PlanContent);

// /* ── THE COMPASS ─────────────────────────────────────────────────────
//    Reads whichever camera is live and writes the needle's rotation
//    straight to the DOM on a rAF — never setState. */
// function Compass({ mapRef, camRef, selectedRef, onReset }) {
//   const gRef = useRef(null);
//   const lastRef = useRef(null);

//   useEffect(() => {
//     let raf = 0;
//     const tick = () => {
//       const g = gRef.current;
//       if (g) {
//         const deg = selectedRef.current
//           ? camRef.current.spin / RAD
//           : -(mapRef.current?.getHeading?.() || 0);
//         const r = Math.round(deg * 10) / 10;
//         if (r !== lastRef.current) {
//           lastRef.current = r;
//           g.style.transform = `rotate(${r}deg)`;
//         }
//       }
//       raf = requestAnimationFrame(tick);
//     };
//     raf = requestAnimationFrame(tick);
//     return () => cancelAnimationFrame(raf);
//   }, [mapRef, camRef, selectedRef]);

//   return (
//     <button
//       type="button"
//       title="Face north"
//       aria-label="Face north"
//       onPointerDown={(e) => e.stopPropagation()}
//       onClick={onReset}
//       style={{
//         position: 'absolute', zIndex: 6,
//         right: safeArea('right', 12),
//         top: FIT_PAD.top + 4,
//         width: 44, height: 44,
//         display: 'grid', placeItems: 'center', padding: 0,
//         background: CANVAS, border: `1px solid ${HAIR}`, borderRadius: 22,
//         cursor: 'pointer', touchAction: 'manipulation',
//         WebkitTapHighlightColor: 'transparent',
//         WebkitAppearance: 'none', appearance: 'none',
//       }}
//     >
//       <svg width="26" height="26" viewBox="-13 -13 26 26" style={{ display: 'block' }}>
//         <g ref={gRef} style={{ transformOrigin: '50% 50%', willChange: 'transform' }}>
//           <path d="M0 -9 L4.5 1.5 L0 -0.8 Z" fill={ACCENT} />
//           <path d="M0 -9 L-4.5 1.5 L0 -0.8 Z" fill={ACCENT} fillOpacity="0.55" />
//           <path d="M0 9 L4.5 -1.5 L0 0.8 Z" fill={HAIR} />
//           <path d="M0 9 L-4.5 -1.5 L0 0.8 Z" fill={HAIR} fillOpacity="0.55" />
//         </g>
//         <text
//           x="0" y="-9.5" textAnchor="middle" fill="#E7E1D5"
//           fontFamily={MONO} fontSize="7" fontWeight="700"
//         >
//           N
//         </text>
//       </svg>
//     </button>
//   );
// }

// /**
//  * Map + plan. The map owns pan and zoom; the plan is one div riding an
//  * OverlayView, warped onto the ground each frame. Hand zoom comes from
//  * useMapZoom; everything else (framing, flight, turning, the raised
//  * block) is here.
//  */
// export default function PlanMap({
//   layout, selected, onSelect, matches, highlight, status, mapRef, fitRef, onReady,
//   showNumbers, setShowNumbers, showStatus, setShowStatus, reserve, share = false,
//   mapKey = 'default',
// }) {
//   const viewRef = useRef(null);
//   const hostRef = useRef(null);
//   const selRef = useRef(null);
//   /* Synced in a LAYOUT effect, declared first, so every effect and every
//      event handler in this commit already sees the new selection. A plain
//      useEffect declared further down left a window where the zoom hook
//      and the fly-in read the previous plot. */
//   useLayoutEffect(() => { selRef.current = selected; }, [selected]);
//   const shownRef = useRef(null);
//   const riseRef = useRef(0);
//   const drawRef = useRef(() => {});
//   const dragRef = useRef(null);
//   const pinchRef = useRef(new Map());
//   const pinchStartRef = useRef(null);
//   const flyRef = useRef(0);
//   const winRef = useRef(null);

//   /* the wall and dimension SVGs, written to directly */
//   const wallSvgRef = useRef(null);
//   const dimSvgRef = useRef(null);

//   /* true only while a flight is in the air */
//   const flyingRef = useRef(false);

//   /* true while the camera is being moved by hand or by a lap */
//   const turningRef = useRef(false);
//   const settleWinRef = useRef(0);

//   /* which plot the camera has already flown to */
//   const flownRef = useRef(null);

//   /* the CSS tilt the current frame was computed for */
//   const framedTiltRef = useRef(0);

//   /* the CSS camera levelling itself out on a pick */
//   const levelRef = useRef(0);

//   /* top view held until the user turns the view by hand */
//   const topLockRef = useRef(false);

//   /* the native camera's own drag, two-finger gesture and auto-spin */
//   const nativeDragRef = useRef(null);
//   const nativeRafRef = useRef(0);
//   const nativeTouchRef = useRef(0);
//   const natPtrs = useRef(new Map());
//   const natGesture = useRef(null);

//   const spinVelRef = useRef(0);
//   const spunRef = useRef(0);
//   const lapBudgetRef = useRef(Infinity);
//   const introDoneRef = useRef(false);

//   /* true once someone has zoomed or panned the OVERVIEW themselves */
//   const userViewRef = useRef(false);

//   const [pad, setPad] = useState({ x: 0, y: 0 });
//   const padRef = useRef(pad);
//   const [hover, setHover] = useState(null);
//   /* HOVER NEVER CHANGES AN OPEN PLOT. While a plot is picked, its
//      highlight and its details stay exactly as they are until another
//      plot is CLICKED. Hovering a neighbour does nothing at all, so the
//      panel cannot flick to the wrong plot's info, and the plan is not
//      re-rendered for every plot the mouse crosses. */
//   const setHoverSafe = useCallback((v) => {
//     if (turningRef.current) return;
//     if (selRef.current && v != null) return;
//     setHover((h) => (h === v ? h : v));
//   }, []);

//   /* a pick clears any hover left over from before it */
//   useEffect(() => {
//     if (selected) setHover(null);
//   }, [selected]);
//   const [map, setMap] = useState(null);
//   const [shown, setShown] = useState(null);
//   const [win, setWin] = useState(() => ({ ...layout.bounds, s: 1 }));

//   const [showFilters, setShowFilters] = useState(false);
//   const [draft, setDraft] = useState(EMPTY_FILTERS);
//   const [filterHits, setFilterHits] = useState(null);

//   const [turned, setTurned] = useState(false);
//   const [nativeSpin, setNativeSpin] = useState(false);

//   /* Status view is shown on every route: app and shared link alike. */
//   const canStatus = true;

//   const [ownNumbers, setOwnNumbers] = useState(showNumbers !== false);
//   const [ownStatus, setOwnStatus] = useState(true);

//   const numbersOn = setShowNumbers ? showNumbers : ownNumbers;
//   const statusOn = canStatus && (setShowStatus ? showStatus !== false : ownStatus);
//   const toggleNumbers = setShowNumbers || setOwnNumbers;
//   const toggleStatus = setShowStatus || setOwnStatus;

//   const { maps, error } = useGoogleMaps();
//   const { overlayRef, divs } = usePlanOverlay(maps, map, drawRef);
//   const {
//     camRef, touched, spin, setSpin, bump,
//   } = usePlanCamera({ selectedRef: selRef, hostRef, overlayRef });

//   const { toLL, toDraw, bounds } = layout;

//   const plots = useMemo(() => [...layout.byName.values()], [layout]);

//   /* Screen edges that are spoken for — broken apart so an inline
//      `reserve={{ right: 340 }}` doesn't re-aim on every render. */
//   const { left: rl = 0, right: rr = 0, top: rt = 0, bottom: rb = 0 } = reserve || {};
//   const inset = useMemo(
//     () => ({
//       left: rl, right: rr, top: rt, bottom: rb,
//     }),
//     [rl, rr, rt, rb],
//   );

//   /* Search and filter both narrow, so they intersect. */
//   const shownMatches = useMemo(() => {
//     if (matches && filterHits) {
//       return new Set([...matches].filter((n) => filterHits.has(n)));
//     }
//     return matches || filterHits;
//   }, [matches, filterHits]);

//   const onApplyFilters = useCallback((hits, next) => {
//     setFilterHits(hits);
//     setDraft(next);
//     setShowFilters(false);
//     if (hits && selRef.current && !hits.has(selRef.current)) onSelect(null);
//   }, [onSelect]);

//   const syncTurned = useCallback(() => {
//     const c = camRef.current;
//     const off = Math.abs(c.spin) > TURNED_EPS || c.tilt > TURNED_EPS;
//     setTurned((v) => (v === off ? v : off));
//   }, [camRef]);

//   /* The raised block's walls, painted by hand — never setState per frame. */
//   const paintWalls = useCallback((box, faces) => {
//     const svg = wallSvgRef.current;
//     if (!svg) return;

//     if (!box || !faces || !faces.length) {
//       svg.style.display = 'none';
//       return;
//     }

//     svg.style.display = 'block';
//     svg.style.left = `${box.x}px`;
//     svg.style.top = `${box.y}px`;
//     svg.setAttribute('width', box.w);
//     svg.setAttribute('height', box.h);
//     svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);

//     while (svg.childNodes.length > faces.length) {
//       svg.removeChild(svg.lastChild);
//     }
//     for (let i = 0; i < faces.length; i += 1) {
//       let p = svg.childNodes[i];
//       if (!p) {
//         p = document.createElementNS(SVG_NS, 'path');
//         p.setAttribute('fill', WALL_FILL);
//         p.setAttribute('stroke', WALL_EDGE);
//         p.setAttribute('stroke-width', '1');
//         svg.appendChild(p);
//       }
//       p.setAttribute('d', faces[i].d);
//     }
//   }, []);

//   /* The screen-space figures. Same imperative treatment as the walls. */
//   const paintDims = useCallback((box, items) => {
//     const svg = dimSvgRef.current;
//     if (!svg) return;

//     if (!box || !items || !items.length) {
//       svg.style.display = 'none';
//       return;
//     }

//     svg.style.display = 'block';
//     svg.style.left = `${box.x}px`;
//     svg.style.top = `${box.y}px`;
//     svg.setAttribute('width', box.w);
//     svg.setAttribute('height', box.h);
//     svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);

//     while (svg.childNodes.length > items.length) {
//       svg.removeChild(svg.lastChild);
//     }
//     for (let i = 0; i < items.length; i += 1) {
//       const it = items[i];
//       let g = svg.childNodes[i];
//       if (!g) {
//         g = document.createElementNS(SVG_NS, 'g');
//         const r = document.createElementNS(SVG_NS, 'rect');
//         r.setAttribute('rx', '7');
//         r.setAttribute('fill', CANVAS);
//         r.setAttribute('fill-opacity', '0.92');
//         r.setAttribute('stroke', HAIR);
//         r.setAttribute('stroke-width', '1');
//         const t = document.createElementNS(SVG_NS, 'text');
//         t.setAttribute('text-anchor', 'middle');
//         t.setAttribute('dy', '0.35em');
//         t.setAttribute('fill', '#E7E1D5');
//         t.setAttribute('font-family', MONO);
//         t.setAttribute('font-size', String(DIM_FONT));
//         t.setAttribute('font-weight', '600');
//         g.appendChild(r);
//         g.appendChild(t);
//         svg.appendChild(g);
//       }
//       const r = g.childNodes[0];
//       const t = g.childNodes[1];

//       g.setAttribute(
//         'transform',
//         `translate(${it.x} ${it.y}) rotate(${it.rot}) scale(1 ${it.sy})`,
//       );
//       if (t.textContent !== it.label) t.textContent = it.label;

//       const w = it.label.length * DIM_FONT * 0.62 + 14;
//       const h = DIM_FONT + 10;
//       r.setAttribute('x', String(-w / 2));
//       r.setAttribute('y', String(-h / 2));
//       r.setAttribute('width', String(w));
//       r.setAttribute('height', String(h));
//     }
//   }, []);

//   /* ---------------------------------------------------------------
//      Framing the layout — fits the PLOTS, computed square and then the
//      heading and tilt are handed back (keepCamera).
//   --------------------------------------------------------------- */
//   const fitPlan = useCallback((target, keepCamera = true) => {
//     const m = target || mapRef.current;
//     const el = viewRef.current;
//     if (!m || !el || !maps) return;

//     const b = new maps.LatLngBounds();
//     let n = 0;
//     plots.forEach((p) => {
//       (p.pts || []).forEach(([x, y]) => {
//         const ll = toLL(x, y);
//         b.extend(new maps.LatLng(ll.lat, ll.lng));
//         n += 1;
//       });
//     });

//     if (n === 0) {
//       [[bounds.x0, bounds.y0], [bounds.x1, bounds.y0],
//         [bounds.x1, bounds.y1], [bounds.x0, bounds.y1]].forEach(([x, y]) => {
//         const ll = toLL(x, y);
//         b.extend(new maps.LatLng(ll.lat, ll.lng));
//       });
//     }

//     const h0 = wrapDeg(m.getHeading() || 0);
//     const t0 = m.getTilt() || 0;
//     if (typeof m.moveCamera === 'function') m.moveCamera({ heading: 0, tilt: 0 });
//     const w = el.clientWidth;
//     let padding = FIT_PAD;
//     if (w < NARROW_PX) padding = FIT_PAD_NARROW;
//     else if (w < TABLET_PX) padding = FIT_PAD_TABLET;
//     /* the container may be oversized past the viewport (see the
//        oversizing effect): pad by the same amount so the layout is
//        framed in what is actually VISIBLE */
//     const over = padRef.current;
//     m.fitBounds(b, {
//       top: padding.top + over.y,
//       bottom: padding.bottom + over.y,
//       left: padding.left + over.x,
//       right: padding.right + over.x,
//     });
//     if (keepCamera && (h0 || t0) && typeof m.moveCamera === 'function') {
//       m.moveCamera({ heading: h0, tilt: t0 });
//     }
//   }, [maps, mapRef, plots, bounds, toLL]);

//   /* The toolbar's fit button — the one fit that levels the camera. */
//   useEffect(() => {
//     if (!fitRef) return undefined;
//     fitRef.current = () => fitPlan(undefined, false);
//     return () => { fitRef.current = null; };
//   }, [fitRef, fitPlan]);

//   /* ---------------------------------------------------------------
//      The frame a pick deserves, AT THE CAMERA'S CURRENT TILT: the zoom
//      that fits the plot, and the centre that puts it in the middle of
//      what is VISIBLE. `zForce` asks where the centre should sit IF the
//      zoom were this — used by every hand zoom to keep the plot put.
//   --------------------------------------------------------------- */
//   const pickFrame = useCallback((name, zForce, flat) => {
//     const m = mapRef.current;
//     const el = viewRef.current;
//     const plot = name && layout.byName.get(name);
//     if (!m || !el || !plot || !plot.pts.length) return null;

//     const xs = plot.pts.map((p) => p[0]);
//     const ys = plot.pts.map((p) => p[1]);
//     const x0 = Math.min(...xs); const x1 = Math.max(...xs);
//     const y0 = Math.min(...ys); const y1 = Math.max(...ys);
//     const to = toLL((x0 + x1) / 2, (y0 + y1) / 2);
//     const world = 156543.03392 * Math.cos((to.lat * Math.PI) / 180);

//     const w = el.clientWidth;
//     let boost = CLOSE_BOOST;
//     if (w < NARROW_PX) boost = CLOSE_BOOST_PHONE;
//     else if (w < TABLET_PX) boost = CLOSE_BOOST_TABLET;

//     const tiltNow = flat ? 0 : camRef.current.tilt;
//     const ct = Math.max(Math.cos(tiltNow), MIN_CT);
//     const lift = LIFT_H * Math.sin(tiltNow);

//     const needW = (x1 - x0 + GUTTER * 2) * SLACK;
//     const needH = (y1 - y0 + GUTTER * 2) * SLACK + lift * LIFT_RESERVE;

//     const availW = Math.max(
//       el.clientWidth - Math.min(inset.left + inset.right, el.clientWidth * 0.5),
//       160,
//     );
//     const availH = Math.max(
//       (el.clientHeight - Math.min(inset.top + inset.bottom, el.clientHeight * 0.5)) * ct,
//       160,
//     );

//     const mpp = Math.max(needW / availW, needH / availH) / boost;
//     const fit = clamp(Math.log2(world / mpp), FLY_MIN_Z, FLY_MAX_Z);
//     const z = zForce == null ? fit : clamp(zForce, MAP_MIN_Z, MAP_MAX_Z);

//     let aim = to;
//     const proj = m.getProjection();
//     if (proj) {
//       const scale = 2 ** z;
//       const risePx = (lift * LIFT_RESERVE * scale) / world;
//       const sx = (inset.right - inset.left) / 2;
//       const sy = (inset.bottom - inset.top) / 2 - risePx * LIFT_BIAS;
//       const s = flat ? 0 : camRef.current.spin;
//       const cx = sx * Math.cos(s) + (sy / ct) * Math.sin(s);
//       const cy = (sy / ct) * Math.cos(s) - sx * Math.sin(s);
//       const p = proj.fromLatLngToPoint(new maps.LatLng(to.lat, to.lng));
//       const q = proj.fromPointToLatLng(
//         new maps.Point(p.x + cx / scale, p.y + cy / scale),
//       );
//       if (q) aim = { lat: q.lat(), lng: q.lng() };
//     }

//     return { z, fit, aim, tilt: tiltNow };
//   }, [layout, toLL, mapRef, maps, camRef, inset]);

//   /* ── THE GESTURE FLAG ────────────────────────────────────────────
//      Up for every camera movement (turn, zoom, lap): the drawing window
//      is frozen and hover is ignored. The end is delayed 180 ms past the
//      last event so a stray frame can't settle the window early. */
//   const beginTurn = useCallback(() => {
//     clearTimeout(settleWinRef.current);
//     turningRef.current = true;
//   }, []);

//   const endTurn = useCallback(() => {
//     clearTimeout(settleWinRef.current);
//     settleWinRef.current = setTimeout(() => {
//       turningRef.current = false;
//       if (overlayRef.current) overlayRef.current.draw();
//     }, 180);
//   }, [overlayRef]);

//   useEffect(() => () => clearTimeout(settleWinRef.current), []);

//   /* Any hand zoom: stops the opening lean / lap from taking the camera
//      back, and keeps the overview from being re-fitted under the user. */
//   const onUserZoom = useCallback(() => {
//     touched.current = Date.now();
//     nativeTouchRef.current = Date.now();
//     if (!selRef.current) userViewRef.current = true;
//   }, [touched]);

//   /* ════════════════════════ THE ZOOM HOOK ════════════════════════ */
//   const {
//     zoomRef, digiRef, manualZoomRef,
//     zoomAtPlot, nudgeZoom, handleDoubleTap, stopFly, markFrame, resetLens,
//     viewZoom, lensOrigin, insideMe,
//   } = useMapZoom({
//     mapRef,
//     viewRef,
//     selected,
//     selRef,
//     overlayRef,
//     pickFrame,
//     inset,
//     flyRef,
//     flyingRef,
//     beginTurn,
//     endTurn,
//     onUserZoom,
//   });

//   /* ---------------------------------------------------------------
//      Flying in on a pick. pickFrame decides WHERE; this is the glide,
//      plus unwinding the native camera to north and flat.
//   --------------------------------------------------------------- */
//   const flyTo = useCallback((name, msIn = FLY_MS, flat = false) => {
//     const ms = reducedMotion() ? 1 : msIn;
//     const m = mapRef.current;
//     resetLens();
//     const f = pickFrame(name, undefined, flat);
//     if (!m || !f) return;

//     const z1 = f.z;
//     const { aim } = f;

//     const c0 = m.getCenter();
//     if (!c0) return;
//     const a = { lat: c0.lat(), lng: c0.lng() };
//     const z0 = m.getZoom();

//     const h0 = wrapDeg(m.getHeading() || 0);
//     const hDelta = h0 > 180 ? 360 - h0 : -h0;
//     const nt0 = m.getTilt() || 0;

//     framedTiltRef.current = f.tilt;

//     const still = Math.abs(a.lat - aim.lat) < 1e-7
//       && Math.abs(a.lng - aim.lng) < 1e-7
//       && Math.abs(z1 - z0) < 0.05
//       && Math.abs(hDelta) < 0.5 && nt0 < 0.5;
//     if (still) return;

//     m.setOptions({ isFractionalZoomEnabled: true, minZoom: MAP_MIN_Z, maxZoom: MAP_MAX_Z });

//     cancelAnimationFrame(flyRef.current);
//     flyingRef.current = true;
//     const t0 = performance.now();
//     const step = (now) => {
//       const t = easeOut(Math.min(1, (now - t0) / ms));
//       const center = {
//         lat: a.lat + (aim.lat - a.lat) * t,
//         lng: a.lng + (aim.lng - a.lng) * t,
//       };
//       const z = z0 + (z1 - z0) * t;
//       if (typeof m.moveCamera === 'function') {
//         m.moveCamera({
//           center,
//           zoom: z,
//           heading: wrapDeg(h0 + hDelta * t),
//           tilt: nt0 * (1 - t),
//         });
//       } else { m.setZoom(z); m.setCenter(center); }
//       if (t < 1) {
//         flyRef.current = requestAnimationFrame(step);
//       } else {
//         flyingRef.current = false;
//         markFrame();   // this frame is 100%
//         if (overlayRef.current) overlayRef.current.draw();
//       }
//     };
//     flyRef.current = requestAnimationFrame(step);
//   }, [mapRef, pickFrame, overlayRef, resetLens, markFrame]);

//   /* ---------------------------------------------------------------
//      Re-fitting after a tilt. Skipped once the user has zoomed by hand.
//   --------------------------------------------------------------- */
//   const refitPick = useCallback((msIn = REFIT_MS, force = false) => {
//     const ms = reducedMotion() ? 1 : msIn;
//     const m = mapRef.current;
//     if (!m || !selRef.current) return;
//     if (!force && manualZoomRef.current) return;

//     const f = pickFrame(selRef.current);
//     if (!f) return;

//     if (!force && Math.abs(f.tilt - framedTiltRef.current) < 0.02) return;
//     framedTiltRef.current = f.tilt;

//     const c0 = m.getCenter();
//     const z0 = m.getZoom();
//     if (!c0) return;
//     const a = { lat: c0.lat(), lng: c0.lng() };
//     if (!force && Math.abs(f.z - z0) < 0.04) return;

//     cancelAnimationFrame(flyRef.current);
//     flyingRef.current = true;
//     const t0 = performance.now();
//     const step = (now) => {
//       const t = easeOut(Math.min(1, (now - t0) / ms));
//       const center = {
//         lat: a.lat + (f.aim.lat - a.lat) * t,
//         lng: a.lng + (f.aim.lng - a.lng) * t,
//       };
//       const z = z0 + (f.z - z0) * t;
//       if (typeof m.moveCamera === 'function') m.moveCamera({ center, zoom: z });
//       else { m.setZoom(z); m.setCenter(center); }
//       if (t < 1) {
//         flyRef.current = requestAnimationFrame(step);
//       } else {
//         flyingRef.current = false;
//         if (!manualZoomRef.current) markFrame();
//         if (overlayRef.current) overlayRef.current.draw();
//       }
//     };
//     flyRef.current = requestAnimationFrame(step);
//   }, [mapRef, pickFrame, overlayRef, manualZoomRef, markFrame]);

//   /* ---------------------------------------------------------------
//      Back to square — the CSS camera only. The compass calls this
//      while a plot is raised.
//   --------------------------------------------------------------- */
//   const levelCam = useCallback((msIn = FLY_MS) => {
//     const ms = reducedMotion() ? 1 : msIn;
//     const c = camRef.current;
//     setSpin(false);
//     cancelAnimationFrame(levelRef.current);

//     const s0 = wrapRad(c.spin);
//     const t0 = c.tilt;
//     c.spin = s0;

//     if (Math.abs(s0) < TURNED_EPS && t0 < TURNED_EPS) {
//       framedTiltRef.current = 0;
//       return;
//     }

//     const start = performance.now();
//     const step = (now) => {
//       const e = easeOut(Math.min(1, (now - start) / ms));
//       c.spin = s0 * (1 - e);
//       c.tilt = t0 * (1 - e);
//       if (overlayRef.current) overlayRef.current.draw();
//       if (e < 1) {
//         levelRef.current = requestAnimationFrame(step);
//       } else {
//         c.spin = 0;
//         c.tilt = 0;
//         framedTiltRef.current = 0;
//         if (overlayRef.current) overlayRef.current.draw();
//         syncTurned();
//         bump((n) => n + 1);
//       }
//     };
//     levelRef.current = requestAnimationFrame(step);
//   }, [camRef, overlayRef, setSpin, syncTurned, bump]);

//   useEffect(() => () => cancelAnimationFrame(levelRef.current), []);

//   useEffect(() => { if (!selected) setSpin(false); }, [selected, setSpin]);

//   /* usePlanCamera's idle orbit is refused while the top view holds. */
//   useEffect(() => {
//     if (spin && topLockRef.current) setSpin(false);
//   }, [spin, setSpin]);
//   useEffect(() => () => cancelAnimationFrame(flyRef.current), []);

//   /* A pick flies once; a late `reserve` re-aims briefly instead. */
//   useEffect(() => {
//     if (!selected) {
//       flownRef.current = null;
//       manualZoomRef.current = false;
//       topLockRef.current = false;
//       return;
//     }
//     const reaim = flownRef.current === selected;
//     if (!reaim) manualZoomRef.current = false;
//     flownRef.current = selected;

//     if (!reaim && TOP_VIEW_ON_PICK) {
//       topLockRef.current = true;
//       levelCam(FLY_MS);
//     }
//     flyTo(selected, reaim ? REAIM_MS : FLY_MS, !reaim && TOP_VIEW_ON_PICK);
//   }, [selected, flyTo, levelCam, manualZoomRef]);

//   useEffect(() => {
//     syncTurned();
//     if (selected) setNativeSpin(false);
//   }, [selected, syncTurned]);

//   /* ── The 360, with nothing raised ── */
//   useEffect(() => {
//     if (!nativeSpin || selected) {
//       cancelAnimationFrame(nativeRafRef.current);
//       spinVelRef.current = 0;
//       return undefined;
//     }
//     spunRef.current = 0;
//     turningRef.current = true;
//     let last = performance.now();
//     const step = (now) => {
//       const dt = Math.min(0.05, (now - last) / 1000);
//       last = now;
//       const m = mapRef.current;
//       if (m && typeof m.moveCamera === 'function') {
//         const idle = !nativeTouchRef.current
//           || Date.now() - nativeTouchRef.current > NATIVE_IDLE_MS;

//         const left = lapBudgetRef.current === Infinity
//           ? Infinity
//           : lapBudgetRef.current - spunRef.current;
//         if (left <= 0.2) {
//           setNativeSpin(false);
//           return;
//         }
//         const taper = left === Infinity ? 1 : clamp(left / SPIN_TAPER_DEG, 0, 1);

//         const k = 1 - Math.exp(-(dt * 1000) / SPIN_TAU_MS);
//         spinVelRef.current += ((idle ? taper : 0) - spinVelRef.current) * k;
//         if (spinVelRef.current > 0.001) {
//           const deg = Math.min(
//             NATIVE_SPIN_DEG_PER_S * spinVelRef.current * dt,
//             left,
//           );
//           spunRef.current += deg;
//           m.moveCamera({ heading: wrapDeg((m.getHeading() || 0) + deg) });
//         }
//       }
//       nativeRafRef.current = requestAnimationFrame(step);
//     };
//     nativeRafRef.current = requestAnimationFrame(step);
//     return () => {
//       cancelAnimationFrame(nativeRafRef.current);
//       endTurn();
//     };
//   }, [nativeSpin, selected, mapRef, endTurn]);

//   useEffect(() => () => cancelAnimationFrame(nativeRafRef.current), []);

//   /* ── The opening: lean, pull back, then lap ── */
//   useEffect(() => {
//     if (!INTRO_LEAN || !map || selected || introDoneRef.current) return undefined;
//     if (typeof map.moveCamera !== 'function') return undefined;
//     if (reducedMotion()) { introDoneRef.current = true; return undefined; }

//     let raf = 0;
//     let timer = 0;

//     const lean = () => {
//       if (selRef.current) return;

//       if (nativeTouchRef.current
//         && Date.now() - nativeTouchRef.current < NATIVE_IDLE_MS) {
//         timer = setTimeout(lean, 400);
//         return;
//       }

//       introDoneRef.current = true;
//       const mark = Date.now();

//       const tilt = Math.min(INTRO_TILT_DEG, NATIVE_MAX_TILT_DEG);
//       const z0 = map.getZoom() || 18;
//       const t0 = performance.now();

//       const step = (now) => {
//         if (selRef.current || nativeTouchRef.current > mark) return;
//         const e = easeInOut(Math.min(1, (now - t0) / INTRO_MS));
//         map.moveCamera({ tilt: tilt * e, zoom: z0 - INTRO_PULL * e });
//         if (e < 1) {
//           raf = requestAnimationFrame(step);
//         } else if (INTRO_LAPS > 0) {
//           lapBudgetRef.current = 360 * INTRO_LAPS;
//           setNativeSpin(true);
//         }
//       };
//       raf = requestAnimationFrame(step);
//     };

//     timer = setTimeout(lean, INTRO_WAIT_MS);

//     return () => { clearTimeout(timer); cancelAnimationFrame(raf); };
//   }, [map, selected]);

//   /* Back to north and flat, the short way round. */
//   const nativeFaceNorth = useCallback(() => {
//     const m = mapRef.current;
//     if (!m || typeof m.moveCamera !== 'function') return;
//     setNativeSpin(false);
//     const h0 = wrapDeg(m.getHeading() || 0);
//     const t0 = m.getTilt() || 0;
//     const d = h0 > 180 ? 360 - h0 : -h0;
//     const start = performance.now();
//     const step = (now) => {
//       const k = Math.min(1, (now - start) / 500);
//       const e = easeOut(k);
//       m.moveCamera({ heading: wrapDeg(h0 + d * e), tilt: t0 * (1 - e) });
//       if (k < 1) requestAnimationFrame(step);
//     };
//     requestAnimationFrame(step);
//   }, [mapRef]);

//   const resetHeading = useCallback(() => {
//     if (selRef.current) levelCam(500);
//     else nativeFaceNorth();
//   }, [levelCam, nativeFaceNorth]);

//   /* Back out to the whole layout when a plot is dismissed. */
//   useEffect(() => {
//     if (selected || !map) return;
//     if (shownRef.current === null) return;
//     userViewRef.current = false;
//     fitPlan();
//     if (INTRO_LAPS === Infinity && !reducedMotion()) {
//       lapBudgetRef.current = Infinity;
//       setNativeSpin(true);
//     }
//   }, [selected, map, fitPlan]);

//   /* Watching the element, not the window — re-fit the overview. */
//   useEffect(() => {
//     const el = viewRef.current;
//     if (!el) return undefined;

//     let timer = 0;
//     let lastW = el.clientWidth;
//     const settle = () => {
//       clearTimeout(timer);
//       timer = setTimeout(() => {
//         if (selRef.current) return;
//         const w = el.clientWidth;
//         const widthChanged = Math.abs(w - lastW) > 40;
//         lastW = w;
//         if (userViewRef.current && !widthChanged) return;
//         fitPlan();
//       }, RESIZE_SETTLE_MS);
//     };

//     let ro = null;
//     if (typeof ResizeObserver !== 'undefined') {
//       ro = new ResizeObserver(settle);
//       ro.observe(el);
//     }
//     window.addEventListener('resize', settle);
//     window.addEventListener('orientationchange', settle);
//     const vv = window.visualViewport;
//     if (vv) vv.addEventListener('resize', settle);

//     return () => {
//       clearTimeout(timer);
//       if (ro) ro.disconnect();
//       window.removeEventListener('resize', settle);
//       window.removeEventListener('orientationchange', settle);
//       if (vv) vv.removeEventListener('resize', settle);
//     };
//   }, [fitPlan, mapRef]);

//   /* Sink whatever is up, swap the drawn plot, raise the new one. */
//   useEffect(() => {
//     if (selected === shownRef.current) return undefined;
//     let raf = 0;

//     const ramp = (from, to, ms, then) => {
//       const t0 = performance.now();
//       const step = (now) => {
//         const t = Math.min(1, (now - t0) / ms);
//         riseRef.current = from + (to - from) * easeOut(t);
//         if (overlayRef.current) overlayRef.current.draw();
//         if (t < 1) raf = requestAnimationFrame(step);
//         else {
//           bump((n) => n + 1);
//           if (then) then();
//         }
//       };
//       raf = requestAnimationFrame(step);
//     };

//     const raise = () => {
//       shownRef.current = selected;
//       setShown(selected);
//       if (selected) ramp(0, 1, UP_MS);
//       else {
//         riseRef.current = 0;
//         paintWalls(null);
//       }
//     };

//     if (shownRef.current) ramp(riseRef.current, 0, DOWN_MS, raise);
//     else raise();

//     return () => cancelAnimationFrame(raf);
//   }, [selected, overlayRef, bump, paintWalls]);

//   /* ── OVERSIZING THE MAP CONTAINER ────────────────────────────────
//      A turned CSS camera swings the container's corners into view, so
//      while a plot is up the map has to be bigger than the viewport.

//      IT ONLY EVER GROWS. Resizing the element that holds the Google map
//      makes Google re-lay its tiles and re-project the overlay one frame
//      late — that was the jump / flash on every pick and every close,
//      because the container used to grow on a pick and shrink back on a
//      close. Now it grows once (the first pick, or a bigger screen) and
//      is left alone after that. fitPlan adds the same amount to its
//      padding, so the overview still frames to the visible viewport. */
//   useEffect(() => {
//     const fit = () => {
//       const el = viewRef.current;
//       if (!el) return;
//       const cur = padRef.current;
//       /* nothing has ever needed it: keep the map flush and cheap */
//       if (!turned && !selRef.current && cur.x === 0 && cur.y === 0) return;
//       const W = el.clientWidth;
//       const H = el.clientHeight;
//       const half = Math.hypot(W / 2, H / (2 * Math.cos(MAX_TILT)));
//       const x = Math.ceil(half - W / 2);
//       const y = Math.ceil(half - H / 2);
//       if (x <= cur.x && y <= cur.y) return;
//       const next = { x: Math.max(x, cur.x), y: Math.max(y, cur.y) };
//       padRef.current = next;
//       setPad(next);
//     };
//     fit();

//     let ro = null;
//     const el = viewRef.current;
//     if (el && typeof ResizeObserver !== 'undefined') {
//       ro = new ResizeObserver(fit);
//       ro.observe(el);
//     }
//     return () => { if (ro) ro.disconnect(); };
//   }, [turned, selected]);

//   /* the map itself: built ONCE per mapKey, then only re-parented */
//   useEffect(() => {
//     if (!maps || !hostRef.current) return;
//     const slot = MAP_POOL[mapKey];

//     if (slot && slot.el.parentNode === hostRef.current) {
//       mapRef.current = slot.map;
//       setMap(slot.map);
//       return;
//     }

//     if (slot) {
//       hostRef.current.appendChild(slot.el);
//       mapRef.current = slot.map;
//       setMap(slot.map);
//       maps.event.trigger(slot.map, 'resize');
//       if (!selRef.current) fitPlan(slot.map);
//       onReady();
//       return;
//     }

//     const el = document.createElement('div');
//     el.style.cssText = 'position:absolute;inset:0;';
//     hostRef.current.appendChild(el);

//     const centre = toLL((bounds.x0 + bounds.x1) / 2, (bounds.y0 + bounds.y1) / 2);

//     if (import.meta.env.DEV) {
//       window.__MAP_LOADS__ = (window.__MAP_LOADS__ || 0) + 1;
//       // eslint-disable-next-line no-console
//       console.warn(`🗺️ new Map() #${window.__MAP_LOADS__} (key: ${mapKey})`);
//     }

//     const m = new maps.Map(el, {
//       center: centre,
//       zoom: 18,
//       mapTypeId: 'hybrid',
//       ...(GOOGLE_MAP_STYLE_ID ? { mapId: GOOGLE_MAP_STYLE_ID } : {}),
//       renderingType: maps.RenderingType.VECTOR,
//       tiltInteractionEnabled: true,
//       headingInteractionEnabled: true,
//       tilt: 0,
//       heading: 0,
//       streetViewControl: false,
//       fullscreenControl: false,
//       rotateControl: false,
//       mapTypeControl: false,
//       /* Google's own +/− is off: zoom is pinch, wheel and double-tap. */
//       zoomControl: false,
//       gestureHandling: 'greedy',
//       minZoom: MAP_MIN_Z,
//       maxZoom: MAP_MAX_Z,
//       isFractionalZoomEnabled: true,
//       backgroundColor: MAP_BG,
//     });

//     MAP_POOL[mapKey] = { map: m, el };
//     mapRef.current = m;
//     setMap(m);

//     fitPlan(m);
//     maps.event.addListenerOnce(m, 'idle', () => {
//       if (!selRef.current) fitPlan(m);
//     });

//     if (CAMERA_DEBUG) {
//       maps.event.addListenerOnce(m, 'tilesloaded', () => {
//         // eslint-disable-next-line no-console
//         console.log('rendering:', m.getRenderingType());
//         m.moveCamera({ heading: 45, tilt: 45 });
//         setTimeout(() => {
//           // eslint-disable-next-line no-console
//           console.log('after moveCamera:', m.getHeading(), m.getTilt());
//           m.moveCamera({ heading: 0, tilt: 0 });
//         }, 400);
//       });
//     }

//     onReady();
//   }, [maps, mapRef, mapKey, toLL, bounds, onReady, fitPlan]);

//   useLayoutEffect(() => {
//     winRef.current = win;
//     if (overlayRef.current) overlayRef.current.draw();
//   }, [win, overlayRef]);

//   /* ---------------------------------------------------------------
//      Only ever draw the part of the plan you can see, at the size it
//      appears on screen. Accounts for the zoom hook's magnification
//      (digiRef / lensOrigin) so the drawing stays sharp past Google's
//      limit.
//   --------------------------------------------------------------- */
//   useEffect(() => {
//     drawRef.current = (proj, dPlan, dScrim, dWall, dLift) => {
//       if (!proj || !hostRef.current || !winRef.current) return;

//       const px = ([x, y]) => {
//         const ll = toLL(x, y);
//         const q = proj.fromLatLngToDivPixel(new maps.LatLng(ll.lat, ll.lng));
//         return { x: q.x, y: q.y };
//       };
//       const ref = px([0, 0]);
//       const refX = px([100, 0]);
//       const pxPerM = Math.hypot(refX.x - ref.x, refX.y - ref.y) / 100;
//       if (!(pxPerM > 0)) return;

//       /* magnification from the zoom hook (1 = none) */
//       const k = digiRef.current || 1;

//       const W = hostRef.current.clientWidth;
//       const H = hostRef.current.clientHeight;
//       const mid = proj.fromContainerPixelToLatLng(new maps.Point(W / 2, H / 2));
//       if (!mid) return;
//       const cd = toDraw(mid.lat(), mid.lng());
//       const cap = Math.hypot(W, H) / pxPerM;
//       let r = 0;
//       [[0, 0], [W, 0], [0, H], [W, H]].forEach(([cx, cy]) => {
//         const ll = proj.fromContainerPixelToLatLng(new maps.Point(cx, cy));
//         if (!ll) return;
//         const q = toDraw(ll.lat(), ll.lng());
//         r = Math.max(r, Math.hypot(q[0] - cd[0], q[1] - cd[1]));
//       });
//       r = Math.min(r || cap * 0.5, cap) * 1.35;
//       if (k > 1.001) {
//         const vEl = viewRef.current;
//         const { ox, oy } = lensOrigin();
//         const hx = ox + (W - (vEl ? vEl.clientWidth : W)) / 2;
//         const hy = oy + (H - (vEl ? vEl.clientHeight : H)) / 2;
//         const off = Math.hypot(hx - W / 2, hy - H / 2) / pxPerM;
//         r = Math.min(r, r / k + off);
//       }
//       const nw = {
//         x0: clamp(cd[0] - r, bounds.x0 - PAD, bounds.x1 + PAD),
//         y0: clamp(cd[1] - r, bounds.y0 - PAD, bounds.y1 + PAD),
//         x1: clamp(cd[0] + r, bounds.x0 - PAD, bounds.x1 + PAD),
//         y1: clamp(cd[1] + r, bounds.y0 - PAD, bounds.y1 + PAD),
//         s: pxPerM * k,
//       };
//       const cur = winRef.current;

//       const outside = nw.x0 < cur.x0 - 0.01 || nw.y0 < cur.y0 - 0.01
//         || nw.x1 > cur.x1 + 0.01 || nw.y1 > cur.y1 + 0.01;
//       const rescaled = nw.s / cur.s > 1.6 || nw.s / cur.s < 0.45;
//       if ((outside || rescaled) && !flyingRef.current && !turningRef.current) {
//         setWin(nw);
//         return;
//       }

//       const spanX = cur.x1 - cur.x0;
//       const spanY = cur.y1 - cur.y0;
//       const s = Math.min(cur.s, MAX_SHEET / Math.max(spanX, spanY));
//       const wpx = spanX * s;
//       const hpx = spanY * s;

//       const q1 = px([cur.x0, cur.y0]);
//       const q2 = px([cur.x1, cur.y0]);
//       const q3 = px([cur.x0, cur.y1]);
//       const q4 = px([cur.x1, cur.y1]);
//       const m = `matrix3d(${quadMatrix(wpx, hpx, q1, q2, q3, q4).join(',')})`;

//       const sel = shownRef.current && layout.byName.get(shownRef.current);
//       dScrim.style.opacity = selRef.current ? '1' : '0';
//       dPlan.style.transform = m;

//       if (!sel) {
//         dLift.style.transform = m;
//         paintWalls(null);
//         paintDims(null);
//         return;
//       }

//       const cam = camRef.current;

//       /* held flat until the user turns it themselves */
//       if (topLockRef.current) { cam.spin = 0; cam.tilt = 0; }

//       const ct = Math.cos(cam.tilt);
//       const rise = LIFT_H * pxPerM * Math.sin(cam.tilt) * riseRef.current;
//       if (rise < 0.5) {
//         dLift.style.transform = m;
//         paintWalls(null);
//         paintDims(null);
//         return;
//       }
//       const up = {
//         x: (-rise / ct) * Math.sin(cam.spin),
//         y: (-rise / ct) * Math.cos(cam.spin),
//       };
//       dLift.style.transform = `translate(${up.x}px, ${up.y}px) ${m}`;

//       const ring = sel.pts.map(px);
//       const all = ring.concat(ring.map((q) => ({ x: q.x + up.x, y: q.y + up.y })));
//       const bx0 = Math.floor(Math.min(...all.map((q) => q.x))) - 2;
//       const by0 = Math.floor(Math.min(...all.map((q) => q.y))) - 2;
//       const bx1 = Math.ceil(Math.max(...all.map((q) => q.x))) + 2;
//       const by1 = Math.ceil(Math.max(...all.map((q) => q.y))) + 2;

//       const faces = ring.map((_, i) => {
//         const u = ring[i];
//         const v = ring[(i + 1) % ring.length];
//         return {
//           i,
//           depth: (u.y + v.y) * Math.cos(cam.spin) - (u.x + v.x) * Math.sin(cam.spin),
//           d: `M${u.x} ${u.y}L${v.x} ${v.y}`
//             + `L${v.x + up.x} ${v.y + up.y}L${u.x + up.x} ${u.y + up.y}Z`,
//         };
//       }).sort((u, v) => u.depth - v.depth);

//       paintWalls({ x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 }, faces);

//       if (!SCREEN_DIMS) { paintDims(null); return; }

//       const cs = Math.cos(cam.spin);
//       const ss = Math.sin(cam.spin);
//       const gx = ring.reduce((s2, p) => s2 + p.x, 0) / ring.length;
//       const gy = ring.reduce((s2, p) => s2 + p.y, 0) / ring.length;
//       const items = [];

//       for (let i = 0; i < ring.length; i += 1) {
//         const u = ring[i];
//         const v = ring[(i + 1) % ring.length];
//         const a = sel.pts[i];
//         const b = sel.pts[(i + 1) % sel.pts.length];

//         const dxc = v.x - u.x;
//         const dyc = v.y - u.y;
//         const ex = dxc * cs - dyc * ss;
//         const ey = (dxc * ss + dyc * cs) * ct;
//         if (Math.hypot(ex, ey) < DIM_MIN_EDGE) continue;

//         const mx = (u.x + v.x) / 2;
//         const my = (u.y + v.y) / 2;
//         const ox = mx - gx;
//         const oy = my - gy;
//         const osx = ox * cs - oy * ss;
//         const osy = (ox * ss + oy * cs) * ct;
//         const n = Math.hypot(osx, osy) || 1;
//         const fx = (osx / n) * DIM_OFFSET;
//         const fy = (osy / n) * DIM_OFFSET;
//         const kx = fx * cs + (fy / ct) * ss;
//         const ky = (fy / ct) * cs - fx * ss;

//         const metres = Math.hypot(b[0] - a[0], b[1] - a[1]);
//         items.push({
//           x: mx + up.x + kx,
//           y: my + up.y + ky,
//           rot: -cam.spin / RAD,
//           sy: 1 / ct,
//           label: `${metres >= 10 ? metres.toFixed(1) : metres.toFixed(2)} m`,
//         });
//       }

//       paintDims({
//         x: bx0 - DIM_PAD,
//         y: by0 - DIM_PAD,
//         w: (bx1 - bx0) + DIM_PAD * 2,
//         h: (by1 - by0) + DIM_PAD * 2,
//       }, items);
//     };
//     if (overlayRef.current) overlayRef.current.draw();
//   }, [
//     maps, map, layout, toLL, toDraw, bounds, selected, shown, win,
//     camRef, overlayRef, paintWalls, paintDims, lensOrigin, digiRef,
//   ]);

//   /* ── Turning the view, plot raised (the CSS camera) ── */
//   const applyTurn = useCallback((dSpin, dTilt, from) => {
//     if (Math.abs(dSpin) > 0.01 || Math.abs(dTilt) > 0.01) {
//       topLockRef.current = false;
//     }
//     camRef.current.spin = from.spin + dSpin;
//     camRef.current.tilt = clamp(from.tilt + dTilt, 0, MAX_TILT);
//     if (overlayRef.current) overlayRef.current.draw();
//     touched.current = Date.now();
//   }, [camRef, overlayRef, touched]);

//   /* With a plot raised the whole surface orbits on a plain drag. */
//   const startOrbit = (e) => {
//     stopFly();
//     touched.current = Date.now();
//     if (!selRef.current) return;

//     e.stopPropagation();
//     e.currentTarget.setPointerCapture(e.pointerId);

//     pinchRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

//     if (pinchRef.current.size === 2) {
//       const points = [...pinchRef.current.values()];
//       const dx = points[1].x - points[0].x;
//       const dy = points[1].y - points[0].y;
//       pinchStartRef.current = {
//         distance: Math.hypot(dx, dy),
//         zoom: viewZoom(),
//       };
//       dragRef.current = null;
//       return;
//     }

//     dragRef.current = {
//       x: e.clientX, y: e.clientY,
//       spin: camRef.current.spin, tilt: camRef.current.tilt, moved: false,
//     };
//   };

//   const onPointerMove = (e) => {
//     if (pinchRef.current.has(e.pointerId)) {
//       pinchRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
//     }

//     if (pinchRef.current.size >= 2) {
//       const start = pinchStartRef.current;
//       const points = [...pinchRef.current.values()];
//       if (!start || points.length < 2) return;

//       /* Touch pinches are zoomed by the hook's document-level handler.
//          This only zooms a non-touch pair (a pen and a finger). */
//       if (e.pointerType !== 'touch') {
//         const dx = points[1].x - points[0].x;
//         const dy = points[1].y - points[0].y;
//         const distance = Math.max(1, Math.hypot(dx, dy));
//         const zoomDelta = Math.log2(distance / Math.max(1, start.distance));
//         zoomAtPlot(clamp(start.zoom + zoomDelta * PINCH_GAIN, MAP_MIN_Z, VIRTUAL_MAX_Z));
//       }
//       manualZoomRef.current = true;
//       touched.current = Date.now();
//       return;
//     }

//     const g = dragRef.current;
//     if (!g) return;
//     const dx = e.clientX - g.x;
//     const dy = e.clientY - g.y;
//     if (Math.abs(dx) > 3 || Math.abs(dy) > 3) g.moved = true;
//     applyTurn(dx * 0.008, -dy * 0.006, g);
//   };

//   const endDrag = (e) => {
//     pinchRef.current.delete(e?.pointerId);

//     if (pinchRef.current.size < 2) {
//       pinchStartRef.current = null;
//     }

//     touched.current = Date.now();

//     if (pinchRef.current.size > 0 || pinchStartRef.current) {
//       dragRef.current = null;
//       if (pinchRef.current.size === 0) pinchStartRef.current = null;
//       syncTurned();
//       bump((n) => n + 1);
//       return;
//     }

//     dragRef.current = null;
//     syncTurned();
//     bump((n) => n + 1);
//     refitPick();
//   };

//   /* ── TURNING THE MAP, FROM ANYWHERE, ON ANY DEVICE (nothing raised) ── */
//   const INTERACTIVE = 'button, a, input, select, textarea, label, [role="button"]';
//   useEffect(() => {
//     if (selected) return undefined;

//     const onDown = (e) => {
//       const m = mapRef.current;
//       if (!m || typeof m.moveCamera !== 'function') return;
//       if (!insideMe(e)) return;
//       if (e.pointerType !== 'touch') {
//         if (e.button !== 0) return;
//         if (e.target && e.target.closest && e.target.closest(INTERACTIVE)) return;
//         stopFly();
//         beginTurn();
//         nativeTouchRef.current = Date.now();
//         nativeDragRef.current = {
//           x: e.clientX, y: e.clientY,
//           heading: m.getHeading() || 0, tilt: m.getTilt() || 0,
//         };
//         m.setOptions({ draggable: false });
//         return;
//       }

//       natPtrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
//       nativeTouchRef.current = Date.now();
//       if (natPtrs.current.size === 2) {
//         const [p, q] = [...natPtrs.current.values()];
//         natGesture.current = {
//           angle: Math.atan2(q.y - p.y, q.x - p.x),
//           dist: Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)),
//           midY: (p.y + q.y) / 2,
//           heading: m.getHeading() || 0,
//           tilt: m.getTilt() || 0,
//           zoom: m.getZoom() || 18,
//         };
//         stopFly();
//         beginTurn();
//         m.setOptions({ gestureHandling: 'none', draggable: false });
//       }
//     };

//     const onMove = (e) => {
//       const d = nativeDragRef.current;
//       if (d && e.pointerType !== 'touch') {
//         const m2 = mapRef.current;
//         if (!m2) return;
//         nativeTouchRef.current = Date.now();
//         m2.moveCamera({
//           heading: wrapDeg(d.heading + (e.clientX - d.x) * NATIVE_SPIN_PER_PX),
//           tilt: clamp(d.tilt - (e.clientY - d.y) * NATIVE_TILT_PER_PX, 0, NATIVE_MAX_TILT_DEG),
//         });
//         return;
//       }

//       if (!natPtrs.current.has(e.pointerId)) return;
//       natPtrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
//       const g = natGesture.current;
//       const m = mapRef.current;
//       if (!g || !m || natPtrs.current.size < 2) return;

//       const [p, q] = [...natPtrs.current.values()];
//       let dA = (Math.atan2(q.y - p.y, q.x - p.x) - g.angle) / RAD;
//       if (dA > 180) dA -= 360;
//       if (dA < -180) dA += 360;

//       const dist = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y));
//       const midY = (p.y + q.y) / 2;
//       const spread = Math.abs(Math.log2(dist / g.dist));
//       if (spread > 0.15) g.midY = midY;

//       m.moveCamera({
//         heading: wrapDeg(g.heading - dA),
//         tilt: clamp(g.tilt + (g.midY - midY) * NATIVE_TILT_PER_PX, 0, NATIVE_MAX_TILT_DEG),
//         zoom: clamp(g.zoom + Math.log2(dist / g.dist), MAP_MIN_Z, MAP_MAX_Z),
//       });
//       nativeTouchRef.current = Date.now();
//     };

//     const onUp = (e) => {
//       if (nativeDragRef.current) {
//         nativeDragRef.current = null;
//         const m2 = mapRef.current;
//         if (m2 && !selRef.current) m2.setOptions({ draggable: true });
//       }
//       natPtrs.current.delete(e.pointerId);
//       if (natGesture.current && natPtrs.current.size < 2) {
//         natGesture.current = null;
//         const m = mapRef.current;
//         if (m && !selRef.current) {
//           m.setOptions({ gestureHandling: 'greedy', draggable: true });
//         }
//       }
//       nativeTouchRef.current = Date.now();
//       if (!natGesture.current && !nativeDragRef.current) endTurn();
//     };

//     const onTouchMove = (e) => {
//       if (natGesture.current && e.cancelable) e.preventDefault();
//     };
//     const onGesture = (e) => { if (e.cancelable) e.preventDefault(); };

//     const cap = { capture: true };
//     document.addEventListener('pointerdown', onDown, cap);
//     document.addEventListener('pointermove', onMove, cap);
//     document.addEventListener('pointerup', onUp, cap);
//     document.addEventListener('pointercancel', onUp, cap);
//     document.addEventListener('touchmove', onTouchMove, { capture: true, passive: false });
//     document.addEventListener('gesturestart', onGesture, { capture: true, passive: false });
//     document.addEventListener('gesturechange', onGesture, { capture: true, passive: false });

//     return () => {
//       document.removeEventListener('pointerdown', onDown, cap);
//       document.removeEventListener('pointermove', onMove, cap);
//       document.removeEventListener('pointerup', onUp, cap);
//       document.removeEventListener('pointercancel', onUp, cap);
//       document.removeEventListener('touchmove', onTouchMove, { capture: true });
//       document.removeEventListener('gesturestart', onGesture, { capture: true });
//       document.removeEventListener('gesturechange', onGesture, { capture: true });
//       natPtrs.current.clear();
//       natGesture.current = null;
//       nativeDragRef.current = null;
//     };
//   }, [selected, mapRef, stopFly, beginTurn, endTurn, insideMe]);

//   /* Any touch of the map hands the auto-spin back to the user. */
//   const noteNativeTouch = () => {
//     nativeTouchRef.current = Date.now();
//     userViewRef.current = true;
//   };

//   /* A wheel zoom on the overview is the user's too. */
//   useEffect(() => {
//     const el = viewRef.current;
//     if (!el) return undefined;
//     const onAnyWheel = () => {
//       nativeTouchRef.current = Date.now();
//       userViewRef.current = true;
//     };
//     el.addEventListener('wheel', onAnyWheel, { passive: true, capture: true });
//     return () => el.removeEventListener('wheel', onAnyWheel, { capture: true });
//   }, []);

//   /* A tap that never became a drag is meant for whatever sits under it. */
//   const pickThrough = (e) => {
//     const surface = e.currentTarget;
//     const prev = surface.style.pointerEvents;
//     surface.style.pointerEvents = 'none';
//     const el = document.elementFromPoint(e.clientX, e.clientY);
//     surface.style.pointerEvents = prev;
//     const hit = el && el.closest && el.closest('[data-plot]');
//     return hit ? hit.getAttribute('data-plot') : null;
//   };

//   const endOrbit = (e) => {
//     const g = dragRef.current;

//     pinchRef.current.delete(e.pointerId);

//     if (pinchStartRef.current) {
//       if (pinchRef.current.size < 2) pinchStartRef.current = null;
//       dragRef.current = null;
//       touched.current = Date.now();
//       syncTurned();
//       bump((n) => n + 1);
//       return;
//     }

//     touched.current = Date.now();
//     dragRef.current = null;
//     syncTurned();
//     bump((n) => n + 1);

//     if (g && g.moved) { refitPick(); return; }

//     /* double-tap = closer (from the zoom hook) */
//     if (handleDoubleTap(e)) return;

//     const name = pickThrough(e);
//     if (name && name !== selRef.current) onSelect(name);
//   };

//   /* Google's drag and wheel are taken over while a plot is up. */
//   useEffect(() => {
//     const m = mapRef.current;
//     if (!m) return;
//     if (selected) {
//       natPtrs.current.clear();
//       natGesture.current = null;
//       nativeDragRef.current = null;
//     }
//     m.setOptions({
//       draggable: !selected,
//       scrollwheel: !selected,
//       gestureHandling: 'greedy',
//     });
//   }, [selected, mapRef, map]);

//   const shownPlot = shown ? layout.byName.get(shown) : null;

//   const spanX = win.x1 - win.x0;
//   const spanY = win.y1 - win.y0;
//   const sheetS = Math.min(win.s, MAX_SHEET / Math.max(spanX, spanY));
//   const viewBox = `${win.x0} ${win.y0} ${spanX} ${spanY}`;
//   const sheetW = spanX * sheetS;
//   const sheetH = spanY * sheetS;

//   const onPickPlot = useCallback((name) => {
//     if (dragRef.current && dragRef.current.moved) return;
//     onSelect(name);
//   }, [onSelect]);

//   const planLayer = divs && createPortal(
//     <svg
//       viewBox={viewBox}
//       width={sheetW}
//       height={sheetH}
//       style={{
//         overflow: 'hidden', display: 'block',
//         cursor: selected ? 'grab' : 'pointer',
//         touchAction: selected ? 'none' : 'auto',
//       }}
//       onPointerDown={startOrbit}
//       onPointerMove={onPointerMove}
//       onPointerUp={endDrag}
//       onPointerCancel={endDrag}
//       onMouseLeave={() => setHoverSafe(null)}
//     >
//       <PlanContentMemo
//         layout={layout}
//         selected={shown}
//         matches={shownMatches}
//         highlight={highlight}
//         status={status}
//         showNumbers={numbersOn}
//         showStatus={statusOn}
//         hover={selected ? null : hover}
//         setHover={setHoverSafe}
//         onPick={onPickPlot}
//       />
//     </svg>,
//     divs.plan,
//   );

//   const wallLayer = divs && createPortal(
//     <>
//       <svg
//         ref={wallSvgRef}
//         style={{
//           position: 'absolute', left: 0, top: 0,
//           display: 'none', pointerEvents: 'none',
//         }}
//       />
//       <svg
//         ref={dimSvgRef}
//         style={{
//           position: 'absolute', left: 0, top: 0,
//           display: 'none', pointerEvents: 'none', overflow: 'visible',
//         }}
//       />
//     </>,
//     divs.wall,
//   );

//   const liftLayer = divs && shownPlot && createPortal(
//     <svg
//       viewBox={viewBox}
//       width={sheetW}
//       height={sheetH}
//       style={{ overflow: 'hidden', display: 'block' }}
//     >
//       <path
//         d={pathWithHoles(shownPlot.pts)}
//         fill={SELECTED_FILL}
//         stroke="#E9C6F2"
//         strokeWidth={SEL_STROKE}
//       />
//       {!SCREEN_DIMS && <DimensionOverlay plot={shownPlot} />}
//     </svg>,
//     divs.lift,
//   );

//   return (
//     <>
//       <div
//         ref={viewRef}
//         onTouchStart={noteNativeTouch}
//         onPointerDown={noteNativeTouch}
//         onContextMenu={(e) => e.preventDefault()}
//         className="plan-map-viewport"
//         style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: MAP_BG }}
//       >
//         {/* the zoom hook's magnifier — scaled only past Google's limit */}
//         <div ref={zoomRef} style={{ position: 'absolute', inset: 0 }}>
//           <div
//             ref={hostRef}
//             style={{
//               position: 'absolute',
//               left: -pad.x, top: -pad.y, right: -pad.x, bottom: -pad.y,
//               background: MAP_BG, transformOrigin: '50% 50%', willChange: 'transform',
//               cursor: selected ? 'grab' : 'default',
//             }}
//           />
//         </div>
//       </div>

//       {/* orbit surface: covers the map while a plot is up */}
//       {selected && (
//         <div
//           onPointerDown={startOrbit}
//           onPointerMove={onPointerMove}
//           onPointerUp={endOrbit}
//           onPointerCancel={endOrbit}
//           style={{
//             position: 'absolute', inset: 0, zIndex: 5,
//             touchAction: 'none', cursor: 'grab',
//           }}
//         />
//       )}

//       {planLayer}
//       {wallLayer}
//       {liftLayer}

//       <Compass
//         mapRef={mapRef}
//         camRef={camRef}
//         selectedRef={selRef}
//         onReset={resetHeading}
//       />

//       {!showFilters && (
//         <button
//           type="button"
//           onClick={() => setShowFilters(true)}
//           className="filter-toggle-btn"
//           style={{
//             font: `500 13px/1 ${MONO}`,
//             color: filterHits ? CANVAS : '#E7E1D5',
//             background: filterHits ? ACCENT : CANVAS,
//             border: `1px solid ${filterHits ? ACCENT : HAIR}`,
//             borderRadius: 10,
//             padding: '11px 10px',
//             cursor: 'pointer',
//           }}
//         >
//           Filters{filterHits ? ` · ${filterHits.size}` : ''}
//         </button>
//       )}

//       {showFilters && (
//         <FilterPanel
//           plots={plots}
//           filters={draft}
//           onApply={onApplyFilters}
//           onClose={() => setShowFilters(false)}
//         />
//       )}

//       <MapToggles
//         showNumbers={numbersOn}
//         setShowNumbers={toggleNumbers}
//         showStatus={statusOn}
//         setShowStatus={canStatus ? toggleStatus : null}
//       />

//       {canStatus && (
//         <StatusLegend plots={plots} status={status} show={statusOn} />
//       )}

//       {error && (
//         <div style={{
//           position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
//           padding: 24, background: CANVAS, color: '#E68A72', fontFamily: MONO,
//           fontSize: 13, textAlign: 'center', lineHeight: 1.6,
//         }}>
//           {error}
//         </div>
//       )}
//     </>
//   );
// }




import React, {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from 'react';
import { createPortal } from 'react-dom';

import PlanContent from './PlanContent';
import DimensionOverlay from './DimensionOverlay';
import FilterPanel from './FilterPanel';
import StatusLegend from './Statuslegend';
import MapToggles from './Maptoggles';

import { useGoogleMaps } from '../../hooks/useGoogleMaps';
import { usePlanCamera } from '../../hooks/usePlanCamera';
import { usePlanOverlay } from '../../hooks/usePlanOverlay';
import {
  useMapZoom, MAP_MIN_Z, MAP_MAX_Z, VIRTUAL_MAX_Z, PINCH_GAIN,
} from '../../hooks/useMapZoom';

import { GOOGLE_MAP_STYLE_ID, PAD, MAX_SHEET } from '../../config/site';
import { clamp } from '../../lib/units';
import { quadMatrix } from '../../lib/matrix';
import { pathWithHoles } from '../../lib/geometry';
import { EMPTY_FILTERS } from '../../lib/filters';
import {
  ACCENT, CANVAS, HAIR, LIFT_H, MAX_TILT, MONO,
  SEL_STROKE, SELECTED_FILL, WALL_EDGE, WALL_FILL,
} from '../../theme/tokens';

import '../../styles/home.css';

export const DOWN_MS = 190;   // the old plot sinking
export const UP_MS = 430;     // the new one rising
export const FLY_MS = 900;    // the camera closing in on a pick
export const REAIM_MS = 320;  // the same pick re-aimed once a panel opens
export const REFIT_MS = 260;  // the frame settling after a tilt
export const easeOut = (t) => 1 - (1 - t) ** 3;

/* Slow at both ends. Used by the opening move, which has to start and
   finish from a standstill — easeOut alone leaves at full speed, which
   is the jerk on the first frame. */
export const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2);

/* ── THE COLOUR BEHIND THE MAP ───────────────────────────────────────
   Shown in three places, and they must agree or a seam appears at the
   edge of the frame: before the tiles land, in the gaps a turned
   camera opens at the corners, and under the container while it is
   oversized for a raised plot.

   Black rather than CANVAS so the satellite imagery has no visible
   frame around it. Everything else in this file stays on CANVAS on
   purpose — the panels, the compass, the wall fills and the label
   boxes all sit OVER imagery, and at full black their text and their
   borders stop reading. */
const MAP_BG = '#000';

const SVG_NS = 'http://www.w3.org/2000/svg';

/* The map pool: one map per mapKey, built once and only re-parented. */
const MAP_POOL = (() => {
  if (typeof window === 'undefined') return {};
  if (!window.__PLAN_MAP_POOL__) window.__PLAN_MAP_POOL__ = {};
  return window.__PLAN_MAP_POOL__;
})();

/* ── ONE PLACE FRAMES THE MAP ────────────────────────────────────────
   This file. fitPlan for the whole layout, flyTo for a pick, and
   nothing else may call fitBounds or setZoom on this map — a second
   fitBounds from a parent runs afterwards and silently wins, which is
   what used to leave a picked plot small in the middle of the frame
   however tight the close-up was made.

   Space taken by chrome is DECLARED, not framed around: pass `reserve`
   ({ left, right, top, bottom } in screen px) and flyTo aims off centre
   by that much. The toolbar's fit button gets fitPlan back through
   `fitRef` rather than reimplementing it.

   ALL HAND ZOOM (pinch, wheel, + / −, double-tap, the lens past
   Google's limit) lives in hooks/useMapZoom.js. */

/* ── TWO CAMERAS, ONE AT A TIME ──────────────────────────────────────
   A PICKED PLOT: the map CONTAINER is CSS-transformed by camRef, which
   is what puts the raised block, its walls, the scrim and the plan in
   one space that turns together.

   THE UNPICKED MAP: Google's own camera turns instead — real heading
   and tilt — so the imagery goes round a full 360° with the plan riding
   on it, and because nothing is CSS-transformed the container needs no
   oversizing and there is no padding at all in that state.

   They must never both be off square at once, or the block would lean
   by the sum. flyTo unwinds the native camera to north and flat across
   the flight in, so the CSS camera takes over from square.

   THE NATIVE HALF NEEDS A VECTOR MAP: GOOGLE_MAP_STYLE_ID must be a Map
   ID whose style is Vector. On raster, heading and tilt are accepted
   and ignored. */

const RAD = Math.PI / 180;
const NATIVE_MAX_TILT_DEG = Math.min(MAX_TILT / RAD, 67.5);  // vector cap
const NATIVE_SPIN_DEG_PER_S = 10;                            // a lap in 36s
const NATIVE_IDLE_MS = 2500;
const NATIVE_SPIN_PER_PX = 0.4;   // degrees of heading per px of drag
const NATIVE_TILT_PER_PX = 0.3;

/* ── THE OPENING ───────────────────────────────────────────────────
   IT OPENS FLAT AND NORTH-UP, and stays that way until a hand moves
   it. The opening move is OFF; these turn it back on:

     INTRO_LEAN   true and the camera eases over to INTRO_TILT_DEG once
                  the fit has landed, instead of holding flat.
     INTRO_LAPS   0 = hands only · 1 = one lap then stop · Infinity =
                  it keeps turning until someone touches the map.

   Any of it is abandoned the moment anyone touches the map, and none of
   it runs for someone who has asked for reduced motion. */
const INTRO_LEAN = false;
const INTRO_LAPS = 0;

/* Prints the renderer and whether a test turn took. Off in anything a
   customer will see. */
const CAMERA_DEBUG = false;
const INTRO_WAIT_MS = 700;
const INTRO_TILT_DEG = 45;
const INTRO_PULL = 0.35;
const INTRO_MS = 1600;
const SPIN_TAU_MS = 900;

/* The last stretch of a counted lap, in degrees, over which the speed
   is taken off. */
const SPIN_TAPER_DEG = 60;

/* The close-up. See the original notes: GUTTER must cover
   DimensionOverlay's off + txt; CLOSE_BOOST is the knob if a pick is
   not close enough; FLY_MAX_Z must not exceed MAP_MAX_Z. */
const GUTTER = 1.8;
const LIFT_RESERVE = 0.4;
const CLOSE_BOOST = 1.6;          // desktop
const CLOSE_BOOST_TABLET = 1.85;
const CLOSE_BOOST_PHONE = 2.1;
const SLACK = 1.0;
const LIFT_BIAS = 0.5;
const FLY_MIN_Z = 17;
const FLY_MAX_Z = 24;

/* The vertical budget is squashed by cos(tilt). Floored so a camera
   tilted right over cannot drive the fit to nothing. */
const MIN_CT = 0.35;

/* ── THE DIMENSION FIGURES ────────────────────────────────────────
   Screen-space figures. OFF BY DEFAULT — DimensionOverlay is better
   (fillet runs, extension lines, name + area). Turning this on skips
   DimensionOverlay automatically. */
const SCREEN_DIMS = false;
const DIM_FONT = 12;
const DIM_OFFSET = 24;
const DIM_MIN_EDGE = 34;
const DIM_PAD = 120;

/* How far the CSS camera must be off square before the container counts
   as turned. */
const TURNED_EPS = 0.001;

/* Clear ground kept around the whole layout when framing it, in screen
   px. Top and bottom cover the logo header and the Filters button. */
const FIT_PAD        = { top: 84, right: 0, bottom: 0,  left: 0 };
const FIT_PAD_TABLET = { top: 70, right: 0, bottom: 110, left: 0 };
const FIT_PAD_NARROW = { top: 56, right: 0, bottom: 130, left: 0 };
const NARROW_PX = 600;    // phone
const TABLET_PX = 1024;   // tablet, and a narrow desktop window

/* Phone resizes arrive in bursts; collapsed into one call. */
const RESIZE_SETTLE_MS = 120;

const reducedMotion = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (err) {
    return false;
  }
};

/* env() fallback inside the calc for older WebKit. */
const safeArea = (side, base) => `calc(${base}px + env(safe-area-inset-${side}, 0px))`;

/* A pick opens FLAT — straight down, north up. Set false to keep the
   heading and tilt the user arrived with. */
const TOP_VIEW_ON_PICK = true;

const wrapDeg = (d) => ((d % 360) + 360) % 360;

/* radians, folded to the short way round */
const wrapRad = (r) => {
  const two = Math.PI * 2;
  return (((r + Math.PI) % two) + two) % two - Math.PI;
};

/* The plan is held still while the view turns. */
const PlanContentMemo = React.memo(PlanContent);

/* ── THE COMPASS ─────────────────────────────────────────────────────
   Reads whichever camera is live and writes the needle's rotation
   straight to the DOM on a rAF — never setState. */
function Compass({ mapRef, camRef, selectedRef, onReset }) {
  const gRef = useRef(null);
  const lastRef = useRef(null);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const g = gRef.current;
      if (g) {
        const deg = selectedRef.current
          ? camRef.current.spin / RAD
          : -(mapRef.current?.getHeading?.() || 0);
        const r = Math.round(deg * 10) / 10;
        if (r !== lastRef.current) {
          lastRef.current = r;
          g.style.transform = `rotate(${r}deg)`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mapRef, camRef, selectedRef]);

  return (
    <button
      type="button"
      title="Face north"
      aria-label="Face north"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onReset}
      style={{
        position: 'absolute', zIndex: 6,
        right: safeArea('right', 12),
        top: FIT_PAD.top + 4,
        width: 44, height: 44,
        display: 'grid', placeItems: 'center', padding: 0,
        background: CANVAS, border: `1px solid ${HAIR}`, borderRadius: 22,
        cursor: 'pointer', touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        WebkitAppearance: 'none', appearance: 'none',
      }}
    >
      <svg width="26" height="26" viewBox="-13 -13 26 26" style={{ display: 'block' }}>
        <g ref={gRef} style={{ transformOrigin: '50% 50%', willChange: 'transform' }}>
          <path d="M0 -9 L4.5 1.5 L0 -0.8 Z" fill={ACCENT} />
          <path d="M0 -9 L-4.5 1.5 L0 -0.8 Z" fill={ACCENT} fillOpacity="0.55" />
          <path d="M0 9 L4.5 -1.5 L0 0.8 Z" fill={HAIR} />
          <path d="M0 9 L-4.5 -1.5 L0 0.8 Z" fill={HAIR} fillOpacity="0.55" />
        </g>
        <text
          x="0" y="-9.5" textAnchor="middle" fill="#E7E1D5"
          fontFamily={MONO} fontSize="7" fontWeight="700"
        >
          N
        </text>
      </svg>
    </button>
  );
}

/**
 * Map + plan. The map owns pan and zoom; the plan is one div riding an
 * OverlayView, warped onto the ground each frame. Hand zoom comes from
 * useMapZoom; everything else (framing, flight, turning, the raised
 * block) is here.
 */
export default function PlanMap({
  layout, selected, onSelect, matches, highlight, status, mapRef, fitRef, onReady,
  showNumbers, setShowNumbers, showStatus, setShowStatus, reserve, share = false,
  mapKey = 'default',
}) {
  const viewRef = useRef(null);
  const hostRef = useRef(null);
  const selRef = useRef(null);
  /* Synced in a LAYOUT effect, declared first, so every effect and every
     event handler in this commit already sees the new selection. A plain
     useEffect declared further down left a window where the zoom hook
     and the fly-in read the previous plot. */
  useLayoutEffect(() => { selRef.current = selected; }, [selected]);
  const shownRef = useRef(null);
  const riseRef = useRef(0);
  const drawRef = useRef(() => {});
  const dragRef = useRef(null);
  const pinchRef = useRef(new Map());
  const pinchStartRef = useRef(null);
  const flyRef = useRef(0);
  const winRef = useRef(null);

  /* the wall and dimension SVGs, written to directly */
  const wallSvgRef = useRef(null);
  const dimSvgRef = useRef(null);

  /* true only while a flight is in the air */
  const flyingRef = useRef(false);

  /* true while the camera is being moved by hand or by a lap */
  const turningRef = useRef(false);
  const settleWinRef = useRef(0);

  /* which plot the camera has already flown to */
  const flownRef = useRef(null);

  /* the CSS tilt the current frame was computed for */
  const framedTiltRef = useRef(0);

  /* the CSS camera levelling itself out on a pick */
  const levelRef = useRef(0);

  /* top view held until the user turns the view by hand */
  const topLockRef = useRef(false);

  /* the native camera's own drag, two-finger gesture and auto-spin */
  const nativeDragRef = useRef(null);
  const nativeRafRef = useRef(0);
  const nativeTouchRef = useRef(0);
  const natPtrs = useRef(new Map());
  const natGesture = useRef(null);

  const spinVelRef = useRef(0);
  const spunRef = useRef(0);
  const lapBudgetRef = useRef(Infinity);
  const introDoneRef = useRef(false);

  /* true once someone has zoomed or panned the OVERVIEW themselves */
  const userViewRef = useRef(false);

  const [pad, setPad] = useState({ x: 0, y: 0 });
  const padRef = useRef(pad);
  const [hover, setHover] = useState(null);
  /* HOVER NEVER CHANGES AN OPEN PLOT. While a plot is picked, its
     highlight and its details stay exactly as they are until another
     plot is CLICKED. Hovering a neighbour does nothing at all, so the
     panel cannot flick to the wrong plot's info, and the plan is not
     re-rendered for every plot the mouse crosses. */
  const setHoverSafe = useCallback((v) => {
    if (turningRef.current) return;
    if (selRef.current && v != null) return;
    setHover((h) => (h === v ? h : v));
  }, []);

  /* a pick clears any hover left over from before it */
  useEffect(() => {
    if (selected) setHover(null);
  }, [selected]);
  const [map, setMap] = useState(null);
  const [shown, setShown] = useState(null);
  const [win, setWin] = useState(() => ({ ...layout.bounds, s: 1 }));

  const [showFilters, setShowFilters] = useState(false);
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [filterHits, setFilterHits] = useState(null);

  const [turned, setTurned] = useState(false);
  const [nativeSpin, setNativeSpin] = useState(false);

  /* Status view is shown on every route: app and shared link alike. */
  const canStatus = true;

  const [ownNumbers, setOwnNumbers] = useState(showNumbers !== false);
  const [ownStatus, setOwnStatus] = useState(true);

  const numbersOn = setShowNumbers ? showNumbers : ownNumbers;
  const statusOn = canStatus && (setShowStatus ? showStatus !== false : ownStatus);
  const toggleNumbers = setShowNumbers || setOwnNumbers;
  const toggleStatus = setShowStatus || setOwnStatus;

  const { maps, error } = useGoogleMaps();
  const { overlayRef, divs } = usePlanOverlay(maps, map, drawRef);
  const {
    camRef, touched, spin, setSpin, bump,
  } = usePlanCamera({ selectedRef: selRef, hostRef, overlayRef });

  const { toLL, toDraw, bounds } = layout;

  const plots = useMemo(() => [...layout.byName.values()], [layout]);

  /* Screen edges that are spoken for — broken apart so an inline
     `reserve={{ right: 340 }}` doesn't re-aim on every render. */
  const { left: rl = 0, right: rr = 0, top: rt = 0, bottom: rb = 0 } = reserve || {};
  const inset = useMemo(
    () => ({
      left: rl, right: rr, top: rt, bottom: rb,
    }),
    [rl, rr, rt, rb],
  );

  /* Search and filter both narrow, so they intersect. */
  const shownMatches = useMemo(() => {
    if (matches && filterHits) {
      return new Set([...matches].filter((n) => filterHits.has(n)));
    }
    return matches || filterHits;
  }, [matches, filterHits]);

  const onApplyFilters = useCallback((hits, next) => {
    setFilterHits(hits);
    setDraft(next);
    setShowFilters(false);
    if (hits && selRef.current && !hits.has(selRef.current)) onSelect(null);
  }, [onSelect]);

  const syncTurned = useCallback(() => {
    const c = camRef.current;
    const off = Math.abs(c.spin) > TURNED_EPS || c.tilt > TURNED_EPS;
    setTurned((v) => (v === off ? v : off));
  }, [camRef]);

  /* The raised block's walls, painted by hand — never setState per frame. */
  const paintWalls = useCallback((box, faces) => {
    const svg = wallSvgRef.current;
    if (!svg) return;

    if (!box || !faces || !faces.length) {
      svg.style.display = 'none';
      return;
    }

    svg.style.display = 'block';
    svg.style.left = `${box.x}px`;
    svg.style.top = `${box.y}px`;
    svg.setAttribute('width', box.w);
    svg.setAttribute('height', box.h);
    svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);

    while (svg.childNodes.length > faces.length) {
      svg.removeChild(svg.lastChild);
    }
    for (let i = 0; i < faces.length; i += 1) {
      let p = svg.childNodes[i];
      if (!p) {
        p = document.createElementNS(SVG_NS, 'path');
        p.setAttribute('fill', WALL_FILL);
        p.setAttribute('stroke', WALL_EDGE);
        p.setAttribute('stroke-width', '1');
        svg.appendChild(p);
      }
      p.setAttribute('d', faces[i].d);
    }
  }, []);

  /* The screen-space figures. Same imperative treatment as the walls. */
  const paintDims = useCallback((box, items) => {
    const svg = dimSvgRef.current;
    if (!svg) return;

    if (!box || !items || !items.length) {
      svg.style.display = 'none';
      return;
    }

    svg.style.display = 'block';
    svg.style.left = `${box.x}px`;
    svg.style.top = `${box.y}px`;
    svg.setAttribute('width', box.w);
    svg.setAttribute('height', box.h);
    svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);

    while (svg.childNodes.length > items.length) {
      svg.removeChild(svg.lastChild);
    }
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      let g = svg.childNodes[i];
      if (!g) {
        g = document.createElementNS(SVG_NS, 'g');
        const r = document.createElementNS(SVG_NS, 'rect');
        r.setAttribute('rx', '7');
        r.setAttribute('fill', CANVAS);
        r.setAttribute('fill-opacity', '0.92');
        r.setAttribute('stroke', HAIR);
        r.setAttribute('stroke-width', '1');
        const t = document.createElementNS(SVG_NS, 'text');
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('dy', '0.35em');
        t.setAttribute('fill', '#E7E1D5');
        t.setAttribute('font-family', MONO);
        t.setAttribute('font-size', String(DIM_FONT));
        t.setAttribute('font-weight', '600');
        g.appendChild(r);
        g.appendChild(t);
        svg.appendChild(g);
      }
      const r = g.childNodes[0];
      const t = g.childNodes[1];

      g.setAttribute(
        'transform',
        `translate(${it.x} ${it.y}) rotate(${it.rot}) scale(1 ${it.sy})`,
      );
      if (t.textContent !== it.label) t.textContent = it.label;

      const w = it.label.length * DIM_FONT * 0.62 + 14;
      const h = DIM_FONT + 10;
      r.setAttribute('x', String(-w / 2));
      r.setAttribute('y', String(-h / 2));
      r.setAttribute('width', String(w));
      r.setAttribute('height', String(h));
    }
  }, []);

  /* ---------------------------------------------------------------
     Framing the layout — fits the PLOTS, computed square and then the
     heading and tilt are handed back (keepCamera).
  --------------------------------------------------------------- */
  const fitPlan = useCallback((target, keepCamera = true) => {
    const m = target || mapRef.current;
    const el = viewRef.current;
    if (!m || !el || !maps) return;

    const b = new maps.LatLngBounds();
    let n = 0;
    plots.forEach((p) => {
      (p.pts || []).forEach(([x, y]) => {
        const ll = toLL(x, y);
        b.extend(new maps.LatLng(ll.lat, ll.lng));
        n += 1;
      });
    });

    if (n === 0) {
      [[bounds.x0, bounds.y0], [bounds.x1, bounds.y0],
        [bounds.x1, bounds.y1], [bounds.x0, bounds.y1]].forEach(([x, y]) => {
        const ll = toLL(x, y);
        b.extend(new maps.LatLng(ll.lat, ll.lng));
      });
    }

    const h0 = wrapDeg(m.getHeading() || 0);
    const t0 = m.getTilt() || 0;
    if (typeof m.moveCamera === 'function') m.moveCamera({ heading: 0, tilt: 0 });
    const w = el.clientWidth;
    let padding = FIT_PAD;
    if (w < NARROW_PX) padding = FIT_PAD_NARROW;
    else if (w < TABLET_PX) padding = FIT_PAD_TABLET;
    /* the container may be oversized past the viewport (see the
       oversizing effect): pad by the same amount so the layout is
       framed in what is actually VISIBLE */
    const over = padRef.current;
    m.fitBounds(b, {
      top: padding.top + over.y,
      bottom: padding.bottom + over.y,
      left: padding.left + over.x,
      right: padding.right + over.x,
    });
    if (keepCamera && (h0 || t0) && typeof m.moveCamera === 'function') {
      m.moveCamera({ heading: h0, tilt: t0 });
    }
  }, [maps, mapRef, plots, bounds, toLL]);

  /* The toolbar's fit button — the one fit that levels the camera. */
  useEffect(() => {
    if (!fitRef) return undefined;
    fitRef.current = () => fitPlan(undefined, false);
    return () => { fitRef.current = null; };
  }, [fitRef, fitPlan]);

  /* ---------------------------------------------------------------
     The frame a pick deserves, AT THE CAMERA'S CURRENT TILT: the zoom
     that fits the plot, and the centre that puts it in the middle of
     what is VISIBLE. `zForce` asks where the centre should sit IF the
     zoom were this — used by every hand zoom to keep the plot put.
  --------------------------------------------------------------- */
  const pickFrame = useCallback((name, zForce, flat) => {
    const m = mapRef.current;
    const el = viewRef.current;
    const plot = name && layout.byName.get(name);
    if (!m || !el || !plot || !plot.pts.length) return null;

    const xs = plot.pts.map((p) => p[0]);
    const ys = plot.pts.map((p) => p[1]);
    const x0 = Math.min(...xs); const x1 = Math.max(...xs);
    const y0 = Math.min(...ys); const y1 = Math.max(...ys);
    const to = toLL((x0 + x1) / 2, (y0 + y1) / 2);
    const world = 156543.03392 * Math.cos((to.lat * Math.PI) / 180);

    const w = el.clientWidth;
    let boost = CLOSE_BOOST;
    if (w < NARROW_PX) boost = CLOSE_BOOST_PHONE;
    else if (w < TABLET_PX) boost = CLOSE_BOOST_TABLET;

    const tiltNow = flat ? 0 : camRef.current.tilt;
    const ct = Math.max(Math.cos(tiltNow), MIN_CT);
    const lift = LIFT_H * Math.sin(tiltNow);

    const needW = (x1 - x0 + GUTTER * 2) * SLACK;
    const needH = (y1 - y0 + GUTTER * 2) * SLACK + lift * LIFT_RESERVE;

    const availW = Math.max(
      el.clientWidth - Math.min(inset.left + inset.right, el.clientWidth * 0.5),
      160,
    );
    const availH = Math.max(
      (el.clientHeight - Math.min(inset.top + inset.bottom, el.clientHeight * 0.5)) * ct,
      160,
    );

    const mpp = Math.max(needW / availW, needH / availH) / boost;
    const fit = clamp(Math.log2(world / mpp), FLY_MIN_Z, FLY_MAX_Z);
    const z = zForce == null ? fit : clamp(zForce, MAP_MIN_Z, MAP_MAX_Z);

    let aim = to;
    const proj = m.getProjection();
    if (proj) {
      const scale = 2 ** z;
      const risePx = (lift * LIFT_RESERVE * scale) / world;
      const sx = (inset.right - inset.left) / 2;
      const sy = (inset.bottom - inset.top) / 2 - risePx * LIFT_BIAS;
      const s = flat ? 0 : camRef.current.spin;
      const cx = sx * Math.cos(s) + (sy / ct) * Math.sin(s);
      const cy = (sy / ct) * Math.cos(s) - sx * Math.sin(s);
      const p = proj.fromLatLngToPoint(new maps.LatLng(to.lat, to.lng));
      const q = proj.fromPointToLatLng(
        new maps.Point(p.x + cx / scale, p.y + cy / scale),
      );
      if (q) aim = { lat: q.lat(), lng: q.lng() };
    }

    return { z, fit, aim, tilt: tiltNow };
  }, [layout, toLL, mapRef, maps, camRef, inset]);

  /* ── THE GESTURE FLAG ────────────────────────────────────────────
     Up for every camera movement (turn, zoom, lap): the drawing window
     is frozen and hover is ignored. The end is delayed 180 ms past the
     last event so a stray frame can't settle the window early. */
  const beginTurn = useCallback(() => {
    clearTimeout(settleWinRef.current);
    turningRef.current = true;
  }, []);

  const endTurn = useCallback(() => {
    clearTimeout(settleWinRef.current);
    settleWinRef.current = setTimeout(() => {
      turningRef.current = false;
      if (overlayRef.current) overlayRef.current.draw();
    }, 180);
  }, [overlayRef]);

  useEffect(() => () => clearTimeout(settleWinRef.current), []);

  /* Any hand zoom: stops the opening lean / lap from taking the camera
     back, and keeps the overview from being re-fitted under the user. */
  const onUserZoom = useCallback(() => {
    touched.current = Date.now();
    nativeTouchRef.current = Date.now();
    if (!selRef.current) userViewRef.current = true;
  }, [touched]);

  /* ════════════════════════ THE ZOOM HOOK ════════════════════════ */
  const {
    zoomRef, digiRef, manualZoomRef,
    zoomAtPlot, nudgeZoom, handleDoubleTap, stopFly, markFrame, resetLens,
    viewZoom, lensOrigin, insideMe,
  } = useMapZoom({
    mapRef,
    viewRef,
    selected,
    selRef,
    overlayRef,
    pickFrame,
    inset,
    flyRef,
    flyingRef,
    beginTurn,
    endTurn,
    onUserZoom,
  });

  /* ---------------------------------------------------------------
     Flying in on a pick. pickFrame decides WHERE; this is the glide,
     plus unwinding the native camera to north and flat.
  --------------------------------------------------------------- */
  const flyTo = useCallback((name, msIn = FLY_MS, flat = false) => {
    const ms = reducedMotion() ? 1 : msIn;
    const m = mapRef.current;
    resetLens();
    const f = pickFrame(name, undefined, flat);
    if (!m || !f) return;

    const z1 = f.z;
    const { aim } = f;

    const c0 = m.getCenter();
    if (!c0) return;
    const a = { lat: c0.lat(), lng: c0.lng() };
    const z0 = m.getZoom();

    const h0 = wrapDeg(m.getHeading() || 0);
    const hDelta = h0 > 180 ? 360 - h0 : -h0;
    const nt0 = m.getTilt() || 0;

    framedTiltRef.current = f.tilt;

    const still = Math.abs(a.lat - aim.lat) < 1e-7
      && Math.abs(a.lng - aim.lng) < 1e-7
      && Math.abs(z1 - z0) < 0.05
      && Math.abs(hDelta) < 0.5 && nt0 < 0.5;
    if (still) return;

    m.setOptions({ isFractionalZoomEnabled: true, minZoom: MAP_MIN_Z, maxZoom: MAP_MAX_Z });

    cancelAnimationFrame(flyRef.current);
    flyingRef.current = true;
    const t0 = performance.now();
    const step = (now) => {
      const t = easeOut(Math.min(1, (now - t0) / ms));
      const center = {
        lat: a.lat + (aim.lat - a.lat) * t,
        lng: a.lng + (aim.lng - a.lng) * t,
      };
      const z = z0 + (z1 - z0) * t;
      if (typeof m.moveCamera === 'function') {
        m.moveCamera({
          center,
          zoom: z,
          heading: wrapDeg(h0 + hDelta * t),
          tilt: nt0 * (1 - t),
        });
      } else { m.setZoom(z); m.setCenter(center); }
      if (t < 1) {
        flyRef.current = requestAnimationFrame(step);
      } else {
        flyingRef.current = false;
        markFrame();   // this frame is 100%
        if (overlayRef.current) overlayRef.current.draw();
      }
    };
    flyRef.current = requestAnimationFrame(step);
  }, [mapRef, pickFrame, overlayRef, resetLens, markFrame]);

  /* ---------------------------------------------------------------
     Re-fitting after a tilt. Skipped once the user has zoomed by hand.
  --------------------------------------------------------------- */
  const refitPick = useCallback((msIn = REFIT_MS, force = false) => {
    const ms = reducedMotion() ? 1 : msIn;
    const m = mapRef.current;
    if (!m || !selRef.current) return;
    if (!force && manualZoomRef.current) return;

    const f = pickFrame(selRef.current);
    if (!f) return;

    if (!force && Math.abs(f.tilt - framedTiltRef.current) < 0.02) return;
    framedTiltRef.current = f.tilt;

    const c0 = m.getCenter();
    const z0 = m.getZoom();
    if (!c0) return;
    const a = { lat: c0.lat(), lng: c0.lng() };
    if (!force && Math.abs(f.z - z0) < 0.04) return;

    cancelAnimationFrame(flyRef.current);
    flyingRef.current = true;
    const t0 = performance.now();
    const step = (now) => {
      const t = easeOut(Math.min(1, (now - t0) / ms));
      const center = {
        lat: a.lat + (f.aim.lat - a.lat) * t,
        lng: a.lng + (f.aim.lng - a.lng) * t,
      };
      const z = z0 + (f.z - z0) * t;
      if (typeof m.moveCamera === 'function') m.moveCamera({ center, zoom: z });
      else { m.setZoom(z); m.setCenter(center); }
      if (t < 1) {
        flyRef.current = requestAnimationFrame(step);
      } else {
        flyingRef.current = false;
        if (!manualZoomRef.current) markFrame();
        if (overlayRef.current) overlayRef.current.draw();
      }
    };
    flyRef.current = requestAnimationFrame(step);
  }, [mapRef, pickFrame, overlayRef, manualZoomRef, markFrame]);

  /* ---------------------------------------------------------------
     Back to square — the CSS camera only. The compass calls this
     while a plot is raised.
  --------------------------------------------------------------- */
  const levelCam = useCallback((msIn = FLY_MS) => {
    const ms = reducedMotion() ? 1 : msIn;
    const c = camRef.current;
    setSpin(false);
    cancelAnimationFrame(levelRef.current);

    const s0 = wrapRad(c.spin);
    const t0 = c.tilt;
    c.spin = s0;

    if (Math.abs(s0) < TURNED_EPS && t0 < TURNED_EPS) {
      framedTiltRef.current = 0;
      return;
    }

    const start = performance.now();
    const step = (now) => {
      const e = easeOut(Math.min(1, (now - start) / ms));
      c.spin = s0 * (1 - e);
      c.tilt = t0 * (1 - e);
      if (overlayRef.current) overlayRef.current.draw();
      if (e < 1) {
        levelRef.current = requestAnimationFrame(step);
      } else {
        c.spin = 0;
        c.tilt = 0;
        framedTiltRef.current = 0;
        if (overlayRef.current) overlayRef.current.draw();
        syncTurned();
        bump((n) => n + 1);
      }
    };
    levelRef.current = requestAnimationFrame(step);
  }, [camRef, overlayRef, setSpin, syncTurned, bump]);

  useEffect(() => () => cancelAnimationFrame(levelRef.current), []);

  useEffect(() => { if (!selected) setSpin(false); }, [selected, setSpin]);

  /* usePlanCamera's idle orbit is refused while the top view holds. */
  useEffect(() => {
    if (spin && topLockRef.current) setSpin(false);
  }, [spin, setSpin]);
  useEffect(() => () => cancelAnimationFrame(flyRef.current), []);

  /* A pick flies once; a late `reserve` re-aims briefly instead. */
  useEffect(() => {
    if (!selected) {
      flownRef.current = null;
      manualZoomRef.current = false;
      topLockRef.current = false;
      return;
    }
    const reaim = flownRef.current === selected;
    if (!reaim) manualZoomRef.current = false;
    flownRef.current = selected;

    if (!reaim && TOP_VIEW_ON_PICK) {
      topLockRef.current = true;
      levelCam(FLY_MS);
    }
    flyTo(selected, reaim ? REAIM_MS : FLY_MS, !reaim && TOP_VIEW_ON_PICK);
  }, [selected, flyTo, levelCam, manualZoomRef]);

  useEffect(() => {
    syncTurned();
    if (selected) setNativeSpin(false);
  }, [selected, syncTurned]);

  /* ── The 360, with nothing raised ── */
  useEffect(() => {
    if (!nativeSpin || selected) {
      cancelAnimationFrame(nativeRafRef.current);
      spinVelRef.current = 0;
      return undefined;
    }
    spunRef.current = 0;
    turningRef.current = true;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = mapRef.current;
      if (m && typeof m.moveCamera === 'function') {
        const idle = !nativeTouchRef.current
          || Date.now() - nativeTouchRef.current > NATIVE_IDLE_MS;

        const left = lapBudgetRef.current === Infinity
          ? Infinity
          : lapBudgetRef.current - spunRef.current;
        if (left <= 0.2) {
          setNativeSpin(false);
          return;
        }
        const taper = left === Infinity ? 1 : clamp(left / SPIN_TAPER_DEG, 0, 1);

        const k = 1 - Math.exp(-(dt * 1000) / SPIN_TAU_MS);
        spinVelRef.current += ((idle ? taper : 0) - spinVelRef.current) * k;
        if (spinVelRef.current > 0.001) {
          const deg = Math.min(
            NATIVE_SPIN_DEG_PER_S * spinVelRef.current * dt,
            left,
          );
          spunRef.current += deg;
          m.moveCamera({ heading: wrapDeg((m.getHeading() || 0) + deg) });
        }
      }
      nativeRafRef.current = requestAnimationFrame(step);
    };
    nativeRafRef.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(nativeRafRef.current);
      endTurn();
    };
  }, [nativeSpin, selected, mapRef, endTurn]);

  useEffect(() => () => cancelAnimationFrame(nativeRafRef.current), []);

  /* ── The opening: lean, pull back, then lap ── */
  useEffect(() => {
    if (!INTRO_LEAN || !map || selected || introDoneRef.current) return undefined;
    if (typeof map.moveCamera !== 'function') return undefined;
    if (reducedMotion()) { introDoneRef.current = true; return undefined; }

    let raf = 0;
    let timer = 0;

    const lean = () => {
      if (selRef.current) return;

      if (nativeTouchRef.current
        && Date.now() - nativeTouchRef.current < NATIVE_IDLE_MS) {
        timer = setTimeout(lean, 400);
        return;
      }

      introDoneRef.current = true;
      const mark = Date.now();

      const tilt = Math.min(INTRO_TILT_DEG, NATIVE_MAX_TILT_DEG);
      const z0 = map.getZoom() || 18;
      const t0 = performance.now();

      const step = (now) => {
        if (selRef.current || nativeTouchRef.current > mark) return;
        const e = easeInOut(Math.min(1, (now - t0) / INTRO_MS));
        map.moveCamera({ tilt: tilt * e, zoom: z0 - INTRO_PULL * e });
        if (e < 1) {
          raf = requestAnimationFrame(step);
        } else if (INTRO_LAPS > 0) {
          lapBudgetRef.current = 360 * INTRO_LAPS;
          setNativeSpin(true);
        }
      };
      raf = requestAnimationFrame(step);
    };

    timer = setTimeout(lean, INTRO_WAIT_MS);

    return () => { clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [map, selected]);

  /* Back to north and flat, the short way round. */
  const nativeFaceNorth = useCallback(() => {
    const m = mapRef.current;
    if (!m || typeof m.moveCamera !== 'function') return;
    setNativeSpin(false);
    const h0 = wrapDeg(m.getHeading() || 0);
    const t0 = m.getTilt() || 0;
    const d = h0 > 180 ? 360 - h0 : -h0;
    const start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / 500);
      const e = easeOut(k);
      m.moveCamera({ heading: wrapDeg(h0 + d * e), tilt: t0 * (1 - e) });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [mapRef]);

  const resetHeading = useCallback(() => {
    if (selRef.current) levelCam(500);
    else nativeFaceNorth();
  }, [levelCam, nativeFaceNorth]);

  /* Back out to the whole layout when a plot is dismissed. */
  useEffect(() => {
    if (selected || !map) return;
    if (shownRef.current === null) return;
    userViewRef.current = false;
    fitPlan();
    if (INTRO_LAPS === Infinity && !reducedMotion()) {
      lapBudgetRef.current = Infinity;
      setNativeSpin(true);
    }
  }, [selected, map, fitPlan]);

  /* Watching the element, not the window — re-fit the overview. */
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return undefined;

    let timer = 0;
    let lastW = el.clientWidth;
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (selRef.current) return;
        const w = el.clientWidth;
        const widthChanged = Math.abs(w - lastW) > 40;
        lastW = w;
        if (userViewRef.current && !widthChanged) return;
        fitPlan();
      }, RESIZE_SETTLE_MS);
    };

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(settle);
      ro.observe(el);
    }
    window.addEventListener('resize', settle);
    window.addEventListener('orientationchange', settle);
    const vv = window.visualViewport;
    if (vv) vv.addEventListener('resize', settle);

    return () => {
      clearTimeout(timer);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', settle);
      window.removeEventListener('orientationchange', settle);
      if (vv) vv.removeEventListener('resize', settle);
    };
  }, [fitPlan, mapRef]);

  /* Sink whatever is up, swap the drawn plot, raise the new one. */
  useEffect(() => {
    if (selected === shownRef.current) return undefined;
    let raf = 0;

    const ramp = (from, to, ms, then) => {
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        riseRef.current = from + (to - from) * easeOut(t);
        if (overlayRef.current) overlayRef.current.draw();
        if (t < 1) raf = requestAnimationFrame(step);
        else {
          bump((n) => n + 1);
          if (then) then();
        }
      };
      raf = requestAnimationFrame(step);
    };

    const raise = () => {
      shownRef.current = selected;
      setShown(selected);
      if (selected) ramp(0, 1, UP_MS);
      else {
        riseRef.current = 0;
        paintWalls(null);
      }
    };

    if (shownRef.current) ramp(riseRef.current, 0, DOWN_MS, raise);
    else raise();

    return () => cancelAnimationFrame(raf);
  }, [selected, overlayRef, bump, paintWalls]);

  /* ── OVERSIZING THE MAP CONTAINER ────────────────────────────────
     A turned CSS camera swings the container's corners into view, so
     while a plot is up the map has to be bigger than the viewport.

     IT ONLY EVER GROWS. Resizing the element that holds the Google map
     makes Google re-lay its tiles and re-project the overlay one frame
     late — that was the jump / flash on every pick and every close,
     because the container used to grow on a pick and shrink back on a
     close. Now it grows once (the first pick, or a bigger screen) and
     is left alone after that. fitPlan adds the same amount to its
     padding, so the overview still frames to the visible viewport. */
  useEffect(() => {
    const fit = () => {
      const el = viewRef.current;
      if (!el) return;
      const cur = padRef.current;
      /* nothing has ever needed it: keep the map flush and cheap */
      if (!turned && !selRef.current && cur.x === 0 && cur.y === 0) return;
      const W = el.clientWidth;
      const H = el.clientHeight;
      const half = Math.hypot(W / 2, H / (2 * Math.cos(MAX_TILT)));
      const x = Math.ceil(half - W / 2);
      const y = Math.ceil(half - H / 2);
      if (x <= cur.x && y <= cur.y) return;
      const next = { x: Math.max(x, cur.x), y: Math.max(y, cur.y) };
      padRef.current = next;
      setPad(next);
    };
    fit();

    let ro = null;
    const el = viewRef.current;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(fit);
      ro.observe(el);
    }
    return () => { if (ro) ro.disconnect(); };
  }, [turned, selected]);

  /* the map itself: built ONCE per mapKey, then only re-parented */
  useEffect(() => {
    if (!maps || !hostRef.current) return;
    const slot = MAP_POOL[mapKey];

    if (slot && slot.el.parentNode === hostRef.current) {
      mapRef.current = slot.map;
      setMap(slot.map);
      return;
    }

    if (slot) {
      hostRef.current.appendChild(slot.el);
      mapRef.current = slot.map;
      setMap(slot.map);
      maps.event.trigger(slot.map, 'resize');
      if (!selRef.current) fitPlan(slot.map);
      onReady();
      return;
    }

    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;inset:0;';
    hostRef.current.appendChild(el);

    const centre = toLL((bounds.x0 + bounds.x1) / 2, (bounds.y0 + bounds.y1) / 2);

    if (import.meta.env.DEV) {
      window.__MAP_LOADS__ = (window.__MAP_LOADS__ || 0) + 1;
      // eslint-disable-next-line no-console
      console.warn(`🗺️ new Map() #${window.__MAP_LOADS__} (key: ${mapKey})`);
    }

    const m = new maps.Map(el, {
      center: centre,
      zoom: 18,
      mapTypeId: 'hybrid',
      ...(GOOGLE_MAP_STYLE_ID ? { mapId: GOOGLE_MAP_STYLE_ID } : {}),
      renderingType: maps.RenderingType.VECTOR,
      tiltInteractionEnabled: true,
      headingInteractionEnabled: true,
      tilt: 0,
      heading: 0,
      streetViewControl: false,
      fullscreenControl: false,
      rotateControl: false,
      mapTypeControl: false,
      /* Google's own +/− is off: zoom is pinch, wheel and double-tap. */
      zoomControl: false,
      gestureHandling: 'greedy',
      minZoom: MAP_MIN_Z,
      maxZoom: MAP_MAX_Z,
      isFractionalZoomEnabled: true,
      backgroundColor: MAP_BG,
    });

    MAP_POOL[mapKey] = { map: m, el };
    mapRef.current = m;
    setMap(m);

    fitPlan(m);
    maps.event.addListenerOnce(m, 'idle', () => {
      if (!selRef.current) fitPlan(m);
    });

    if (CAMERA_DEBUG) {
      maps.event.addListenerOnce(m, 'tilesloaded', () => {
        // eslint-disable-next-line no-console
        console.log('rendering:', m.getRenderingType());
        m.moveCamera({ heading: 45, tilt: 45 });
        setTimeout(() => {
          // eslint-disable-next-line no-console
          console.log('after moveCamera:', m.getHeading(), m.getTilt());
          m.moveCamera({ heading: 0, tilt: 0 });
        }, 400);
      });
    }

    onReady();
  }, [maps, mapRef, mapKey, toLL, bounds, onReady, fitPlan]);

  useLayoutEffect(() => {
    winRef.current = win;
    if (overlayRef.current) overlayRef.current.draw();
  }, [win, overlayRef]);

  /* ---------------------------------------------------------------
     Only ever draw the part of the plan you can see, at the size it
     appears on screen. Accounts for the zoom hook's magnification
     (digiRef / lensOrigin) so the drawing stays sharp past Google's
     limit.
  --------------------------------------------------------------- */
  useEffect(() => {
    drawRef.current = (proj, dPlan, dScrim, dWall, dLift) => {
      if (!proj || !hostRef.current || !winRef.current) return;

      const px = ([x, y]) => {
        const ll = toLL(x, y);
        const q = proj.fromLatLngToDivPixel(new maps.LatLng(ll.lat, ll.lng));
        return { x: q.x, y: q.y };
      };
      const ref = px([0, 0]);
      const refX = px([100, 0]);
      const pxPerM = Math.hypot(refX.x - ref.x, refX.y - ref.y) / 100;
      if (!(pxPerM > 0)) return;

      /* magnification from the zoom hook (1 = none) */
      const k = digiRef.current || 1;

      const W = hostRef.current.clientWidth;
      const H = hostRef.current.clientHeight;
      const mid = proj.fromContainerPixelToLatLng(new maps.Point(W / 2, H / 2));
      if (!mid) return;
      const cd = toDraw(mid.lat(), mid.lng());
      const cap = Math.hypot(W, H) / pxPerM;
      let r = 0;
      [[0, 0], [W, 0], [0, H], [W, H]].forEach(([cx, cy]) => {
        const ll = proj.fromContainerPixelToLatLng(new maps.Point(cx, cy));
        if (!ll) return;
        const q = toDraw(ll.lat(), ll.lng());
        r = Math.max(r, Math.hypot(q[0] - cd[0], q[1] - cd[1]));
      });
      r = Math.min(r || cap * 0.5, cap) * 1.35;
      if (k > 1.001) {
        const vEl = viewRef.current;
        const { ox, oy } = lensOrigin();
        const hx = ox + (W - (vEl ? vEl.clientWidth : W)) / 2;
        const hy = oy + (H - (vEl ? vEl.clientHeight : H)) / 2;
        const off = Math.hypot(hx - W / 2, hy - H / 2) / pxPerM;
        r = Math.min(r, r / k + off);
      }
      const nw = {
        x0: clamp(cd[0] - r, bounds.x0 - PAD, bounds.x1 + PAD),
        y0: clamp(cd[1] - r, bounds.y0 - PAD, bounds.y1 + PAD),
        x1: clamp(cd[0] + r, bounds.x0 - PAD, bounds.x1 + PAD),
        y1: clamp(cd[1] + r, bounds.y0 - PAD, bounds.y1 + PAD),
        s: pxPerM * k,
      };
      const cur = winRef.current;

      const outside = nw.x0 < cur.x0 - 0.01 || nw.y0 < cur.y0 - 0.01
        || nw.x1 > cur.x1 + 0.01 || nw.y1 > cur.y1 + 0.01;
      const rescaled = nw.s / cur.s > 1.6 || nw.s / cur.s < 0.45;
      if ((outside || rescaled) && !flyingRef.current && !turningRef.current) {
        setWin(nw);
        return;
      }

      const spanX = cur.x1 - cur.x0;
      const spanY = cur.y1 - cur.y0;
      const s = Math.min(cur.s, MAX_SHEET / Math.max(spanX, spanY));
      const wpx = spanX * s;
      const hpx = spanY * s;

      const q1 = px([cur.x0, cur.y0]);
      const q2 = px([cur.x1, cur.y0]);
      const q3 = px([cur.x0, cur.y1]);
      const q4 = px([cur.x1, cur.y1]);
      const m = `matrix3d(${quadMatrix(wpx, hpx, q1, q2, q3, q4).join(',')})`;

      const sel = shownRef.current && layout.byName.get(shownRef.current);
      dScrim.style.opacity = selRef.current ? '1' : '0';
      dPlan.style.transform = m;

      if (!sel) {
        dLift.style.transform = m;
        paintWalls(null);
        paintDims(null);
        return;
      }

      const cam = camRef.current;

      /* held flat until the user turns it themselves */
      if (topLockRef.current) { cam.spin = 0; cam.tilt = 0; }

      const ct = Math.cos(cam.tilt);
      const rise = LIFT_H * pxPerM * Math.sin(cam.tilt) * riseRef.current;
      if (rise < 0.5) {
        dLift.style.transform = m;
        paintWalls(null);
        paintDims(null);
        return;
      }
      const up = {
        x: (-rise / ct) * Math.sin(cam.spin),
        y: (-rise / ct) * Math.cos(cam.spin),
      };
      dLift.style.transform = `translate(${up.x}px, ${up.y}px) ${m}`;

      const ring = sel.pts.map(px);
      const all = ring.concat(ring.map((q) => ({ x: q.x + up.x, y: q.y + up.y })));
      const bx0 = Math.floor(Math.min(...all.map((q) => q.x))) - 2;
      const by0 = Math.floor(Math.min(...all.map((q) => q.y))) - 2;
      const bx1 = Math.ceil(Math.max(...all.map((q) => q.x))) + 2;
      const by1 = Math.ceil(Math.max(...all.map((q) => q.y))) + 2;

      const faces = ring.map((_, i) => {
        const u = ring[i];
        const v = ring[(i + 1) % ring.length];
        return {
          i,
          depth: (u.y + v.y) * Math.cos(cam.spin) - (u.x + v.x) * Math.sin(cam.spin),
          d: `M${u.x} ${u.y}L${v.x} ${v.y}`
            + `L${v.x + up.x} ${v.y + up.y}L${u.x + up.x} ${u.y + up.y}Z`,
        };
      }).sort((u, v) => u.depth - v.depth);

      paintWalls({ x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 }, faces);

      if (!SCREEN_DIMS) { paintDims(null); return; }

      const cs = Math.cos(cam.spin);
      const ss = Math.sin(cam.spin);
      const gx = ring.reduce((s2, p) => s2 + p.x, 0) / ring.length;
      const gy = ring.reduce((s2, p) => s2 + p.y, 0) / ring.length;
      const items = [];

      for (let i = 0; i < ring.length; i += 1) {
        const u = ring[i];
        const v = ring[(i + 1) % ring.length];
        const a = sel.pts[i];
        const b = sel.pts[(i + 1) % sel.pts.length];

        const dxc = v.x - u.x;
        const dyc = v.y - u.y;
        const ex = dxc * cs - dyc * ss;
        const ey = (dxc * ss + dyc * cs) * ct;
        if (Math.hypot(ex, ey) < DIM_MIN_EDGE) continue;

        const mx = (u.x + v.x) / 2;
        const my = (u.y + v.y) / 2;
        const ox = mx - gx;
        const oy = my - gy;
        const osx = ox * cs - oy * ss;
        const osy = (ox * ss + oy * cs) * ct;
        const n = Math.hypot(osx, osy) || 1;
        const fx = (osx / n) * DIM_OFFSET;
        const fy = (osy / n) * DIM_OFFSET;
        const kx = fx * cs + (fy / ct) * ss;
        const ky = (fy / ct) * cs - fx * ss;

        const metres = Math.hypot(b[0] - a[0], b[1] - a[1]);
        items.push({
          x: mx + up.x + kx,
          y: my + up.y + ky,
          rot: -cam.spin / RAD,
          sy: 1 / ct,
          label: `${metres >= 10 ? metres.toFixed(1) : metres.toFixed(2)} m`,
        });
      }

      paintDims({
        x: bx0 - DIM_PAD,
        y: by0 - DIM_PAD,
        w: (bx1 - bx0) + DIM_PAD * 2,
        h: (by1 - by0) + DIM_PAD * 2,
      }, items);
    };
    if (overlayRef.current) overlayRef.current.draw();
  }, [
    maps, map, layout, toLL, toDraw, bounds, selected, shown, win,
    camRef, overlayRef, paintWalls, paintDims, lensOrigin, digiRef,
  ]);

  /* ── Turning the view, plot raised (the CSS camera) ── */
  const applyTurn = useCallback((dSpin, dTilt, from) => {
    if (Math.abs(dSpin) > 0.01 || Math.abs(dTilt) > 0.01) {
      topLockRef.current = false;
    }
    camRef.current.spin = from.spin + dSpin;
    camRef.current.tilt = clamp(from.tilt + dTilt, 0, MAX_TILT);
    if (overlayRef.current) overlayRef.current.draw();
    touched.current = Date.now();
  }, [camRef, overlayRef, touched]);

  /* With a plot raised the whole surface orbits on a plain drag. */
  const startOrbit = (e) => {
    stopFly();
    touched.current = Date.now();
    if (!selRef.current) return;

    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    pinchRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinchRef.current.size === 2) {
      const points = [...pinchRef.current.values()];
      const dx = points[1].x - points[0].x;
      const dy = points[1].y - points[0].y;
      pinchStartRef.current = {
        distance: Math.hypot(dx, dy),
        zoom: viewZoom(),
      };
      dragRef.current = null;
      return;
    }

    dragRef.current = {
      x: e.clientX, y: e.clientY,
      spin: camRef.current.spin, tilt: camRef.current.tilt, moved: false,
    };
  };

  const onPointerMove = (e) => {
    if (pinchRef.current.has(e.pointerId)) {
      pinchRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pinchRef.current.size >= 2) {
      const start = pinchStartRef.current;
      const points = [...pinchRef.current.values()];
      if (!start || points.length < 2) return;

      /* Touch pinches are zoomed by the hook's document-level handler.
         This only zooms a non-touch pair (a pen and a finger). */
      if (e.pointerType !== 'touch') {
        const dx = points[1].x - points[0].x;
        const dy = points[1].y - points[0].y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const zoomDelta = Math.log2(distance / Math.max(1, start.distance));
        zoomAtPlot(clamp(start.zoom + zoomDelta * PINCH_GAIN, MAP_MIN_Z, VIRTUAL_MAX_Z));
      }
      manualZoomRef.current = true;
      touched.current = Date.now();
      return;
    }

    const g = dragRef.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) g.moved = true;
    applyTurn(dx * 0.008, -dy * 0.006, g);
  };

  const endDrag = (e) => {
    pinchRef.current.delete(e?.pointerId);

    if (pinchRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    touched.current = Date.now();

    if (pinchRef.current.size > 0 || pinchStartRef.current) {
      dragRef.current = null;
      if (pinchRef.current.size === 0) pinchStartRef.current = null;
      syncTurned();
      bump((n) => n + 1);
      return;
    }

    dragRef.current = null;
    syncTurned();
    bump((n) => n + 1);
    refitPick();
  };

  /* ── TURNING THE MAP, FROM ANYWHERE, ON ANY DEVICE (nothing raised) ── */
  const INTERACTIVE = 'button, a, input, select, textarea, label, [role="button"]';
  useEffect(() => {
    if (selected) return undefined;

    const onDown = (e) => {
      const m = mapRef.current;
      if (!m || typeof m.moveCamera !== 'function') return;
      if (!insideMe(e)) return;
      if (e.pointerType !== 'touch') {
        if (e.button !== 0) return;
        if (e.target && e.target.closest && e.target.closest(INTERACTIVE)) return;
        stopFly();
        beginTurn();
        nativeTouchRef.current = Date.now();
        nativeDragRef.current = {
          x: e.clientX, y: e.clientY,
          heading: m.getHeading() || 0, tilt: m.getTilt() || 0,
        };
        m.setOptions({ draggable: false });
        return;
      }

      natPtrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      nativeTouchRef.current = Date.now();
      if (natPtrs.current.size === 2) {
        const [p, q] = [...natPtrs.current.values()];
        natGesture.current = {
          angle: Math.atan2(q.y - p.y, q.x - p.x),
          dist: Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)),
          midY: (p.y + q.y) / 2,
          heading: m.getHeading() || 0,
          tilt: m.getTilt() || 0,
          zoom: m.getZoom() || 18,
        };
        stopFly();
        beginTurn();
        m.setOptions({ gestureHandling: 'none', draggable: false });
      }
    };

    const onMove = (e) => {
      const d = nativeDragRef.current;
      if (d && e.pointerType !== 'touch') {
        const m2 = mapRef.current;
        if (!m2) return;
        nativeTouchRef.current = Date.now();
        m2.moveCamera({
          heading: wrapDeg(d.heading + (e.clientX - d.x) * NATIVE_SPIN_PER_PX),
          tilt: clamp(d.tilt - (e.clientY - d.y) * NATIVE_TILT_PER_PX, 0, NATIVE_MAX_TILT_DEG),
        });
        return;
      }

      if (!natPtrs.current.has(e.pointerId)) return;
      natPtrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = natGesture.current;
      const m = mapRef.current;
      if (!g || !m || natPtrs.current.size < 2) return;

      const [p, q] = [...natPtrs.current.values()];
      let dA = (Math.atan2(q.y - p.y, q.x - p.x) - g.angle) / RAD;
      if (dA > 180) dA -= 360;
      if (dA < -180) dA += 360;

      const dist = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y));
      const midY = (p.y + q.y) / 2;
      const spread = Math.abs(Math.log2(dist / g.dist));
      if (spread > 0.15) g.midY = midY;

      m.moveCamera({
        heading: wrapDeg(g.heading - dA),
        tilt: clamp(g.tilt + (g.midY - midY) * NATIVE_TILT_PER_PX, 0, NATIVE_MAX_TILT_DEG),
        zoom: clamp(g.zoom + Math.log2(dist / g.dist), MAP_MIN_Z, MAP_MAX_Z),
      });
      nativeTouchRef.current = Date.now();
    };

    const onUp = (e) => {
      if (nativeDragRef.current) {
        nativeDragRef.current = null;
        const m2 = mapRef.current;
        if (m2 && !selRef.current) m2.setOptions({ draggable: true });
      }
      natPtrs.current.delete(e.pointerId);
      if (natGesture.current && natPtrs.current.size < 2) {
        natGesture.current = null;
        const m = mapRef.current;
        if (m && !selRef.current) {
          m.setOptions({ gestureHandling: 'greedy', draggable: true });
        }
      }
      nativeTouchRef.current = Date.now();
      if (!natGesture.current && !nativeDragRef.current) endTurn();
    };

    const onTouchMove = (e) => {
      if (natGesture.current && e.cancelable) e.preventDefault();
    };
    const onGesture = (e) => { if (e.cancelable) e.preventDefault(); };

    const cap = { capture: true };
    document.addEventListener('pointerdown', onDown, cap);
    document.addEventListener('pointermove', onMove, cap);
    document.addEventListener('pointerup', onUp, cap);
    document.addEventListener('pointercancel', onUp, cap);
    document.addEventListener('touchmove', onTouchMove, { capture: true, passive: false });
    document.addEventListener('gesturestart', onGesture, { capture: true, passive: false });
    document.addEventListener('gesturechange', onGesture, { capture: true, passive: false });

    return () => {
      document.removeEventListener('pointerdown', onDown, cap);
      document.removeEventListener('pointermove', onMove, cap);
      document.removeEventListener('pointerup', onUp, cap);
      document.removeEventListener('pointercancel', onUp, cap);
      document.removeEventListener('touchmove', onTouchMove, { capture: true });
      document.removeEventListener('gesturestart', onGesture, { capture: true });
      document.removeEventListener('gesturechange', onGesture, { capture: true });
      natPtrs.current.clear();
      natGesture.current = null;
      nativeDragRef.current = null;
    };
  }, [selected, mapRef, stopFly, beginTurn, endTurn, insideMe]);

  /* Any touch of the map hands the auto-spin back to the user. */
  const noteNativeTouch = () => {
    nativeTouchRef.current = Date.now();
    userViewRef.current = true;
  };

  /* A wheel zoom on the overview is the user's too. */
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return undefined;
    const onAnyWheel = () => {
      nativeTouchRef.current = Date.now();
      userViewRef.current = true;
    };
    el.addEventListener('wheel', onAnyWheel, { passive: true, capture: true });
    return () => el.removeEventListener('wheel', onAnyWheel, { capture: true });
  }, []);

  /* A tap that never became a drag is meant for whatever sits under it. */
  const pickThrough = (e) => {
    const surface = e.currentTarget;
    const prev = surface.style.pointerEvents;
    surface.style.pointerEvents = 'none';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    surface.style.pointerEvents = prev;
    const hit = el && el.closest && el.closest('[data-plot]');
    return hit ? hit.getAttribute('data-plot') : null;
  };

  const endOrbit = (e) => {
    const g = dragRef.current;

    pinchRef.current.delete(e.pointerId);

    if (pinchStartRef.current) {
      if (pinchRef.current.size < 2) pinchStartRef.current = null;
      dragRef.current = null;
      touched.current = Date.now();
      syncTurned();
      bump((n) => n + 1);
      return;
    }

    touched.current = Date.now();
    dragRef.current = null;
    syncTurned();
    bump((n) => n + 1);

    if (g && g.moved) { refitPick(); return; }

    /* double-tap = closer (from the zoom hook) */
    if (handleDoubleTap(e)) return;

    const name = pickThrough(e);
    if (name && name !== selRef.current) onSelect(name);
  };

  /* Google's drag and wheel are taken over while a plot is up. */
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    if (selected) {
      natPtrs.current.clear();
      natGesture.current = null;
      nativeDragRef.current = null;
    }
    m.setOptions({
      draggable: !selected,
      scrollwheel: !selected,
      gestureHandling: 'greedy',
    });
  }, [selected, mapRef, map]);

  const shownPlot = shown ? layout.byName.get(shown) : null;

  const spanX = win.x1 - win.x0;
  const spanY = win.y1 - win.y0;
  const sheetS = Math.min(win.s, MAX_SHEET / Math.max(spanX, spanY));
  const viewBox = `${win.x0} ${win.y0} ${spanX} ${spanY}`;
  const sheetW = spanX * sheetS;
  const sheetH = spanY * sheetS;

  const onPickPlot = useCallback((name) => {
    if (dragRef.current && dragRef.current.moved) return;
    onSelect(name);
  }, [onSelect]);

  const planLayer = divs && createPortal(
    <svg
      viewBox={viewBox}
      width={sheetW}
      height={sheetH}
      style={{
        overflow: 'hidden', display: 'block',
        cursor: selected ? 'grab' : 'pointer',
        touchAction: selected ? 'none' : 'auto',
      }}
      onPointerDown={startOrbit}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onMouseLeave={() => setHoverSafe(null)}
    >
      <PlanContentMemo
        layout={layout}
        selected={shown}
        matches={shownMatches}
        highlight={highlight}
        status={status}
        showNumbers={numbersOn}
        showStatus={statusOn}
        hover={selected ? null : hover}
        setHover={setHoverSafe}
        onPick={onPickPlot}
      />
    </svg>,
    divs.plan,
  );

  const wallLayer = divs && createPortal(
    <>
      <svg
        ref={wallSvgRef}
        style={{
          position: 'absolute', left: 0, top: 0,
          display: 'none', pointerEvents: 'none',
        }}
      />
      <svg
        ref={dimSvgRef}
        style={{
          position: 'absolute', left: 0, top: 0,
          display: 'none', pointerEvents: 'none', overflow: 'visible',
        }}
      />
    </>,
    divs.wall,
  );

  const liftLayer = divs && shownPlot && createPortal(
    <svg
      viewBox={viewBox}
      width={sheetW}
      height={sheetH}
      style={{ overflow: 'hidden', display: 'block' }}
    >
      <path
        d={pathWithHoles(shownPlot.pts)}
        fill={SELECTED_FILL}
        stroke="#E9C6F2"
        strokeWidth={SEL_STROKE}
      />
      {!SCREEN_DIMS && <DimensionOverlay plot={shownPlot} />}
    </svg>,
    divs.lift,
  );

  return (
    <>
      <div
        ref={viewRef}
        onTouchStart={noteNativeTouch}
        onPointerDown={noteNativeTouch}
        onContextMenu={(e) => e.preventDefault()}
        className="plan-map-viewport"
        style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: MAP_BG }}
      >
        {/* the zoom hook's magnifier — scaled only past Google's limit */}
        <div ref={zoomRef} style={{ position: 'absolute', inset: 0 }}>
          <div
            ref={hostRef}
            style={{
              position: 'absolute',
              left: -pad.x, top: -pad.y, right: -pad.x, bottom: -pad.y,
              background: MAP_BG, transformOrigin: '50% 50%', willChange: 'transform',
              cursor: selected ? 'grab' : 'default',
            }}
          />
        </div>
      </div>

      {/* orbit surface: covers the map while a plot is up */}
      {selected && (
        <div
          onPointerDown={startOrbit}
          onPointerMove={onPointerMove}
          onPointerUp={endOrbit}
          onPointerCancel={endOrbit}
          style={{
            position: 'absolute', inset: 0, zIndex: 5,
            touchAction: 'none', cursor: 'grab',
          }}
        />
      )}

      {planLayer}
      {wallLayer}
      {liftLayer}

      <Compass
        mapRef={mapRef}
        camRef={camRef}
        selectedRef={selRef}
        onReset={resetHeading}
      />

      {showFilters && (
        <FilterPanel
          plots={plots}
          filters={draft}
          onApply={onApplyFilters}
          onClose={() => setShowFilters(false)}
        />
      )}

      {/* Bottom controls. On desktop the wrapper is invisible to layout and
          each control keeps its own corner. On phones and tablets they stack
          in one dock, so none can cover another however the legend wraps. */}
      <style>{`
        .map-dock { display: contents; }
        @media (max-width: 1024px) {
          .map-dock {
            position: absolute; z-index: 6;
            left: 8px; right: 8px;
            /* leaves Google's logo and terms line visible */
            bottom: calc(24px + env(safe-area-inset-bottom, 0px));
            display: grid; grid-template-columns: 1fr auto;
            align-items: end; gap: 8px;
            pointer-events: none;
          }
          .map-dock > * { pointer-events: auto; }
          .map-dock .filter-toggle-btn {
            position: static; grid-area: 1 / 1; justify-self: start;
          }
          .map-dock .map-toggles {
            position: static !important; grid-area: 1 / 2;
          }
          .map-dock .status-legend {
            position: static; grid-area: 2 / 1 / 3 / -1; max-width: none;
          }
        }
      `}</style>
      <div className="map-dock">
        {!showFilters && (
          <button
            type="button"
            onClick={() => setShowFilters(true)}
            className="filter-toggle-btn"
            style={{
              font: `500 13px/1 ${MONO}`,
              color: filterHits ? CANVAS : '#E7E1D5',
              background: filterHits ? ACCENT : CANVAS,
              border: `1px solid ${filterHits ? ACCENT : HAIR}`,
              borderRadius: 10,
              padding: '11px 10px',
              cursor: 'pointer',
            }}
          >
            Filters{filterHits ? ` · ${filterHits.size}` : ''}
          </button>
        )}

        <MapToggles
          showNumbers={numbersOn}
          setShowNumbers={toggleNumbers}
          showStatus={statusOn}
          setShowStatus={canStatus ? toggleStatus : null}
        />

        {canStatus && (
          <StatusLegend plots={plots} status={status} show={statusOn} />
        )}
      </div>

      {error && (
        <div style={{
          position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          padding: 24, background: CANVAS, color: '#E68A72', fontFamily: MONO,
          fontSize: 13, textAlign: 'center', lineHeight: 1.6,
        }}>
          {error}
        </div>
      )}
    </>
  );
}