import { useState } from 'react'

// A hidden note: a little envelope, folded note or gift tag on the page that
// opens to a private message when someone taps it in the book.
//
// el = { type: 'note', style: 'envelope' | 'folded' | 'tag', color, front, message }
//
// In the book the note is a real <button>, and every child ignores the pointer,
// so the page-flip library sees the button itself and lets the tap through
// rather than turning the page.

export const NOTE_STYLES = [
  { id: 'envelope', label: 'Envelope' },
  { id: 'folded', label: 'Folded note' },
  { id: 'tag', label: 'Gift tag' },
]

export const NOTE_COLORS = ['#F3E3C3', '#F7C8C8', '#CFE3D0', '#CDDCF0', '#E9D5F0', '#F6E08A', '#2E2A2A']

export function newNote(x = 150, y = 230) {
  return { type: 'note', style: 'envelope', color: '#F3E3C3', front: 'Open me', message: '', x, y, width: 170, height: 120, rotation: -3 }
}

const ink = c => (isDark(c) ? '#F7EFE2' : '#4A3B30')
function isDark(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return false
  const n = parseInt(m[1], 16)
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 110
}

const none = { pointerEvents: 'none' }

export default function NoteElement({ el, interactive = false, forceOpen = false }) {
  const [open, setOpen] = useState(false)
  const shown = forceOpen || open
  const face = (
    <div style={{ position: 'relative', width: '100%', height: '100%', perspective: 700, ...none }}>
      <div style={{
        position: 'absolute', inset: 0, transformStyle: 'preserve-3d', ...none,
        transition: 'transform .55s cubic-bezier(.2,.7,.2,1)',
        transform: shown ? 'rotateY(180deg)' : 'none',
      }}>
        <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', ...none }}>
          <Front el={el} hint={interactive} />
        </div>
        <div style={{ position: 'absolute', inset: 0, transform: 'rotateY(180deg)', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', ...none }}>
          <Inside el={el} />
        </div>
      </div>
    </div>
  )
  if (!interactive) return face
  return (
    <button type="button" onClick={e => { e.stopPropagation(); setOpen(v => !v) }}
      aria-label={shown ? 'Close the note' : `Open the note${el.front ? `: ${el.front}` : ''}`}
      aria-pressed={shown}
      style={{ width: '100%', height: '100%', padding: 0, border: 0, background: 'none', cursor: 'pointer', pointerEvents: 'auto', display: 'block' }}>
      {face}
    </button>
  )
}

function Front({ el, hint }) {
  const c = el.color || '#F3E3C3'
  const text = ink(c)
  const label = (
    <span style={{
      position: 'absolute', left: '10%', right: '10%', fontFamily: '"Caveat", cursive', color: text,
      fontSize: Math.max(14, Math.min(28, el.height * 0.2)), lineHeight: 1.1, textAlign: 'center', ...none,
    }}>{el.front || ''}</span>
  )
  const shadow = '0 2px 6px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.05)'
  if (el.style === 'folded') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: c, boxShadow: shadow, borderRadius: 2, overflow: 'hidden', ...none }}>
        <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(255,255,255,.18), rgba(0,0,0,.06) 49%, rgba(0,0,0,.12) 50%, rgba(255,255,255,.08) 52%, rgba(0,0,0,.04))', ...none }} />
        <span style={{ position: 'absolute', right: 0, bottom: 0, width: '18%', height: '22%', background: 'linear-gradient(135deg, rgba(0,0,0,.18) 50%, rgba(255,255,255,.55) 50%)', ...none }} />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', ...none }}>{label}</div>
        {hint && <Hint color={text} />}
      </div>
    )
  }
  if (el.style === 'tag') {
    return (
      <div style={{ position: 'absolute', inset: 0, ...none }}>
        <div style={{
          position: 'absolute', inset: 0, background: c, boxShadow: shadow, ...none,
          clipPath: 'polygon(18% 0, 100% 0, 100% 100%, 18% 100%, 0 50%)',
        }} />
        <span style={{ position: 'absolute', left: '9%', top: '50%', width: 10, height: 10, marginTop: -5, borderRadius: '50%', background: 'rgba(0,0,0,.28)', boxShadow: 'inset 0 1px 1px rgba(0,0,0,.4)', ...none }} />
        <span style={{ position: 'absolute', left: '-14%', top: '50%', width: '26%', height: 1.5, background: '#9C7B4E', transform: 'rotate(-18deg)', transformOrigin: 'right center', ...none }} />
        <div style={{ position: 'absolute', inset: '0 0 0 18%', display: 'flex', alignItems: 'center', ...none }}>{label}</div>
        {hint && <Hint color={text} />}
      </div>
    )
  }
  // Envelope
  return (
    <div style={{ position: 'absolute', inset: 0, background: c, boxShadow: shadow, borderRadius: 3, overflow: 'hidden', ...none }}>
      <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top right, transparent 49.4%, rgba(0,0,0,.07) 50%, transparent 50.6%), linear-gradient(to top left, transparent 49.4%, rgba(0,0,0,.07) 50%, transparent 50.6%)', ...none }} />
      <span style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '56%', background: c, filter: 'brightness(.94)', clipPath: 'polygon(0 0, 100% 0, 50% 100%)', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.05)', ...none }} />
      <span style={{ position: 'absolute', left: '50%', top: '56%', width: 22, height: 22, margin: '-11px 0 0 -11px', borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #C9504A, #8E2B27)', boxShadow: '0 1px 2px rgba(0,0,0,.35)', ...none }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: '6%', height: '30%', display: 'flex', alignItems: 'center', ...none }}>{label}</div>
      {hint && <Hint color={text} />}
    </div>
  )
}

function Hint({ color }) {
  return (
    <span aria-hidden="true" style={{ position: 'absolute', right: 5, top: 4, fontSize: 9, letterSpacing: '.12em', textTransform: 'uppercase', color, opacity: 0.55, fontFamily: 'Inter, sans-serif', ...none }}>tap</span>
  )
}

function Inside({ el }) {
  const msg = el.message || ''
  const size = Math.max(13, Math.min(24, Math.sqrt((el.width * el.height) / Math.max(20, msg.length || 20)) * 0.62))
  return (
    <div style={{
      position: 'absolute', inset: 0, background: '#FFFCF4', borderRadius: 3, overflow: 'hidden', ...none,
      boxShadow: '0 3px 10px rgba(0,0,0,.2), 0 0 0 1px rgba(0,0,0,.05)',
      backgroundImage: 'repeating-linear-gradient(180deg, transparent 0 21px, rgba(90,130,180,.18) 21px 22px)',
      padding: '8% 9%', display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <span style={{ fontFamily: '"Caveat", cursive', color: '#3B2F28', fontSize: size, lineHeight: 1.15, whiteSpace: 'pre-wrap', wordBreak: 'break-word', textAlign: 'center', ...none }}>
        {msg || '…'}
      </span>
    </div>
  )
}
