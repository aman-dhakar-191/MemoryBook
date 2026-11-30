import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../firebase/auth'
import { getAlbum, joinAlbum, getMyRole } from '../firebase/firestore'
import SignInScreen from './SignInScreen'
import Icon from '../ui/Icon'

const ROLE_WORDS = {
  viewer: 'look through it',
  contributor: 'add your own pages to it',
  editor: 'add pages and edit every page in it',
}

// Someone opened an invite link: sign in, then join.
export default function JoinAlbum({ albumId, code, role, onJoined, onCancel }) {
  const { user } = useAuth()
  const [state, setState] = useState('idle') // idle | joining | error
  const [error, setError] = useState(null)
  const [slowHint, setSlowHint] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlowHint(true), 8000)
    return () => clearTimeout(t)
  }, [])
  const validRole = ROLE_WORDS[role] ? role : null

  // The parent passes a new onJoined on every render, so keep the latest in a ref
  // instead of re-running the join each time.
  const onJoinedRef = useRef(onJoined)
  onJoinedRef.current = onJoined
  const uid = user?.uid || null

  // Run the join once per signed-in person and link. It must not depend on its
  // own progress state: changing that state would cancel the run in flight and
  // leave the spinner up forever.
  useEffect(() => {
    if (!user || !validRole) return
    let cancelled = false
    setState('joining')
    const fail = msg => { if (!cancelled) { setState('error'); setError(msg) } }
    const slow = setTimeout(() => fail("The album is taking too long to open. Check your connection and try the link again."), 20000)
    ;(async () => {
      try {
        // Already in it (or it's yours)? Just open it.
        const existing = await getAlbum(albumId).catch(() => null)
        if (existing) {
          const r = await getMyRole(existing, user.uid)
          if (r && r !== 'link') { clearTimeout(slow); if (!cancelled) onJoinedRef.current(existing, r); return }
        }
        await joinAlbum(albumId, code, validRole, user)
        const a = await getAlbum(albumId)
        clearTimeout(slow)
        if (!a) return fail("Couldn't open the album. Ask for a new invite link.")
        if (!cancelled) onJoinedRef.current(a, validRole)
      } catch {
        clearTimeout(slow)
        fail("This invite link doesn't work any more. Ask for a new one.")
      }
    })()
    return () => { cancelled = true; clearTimeout(slow) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, albumId, code, validRole])

  if (!validRole) {
    return <SignInScreen title="This link isn't right" body="Ask for the invite link again." onBack={onCancel} />
  }

  if (!user) {
    return (
      <SignInScreen
        title="You're invited"
        body={`Sign in with Google to ${ROLE_WORDS[validRole]}.`}
        onBack={onCancel}
      />
    )
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-paper-100 px-6 text-center">
      {state === 'error' ? (
        <>
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-paper-200 text-danger-500">
            <Icon name="alert" />
          </div>
          <p className="max-w-xs text-ink-700">{error}</p>
          <button type="button" onClick={onCancel} className="btn btn-md btn-quiet mt-5">Go to my albums</button>
        </>
      ) : (
        <div role="status" className="flex flex-col items-center gap-4 text-ink-500">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-leather-400/25 border-t-leather-500 motion-reduce:animate-none" />
          Opening the album…
          {slowHint && (
            <div className="mt-2 flex flex-col items-center gap-2 text-sm">
              <span>This is taking longer than it should.</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.location.reload()} className="btn btn-md btn-primary">Reload</button>
                <button type="button" onClick={onCancel} className="btn btn-md btn-quiet">Go to my albums</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
