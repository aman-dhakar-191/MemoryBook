// Album export and import: the file format, with no Firebase in it.
//
// An export is one .zip:
//   memorybook-export.json  every album in it, with all its pages and settings
//   photos/<sha256>.<ext>   each photo file the albums use, stored once
//
// Only photos an album actually shows are saved: photos on pages, a page's
// photo paper and the cover. The same file used twice (or by two albums) is
// saved once, named by its SHA-256, and the JSON maps every original web
// address to its file. Import uploads those files again and swaps the
// addresses, so the export still works after the old copies are deleted.

import { Zip, ZipPassThrough, ZipDeflate, unzipSync, strToU8, strFromU8 } from 'fflate'

export const FORMAT = 'memorybook-export'
export const VERSION = 1
export const MANIFEST = 'memorybook-export.json'

// Fields of an album that describe who has it, not what it looks like. They
// are never restored by an import: the new album belongs to whoever imports it.
const NOT_RESTORED = new Set(['id', 'ownerId', 'memberIds', 'sharedEmails', 'linkView', 'createdAt', 'updatedAt'])

const isWebUrl = v => typeof v === 'string' && /^https?:\/\//i.test(v)
const URL_KEYS = new Set(['imageUrl', 'coverUrl'])
const PAPER_KEYS = new Set(['background', 'paper'])
const isPhotoPaper = (k, v) => PAPER_KEYS.has(k) && typeof v === 'string' && /^img:https?:\/\//i.test(v)

/** Every photo address in a piece of album data (album doc, page, element). */
export function collectPhotoUrls(value, out = new Set()) {
  if (Array.isArray(value)) value.forEach(v => collectPhotoUrls(v, out))
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (URL_KEYS.has(k) && isWebUrl(v)) out.add(v)
      else if (isPhotoPaper(k, v)) out.add(v.slice(4))
      else if (v && typeof v === 'object') collectPhotoUrls(v, out)
    }
  }
  return out
}

/**
 * A copy of `value` with every photo address swapped by `swap(url)`, which
 * returns { url, path } or nothing to keep the old address. The storage path
 * beside a swapped photo (storagePath on a photo, coverPath on an album) is
 * set to the new one too.
 */
export function rewritePhotoUrls(value, swap) {
  if (Array.isArray(value)) return value.map(v => rewritePhotoUrls(v, swap))
  if (!value || typeof value !== 'object' || value.$date) return value
  const out = {}
  for (const [k, v] of Object.entries(value)) {
    if (URL_KEYS.has(k) && isWebUrl(v)) {
      const to = swap(v)
      out[k] = to?.url || v
      if (to?.url) {
        if (k === 'imageUrl') out.storagePath = to.path || ''
        if (k === 'coverUrl') out.coverPath = to.path || ''
      }
    } else if (isPhotoPaper(k, v)) {
      const to = swap(v.slice(4))
      out[k] = to?.url ? `img:${to.url}` : v
    } else if ((k === 'storagePath' || k === 'coverPath') && k in out) {
      // Already set from the photo beside it.
    } else {
      out[k] = rewritePhotoUrls(v, swap)
    }
  }
  return out
}

/** Firestore data as plain JSON: dates become { $date: iso }. */
export function toPlain(value) {
  if (value == null) return value
  if (typeof value.toDate === 'function') {
    try { return { $date: value.toDate().toISOString() } } catch { return null }
  }
  if (value instanceof Date) return { $date: value.toISOString() }
  if (Array.isArray(value)) return value.map(toPlain)
  if (typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = toPlain(v)
    return out
  }
  return value
}

/** The reverse of toPlain: { $date } back to a Date (Firestore stores it as a timestamp). */
export function fromPlain(value) {
  if (Array.isArray(value)) return value.map(fromPlain)
  if (value && typeof value === 'object') {
    if (typeof value.$date === 'string' && Object.keys(value).length === 1) {
      const d = new Date(value.$date)
      return Number.isNaN(d.getTime()) ? null : d
    }
    const out = {}
    for (const [k, v] of Object.entries(value)) out[k] = fromPlain(v)
    return out
  }
  return value
}

/** The album fields an import sets on the new album. */
export function restorableAlbumFields(album) {
  const out = {}
  for (const [k, v] of Object.entries(album || {})) if (!NOT_RESTORED.has(k)) out[k] = v
  return out
}

