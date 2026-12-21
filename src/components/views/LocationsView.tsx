import React, { useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Home,
  MapPin,
  Navigation,
  Plus,
  Radio,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type { AppState, SavedPlace } from '../../types';
import { formatTime, uid } from '../../utils/date';
import { formatDistance, distanceMeters, hasValidCoords } from '../../utils/geo';

interface LocationsViewProps {
  state: AppState;
  lastCoords: { lat: number; lng: number; accuracy: number } | null;
  onToggleAuto: (enabled: boolean) => void;
  onManualCheckIn: (placeId: string | null, source?: 'manual' | 'simulated') => void;
  onAddPlace: (place: SavedPlace) => void;
  onUpdatePlace: (placeId: string, patch: Partial<SavedPlace>) => void;
  onUpdatePlaceRadius: (placeId: string, radius: number) => void;
  onDeletePlace: (placeId: string) => void;
  onConfirmTrip: (tripId: string, purpose: string, categoryId: string) => void;
  onDeleteTrip: (tripId: string) => void;
  onClearTrips: () => void;
}

export const LocationsView: React.FC<LocationsViewProps> = ({
  state,
  lastCoords,
  onToggleAuto,
  onManualCheckIn,
  onAddPlace,
  onUpdatePlace,
  onUpdatePlaceRadius,
  onDeletePlace,
  onConfirmTrip,
  onDeleteTrip,
  onClearTrips,
}) => {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<SavedPlace['kind']>('home');
  const [radiusMeters, setRadiusMeters] = useState(state.profile.defaultGeofenceRadius || 200);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [isHome, setIsHome] = useState(false);
  const [purposeDraft, setPurposeDraft] = useState<Record<string, string>>({});
  const [catDraft, setCatDraft] = useState<Record<string, string>>({});
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [confirmClearTrips, setConfirmClearTrips] = useState(false);

  const captureGPS = async (onSuccess: (latitude: number, longitude: number, accuracy: number) => void) => {
    setGpsStatus('Reading GPS...');
    try {
      if (Capacitor.isNativePlatform()) {
        let perm = await Geolocation.checkPermissions();
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          perm = await Geolocation.requestPermissions();
        }
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          setGpsStatus('Permission denied. You can still enter coordinates manually.');
          return;
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
        onSuccess(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
        setGpsStatus(`GPS saved (±${Math.round(pos.coords.accuracy)}m)`);
        return;
      }
      if (!navigator.geolocation) {
        setGpsStatus('GPS unavailable in this browser.');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          onSuccess(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
          setGpsStatus(`GPS saved (±${Math.round(pos.coords.accuracy)}m)`);
        },
        (err) => setGpsStatus(err.message || 'Could not read GPS.'),
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 30000 }
      );
    } catch (err) {
      setGpsStatus(err instanceof Error ? err.message : 'GPS failed.');
    }
  };

  const useCurrentGPS = () => {
    captureGPS((latitude, longitude) => {
      setLat(latitude.toFixed(6));
      setLng(longitude.toFixed(6));
    });
  };

  const handleAddPlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const colors: Record<SavedPlace['kind'], string> = {
      home: '#4d7c68',
      work: '#2563eb',
      school: '#d97706',
      college: '#6366f1',
      gym: '#2f855a',
      library: '#0284c7',
      other: '#a855f7',
    };
    onAddPlace({
      id: uid('place'),
      name: name.trim(),
      kind,
      lat: parseFloat(lat) || 0,
      lng: parseFloat(lng) || 0,
      radiusMeters,
      color: colors[kind],
      isHome,
    });
    setName('');
    setIsHome(false);
  };

  const currentPlace = state.places.find((p) => p.id === state.currentPlaceId);
  const unconfirmedTrips = state.trips.filter((t) => !t.confirmed);

  return (
    <div className="space-y-6 animate-in pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Auto-Detect Locations</h1>
          <p className="text-xs text-muted">
            Automatically marks arrived/left within 100–200m when GPS is on — or check in manually anytime offline!
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleAuto(!state.profile.locationAutoEnabled)}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
            state.profile.locationAutoEnabled
              ? 'bg-pos-soft text-pos border-pos/30'
              : 'bg-surface border-border text-text hover:bg-surface-2'
          }`}
        >
          {state.profile.locationAutoEnabled ? (
            <>
              <Radio className="w-4 h-4 animate-pulse" /> Auto-Detect GPS: ON
            </>
          ) : (
            <>
              <WifiOff className="w-4 h-4 text-muted" /> Auto-Detect GPS: OFF (Manual Ready)
            </>
          )}
        </button>
      </div>

      {/* Live Status Banner + Offline Manual Check-In */}
      <div className="tile-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0"
              style={{
                background: state.isOutOfHouse ? 'var(--accent-2)' : currentPlace?.color ?? 'var(--accent)',
              }}
            >
              {state.isOutOfHouse ? <Navigation className="w-6 h-6" /> : <MapPin className="w-6 h-6" />}
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Current Status</div>
              <div className="text-xl font-extrabold text-text">
                {state.isOutOfHouse ? 'Out of House' : currentPlace?.name ?? 'Unknown'}
              </div>
              {lastCoords && (
                <div className="text-[11px] text-muted">
                  GPS: {lastCoords.lat.toFixed(5)}, {lastCoords.lng.toFixed(5)} (±{Math.round(lastCoords.accuracy)}m)
                </div>
              )}
            </div>
          </div>
          <div className="text-xs text-muted max-w-xs">
            Leaving your <strong>Home</strong> radius automatically logs <strong>“Out of House”</strong> until you reach Work/School/College or confirm at night.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border">
          <span className="text-xs font-semibold text-muted mr-1">Manual / Simulate Check-In:</span>
          {state.places.map((p) => {
            const active = !state.isOutOfHouse && state.currentPlaceId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onManualCheckIn(p.id, 'manual')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  active
                    ? 'bg-accent text-[var(--accent-text)] border-accent'
                    : 'bg-surface-2 border-border text-text hover:border-accent/50'
                }`}
              >
                {p.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onManualCheckIn(null, 'manual')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              state.isOutOfHouse
                ? 'bg-accent-2 text-white border-accent-2'
                : 'bg-surface-2 border-border text-muted hover:text-text'
            }`}
          >
            Out of House
          </button>
        </div>
      </div>

      {/* Nightly Confirmation Queue */}
      {unconfirmedTrips.length > 0 && (
        <div className="tile-card p-5 space-y-3 border-accent/40">
          <div>
            <h2 className="text-sm font-bold text-text flex items-center gap-2">
              <Navigation className="w-4 h-4 text-accent" /> Trips Awaiting Confirmation ({unconfirmedTrips.length})
            </h2>
            <p className="text-xs text-muted">
              Confirm why you left the house so your daily life log &amp; time tracker stay accurate.
            </p>
          </div>
          <div className="space-y-2.5">
            {unconfirmedTrips.map((trip) => (
              <div
                key={trip.id}
                className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-surface-2/70 border border-border"
              >
                <div className="min-w-[160px]">
                  <div className="text-xs font-bold text-text">{trip.placeName}</div>
                  <div className="text-[11px] text-muted">
                    {formatTime(trip.arrivedAt)}
                    {trip.leftAt ? ` → ${formatTime(trip.leftAt)}` : ' → Active'} ({trip.source})
                  </div>
                </div>
                <input
                  value={purposeDraft[trip.id] ?? ''}
                  onChange={(e) => setPurposeDraft((prev) => ({ ...prev, [trip.id]: e.target.value }))}
                  placeholder="What was this trip for? (e.g., Commute, Groceries)"
                  className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-surface border border-border text-xs"
                />
                <select
                  value={catDraft[trip.id] ?? state.categories[0]?.id}
                  onChange={(e) => setCatDraft((prev) => ({ ...prev, [trip.id]: e.target.value }))}
                  className="px-2.5 py-1.5 rounded-xl bg-surface border border-border text-xs"
                >
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onDeleteTrip(trip.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface border border-border text-neg text-xs font-bold hover:bg-neg-soft"
                  title="Deny and remove this trip"
                >
                  <X className="w-3.5 h-3.5" /> Deny
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onConfirmTrip(
                      trip.id,
                      purposeDraft[trip.id]?.trim() || 'Daily commute / errand',
                      catDraft[trip.id] ?? state.categories[0]?.id
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-pos text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Places with 100m/200m Radius Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.places.map((p) => {
          const valid = hasValidCoords(p);
          const dist = lastCoords && valid ? distanceMeters(lastCoords.lat, lastCoords.lng, p.lat, p.lng) : null;
          return (
            <div key={p.id} className="tile-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <div>
                    <div className="text-sm font-bold text-text flex items-center gap-1.5">
                      {p.name}
                      {p.isHome && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent-soft text-accent">
                          Home Base
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted capitalize">
                      {p.kind} ·{' '}
                      {valid ? (
                        <>
                          {p.lat.toFixed(4)}, {p.lng.toFixed(4)}
                          {dist !== null && ` · ${formatDistance(dist)} away`}
                        </>
                      ) : (
                        <span className="text-accent font-semibold">GPS not set yet</span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeletePlace(p.id)}
                  className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft"
                  title="Remove place"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    captureGPS((latitude, longitude) =>
                      onUpdatePlace(p.id, { lat: latitude, lng: longitude })
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-accent-soft text-accent text-[11px] font-semibold hover:opacity-85"
                >
                  <Compass className="w-3 h-3" /> Update GPS Here
                </button>
                {!p.isHome && (
                  <button
                    type="button"
                    onClick={() => onUpdatePlace(p.id, { isHome: true, kind: 'home' })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-surface-2 border border-border text-text text-[11px] font-semibold hover:border-accent"
                  >
                    <Home className="w-3 h-3" /> Set as Home
                  </button>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Geofence Radius</span>
                  <div className="flex items-center gap-1">
                    {[100, 150, 200].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => onUpdatePlaceRadius(p.id, r)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          p.radiusMeters === r
                            ? 'bg-accent text-[var(--accent-text)]'
                            : 'bg-surface-2 text-muted'
                        }`}
                      >
                        {r}m
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  min={50}
                  max={500}
                  step={10}
                  value={p.radiusMeters}
                  onChange={(e) => onUpdatePlaceRadius(p.id, Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Place Form */}
      <form onSubmit={handleAddPlace} className="tile-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-text flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-accent" /> Add Home or Other Saved Place
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(['Home', 'Work', 'College', 'School', 'Gym', 'Library'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setName(preset);
                  const k = preset.toLowerCase() as SavedPlace['kind'];
                  setKind(k);
                  setIsHome(preset === 'Home');
                }}
                className="px-2.5 py-1 rounded-lg bg-surface-2 border border-border text-[11px] font-semibold hover:border-accent hover:text-accent"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Place name (e.g., College)"
            className="px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as SavedPlace['kind'])}
            className="px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
          >
            <option value="home">Home</option>
            <option value="work">Work</option>
            <option value="school">School</option>
            <option value="college">College</option>
            <option value="gym">Gym</option>
            <option value="library">Library</option>
            <option value="other">Other</option>
          </select>
          <input
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            placeholder="Latitude"
            className="px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
          />
          <input
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            placeholder="Longitude"
            className="px-3 py-2 rounded-xl bg-surface-2 border border-border text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={useCurrentGPS}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-2 border border-border text-xs font-semibold hover:border-accent"
            >
              <Compass className="w-3.5 h-3.5 text-accent" /> Use Current GPS
            </button>
            {gpsStatus && <span className="text-[11px] text-accent font-medium">{gpsStatus}</span>}
            <label className="flex items-center gap-1.5 text-xs text-muted">
              Radius:
              <select
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="px-2 py-1 rounded-lg bg-surface-2 border border-border text-xs text-text"
              >
                <option value={100}>100 m</option>
                <option value={150}>150 m</option>
                <option value={200}>200 m</option>
                <option value={300}>300 m</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={isHome}
                onChange={(e) => setIsHome(e.target.checked)}
              />
              Mark as Home
            </label>
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-accent text-[var(--accent-text)] text-xs font-bold"
          >
            Save Place
          </button>
        </div>
      </form>

      {/* Recent Trip History */}
      <div className="tile-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-text">Location &amp; Trip History ({state.trips.length})</h2>
          {state.trips.length > 0 &&
            (!confirmClearTrips ? (
              <button
                type="button"
                onClick={() => setConfirmClearTrips(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-neg-soft text-neg text-[11px] font-semibold hover:opacity-90"
              >
                <Trash2 className="w-3 h-3" /> Clear History
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClearTrips(false)}
                  className="px-2.5 py-1 rounded-xl bg-surface-2 text-[11px] font-semibold text-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearTrips();
                    setConfirmClearTrips(false);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-neg text-white text-[11px] font-bold"
                >
                  Confirm Clear All
                </button>
              </div>
            ))}
        </div>

        {state.trips.length === 0 ? (
          <p className="text-xs text-muted">No trips logged yet. Check in above or turn on Auto-Detect GPS.</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto custom-scroll pr-1">
            {[...state.trips].reverse().map((trip) => (
              <div
                key={trip.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-2/50 border border-border/70 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-text truncate">{trip.placeName}</div>
                  <div className="text-[11px] text-muted">
                    {trip.date} · {formatTime(trip.arrivedAt)}
                    {trip.leftAt ? ` – ${formatTime(trip.leftAt)}` : ' – Now'} · {trip.source}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {trip.confirmed ? (
                    <span className="px-2 py-0.5 rounded-full bg-pos-soft text-pos font-semibold text-[11px]">
                      {trip.purpose || 'Confirmed'}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-accent-soft text-accent font-semibold text-[11px]">
                      Needs Confirmation
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteTrip(trip.id)}
                    className="p-1.5 rounded-lg text-muted hover:text-neg hover:bg-neg-soft"
                    title="Remove this trip"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
