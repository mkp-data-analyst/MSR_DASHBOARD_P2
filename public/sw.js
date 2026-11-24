/**
 * Auto Xperts Enterprise Service Worker
 * Handles background push notifications, notification clicks, and offline caching hooks.
 */

const SW_VERSION = 'v1.0.0'
const CACHE_NAME = `autoxperts-cache-${SW_VERSION}`

// Service Worker Install
self.addEventListener('install', (event) => {
  self.skipWaiting()
})

// Service Worker Activate
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    }).then(() => self.clients.claim())
  )
})

// Native Push Event Listener (Receives Web Push payloads)
self.addEventListener('push', (event) => {
  let payload = {}

  if (event.data) {
    try {
      payload = event.data.json()
    } catch (e) {
      payload = {
        title: 'Auto Xperts Broadcast',
        body: event.data.text() || 'New announcement available in dashboard.',
      }
    }
  } else {
    payload = {
      title: 'Auto Xperts Notification',
      body: 'You have a new update in your dashboard.',
    }
  }

  const title = payload.title || 'Auto Xperts Notification'
  const options = {
    body: payload.body || 'You have a new announcement from Auto Xperts.',
    icon: payload.icon || '/ax-logo.png',
    badge: payload.badge || '/ax-logo.png',
    vibrate: [150, 80, 150],
    tag: payload.tag || `notification-${Date.now()}`,
    renotify: true,
    requireInteraction: payload.requireInteraction ?? false,
    data: {
      url: payload.url || '/',
      timestamp: Date.now(),
      notificationId: payload.id || null,
      ...payload,
    },
    actions: [
      {
        action: 'open_dashboard',
        title: 'Open Dashboard',
      },
      {
        action: 'dismiss',
        title: 'Dismiss',
      },
    ],
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

// Notification Click Event Listener (Opens or focuses dashboard window)
self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  if (event.action === 'dismiss') {
    return
  }

  const targetPath = event.notification.data?.url || '/'

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          // If a client window is already open, focus it and optionally navigate
          if (client.url && targetPath !== '/') {
            client.navigate(targetPath)
          }
          return client.focus()
        }
      }
      // If no window client is open, open a new window
      if (clients.openWindow) {
        return clients.openWindow(targetPath)
      }
    })
  )
})

// Direct Message Listener (Triggered by client app to display native notification via Service Worker)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = event.data
    event.waitUntil(
      self.registration.showNotification(
        title || 'Auto Xperts Notification',
        {
          icon: options?.icon || '/ax-logo.png',
          badge: options?.badge || '/ax-logo.png',
          vibrate: [150, 80, 150],
          ...options,
        }
      )
    )
  }
})
