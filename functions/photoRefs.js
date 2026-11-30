// Which Cloudinary photos the albums use. Shared by the scan and the delete,
// and kept free of Firebase so it can be tested on its own.

// The public id of a Cloudinary delivery address, or null for any other
// address. https://res.cloudinary.com/<cloud>/image/upload/[<transformations>/][v<version>/]<public id>.<ext>
export function publicIdFromUrl(url) {
  let u
  try { u = new URL(url) } catch { return null }
  if (u.hostname !== 'res.cloudinary.com') return null
  const parts = u.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  const at = parts.indexOf('upload')
  if (at < 0) return null
  let rest = parts.slice(at + 1)
  const v = rest.findIndex(s => /^v\d+$/.test(s))
  if (v >= 0) rest = rest.slice(v + 1)
  else while (rest.length > 1 && /^[a-z]{1,3}_[^/]*$/.test(rest[0].split(',')[0])) rest = rest.slice(1)
  if (!rest.length) return null
  const last = rest[rest.length - 1].replace(/\.[a-z0-9]{2,5}$/i, '')
  return [...rest.slice(0, -1), last].join('/')
}

const URL_KEYS = new Set(['imageUrl', 'coverUrl'])
const PATH_KEYS = new Set(['storagePath', 'coverPath'])
const PAPER_KEYS = new Set(['background', 'paper'])

// Adds every photo an album doc or a page refers to: its addresses, the
// public ids in them, and saved storage paths. Over-counting only keeps a
// photo, so anything that looks like a reference counts.
export function addRefs(value, refs) {
  if (Array.isArray(value)) { value.forEach(v => addRefs(v, refs)); return refs }
  if (!value || typeof value !== 'object') return refs
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === 'string') {
      if (URL_KEYS.has(k) || (PAPER_KEYS.has(k) && v.startsWith('img:'))) {
        const url = URL_KEYS.has(k) ? v : v.slice(4)
        refs.urls.add(url)
        const id = publicIdFromUrl(url)
        if (id) refs.ids.add(id)
      } else if (PATH_KEYS.has(k) && v) {
        refs.ids.add(v)
      } else if (v.includes('res.cloudinary.com')) {
        // An address in some other field: keep the photo to be safe.
        const id = publicIdFromUrl(v)
        if (id) refs.ids.add(id)
      }
    } else if (v && typeof v === 'object') {
      addRefs(v, refs)
    }
  }
  return refs
}

export const newRefs = () => ({ urls: new Set(), ids: new Set() })

export const isUsed = (resource, refs) =>
  refs.ids.has(resource.public_id) || refs.urls.has(resource.secure_url)

// Photos uploaded in the last day are never offered: they may be on a page
// that's being edited and not saved yet.
export const GRACE_MS = 24 * 60 * 60 * 1000

// MemoryBook uploads go to memorybook/<albumId>/ since the duplicate check.
// Older ones were uploaded with no folder. Anything in another folder isn't
// MemoryBook's and is never touched.
// Accounts with Cloudinary's newer "dynamic folders" also say the folder
// separately, as asset_folder.
export function groupOf(publicId, assetFolder = '') {
  const folder = assetFolder || ''
  if (publicId.startsWith('memorybook/') || folder === 'memorybook' || folder.startsWith('memorybook/')) return 'memorybook'
  if (!publicId.includes('/') && !folder) return 'root'
  return null
}
