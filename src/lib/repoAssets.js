// Shared loader for things MemoryBook reads from the public memorybook-stickers
// repo: sticker packs, page layouts and photo frames. The repo holds only data
// (JSON manifests) and SVG files, never code.
//
// Each manifest is cached in localStorage for 10 minutes. Each SVG is cleaned
// (allowlisted tags and attributes, ids renamed) before it is drawn inline, and
// the cleaned copy is cached too, so pages that use it still show offline.
// When GitHub can't be reached, the last good copy is used, or nothing, and the
// built-in sets in the code still work.

import { useEffect, useState } from 'react'

export const ASSETS_REPO = 'aman-dhakar-191/memorybook-stickers'
const BASE = `https://raw.githubusercontent.com/${ASSETS_REPO}/main/`
const TTL = 10 * 60 * 1000
const MAX_SVG_BYTES = 200 * 1024

export const ID_RE = /^[a-z0-9][a-z0-9-]{0,40}$/
const FILE_RE = /^[A-Za-z0-9][A-Za-z0-9_\-/]{0,120}\.svg$/
export const isSvgPath = f => typeof f === 'string' && FILE_RE.test(f) && !f.includes('..')
export const num = (v, lo, hi, dflt) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt
}
export const text = (v, max = 40) => String(v ?? '').slice(0, max)

// ── Storage helpers (storage can be missing or full) ──
function readStore(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* ignore */ }
}

/**
 * A list read from one manifest file in the repo.
 * normalise(raw) returns a clean array; idsOf(list) yields [id, item] pairs
 * for lookups by id.
 */
export function makeCatalog({ path, key, normalise, idsOf }) {
  const storeKey = `mb.repo.${key}.v1`
  let list = readStore(storeKey)?.list || []
  let pending = null
  const byId = new Map()
  const index = l => { byId.clear(); for (const [id, item] of idsOf(l)) byId.set(id, item) }
  index(list)

  function load() {
    const stored = readStore(storeKey)
    if (stored && Date.now() - stored.at < TTL) return Promise.resolve(stored.list)
    if (!pending) {
      pending = fetch(BASE + path, { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then(raw => {
          list = normalise(raw)
          writeStore(storeKey, { at: Date.now(), list })
          index(list)
          return list
        })
        .catch(() => list)
        .finally(() => { pending = null })
    }
    return pending
  }

  function useList() {
    const [value, setValue] = useState(list)
    useEffect(() => {
      let live = true
      load().then(l => { if (live) setValue(l) })
      return () => { live = false }
    }, [])
    return value
  }

  return { load, useList, get: id => byId.get(id), current: () => list }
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
  'vector-effect', 'href', 'xlink:href', 'style', 'xmlns', 'xmlns:xlink', 'version',
])
const BAD_VALUE = /javascript:|data:|expression\(|@import|url\(\s*['"]?(?!#)/i

// Returns clean SVG markup, or null when the file isn't a usable SVG.
// `key` names the item; its ids get a prefix from it so they can't clash.
// `stretch` makes the drawing fill its box exactly, as a frame must.
export function cleanSvg(source, key = 'x', { stretch = false } = {}) {
  if (typeof source !== 'string' || source.length > MAX_SVG_BYTES) return null
  let doc
  try { doc = new DOMParser().parseFromString(source, 'image/svg+xml') } catch { return null }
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

  // Rename ids so two drawings on one page can't clash.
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
  if (stretch) root.setAttribute('preserveAspectRatio', 'none')
  return new XMLSerializer().serializeToString(root)
}

/**
 * Loads and caches cleaned SVGs. resolve(id) returns { file } (or a promise of
 * one) for an id, or nothing when the id is unknown.
 */
export function makeSvgLoader({ key, resolve, stretch = false }) {
  const storeKey = id => `mb.repo.${key}.svg.v1:${id}`
  const cache = new Map()
  const inflight = new Map()

  function load(id) {
    if (cache.has(id)) return Promise.resolve(cache.get(id))
    if (inflight.has(id)) return inflight.get(id)
    const p = (async () => {
      const stored = readStore(storeKey(id))
      const def = await resolve(id)
      if (!def?.file) return stored?.svg || null
      try {
        const res = await fetch(BASE + def.file)
        if (!res.ok) throw new Error(String(res.status))
        const svg = cleanSvg(await res.text(), id, { stretch })
        if (svg) writeStore(storeKey(id), { svg })
        return svg || stored?.svg || null
      } catch {
        return stored?.svg || null
      }
    })().then(svg => { if (svg) cache.set(id, svg); inflight.delete(id); return svg })
    inflight.set(id, p)
    return p
  }

  function useSvg(id) {
    const [svg, setSvg] = useState(() => (id ? cache.get(id) || readStore(storeKey(id))?.svg || null : null))
    useEffect(() => {
      if (!id) return undefined
      let live = true
      load(id).then(s => { if (live && s) setSvg(s) })
      return () => { live = false }
    }, [id])
    return svg
  }

  return { load, useSvg }
}
