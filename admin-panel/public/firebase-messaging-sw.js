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

  if (upperType.includes('APPROVAL')) return '/approvals';
  if (upperType.includes('STATEMENT') || upperType.includes('INVOICE')) return '/invoices';
  if (upperType.includes('PAYOUT') || upperType.includes('PAYROLL')) return '/payroll';
  if (upperType.includes('DRIVER') || upperType.includes('ONBOARDING') || upperType.includes('KYC')) {
    return '/drivers';
  }
  if (upperType.includes('ORDER')) return `/orders${orderQuery}`;
  if (upperType.includes('TRIP') || upperType.includes('CONCERN') || upperType.includes('EXPENSE')) {
    return '/trips';
  }
  return '/dashboard';
}

if (firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.messagingSenderId && firebaseConfig.appId) {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const action = payload?.data?.action;
    if (action === 'NOTIFICATION_READ' || action === 'NOTIFICATIONS_ALL_READ') {
      return;
    }

    const title = payload?.notification?.title || payload?.data?.title || 'HireD Operations Alert';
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
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = resolveNotificationTargetUrl(event.notification?.data);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
