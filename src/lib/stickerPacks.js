// Extra sticker packs, loaded from the public memorybook-stickers repo.
//
// The repo holds manifest.json plus one SVG file per sticker. The built-in
// stickers in stickers.jsx stay the default set; packs are added on top, so
// the picker still works when GitHub can't be reached.
//
// A pack sticker is stored on a page as `pack:<packId>/<stickerId>`.
// Every SVG is cleaned (allowlisted tags and attributes, ids renamed) before
// it is drawn inline, and the cleaned copy is kept in localStorage so pages
// that use it still show offline.

import { useEffect, useState } from 'react'

export const PACKS_REPO = 'aman-dhakar-191/memorybook-stickers'
const BASE = `https://raw.githubusercontent.com/${PACKS_REPO}/main/`
const MANIFEST_KEY = 'mb.stickerPacks.manifest.v1'
const SVG_KEY = id => `mb.stickerPacks.svg.v1:${id}`
const MANIFEST_TTL = 10 * 60 * 1000
const MAX_SVG_BYTES = 200 * 1024
const ID_RE = /^[a-z0-9][a-z0-9-]{0,40}$/
const FILE_RE = /^[A-Za-z0-9][A-Za-z0-9_\-/]{0,120}\.svg$/

export const PACK_PREFIX = 'pack:'
export const isPackSticker = id => typeof id === 'string' && id.startsWith(PACK_PREFIX)

// ── Storage helpers (storage can be missing or full) ──
function readStore(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* ignore */ }
}

// ── Manifest ──
function clampSize(n) {
  const v = Number(n)
  return Number.isFinite(v) ? Math.min(240, Math.max(32, Math.round(v))) : 100
}

// Keeps only well-formed packs and stickers from the raw manifest.
export function normaliseManifest(raw) {
  const packs = []
  const seen = new Set()
  for (const p of Array.isArray(raw?.packs) ? raw.packs : []) {
    if (!ID_RE.test(p?.id || '') || seen.has(p.id)) continue
    seen.add(p.id)
    const ids = new Set()
    const stickers = []
    for (const s of Array.isArray(p.stickers) ? p.stickers : []) {
      if (!ID_RE.test(s?.id || '') || ids.has(s.id)) continue
      if (!FILE_RE.test(s.file || '') || s.file.includes('..')) continue
      ids.add(s.id)
      stickers.push({
        id: `${PACK_PREFIX}${p.id}/${s.id}`,
        label: String(s.label || s.id).slice(0, 40),
        w: clampSize(s.w), h: clampSize(s.h),
        file: s.file,
      })
    }
    if (stickers.length) packs.push({ id: p.id, name: String(p.name || p.id).slice(0, 40), stickers })
  }
  return packs
}

let manifestPromise = null
let packsCache = readStore(MANIFEST_KEY)?.packs || []
const byId = new Map()
function index(packs) {
  byId.clear()
  for (const p of packs) for (const s of p.stickers) byId.set(s.id, s)
}
index(packsCache)

