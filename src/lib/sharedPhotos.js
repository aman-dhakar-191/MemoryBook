// Photos that came in from Android's share menu. The service worker (sw.js)
// keeps them in the "memorybook-share" cache until they are put in an album.

const SHARE_CACHE = 'memorybook-share'

/** The share id in the address (?share=…), or null. */
export function shareIdFromUrl() {
  try { return new URLSearchParams(window.location.search).get('share') } catch { return null }
}

/** Take ?share=… out of the address, keeping the rest. */
export function clearShareFromUrl() {
  const url = new URL(window.location.href)
  url.searchParams.delete('share')
  history.replaceState(history.state, '', url.pathname + url.search + url.hash)
}

/** The shared photos as File objects, or null if they're gone. */
export async function loadSharedPhotos(id) {
  if (!id || id === 'failed' || !('caches' in window)) return null
  const cache = await caches.open(SHARE_CACHE)
  const listRes = await cache.match(`/shared/${id}/list`)
  if (!listRes) return null
  const { files = [] } = await listRes.json()
  const out = []
  for (const f of files) {
    const res = await cache.match(`/shared/${id}/${f.n}`)
    if (!res) continue
    const blob = await res.blob()
    out.push(new File([blob], f.name, { type: f.type || blob.type, lastModified: f.lastModified }))
  }
  return out
}

/** Forget a share once its photos are in an album (or the person gave up). */
export async function dropSharedPhotos(id) {
  if (!id || !('caches' in window)) return
  const cache = await caches.open(SHARE_CACHE)
  const keys = await cache.keys()
  await Promise.all(keys.filter(k => new URL(k.url).pathname.startsWith(`/shared/${id}/`)).map(k => cache.delete(k)))
}
