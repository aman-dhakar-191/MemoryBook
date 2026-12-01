// A small map drawn from OpenStreetMap tiles, with pins placed by hand.
//
// el = { type: 'map', center: { lat, lng }, zoom, pins: [{ id, lat, lng, label }], look: 'vintage' | 'plain' }
//
// The map is just tile pictures laid side by side (Web Mercator), so it needs
// no map library and prints like any other picture.

export const TILE = 256
export const MIN_ZOOM = 2
export const MAX_ZOOM = 17
export const TILE_URL = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`

export function newMap(x = 70, y = 150) {
  return {
    type: 'map', look: 'vintage', zoom: 4,
    center: { lat: 22.5, lng: 79 }, pins: [],
    x, y, width: 320, height: 240, rotation: 0, frame: 'polaroid',
  }
}

/** World pixel position of a place at a zoom level. */
export function project(lat, lng, z) {
  const size = TILE * 2 ** z
  const s = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180)
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size,
  }
}

/** The place at a world pixel position. */
export function unproject(x, y, z) {
  const size = TILE * 2 ** z
  const lng = (x / size) * 360 - 180
  const n = Math.PI - (2 * Math.PI * y) / size
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: ((lng + 540) % 360) - 180 }
}

const LOOKS = {
  vintage: 'sepia(.55) saturate(.8) contrast(.95) brightness(1.03)',
  plain: 'none',
  dusk: 'grayscale(.35) hue-rotate(185deg) saturate(.7) brightness(.95)',
}
export const MAP_LOOKS = [
  { id: 'vintage', label: 'Old paper' },
  { id: 'plain', label: 'Plain' },
  { id: 'dusk', label: 'Dusk' },
]

/** The tiles and pins of a map of size w × h. Shared by the page and the editor's picker. */
export function MapView({ center, zoom, pins = [], w, h, look = 'vintage', pinScale = 1, showLabels = true }) {
  const z = Math.round(zoom)
  const c = project(center.lat, center.lng, z)
  const left = c.x - w / 2, top = c.y - h / 2
  const n = 2 ** z
  const tiles = []
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + h) / TILE); ty++) {
    if (ty < 0 || ty >= n) continue
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
      const wx = ((tx % n) + n) % n
      tiles.push(
        <img key={`${tx}.${ty}`} src={TILE_URL(z, wx, ty)} alt="" crossOrigin="anonymous" draggable={false}
          style={{ position: 'absolute', left: tx * TILE - left, top: ty * TILE - top, width: TILE, height: TILE, maxWidth: 'none', pointerEvents: 'none' }} />,
      )
    }
  }
  const pinSize = Math.max(16, Math.min(34, Math.min(w, h) * 0.11)) * pinScale
  return (
    <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden', background: '#E9E1CF', pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, filter: LOOKS[look] || 'none' }}>{tiles}</div>
      {pins.map(p => {
        const pp = project(p.lat, p.lng, z)
        let px = pp.x - left
        // A pin across the date line from the map's middle: draw the nearer copy.
        const world = TILE * n
        if (px < -world / 2) px += world
        if (px > world / 2 + w) px -= world
        const py = pp.y - top
        return (
          <div key={p.id} style={{ position: 'absolute', left: px, top: py, pointerEvents: 'none' }}>
            <svg width={pinSize} height={pinSize * 1.3} viewBox="0 0 24 31" style={{ position: 'absolute', left: -pinSize / 2, top: -pinSize * 1.3, filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,.35))' }}>
              <path d="M12 30s-10-10.6-10-18a10 10 0 0120 0c0 7.4-10 18-10 18z" fill="#C9504A" stroke="#7E2B26" strokeWidth="1.2" />
              <circle cx="12" cy="12" r="4" fill="#FFF6E8" />
            </svg>
            {showLabels && p.label && (
              <span style={{
                position: 'absolute', left: pinSize * 0.45, top: -pinSize * 1.25, whiteSpace: 'nowrap',
                fontFamily: '"Caveat", cursive', fontSize: Math.max(13, pinSize * 0.72), lineHeight: 1, color: '#3B2F28',
                background: 'rgba(255,250,238,.88)', padding: '1px 6px 2px', borderRadius: 3, boxShadow: '0 1px 2px rgba(0,0,0,.18)',
              }}>{p.label}</span>
            )}
          </div>
        )
      })}
      <span style={{ position: 'absolute', right: 3, bottom: 2, fontSize: 8, lineHeight: 1, color: 'rgba(40,30,20,.7)', background: 'rgba(255,255,255,.6)', padding: '1px 3px', borderRadius: 2, fontFamily: 'Inter, sans-serif' }}>
        © OpenStreetMap
      </span>
    </div>
  )
}

/** A map element on a page, drawn at the element's own size. */
export default function MapElement({ el }) {
  const frame = el.frame || 'none'
  const pad = frame === 'polaroid' ? { t: 8, r: 8, b: 26, l: 8 } : frame === 'white' ? { t: 7, r: 7, b: 7, l: 7 } : { t: 0, r: 0, b: 0, l: 0 }
  const w = Math.max(10, el.width - pad.l - pad.r), h = Math.max(10, el.height - pad.t - pad.b)
  return (
    <div style={{
      width: '100%', height: '100%', position: 'relative', pointerEvents: 'none',
      background: frame === 'none' ? 'transparent' : '#FFFDF8',
      boxShadow: frame === 'none' ? '0 1px 4px rgba(0,0,0,.18)' : '0 2px 8px rgba(0,0,0,.2)',
      padding: `${pad.t}px ${pad.r}px ${pad.b}px ${pad.l}px`,
    }}>
      <MapView center={el.center || { lat: 0, lng: 0 }} zoom={el.zoom ?? 3} pins={el.pins || []} w={w} h={h} look={el.look} />
      {frame === 'polaroid' && el.caption && (
        <span style={{ position: 'absolute', left: 0, right: 0, bottom: 4, textAlign: 'center', fontFamily: '"Caveat", cursive', fontSize: 17, color: '#3B2F28', lineHeight: 1 }}>{el.caption}</span>
      )}
    </div>
  )
}

/** Places for a search, from OpenStreetMap's Nominatim. Called only when the person presses Search. */
export async function searchPlaces(q, signal) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=${encodeURIComponent(q)}`
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`search failed (${res.status})`)
  const list = await res.json()
  return list.map(p => ({
    name: p.name || p.display_name.split(',')[0],
    detail: p.display_name,
    lat: +p.lat, lng: +p.lon,
    zoom: zoomFor(p),
  }))
}

function zoomFor(p) {
  const bb = p.boundingbox?.map(Number)
  if (!bb || bb.length !== 4) return 12
  const span = Math.max(Math.abs(bb[1] - bb[0]), Math.abs(bb[3] - bb[2]))
  if (span > 20) return 4
  if (span > 6) return 6
  if (span > 2) return 8
  if (span > 0.5) return 10
  if (span > 0.1) return 12
  if (span > 0.02) return 14
  return 15
}
