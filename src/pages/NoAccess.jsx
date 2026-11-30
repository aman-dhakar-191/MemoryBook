import Icon from '../ui/Icon'
import { signOut } from '../firebase/auth'

// Signed in, but the album isn't shared with this Google account.
export default function NoAccess({ email, onBack }) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper-100">
      <div className="pt-safe">
        <button type="button" onClick={onBack} className="icon-btn m-2 text-ink-700 hover:bg-paper-200" aria-label="Back to my albums">
          <Icon name="back" size={22} />
        </button>
      </div>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
        <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-paper-200 text-leather-600">
          <Icon name="book" size={32} />
        </span>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-900">You don't have access to this album</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-500">
          {email ? <>You're signed in as <span className="font-semibold text-ink-700 break-all">{email}</span>. </> : null}
          Ask the owner to share it with this email, or sign in with the account they shared it with.
        </p>
        <div className="mt-8 flex w-full flex-col gap-2">
          <button type="button" onClick={() => signOut()} className="btn btn-lg btn-primary w-full">Use another account</button>
          <button type="button" onClick={onBack} className="btn btn-lg btn-quiet w-full">Go to my albums</button>
        </div>
      </main>
    </div>
  )
}
