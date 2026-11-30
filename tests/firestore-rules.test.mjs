// Tests for firestore.rules against the Firestore emulator.
// Run from a folder with firebase-tools, @firebase/rules-unit-testing and firebase installed:
//   npx firebase emulators:exec --only firestore --project demo-memorybook \
//     "node tests/firestore-rules.test.mjs firestore.rules"
// (the emulator must listen on port 8085, see the "emulators" block in firebase.json)
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, collection, query, where, getDocs, arrayUnion, arrayRemove, serverTimestamp } from 'firebase/firestore'
import { readFileSync } from 'fs'

const env = await initializeTestEnvironment({
  projectId: 'demo-memorybook',
  firestore: { rules: readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8085 },
})
let pass = 0, fail = 0
async function t(name, p) {
  try { await p; pass++; console.log('ok  ', name) } catch (e) { fail++; console.log('FAIL', name, e.message?.slice(0, 160)) }
}
const db = u => (u ? env.authenticatedContext(u).firestore() : env.unauthenticatedContext().firestore())
const owner = db('owner'), ed = db('ed'), con = db('con'), vw = db('vw'), stranger = db('stranger'), anon = db(null)

await env.withSecurityRulesDisabled(async ctx => {
  const d = ctx.firestore()
  await setDoc(doc(d, 'albums/A'), { title: 'A', ownerId: 'owner', memberIds: [], linkView: false })
  await setDoc(doc(d, 'albums/A/pages/p1'), { order: 0, elements: [] })
  await setDoc(doc(d, 'albums/A/invites/editcode123456789'), { role: 'editor' })
  await setDoc(doc(d, 'albums/A/invites/contribcode1234567'), { role: 'contributor' })
  await setDoc(doc(d, 'albums/A/invites/viewcode123456789x'), { role: 'viewer' })
  await setDoc(doc(d, 'albums/Legacy'), { title: 'old' })
})

function join(fs, uid, code, role) {
  const b = writeBatch(fs)
  b.set(doc(fs, `albums/A/members/${uid}`), { role, code, name: uid, photo: null })
  b.update(doc(fs, 'albums/A'), { memberIds: arrayUnion(uid) })
  return b.commit()
}

// Before anyone joins
await t('owner reads album', assertSucceeds(getDoc(doc(owner, 'albums/A'))))
await t('stranger cannot read private album', assertFails(getDoc(doc(stranger, 'albums/A'))))
await t('signed-out cannot read private album', assertFails(getDoc(doc(anon, 'albums/A'))))
await t('stranger cannot read pages', assertFails(getDocs(collection(stranger, 'albums/A/pages'))))
await t('nobody can read a legacy album with no owner', assertFails(getDoc(doc(stranger, 'albums/Legacy'))))
await t('nobody can claim a legacy album', assertFails(updateDoc(doc(stranger, 'albums/Legacy'), { ownerId: 'stranger' })))
await t('stranger cannot read invites', assertFails(getDoc(doc(stranger, 'albums/A/invites/editcode123456789'))))
await t('owner reads invites', assertSucceeds(getDocs(collection(owner, 'albums/A/invites'))))
await t('stranger cannot join with a made-up code', assertFails(join(stranger, 'stranger', 'nope-nope-nope-nope', 'editor')))
await t('stranger cannot join as editor with the contributor code', assertFails(join(stranger, 'stranger', 'contribcode1234567', 'editor')))
await t('stranger cannot make a member doc without joining memberIds', assertFails(setDoc(doc(stranger, 'albums/A/members/stranger'), { role: 'viewer', code: 'viewcode123456789x' })))
await t('stranger cannot add someone else', assertFails(join(stranger, 'ed', 'editcode123456789', 'editor')))
await t('stranger cannot take over the album', assertFails(updateDoc(doc(stranger, 'albums/A'), { ownerId: 'stranger' })))

// Invite links no longer let anyone join
await t('old invite link no longer joins', assertFails(join(ed, 'ed', 'editcode123456789', 'editor')))
await t('owner cannot make new invite links', assertFails(setDoc(doc(owner, 'albums/A/invites/newcode1234567890'), { role: 'viewer' })))

