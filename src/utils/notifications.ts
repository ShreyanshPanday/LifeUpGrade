export type SystemNotificationPermission = 'granted' | 'default' | 'denied' | 'unsupported';

export interface NotificationDeliveryResult {
  status: 'sw' | 'window' | 'denied' | 'default' | 'unsupported' | 'error';
  detail: string;
}

export function getNotificationPermission(): SystemNotificationPermission {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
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
 * Show a real OS / Notification Panel alert (Windows Action Center, Android shade,
 * macOS / iOS PWA Notification Center). Uses PNG icons (required for Windows/Android)
 * and prefers ServiceWorkerRegistration.showNotification with safe fallback.
 */
export async function showSystemNotification(opts: SystemNotifyOptions): Promise<NotificationDeliveryResult> {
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
          // Some browsers reject actions/vibrate; retry minimal SW notification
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
      // fall through to window Notification fallback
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
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return await Notification.requestPermission();
}
