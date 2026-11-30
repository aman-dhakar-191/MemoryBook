// Page layouts, shared by the editor and auto-arrange.
// Slots are on the 460×640 page canvas; CH leaves room for the page number.

import { isRepoFrame, getRepoFrame } from './repoLooks'

export const PAGE_W = 460
export const PAGE_H = 640
const G = 10
const CH = PAGE_H - 50

const hw = Math.floor((PAGE_W - G * 3) / 2)
const hh = Math.floor((CH - G * 3) / 2)
const tw = Math.floor((PAGE_W - G * 4) / 3)
const th = Math.floor((CH - G * 4) / 3)

export const LAYOUTS = [
  { id: 'full', label: 'Full', slots: [{ x: G, y: G, w: PAGE_W - G * 2, h: CH - G * 2 }] },
  { id: 'side-by-side', label: 'Side by Side', slots: [{ x: G, y: G, w: hw, h: CH - G * 2 }, { x: G * 2 + hw, y: G, w: hw, h: CH - G * 2 }] },
  { id: 'top-bottom', label: 'Top & Bottom', slots: [{ x: G, y: G, w: PAGE_W - G * 2, h: hh }, { x: G, y: G * 2 + hh, w: PAGE_W - G * 2, h: hh }] },
  {
    id: 'featured-top', label: 'Featured Top',
    slots: [
      { x: G, y: G, w: PAGE_W - G * 2, h: Math.floor((CH - G * 3) * 0.58) },
      { x: G, y: G * 2 + Math.floor((CH - G * 3) * 0.58), w: hw, h: Math.floor((CH - G * 3) * 0.42) },
      { x: G * 2 + hw, y: G * 2 + Math.floor((CH - G * 3) * 0.58), w: hw, h: Math.floor((CH - G * 3) * 0.42) },
    ],
  },
  {
    id: 'featured-left', label: 'Featured Left',
    slots: [
      { x: G, y: G, w: Math.floor((PAGE_W - G * 3) * 0.6), h: CH - G * 2 },
      { x: G * 2 + Math.floor((PAGE_W - G * 3) * 0.6), y: G, w: Math.floor((PAGE_W - G * 3) * 0.4), h: hh },
      { x: G * 2 + Math.floor((PAGE_W - G * 3) * 0.6), y: G * 2 + hh, w: Math.floor((PAGE_W - G * 3) * 0.4), h: hh },
    ],
  },
  { id: 'grid', label: 'Grid 2×2', slots: [{ x: G, y: G, w: hw, h: hh }, { x: G * 2 + hw, y: G, w: hw, h: hh }, { x: G, y: G * 2 + hh, w: hw, h: hh }, { x: G * 2 + hw, y: G * 2 + hh, w: hw, h: hh }] },
  { id: 'three-col', label: '3 Cols', slots: [{ x: G, y: G, w: tw, h: CH - G * 2 }, { x: G * 2 + tw, y: G, w: tw, h: CH - G * 2 }, { x: G * 3 + tw * 2, y: G, w: tw, h: CH - G * 2 }] },
  { id: 'three-row', label: '3 Rows', slots: [{ x: G, y: G, w: PAGE_W - G * 2, h: th }, { x: G, y: G * 2 + th, w: PAGE_W - G * 2, h: th }, { x: G, y: G * 3 + th * 2, w: PAGE_W - G * 2, h: th }] },
  {
    id: 'featured-right', label: 'Featured Right',
    slots: [
      { x: G, y: G, w: Math.floor((PAGE_W - G * 3) * 0.4), h: hh },
      { x: G, y: G * 2 + hh, w: Math.floor((PAGE_W - G * 3) * 0.4), h: hh },
      { x: G * 2 + Math.floor((PAGE_W - G * 3) * 0.4), y: G, w: Math.floor((PAGE_W - G * 3) * 0.6), h: CH - G * 2 },
    ],
  },
  {
    id: 'two-three', label: '2 + 3',
    slots: [
      { x: G, y: G, w: hw, h: hh },
      { x: G * 2 + hw, y: G, w: hw, h: hh },
      { x: G, y: G * 2 + hh, w: tw, h: hh },
      { x: G * 2 + tw, y: G * 2 + hh, w: tw, h: hh },
      { x: G * 3 + tw * 2, y: G * 2 + hh, w: tw, h: hh },
    ],
  },
  {
    id: 'top-strip', label: 'Top + Strip',
    slots: [
      { x: G, y: G, w: PAGE_W - G * 2, h: Math.floor((CH - G * 3) * 0.62) },
      { x: G, y: G * 2 + Math.floor((CH - G * 3) * 0.62), w: tw, h: Math.floor((CH - G * 3) * 0.38) },
      { x: G * 2 + tw, y: G * 2 + Math.floor((CH - G * 3) * 0.62), w: tw, h: Math.floor((CH - G * 3) * 0.38) },
      { x: G * 3 + tw * 2, y: G * 2 + Math.floor((CH - G * 3) * 0.62), w: tw, h: Math.floor((CH - G * 3) * 0.38) },
    ],
  },
  {
    id: 'grid-3x3', label: 'Grid 3×3',
    slots: [
      { x: G,        y: G,        w: tw, h: th }, { x: G*2+tw,   y: G,        w: tw, h: th }, { x: G*3+tw*2, y: G,        w: tw, h: th },
      { x: G,        y: G*2+th,   w: tw, h: th }, { x: G*2+tw,   y: G*2+th,   w: tw, h: th }, { x: G*3+tw*2, y: G*2+th,   w: tw, h: th },
      { x: G,        y: G*3+th*2, w: tw, h: th }, { x: G*2+tw,   y: G*3+th*2, w: tw, h: th }, { x: G*3+tw*2, y: G*3+th*2, w: tw, h: th },
    ],
  },
  {
    id: 'polaroids', label: 'Polaroids',
    slots: [
      { x: 22, y: 22, w: 200, h: 236, r: -6, frame: 'polaroid' },
      { x: 238, y: 40, w: 200, h: 236, r: 5, frame: 'polaroid' },
      { x: 30, y: 300, w: 200, h: 236, r: 4, frame: 'polaroid' },
      { x: 236, y: 318, w: 200, h: 236, r: -5, frame: 'polaroid' },
    ],
  },
  {
    id: 'taped-pair', label: 'Taped pair',
    slots: [
      { x: 30, y: 36, w: 280, h: 250, r: -4, frame: 'tape' },
      { x: 150, y: 304, w: 280, h: 250, r: 3, frame: 'tape' },
    ],
  },
  {
    id: 'caption', label: 'Caption',
    slots: [
      { x: G, y: G, w: PAGE_W - G * 2, h: 440 },
      { kind: 'text', x: 30, y: 466, w: 400, h: 100, font: 'Caveat', size: 30, align: 'center' },
    ],
  },
  {
    id: 'magazine', label: 'Magazine',
    slots: [
      { x: G, y: G, w: 270, h: CH - G * 2 },
      { x: 290, y: G, w: 160, h: 200 },
      { kind: 'text', x: 292, y: 228, w: 156, h: 340, font: 'Playfair Display', size: 18, align: 'left' },
    ],
  },
  {
    id: 'heart', label: 'Heart',
    slots: [
      { x: 40, y: 26, w: 380, h: 370, frame: 'heart' },
      { kind: 'text', x: 40, y: 420, w: 380, h: 110, font: 'Dancing Script', size: 34, align: 'center' },
    ],
  },
  {
    id: 'bubbles', label: 'Bubbles',
    slots: [
      { x: 20, y: 20, w: 150, h: 150, frame: 'circle' },
      { x: 290, y: 20, w: 150, h: 150, frame: 'circle' },
      { x: 115, y: 170, w: 230, h: 230, frame: 'circle' },
      { x: 20, y: 412, w: 150, h: 150, frame: 'circle' },
      { x: 290, y: 412, w: 150, h: 150, frame: 'circle' },
    ],
  },
  // ── More layouts ──
  {
    id: 'featured-bottom', label: 'Featured Bottom',
    slots: [
      { x: G, y: G, w: hw, h: 235 },
      { x: G * 2 + hw, y: G, w: hw, h: 235 },
      { x: G, y: G * 2 + 235, w: PAGE_W - G * 2, h: 325 },
    ],
  },
  {
    id: 'grid-2x3', label: 'Grid 2×3',
    slots: [0, 1, 2].flatMap(r => [0, 1].map(c => ({ x: G + c * (hw + G), y: G + r * (th + G), w: hw, h: th }))),
  },
  {
    id: 'big-four', label: 'Big + 4',
    slots: [
      { x: G, y: G, w: 290, h: CH - G * 2 },
      ...[0, 1, 2, 3].map(i => ({ x: 310, y: G + i * 145, w: 140, h: 135 })),
    ],
  },
  {
    id: 'mosaic', label: 'Mosaic',
    slots: [
      { x: G, y: G, w: 290, h: 380 },
      { x: 310, y: G, w: 140, h: 185 },
      { x: 310, y: 205, w: 140, h: 185 },
      { x: G, y: 400, w: tw, h: 180 },
      { x: G * 2 + tw, y: 400, w: tw, h: 180 },
      { x: G * 3 + tw * 2, y: 400, w: tw, h: 180 },
    ],
  },
  {
    id: 'collage-7', label: '2 + 3 + 2',
    slots: [
      { x: G, y: G, w: hw, h: th }, { x: G * 2 + hw, y: G, w: hw, h: th },
      { x: G, y: G * 2 + th, w: tw, h: th }, { x: G * 2 + tw, y: G * 2 + th, w: tw, h: th }, { x: G * 3 + tw * 2, y: G * 2 + th, w: tw, h: th },
      { x: G, y: G * 3 + th * 2, w: hw, h: th }, { x: G * 2 + hw, y: G * 3 + th * 2, w: hw, h: th },
    ],
  },
  {
    id: 'tilted', label: 'Tilted',
    slots: [{ x: 50, y: 56, w: 360, h: 450, r: -3, frame: 'polaroid' }],
  },
  {
    id: 'film-strip', label: 'Film strip',
    slots: [18, 208, 398].map(y => ({ x: 50, y, w: 360, h: 172, frame: 'film' })),
  },
  {
    id: 'scattered', label: 'Scattered',
    slots: [
      { x: 20, y: 18, w: 180, h: 210, r: -8, frame: 'polaroid' },
      { x: 256, y: 30, w: 180, h: 210, r: 6, frame: 'polaroid' },
      { x: 136, y: 188, w: 190, h: 220, r: -2, frame: 'polaroid' },
      { x: 24, y: 362, w: 180, h: 210, r: 5, frame: 'polaroid' },
      { x: 258, y: 352, w: 180, h: 210, r: -6, frame: 'polaroid' },
    ],
  },
  {
    id: 'circle-trio', label: 'Circle trio',
    slots: [
      { x: 30, y: 22, w: 200, h: 200, frame: 'circle' },
      { x: 230, y: 196, w: 200, h: 200, frame: 'circle' },
      { x: 30, y: 370, w: 200, h: 200, frame: 'circle' },
    ],
  },
  {
    id: 'arches', label: 'Arches',
    slots: [
      { x: 14, y: 40, w: 136, h: 300, frame: 'arch' },
      { x: 162, y: 40, w: 136, h: 300, frame: 'arch' },
      { x: 310, y: 40, w: 136, h: 300, frame: 'arch' },
      { kind: 'text', x: 30, y: 384, w: 400, h: 140, font: 'Playfair Display', size: 26, align: 'center' },
    ],
  },
  {
    id: 'journal', label: 'Journal',
    slots: [
      { x: 36, y: 30, w: 300, h: 290, r: -3, frame: 'tape' },
      { x: 250, y: 306, w: 180, h: 214, r: 6, frame: 'polaroid' },
      { kind: 'text', x: 30, y: 356, w: 206, h: 200, font: 'Caveat', size: 24, align: 'left' },
    ],
  },
  {
    id: 'postcard', label: 'Postcard',
    slots: [
      { x: 40, y: 40, w: 380, h: 280, r: -2, frame: 'stamp' },
      { x: 300, y: 360, w: 130, h: 170, r: 4, frame: 'corners' },
      { kind: 'text', x: 44, y: 356, w: 236, h: 190, font: 'Special Elite', size: 17, align: 'left' },
    ],
  },
  {
    id: 'washi-grid', label: 'Washi grid',
    slots: [
      { x: 24, y: 24, w: 196, h: 250, r: -2, frame: 'tape' },
      { x: 240, y: 30, w: 196, h: 250, r: 2, frame: 'tape' },
      { x: 26, y: 306, w: 196, h: 250, r: 2, frame: 'tape' },
      { x: 242, y: 300, w: 196, h: 250, r: -2, frame: 'tape' },
    ],
  },
  {
    id: 'polaroid-pair', label: 'Polaroid pair',
    slots: [
      { x: 30, y: 40, w: 250, h: 300, r: -7, frame: 'polaroid' },
      { x: 180, y: 250, w: 250, h: 300, r: 5, frame: 'polaroid' },
    ],
  },
  {
    id: 'story', label: 'Story',
    slots: [
      { x: G, y: G, w: PAGE_W - G * 2, h: 250 },
      { kind: 'text', x: 30, y: 270, w: 400, h: 66, font: 'Lora', size: 20, align: 'center' },
      { x: G, y: 346, w: PAGE_W - G * 2, h: 234 },
    ],
  },
]