// People who joined before email sharing keep their access
await env.withSecurityRulesDisabled(async ctx => {
  const d = ctx.firestore()
  for (const [u, r, c] of [['ed', 'editor', 'editcode123456789'], ['con', 'contributor', 'contribcode1234567'], ['vw', 'viewer', 'viewcode123456789x']]) {
    await setDoc(doc(d, `albums/A/members/${u}`), { role: r, code: c, name: u, photo: null })
  }
  await updateDoc(doc(d, 'albums/A'), { memberIds: ['ed', 'con', 'vw'] })
})
await t('viewer cannot read the editor member doc', assertFails(getDoc(doc(vw, 'albums/A/members/ed'))))
await t('viewer reads own member doc', assertSucceeds(getDoc(doc(vw, 'albums/A/members/vw'))))
await t('viewer cannot raise own role', assertFails(updateDoc(doc(vw, 'albums/A/members/vw'), { role: 'editor' })))

// Lists on the home screen
await t('owner lists own albums', assertSucceeds(getDocs(query(collection(owner, 'albums'), where('ownerId', '==', 'owner')))))
await t('member lists shared albums', assertSucceeds(getDocs(query(collection(ed, 'albums'), where('memberIds', 'array-contains', 'ed')))))
await t('nobody lists every album', assertFails(getDocs(collection(stranger, 'albums'))))

// Viewer
await t('viewer reads album', assertSucceeds(getDoc(doc(vw, 'albums/A'))))
await t('viewer reads pages', assertSucceeds(getDocs(collection(vw, 'albums/A/pages'))))
await t('viewer cannot edit a page', assertFails(updateDoc(doc(vw, 'albums/A/pages/p1'), { elements: [1] })))
await t('viewer cannot add a page', assertFails(setDoc(doc(vw, 'albums/A/pages/v1'), { order: 9, createdBy: 'vw' })))
await t('viewer cannot rename album', assertFails(updateDoc(doc(vw, 'albums/A'), { title: 'x' })))

// Contributor
await t('contributor adds own page', assertSucceeds(setDoc(doc(con, 'albums/A/pages/c1'), { order: 5, elements: [], createdBy: 'con' })))
await t('contributor cannot add page as someone else', assertFails(setDoc(doc(con, 'albums/A/pages/c2'), { order: 6, createdBy: 'owner' })))
await t('contributor edits own page', assertSucceeds(updateDoc(doc(con, 'albums/A/pages/c1'), { elements: [1] })))
await t('contributor cannot edit the owner page', assertFails(updateDoc(doc(con, 'albums/A/pages/p1'), { elements: [1] })))
await t('contributor cannot delete the owner page', assertFails(deleteDoc(doc(con, 'albums/A/pages/p1'))))
await t('contributor cannot give away own page', assertFails(updateDoc(doc(con, 'albums/A/pages/c1'), { createdBy: 'owner' })))
await t('contributor cannot rename album', assertFails(updateDoc(doc(con, 'albums/A'), { title: 'x' })))

// Editor
await t('editor edits the owner page', assertSucceeds(updateDoc(doc(ed, 'albums/A/pages/p1'), { elements: [2] })))
await t('editor edits the contributor page', assertSucceeds(updateDoc(doc(ed, 'albums/A/pages/c1'), { elements: [3] })))
await t('editor adds a page', assertSucceeds(setDoc(doc(ed, 'albums/A/pages/e1'), { order: 7, createdBy: 'ed' })))
await t('editor renames album', assertSucceeds(updateDoc(doc(ed, 'albums/A'), { title: 'New name' })))
await t('editor cannot turn on the public link', assertFails(updateDoc(doc(ed, 'albums/A'), { linkView: true })))
await t('editor cannot add members', assertFails(updateDoc(doc(ed, 'albums/A'), { memberIds: arrayUnion('stranger') })))
await t('editor cannot read invites', assertFails(getDocs(collection(ed, 'albums/A/invites'))))
await t('editor cannot delete album', assertFails(deleteDoc(doc(ed, 'albums/A'))))
await t('editor cannot change roles', assertFails(updateDoc(doc(ed, 'albums/A/members/con'), { role: 'editor' })))

// Public link
await t('owner turns on the public link', assertSucceeds(updateDoc(doc(owner, 'albums/A'), { linkView: true })))
await t('signed-out reads album with link on', assertSucceeds(getDoc(doc(anon, 'albums/A'))))
await t('signed-out reads pages with link on', assertSucceeds(getDocs(collection(anon, 'albums/A/pages'))))
await t('signed-out cannot edit with link on', assertFails(updateDoc(doc(anon, 'albums/A/pages/p1'), { elements: [] })))
await t('stranger cannot edit with link on', assertFails(updateDoc(doc(stranger, 'albums/A/pages/p1'), { elements: [] })))
await t('owner turns off the public link', assertSucceeds(updateDoc(doc(owner, 'albums/A'), { linkView: false })))
await t('signed-out cannot read after link off', assertFails(getDoc(doc(anon, 'albums/A'))))

