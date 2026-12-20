// Service worker: recibe las notificaciones push y deja la app instalable y usable sin conexión.
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");
importScripts("./firebase-config.js");

firebase.initializeApp(self.FIREBASE_CONFIG);
const messaging = firebase.messaging();

// Si el mensaje llega solo con datos (sin bloque "notification"), lo mostramos nosotros.
messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return; // Firebase ya lo muestra
  const d = payload.data || {};
  self.registration.showNotification(d.title || "Angol Flies", {
    body: d.body || "",
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    data: { link: d.link || "./" }
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = (event.notification.data && (event.notification.data.link || event.notification.data.FCM_MSG?.fcmOptions?.link)) || "./";
  event.waitUntil((async () => {
    const ventanas = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const v of ventanas) {
      if ("focus" in v) return v.focus();
    }
    return clients.openWindow(destino);
  })());
});

// Caché simple de la "cáscara" de la app para que abra rápido y sin señal.
const CACHE = "pedidos-af-v4";
const ARCHIVOS = ["./", "./index.html", "./styles.css", "./app.js", "./firebase-config.js", "./manifest.json", "./icons/icon-192.png", "./icons/logo.jpg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Red primero; si no hay conexión, usa la copia guardada.
  e.respondWith(
    fetch(e.request)
      .then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("./index.html")))
  );
});
