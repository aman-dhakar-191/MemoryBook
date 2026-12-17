const CACHE = 'memorybook-v4'
// Photos shared to MemoryBook from Android's share menu wait here until the
// app has put them in an album. Kept apart from the page cache, so a release
// doesn't throw them away.
const SHARE_CACHE = 'memorybook-share'
const SHARE_MAX_AGE = 24 * 60 * 60 * 1000

self.addEventListener('install', e => {
  self.skipWaiting()
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(['/', '/index.html']))
  )
})

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE && k !== SHARE_CACHE).map(k => caches.delete(k)))
    ).then(() => clients.claim())
  )
})

// Android's share menu sends the photos here (see share_target in manifest.json).
// Each photo is kept as /shared/{id}/{n}, with a list at /shared/{id}/list,
// then the app opens with ?share={id} to pick an album.
async function receiveShare(request) {
  try {
    const form = await request.formData()
    const files = form.getAll('photos').filter(f => f && typeof f === 'object' && f.size > 0)
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
    const cache = await caches.open(SHARE_CACHE)
    await clearOldShares(cache)
    const list = []
    for (let i = 0; i < files.length; i++) {
      const f = files[i]
      const type = f.type || 'application/octet-stream'
      await cache.put(`/shared/${id}/${i}`, new Response(f, { headers: { 'Content-Type': type } }))
      list.push({ n: i, name: f.name || `photo-${i + 1}.jpg`, type, size: f.size, lastModified: f.lastModified || Date.now() })
    }
    await cache.put(`/shared/${id}/list`, new Response(JSON.stringify({ at: Date.now(), files: list }), { headers: { 'Content-Type': 'application/json' } }))
    return Response.redirect(`/?share=${id}`, 303)
  } catch {
    return Response.redirect('/?share=failed', 303)
  }
}

// Shares that were never put in an album go after a day.
async function clearOldShares(cache) {
  const now = Date.now()
  const keys = await cache.keys()
  const lists = keys.filter(k => k.url.endsWith('/list'))
  for (const k of lists) {
    const res = await cache.match(k)
    const at = res ? (await res.json().catch(() => ({}))).at || 0 : 0
    if (now - at > SHARE_MAX_AGE) {
      const prefix = k.url.slice(0, -'list'.length)
      await Promise.all(keys.filter(x => x.url.startsWith(prefix)).map(x => cache.delete(x)))
    }
  }
}

self.addEventListener('fetch', e => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname === '/share-target') {
    e.respondWith(receiveShare(e.request))
    return
  }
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