// Owner changes and removes people
await t('owner makes contributor an editor', assertSucceeds(updateDoc(doc(owner, 'albums/A/members/con'), { role: 'editor' })))
await t('now con can edit the owner page', assertSucceeds(updateDoc(doc(con, 'albums/A/pages/p1'), { elements: [4] })))
await t('owner cannot set a made-up role', assertFails(updateDoc(doc(owner, 'albums/A/members/con'), { role: 'owner' })))
await t('owner removes editor', assertSucceeds((() => { const b = writeBatch(owner); b.delete(doc(owner, 'albums/A/members/ed')); b.update(doc(owner, 'albums/A'), { memberIds: arrayRemove('ed') }); return b.commit() })()))
await t('removed editor cannot edit', assertFails(updateDoc(doc(ed, 'albums/A/pages/p1'), { elements: [] })))
await t('removed editor cannot read', assertFails(getDoc(doc(ed, 'albums/A'))))
await t('viewer leaves', assertSucceeds((() => { const b = writeBatch(vw); b.delete(doc(vw, 'albums/A/members/vw')); b.update(doc(vw, 'albums/A'), { memberIds: arrayRemove('vw') }); return b.commit() })()))
await t('owner revokes an invite', assertSucceeds(deleteDoc(doc(owner, 'albums/A/invites/editcode123456789'))))

// Sharing by email
await env.withSecurityRulesDisabled(async ctx => {
  const d = ctx.firestore()
  await setDoc(doc(d, 'albums/E'), { title: 'E', ownerId: 'owner', memberIds: [], sharedEmails: [], linkView: false })
  await setDoc(doc(d, 'albums/E/pages/p1'), { order: 0, elements: [], createdBy: 'owner' })
})
const as = (uid, email, verified = true) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore()
const priya = as('priya', 'priya@example.com'), priyaOther = as('priya2', 'priya.other@example.com')
const fake = as('fake', 'priya@example.com', false), vic = as('vic', 'vic@example.com')
function share(fs, email, role) {
  const b = writeBatch(fs)
  b.set(doc(fs, `albums/E/access/${email}`), { role, addedAt: new Date() })
  b.update(doc(fs, 'albums/E'), { sharedEmails: arrayUnion(email) })
  return b.commit()
}
await t('stranger cannot share an album', assertFails(share(vic, 'vic@example.com', 'editor')))
await t('cannot add access without the email on the album', assertFails(setDoc(doc(owner, 'albums/E/access/priya@example.com'), { role: 'viewer' })))
await t('owner cannot share with a made-up role', assertFails(share(owner, 'priya@example.com', 'owner')))
await t('owner cannot share with an uppercase email', assertFails(share(owner, 'Priya@example.com', 'viewer')))
await t('owner shares with priya as viewer', assertSucceeds(share(owner, 'priya@example.com', 'viewer')))
await t('priya reads the album', assertSucceeds(getDoc(doc(priya, 'albums/E'))))
await t('priya reads pages', assertSucceeds(getDocs(collection(priya, 'albums/E/pages'))))
await t('priya reads her own access', assertSucceeds(getDoc(doc(priya, 'albums/E/access/priya@example.com'))))
await t('priya lists albums shared with her', assertSucceeds(getDocs(query(collection(priya, 'albums'), where('sharedEmails', 'array-contains', 'priya@example.com')))))
await t('priya cannot list albums shared with someone else', assertFails(getDocs(query(collection(priya, 'albums'), where('sharedEmails', 'array-contains', 'vic@example.com')))))
await t('priya as viewer cannot edit a page', assertFails(updateDoc(doc(priya, 'albums/E/pages/p1'), { elements: [1] })))
await t('priya cannot raise her own role', assertFails(updateDoc(doc(priya, 'albums/E/access/priya@example.com'), { role: 'editor' })))
await t('priya cannot add someone else', assertFails(share(priya, 'vic@example.com', 'viewer')))
await t('another account of priya gets nothing', assertFails(getDoc(doc(priyaOther, 'albums/E'))))
await t('an unverified account with her email gets nothing', assertFails(getDoc(doc(fake, 'albums/E'))))
await t('vic cannot read priya access', assertFails(getDoc(doc(vic, 'albums/E/access/priya@example.com'))))
await t('owner makes priya an editor', assertSucceeds(updateDoc(doc(owner, 'albums/E/access/priya@example.com'), { role: 'editor' })))
await t('priya as editor edits the owner page', assertSucceeds(updateDoc(doc(priya, 'albums/E/pages/p1'), { elements: [2] })))
await t('priya as editor renames the album', assertSucceeds(updateDoc(doc(priya, 'albums/E'), { title: 'Trip' })))
await t('priya as editor cannot share it on', assertFails(updateDoc(doc(priya, 'albums/E'), { sharedEmails: arrayUnion('vic@example.com') })))
await t('priya leaves', assertSucceeds((() => { const b = writeBatch(priya); b.delete(doc(priya, 'albums/E/access/priya@example.com')); b.update(doc(priya, 'albums/E'), { sharedEmails: arrayRemove('priya@example.com') }); return b.commit() })()))
await t('priya cannot read after leaving', assertFails(getDoc(doc(priya, 'albums/E'))))
await t('owner shares with vic as contributor', assertSucceeds(share(owner, 'vic@example.com', 'contributor')))
await t('vic adds his own page', assertSucceeds(setDoc(doc(vic, 'albums/E/pages/v1'), { order: 1, elements: [], createdBy: 'vic' })))
await t('owner removes vic', assertSucceeds((() => { const b = writeBatch(owner); b.delete(doc(owner, 'albums/E/access/vic@example.com')); b.update(doc(owner, 'albums/E'), { sharedEmails: arrayRemove('vic@example.com') }); return b.commit() })()))
await t('vic cannot read after removal', assertFails(getDoc(doc(vic, 'albums/E'))))
await t('cannot create an album already shared', assertFails(setDoc(doc(vic, 'albums/V'), { title: 'V', ownerId: 'vic', memberIds: [], sharedEmails: ['priya@example.com'] })))

