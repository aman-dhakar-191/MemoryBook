import { useEffect, useId } from 'react'
import Icon from './Icon'

// Bottom sheet on phones, floating panel on wider screens. Closes on scrim tap and Escape.
// clearScrim keeps the page behind fully visible, for sheets that change it live.
export default function Sheet({ title, subtitle, onClose, children, className = '', zIndex, clearScrim = false }) {
  const titleId = useId()
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <div className={`scrim ${clearScrim ? '!bg-transparent' : ''}`} style={zIndex ? { zIndex: zIndex - 1 } : undefined} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`sheet sm:bottom-4 sm:rounded-sheet ${className}`}
        style={zIndex ? { zIndex } : undefined}
      >
        <div className="sheet-handle sm:hidden" />
        {title && (
          <div className="flex items-center justify-between gap-3 px-5 pt-2 pb-3 sm:pt-4">
            <div className="min-w-0">
              <h2 id={titleId} className="font-display text-lg font-semibold text-paper-50">{title}</h2>
              {subtitle && <p className="mt-0.5 text-xs text-paper-300/70">{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} className="icon-btn btn-ghost-dark -mr-2" aria-label="Close">
              <Icon name="close" />
            </button>
          </div>
        )}
        {children}
      </div>
    </>
  )
}
