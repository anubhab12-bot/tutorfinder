self.addEventListener('push', (event) => {
  let payload = {
    title: 'TutorFinder',
    body: 'You have a new update.',
    link: '/messages',
  };
  try {
    if (event.data) {
      payload = { ...payload, ...event.data.json() };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.type || 'tutorfinder-alert',
      data: { link: payload.link || '/messages' },
      renotify: true,
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = (event.notification.data && event.notification.data.link) || '/messages';
  const baseUrl = self.registration.scope || '/';
  const normalized = targetPath.startsWith('/') ? targetPath.slice(1) : targetPath;
  const targetUrl = new URL(normalized, baseUrl).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});
