import { useEffect, useState } from 'react'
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
  const validRole = ROLE_WORDS[role] ? role : null

  useEffect(() => {
    if (!user || !validRole || state !== 'idle') return
    let cancelled = false
    setState('joining')
    ;(async () => {
      try {
        // Already in it (or it's yours)? Just open it.
        const existing = await getAlbum(albumId).catch(() => null)
        if (existing) {
          const r = await getMyRole(existing, user.uid)
          if (r && r !== 'link') { if (!cancelled) onJoined(existing, r); return }
        }
        await joinAlbum(albumId, code, validRole, user)
        const a = await getAlbum(albumId)
        if (!cancelled) onJoined(a, validRole)
      } catch {
        if (!cancelled) {
          setState('error')
          setError("This invite link doesn't work any more. Ask for a new one.")
        }
      }
    })()
    return () => { cancelled = true }
  }, [user, albumId, code, validRole, state, onJoined])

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
        </div>
      )}
    </div>
  )
}
