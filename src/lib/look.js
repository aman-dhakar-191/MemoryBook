// Shared "look" data for pages: filters, papers, frames, fonts.
// Everything here is additive: ids that already exist in saved pages keep
// exactly the same rendering they had before.

// ── Filters ─────────────────────────────────────────────────────────────────
// Each preset matches its .filter-<id> class in index.css at full strength.
// Values: grayscale/sepia 0..1, saturate/contrast/brightness 1 = unchanged,
// hue in degrees, blur in px.
const NEUTRAL = { grayscale: 0, sepia: 0, saturate: 1, contrast: 1, brightness: 1, hue: 0, blur: 0 }

export const FILTERS = [
  { id: 'none',     label: 'Normal',   fx: {} },
  { id: 'bw',       label: 'B&W',      fx: { grayscale: 1 } },
  { id: 'noir',     label: 'Noir',     fx: { grayscale: 1, contrast: 1.4, brightness: 0.9 } },
  { id: 'sepia',    label: 'Sepia',    fx: { sepia: 0.75 } },
  { id: 'golden',   label: 'Golden',   fx: { sepia: 0.3, saturate: 1.4, brightness: 1.05, contrast: 1.05 } },
  { id: 'warm',     label: 'Warm',     fx: { saturate: 1.3, hue: -15, brightness: 1.05 } },
  { id: 'rose',     label: 'Rose',     fx: { sepia: 0.22, hue: -18, saturate: 1.25, brightness: 1.04 } },
  { id: 'cool',     label: 'Cool',     fx: { saturate: 0.85, hue: 20, brightness: 1.04 } },
  { id: 'faded',    label: 'Faded',    fx: { contrast: 0.82, brightness: 1.12, saturate: 0.72 } },
  { id: 'matte',    label: 'Matte',    fx: { contrast: 0.85, brightness: 1.08, saturate: 0.85, sepia: 0.1 } },
  { id: 'retro',    label: 'Retro',    fx: { sepia: 0.18, contrast: 1.12, saturate: 0.9, hue: -6 } },
  { id: 'vivid',    label: 'Vivid',    fx: { saturate: 1.6, contrast: 1.12 } },
  { id: 'dramatic', label: 'Dramatic', fx: { contrast: 1.45, brightness: 0.88, saturate: 0.75 } },
  { id: 'blur-sm',  label: 'Blur S',   fx: { blur: 3 } },
  { id: 'blur-md',  label: 'Blur M',   fx: { blur: 8 } },
]
const FILTER_BY_ID = Object.fromEntries(FILTERS.map(f => [f.id, f]))

export const ADJUSTMENTS = [
  { key: 'brightness', label: 'Brightness' },
  { key: 'contrast',   label: 'Contrast' },
  { key: 'saturation', label: 'Saturation' },
  { key: 'warmth',     label: 'Warmth' },
]

const mix = (base, v, t) => base + (v - base) * t
const r2 = n => Math.round(n * 1000) / 1000

/**
 * CSS filter for a photo element, or undefined to leave it to the
 * .filter-<id> class (old pages with no strength or adjustments).
 *   el.filter        preset id
 *   el.filterAmount  0..100, default 100
 *   el.adjust        { brightness, contrast, saturation, warmth } each -50..50
 */
