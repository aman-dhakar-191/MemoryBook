import {
  collection, addDoc, updateDoc, deleteDoc, setDoc, writeBatch,
  doc, getDoc, getDocs, onSnapshot, orderBy, query, where, serverTimestamp,
  arrayUnion, arrayRemove,
} from 'firebase/firestore'
import { db, auth } from './config'
import { currentUid } from './auth'
import { publicIdFromUrl } from '../../scripts/cleanup/photoRefs.js'

function tsMillis(t) {
  return t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : 0
}
const newestFirst = (a, b) => tsMillis(b.createdAt) - tsMillis(a.createdAt)
const asList = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }))

// The signed-in person's email, lowercased, when Google has verified it.
export function myEmail() {
  const u = auth.currentUser
  return u?.email && u.emailVerified ? u.email.toLowerCase() : null
}
export const normalEmail = e => (e || '').trim().toLowerCase()
export const looksLikeEmail = e => /^[^@/\s]+@[^@/\s]+\.[^@/\s]+$/.test(e)

export async function getAlbum(albumId) {
  const snap = await getDoc(doc(db, 'albums', albumId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

// Every album, with no filter. This only works while the database is open (before
// the security rules are published); after that it's refused, and callers fall
// back to the signed-in lists below.
// Whether this account may open the Admin center: an admins/{uid} document
// exists. Any error (signed out, rules not published yet) means no.
export async function isAdmin(uid) {
  if (!uid) return false
  try { return (await getDoc(doc(db, 'admins', uid))).exists() } catch { return false }
}

export async function getAlbums() {
  const snap = await getDocs(query(collection(db, 'albums'), orderBy('createdAt', 'desc')))
  return asList(snap)
}

// Albums I own, and albums someone shared with me.
export async function getMyAlbums(uid) {
  const email = myEmail()
  const [owned, byMember, byEmail] = await Promise.all([
    getDocs(query(collection(db, 'albums'), where('ownerId', '==', uid))),
    getDocs(query(collection(db, 'albums'), where('memberIds', 'array-contains', uid))),
    // Before the email-sharing rules are published this query is refused; the
    // rest of the shelf still loads.
    email ? getDocs(query(collection(db, 'albums'), where('sharedEmails', 'array-contains', email))).catch(() => null) : null,
  ])
  const shared = new Map()
  for (const a of [...asList(byMember), ...(byEmail ? asList(byEmail) : [])]) {
    if (a.ownerId !== uid) shared.set(a.id, a)
  }
  return { owned: asList(owned).sort(newestFirst), shared: [...shared.values()].sort(newestFirst) }
}

// Albums made before login existed have no owner. Null when the list can't be
// read (rules already published), so the caller can tell "none" from "can't see".
export async function getUnclaimedAlbums() {
  try {
    return (await getAlbums()).filter(a => !a.ownerId)
  } catch {
    return null
  }
}

export async function claimAlbums(ids, uid) {
  const b = writeBatch(db)
  ids.forEach(id => b.update(doc(db, 'albums', id), { ownerId: uid, memberIds: [], linkView: false }))
  await b.commit()
}

export async function createAlbum(title) {
  const ownerId = currentUid()
  const data = { title, coverUrl: null, ownerId, memberIds: [], linkView: false }
  const ref = await addDoc(collection(db, 'albums'), { ...data, createdAt: serverTimestamp() })
  return { id: ref.id, ...data, createdAt: new Date() }
}

// What I can do with an album:
//   owner, editor, contributor, viewer  - from ownership or an invite
//   link                                - anyone-with-the-link viewing
//   legacy                              - an album with no owner yet (made before login)
export async function getMyRole(album, uid) {
  if (!album.ownerId) return 'legacy'
  if (uid && album.ownerId === uid) return 'owner'
  const email = uid ? myEmail() : null
  if (email && (album.sharedEmails || []).includes(email)) {
    try {
      const a = await getDoc(doc(db, 'albums', album.id, 'access', email))
      if (a.exists()) return a.data().role
    } catch { /* fall through */ }
  }
  if (uid && (album.memberIds || []).includes(uid)) {
    try {
      const m = await getDoc(doc(db, 'albums', album.id, 'members', uid))
      if (m.exists()) return m.data().role
    } catch { /* fall through */ }
  }
  return album.linkView ? 'link' : null
}

export const canEditAll = role => role === 'owner' || role === 'editor' || role === 'legacy'
export const canAddPages = role => canEditAll(role) || role === 'contributor'
export const canEditPage = (role, page, uid) =>
  canEditAll(role) || (role === 'contributor' && !!uid && page?.createdBy === uid)

// ---- Sharing (owner only) -------------------------------------------------

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  return Array.from(bytes, b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('')
}

export function setLinkView(albumId, on) {
  return updateDoc(doc(db, 'albums', albumId), { linkView: !!on })
}

export async function getInvites(albumId) {
  return asList(await getDocs(collection(db, 'albums', albumId, 'invites')))
}

export async function createInvite(albumId, role) {
  const code = randomCode()
  await setDoc(doc(db, 'albums', albumId, 'invites', code), { role, createdAt: serverTimestamp() })
  return { id: code, role }
}

export function deleteInvite(albumId, code) {
  return deleteDoc(doc(db, 'albums', albumId, 'invites', code))
}

export async function getMembers(albumId) {
  return asList(await getDocs(collection(db, 'albums', albumId, 'members')))
}

export function setMemberRole(albumId, uid, role) {
  return updateDoc(doc(db, 'albums', albumId, 'members', uid), { role })
}

export async function removeMember(albumId, uid) {
  const b = writeBatch(db)
  b.delete(doc(db, 'albums', albumId, 'members', uid))
  b.update(doc(db, 'albums', albumId), { memberIds: arrayRemove(uid) })
  await b.commit()
}

// ---- Joining and leaving -------------------------------------------------

export async function joinAlbum(albumId, code, role, user) {
  const b = writeBatch(db)
  b.set(doc(db, 'albums', albumId, 'members', user.uid), {
    role, code,
    name: user.displayName || user.email?.split('@')[0] || 'Someone',
    photo: user.photoURL || null,
    joinedAt: serverTimestamp(),
  })
  b.update(doc(db, 'albums', albumId), { memberIds: arrayUnion(user.uid) })
  await b.commit()
}

// Who an album is shared with, by email (owner only).
export async function getShares(albumId) {
  return asList(await getDocs(collection(db, 'albums', albumId, 'access')))
}

export async function shareWithEmail(albumId, email, role) {
  const e = normalEmail(email)
  const b = writeBatch(db)
  b.set(doc(db, 'albums', albumId, 'access', e), { role, addedAt: serverTimestamp() })
  b.update(doc(db, 'albums', albumId), { sharedEmails: arrayUnion(e) })
  await b.commit()
  return { id: e, role }
}

export function setShareRole(albumId, email, role) {
  return updateDoc(doc(db, 'albums', albumId, 'access', email), { role })
}

export async function unshareEmail(albumId, email) {
  const b = writeBatch(db)
  b.delete(doc(db, 'albums', albumId, 'access', email))
  b.update(doc(db, 'albums', albumId), { sharedEmails: arrayRemove(email) })
  await b.commit()
}

// Leave an album someone shared with me, by email or from an old invite.
export async function leaveAlbum(album, uid) {
  const email = myEmail()
  if (email && (album.sharedEmails || []).includes(email)) await unshareEmail(album.id, email)
  if ((album.memberIds || []).includes(uid)) await removeMember(album.id, uid)
}

export async function updateAlbum(id, data) {
  return updateDoc(doc(db, 'albums', id), data)
}

export async function deleteAlbumWithPages(albumId) {
  // Its photos stay in the cloud, so put them on the Admin center's list first.
  await rememberLoosePhotos(albumId).catch(() => {})
  const subs = ['pages', 'members', 'invites', 'photos']
  for (const sub of subs) {
    try {
      const snap = await getDocs(collection(db, 'albums', albumId, sub))
      await Promise.all(snap.docs.map(d => deleteDoc(d.ref)))
    } catch (err) {
      if (sub === 'pages') throw err
    }
  }
  await deleteDoc(doc(db, 'albums', albumId))
}

export async function getPages(albumId) {
  const snap = await getDocs(
    query(collection(db, 'albums', albumId, 'pages'), orderBy('order', 'asc'))
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

// Real-time subscription — returns unsubscribe fn
export function subscribePages(albumId, onUpdate, onError) {
  const q = query(collection(db, 'albums', albumId, 'pages'), orderBy('order', 'asc'))
  return onSnapshot(q, snap => onUpdate(snap.docs.map(d => ({ id: d.id, ...d.data() }))), err => onError?.(err))
}

export async function addPage(albumId, order, background = '#fffdf8') {
  const createdBy = currentUid()
  const ref = await addDoc(collection(db, 'albums', albumId, 'pages'), {
    order, elements: [], background, createdBy, createdAt: serverTimestamp(),
  })
  return { id: ref.id, order, elements: [], background, createdBy }
}

// Save a new page order: `pages` is the full list in the order wanted.
// Only pages whose position changed are written.
export async function reorderPages(albumId, pages) {
  const b = writeBatch(db)
  let n = 0
  pages.forEach((p, i) => {
    if (p.order !== i) { b.update(doc(db, 'albums', albumId, 'pages', p.id), { order: i }); n++ }
  })
  if (n) await b.commit()
}

// Copy a page and put the copy right after it.
export async function duplicatePage(albumId, pages, index, makeId) {
  const src = pages[index]
  const elements = (src.elements || []).map(e => ({ ...e, id: makeId() }))
  const copy = await addPageWithContent(albumId, index + 1, { elements, background: src.background || '#fffdf8' })
  const next = [...pages.slice(0, index + 1), copy, ...pages.slice(index + 1)]
  await reorderPages(albumId, next.map((p, i) => (p.id === copy.id ? { ...p, order: i } : p)))
  return next
}

export async function updatePage(albumId, pageId, data) {
  return updateDoc(doc(db, 'albums', albumId, 'pages', pageId), {
    ...data, updatedAt: serverTimestamp(),
  })
}

export async function deletePage(albumId, pageId) {
  return deleteDoc(doc(db, 'albums', albumId, 'pages', pageId))
}

// Add a page that already has content (used by auto-arrange).
export async function addPageWithContent(albumId, order, { elements = [], background = '#fffdf8' } = {}) {
  const createdBy = currentUid()
  const ref = await addDoc(collection(db, 'albums', albumId, 'pages'), {
    order, elements, background, createdBy, createdAt: serverTimestamp(),
  })
  return { id: ref.id, order, elements, background, createdBy }
}

// Photos already uploaded to an album, keyed by a fingerprint of the file, so
// picking the same photo again reuses the stored copy instead of uploading it twice.
// A page restored from an export. Its saved fields are kept as they were;
// who made it and when are set fresh, as for any new page.
export async function addImportedPage(albumId, data) {
  const { id, createdBy, createdAt, updatedAt, ...rest } = data || {}
  const createdByMe = currentUid()
  const ref = await addDoc(collection(db, 'albums', albumId, 'pages'), {
    ...rest, createdBy: createdByMe, createdAt: serverTimestamp(),
  })
  return ref.id
}

export async function findUploadedPhoto(albumId, hash) {
  try {
    const snap = await getDoc(doc(db, 'albums', albumId, 'photos', hash))
    return snap.exists() ? snap.data() : null
  } catch {
    return null
  }
}

export async function rememberUploadedPhoto(albumId, hash, { url, path }) {
  await setDoc(doc(db, 'albums', albumId, 'photos', hash), {
    url, path: path || '', createdBy: currentUid() || '', createdAt: serverTimestamp(),
  })
}

// Every photo uploaded to the album since the fingerprint list began, newest first.
export async function listUploadedPhotos(albumId) {
  try {
    const snap = await getDocs(collection(db, 'albums', albumId, 'photos'))
    return asList(snap).sort(newestFirst)
  } catch {
    return []
  }
}

// ── Photos that belong to no album (Admin center cleanup) ───────────────────
// A Cloudinary public id can't be a document id as is, because of its "/".
export const looseId = path => path.replace(/\//g, '~')

// Before an album is deleted, its photos go on the `unusedPhotos` list, so the
// Admin center can offer them without listing the whole cloud. Only the
// owner can do this; anyone else's delete just skips it.
async function rememberLoosePhotos(albumId) {
  const albumSnap = await getDoc(doc(db, 'albums', albumId))
  if (!albumSnap.exists() || albumSnap.data().ownerId !== currentUid()) return
  const album = albumSnap.data()
  const [pages, records] = await Promise.all([getPages(albumId), listUploadedPhotos(albumId)])
  const found = new Map() // path -> url
  for (const r of records) {
    const path = r.path || publicIdFromUrl(r.url || '')
    if (path && r.url) found.set(path, r.url)
  }
  const urls = new Set()
  const collect = v => {
    if (Array.isArray(v)) return v.forEach(collect)
    if (!v || typeof v !== 'object') return
    for (const [k, x] of Object.entries(v)) {
      if (typeof x === 'string') {
        if ((k === 'imageUrl' || k === 'coverUrl') && x) urls.add(x)
        else if ((k === 'background' || k === 'paper') && x.startsWith('img:')) urls.add(x.slice(4))
      } else collect(x)
    }
  }
  collect(album)
  pages.forEach(collect)
  for (const url of urls) {
    const path = publicIdFromUrl(url)
    if (path && !found.has(path)) found.set(path, url)
  }
  const uid = currentUid()
  await Promise.all([...found].map(([path, url]) => setDoc(doc(db, 'unusedPhotos', looseId(path)), {
    url, path, fromAlbum: albumId, albumTitle: String(album.title || '').slice(0, 120),
    createdBy: uid, createdAt: serverTimestamp(),
  }).catch(() => {}))) // already on the list
}

export async function listLoosePhotos() {
  try {
    const snap = await getDocs(collection(db, 'unusedPhotos'))
    return asList(snap)
  } catch {
    return []
  }
}

export async function removeLoosePhoto(path) {
  await deleteDoc(doc(db, 'unusedPhotos', looseId(path)))
}

export async function getCleanup() {
  const [state, request] = await Promise.all([
    getDoc(doc(db, 'cleanup', 'state')).then(s => (s.exists() ? s.data() : null)).catch(() => null),
    getDoc(doc(db, 'cleanup', 'request')).then(s => (s.exists() ? s.data() : null)).catch(() => null),
  ])
  return { state, request }
}

export async function savePickedForDeletion(ids) {
  await setDoc(doc(db, 'cleanup', 'request'), { ids, at: serverTimestamp(), by: currentUid() })
}
