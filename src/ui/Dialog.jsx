import { useEffect, useId } from 'react'

// Centered confirmation dialog. `tone` = 'light' | 'dark'.
export default function Dialog({ title, body, icon, tone = 'dark', onClose, actions }) {
  const titleId = useId()
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const dark = tone === 'dark'
  return (
    <div className="fixed inset-0 z-[400] flex items-end justify-center p-4 sm:items-center">
      <div className="scrim !z-0" onClick={onClose} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative w-full max-w-sm rounded-3xl p-6 text-center shadow-float animate-pop-in motion-reduce:animate-none ${
          dark ? 'bg-night-800 text-paper-100' : 'bg-paper-50 text-ink-900'
        }`}
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      >
        {icon && (
          <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${dark ? 'bg-white/10 text-brass-300' : 'bg-paper-200 text-leather-600'}`}>
            {icon}
          </div>
        )}
        <h2 id={titleId} className="font-display text-xl font-semibold">{title}</h2>
        {body && <p className={`mt-2 text-sm leading-relaxed ${dark ? 'text-paper-300/75' : 'text-ink-500'}`}>{body}</p>}
        <div className="mt-6 flex gap-3">{actions}</div>
      </div>
    </div>
  )
}