export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/heic': 'heic', 'image/heif': 'heif' }
export function extensionFor(type, url) {
  if (EXT[type]) return EXT[type]
  const m = /\.([a-z0-9]{3,4})(?:$|[?#])/i.exec(url || '')
  const e = m?.[1]?.toLowerCase()
  return e && Object.values(EXT).concat(['jpeg']).includes(e) ? (e === 'jpeg' ? 'jpg' : e) : 'bin'
}
const TYPE_OF = Object.fromEntries(Object.entries(EXT).map(([t, e]) => [e, t]))
export const typeForFile = name => TYPE_OF[/\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase()] || 'application/octet-stream'

/**
 * Builds an export.
 *   albums: [{ album, pages, sharing? }]  album and pages straight from Firestore
 *   fetchPhoto(url) → Blob                 downloads one photo
 *   decode(blob) → { width, height }       opens it as an image (throws if it can't)
 *   onProgress({ done, total })            after each photo
 * Returns { blob, manifest, report }. Throws only when nothing usable came out.
 */
export async function buildExport({ albums, fetchPhoto, decode, onProgress }) {
  const urls = new Set()
  for (const a of albums) {
    collectPhotoUrls(a.album, urls)
    for (const p of a.pages) collectPhotoUrls(p, urls)
  }

  const files = new Map() // sha → { file, sha256, bytes, type, width, height, opened, urls }
  const fileOfUrl = new Map()
  const missing = []
  const chunks = []
  let zipError = null
  const zip = new Zip((err, chunk) => { if (err) zipError = err; else chunks.push(chunk) })

  let done = 0
  const total = urls.size
  onProgress?.({ done, total })
  for (const url of urls) {
    try {
      const blob = await fetchPhoto(url)
      const bytes = new Uint8Array(await blob.arrayBuffer())
      if (!bytes.length) throw new Error('The file was empty')
      const sha = await sha256Hex(bytes)
      let entry = files.get(sha)
      if (!entry) {
        let size = null, opened = true
        try { size = await decode(blob) } catch { opened = false }
        const file = `photos/${sha}.${extensionFor(blob.type, url)}`
        entry = { file, sha256: sha, bytes: bytes.length, type: blob.type || typeForFile(file), width: size?.width || null, height: size?.height || null, opened, urls: [] }
        files.set(sha, entry)
        // Photos are already compressed, so they're stored as they are.
        const f = new ZipPassThrough(file)
        zip.add(f)
        f.push(bytes, true)
      }
      entry.urls.push(url)
      fileOfUrl.set(url, entry.file)
    } catch (err) {
      missing.push({ url, reason: err?.message || 'Could not download it' })
    }
    done++
    onProgress?.({ done, total })
  }

  const manifest = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    albums: albums.map(a => ({
      sourceId: a.album.id,
      album: toPlain(Object.fromEntries(Object.entries(a.album).filter(([k]) => k !== 'id'))),
      sharing: a.sharing ? toPlain(a.sharing) : null,
      pages: a.pages.map(p => ({ sourceId: p.id, ...toPlain(Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'id'))) })),
    })),
    photos: [...files.values()],
    missing,
  }
  const json = new ZipDeflate(MANIFEST, { level: 6 })
  zip.add(json)
  json.push(strToU8(JSON.stringify(manifest, null, 1)), true)
  zip.end()
  if (zipError) throw zipError

  const blob = new Blob(chunks, { type: 'application/zip' })
  return { blob, manifest, report: summarise(manifest) }
}

function summarise(manifest) {
  const photos = manifest.photos
  const bytes = photos.reduce((n, p) => n + p.bytes, 0)
  const edges = photos.map(p => Math.max(p.width || 0, p.height || 0)).filter(Boolean)
  return {
    albums: manifest.albums.length,
    pages: manifest.albums.reduce((n, a) => n + a.pages.length, 0),
    photos: photos.length,
    uses: photos.reduce((n, p) => n + p.urls.length, 0),
    bytes,
    largestEdge: edges.length ? Math.max(...edges) : 0,
    smallestEdge: edges.length ? Math.min(...edges) : 0,
    notOpened: photos.filter(p => !p.opened).length,
    missing: manifest.missing.length,
  }
}

/**
 * Reads a zip back and checks it: the JSON parses, every photo it lists is
 * there with the same SHA-256 (so the bytes are exactly what was opened),
 * and nothing else is in the zip. Returns { ok, problems, manifest, entries }.
 */
