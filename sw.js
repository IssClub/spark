// sw.js — לא עובד אופליין. תפקידו היחיד: לוודא שקבצי האפליקציה תמיד נבדקים מול השרת,
// כדי שהדפדפן לא יחזיק גרסה ישנה של קובץ אחד ליד גרסה חדשה של אחר (GitHub Pages שומר קבצים כ-10 דקות).
// הבדיקה חסכונית: אם הקובץ לא השתנה השרת עונה "לא השתנה" והדפדפן משתמש במה שיש לו.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }));
});