// New albums
await t('signed-in user creates own album', assertSucceeds(setDoc(doc(stranger, 'albums/S'), { title: 'S', ownerId: 'stranger', memberIds: [] })))
await t('cannot create an album for someone else', assertFails(setDoc(doc(stranger, 'albums/S2'), { title: 'S', ownerId: 'owner', memberIds: [] })))
await t('signed-out cannot create', assertFails(setDoc(doc(anon, 'albums/S3'), { title: 'S', ownerId: 'x' })))
await t('cannot create with members already in it', assertFails(setDoc(doc(stranger, 'albums/S4'), { title: 'S', ownerId: 'stranger', memberIds: ['x'] })))
await t('owner can delete own album', assertSucceeds(deleteDoc(doc(stranger, 'albums/S'))))

// Photo fingerprints (no duplicate uploads)
await env.withSecurityRulesDisabled(async ctx => {
  const d = ctx.firestore()
  await setDoc(doc(d, 'albums/B'), { title: 'B', ownerId: 'owner', memberIds: ['bc', 'bv'], linkView: false })
  await setDoc(doc(d, 'albums/B/members/bc'), { role: 'contributor' })
  await setDoc(doc(d, 'albums/B/members/bv'), { role: 'viewer' })
})
const H = 'a'.repeat(64), H2 = 'b'.repeat(64), H3 = 'c'.repeat(64)
const photo = uid => ({ url: 'https://res.cloudinary.com/x/image/upload/v1/a.jpg', path: 'a', createdBy: uid, createdAt: new Date() })
const bc = db('bc'), bv = db('bv')
await t('owner records a photo', assertSucceeds(setDoc(doc(owner, `albums/B/photos/${H}`), photo('owner'))))
await t('contributor records a photo', assertSucceeds(setDoc(doc(bc, `albums/B/photos/${H2}`), photo('bc'))))
await t('viewer reads photo list', assertSucceeds(getDocs(collection(bv, 'albums/B/photos'))))
await t('viewer cannot record a photo', assertFails(setDoc(doc(bv, `albums/B/photos/${H3}`), photo('bv'))))
await t('stranger cannot read photo list', assertFails(getDocs(collection(stranger, 'albums/B/photos'))))
await t('cannot record in someone else name', assertFails(setDoc(doc(bc, `albums/B/photos/${H3}`), photo('owner'))))
await t('cannot record a non-Cloudinary url', assertFails(setDoc(doc(owner, `albums/B/photos/${H3}`), { ...photo('owner'), url: 'https://evil.example/a.jpg' })))
await t('cannot use a bad fingerprint id', assertFails(setDoc(doc(owner, 'albums/B/photos/xyz'), photo('owner'))))
await t('cannot overwrite a recorded photo', assertFails(setDoc(doc(bc, `albums/B/photos/${H}`), photo('bc'))))
await t('contributor cannot delete a photo record', assertFails(deleteDoc(doc(bc, `albums/B/photos/${H2}`))))
await t('owner deletes a photo record', assertSucceeds(deleteDoc(doc(owner, `albums/B/photos/${H2}`))))