export function LayoutPreview({ slots }) {
  const W = 54, H = 75
  const sx = W / PAGE_W, sy = H / PAGE_H
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }} aria-hidden="true">
      <rect width={W} height={H} fill="#FDFAF4" rx={3} />
      {slots.map((s, i) => {
        const x = s.x * sx, y = s.y * sy, w = s.w * sx, h = s.h * sy
        const t = s.r ? `rotate(${s.r} ${x + w / 2} ${y + h / 2})` : undefined
        if (s.kind === 'text') {
          return (
            <g key={i} fill="#B9A887">
              {[0.2, 0.45, 0.7].map(f => <rect key={f} x={x + w * 0.12} y={y + h * f} width={w * (f === 0.7 ? 0.5 : 0.76)} height={1.6} rx={0.8} />)}
            </g>
          )
        }
        if (s.frame === 'circle' || s.frame === 'heart') {
          return <ellipse key={i} cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill="#CDB38A" />
        }
        if (s.frame === 'arch') {
          return <path key={i} d={`M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h} Z`} fill="#CDB38A" />
        }
        if (isRepoFrame(s.frame)) {
          const win = getRepoFrame(s.frame)?.window || { x: 8, y: 8, w: 84, h: 84 }
          const ix = x + w * win.x / 100, iy = y + h * win.y / 100, iw = w * win.w / 100, ih = h * win.h / 100
          return (
            <g key={i} transform={t}>
              <rect x={x} y={y} width={w} height={h} fill="#F3EBDD" stroke="#D8C8AA" strokeWidth={0.5} rx={1} />
              {getRepoFrame(s.frame)?.shape === 'ellipse'
                ? <ellipse cx={ix + iw / 2} cy={iy + ih / 2} rx={iw / 2} ry={ih / 2} fill="#CDB38A" />
                : <rect x={ix} y={iy} width={iw} height={ih} fill="#CDB38A" />}
            </g>
          )
        }
        if (s.frame === 'film') {
          return (
            <g key={i}>
              <rect x={x - 1.5} y={y - 1} width={w + 3} height={h + 2} fill="#2B2420" rx={1} />
              <rect x={x + 2} y={y + 1} width={w - 4} height={h - 2} fill="#CDB38A" />
            </g>
          )
        }
        return (
          <g key={i} transform={t}>
            {(s.frame === 'polaroid' || s.frame === 'tape' || s.frame === 'stamp' || s.frame === 'corners') && <rect x={x - 1} y={y - 1} width={w + 2} height={h + 3} fill="#fff" stroke="#E3D8C4" strokeWidth={0.4} />}
            <rect x={x} y={y} width={w} height={h} fill="#CDB38A" rx={1.5} />
          </g>
        )
      })}
    </svg>
  )
}

