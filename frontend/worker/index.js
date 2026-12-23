// Retire les anciennes reponses API et medias caches par la politique PWA precedente.
self.addEventListener('activate', event => {
  const obsolete = new Set([
    'cross-origin', 'apis', 'pages', 'pages-rsc', 'pages-rsc-prefetch', 'next-data',
    'static-data-assets', 'static-audio-assets', 'static-video-assets', 'start-url',
  ]);
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => obsolete.has(key)).map(key => caches.delete(key)),
  )));
});