export function loadPacks() {
  const stored = readStore(MANIFEST_KEY)
  if (stored && Date.now() - stored.at < MANIFEST_TTL) return Promise.resolve(stored.packs)
  if (!manifestPromise) {
    manifestPromise = fetch(`${BASE}manifest.json`, { cache: 'no-cache' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(raw => {
        const packs = normaliseManifest(raw)
        writeStore(MANIFEST_KEY, { at: Date.now(), packs })
        packsCache = packs
        index(packs)
        return packs
      })
      .catch(() => packsCache)
      .finally(() => { manifestPromise = null })
  }
  return manifestPromise
}

export function useStickerPacks() {
  const [packs, setPacks] = useState(packsCache)
  useEffect(() => {
    let live = true
    loadPacks().then(p => { if (live) setPacks(p) })
    return () => { live = false }
  }, [])
  return packs
}

// ── SVG cleaning ──
const ALLOWED_TAGS = new Set([
  'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'defs', 'pattern', 'clippath', 'mask', 'lineargradient',
  'radialgradient', 'stop', 'use', 'title', 'desc',
])
const ALLOWED_ATTRS = new Set([
  'id', 'class', 'viewbox', 'preserveaspectratio', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
  'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'transform', 'fill', 'fill-opacity', 'fill-rule',
  'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray',
  'stroke-dashoffset', 'stroke-miterlimit', 'opacity', 'clip-path', 'clip-rule', 'mask',
  'patternunits', 'patterncontentunits', 'patterntransform', 'gradientunits', 'gradienttransform',
  'offset', 'stop-color', 'stop-opacity', 'fx', 'fy', 'dx', 'dy', 'rotate', 'text-anchor',
  'dominant-baseline', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing',
  'href', 'xlink:href', 'style', 'xmlns', 'xmlns:xlink', 'version',
])
const BAD_VALUE = /javascript:|data:|expression\(|@import|url\(\s*['"]?(?!#)/i

// Returns clean SVG markup, or null when the file isn't a usable SVG.
// `key` names the sticker; its ids get a prefix from it so they can't clash.
export function cleanSvg(text, key = 'x') {
  if (typeof text !== 'string' || text.length > MAX_SVG_BYTES) return null
  let doc
  try { doc = new DOMParser().parseFromString(text, 'image/svg+xml') } catch { return null }
  const root = doc.documentElement
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) return null

  const prefix = `sp-${String(key).replace(/[^a-z0-9]/gi, '-')}-`
  const walk = node => {
    for (const child of [...node.children]) {
      if (!ALLOWED_TAGS.has(child.nodeName.toLowerCase())) { child.remove(); continue }
      walk(child)
    }
    for (const attr of [...node.attributes]) {
      const name = attr.name.toLowerCase()
      const value = attr.value
      if (!ALLOWED_ATTRS.has(name) || name.startsWith('on') || BAD_VALUE.test(value)) {
        node.removeAttribute(attr.name); continue
      }
      if ((name === 'href' || name === 'xlink:href') && !value.startsWith('#')) node.removeAttribute(attr.name)
    }
  }
  walk(root)

  // Rename ids so two stickers on one page can't clash.
  for (const el of root.querySelectorAll('[id]')) el.id = prefix + el.id
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const attr of [...el.attributes]) {
      if (attr.value.includes('#')) {
        el.setAttribute(attr.name, attr.value
          .replace(/url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g, (_, q, id) => `url(#${prefix}${id})`)
          .replace(/^#(.+)$/, (m, id) => (attr.name.toLowerCase().endsWith('href') ? `#${prefix}${id}` : m)))
      }
    }
  }

  root.setAttribute('width', '100%')
  root.setAttribute('height', '100%')
  return new XMLSerializer().serializeToString(root)
}

// ── Loading one sticker ──
const svgCache = new Map()
const inflight = new Map()

function loadSvg(id) {
  if (svgCache.has(id)) return Promise.resolve(svgCache.get(id))
  if (inflight.has(id)) return inflight.get(id)
  const p = (async () => {
    let def = byId.get(id)
    if (!def) { await loadPacks(); def = byId.get(id) }
    const stored = readStore(SVG_KEY(id))
    if (!def) return stored?.svg || null
    try {
      const res = await fetch(BASE + def.file)
      if (!res.ok) throw new Error(String(res.status))
      const svg = cleanSvg(await res.text(), id)
      if (svg) writeStore(SVG_KEY(id), { svg })
      return svg || stored?.svg || null
    } catch {
      return stored?.svg || null
    }
  })().then(svg => { if (svg) svgCache.set(id, svg); inflight.delete(id); return svg })
  inflight.set(id, p)
  return p
}

export function usePackSvg(id) {
  const [svg, setSvg] = useState(() => svgCache.get(id) || readStore(SVG_KEY(id))?.svg || null)
  useEffect(() => {
    let live = true
    loadSvg(id).then(s => { if (live && s) setSvg(s) })
    return () => { live = false }
  }, [id])
  return svg
}
