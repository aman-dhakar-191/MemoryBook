import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { getAlbums, getMyAlbums, getUnclaimedAlbums, claimAlbums, createAlbum, isAdmin } from '../firebase/firestore'
import { useAuth, signOut } from '../firebase/auth'
import AlbumCard from '../components/AlbumCard'
import OnThisDay from '../components/OnThisDay'
import SignInButton from '../components/SignInButton'
import SignInScreen from './SignInScreen'
import Icon from '../ui/Icon'

const AdminCenter = lazy(() => import('./AdminCenter'))

export default function AlbumsHome({ onOpen }) {
  const { user } = useAuth()
  const uid = user?.uid || null
  const [albums, setAlbums] = useState([])
  const [shared, setShared] = useState([])
  const [unclaimed, setUnclaimed] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [needSignIn, setNeedSignIn] = useState(false)
  const [creating, setCreating] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [claimError, setClaimError] = useState(null)
  const [admin, setAdmin] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)

  useEffect(() => {
    let live = true
    setAdmin(false)
    isAdmin(uid).then(ok => { if (live) setAdmin(ok) })
    return () => { live = false }
  }, [uid])

  async function load() {
    setLoading(true)
    setLoadError(null)
    setNeedSignIn(false)
    try {
      if (!uid) {
        // Signed out: this only works while the database is still open.
        try {
          setAlbums(await getAlbums())
        } catch {
          setNeedSignIn(true)
        }
        setShared([]); setUnclaimed([])
      } else {
        const [mine, old] = await Promise.all([getMyAlbums(uid), getUnclaimedAlbums()])
        setAlbums(mine.owned)
        setShared(mine.shared)
        setUnclaimed(old || [])
      }
    } catch {
      setLoadError("Couldn't load your albums. Check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [uid])

  async function claim() {
    setClaiming(true); setClaimError(null)
    try {
      await claimAlbums(unclaimed.map(a => a.id), uid)
      setAlbums(prev => [...unclaimed.map(a => ({ ...a, ownerId: uid })), ...prev])
      setUnclaimed([])
    } catch {
      setClaimError("Couldn't make them yours. Try again.")
    } finally {
      setClaiming(false)
    }
  }

  if (adminOpen && admin) {
    return (
      <Suspense fallback={<div className="min-h-[100dvh] bg-paper-100" />}>
        <AdminCenter uid={uid} albums={[...albums, ...unclaimed, ...shared]}
          onBack={() => setAdminOpen(false)} onOpen={onOpen} onImported={load} />
      </Suspense>
    )
  }

  if (needSignIn) {
    return <SignInScreen body="Sign in to see your albums and the ones shared with you." />
  }

  return (
    <div className="min-h-[100dvh] bg-paper-100">
      <header className="sticky top-0 z-20 border-b border-paper-300/60 bg-paper-100/85 pt-safe backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-leather-600 text-paper-50 shadow-sm">
              <Icon name="book" size={20} />
            </span>
            <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
              MemoryBook
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setCreating(true)} className="btn btn-md btn-primary px-4 sm:px-5">
              <Icon name="plus" size={18} />
              <span>New album</span>
            </button>
            {user && <AccountButton user={user} onAdmin={admin ? () => setAdminOpen(true) : null} />}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-8 sm:pt-10" style={{ paddingBottom: 'max(4rem, env(safe-area-inset-bottom))' }}>
        {!loading && !uid && (
          <div className="mb-8 flex flex-col items-start gap-3 rounded-2xl border border-paper-300 bg-paper-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-ink-900">Sign in to keep your albums private</p>
              <p className="mt-0.5 text-sm text-ink-500">Then only you, and people you invite, can open them.</p>
            </div>
            <SignInButton label="Sign in" className="btn-md" />
          </div>
        )}

        {!loading && uid && unclaimed.length > 0 && (
          <div className="mb-8 rounded-2xl border border-brass-400/40 bg-brass-300/15 p-4">
            <p className="font-semibold text-ink-900">
              {unclaimed.length} {unclaimed.length === 1 ? 'album was' : 'albums were'} made before sign-in
            </p>
            <p className="mt-0.5 text-sm text-ink-500">
              Make {unclaimed.length === 1 ? 'it' : 'them'} yours so only you, and people you invite, can open {unclaimed.length === 1 ? 'it' : 'them'}:{' '}
              {unclaimed.map(a => a.title).join(', ')}.
            </p>
            {claimError && <p className="mt-2 text-sm text-danger-600" role="alert">{claimError}</p>}
            <button type="button" onClick={claim} disabled={claiming} className="btn btn-md btn-primary mt-3">
              <Icon name="check" size={18} />
              {claiming ? 'Saving…' : unclaimed.length === 1 ? 'Make it mine' : 'Make them mine'}
            </button>
          </div>
        )}

        {!loading && !loadError && (
          <OnThisDay albums={[...albums, ...unclaimed, ...shared]} onOpen={onOpen} />
        )}

        {!loading && !loadError && albums.length > 0 && (
          <div className="mb-6 flex items-baseline justify-between sm:mb-8">
            <h2 className="font-display text-xl font-semibold text-ink-900 sm:text-2xl">Your shelf</h2>
            <p className="text-sm text-ink-500">
              {albums.length} {albums.length === 1 ? 'album' : 'albums'}
            </p>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 sm:gap-x-8 md:grid-cols-4 lg:grid-cols-5" aria-busy="true" aria-label="Loading albums">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton aspect-[3/4] rounded-lg" />
            ))}
          </div>
        ) : loadError ? (
          <div className="mx-auto max-w-sm py-24 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-paper-200 text-danger-500">
              <Icon name="alert" />
            </div>
            <p className="text-ink-700">{loadError}</p>
            <button type="button" onClick={load} className="btn btn-md btn-quiet mt-5">Try again</button>
          </div>
        ) : albums.length === 0 && shared.length === 0 && unclaimed.length === 0 ? (
          <EmptyShelf onCreate={() => setCreating(true)} />
        ) : (
          <>
            {albums.length > 0 && (
              <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 sm:gap-x-8 sm:gap-y-10 md:grid-cols-4 lg:grid-cols-5">
                {albums.map(a => (
                  <li key={a.id}>
                    <AlbumCard album={a} onClick={() => onOpen(a)} />
                  </li>
                ))}
              </ul>
            )}
            {unclaimed.length > 0 && (
              <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 sm:gap-x-8 sm:gap-y-10 md:grid-cols-4 lg:grid-cols-5">
                {unclaimed.map(a => (
                  <li key={a.id}>
                    <AlbumCard album={a} onClick={() => onOpen(a)} />
                  </li>
                ))}
              </ul>
            )}
            {shared.length > 0 && (
              <section className="mt-12">
                <h2 className="mb-6 font-display text-xl font-semibold text-ink-900 sm:text-2xl">Shared with you</h2>
                <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 sm:gap-x-8 sm:gap-y-10 md:grid-cols-4 lg:grid-cols-5">
                  {shared.map(a => (
                    <li key={a.id}>
                      <AlbumCard album={a} onClick={() => onOpen(a)} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>

      {creating && (
        <NewAlbumDialog
          onClose={() => setCreating(false)}
          onCreated={album => {
            setAlbums(prev => [album, ...prev])
            setCreating(false)
          }}
        />
      )}
    </div>
  )
}

function AccountButton({ user, onAdmin }) {
  const [open, setOpen] = useState(false)
  const initial = (user.displayName || user.email || '?').trim()[0]?.toUpperCase()
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(v => !v)} aria-label="Account" aria-haspopup="menu" aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-paper-300 bg-paper-200 text-sm font-semibold text-ink-700">
        {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : initial}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute right-0 top-12 z-20 w-60 overflow-hidden rounded-2xl border border-paper-300 bg-paper-50 py-1.5 shadow-lift animate-pop-in motion-reduce:animate-none">
            <div className="px-4 py-2.5">
              <p className="truncate text-sm font-semibold text-ink-900">{user.displayName || 'Signed in'}</p>
              {user.email && <p className="truncate text-xs text-ink-500">{user.email}</p>}
            </div>
            <div className="mx-4 my-1 h-px bg-paper-300" />
            {onAdmin && (
              <button role="menuitem" type="button" onClick={() => { setOpen(false); onAdmin() }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-ink-900 hover:bg-paper-200/60">
                <Icon name="shield" size={18} />
                Admin center
              </button>
            )}
            <button role="menuitem" type="button" onClick={() => { setOpen(false); signOut() }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-ink-900 hover:bg-paper-200/60">
              <Icon name="logout" size={18} />
              Sign out
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function EmptyShelf({ onCreate }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center py-20 text-center sm:py-28">
      <svg width="148" height="112" viewBox="0 0 148 112" fill="none" aria-hidden="true" className="mb-8">
        <rect x="4" y="100" width="140" height="6" rx="3" fill="#E2CFAE" />
        <rect x="22" y="30" width="26" height="70" rx="3" fill="#8A3F22" />
        <rect x="26" y="40" width="18" height="2" rx="1" fill="#D9B26A" opacity=".7" />
        <rect x="52" y="18" width="30" height="82" rx="3" fill="#6E2F18" />
        <rect x="57" y="30" width="20" height="2" rx="1" fill="#D9B26A" opacity=".7" />
        <rect x="57" y="86" width="20" height="2" rx="1" fill="#D9B26A" opacity=".7" />
        <rect x="88" y="44" width="22" height="56" rx="3" transform="rotate(-12 88 44)" fill="#A9573A" />
        <circle cx="124" cy="80" r="14" fill="#F8F1E4" stroke="#CDB38A" strokeWidth="2" strokeDasharray="4 4" />
        <path d="M124 74v12M118 80h12" stroke="#A9573A" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <h2 className="font-display text-2xl font-semibold text-ink-900">Start your first memory book</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-500">
        Gather photos into pages, add a few words, and flip through them like a real album.
      </p>
      <button type="button" onClick={onCreate} className="btn btn-lg btn-primary mt-7">
        <Icon name="plus" size={18} />
        Create an album
      </button>
    </div>
  )
}

export function NewAlbumDialog({ onClose, onCreated }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = e => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  async function submit(e) {
    e.preventDefault()
    const t = title.trim()
    if (!t || busy) return
    setBusy(true)
    setError(null)
    try {
      onCreated(await createAlbum(t))
    } catch {
      setError("Couldn't create the album. Try again.")
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-ink-900/45 backdrop-blur-[2px] animate-fade-in motion-reduce:animate-none" onClick={() => !busy && onClose()} />
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-album-title"
        className="relative w-full max-w-md rounded-t-sheet bg-paper-50 px-6 pt-3 shadow-lift animate-sheet-in motion-reduce:animate-none sm:rounded-sheet sm:pt-6 sm:animate-pop-in"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-paper-300 sm:hidden" />
        <h2 id="new-album-title" className="font-display text-2xl font-semibold text-ink-900">New album</h2>
        <p className="mt-1 text-sm text-ink-500">Give it a name. You can add pages and a cover next.</p>
        <label htmlFor="album-title" className="sr-only">Album title</label>
        <input
          id="album-title"
          ref={inputRef}
          type="text"
          placeholder="e.g. Goa, summer 2026"
          value={title}
          maxLength={80}
          onChange={e => setTitle(e.target.value)}
          className="mt-5 h-12 w-full rounded-xl border border-paper-300 bg-white px-4 text-base text-ink-900 placeholder:text-ink-400 focus:border-leather-400 focus:outline-none focus:ring-4 focus:ring-leather-400/15"
        />
        {error && <p className="mt-2 text-sm text-danger-600" role="alert">{error}</p>}
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-lg btn-quiet flex-1">Cancel</button>
          <button type="submit" disabled={!title.trim() || busy} className="btn btn-lg btn-primary flex-1">
            {busy ? 'Creating…' : 'Create album'}
          </button>
        </div>
      </form>
    </div>
  )
}
