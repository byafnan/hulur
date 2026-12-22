// Keeps the whole app on the phone so it opens without signal. Run "npm run stamp" after changing any file.
const VERSION = '0cc9a60936';
const FILES = [
  './', 'app.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'src/app.js', 'src/contact.js', 'src/designs.js', 'src/i18n.js', 'src/qr.js', 'src/scan.js', 'src/store.js', 'src/theme.js', 'src/ui.js', 'src/url.js',
  'vendor/jsQR.js', 'vendor/qrcode.mjs',
  'vendor/fonts/alegreya-700-latin.woff2', 'vendor/fonts/alegreya-700-latin-ext.woff2',
  'vendor/fonts/alegreya-sans-400-latin.woff2', 'vendor/fonts/alegreya-sans-400-latin-ext.woff2',
  'vendor/fonts/alegreya-sans-700-latin.woff2', 'vendor/fonts/alegreya-sans-700-latin-ext.woff2',
  'vendor/fonts/alegreya-sans-800-latin.woff2', 'vendor/fonts/alegreya-sans-800-latin-ext.woff2',
];
const CACHE = `hulur-${VERSION}`;

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hulur-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(hit => hit || fetch(e.request)));
});
