// Offline-Speicher für meinplaner auf GitHub Pages.
// Mit Netz kommt immer die neueste Version (und wird gemerkt), ohne Netz die zuletzt geladene.
// Antwortet das Netz nicht innerhalb von 3 Sekunden, startet die gemerkte Version, damit die App nie hängt.
// Deine Einträge liegen nicht hier, sondern im Speicher des Browsers (localStorage).
const SPEICHER = 'meinplaner-v1';
// Alle drei Farben des App-Symbols, damit der Wechsel in den Einstellungen auch offline klappt.
const DATEIEN = [
  './',
  'manifest.webmanifest',
  'manifest-abend.webmanifest',
  'manifest-gruen.webmanifest',
  'icon-180.png',
  'icon-512.png',
  'icon-180-abend.png',
  'icon-512-abend.png',
  'icon-180-gruen.png',
  'icon-512-gruen.png',
];
const WARTEZEIT = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(SPEICHER)
      .then((speicher) => speicher.addAll(DATEIEN))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== SPEICHER).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const anfrage = e.request;
  if (anfrage.method !== 'GET' || new URL(anfrage.url).origin !== self.location.origin) return;
  // Jede Seitenadresse (auch mit ?… oder #…) ist dieselbe App.
  const schluessel = anfrage.mode === 'navigate' ? './' : anfrage;

  e.respondWith(
    (async () => {
      const speicher = await caches.open(SPEICHER);
      const ausDemNetz = fetch(anfrage, { cache: 'no-cache' }).then((antwort) => {
        if (antwort.ok) speicher.put(schluessel, antwort.clone());
        return antwort;
      });
      const gemerkt = await speicher.match(schluessel);
      if (!gemerkt) return ausDemNetz;
      return Promise.race([
        ausDemNetz.catch(() => gemerkt),
        new Promise((fertig) => setTimeout(() => fertig(gemerkt), WARTEZEIT)),
      ]);
    })(),
  );
});