// What a file that isn't a readable zip seems to be, from its first bytes.
export function describeNotZip(bytes, name = '') {
  const size = bytes.length
  const sizeText = size >= 1e6 ? `${(size / 1e6).toFixed(1)} MB` : size >= 1e3 ? `${Math.round(size / 1e3)} KB` : `${size} bytes`
  const who = name ? `“${name}” (${sizeText})` : `The file (${sizeText})`
  if (!size) return `${name ? `“${name}”` : 'This file'} is empty (0 bytes). Your phone may be showing an old copy: rename the file or download it again, then pick it.`
  const head = bytes.subarray(0, 512)
  const text = String.fromCharCode(...head.subarray(0, 64)).trimStart().toLowerCase()
  const starts = (...b) => b.every((x, i) => head[i] === x)
  if (starts(0x50, 0x4b)) return `${who} is a zip, but it's cut short or damaged. The download may not have finished; download it again.`
  if (text.startsWith('<!doctype html') || text.startsWith('<html') || text.startsWith('<')) return `${who} is a web page, not the zip. The browser saved the download page instead of the file; download it again, or use "Download" rather than opening it.`
  if (starts(0xff, 0xd8) || starts(0x89, 0x50, 0x4e, 0x47)) return `${who} is a picture, not a zip.`
  if (starts(0x25, 0x50, 0x44, 0x46)) return `${who} is a PDF, not a zip.`
  if (text.startsWith('{')) return `${who} is a text file, not a zip. Pick the .zip itself.`
  return `${who} isn't a zip file. Pick the .zip a backup made.`
}

export async function readExport(zipBytes, name = '') {
  const problems = []
  const bytes = zipBytes instanceof Uint8Array ? zipBytes : new Uint8Array(zipBytes)
  let entries
  try {
    entries = unzipSync(bytes)
  } catch {
    return { ok: false, problems: [describeNotZip(bytes, name)], manifest: null, entries: {} }
  }
  let manifest = null
  try {
    manifest = JSON.parse(strFromU8(entries[MANIFEST]))
  } catch {
    return { ok: false, problems: ["This zip isn't a MemoryBook export."], manifest: null, entries }
  }
  if (manifest?.format !== FORMAT || !Array.isArray(manifest.albums) || !Array.isArray(manifest.photos)) {
    return { ok: false, problems: ["This zip isn't a MemoryBook export."], manifest: null, entries }
  }
  if (manifest.version > VERSION) problems.push('This export was made by a newer MemoryBook. Some things may not come back.')

  const listed = new Set()
  for (const p of manifest.photos) {
    listed.add(p.file)
    const bytes = entries[p.file]
    if (!bytes) { problems.push(`${p.file} is missing from the zip.`); continue }
    if (bytes.length !== p.bytes || (await sha256Hex(bytes)) !== p.sha256) problems.push(`${p.file} doesn't match what was saved.`)
  }
  const extra = Object.keys(entries).filter(n => n !== MANIFEST && !n.endsWith('/') && !listed.has(n))
  if (extra.length) problems.push(`${extra.length} file${extra.length === 1 ? '' : 's'} in the zip aren't part of the export.`)
  return { ok: problems.length === 0, problems, manifest, entries }
}

/**
 * The check run right after an export: reads the zip back and compares it
 * with what was meant to go in.
 */
export async function verifyExport(blob, manifest) {
  const read = await readExport(await blob.arrayBuffer())
  const problems = [...read.problems]
  if (read.manifest) {
    if (read.manifest.photos.length !== manifest.photos.length) problems.push('The number of photos in the zip is wrong.')
    if (read.manifest.albums.length !== manifest.albums.length) problems.push('The number of albums in the zip is wrong.')
    const pagesIn = m => m.albums.reduce((n, a) => n + a.pages.length, 0)
    if (pagesIn(read.manifest) !== pagesIn(manifest)) problems.push('The number of pages in the zip is wrong.')
    const used = new Set()
    for (const a of read.manifest.albums) {
      collectPhotoUrls(a.album, used)
      for (const p of a.pages) collectPhotoUrls(p, used)
    }
    const saved = new Set(read.manifest.photos.flatMap(p => p.urls))
    const lost = new Set(read.manifest.missing.map(m => m.url))
    const unaccounted = [...used].filter(u => !saved.has(u) && !lost.has(u)).length
    if (unaccounted) problems.push(`${unaccounted} photo${unaccounted === 1 ? ' is' : 's are'} used but not in the zip.`)
  }
  return { ok: problems.length === 0, problems }
}

export function exportFileName(title, date = new Date()) {
  const day = date.toISOString().slice(0, 10)
  const safe = String(title || 'album').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'album'
  return `MemoryBook - ${safe} - ${day}.zip`
}