// Admin center access
await env.withSecurityRulesDisabled(async ctx => { await setDoc(doc(ctx.firestore(), 'admins/owner'), { note: 'admin' }) })
await t('admin can check own admin entry', assertSucceeds(getDoc(doc(owner, 'admins/owner'))))
await t('others can check their own (missing) entry', assertSucceeds(getDoc(doc(stranger, 'admins/stranger'))))
await t("cannot read someone else's admin entry", assertFails(getDoc(doc(stranger, 'admins/owner'))))
await t('signed-out cannot check', assertFails(getDoc(doc(anon, 'admins/owner'))))
await t('cannot list admins', assertFails(getDocs(collection(owner, 'admins'))))
await t('cannot make yourself admin', assertFails(setDoc(doc(stranger, 'admins/stranger'), { note: 'me' })))
await t('admin cannot change entry', assertFails(setDoc(doc(owner, 'admins/owner'), { note: 'x' })))

// Photos in no album, and the cleanup request
const loose = (uid, extra = {}) => ({ url: 'https://res.cloudinary.com/c/image/upload/v1/memorybook/A/p1.jpg', path: 'memorybook/A/p1', fromAlbum: 'A', albumTitle: 'Trip', createdBy: uid, createdAt: serverTimestamp(), ...extra })
await t('owner adds a photo of an album they are deleting', assertSucceeds(setDoc(doc(owner, 'unusedPhotos/memorybook~A~p1'), loose('owner'))))
await t('a non-owner cannot add photos of an album', assertFails(setDoc(doc(ed, 'unusedPhotos/memorybook~A~p2'), loose('ed', { path: 'memorybook/A/p2' }))))
await t('the id must match the photo', assertFails(setDoc(doc(owner, 'unusedPhotos/other'), loose('owner', { path: 'memorybook/A/p3' }))))
await t('only Cloudinary addresses', assertFails(setDoc(doc(owner, 'unusedPhotos/memorybook~A~p4'), loose('owner', { path: 'memorybook/A/p4', url: 'https://evil.example/a.jpg' }))))
await t('no extra fields', assertFails(setDoc(doc(owner, 'unusedPhotos/memorybook~A~p5'), loose('owner', { path: 'memorybook/A/p5', bytes: 1 }))))
await t('cannot overwrite an entry', assertFails(setDoc(doc(owner, 'unusedPhotos/memorybook~A~p1'), loose('owner'))))
await t('admin lists photos in no album', assertSucceeds(getDocs(collection(owner, 'unusedPhotos'))))
await t('others cannot list them', assertFails(getDocs(collection(ed, 'unusedPhotos'))))
await t('others cannot remove one', assertFails(deleteDoc(doc(ed, 'unusedPhotos/memorybook~A~p1'))))
await t('admin removes one', assertSucceeds(deleteDoc(doc(owner, 'unusedPhotos/memorybook~A~p1'))))
const req = (uid, ids = ['memorybook/A/p1']) => ({ ids, at: serverTimestamp(), by: uid })
await t('admin saves photos for deletion', assertSucceeds(setDoc(doc(owner, 'cleanup/request'), req('owner'))))
await t('admin reads the cleanup state', assertSucceeds(getDoc(doc(owner, 'cleanup/request'))))
await t('others cannot read it', assertFails(getDoc(doc(ed, 'cleanup/request'))))
await t('others cannot save photos for deletion', assertFails(setDoc(doc(ed, 'cleanup/request'), req('ed'))))
await t('admin cannot write the job state', assertFails(setDoc(doc(owner, 'cleanup/state'), { scannedAt: serverTimestamp() })))
await t('at most 2000 photos at a time', assertFails(setDoc(doc(owner, 'cleanup/request'), req('owner', Array.from({ length: 2001 }, (_, i) => `x${i}`)))))
await t('admin clears the list', assertSucceeds(setDoc(doc(owner, 'cleanup/request'), req('owner', []))))

console.log(`\n${pass} passed, ${fail} failed`)
await env.cleanup()
process.exit(fail ? 1 : 0)
