import { photoFilter } from '../lib/look'
import { Sticker } from '../lib/stickers'

// Renders the content of one page element (photo, text, emoji, sticker) at its
// own size. Shared by the book view and the editor so both look identical.
export default function PageElement({ el, editing = false }) {
  if (el.type === 'photo') return <Photo el={el} />
  if (el.type === 'sticker') {
    return <div style={{ width: '100%', height: '100%', pointerEvents: 'none' }}><Sticker el={el} /></div>
  }
  if (el.type === 'emoji') {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.min(el.width, el.height) * 0.8, lineHeight: 1, userSelect: 'none', pointerEvents: 'none' }}>
        {el.content}
      </div>
    )
  }
  if (el.type === 'text') return <Text el={el} editing={editing} />
  return null
}

export function fontCss(name) {
  if (!name) return 'Inter, sans-serif'
  if (name.includes(',')) return name
  const fallback = ['Georgia', 'Playfair Display', 'Lora'].includes(name) ? 'serif'
    : ['Courier New', 'Special Elite'].includes(name) ? 'monospace'
    : ['Caveat', 'Dancing Script', 'Pacifico', 'Amatic SC'].includes(name) ? 'cursive'
    : 'sans-serif'
  return `"${name}", ${fallback}`
}

function Text({ el, editing }) {
  const content = el.content
  return (
    <div style={{
      width: '100%', height: '100%', overflow: 'hidden', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
      fontSize: el.fontSize || 16, color: el.color || '#333', fontFamily: fontCss(el.fontFamily),
      lineHeight: 1.6, textAlign: el.align || 'left', fontWeight: el.bold ? 700 : undefined,
      pointerEvents: 'none',
    }}>
      {!content && editing
        ? <span style={{ color: '#aaa', fontStyle: 'italic', fontSize: Math.min(el.fontSize || 16, 13) }}>Tap to edit…</span>
        : el.highlight
          ? <span style={{ background: el.highlight, padding: '0.06em 0.3em', borderRadius: '0.22em', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{content}</span>
          : content}
    </div>
  )
}

function Photo({ el }) {
  const frame = el.frame || 'none'
  return (
    <>
      <img src={el.imageUrl} alt=""
        className={`frame-${frame} filter-${el.filter || 'none'}`}
        draggable={false}
        style={{ width: '100%', height: '100%', objectFit: el.fit === 'cover' ? 'cover' : 'contain', display: 'block', pointerEvents: 'none', filter: photoFilter(el) }} />
      <FrameDecor frame={frame} w={el.width} h={el.height} />
    </>
  )
}

// Extra pieces some frames draw on top of the photo (tape strips, corners).
export function FrameDecor({ frame, w, h }) {
  const m = Math.min(w, h)
  if (frame === 'tape') {
    const sw = Math.max(26, Math.min(120, m * 0.42))
    const sh = sw * 0.3
    const strip = {
      position: 'absolute', width: sw, height: sh, pointerEvents: 'none',
      background: 'repeating-linear-gradient(45deg, rgba(244,166,192,.82) 0 6px, rgba(250,205,220,.82) 6px 12px)',
      boxShadow: '0 1px 2px rgba(0,0,0,.12)',
    }
    return (
      <>
        <span style={{ ...strip, left: -sw * 0.28, top: sh * 0.15, transform: 'rotate(-40deg)' }} />
        <span style={{ ...strip, right: -sw * 0.28, bottom: sh * 0.15, transform: 'rotate(-40deg)' }} />
      </>
    )
  }
  if (frame === 'corners') {
    const s = Math.max(10, Math.min(38, m * 0.16))
    const base = { position: 'absolute', width: s, height: s, background: '#2B2420', pointerEvents: 'none' }
    return (
      <>
        <span style={{ ...base, left: -1, top: -1, clipPath: 'polygon(0 0, 100% 0, 0 100%)' }} />
        <span style={{ ...base, right: -1, top: -1, clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }} />
        <span style={{ ...base, right: -1, bottom: -1, clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }} />
        <span style={{ ...base, left: -1, bottom: -1, clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }} />
      </>
    )
  }
  return null
}
