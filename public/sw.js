const CACHE = 'memorybook-v4'

self.addEventListener('install', e => {
  self.skipWaiting()
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(['/', '/index.html']))
  )
})

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => clients.claim())
  )
})

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return
  const url = new URL(e.request.url)
  if (url.origin !== location.origin) return
  // The app's own check for a newer release has to see the server's copy.
  if (url.searchParams.has('check')) return

  // Pages: network first so a new release shows up right away; cache is the offline fallback.
  if (e.request.mode === 'navigate') {
    e.respondWith(
      // Skip the browser's HTTP cache too, or a page cached earlier keeps
      // loading the old app after a release.
      fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('/index.html', copy)) }
          return res
        })
        .catch(() => caches.match('/index.html').then(r => r || caches.match('/')))
    )
    return
  }

  // Hashed assets, fonts, icons: cache first, refresh in the background.
  e.respondWith(
    caches.match(e.request).then(cached => {
      const fresh = fetch(e.request).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)) }
        return res
      })
      return cached || fresh
    })
  )
})
