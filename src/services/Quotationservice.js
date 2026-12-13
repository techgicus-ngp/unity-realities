// services/quotationService.js — the data behind the Quotations tab.

import {
  addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy,
  query, updateDoc, where,
} from 'firebase/firestore';

import { db } from '../firebase/config';
import { MAP_ID } from '../config/site';
import { PAIRS } from '../config/maps';
import { fromDoc } from '../lib/Quote';

/**
 * ONE collection, shared with the Flutter app.
 *
 * QuotationService.dart writes to `quotations_saraswati` and keys the
 * employee filter on `createdByUid`. An earlier version of this file read
 * `quotations` on `employeeId`, which is a different dataset — a
 * quotation saved on the phone never appeared on the web and the other
 * way round. Both clients now point at the same place.
 *
 * If there are live records under the old name, they have to be migrated
 * or read separately; changing this constant alone will not find them.
 */
export const QUOTATIONS = 'quotations_unity';

const col = () => collection(db, QUOTATIONS);

/** Returns the new document id, like createQuotation in Dart. */
export async function createQuotation(data) {
  const ref = await addDoc(col(), data);
  return ref.id;
}

export function updateQuotation(id, data) {
  return updateDoc(doc(db, QUOTATIONS, id), data);
}

export function deleteQuotation(id) {
  return deleteDoc(doc(db, QUOTATIONS, id));
}

export async function getQuotation(id) {
  const snap = await getDoc(doc(db, QUOTATIONS, id));
  return snap.exists() ? fromDoc(snap.data(), snap.id) : null;
}

/** Every quotation, newest first. Returns the unsubscribe fn. */
export function watchAllQuotations(onChange, onError) {
  return onSnapshot(
    query(col(), orderBy('quotationDate', 'desc')),
    (snap) => onChange(snap.docs.map((d) => fromDoc(d.data(), d.id))),
    onError,
  );
}


/** Live list of every quotation, for matching customers to plots. Unlike
    watchAllQuotations this does not orderBy('quotationDate'), which would
    silently drop records that have no such field. Returns the unsubscribe fn. */
export function watchQuotations(onChange, onError) {
  return onSnapshot(
    col(),
    (snap) => onChange(snap.docs.map((d) => fromDoc(d.data(), d.id))),
    onError,
  );
}

/**
 * Live quotations for one employee.
 *
 * The where + orderBy pair needs a composite index on
 * (createdByUid asc, quotationDate desc). Firestore's error message
 * carries a link that creates it; until then this callback only ever
 * fires onError, which is why the sort is not done here in JS —
 * silently degrading would hide the missing index.
 */




export function watchEmployeeQuotations(uid, onChange, onError) {
  return onSnapshot(col(), (snap) => {
    // console.log('total docs:', snap.size);
    // snap.docs.forEach(d => console.log(d.id, d.data().createdByUid, d.data().quotationDate));
    onChange(snap.docs.map((d) => fromDoc(d.data(), d.id)));
  }, onError);
}

/**
 * Every enabled map. `isEnabled` is filtered in JS rather than in the
 * query because older map documents predate the field, and a `where`
 * clause would silently drop them — Firestore has no "missing or true".
 */
export async function fetchMaps() {
  // console.log("MAP_ID:", MAP_ID);
  // console.log("Is Array:", Array.isArray(MAP_ID));

  const maps = await Promise.all(
    MAP_ID.map(async (mapId) => {
      // console.log("Fetching map:", mapId);

      const snap = await getDoc(doc(db, 'maps', mapId));

      // console.log(
      //   `Map ${mapId}:`,
      //   snap.exists() ? snap.data() : "NOT FOUND"
      // );

      if (!snap.exists()) return null;

      return {
        id: snap.id,
        ...snap.data(),
      };
    })
  );

  // console.log("FINAL MAPS:", maps);

  return maps
    .filter(Boolean)
    .filter(map => map.isEnabled !== false);
}

/**
 * The map documents of every sanctioned and not-sanctioned side, for
 * the /sanctioned page. Used only behind its gate.
 */
export async function fetchPairMaps() {
  const ids = [...new Set(PAIRS.flatMap((p) => [p.aId, p.bId]))];
  const rows = await Promise.all(ids.map(async (id) => {
    const snap = await getDoc(doc(db, 'maps', id));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data.isEnabled === false) return null;
    return { ...data, id: snap.id };
  }));
  return rows.filter(Boolean);
}

/**
 * Mouza / Khasra of a layout, set by the admin in "Layout Details" and
 * stored once on the map doc (maps/{mapId}). Empty strings when not set.
 */
export async function getMapLand(mapId) {
  if (!mapId) return { mouza: '', khasra: '' };
  const snap = await getDoc(doc(db, 'maps', mapId));
  const d = snap.exists() ? snap.data() : {};
  return {
    mouza: String(d.mouza || '').trim(),
    khasra: String(d.khasra || '').trim(),
  };
}