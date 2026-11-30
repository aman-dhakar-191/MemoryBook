// Page layouts and photo frames from the memorybook-stickers repo (see
// repoAssets.js). The built-in LAYOUTS and FRAMES stay the defaults; these are
// added after them. A repo frame is stored on a photo as `repo:<frameId>`.
//
// layouts/manifest.json: { version: 1, layouts: [{ id, label, slots }] }
//   Slots use the same page pixels as the built-ins (460 × 640):
//   photo { x, y, w, h, r?, frame? }, text { kind: 'text', x, y, w, h, font, size, align }.
// frames/manifest.json: { version: 1, frames: [{ id, label, file, window, shape? }] }
//   window is where the photo shows, in percent of the frame's box:
//   { x, y, w, h }. shape is 'rect' (default) or 'ellipse'. The SVG is drawn
//   stretched over the whole box, on top of the photo.

import { ID_RE, isSvgPath, makeCatalog, makeSvgLoader, num, text } from './repoAssets'
import { FRAMES, FONTS } from './look'

export const REPO_FRAME_PREFIX = 'repo:'
export const isRepoFrame = f => typeof f === 'string' && f.startsWith(REPO_FRAME_PREFIX)
const PAGE_W = 460, PAGE_H = 640
const BUILT_IN_FRAMES = new Set(FRAMES.map(f => f.id))
const FONT_IDS = new Set(FONTS.map(f => f.id))

export function normaliseFrames(raw) {
  const out = []
  const seen = new Set()
  for (const f of Array.isArray(raw?.frames) ? raw.frames : []) {
    if (!ID_RE.test(f?.id || '') || seen.has(f.id) || !isSvgPath(f.file)) continue
    seen.add(f.id)
    const w = f.window || {}
    const x = num(w.x, 0, 90, 10), y = num(w.y, 0, 90, 10)
    out.push({
      id: REPO_FRAME_PREFIX + f.id,
      label: text(f.label || f.id),
      file: f.file,
      window: { x, y, w: num(w.w, 10, 100 - x, 100 - 2 * x), h: num(w.h, 10, 100 - y, 100 - 2 * y) },
      shape: f.shape === 'ellipse' ? 'ellipse' : 'rect',
    })
  }
  return out
}

const frames = makeCatalog({
  path: 'frames/manifest.json',
  key: 'frames',
  normalise: normaliseFrames,
  idsOf: list => list.map(f => [f.id, f]),
})

export const useRepoFrames = frames.useList
export const getRepoFrame = frames.get
export const loadRepoFrames = frames.load

const frameSvgs = makeSvgLoader({
  key: 'frames',
  stretch: true,
  resolve: async id => frames.get(id) || (await frames.load(), frames.get(id)),
})
export const useFrameSvg = frameSvgs.useSvg

// A frame id a layout may name: a built-in one as it is, a repo one as
// `repo:<id>`. Anything else is dropped.
function slotFrame(f) {
  if (typeof f !== 'string') return undefined
  if (BUILT_IN_FRAMES.has(f)) return f
  const bare = f.startsWith(REPO_FRAME_PREFIX) ? f.slice(REPO_FRAME_PREFIX.length) : f
  return ID_RE.test(bare) ? REPO_FRAME_PREFIX + bare : undefined
}

export function normaliseLayouts(raw) {
  const out = []
  const seen = new Set()
  for (const l of Array.isArray(raw?.layouts) ? raw.layouts : []) {
    if (!ID_RE.test(l?.id || '') || seen.has(l.id) || !Array.isArray(l.slots)) continue
    seen.add(l.id)
    const slots = []
    for (const s of l.slots.slice(0, 12)) {
      if (!s || typeof s !== 'object') continue
      const x = Math.round(num(s.x, -40, PAGE_W - 20, 0)), y = Math.round(num(s.y, -40, PAGE_H - 20, 0))
      const box = { x, y, w: Math.round(num(s.w, 20, PAGE_W + 80, 200)), h: Math.round(num(s.h, 20, PAGE_H + 80, 200)) }
      const r = num(s.r, -45, 45, 0)
      if (r) box.r = r
      if (s.kind === 'text') {
        slots.push({
          kind: 'text', ...box,
          font: FONT_IDS.has(s.font) ? s.font : 'Inter',
          size: Math.round(num(s.size, 8, 120, 20)),
          align: ['left', 'center', 'right'].includes(s.align) ? s.align : 'left',
        })
      } else {
        const frame = slotFrame(s.frame)
        slots.push(frame ? { ...box, frame } : box)
      }
    }
    if (slots.some(s => s.kind !== 'text')) out.push({ id: 'repo-' + l.id, label: text(l.label || l.id), slots })
  }
  return out
}

const layouts = makeCatalog({
  path: 'layouts/manifest.json',
  key: 'layouts',
  normalise: normaliseLayouts,
  idsOf: list => list.map(l => [l.id, l]),
})

export const useRepoLayouts = layouts.useList