export function photoFilter(el) {
  const adj = el.adjust || {}
  const hasAdj = ADJUSTMENTS.some(a => adj[a.key])
  const amount = el.filterAmount ?? 100
  const preset = FILTER_BY_ID[el.filter || 'none']
  if (!hasAdj && amount === 100 && preset && ['none','bw','sepia','warm','cool','faded','vivid','dramatic','blur-sm','blur-md'].includes(preset.id)) {
    return undefined
  }
  const t = Math.max(0, Math.min(100, amount)) / 100
  const fx = { ...NEUTRAL, ...(preset?.fx || {}) }
  const parts = []
  const g = mix(0, fx.grayscale, t); if (g) parts.push(`grayscale(${r2(g)})`)
  const s = mix(0, fx.sepia, t); if (s) parts.push(`sepia(${r2(s)})`)
  const sat = mix(1, fx.saturate, t); if (sat !== 1) parts.push(`saturate(${r2(sat)})`)
  const h = mix(0, fx.hue, t); if (h) parts.push(`hue-rotate(${r2(h)}deg)`)
  const b = mix(1, fx.brightness, t); if (b !== 1) parts.push(`brightness(${r2(b)})`)
  const c = mix(1, fx.contrast, t); if (c !== 1) parts.push(`contrast(${r2(c)})`)
  const bl = mix(0, fx.blur, t); if (bl) parts.push(`blur(${r2(bl)}px)`)

  // Manual adjustments stack on top of the preset.
  if (adj.brightness) parts.push(`brightness(${r2(1 + adj.brightness / 100)})`)
  if (adj.contrast) parts.push(`contrast(${r2(1 + adj.contrast / 100)})`)
  if (adj.saturation) parts.push(`saturate(${r2(1 + adj.saturation / 50)})`)
  if (adj.warmth > 0) parts.push(`sepia(${r2(adj.warmth / 160)}) saturate(${r2(1 + adj.warmth / 200)})`)
  if (adj.warmth < 0) parts.push(`hue-rotate(${r2(-adj.warmth * 0.35)}deg) saturate(${r2(1 + adj.warmth / 250)})`)
  return parts.length ? parts.join(' ') : 'none'
}

// ── Papers ──────────────────────────────────────────────────────────────────
// page.background is a string: a plain colour (old pages), "paper:<id>",
// "grad:<id>" or "img:<url>" for the user's own photo.
const NOISE = (opacity, base) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 ${base} 0 0 0 0 ${base} 0 0 0 0 ${base} 0 0 0 ${opacity} 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`

export const PLAIN_PAPERS = [
  { id: '#fffdf8', label: 'Cream' }, { id: '#f8f8ff', label: 'White' },
  { id: '#fef3e8', label: 'Warm' }, { id: '#eef2ff', label: 'Sky' },
  { id: '#fdf2f8', label: 'Rose' }, { id: '#f0fdf4', label: 'Mint' },
  { id: '#1e1e2e', label: 'Night' },
]

const TEXTURES = {
  kraft: { label: 'Kraft', css: `${NOISE(0.22, 0.2)}, #c9a57a` },
  aged: { label: 'Aged', css: `${NOISE(0.12, 0.3)}, radial-gradient(120% 90% at 50% 45%, transparent 55%, rgba(120,80,30,.28)), #f1e3c4` },
  linen: { label: 'Linen', css: 'repeating-linear-gradient(0deg, rgba(120,100,70,.07) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgba(120,100,70,.07) 0 1px, transparent 1px 4px), #f4eee2' },
  dots: { label: 'Dots', css: 'radial-gradient(circle, rgba(90,70,50,.22) 1.3px, transparent 1.6px) 0 0 / 20px 20px, #fffdf8' },
  grid: { label: 'Grid', css: 'linear-gradient(rgba(70,110,160,.14) 1px, transparent 1px) 0 0 / 22px 22px, linear-gradient(90deg, rgba(70,110,160,.14) 1px, transparent 1px) 0 0 / 22px 22px, #fdfdfb' },
  lined: { label: 'Notebook', css: 'linear-gradient(90deg, transparent 52px, rgba(220,80,80,.45) 52px 54px, transparent 54px), repeating-linear-gradient(transparent 0 27px, rgba(70,110,170,.22) 27px 28px), #fffef9' },
  watercolor: { label: 'Watercolour', css: 'radial-gradient(50% 40% at 18% 20%, rgba(250,180,190,.45), transparent 70%), radial-gradient(45% 40% at 85% 30%, rgba(170,205,250,.45), transparent 70%), radial-gradient(55% 45% at 40% 90%, rgba(190,235,200,.45), transparent 70%), #fffdf8' },
  chalk: { label: 'Chalkboard', css: `${NOISE(0.18, 1)}, radial-gradient(120% 100% at 50% 40%, #2f4a3d, #1f3329)`, dark: true },
}
const GRADIENTS = {
  peach: { label: 'Peach', css: 'linear-gradient(160deg, #ffe9d6, #ffd1c1)' },
  blush: { label: 'Blush', css: 'linear-gradient(160deg, #fdf2f8, #f9d4e6)' },
  lavender: { label: 'Lavender', css: 'linear-gradient(160deg, #f3eefe, #dcd3fb)' },
  sky: { label: 'Sky', css: 'linear-gradient(180deg, #e7f3ff, #c9e2fb)' },
  mint: { label: 'Mint', css: 'linear-gradient(160deg, #effcf5, #c8eedb)' },
  sunset: { label: 'Sunset', css: 'linear-gradient(170deg, #ffd6a5, #ffadad 55%, #cdb4db)' },
  midnight: { label: 'Midnight', css: 'linear-gradient(170deg, #1d2140, #3a2c58)', dark: true },
}
export const TEXTURE_PAPERS = Object.entries(TEXTURES).map(([k, v]) => ({ id: `paper:${k}`, label: v.label }))
export const GRADIENT_PAPERS = Object.entries(GRADIENTS).map(([k, v]) => ({ id: `grad:${k}`, label: v.label }))

