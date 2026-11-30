// Clean up unused photos. Run by .github/workflows/cleanup-photos.yml.
//
//   node cleanup.mjs refresh-list   lists all of Cloudinary and brings the
//                                   app's `unusedPhotos` list up to date:
//                                   adds unused photos the app can't see by
//                                   itself (older uploads, deleted albums) and
//                                   drops ones now used or gone. Run by hand.
//   node cleanup.mjs delete-picked  deletes the photos picked in the Admin
//                                   center (cleanup/request), after checking
//                                   each one again
//
// Nothing about a photo (its id or address) is printed: this repository and
// its Actions logs are public. Logs and the run summary show counts only.
//
// Environment (GitHub Actions secrets):
//   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
//   FIREBASE_PROJECT_ID
//   FIREBASE_ADMIN_SERVICE_ACCOUNT   service account key (JSON) that can read
//                                    and write Firestore

import { appendFileSync } from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { addRefs, newRefs, albumOf, classify, keepReason, looseId, isUsed } from './photoRefs.js'

const env = name => {
  const v = (process.env[name] || '').trim()
  if (!v) fail(`The secret ${name} isn't set. See docs/admin-center.md.`)
  return v
}

function fail(message) {
  console.error(`::error::${message}`)
  summary(`### Stopped\n\n${message}\n`)
  process.exit(1)
}

function summary(md) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n')
  else console.log(md)
}

const mb = n => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${(n / 1e6).toFixed(1)} MB`)

// ── Cloudinary ──────────────────────────────────────────────────────────────
let cloud
async function cloudinary(path, { method = 'GET', params = [] } = {}) {
  const url = new URL(`https://api.cloudinary.com/v1_1/${cloud.name}/${path}`)
  for (const [k, v] of params) url.searchParams.append(k, v)
  const auth = Buffer.from(`${cloud.key}:${cloud.secret}`).toString('base64')
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { method, headers: { Authorization: `Basic ${auth}` } })
    const body = await res.json().catch(() => ({}))
    if (res.ok) return body
    if (res.status === 401) fail('Cloudinary turned the API key down. Check CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.')
    if (attempt >= 3 || res.status < 500) fail(`Cloudinary said: ${body?.error?.message || res.status}`)
    await new Promise(r => setTimeout(r, 2000 * attempt))
  }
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
  } while (cursor && all.length < 100000)
  return all
}

// ── Firestore ───────────────────────────────────────────────────────────────
let db
async function photosInUse() {
  const refs = newRefs()
  const [albums, pages] = await Promise.all([db.collection('albums').get(), db.collectionGroup('pages').get()])
  albums.forEach(d => addRefs(d.data(), refs))
  pages.forEach(d => addRefs(d.data(), refs))
  return { refs, albumIds: new Set(albums.docs.map(d => d.id)), albums: albums.size, pages: pages.size }
}

// Takes deleted photos off their album's "uploaded" list, so the editor's
// "not on any page" list stays right.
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

// ── Steps ───────────────────────────────────────────────────────────────────
// The full listing, run by hand when wanted. Every unused MemoryBook photo the
// app can't see by itself goes into `unusedPhotos`: older uploads outside any
// folder, photos of albums that no longer exist, and photos missing from their
// album's upload list. Entries for photos that an album now uses, or that are
// no longer in the cloud, are dropped. Between runs the app keeps the list
// itself: deleting an album adds its photos.
async function refreshList() {
  const [photos, use, records, loose] = await Promise.all([
    listAllPhotos(), photosInUse(), db.collectionGroup('photos').get(), db.collection('unusedPhotos').get(),
  ])
  const recorded = new Set()
  records.forEach(d => {
    const album = d.ref.parent.parent?.id
    if (album && use.albumIds.has(album) && d.get('path')) recorded.add(d.get('path'))
  })
  const known = new Set(loose.docs.map(d => d.id))
  const c = classify(photos, use)
  const shownByAlbum = c.unused.filter(u => recorded.has(u.id))
  const add = c.unused.filter(u => !recorded.has(u.id) && !known.has(looseId(u.id)))
  const byId = new Map(photos.map(r => [r.public_id, r]))
  for (let i = 0; i < add.length; i += 400) {
    const batch = db.batch()
    for (const u of add.slice(i, i + 400)) {
      batch.set(db.doc(`unusedPhotos/${looseId(u.id)}`), {
        url: byId.get(u.id).secure_url, path: u.id, fromAlbum: u.album || '', albumTitle: '',
        createdBy: 'refresh-list', createdAt: FieldValue.serverTimestamp(),
        bytes: u.bytes, width: u.w, height: u.h, uploadedAt: u.at,
      })
    }
    await batch.commit()
  }
  const inCloud = new Set(photos.map(r => r.public_id))
  const stale = loose.docs.filter(d => {
    const path = d.get('path') || ''
    const r = byId.get(path)
    return !inCloud.has(path) || (r && isUsed(r, use.refs))
  })
  for (let i = 0; i < stale.length; i += 400) {
    const batch = db.batch()
    stale.slice(i, i + 400).forEach(d => batch.delete(d.ref))
    await batch.commit()
  }
  await db.doc('cleanup/state').set({
    scannedAt: FieldValue.serverTimestamp(),
    scan: { total: c.total, totalBytes: c.totalBytes, used: c.used, unused: c.unused.length, recent: c.recent, otherFolders: c.otherFolders, added: add.length, dropped: stale.length },
  }, { merge: true })
  const sum = list => mb(list.reduce((n, u) => n + u.bytes, 0))
  const group = g => add.filter(u => u.group === g)
  console.log(`Listed ${c.total} photos: ${c.used} used, ${c.unused.length} unused, ${add.length} added to the app's list.`)
  summary([
    '### List refreshed', '',
    '| | Photos | Size |', '|---|---:|---:|',
    `| In the cloud | ${c.total} | ${mb(c.totalBytes)} |`,
    `| Used by an album | ${c.used} | |`,
    `| Unused, already on their album's upload list | ${shownByAlbum.length} | ${sum(shownByAlbum)} |`,
    `| Unused, added to the app's list (MemoryBook folder) | ${group('memorybook').length} | ${sum(group('memorybook'))} |`,
    `| Unused, added to the app's list (older, outside any folder) | ${group('root').length} | ${sum(group('root'))} |`,
    `| Uploaded in the last day (left out) | ${c.recent} | |`,
    `| In other folders (never touched) | ${c.otherFolders} | |`,
    `| Dropped from the app's list (now used, or gone) | ${stale.length} | |`,
    '', `Checked against ${use.albums} albums and ${use.pages} pages. Nothing was deleted.`,
    '', 'Next: open **Admin center > Clean up unused photos** in MemoryBook to review and pick.',
  ].join('\n'))
}

