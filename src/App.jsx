import { useState, useEffect, lazy, Suspense } from 'react'
const TestAdmin = lazy(() => import('./pages/AdminCenter'))
const ADMIN_TEST = window.location.hash === '#/admin-test'
import AlbumsHome from './pages/AlbumsHome'
import BookView from './pages/BookView'
import NoAccess from './pages/NoAccess'
import SignInScreen from './pages/SignInScreen'
import { getAlbum, getMyRole } from './firebase/firestore'
import { useAuth } from './firebase/auth'

// URL scheme:
//   #/                            → albums list
//   #/{albumId}                   → book view (cover)
//   #/{albumId}/{pageIndex}       → book view (page N)
//   #/{albumId}/edit/{pageId}     → page editor
//   #/join/{albumId}/...          → old invite link, opens like #/{albumId}

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '')
  if (!raw) return { view: 'albums' }
  const parts = raw.split('/')
  // Old invite links: sharing is by email now, so treat them as album links.
  if (parts[0] === 'join' && parts[1]) {
    return { view: 'album', albumId: parts[1], pageIndex: 0 }
  }
  if (parts.length >= 3 && parts[1] === 'edit') {
    return { view: 'editor', albumId: parts[0], pageId: parts[2] }
  }
  const n = parts[1] !== undefined ? parseInt(parts[1], 10) : NaN
  const pageIndex = !isNaN(n) && n >= 0 ? n : 0
  return { view: 'album', albumId: parts[0], pageIndex }
}

export default function App() {
  const { user, ready } = useAuth()
  const uid = user?.uid || null
  const [album, setAlbum] = useState(null)
  const [role, setRole] = useState(null)
  const [noAccess, setNoAccess] = useState(false) // signed in, but this album isn't shared with them
  const [initialEditPageId, setInitialEditPageId] = useState(null)
  const [initialPageIndex, setInitialPageIndex] = useState(0)
  const [restoring, setRestoring] = useState(true)
  const [blocked, setBlocked] = useState(false) // an album link we can't open while signed out

  // On first load (once we know who's signed in), restore navigation from the URL.
  useEffect(() => {
    if (!ready) return
    const { view, albumId, pageId, pageIndex } = parseHash()
    if (!albumId) { setRestoring(false); return }
    setRestoring(true)
    setNoAccess(false)
    getAlbum(albumId)
      .then(async a => {
        if (!a) { history.replaceState({}, '', '#/'); return }
        const r = await getMyRole(a, uid)
        if (!r) { setAlbum(null); if (!uid) setBlocked(true); else setNoAccess(true); return }
        setBlocked(false)
        setAlbum(a)
        setRole(r)
        if (pageId) setInitialEditPageId(pageId)
        if (pageIndex) setInitialPageIndex(pageIndex)
      })
      .catch(err => {
        setAlbum(null)
        if (!uid) setBlocked(true)
        else if (err?.code === 'permission-denied') setNoAccess(true)
        else history.replaceState({}, '', '#/')
      })
      .finally(() => setRestoring(false))
    // Run again when someone signs in or out, so the album reopens with the right access.
  }, [ready, uid])

  // Android hardware back button / browser back
  useEffect(() => {
    const onPop = () => {
      const { view } = parseHash()
      if (view === 'albums') {
        setAlbum(null)
        setRole(null)
        setNoAccess(false)
        setInitialEditPageId(null)
        setInitialPageIndex(0)
      } else if (view === 'album') {
        setInitialEditPageId(null)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  async function openAlbum(a, knownRole, pageIndex = 0) {
    const r = knownRole || (await getMyRole(a, uid))
    history.pushState({ albumId: a.id }, '', `#/${a.id}${pageIndex > 0 ? `/${pageIndex}` : ''}`)
    setRole(r)
    setAlbum(a)
    setInitialEditPageId(null)
    setInitialPageIndex(pageIndex)
  }

  function closeAlbum() {
    history.pushState({}, '', '#/')
    setAlbum(null)
    setRole(null)
    setBlocked(false)
    setNoAccess(false)
    setInitialEditPageId(null)
    setInitialPageIndex(0)
  }

  // TEMP test hook, removed before merge.
  if (ADMIN_TEST) {
    const AdminCenter = TestAdmin
    return <Suspense fallback={null}><AdminCenter uid={null} albums={[{ id: 'h84WtmMJZnpmXIys033m', title: 'Claude test album' }]} onBack={() => {}} onOpen={() => {}} /></Suspense>
  }
  if (!ready || restoring) {
    return (
      <div className="reading-room flex h-[100dvh] flex-col items-center justify-center gap-4" role="status" aria-label="Loading">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-brass-400/25 border-t-brass-300 motion-reduce:animate-none" />
      </div>
    )
  }

  if (noAccess && uid) {
    return <NoAccess email={user?.email} onBack={closeAlbum} />
  }

  if (blocked && !uid) {
    return (
      <SignInScreen
        title="This album is private"
        body="Sign in with the Google account it was shared with to open it."
        onBack={closeAlbum}
      />
    )
  }

  if (album) {
    return (
      <BookView
        album={album}
        role={role}
        uid={uid}
        onBack={closeAlbum}
        onAlbumUpdate={setAlbum}
        initialEditPageId={initialEditPageId}
        initialPageIndex={initialPageIndex}
        onEditorPageCleared={() => setInitialEditPageId(null)}
      />
    )
  }

  return <AlbumsHome onOpen={openAlbum} />
}