/** CSS `background` value for a page background string. */
export function paperCss(bg) {
  if (!bg) return '#fffdf8'
  if (bg.startsWith('paper:')) return TEXTURES[bg.slice(6)]?.css || '#fffdf8'
  if (bg.startsWith('grad:')) return GRADIENTS[bg.slice(5)]?.css || '#fffdf8'
  if (bg.startsWith('img:')) return `center / cover no-repeat url("${bg.slice(4).replace(/"/g, '%22')}"), #f4eee2`
  return bg
}

export function isDarkPaper(bg) {
  if (!bg) return false
  if (bg === '#1e1e2e') return true
  if (bg.startsWith('paper:')) return !!TEXTURES[bg.slice(6)]?.dark
  if (bg.startsWith('grad:')) return !!GRADIENTS[bg.slice(5)]?.dark
  return false
}

// ── Frames ──────────────────────────────────────────────────────────────────
export const FRAMES = [
  { id: 'none', label: 'None' }, { id: 'classic', label: 'Classic' }, { id: 'polaroid', label: 'Polaroid' },
  { id: 'tape', label: 'Washi tape' }, { id: 'corners', label: 'Photo corners' }, { id: 'torn', label: 'Torn paper' },
  { id: 'stamp', label: 'Stamp' }, { id: 'sketch', label: 'Sketch' }, { id: 'vintage', label: 'Vintage' },
  { id: 'rounded', label: 'Rounded' }, { id: 'gold', label: 'Gold' }, { id: 'neon', label: 'Neon' },
  { id: 'shadow', label: 'Shadow' }, { id: 'thin', label: 'Thin' }, { id: 'film', label: 'Film' },
  { id: 'double', label: 'Double' }, { id: 'circle', label: 'Circle' }, { id: 'oval', label: 'Oval' },
  { id: 'arch', label: 'Arch' }, { id: 'heart', label: 'Heart' }, { id: 'blob', label: 'Blob' },
  { id: 'diamond', label: 'Diamond' }, { id: 'hex', label: 'Hexagon' }, { id: 'star', label: 'Star' },
]

// ── Fonts ───────────────────────────────────────────────────────────────────
// `id` is what gets saved on the text element (old pages store these names).
export const FONTS = [
  { id: 'Inter', label: 'Clean' },
  { id: 'Playfair Display', label: 'Elegant' },
  { id: 'Lora', label: 'Book' },
  { id: 'Georgia', label: 'Georgia' },
  { id: 'Caveat', label: 'Handwritten' },
  { id: 'Dancing Script', label: 'Script' },
  { id: 'Pacifico', label: 'Retro' },
  { id: 'Amatic SC', label: 'Marker' },
  { id: 'Special Elite', label: 'Typewriter' },
  { id: 'Courier New', label: 'Courier' },
]

export const HIGHLIGHTS = [null, '#FDE68A', '#FBCFE8', '#BBF7D0', '#BAE6FD', '#FFFFFF', '#1F1A17']

