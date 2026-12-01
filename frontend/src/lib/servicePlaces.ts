/**
 * Offline sub-county lookup for the service area - no maps API, paid or free.
 *
 * Two signals, used by the New Incident form when the watcher types a place
 * or drops a pin:
 *  - subCountyFromText: town / ward / estate names -> the sub-county they sit in.
 *  - nearestSubCounty:  a pin inside the service area -> the sub-county with the
 *                       closest centre (a coarse fallback when no name matched).
 *
 * Results are always mapped onto the admin-maintained official list, so a
 * sub-county the county has removed or renamed is never returned.
 */

/**
 * Towns, wards and well-known places per sub-county. Demo data - replace with
 * the client's real sub-counties and place names before go-live.
 */
const PLACES: Record<string, string[]> = {
  Central: ['central', 'town centre', 'cbd', 'demo general hospital'],
  North: ['north', 'northside'],
  South: ['south', 'southside'],
  East: ['east', 'eastside'],
  West: ['west', 'westside'],
};

/** Approximate centre of each sub-county (lat, lng) for the nearest-centre fallback. */
const CENTRES: Record<string, [number, number]> = {
  Central: [-1.522, 37.264],
  North: [-1.30, 37.28],
  South: [-1.65, 37.22],
  East: [-1.42, 37.45],
  West: [-1.43, 36.99],
};

/** Rough bounding box of the service area - outside it we don't guess. */
const BOUNDS = { south: -1.9, north: -0.75, west: 36.85, east: 37.85 };

const norm = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

const hasPhrase = (haystack: string, needle: string) => (` ${haystack} `).includes(` ${needle} `);

/** The official list's spelling of a sub-county, or '' if it isn't (any longer) official. */
function official(name: string, officialList: string[]): string {
  const n = norm(name);
  return officialList.find((o) => norm(o) === n) ?? '';
}

/**
 * Sub-county named or implied by free text, e.g. "Northside market" -> "North". Official names win over places; longer place
 * names win over shorter ones ("town centre" over "central").
 */
export function subCountyFromText(text: string, officialList: string[]): string {
  const t = norm(text);
  if (t.length < 3) return '';

  for (const o of officialList) {
    if (hasPhrase(t, norm(o))) return o;
  }

  let best: { sub: string; len: number } | null = null;
  for (const [sub, places] of Object.entries(PLACES)) {
    for (const p of places) {
      if (hasPhrase(t, p) && (!best || p.length > best.len)) best = { sub, len: p.length };
    }
  }
  return best ? official(best.sub, officialList) : '';
}

export function inServiceArea(lat: number, lng: number): boolean {
  return lat >= BOUNDS.south && lat <= BOUNDS.north && lng >= BOUNDS.west && lng <= BOUNDS.east;
}

/** Sub-county whose centre is closest to the pin, or '' when the pin is outside the service area. */
export function nearestSubCounty(lat: number, lng: number, officialList: string[]): string {
  if (!inServiceArea(lat, lng)) return '';
  let best: { sub: string; d: number } | null = null;
  for (const [sub, [clat, clng]] of Object.entries(CENTRES)) {
    // Equirectangular distance is plenty at this scale.
    const dx = (lng - clng) * Math.cos((lat * Math.PI) / 180);
    const dy = lat - clat;
    const d = dx * dx + dy * dy;
    if (!best || d < best.d) best = { sub, d };
  }
  return best ? official(best.sub, officialList) : '';
}
