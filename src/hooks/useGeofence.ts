import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type { AppState } from '../types';
import { distanceMeters, findMatchingPlace, hasValidCoords } from '../utils/geo';

interface UseGeofenceOptions {
  state: AppState;
  onArrive: (placeId: string | null, source: 'auto') => void;
  onCoords?: (lat: number, lng: number, accuracy: number) => void;
  onError?: (msg: string) => void;
}

/**
 * Watches GPS safely on both Web and native Android (via @capacitor/geolocation).
 * - Uses refs for callbacks & places so the watcher never loops or restarts on renders.
 * - Ignores tiny GPS jitter (< 25m) and throttles UI coordinate updates (15s).
 * - Never calls browser watchPosition in a loop inside Android WebView.
 */
export function useGeofence({ state, onArrive, onCoords, onError }: UseGeofenceOptions) {
  const lastPlaceRef = useRef<string | null>(state.isOutOfHouse ? null : state.currentPlaceId);
  const placesRef = useRef(state.places);
  const onArriveRef = useRef(onArrive);
  const onCoordsRef = useRef(onCoords);
  const onErrorRef = useRef(onError);
  const lastCoordRef = useRef<{ lat: number; lng: number; ts: number } | null>(null);

  lastPlaceRef.current = state.isOutOfHouse ? null : state.currentPlaceId;
  placesRef.current = state.places;
  onArriveRef.current = onArrive;
  onCoordsRef.current = onCoords;
  onErrorRef.current = onError;

  const enabled = state.profile.locationAutoEnabled;

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let nativeWatchId: string | null = null;
    let webWatchId: number | null = null;

    const handlePosition = (latitude: number, longitude: number, accuracy: number) => {
      if (cancelled) return;
      const now = Date.now();
      const prev = lastCoordRef.current;

      // Ignore noisy tiny GPS jitter (< 25m) within 15 seconds to keep Android silky smooth
      if (prev) {
        const moved = distanceMeters(prev.lat, prev.lng, latitude, longitude);
        if (moved < 25 && now - prev.ts < 15000) return;
      }
      lastCoordRef.current = { lat: latitude, lng: longitude, ts: now };

      if (!prev || now - prev.ts >= 15000) {
        onCoordsRef.current?.(latitude, longitude, accuracy);
      }

      const validPlaces = placesRef.current.filter(hasValidCoords);
      if (validPlaces.length === 0) return; // nothing with real GPS coords yet

      const match = findMatchingPlace(latitude, longitude, validPlaces);
      const nextPlaceId = match ? match.place.id : null;
      if (nextPlaceId !== lastPlaceRef.current) {
        onArriveRef.current(nextPlaceId, 'auto');
      }
    };

    const start = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          let perm = await Geolocation.checkPermissions();
          if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
            perm = await Geolocation.requestPermissions();
          }
          if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
            onErrorRef.current?.('Location permission denied. Manual check-in still works offline.');
            return;
          }
          if (cancelled) return;

          nativeWatchId = await Geolocation.watchPosition(
            { enableHighAccuracy: false, maximumAge: 30000, timeout: 25000 },
            (pos, err) => {
              if (cancelled) return;
              if (err) {
                onErrorRef.current?.(err.message || 'GPS unavailable. Manual check-in works offline.');
                return;
              }
              if (pos) {
                handlePosition(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
              }
            }
          );
        } catch (err) {
          onErrorRef.current?.(
            err instanceof Error ? err.message : 'Could not start Android GPS. Manual check-in works offline.'
          );
        }
        return;
      }

      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        onErrorRef.current?.('Geolocation is not supported here. Use manual check-in.');
        return;
      }

      webWatchId = navigator.geolocation.watchPosition(
        (pos) => handlePosition(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
        (err) => onErrorRef.current?.(err.message || 'Could not read GPS location. Manual check-in works offline.'),
        { enableHighAccuracy: false, maximumAge: 30000, timeout: 25000 }
      );
    };

    start();

    return () => {
      cancelled = true;
      if (nativeWatchId !== null) {
        Geolocation.clearWatch({ id: nativeWatchId }).catch(() => {});
      }
      if (webWatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(webWatchId);
      }
    };
  }, [enabled]);
}
