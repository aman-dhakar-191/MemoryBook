// Extra sticker packs from the memorybook-stickers repo (see repoAssets.js).
// The repo's manifest.json lists packs; each sticker is one SVG file. The
// built-in stickers in stickers.jsx stay the default set and packs are added
// on top. A pack sticker is stored on a page as `pack:<packId>/<stickerId>`.

import { ID_RE, isSvgPath, makeCatalog, makeSvgLoader, num, text } from './repoAssets'

export { cleanSvg } from './repoAssets'

export const PACK_PREFIX = 'pack:'
export const isPackSticker = id => typeof id === 'string' && id.startsWith(PACK_PREFIX)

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
      if (!ID_RE.test(s?.id || '') || ids.has(s.id) || !isSvgPath(s.file)) continue
      ids.add(s.id)
      stickers.push({
        id: `${PACK_PREFIX}${p.id}/${s.id}`,
        label: text(s.label || s.id),
        w: Math.round(num(s.w, 32, 240, 100)), h: Math.round(num(s.h, 32, 240, 100)),
        file: s.file,
      })
    }
    if (stickers.length) packs.push({ id: p.id, name: text(p.name || p.id), stickers })
  }
  return packs
}

const catalog = makeCatalog({
  path: 'manifest.json',
  key: 'stickerPacks',
  normalise: normaliseManifest,
  idsOf: packs => packs.flatMap(p => p.stickers.map(s => [s.id, s])),
})

export const loadPacks = catalog.load
export const useStickerPacks = catalog.useList

const svgs = makeSvgLoader({
  key: 'stickers',
  resolve: async id => catalog.get(id) || (await catalog.load(), catalog.get(id)),
})

export const usePackSvg = svgs.useSvg