// ── Album covers ────────────────────────────────────────────────────────────
// album.theme = { cover: <id>, paper: <page background for new pages> }
export const COVERS = [
  { id: 'leather', label: 'Leather', color: '#8a3f22' },
  { id: 'oxblood', label: 'Oxblood', color: '#6b1f24' },
  { id: 'rose', label: 'Rose', color: '#a2525e' },
  { id: 'plum', label: 'Plum', color: '#4e2a4a' },
  { id: 'navy', label: 'Navy', color: '#1f3354' },
  { id: 'teal', label: 'Teal', color: '#1f4f55' },
  { id: 'forest', label: 'Forest', color: '#2e4a37' },
  { id: 'olive', label: 'Olive', color: '#5b5a2c' },
  { id: 'mustard', label: 'Mustard', color: '#9c7424' },
  { id: 'charcoal', label: 'Charcoal', color: '#2c2a29' },
]

/** Inline style for an album cover; the .leather class supplies the texture. */
// Cover materials. Each is a light-and-grain layer drawn over the cover colour.
const SHADE = 'radial-gradient(120% 80% at 30% 20%, rgba(255,255,255,.10), transparent 60%), radial-gradient(90% 70% at 80% 100%, rgba(0,0,0,.35), transparent 70%)'
// A tiling SVG noise layer. `alpha` is the colour-matrix row that turns the noise
// into transparency; `rgb` 1 gives white grain, 0 black.
function noise({ type = 'fractalNoise', freq, oct = 1, size = 180, rgb = '0', alpha }) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='n'><feTurbulence type='${type}' baseFrequency='${freq}' numOctaves='${oct}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${rgb}  0 0 0 0 ${rgb}  0 0 0 0 ${rgb}  ${alpha}'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`
  return `url("data:image/svg+xml,${svg.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/"/g, "'")}")`
}

export const COVER_TEXTURES = [
  { id: 'leather', label: 'Leather', image: `${SHADE}, repeating-linear-gradient(115deg, rgba(0,0,0,.035) 0 2px, transparent 2px 5px)` },
  { id: 'linen', label: 'Linen', image: `${SHADE}, repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,.09) 0 1px, transparent 1px 3px)` },
  { id: 'canvas', label: 'Canvas', image: `${SHADE}, repeating-linear-gradient(45deg, rgba(255,255,255,.06) 0 2px, transparent 2px 4px), repeating-linear-gradient(-45deg, rgba(0,0,0,.10) 0 2px, transparent 2px 4px)` },
  { id: 'velvet', label: 'Velvet', image: 'radial-gradient(140% 100% at 20% 0%, rgba(255,255,255,.22), transparent 55%), radial-gradient(120% 90% at 100% 100%, rgba(0,0,0,.5), transparent 65%), linear-gradient(160deg, rgba(255,255,255,.06), rgba(0,0,0,.2))' },
  { id: 'suede', label: 'Suede', image: `${noise({ freq: '.85', alpha: '0 0 0 .28 0' })}, ${SHADE}` },
  { id: 'kraft', label: 'Kraft', image: `${noise({ freq: '.04 .9', oct: 2, alpha: '0 0 0 .35 -.02' })}, ${noise({ freq: '.95', alpha: '0 0 0 .3 0' })}, ${SHADE}` },
  { id: 'marble', label: 'Marble', image: `${noise({ type: 'turbulence', freq: '.006 .01', oct: 3, size: 500, rgb: '1', alpha: '-2.6 0 0 0 .4' })}, radial-gradient(70% 50% at 70% 25%, rgba(255,255,255,.12), transparent 70%), radial-gradient(80% 60% at 20% 85%, rgba(0,0,0,.30), transparent 70%)`, size: '100% 100%, auto, auto' },
  { id: 'smooth', label: 'Smooth', image: SHADE },
]

export function coverStyle(album) {
  const c = COVERS.find(x => x.id === album?.theme?.cover)
  const t = COVER_TEXTURES.find(x => x.id === album?.theme?.texture)
  if (!c && !t) return undefined
  return {
    ...(c ? { backgroundColor: c.color } : {}),
    ...(t ? { backgroundImage: t.image, backgroundSize: t.size || 'auto' } : {}),
  }
}

/** Paper for a new page in this album. */
export function defaultPaper(album) {
  return album?.theme?.paper || '#fffdf8'
}
