// Export albums to a zip and import them back, using the format in
// albumArchive.js. Import always makes new albums and never changes an
// existing one. It uploads photos the same way the editor does, so each one
// is recorded on the new album and the "not on any page" list knows about it.

import { getAlbum, getPages, getShares, createAlbum, updateAlbum, addImportedPage } from '../firebase/firestore'
import { uploadPhotoOnce } from '../firebase/storage'
import {
  buildExport, verifyExport, readExport, rewritePhotoUrls, collectPhotoUrls,
  restorableAlbumFields, fromPlain, typeForFile, exportFileName,
} from './albumArchive'

async function fetchPhoto(url) {
  let lastErr
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { mode: 'cors', cache: 'no-store' })
      if (!res.ok) throw new Error(res.status === 404 ? 'It is no longer in the cloud' : `Download failed (${res.status})`)
      return await res.blob()
    } catch (err) {
      lastErr = err
      if (/no longer/.test(err.message)) break
      await new Promise(r => setTimeout(r, 600 * (attempt + 1)))
    }
  }
  throw lastErr
}

async function decode(blob) {
  const bmp = await createImageBitmap(blob)
  const size = { width: bmp.width, height: bmp.height }
  bmp.close?.()
  return size
}

/**
 * Exports albums. `albums` are album objects (at least { id }); `uid` is who is
 * exporting, so sharing details are saved only for albums they own.
 * onProgress({ step, done, total }) with step 'pages' | 'photos' | 'checking'.
 */
export async function exportAlbums(albums, { uid, onProgress } = {}) {
  const parts = []
  for (let i = 0; i < albums.length; i++) {
    onProgress?.({ step: 'pages', done: i, total: albums.length })
    const album = (await getAlbum(albums[i].id)) || albums[i]
    const pages = await getPages(album.id)
    let sharing = null
    if (uid && album.ownerId === uid) {
      let people = []
      try { people = (await getShares(album.id)).map(s => ({ email: s.id, role: s.role })) } catch { /* not allowed */ }
      sharing = { linkView: !!album.linkView, people }
    }
    parts.push({ album, pages, sharing })
  }
  const built = await buildExport({
    albums: parts, fetchPhoto, decode,
    onProgress: p => onProgress?.({ step: 'photos', ...p }),
  })
  onProgress?.({ step: 'checking', done: 0, total: 1 })
  const check = await verifyExport(built.blob, built.manifest)
  const name = albums.length === 1 ? exportFileName(parts[0].album.title) : exportFileName(`${albums.length} albums`)
  return { ...built, check, name }
}

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Opens a chosen zip and checks it before anything is created. */
export async function openExport(file) {
  return readExport(new Uint8Array(await file.arrayBuffer()), file.name)
}

async function withRetry(fn, tries = 3) {
  let lastErr
  for (let i = 0; i < tries; i++) {
    try { return await fn() } catch (err) {
      lastErr = err
      await new Promise(r => setTimeout(r, 800 * (i + 1)))
    }
  }
  throw lastErr
}

/**
 * Imports every album in a checked export as a new album owned by the
 * signed-in person. Photos are uploaded again and every address swapped.
 * onProgress({ album, albums, done, total }).
 * Returns [{ id, title, pages, photos, failed: [reasons] }].
 */
export async function importAlbums({ manifest, entries }, { onProgress } = {}) {
  const fileOfUrl = new Map()
  const photoByFile = new Map()
  for (const p of manifest.photos) {
    photoByFile.set(p.file, p)
    for (const u of p.urls || []) fileOfUrl.set(u, p.file)
  }

  const results = []
  for (let ai = 0; ai < manifest.albums.length; ai++) {
    const entry = manifest.albums[ai]
    const album = fromPlain(entry.album || {})
    const pages = (entry.pages || []).map(p => fromPlain(p))
    const title = String(album.title || 'Imported album').slice(0, 120)
    const created = await createAlbum(title)
    const failed = []

    const urls = new Set()
    collectPhotoUrls(album, urls)
    pages.forEach(p => collectPhotoUrls(p, urls))
    const files = [...new Set([...urls].map(u => fileOfUrl.get(u)).filter(Boolean))]
    const missingUrls = [...urls].filter(u => !fileOfUrl.has(u)).length
    if (missingUrls) failed.push(`${missingUrls} photo${missingUrls === 1 ? " wasn't" : "s weren't"} in the export`)

    const uploaded = new Map() // file → { url, path }
    let done = 0
    onProgress?.({ album: ai, albums: manifest.albums.length, title, done, total: files.length })
    for (const name of files) {
      const meta = photoByFile.get(name)
      const bytes = entries[name]
      try {
        if (!bytes) throw new Error('missing from the zip')
        const file = new File([bytes], name.split('/').pop(), { type: meta?.type || typeForFile(name) })
        uploaded.set(name, await withRetry(() => uploadPhotoOnce(file, created.id)))
      } catch (err) {
        failed.push(`A photo couldn't be uploaded: ${err?.message || 'unknown error'}`)
      }
      done++
      onProgress?.({ album: ai, albums: manifest.albums.length, title, done, total: files.length })
    }

    const swap = url => uploaded.get(fileOfUrl.get(url))
    const { title: _t, ...look } = rewritePhotoUrls(restorableAlbumFields(album), swap)
    if (Object.keys(look).length) await withRetry(() => updateAlbum(created.id, look))

    const sorted = [...pages].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    for (let i = 0; i < sorted.length; i++) {
      const { sourceId, ...page } = rewritePhotoUrls(sorted[i], swap)
      await withRetry(() => addImportedPage(created.id, { ...page, order: i }))
    }
    results.push({ id: created.id, title, pages: sorted.length, photos: uploaded.size, failed, wasShared: !!(entry.sharing?.people?.length || entry.sharing?.linkView) })
  }
  return results
}
