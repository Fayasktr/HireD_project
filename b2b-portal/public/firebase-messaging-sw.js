/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/11.6.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.6.0/firebase-messaging-compat.js');

const params = new URLSearchParams(self.location.search);
const firebaseConfig = {
  apiKey: params.get('apiKey') || '',
  authDomain: params.get('authDomain') || '',
  projectId: params.get('projectId') || '',
  storageBucket: params.get('storageBucket') || '',
  messagingSenderId: params.get('messagingSenderId') || '',
  appId: params.get('appId') || '',
};

function resolveNotificationTargetUrl(data) {
  const upperType = String(data?.type || '').toUpperCase();
  const rawOrderId = typeof data?.orderId === 'string' ? data.orderId.trim() : '';
  const orderQuery = rawOrderId ? `?orderId=${encodeURIComponent(rawOrderId)}` : '';

  if (upperType.includes('CREDIT')) return '/dashboard';
  if (upperType.includes('STATEMENT') || upperType.includes('INVOICE')) return '/invoices';
  if (upperType.includes('ACTIVE') || upperType.includes('ONGOING')) {
    return `/active-trips${orderQuery}`;
  }
  if (upperType.includes('TRIP') || upperType.includes('ORDER') || upperType.includes('DRIVER')) {
    return `/requests${orderQuery}`;
  }
  return '/dashboard';
}

if (firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.messagingSenderId && firebaseConfig.appId) {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const action = payload?.data?.action;
    // Silent sync messages (e.g. NOTIFICATION_READ) should not pop up an OS notification
    if (action === 'NOTIFICATION_READ' || action === 'NOTIFICATIONS_ALL_READ') {
      return;
    }

    const title = payload?.notification?.title || payload?.data?.title || 'HireD B2B Notification';
    const body = payload?.notification?.body || payload?.data?.body || '';
    const tag = payload?.data?.notificationId || undefined;

    self.registration.showNotification(title, {
      body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag,
      data: payload?.data || {},
    });
  });

  self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetPath = resolveNotificationTargetUrl(event.notification?.data);

    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            if ('navigate' in client && targetPath) {
              void client.navigate(targetPath);
            }
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetPath || '/');
        }
        return undefined;
      })
    );
  });
}
