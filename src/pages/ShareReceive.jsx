import { useEffect, useMemo, useState } from 'react'
import { getMyAlbums, getUnclaimedAlbums, getMyRole, canAddPages } from '../firebase/firestore'
import { useAuth } from '../firebase/auth'
import { loadSharedPhotos } from '../lib/sharedPhotos'
import { coverStyle } from '../lib/look'
import SignInScreen from './SignInScreen'
import { NewAlbumDialog } from './AlbumsHome'
import Icon from '../ui/Icon'

// Photos shared to MemoryBook from another app. Pick the album they go in;
// that album then opens with Auto-arrange ready to lay them out.
export default function ShareReceive({ shareId, onPick, onCancel }) {
  const { user } = useAuth()
  const uid = user?.uid || null
  const [files, setFiles] = useState(null) // null while loading, [] when gone
  const [albums, setAlbums] = useState(null)
  const [error, setError] = useState(null)
  const [creating, setCreating] = useState(false)
  const [opening, setOpening] = useState(null)

  useEffect(() => {
    let live = true
    loadSharedPhotos(shareId)
      .then(f => live && setFiles((f || []).filter(x => x.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(x.name))))
      .catch(() => live && setFiles([]))
    return () => { live = false }
  }, [shareId])

  useEffect(() => {
    if (!uid) return
    let live = true
    setError(null)
    Promise.all([getMyAlbums(uid), getUnclaimedAlbums()])
      .then(async ([mine, old]) => {
        // Shared albums only where this account may add pages.
        const shared = await Promise.all(mine.shared.map(async a => ({ a, role: await getMyRole(a, uid).catch(() => null) })))
        const list = [
          ...mine.owned.map(a => ({ album: a, role: 'owner' })),
          ...(old || []).map(a => ({ album: a, role: 'legacy' })),
          ...shared.filter(x => canAddPages(x.role)).map(x => ({ album: x.a, role: x.role })),
        ]
        if (live) setAlbums(list)
      })
      .catch(() => live && setError("Couldn't load your albums. Check your connection and try again."))
    return () => { live = false }
  }, [uid])

  const previews = useMemo(() => (files || []).slice(0, 12).map(f => URL.createObjectURL(f)), [files])
  useEffect(() => () => previews.forEach(u => URL.revokeObjectURL(u)), [previews])

  if (!uid) {
    return (
      <SignInScreen
        title="Add photos to MemoryBook"
        body="Sign in to pick the album these photos go in."
        onBack={onCancel}
      />
    )
  }

  const count = files?.length || 0

  return (
    <div className="min-h-[100dvh] bg-paper-100">
      <header className="sticky top-0 z-20 border-b border-paper-300/60 bg-paper-100/85 pt-safe backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-2 sm:px-6">
          <button type="button" onClick={onCancel} className="icon-btn text-ink-700 hover:bg-paper-200" aria-label="Cancel">
            <Icon name="close" size={22} />
          </button>
          <h1 className="truncate font-display text-xl font-semibold text-ink-900 sm:text-2xl">
            {files === null ? 'Getting photos…' : count ? `Add ${count} ${count === 1 ? 'photo' : 'photos'}` : 'No photos came through'}
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-5 sm:px-6" style={{ paddingBottom: 'max(4rem, env(safe-area-inset-bottom))' }}>
        {files !== null && count === 0 ? (
          <div className="mx-auto max-w-sm py-16 text-center">
            <p className="text-ink-700">
              {shareId === 'failed'
                ? "The photos couldn't be received. Try sharing them again."
                : 'These photos are no longer here. Shared photos are kept for a day. Share them again to add them.'}
            </p>
            <button type="button" onClick={onCancel} className="btn btn-md btn-quiet mt-5">Go to my albums</button>
          </div>
        ) : (
          <>
            {count > 0 && (
              <div className="hide-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4" aria-label="The photos you shared">
                {previews.map(u => <img key={u} src={u} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover shadow-sm" />)}
                {count > previews.length && (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-paper-200 text-sm font-semibold text-ink-500">+{count - previews.length}</div>
                )}
              </div>
            )}

            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-display text-lg font-semibold text-ink-900">Which album?</h2>
              <button type="button" onClick={() => setCreating(true)} className="btn btn-sm btn-quiet" disabled={!count}>
                <Icon name="plus" size={16} />
                New album
              </button>
            </div>

            {error ? (
              <p className="py-8 text-center text-sm text-danger-600" role="alert">{error}</p>
            ) : albums === null || files === null ? (
              <div className="space-y-2" aria-busy="true">
                {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)}
              </div>
            ) : albums.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink-500">You have no albums you can add to yet. Make a new one.</p>
            ) : (
              <ul className="space-y-2">
                {albums.map(({ album, role }) => (
                  <li key={album.id}>
                    <button
                      type="button"
                      disabled={!!opening}
                      onClick={() => { setOpening(album.id); onPick(album, role, files) }}
                      className="flex w-full items-center gap-3 rounded-xl border border-paper-300 bg-paper-50 p-2.5 text-left transition hover:border-leather-400/60 hover:bg-white disabled:opacity-60"
                    >
                      <span style={coverStyle(album)} className="leather relative h-12 w-9 shrink-0 overflow-hidden rounded-[3px] shadow-sm">
                        {album.coverUrl && <img src={album.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink-900">{album.title || 'Untitled'}</span>
                        {role !== 'owner' && role !== 'legacy' && (
                          <span className="block text-xs text-ink-500">Shared with you</span>
                        )}
                      </span>
                      <Icon name={opening === album.id ? 'check' : 'chevronRight'} size={20} className="text-ink-400" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-5 text-center text-xs text-ink-500">You'll see how the new pages look before they're added.</p>
          </>
        )}
      </main>

      {creating && (
        <NewAlbumDialog
          onClose={() => setCreating(false)}
          onCreated={a => { setCreating(false); setOpening(a.id); onPick(a, 'owner', files) }}
        />
      )}
    </div>
  )
}
