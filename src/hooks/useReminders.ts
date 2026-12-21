import { useEffect, useRef } from 'react';
import type { AppState, SmartReminder } from '../types';
import { timeStringToMinutes, toDateKey } from '../utils/date';

interface UseRemindersOptions {
  state: AppState;
  onTrigger: (reminder: SmartReminder, reason: string) => void;
}

/**
 * Fires reminders using refs so intervals never reset on unrelated renders.
 */
export function useReminders({ state, onTrigger }: UseRemindersOptions) {
  const firedMinuteRef = useRef<Set<string>>(new Set());
  const prevPlaceRef = useRef<string | null>(state.isOutOfHouse ? null : state.currentPlaceId);
  const stateRef = useRef(state);
  const onTriggerRef = useRef(onTrigger);

  stateRef.current = state;
  onTriggerRef.current = onTrigger;

  const checkDayAllowed = (r: SmartReminder, now: Date) => {
    const day = now.getDay();
    if (r.repeat === 'daily') return true;
    if (r.repeat === 'weekdays') return day >= 1 && day <= 5;
    if (r.repeat === 'weekly') return true;
    if (r.repeat === 'once') {
      return !r.date || r.date === toDateKey(now);
    }
    return true;
  };

  // Single stable 30-second ticker (never torn down on re-renders)
  useEffect(() => {
    const tick = () => {
      const s = stateRef.current;
      const now = new Date();
      const todayKey = toDateKey(now);
      if (s.offDays?.[todayKey]?.muteNotifications) return;

      const nowMins = now.getHours() * 60 + now.getMinutes();
      const minuteKey = `${todayKey}_${now.getHours()}:${now.getMinutes()}`;
      const activePlaceId = s.isOutOfHouse ? null : s.currentPlaceId;

      for (const r of s.reminders) {
        if (!r.enabled || !checkDayAllowed(r, now)) continue;
        const fireId = `${r.id}_${minuteKey}`;
        if (firedMinuteRef.current.has(fireId)) continue;

        if (r.mode === 'time' && r.time) {
          if (timeStringToMinutes(r.time) === nowMins) {
            firedMinuteRef.current.add(fireId);
            onTriggerRef.current(r, `Scheduled for ${r.time}`);
          }
        } else if (r.mode === 'both' && r.time && r.placeId) {
          const target = timeStringToMinutes(r.time);
          const windowHalf = (r.timeWindowMinutes ?? 60) / 2;
          const inTimeWindow = Math.abs(nowMins - target) <= windowHalf;
          const atPlace =
            r.placeTrigger === 'exit' ? activePlaceId !== r.placeId : activePlaceId === r.placeId;
          if (inTimeWindow && atPlace && nowMins === target) {
            firedMinuteRef.current.add(fireId);
            const pName = s.places.find((p) => p.id === r.placeId)?.name ?? 'saved place';
            onTriggerRef.current(
              r,
              `Time ${r.time} + ${r.placeTrigger === 'exit' ? 'Away from' : 'At'} ${pName}`
            );
          }
        }
      }
      // Keep firedMinuteRef bounded
      if (firedMinuteRef.current.size > 200) {
        firedMinuteRef.current.clear();
      }
    };

    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);

  // Trigger location & combined reminders on actual place transitions only
  const activePlaceId = state.isOutOfHouse ? null : state.currentPlaceId;
  useEffect(() => {
    const prev = prevPlaceRef.current;
    if (prev === activePlaceId) return;
    prevPlaceRef.current = activePlaceId;

    const s = stateRef.current;
    const now = new Date();
    if (s.offDays?.[toDateKey(now)]?.muteNotifications) return;
    const nowMins = now.getHours() * 60 + now.getMinutes();

    for (const r of s.reminders) {
      if (!r.enabled || !r.placeId || !checkDayAllowed(r, now)) continue;
      if (r.mode !== 'location' && r.mode !== 'both') continue;

      const entered = r.placeTrigger !== 'exit' && activePlaceId === r.placeId;
      const exited = r.placeTrigger === 'exit' && prev === r.placeId && activePlaceId !== r.placeId;
      if (!entered && !exited) continue;

      const pName = s.places.find((p) => p.id === r.placeId)?.name ?? 'place';
      if (r.mode === 'location') {
        onTriggerRef.current(
          r,
          entered
            ? `Arrived within ${r.radiusMeters}m of ${pName}`
            : `Left ${r.radiusMeters}m radius of ${pName}`
        );
      } else if (r.mode === 'both' && r.time) {
        const target = timeStringToMinutes(r.time);
        const windowHalf = (r.timeWindowMinutes ?? 90) / 2;
        if (Math.abs(nowMins - target) <= windowHalf) {
          onTriggerRef.current(
            r,
            `${entered ? 'Arrived at' : 'Left'} ${pName} during ${r.time} window`
          );
        }
      }
    }
  }, [activePlaceId]);
}
