import { useEffect, useRef, useState } from 'react'
import { v4 as uuid } from 'uuid'
import Sheet from '../ui/Sheet'
import Icon from '../ui/Icon'
import { MapView, MAP_LOOKS, MIN_ZOOM, MAX_ZOOM, project, unproject, searchPlaces } from './MapElement'

const FRAMES = [
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'white', label: 'White border' },
  { id: 'none', label: 'No border' },
]

// Editing a map: search a place or drag the map, tap to drop a pin, name it.
export default function MapSheet({ el, onChange, onClose }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState(null)
  const lastPlace = useRef('')
  const drag = useRef(null)

  const w = 320
  const h = Math.round(Math.max(150, Math.min(260, w * el.height / el.width)))
  const z = Math.round(el.zoom ?? 4)
  const center = el.center || { lat: 0, lng: 0 }
  const pins = el.pins || []

  async function search(e) {
    e.preventDefault()
    const text = q.trim()
    if (!text) return
    setSearching(true); setError(null)
    try {
      const list = await searchPlaces(text)
      setResults(list)
      if (!list.length) setError(`Nothing found for “${text}”. Try another spelling, or drag the map and tap to drop a pin.`)
    } catch {
      setResults(null)
      setError("The place search didn't answer. Drag the map and tap to drop a pin instead.")
    } finally { setSearching(false) }
  }

  function pickPlace(p, withPin) {
    // "Go" remembers the name, so the next tap on the map pins it with that name.
    lastPlace.current = withPin ? '' : p.name
    const next = { center: { lat: p.lat, lng: p.lng }, zoom: p.zoom }
    if (withPin) next.pins = [...pins, { id: uuid(), lat: p.lat, lng: p.lng, label: p.name.slice(0, 40) }]
    onChange(next)
    setResults(null)
  }

  function down(e) {
    e.currentTarget.setPointerCapture(e.pointerId)
    const c = project(center.lat, center.lng, z)
    drag.current = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, moved: false }
  }
  function move(e) {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 6) return
    d.moved = true
    onChange({ center: unproject(d.cx - dx, d.cy - dy, z) })
  }
  function up(e) {
    const d = drag.current
    drag.current = null
    if (!d || d.moved) return
    // A tap: drop a pin where it landed.
    const r = e.currentTarget.getBoundingClientRect()
    const c = project(center.lat, center.lng, z)
    const at = unproject(c.x + (e.clientX - r.left) * (w / r.width) - w / 2, c.y + (e.clientY - r.top) * (h / r.height) - h / 2, z)
    onChange({ pins: [...pins, { id: uuid(), lat: at.lat, lng: at.lng, label: lastPlace.current.slice(0, 40) }] })
    lastPlace.current = ''
  }

  const zoomTo = n => onChange({ zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, n)) })
  const setPin = (id, patch) => onChange({ pins: pins.map(p => (p.id === id ? { ...p, ...patch } : p)) })

  return (
    <Sheet title="Map" subtitle="Search a place or drag the map. Tap the map to drop a pin." onClose={onClose} clearScrim>
      <div className="max-h-[62vh] overflow-y-auto px-4 pb-4">
        <form onSubmit={search} className="flex gap-2">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="A city, beach, café…" aria-label="Search a place"
            className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-night-950/60 px-3 text-paper-50 focus:outline-none focus:ring-2 focus:ring-brass-400/40" />
          <button type="submit" disabled={searching || !q.trim()} className="btn btn-md btn-brass">{searching ? 'Looking…' : 'Search'}</button>
        </form>
        {error && <p role="alert" className="mt-2 text-xs text-danger-400">{error}</p>}
        {results?.length > 0 && (
          <ul className="mt-2 overflow-hidden rounded-xl border border-white/10">
            {results.map((p, i) => (
              <li key={i} className="flex items-center gap-2 border-b border-white/5 px-3 py-2 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-paper-50">{p.name}</p>
                  <p className="truncate text-2xs text-paper-300/60">{p.detail}</p>
                </div>
                <button type="button" className="btn btn-sm btn-ghost-dark" onClick={() => pickPlace(p, false)}>Go</button>
                <button type="button" className="btn btn-sm btn-brass" onClick={() => pickPlace(p, true)}>Pin</button>
              </li>
            ))}
          </ul>
        )}

        <div className="relative mx-auto mt-3 overflow-hidden rounded-lg ring-1 ring-white/15" style={{ width: '100%', maxWidth: w, aspectRatio: `${w} / ${h}` }}>
          <div role="application" aria-label="Map. Drag to move, tap to drop a pin."
            style={{ width: '100%', height: '100%', touchAction: 'none', cursor: 'crosshair' }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null }}>
            <ScaledMap w={w} h={h}>
              <MapView center={center} zoom={z} pins={pins} w={w} h={h} look={el.look} />
            </ScaledMap>
          </div>
          <div className="absolute right-2 top-2 flex flex-col overflow-hidden rounded-lg bg-night-800/90 shadow-float">
            <button type="button" aria-label="Zoom in" disabled={z >= MAX_ZOOM} onClick={() => zoomTo(z + 1)} className="flex h-9 w-9 items-center justify-center text-paper-50 disabled:opacity-40"><Icon name="plus" size={18} /></button>
            <button type="button" aria-label="Zoom out" disabled={z <= MIN_ZOOM} onClick={() => zoomTo(z - 1)} className="flex h-9 w-9 items-center justify-center border-t border-white/10 text-paper-50 disabled:opacity-40"><Icon name="minus" size={18} /></button>
          </div>
        </div>

        {pins.length > 0 && (
          <>
            <p className="mb-1.5 mt-4 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">Pins</p>
            <ul className="space-y-1.5">
              {pins.map((p, i) => (
                <li key={p.id} className="flex items-center gap-2">
                  <Icon name="pin" size={18} className="shrink-0 text-danger-400" />
                  <input value={p.label || ''} maxLength={40} onChange={e => setPin(p.id, { label: e.target.value })}
                    placeholder={`Name pin ${i + 1}`} aria-label={`Name of pin ${i + 1}`}
                    className="h-10 min-w-0 flex-1 rounded-lg border border-white/15 bg-night-950/60 px-3 text-sm text-paper-50 focus:outline-none focus:ring-2 focus:ring-brass-400/40" />
                  <button type="button" aria-label={`Remove pin ${i + 1}`} onClick={() => onChange({ pins: pins.filter(x => x.id !== p.id) })}
                    className="icon-btn btn-ghost-dark h-10 w-10"><Icon name="close" size={18} /></button>
                </li>
              ))}
            </ul>
          </>
        )}

        <p className="mb-1.5 mt-4 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">Look</p>
        <div className="flex flex-wrap gap-1.5">
          {MAP_LOOKS.map(l => (
            <button key={l.id} type="button" className="chip" aria-pressed={(el.look || 'vintage') === l.id} onClick={() => onChange({ look: l.id })}>{l.label}</button>
          ))}
          <span className="mx-1 w-px self-stretch bg-white/10" />
          {FRAMES.map(f => (
            <button key={f.id} type="button" className="chip" aria-pressed={(el.frame || 'none') === f.id} onClick={() => onChange({ frame: f.id })}>{f.label}</button>
          ))}
        </div>
        {el.frame === 'polaroid' && (
          <input value={el.caption || ''} maxLength={40} onChange={e => onChange({ caption: e.target.value })}
            placeholder="Words under the map (optional)" aria-label="Words under the map"
            className="mt-3 h-10 w-full rounded-lg border border-white/15 bg-night-950/60 px-3 text-sm text-paper-50 focus:outline-none focus:ring-2 focus:ring-brass-400/40" />
        )}
      </div>
    </Sheet>
  )
}

// Draws a w × h map scaled to whatever width the sheet gives it.
function ScaledMap({ w, h, children }) {
  const ref = useRef(null)
  const [k, setK] = useState(1)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const fit = () => { const next = node.clientWidth / w; if (next) setK(next) }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(node)
    return () => ro.disconnect()
  }, [w])
  return (
    <div ref={ref} style={{ width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'none' }}>
      <div style={{ width: w, height: h, transform: `scale(${k})`, transformOrigin: 'top left' }}>{children}</div>
    </div>
  )
}
