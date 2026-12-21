const CACHE_NAME = 'lifeupgrade-v3';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/badge-96.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone));
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        })
        .catch(() => new Response('', { status: 503, statusText: 'Offline' }));
    })
  );
});

// Display native OS notification panel alerts triggered from the app
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'SHOW_NOTIFICATION') return;

  const { title, body, tag, reminderId, requireInteraction = true } = data.payload || {};
  const richOpts = {
    body: body || '',
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    tag: tag || `lifeupgrade-${Date.now()}`,
    renotify: true,
    requireInteraction,
    vibrate: [180, 90, 180],
    timestamp: Date.now(),
    data: {
      reminderId,
      title,
      body,
      url: '/?view=reminders',
    },
    actions: reminderId
      ? [
          { action: 'done', title: 'Mark Done' },
          { action: 'snooze', title: 'Snooze 10m' },
        ]
      : [{ action: 'open', title: 'Open' }],
  };
  event.waitUntil(
    self.registration.showNotification(title || 'LifeUpGrade Reminder', richOpts).catch(() =>
      self.registration.showNotification(title || 'LifeUpGrade Reminder', {
        body: body || '',
        icon: '/icon-192.png',
        badge: '/badge-96.png',
        tag: richOpts.tag,
        data: richOpts.data,
      })
    )
  );
});

// Handle OS notification panel actions (tap, Mark Done, Snooze 10m)
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const info = notification.data || {};
  notification.close();

  if (action === 'snooze') {
    // Re-show in notification panel after 10 minutes
    const snoozeMs = 10 * 60 * 1000;
    event.waitUntil(
      (async () => {
        const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        allClients.forEach((client) => {
          client.postMessage({
            type: 'REMINDER_ACTION',
            action: 'snooze',
            reminderId: info.reminderId,
            title: info.title,
            body: info.body,
            delayMs: snoozeMs,
          });
        });
      })()
    );
    return;
  }

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (action === 'done') {
        allClients.forEach((client) => {
          client.postMessage({
            type: 'REMINDER_ACTION',
            action: 'done',
            reminderId: info.reminderId,
            title: info.title,
          });
        });
      }

      if (allClients.length > 0) {
        const client = allClients[0];
        if ('focus' in client) await client.focus();
        client.postMessage({ type: 'NAVIGATE', view: 'reminders' });
      } else if (self.clients.openWindow) {
        await self.clients.openWindow(info.url || '/');
      }
    })()
  );
});

// Support future server push payloads seamlessly
self.addEventListener('push', (event) => {
  let payload = { title: 'LifeUpGrade Reminder', body: 'Time for your 1% upgrade!' };
  try {
    if (event.data) payload = event.data.json();
  } catch {
    if (event.data) payload.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      tag: payload.tag || 'lifeupgrade-push',
      renotify: true,
      requireInteraction: true,
      vibrate: [180, 90, 180],
    })
  );
});