// ── Auto-arrange ────────────────────────────────────────────────────────────
// Lays many photos out across new pages. Text slots are left out, so only
// layouts made of photos alone are used.
const photoSlots = l => l.slots.filter(s => s.kind !== 'text')
const POOLS = {
  clean: ['full', 'side-by-side', 'top-bottom', 'featured-top', 'featured-left', 'featured-right', 'featured-bottom', 'three-col', 'three-row', 'grid', 'top-strip', 'two-three', 'grid-2x3', 'mosaic', 'big-four', 'collage-7', 'grid-3x3'],
  scrapbook: ['tilted', 'taped-pair', 'polaroid-pair', 'film-strip', 'circle-trio', 'polaroids', 'washi-grid', 'scattered', 'bubbles'],
}
const PATTERNS = {
  clean: [3, 4, 2, 5, 1, 4, 3, 6],
  scrapbook: [3, 2, 4, 1, 5, 2, 3],
}
const byId = Object.fromEntries(LAYOUTS.map(l => [l.id, l]))

/** Split n photos into page-sized groups. perPage is a number, or 'auto' for a mix. */
export function chunkSizes(n, perPage, style = 'clean') {
  const sizes = []
  let left = n, i = 0
  const pattern = PATTERNS[style] || PATTERNS.clean
  while (left > 0) {
    let k = perPage === 'auto' ? pattern[i++ % pattern.length] : perPage
    // Don't strand a single photo on the last page of a mixed run.
    if (perPage === 'auto' && left - k === 1) k += 1
    k = Math.min(k, left)
    sizes.push(k)
    left -= k
  }
  return sizes
}