// Deletes the photos picked in the Admin center (cleanup/request), checking
// each one again first. Looks up only those photos, never the whole cloud.
async function deletePicked() {
  const reqRef = db.doc('cleanup/request')
  const snap = await reqRef.get()
  const ids = [...new Set((snap.exists ? snap.get('ids') : null) || [])].filter(id => typeof id === 'string' && id && id.length < 300)
  if (!ids.length) {
    summary('### Nothing to delete\n\nNo photos are picked. Pick some in **Admin center > Clean up unused photos** and press **Save for deletion**, then run this again.')
    console.log('Nothing picked.')
    return
  }
  const use = await photosInUse()
  const now = Date.now()
  const toDelete = []
  const alreadyGone = []
  const kept = {}
  const note = why => { kept[why] = (kept[why] || 0) + 1 }
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100)
    const found = await cloudinary('resources/image/upload', { params: [...chunk.map(id => ['public_ids[]', id]), ['max_results', '100']] })
    const byId = new Map((found.resources || []).map(r => [r.public_id, r]))
    for (const id of chunk) {
      const why = keepReason(byId.get(id), use.refs, now)
      if (!byId.get(id)) alreadyGone.push(id)
      if (why) note(why)
      else toDelete.push(byId.get(id))
    }
  }
  const deleted = []
  for (let i = 0; i < toDelete.length; i += 100) {
    const chunk = toDelete.slice(i, i + 100)
    const res = await cloudinary('resources/image/upload', { method: 'DELETE', params: chunk.map(r => ['public_ids[]', r.public_id]) })
    for (const r of chunk) {
      const state = res.deleted?.[r.public_id]
      if (state === 'deleted') deleted.push(r)
      else note(`Cloudinary said ${state || 'no'}`)
    }
  }
  // Photos that are gone from the cloud leave the app's lists too.
  const goneIds = [...deleted.map(r => r.public_id), ...alreadyGone]
  const forgotten = await forgetRecords(goneIds.map(id => ({ public_id: id })))
  const batch = db.batch()
  let looseRemoved = 0
  for (const id of new Set(goneIds)) {
    const ref = db.doc(`unusedPhotos/${looseId(id)}`)
    if ((await ref.get()).exists) { batch.delete(ref); looseRemoved++ }
  }
  if (looseRemoved) await batch.commit()
  const freed = deleted.reduce((n, r) => n + (r.bytes || 0), 0)
  await reqRef.set({ ids: [], at: FieldValue.serverTimestamp(), by: snap.get('by') || '' })
  await db.doc('cleanup/state').set({
    lastDelete: { at: FieldValue.serverTimestamp(), picked: ids.length, deleted: deleted.length, freedBytes: freed, kept },
  }, { merge: true })
  console.log(`Deleted ${deleted.length} of ${ids.length} picked photos.`)
  summary([
    '### Delete done', '',
    `Deleted **${deleted.length}** of ${ids.length} picked photos (${mb(freed)}).`,
    forgotten + looseRemoved ? `Took them off the app's lists (${forgotten + looseRemoved} entries).` : '',
    ...Object.entries(kept).map(([why, n]) => `- Kept ${n}: ${why}`),
  ].join('\n'))
}

// ── Main ────────────────────────────────────────────────────────────────────
const step = process.argv[2]
if (!['refresh-list', 'delete-picked'].includes(step)) fail('Say "refresh-list" or "delete-picked".')

cloud = { name: env('CLOUDINARY_CLOUD_NAME'), key: env('CLOUDINARY_API_KEY'), secret: env('CLOUDINARY_API_SECRET') }
let account
try { account = JSON.parse(env('FIREBASE_ADMIN_SERVICE_ACCOUNT')) } catch { fail('FIREBASE_ADMIN_SERVICE_ACCOUNT must be the whole service account key file (JSON).') }
initializeApp({ credential: cert(account), projectId: env('FIREBASE_PROJECT_ID') })
db = getFirestore()

try {
  await (step === 'refresh-list' ? refreshList : deletePicked)()
} catch (err) {
  if (err?.code === 7 || /PERMISSION_DENIED|insufficient permissions/i.test(err?.message || '')) {
    fail("The service account can't read the database. Add the secret FIREBASE_ADMIN_SERVICE_ACCOUNT with a key from Firebase console > Project settings > Service accounts > Generate new private key.")
  }
  fail(`Stopped: ${err?.message || err}`)
}
