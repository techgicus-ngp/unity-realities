/* Layout sheet (brochure) for each map, matched by the map's name in
   Firestore. Case, spaces and dashes are ignored. Files are in
   public/layouts/. For a new map, add one line here. */
const SHEETS = [
  [/^ekamnagari/, 'ekam-nagari'],
  [/^s(au|o)myash(i|ee)l(nagari)?0?1$/, 'saumyashil-01'],
  [/^s(au|o)myash(i|ee)l(nagari)?0?2$/, 'saumyashil-02'],
  [/^srushti/, 'srushti-gated-society'],
  [/^prisha/, 'prisha-residency'],
];

export function sheetFor(mapName) {
  const key = String(mapName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const hit = SHEETS.find(([pattern]) => pattern.test(key));
  return hit ? `/layouts/${hit[1]}.webp` : null;
}