// Cost of putting photos (aspect ratios) into slots: pair widest with widest.
function fitCost(aspects, slots) {
  const a = [...aspects].sort((x, y) => x - y)
  const s = slots.map(sl => sl.w / sl.h).sort((x, y) => x - y)
  return a.reduce((sum, v, i) => sum + Math.abs(Math.log(v / s[i])), 0) / a.length
}

/**
 * Plan pages for a list of photos [{ aspect }].
 * Returns [{ layout, slots: [{ slot, index }] }] where index points into photos.
 */
export function planPages(photos, { perPage = 'auto', style = 'clean' } = {}) {
  const sizes = chunkSizes(photos.length, perPage, style)
  const plan = []
  let start = 0, prevId = null
  const uses = {}
  for (const size of sizes) {
    const group = photos.slice(start, start + size).map((p, j) => ({ ...p, index: start + j }))
    start += size
    let pool = (POOLS[style] || POOLS.clean).map(id => byId[id]).filter(l => photoSlots(l).length === size)
    if (!pool.length) pool = POOLS.clean.map(id => byId[id]).filter(l => photoSlots(l).length === size)
    let best = null, bestCost = Infinity
    for (const l of pool) {
      const cost = fitCost(group.map(p => p.aspect || 1), photoSlots(l)) + (l.id === prevId ? 0.5 : 0) + 0.25 * (uses[l.id] || 0)
      if (cost < bestCost) { best = l; bestCost = cost }
    }
    // Hand photos to slots: widest photo to the widest slot, keeping page order otherwise.
    const slots = photoSlots(best)
    const slotOrder = slots.map((s, i) => ({ i, a: s.w / s.h })).sort((x, y) => x.a - y.a)
    const photoOrder = [...group].sort((x, y) => (x.aspect || 1) - (y.aspect || 1))
    const assigned = slots.map(() => null)
    slotOrder.forEach((so, k) => { assigned[so.i] = photoOrder[k].index })
    plan.push({ layout: best, slots: slots.map((slot, i) => ({ slot, index: assigned[i] })) })
    prevId = best.id
    uses[best.id] = (uses[best.id] || 0) + 1
  }
  return plan
}

/** Turn one planned page into saved page elements. */
export function planToElements(page, photoFor, makeId) {
  return page.slots.map(({ slot, index }) => {
    const p = photoFor(index)
    return {
      id: makeId(), type: 'photo', imageUrl: p.url, ...(p.path ? { storagePath: p.path } : {}), ...(p.extra || {}),
      frame: slot.frame || 'none', filter: 'none', fit: 'cover',
      x: slot.x, y: slot.y, width: slot.w, height: slot.h, rotation: slot.r || 0,
    }
  })
}
