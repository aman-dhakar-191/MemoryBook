import { useState } from 'react'
import Sheet from '../ui/Sheet'
import Icon from '../ui/Icon'
import { COVERS, COVER_TEXTURES, coverStyle, PLAIN_PAPERS, TEXTURE_PAPERS, GRADIENT_PAPERS, paperCss } from '../lib/look'
import { updateAlbum } from '../firebase/firestore'

const PAPERS = [...PLAIN_PAPERS, ...TEXTURE_PAPERS, ...GRADIENT_PAPERS]

// Cover colour and the paper new pages start on.
export default function AlbumLookSheet({ album, onClose, onAlbumUpdate }) {
  const [cover, setCover] = useState(album.theme?.cover || 'leather')
  const [paper, setPaper] = useState(album.theme?.paper || '#fffdf8')
  const [texture, setTexture] = useState(album.theme?.texture || 'leather')
  const [error, setError] = useState(null)

  async function save(next) {
    const theme = { ...(album.theme || {}), cover, paper, texture, ...next }
    setError(null)
    try {
      await updateAlbum(album.id, { theme })
      onAlbumUpdate?.({ ...album, theme })
    } catch {
      setError("That didn't save. Try again.")
    }
  }

  return (
    <Sheet title="Album look" subtitle="Changes save straight away" onClose={onClose} clearScrim>
      <div className="px-5 pb-6">
        <p className="mb-2 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">Cover</p>
        <div className="hide-scrollbar -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
          {COVERS.map(c => (
            <button key={c.id} type="button" aria-label={c.label} title={c.label} aria-pressed={cover === c.id}
              onClick={() => { setCover(c.id); save({ cover: c.id }) }}
              className={`leather relative h-14 w-11 shrink-0 rounded-l-[3px] rounded-r-md border-2 ${cover === c.id ? 'border-brass-300' : 'border-transparent'}`}
              style={coverStyle({ theme: { cover: c.id, texture } })}>
              {cover === c.id && <Icon name="check" size={16} className="absolute inset-0 m-auto text-brass-200" />}
            </button>
          ))}
        </div>

        <p className="mb-2 mt-5 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">Cover material</p>
        <div className="hide-scrollbar -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
          {COVER_TEXTURES.map(t => (
            <button key={t.id} type="button" aria-pressed={texture === t.id}
              onClick={() => { setTexture(t.id); save({ texture: t.id }) }}
              className="flex shrink-0 flex-col items-center gap-1">
              <span className={`leather relative block h-14 w-11 rounded-l-[3px] rounded-r-md border-2 ${texture === t.id ? 'border-brass-300' : 'border-transparent'}`}
                style={coverStyle({ theme: { cover, texture: t.id } })}>
                {texture === t.id && <Icon name="check" size={16} className="absolute inset-0 m-auto text-brass-200" />}
              </span>
              <span className="text-2xs text-paper-300/75">{t.label}</span>
            </button>
          ))}
        </div>

        <p className="mb-1 mt-5 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">Paper for new pages</p>
        <p className="mb-2 text-xs text-paper-300/60">Pages you already made keep their paper.</p>
        <div className="hide-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {PAPERS.map(p => (
            <button key={p.id} type="button" aria-label={p.label} title={p.label} aria-pressed={paper === p.id}
              onClick={() => { setPaper(p.id); save({ paper: p.id }) }}
              className={`h-12 w-12 shrink-0 rounded-xl border-2 ${paper === p.id ? 'border-brass-300' : 'border-white/15'}`}
              style={{ background: paperCss(p.id) }} />
          ))}
        </div>
        {error && <p className="mt-3 text-sm text-danger-400" role="alert">{error}</p>}
      </div>
    </Sheet>
  )
}
