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
 * Uses refs for callbacks & places so the watcher never restarts in a loop.
 */
export function useGeofence({ state, onArrive, onCoords, onError }: UseGeofenceOptions) {
  const lastPlaceRef = useRef<string | null>(state.isOutOfHouse ? null : state.currentPlaceId);
  const placesRef = useRef(state.places);
  const onArriveRef = useRef(onArrive);
  const onCoordsRef = useRef(onCoords);
  const onErrorRef = useRef(onError);
  const lastCoordEmitRef = useRef(0);

  lastPlaceRef.current = state.isOutOfHouse ? null : state.currentPlaceId;
  placesRef.current = state.places;
  onArriveRef.current = onArrive;
  onCoordsRef.current = onCoords;
  onErrorRef.current = onError;

  const enabled = state.profile.locationAutoEnabled;

  useEffect(() => {
    if (!enabled) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onErrorRef.current?.('Geolocation is not supported here. Use manual check-in.');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const now = Date.now();
        // Throttle UI coordinate updates to at most once every 10s
        if (now - lastCoordEmitRef.current > 10000) {
          lastCoordEmitRef.current = now;
          onCoordsRef.current?.(latitude, longitude, accuracy);
        }
        const match = findMatchingPlace(latitude, longitude, placesRef.current);
        const nextPlaceId = match ? match.place.id : null;
        if (nextPlaceId !== lastPlaceRef.current) {
          onArriveRef.current(nextPlaceId, 'auto');
        }
      },
      (err) => {
        onErrorRef.current?.(err.message || 'Could not read GPS location. Manual check-in works offline.');
      },
      {
        enableHighAccuracy: false,
        maximumAge: 30000,
        timeout: 25000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [enabled]);
}
