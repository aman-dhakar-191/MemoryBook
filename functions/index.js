// Admin center back end. Two callable functions, both only for accounts
// listed in the Firestore collection `admins` (a document whose id is the
// account's uid). Nobody can write that collection from the app.
//
//   cleanupScan   lists the photos in Cloudinary that no album uses
//   cleanupDelete deletes the ones the admin picked, after checking each
//                 one again: still in Cloudinary, still unused, in
//                 MemoryBook's folder or the top level, over a day old
//
// Cloudinary only lists and deletes with the account's API secret, which is
// why this runs here and not in the app. Set it with:
//   firebase functions:secrets:set CLOUDINARY_API_KEY
//   firebase functions:secrets:set CLOUDINARY_API_SECRET

import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { onCall, HttpsError } from 'firebase-functions/v2/https'
import { defineSecret, defineString } from 'firebase-functions/params'
import { addRefs, newRefs, isUsed, groupOf, GRACE_MS } from './photoRefs.js'

initializeApp()
const db = getFirestore()

const CLOUD_NAME = defineString('CLOUDINARY_CLOUD_NAME', { description: 'Your Cloudinary cloud name (the same as VITE_CLOUDINARY_CLOUD_NAME)' })
const API_KEY = defineSecret('CLOUDINARY_API_KEY')
const API_SECRET = defineSecret('CLOUDINARY_API_SECRET')
const opts = { secrets: [API_KEY, API_SECRET], timeoutSeconds: 300, memory: '512MiB', maxInstances: 1 }

async function requireAdmin(request) {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.')
  const snap = await db.doc(`admins/${uid}`).get()
  if (!snap.exists) throw new HttpsError('permission-denied', 'This account is not an admin.')
}

function cloudinary(path, { method = 'GET', params } = {}) {
  const url = new URL(`https://api.cloudinary.com/v1_1/${CLOUD_NAME.value()}/${path}`)
  for (const [k, v] of params || []) url.searchParams.append(k, v)
  const auth = Buffer.from(`${API_KEY.value()}:${API_SECRET.value()}`).toString('base64')
  return fetch(url, { method, headers: { Authorization: `Basic ${auth}` } }).then(async res => {
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new HttpsError('unavailable', `Cloudinary said: ${body?.error?.message || res.status}`)
    return body
  })
}

async function listAllPhotos() {
  const all = []
  let cursor
  do {
    const params = [['max_results', '500']]
    if (cursor) params.push(['next_cursor', cursor])
    const page = await cloudinary('resources/image/upload', { params })
    all.push(...(page.resources || []))
    cursor = page.next_cursor
  } while (cursor && all.length < 50000)
  return all
}

// Every photo any album uses, read fresh from the database.
async function photosInUse() {
  const refs = newRefs()
  const [albums, pages] = await Promise.all([db.collection('albums').get(), db.collectionGroup('pages').get()])
  albums.forEach(d => addRefs(d.data(), refs))
  pages.forEach(d => addRefs(d.data(), refs))
  return { refs, albumIds: new Set(albums.docs.map(d => d.id)), albums: albums.size, pages: pages.size }
}

function thumbUrl(r) {
  const id = r.public_id.split('/').map(encodeURIComponent).join('/')
  return `https://res.cloudinary.com/${CLOUD_NAME.value()}/image/upload/c_fill,w_240,h_240,q_auto,f_auto/v${r.version}/${id}`
}

function albumOf(r) {
  const m = /^memorybook\/([^/]+)\//.exec(r.public_id) || /^memorybook\/([^/]+)/.exec(r.asset_folder || '')
  return m ? m[1] : null
}

export const cleanupScan = onCall(opts, async request => {
  await requireAdmin(request)
  const [photos, use] = await Promise.all([listAllPhotos(), photosInUse()])
  const now = Date.now()
  const unused = []
  let used = 0, recent = 0, otherFolders = 0, totalBytes = 0
  for (const r of photos) {
    totalBytes += r.bytes || 0
    const group = groupOf(r.public_id, r.asset_folder)
    if (!group) { otherFolders++; continue }
    if (isUsed(r, use.refs)) { used++; continue }
    if (now - Date.parse(r.created_at) < GRACE_MS) { recent++; continue }
    const album = albumOf(r)
    unused.push({
      id: r.public_id, group, bytes: r.bytes || 0, width: r.width || 0, height: r.height || 0,
      createdAt: r.created_at, thumb: thumbUrl(r), album, albumGone: album ? !use.albumIds.has(album) : null,
    })
  }
  unused.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  return {
    total: photos.length, totalBytes, used, recent, otherFolders,
    albums: use.albums, pages: use.pages, unused,
  }
})

// Forgets deleted photos in the albums' "uploaded" lists too, so the editor's
// "not on any page" list doesn't show photos that are gone. Those lists began
// with the memorybook/<albumId>/ folders, so older photos have no entry.
async function forgetRecords(resources) {
  const byAlbum = new Map()
  for (const r of resources) {
    const album = albumOf(r)
    if (album) byAlbum.set(album, [...(byAlbum.get(album) || []), r.public_id])
  }
  let removed = 0
  for (const [album, ids] of byAlbum) {
    for (let i = 0; i < ids.length; i += 30) {
      const snap = await db.collection(`albums/${album}/photos`).where('path', 'in', ids.slice(i, i + 30)).get()
      if (snap.empty) continue
      const batch = db.batch()
      snap.docs.forEach(d => { batch.delete(d.ref); removed++ })
      await batch.commit()
    }
  }
  return removed
}

export const cleanupDelete = onCall(opts, async request => {
  await requireAdmin(request)
  const ids = request.data?.ids
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every(id => typeof id === 'string' && id.length < 300)) {
    throw new HttpsError('invalid-argument', 'Send 1 to 500 photo ids.')
  }
  const use = await photosInUse()
  const now = Date.now()
  const toDelete = []
  const skipped = []
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100)
    const found = await cloudinary('resources/image/upload', { params: chunk.map(id => ['public_ids[]', id]).concat([['max_results', '100']]) })
    const byId = new Map((found.resources || []).map(r => [r.public_id, r]))
    for (const id of chunk) {
      const r = byId.get(id)
      if (!r) skipped.push({ id, why: 'not in the cloud' })
      else if (!groupOf(r.public_id, r.asset_folder)) skipped.push({ id, why: 'not a MemoryBook photo' })
      else if (isUsed(r, use.refs)) skipped.push({ id, why: 'an album uses it now' })
      else if (now - Date.parse(r.created_at) < GRACE_MS) skipped.push({ id, why: 'uploaded in the last day' })
      else toDelete.push(r)
    }
  }
  const deleted = []
  for (let i = 0; i < toDelete.length; i += 100) {
    const chunk = toDelete.slice(i, i + 100)
    const res = await cloudinary('resources/image/upload', { method: 'DELETE', params: chunk.map(r => ['public_ids[]', r.public_id]) })
    for (const r of chunk) {
      const state = res.deleted?.[r.public_id]
      if (state === 'deleted') deleted.push(r)
      else skipped.push({ id: r.public_id, why: state || 'not deleted' })
    }
  }
  const forgotten = deleted.length ? await forgetRecords(deleted) : 0
  return { deleted: deleted.length, skipped, forgotten }
})
