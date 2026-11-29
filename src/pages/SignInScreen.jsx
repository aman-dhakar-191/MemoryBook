import Icon from '../ui/Icon'
import SignInButton from '../components/SignInButton'

// A full screen that asks someone to sign in.
export default function SignInScreen({ title = 'Your memory books', body, onBack, children }) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper-100">
      {onBack && (
        <div className="pt-safe">
          <button type="button" onClick={onBack} className="icon-btn m-2 text-ink-700 hover:bg-paper-200" aria-label="Back">
            <Icon name="back" size={22} />
          </button>
        </div>
      )}
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
        <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-leather-600 text-paper-50 shadow-book">
          <Icon name="book" size={32} />
        </span>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-900">{title}</h1>
        {body && <p className="mt-3 text-sm leading-relaxed text-ink-500">{body}</p>}
        <div className="mt-8">
          <SignInButton />
        </div>
        {children}
      </main>
    </div>
  )
}
