import { useState, useEffect } from 'react'
import AlbumsHome from './pages/AlbumsHome'
import BookView from './pages/BookView'
import JoinAlbum from './pages/JoinAlbum'
import SignInScreen from './pages/SignInScreen'
import { getAlbum, getMyRole } from './firebase/firestore'
import { useAuth } from './firebase/auth'

// URL scheme:
//   #/                            → albums list
//   #/{albumId}                   → book view (cover)
//   #/{albumId}/{pageIndex}       → book view (page N)
//   #/{albumId}/edit/{pageId}     → page editor
//   #/join/{albumId}/{code}/{role} → accept an invite

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '')
  if (!raw) return { view: 'albums' }
  const parts = raw.split('/')
  if (parts[0] === 'join' && parts.length >= 4) {
    return { view: 'join', albumId: parts[1], code: parts[2], role: parts[3] }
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
  const [join, setJoin] = useState(() => {
    const h = parseHash()
    return h.view === 'join' ? h : null
  })
  const [initialEditPageId, setInitialEditPageId] = useState(null)
  const [initialPageIndex, setInitialPageIndex] = useState(0)
  const [restoring, setRestoring] = useState(true)
  const [blocked, setBlocked] = useState(false) // an album link we can't open while signed out

  // On first load (once we know who's signed in), restore navigation from the URL.
  useEffect(() => {
    if (!ready) return
    const { view, albumId, pageId, pageIndex } = parseHash()
    if (view === 'join' || !albumId) { setRestoring(false); return }
    setRestoring(true)
    getAlbum(albumId)
      .then(async a => {
        if (!a) { history.replaceState({}, '', '#/'); return }
        const r = await getMyRole(a, uid)
        if (!r) { if (!uid) setBlocked(true); else history.replaceState({}, '', '#/'); return }
        setBlocked(false)
        setAlbum(a)
        setRole(r)
        if (pageId) setInitialEditPageId(pageId)
        if (pageIndex) setInitialPageIndex(pageIndex)
      })
      .catch(() => {
        if (!uid) setBlocked(true)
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
        setJoin(null)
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
    setInitialEditPageId(null)
    setInitialPageIndex(0)
  }

  if (!ready || restoring) {
    return (
      <div className="reading-room flex h-[100dvh] flex-col items-center justify-center gap-4" role="status" aria-label="Loading">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-brass-400/25 border-t-brass-300 motion-reduce:animate-none" />
      </div>
    )
  }

  if (join) {
    return (
      <JoinAlbum
        {...join}
        onJoined={(a, r) => { setJoin(null); history.replaceState({}, '', '#/'); openAlbum(a, r) }}
        onCancel={() => { setJoin(null); history.replaceState({}, '', '#/') }}
      />
    )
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
