import { useEffect, useRef } from 'react';
import type { AppState } from '../types';
import { findMatchingPlace } from '../utils/geo';

interface UseGeofenceOptions {
  state: AppState;
  onArrive: (placeId: string | null, source: 'auto') => void;
  onCoords?: (lat: number, lng: number, accuracy: number) => void;
  onError?: (msg: string) => void;
}

/**
 * Watches GPS position when `profile.locationAutoEnabled` is true.
 * Within 100-200m (each place's radiusMeters) -> marks arrived.
 * Leaving all places (especially Home) -> marks "Out of House".
 */
export function useGeofence({ state, onArrive, onCoords, onError }: UseGeofenceOptions) {
  const lastPlaceRef = useRef<string | null | undefined>(state.currentPlaceId);
  lastPlaceRef.current = state.isOutOfHouse ? null : state.currentPlaceId;

  useEffect(() => {
    if (!state.profile.locationAutoEnabled) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onError?.('Geolocation is not supported in this browser. Use manual check-in.');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        onCoords?.(latitude, longitude, accuracy);
        const match = findMatchingPlace(latitude, longitude, state.places);
        const nextPlaceId = match ? match.place.id : null;
        if (nextPlaceId !== lastPlaceRef.current) {
          onArrive(nextPlaceId, 'auto');
        }
      },
      (err) => {
        onError?.(err.message || 'Could not read GPS location. Manual check-in stays available offline.');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 15000,
        timeout: 20000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [state.profile.locationAutoEnabled, state.places, onArrive, onCoords, onError]);
}
