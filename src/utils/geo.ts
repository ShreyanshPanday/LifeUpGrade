import type { SavedPlace } from '../types';

const EARTH_RADIUS_M = 6371000;

/** Calculates great-circle distance in meters using Haversine formula */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function hasValidCoords(place: Pick<SavedPlace, 'lat' | 'lng'>): boolean {
  return Number.isFinite(place.lat) && Number.isFinite(place.lng) && !(place.lat === 0 && place.lng === 0);
}

export function findMatchingPlace(
  lat: number,
  lng: number,
  places: SavedPlace[],
  overrideRadius?: number
): { place: SavedPlace; distance: number } | null {
  let best: { place: SavedPlace; distance: number } | null = null;
  for (const place of places) {
    if (!hasValidCoords(place)) continue; // skip places that don't have real GPS set yet
    const d = distanceMeters(lat, lng, place.lat, place.lng);
    const radius = overrideRadius ?? place.radiusMeters;
    if (d <= radius) {
      if (!best || d < best.distance) {
        best = { place, distance: d };
      }
    }
  }
  return best;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}
