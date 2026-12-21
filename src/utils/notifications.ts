import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export type SystemNotificationPermission = 'granted' | 'default' | 'denied' | 'unsupported';

export interface NotificationDeliveryResult {
  status: 'native' | 'sw' | 'window' | 'denied' | 'default' | 'unsupported' | 'error';
  detail: string;
}

const isNative = () => Capacitor.isNativePlatform();

export function getNotificationPermission(): SystemNotificationPermission {
  if (isNative()) {
    return 'default'; // verified async via syncNativeNotificationPermission
  }
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function checkNotificationPermissionAsync(): Promise<SystemNotificationPermission> {
  if (isNative()) {
    try {
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  return getNotificationPermission();
}

/** Play a gentle chime using Web Audio API (100% offline, zero asset files) */
export function playReminderChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 880]; // warm D5 -> A5 chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.48);
    });
  } catch {
    // autoplay policy may silence chime until user interacts
  }
}

export interface SystemNotifyOptions {
  title: string;
  body: string;
  reminderId?: string;
  tag?: string;
  playSound?: boolean;
  requireInteraction?: boolean;
}

/**
 * Show a real OS / Notification Panel alert:
 * - On Android APK (Capacitor): uses native LocalNotifications (works even when app is closed!)
 * - On Web / PWA: uses ServiceWorkerRegistration.showNotification with safe fallback
 */
export async function showSystemNotification(opts: SystemNotifyOptions): Promise<NotificationDeliveryResult> {
  if (isNative()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        return { status: perm.display === 'denied' ? 'denied' : 'default', detail: `Android permission: ${perm.display}` };
      }
      const id = Math.floor(Math.random() * 2000000000);
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title: opts.title,
            body: opts.body,
            schedule: { at: new Date(Date.now() + 250) },
            smallIcon: 'ic_stat_lifeupgrade',
            iconColor: '#4d7c68',
            extra: { reminderId: opts.reminderId },
          },
        ],
      });
      return {
        status: 'native',
        detail: `Sent via native Android notification shade (${new Date().toLocaleTimeString()}).`,
      };
    } catch (err) {
      return {
        status: 'error',
        detail: err instanceof Error ? err.message : 'Native Android notification failed.',
      };
    }
  }

  if (opts.playSound !== false) {
    playReminderChime();
  }

  const perm = getNotificationPermission();
  if (perm !== 'granted') {
    return { status: perm, detail: `Permission state is "${perm}".` };
  }

  const tag = opts.tag || (opts.reminderId ? `lifeupgrade-rem-${opts.reminderId}` : `lifeupgrade-${Date.now()}`);
  const dataPayload = {
    reminderId: opts.reminderId,
    title: opts.title,
    body: opts.body,
    url: '/?view=reminders',
  };

  const richOptions: NotificationOptions & {
    renotify?: boolean;
    vibrate?: number[];
    actions?: { action: string; title: string }[];
  } = {
    body: opts.body,
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    tag,
    renotify: true,
    requireInteraction: opts.requireInteraction ?? true,
    vibrate: [180, 90, 180],
    data: dataPayload,
    actions: opts.reminderId
      ? [
          { action: 'done', title: 'Mark Done' },
          { action: 'snooze', title: 'Snooze 10m' },
        ]
      : [{ action: 'open', title: 'Open' }],
  };

  if ('serviceWorker' in navigator) {
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && 'showNotification' in reg) {
        try {
          await reg.showNotification(opts.title, richOptions);
          return {
            status: 'sw',
            detail: `Sent via Service Worker (${new Date().toLocaleTimeString()}) with Mark Done & Snooze.`,
          };
        } catch {
          await reg.showNotification(opts.title, {
            body: opts.body,
            icon: '/icon-192.png',
            badge: '/badge-96.png',
            tag,
            data: dataPayload,
          });
          return {
            status: 'sw',
            detail: `Sent via Service Worker basic alert (${new Date().toLocaleTimeString()}).`,
          };
        }
      }
    } catch {
      // fall through
    }
  }

  try {
    const n = new Notification(opts.title, {
      body: opts.body,
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      tag,
      requireInteraction: opts.requireInteraction ?? false,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return {
      status: 'window',
      detail: `Sent via Browser Notification API (${new Date().toLocaleTimeString()}).`,
    };
  } catch (err) {
    return {
      status: 'error',
      detail: err instanceof Error ? err.message : 'Notification API rejected delivery.',
    };
  }
}

export async function requestSystemNotificationPermission(): Promise<SystemNotificationPermission> {
  if (isNative()) {
    try {
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return await Notification.requestPermission();
}

/**
 * Schedule repeating/exact native Android alarms for time-based reminders so they
 * ring even when the Android app is completely closed!
 */
export async function syncNativeTimeReminders(
  reminders: { id: string; title: string; note?: string; mode: string; time?: string; repeat: string; date?: string; enabled: boolean }[],
  mutedToday: boolean
): Promise<void> {
  if (!isNative()) return;
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
    if (mutedToday) return;

    const toSchedule = reminders
      .filter((r) => r.enabled && (r.mode === 'time' || r.mode === 'both') && r.time)
      .map((r, idx) => {
        const [hour, minute] = (r.time ?? '09:00').split(':').map(Number);
        let schedule: Record<string, unknown>;
        if (r.repeat === 'once' && r.date) {
          const dt = new Date(`${r.date}T${r.time}:00`);
          if (isNaN(dt.getTime()) || dt.getTime() <= Date.now()) return null;
          schedule = { at: dt, allowWhileIdle: false };
        } else {
          schedule = {
            on: { hour: Number.isFinite(hour) ? hour : 9, minute: Number.isFinite(minute) ? minute : 0 },
            repeats: true,
            allowWhileIdle: false,
          };
        }
        return {
          id: 1000 + idx,
          title: `🔔 ${r.title}`,
          body: r.note || `Scheduled for ${r.time}`,
          schedule,
          smallIcon: 'ic_stat_lifeupgrade',
          iconColor: '#4d7c68',
          extra: { reminderId: r.id },
        };
      })
      .filter(Boolean);

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule as never });
    }
  } catch {
    // ignore on unsupported environments
  }
}
