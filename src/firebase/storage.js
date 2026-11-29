import { findUploadedPhoto, rememberUploadedPhoto } from './firestore'

export function uploadPhoto(file, onProgress, folder) {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET

  return new Promise((resolve, reject) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('upload_preset', uploadPreset)
    if (folder) formData.append('folder', folder)

    const xhr = new XMLHttpRequest()
    const timeoutId = setTimeout(() => xhr.abort(), 60000)
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`)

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
      } else if (xhr.status === 413) {
        reject(new Error('File too large'))
      } else {
        reject(new Error(`Upload failed (HTTP ${xhr.status})`))
      }
    }

    xhr.onerror = () => { clearTimeout(timeoutId); reject(new Error('Network error during upload')) }
    xhr.onabort = () => { clearTimeout(timeoutId); reject(new Error('Upload cancelled')) }
    xhr.ontimeout = () => { clearTimeout(timeoutId); reject(new Error('Upload timed out — connection too slow')) }
    xhr.send(formData)
  })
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

// Upload a photo to an album, unless the very same file was uploaded to it
// before; then the earlier copy is reused. `prepare` can shrink the file first:
// the fingerprint is taken from the original, so a re-pick still matches.
export async function uploadPhotoOnce(file, albumId, { onProgress, prepare } = {}) {
  const hash = await fileFingerprint(file)
  if (hash) {
    const known = await findUploadedPhoto(albumId, hash)
    if (known?.url) return { url: known.url, path: known.path || '', reused: true }
  }
  const toSend = prepare ? await prepare(file) : file
  const res = await uploadPhoto(toSend, onProgress, `memorybook/${albumId}`)
  if (hash) rememberUploadedPhoto(albumId, hash, res).catch(() => {})
  return res
}
