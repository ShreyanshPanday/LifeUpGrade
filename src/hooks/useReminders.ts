import { useEffect, useRef } from 'react';
import type { AppState, SmartReminder } from '../types';
import { timeStringToMinutes, toDateKey } from '../utils/date';

interface UseRemindersOptions {
  state: AppState;
  onTrigger: (reminder: SmartReminder, reason: string) => void;
}

/**
 * Fires:
 * 1) Time-only reminders at matching HH:mm & repeat rule
 * 2) Location-only reminders when arriving/leaving within 100-200m of a saved place
 * 3) Combined Time + Location reminders ONLY when both conditions match!
 */
export function useReminders({ state, onTrigger }: UseRemindersOptions) {
  const firedMinuteRef = useRef<Set<string>>(new Set());
  const prevPlaceRef = useRef<string | null>(state.isOutOfHouse ? null : state.currentPlaceId);

  const checkDayAllowed = (r: SmartReminder, now: Date) => {
    const day = now.getDay(); // 0=Sun..6=Sat
    if (r.repeat === 'daily') return true;
    if (r.repeat === 'weekdays') return day >= 1 && day <= 5;
    if (r.repeat === 'weekly') return true;
    if (r.repeat === 'once') {
      return !r.date || r.date === toDateKey(now);
    }
    return true;
  };

  // Time & Time+Location check every 20 seconds
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const todayKey = toDateKey(now);
      if (state.offDays?.[todayKey]?.muteNotifications) return; // muted on Rest / Off Day
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const minuteKey = `${todayKey}_${now.getHours()}:${now.getMinutes()}`;
      const activePlaceId = state.isOutOfHouse ? null : state.currentPlaceId;

      for (const r of state.reminders) {
        if (!r.enabled || !checkDayAllowed(r, now)) continue;
        const fireId = `${r.id}_${minuteKey}`;
        if (firedMinuteRef.current.has(fireId)) continue;

        if (r.mode === 'time' && r.time) {
          if (timeStringToMinutes(r.time) === nowMins) {
            firedMinuteRef.current.add(fireId);
            onTrigger(r, `Scheduled for ${r.time}`);
          }
        } else if (r.mode === 'both' && r.time && r.placeId) {
          const target = timeStringToMinutes(r.time);
          const windowHalf = (r.timeWindowMinutes ?? 60) / 2;
          const inTimeWindow = Math.abs(nowMins - target) <= windowHalf;
          const atPlace =
            r.placeTrigger === 'exit' ? activePlaceId !== r.placeId : activePlaceId === r.placeId;
          if (inTimeWindow && atPlace && nowMins === target) {
            firedMinuteRef.current.add(fireId);
            const pName = state.places.find((p) => p.id === r.placeId)?.name ?? 'saved place';
            onTrigger(r, `Time ${r.time} + ${r.placeTrigger === 'exit' ? 'Away from' : 'At'} ${pName}`);
          }
        }
      }
    };

    const id = setInterval(tick, 20000);
    return () => clearInterval(id);
  }, [state.reminders, state.currentPlaceId, state.isOutOfHouse, state.places, state.offDays, onTrigger]);

  // Location transitions trigger 'location' & 'both' reminders immediately
  useEffect(() => {
    const activePlaceId = state.isOutOfHouse ? null : state.currentPlaceId;
    const prev = prevPlaceRef.current;
    if (prev === activePlaceId) return;
    prevPlaceRef.current = activePlaceId;

    const now = new Date();
    if (state.offDays?.[toDateKey(now)]?.muteNotifications) return; // muted on Rest / Off Day
    const nowMins = now.getHours() * 60 + now.getMinutes();

    for (const r of state.reminders) {
      if (!r.enabled || !r.placeId || !checkDayAllowed(r, now)) continue;
      if (r.mode !== 'location' && r.mode !== 'both') continue;

      const entered = r.placeTrigger !== 'exit' && activePlaceId === r.placeId;
      const exited = r.placeTrigger === 'exit' && prev === r.placeId && activePlaceId !== r.placeId;
      if (!entered && !exited) continue;

      const pName = state.places.find((p) => p.id === r.placeId)?.name ?? 'place';
      if (r.mode === 'location') {
        onTrigger(
          r,
          entered
            ? `Arrived within ${r.radiusMeters}m of ${pName}`
            : `Left ${r.radiusMeters}m radius of ${pName}`
        );
      } else if (r.mode === 'both' && r.time) {
        const target = timeStringToMinutes(r.time);
        const windowHalf = (r.timeWindowMinutes ?? 90) / 2;
        if (Math.abs(nowMins - target) <= windowHalf) {
          onTrigger(
            r,
            `${entered ? 'Arrived at' : 'Left'} ${pName} during ${r.time} window`
          );
        }
      }
    }
  }, [state.currentPlaceId, state.isOutOfHouse, state.reminders, state.places, state.offDays, onTrigger]);
}
