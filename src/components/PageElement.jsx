import { photoFilter } from '../lib/look'
import { Sticker } from '../lib/stickers'
import { isRepoFrame, getRepoFrame, useRepoFrames, useFrameSvg } from '../lib/repoLooks'
import NoteElement from './NoteElement'
import MapElement from './MapElement'
import MusicCard from './MusicCard'

// Renders the content of one page element (photo, text, emoji, sticker) at its
// own size. Shared by the book view and the editor so both look identical.
export default function PageElement({ el, editing = false, interactive = false }) {
  if (el.type === 'photo') return <><Photo el={el} /><TapeDecor tape={el.tape} w={el.width} h={el.height} /></>
  if (el.type === 'note') return <NoteElement el={el} interactive={interactive} />
  if (el.type === 'music') return <MusicCard el={el} interactive={interactive} />
  if (el.type === 'map') return <><MapElement el={el} /><TapeDecor tape={el.tape} w={el.width} h={el.height} /></>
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

// How a photo sits inside its box when it fills it: cropX and cropY (0 to 100,
// where in the photo the box looks) and cropZoom (1 or more). Older photos have
// none of these and stay centred, as before.
export function cropStyle(el) {
  if (el.fit !== 'cover') return { objectFit: 'contain' }
  const x = el.cropX ?? 50, y = el.cropY ?? 50, z = el.cropZoom || 1
  return {
    objectFit: 'cover',
    objectPosition: `${x}% ${y}%`,
    ...(z > 1 ? { transform: `scale(${z})`, transformOrigin: `${x}% ${y}%` } : {}),
  }
}

function Photo({ el }) {
  if (isRepoFrame(el.frame)) return <RepoFramedPhoto el={el} />
  const frame = el.frame || 'none'
  const zoomed = el.fit === 'cover' && (el.cropZoom || 1) > 1
  // A zoomed photo is drawn inside the frame, so the frame's border stays put
  // while the picture grows behind it.
  return (
    <>
      {zoomed ? (
        <div className={`frame-${frame} filter-${el.filter || 'none'}`}
          style={{ width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'none', filter: photoFilter(el) }}>
          <img src={el.imageUrl} alt="" draggable={false}
            style={{ width: '100%', height: '100%', display: 'block', ...cropStyle(el) }} />
        </div>
      ) : (
        <img src={el.imageUrl} alt=""
          className={`frame-${frame} filter-${el.filter || 'none'}`}
          draggable={false}
          style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none', filter: photoFilter(el), ...cropStyle(el) }} />
      )}
      <FrameDecor frame={frame} w={el.width} h={el.height} />
    </>
  )
}

// A frame drawn from the repo: the photo shows through the frame's window and
// the frame's SVG is drawn over the whole box. Until the frame is known (first
// visit offline), the photo fills the box.
function RepoFramedPhoto({ el }) {
  return (
    <RepoFrame frame={el.frame}>
      <img src={el.imageUrl} alt="" draggable={false}
        className={`filter-${el.filter || 'none'}`}
        style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none', filter: photoFilter(el), ...cropStyle({ ...el, fit: el.fit || 'cover' }) }} />
    </RepoFrame>
  )
}

// Puts `children` (a photo, or a placeholder) in a repo frame's window, with
// the frame drawn on top. Also used by the frame picker and placeholders.
export function RepoFrame({ frame, children }) {
  useRepoFrames()
  const def = getRepoFrame(frame)
  const svg = useFrameSvg(def ? frame : null)
  const win = def?.window || { x: 0, y: 0, w: 100, h: 100 }
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', pointerEvents: 'none' }}>
      <div style={{
        position: 'absolute', left: `${win.x}%`, top: `${win.y}%`, width: `${win.w}%`, height: `${win.h}%`,
        overflow: 'hidden', borderRadius: def?.shape === 'ellipse' ? '50%' : 0,
      }}>
        {children}
      </div>
      {svg && <span aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'block' }} dangerouslySetInnerHTML={{ __html: svg }} />}
    </div>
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

// Washi tape over any photo or map: a few strips with torn ends.
// tape = { look: <TAPES id>, place: 'corners' | 'top' | 'sides' | 'one' }
export const TAPES = [
  { id: 'rose', label: 'Rose', bg: 'repeating-linear-gradient(45deg, rgba(240,160,185,.85) 0 6px, rgba(250,205,220,.85) 6px 12px)' },
  { id: 'mint', label: 'Mint', bg: 'rgba(168,214,190,.82)' },
  { id: 'kraft', label: 'Kraft', bg: 'linear-gradient(90deg, rgba(196,160,112,.9), rgba(214,182,136,.9))' },
  { id: 'grid', label: 'Grid', bg: 'linear-gradient(rgba(255,255,255,.55) 1px, transparent 1px) 0 0 / 7px 7px, linear-gradient(90deg, rgba(255,255,255,.55) 1px, transparent 1px) 0 0 / 7px 7px, rgba(130,170,210,.8)' },
  { id: 'dots', label: 'Dots', bg: 'radial-gradient(circle, rgba(255,255,255,.85) 1.4px, transparent 1.8px) 0 0 / 8px 8px, rgba(236,190,90,.85)' },
  { id: 'night', label: 'Night', bg: 'radial-gradient(circle, rgba(255,240,180,.9) 1px, transparent 1.6px) 0 0 / 9px 9px, rgba(52,58,92,.88)' },
  { id: 'clear', label: 'Clear', bg: 'rgba(255,255,255,.5)' },
]
export const TAPE_PLACES = [
  { id: 'corners', label: 'Two corners' },
  { id: 'top', label: 'Top' },
  { id: 'sides', label: 'Both sides' },
  { id: 'one', label: 'One corner' },
]
const TORN = 'polygon(3% 0, 97% 0, 100% 18%, 96% 36%, 100% 55%, 97% 76%, 100% 100%, 3% 100%, 0 82%, 4% 63%, 0 44%, 3% 24%, 0 6%)'

export function TapeDecor({ tape, w, h }) {
  if (!tape) return null
  const look = TAPES.find(t => t.id === tape.look) || TAPES[0]
  const m = Math.min(w, h)
  const sw = Math.max(30, Math.min(130, m * 0.4))
  const sh = Math.max(12, sw * 0.32)
  const strip = (key, style) => (
    <span key={key} aria-hidden="true" style={{
      position: 'absolute', width: sw, height: sh, background: look.bg, clipPath: TORN, pointerEvents: 'none',
      boxShadow: '0 1px 2px rgba(0,0,0,.12)', opacity: 0.95, ...style,
    }} />
  )
  const place = tape.place || 'corners'
  if (place === 'top') return strip('t', { left: w / 2 - sw / 2, top: -sh * 0.45, transform: 'rotate(-3deg)' })
  if (place === 'sides') return <>{strip('l', { left: -sw * 0.35, top: h / 2 - sh / 2, transform: 'rotate(88deg)' })}{strip('r', { right: -sw * 0.35, top: h / 2 - sh / 2, transform: 'rotate(-86deg)' })}</>
  if (place === 'one') return strip('o', { right: -sw * 0.3, top: sh * 0.1, transform: 'rotate(38deg)' })
  return (
    <>
      {strip('a', { left: -sw * 0.3, top: sh * 0.1, transform: 'rotate(-38deg)' })}
      {strip('b', { right: -sw * 0.3, bottom: sh * 0.1, transform: 'rotate(-38deg)' })}
    </>
  )
}
