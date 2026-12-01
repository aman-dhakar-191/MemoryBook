import { findUploadedPhoto, rememberUploadedPhoto } from './firestore'

export function uploadPhoto(file, onProgress, folder, kind = 'image') {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET

  return new Promise((resolve, reject) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('upload_preset', uploadPreset)
    if (folder) formData.append('folder', folder)

    const xhr = new XMLHttpRequest()
    const timeoutId = setTimeout(() => xhr.abort(), kind === 'video' ? 180000 : 60000)
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${cloudName}/${kind}/upload`)

    xhr.upload.onprogress = e => {
      if (e.lengthComputable) onProgress?.((e.loaded / e.total) * 100)
    }

    xhr.onload = () => {
      clearTimeout(timeoutId)
      if (xhr.status === 200) {
        try {
          const data = JSON.parse(xhr.responseText)
          resolve({ url: data.secure_url, path: data.public_id })
        } catch {
          reject(new Error('Invalid response from server'))
        }
      } else {
        // Cloudinary says why in its reply, e.g. "File size too large".
        let why = ''
        try { why = JSON.parse(xhr.responseText)?.error?.message || '' } catch { /* not JSON */ }
        const err = new Error(why || (xhr.status === 413 ? 'File too large' : `Upload failed (HTTP ${xhr.status})`))
        err.status = xhr.status
        reject(err)
      }
    }

    xhr.onerror = () => { clearTimeout(timeoutId); reject(new Error('Network error during upload')) }
    xhr.onabort = () => { clearTimeout(timeoutId); reject(new Error('Upload cancelled')) }
    xhr.ontimeout = () => { clearTimeout(timeoutId); reject(new Error('Upload timed out — connection too slow')) }
    xhr.send(formData)
  })
}

// A song for an album's soundtrack. Cloudinary keeps sound as a "video", so
// the photo cleanup (which only looks at pictures) never touches it.
export function uploadAudio(file, albumId, onProgress) {
  return uploadPhoto(file, onProgress, `memorybook-music/${albumId}`, 'video')
}

// Delete a previously uploaded photo using the token returned at upload time.
// No API secret needed — Cloudinary's delete_by_token is designed for client-side use.
export async function deletePhoto(token) {
  if (!token) return
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const resp = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/delete_by_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  if (!resp.ok) throw new Error(`Delete failed (HTTP ${resp.status})`)
}

// SHA-256 of the file's bytes, as hex. Null if the browser can't do it.
export async function fileFingerprint(file) {
  try {
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return null
  }
}

// Big photos are made smaller before upload: 2560 px on the long side is far
// more than a page needs, and the upload preset refuses very big files. Photos
// the browser can open (HEIC too, on iPhones) are redrawn; PNG and WebP keep
// their transparency as WebP, the rest become JPEG. A photo the browser can't
// open, or an animated GIF, is sent as it is.
const MAX_EDGE = 2560
const MAX_BYTES = 4 * 1024 * 1024
export async function shrinkPhoto(file) {
  if (file.type === 'image/gif') return file
  const plain = /^image\/(jpeg|png|webp)$/.test(file.type)
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const k = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height))
    if (k === 1 && plain && file.size <= MAX_BYTES) { bmp.close?.(); return file }
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k))
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close?.()
    const alpha = /^image\/(png|webp)$/.test(file.type)
    const blob = await new Promise(r => c.toBlob(r, alpha ? 'image/webp' : 'image/jpeg', 0.9))
    if (!blob || (plain && blob.size >= file.size && k === 1)) return file
    const ext = blob.type === 'image/webp' ? '.webp' : blob.type === 'image/png' ? '.png' : '.jpg'
    return new File([blob], (file.name || 'photo').replace(/\.\w+$/, '') + ext, { type: blob.type })
  } catch {
    return file
  }
}

// Upload a photo to an album, unless the very same file was uploaded to it
// before; then the earlier copy is reused. `prepare` can shrink the file first:
// the fingerprint is taken from the original, so a re-pick still matches.
export async function uploadPhotoOnce(file, albumId, { onProgress, prepare = shrinkPhoto } = {}) {
  const hash = await fileFingerprint(file)
  if (hash) {
    const known = await findUploadedPhoto(albumId, hash)
    if (known?.url) return { url: known.url, path: known.path || '', reused: true }
  }
  const toSend = prepare ? await prepare(file) : file
  const res = await uploadPhoto(toSend, onProgress, `memorybook/${albumId}`)
  // Recorded before returning, so the "not used yet" list sees it at once
  // (an import relies on that). A failed record doesn't fail the upload.
  if (hash) await rememberUploadedPhoto(albumId, hash, res).catch(() => {})
  return res
}
