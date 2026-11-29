import { useEffect, useMemo, useRef, useState } from 'react'
import { v4 as uuid } from 'uuid'
import Sheet from '../ui/Sheet'
import Icon from '../ui/Icon'
import BookPage from './BookPage'
import { PAGE_W, PAGE_H, planPages, planToElements } from '../lib/layouts'
import { paperCss, defaultPaper } from '../lib/look'
import { uploadPhotoOnce } from '../firebase/storage'
import { readExif } from '../lib/exif'
import { addPageWithContent } from '../firebase/firestore'

const PER_PAGE = [
  { id: 'auto', label: 'Mix' }, { id: 1, label: '1' }, { id: 2, label: '2' },
  { id: 3, label: '3' }, { id: 4, label: '4' }, { id: 6, label: '6' },
]
const STYLES = [{ id: 'clean', label: 'Clean grid' }, { id: 'scrapbook', label: 'Scrapbook' }]
const PAPERS = [
  { id: '#fffdf8', label: 'Cream' }, { id: 'paper:linen', label: 'Linen' }, { id: 'paper:kraft', label: 'Kraft' },
  { id: 'paper:dots', label: 'Dots' }, { id: 'grad:blush', label: 'Blush' }, { id: '#1e1e2e', label: 'Night' },
]
const MAX_PHOTOS = 80
const MAX_EDGE = 2560
const THUMB = 0.2

// Date and place from the photo, stored on its element for captions and "On this day".
function exifFields(meta) {
  if (!meta) return {}
  return {
    ...(meta.taken ? { taken: meta.taken } : {}),
    ...(meta.lat != null ? { lat: Math.round(meta.lat * 1e4) / 1e4, lng: Math.round(meta.lng * 1e4) / 1e4 } : {}),
  }
}

const fileKey = f => `${f.name}|${f.size}|${f.lastModified}`

function readAspect(url) {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve(img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1)
    img.onerror = () => resolve(1)
    img.src = url
  })
}

// Phone photos can be 5 MB or more. Shrink very large ones before upload so a
// big batch doesn't take forever; 2560 px is far more than a page needs.
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const k = MAX_EDGE / Math.max(bmp.width, bmp.height)
    if (k >= 1) { bmp.close?.(); return file }
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close?.()
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9))
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file
  }
}

export default function AutoArrange({ album, startOrder, onClose, onDone }) {
  const inputRef = useRef(null)
  const [photos, setPhotos] = useState([]) // { file, url, aspect, taken, picked }
  const [perPage, setPerPage] = useState('auto')
  const [style, setStyle] = useState('clean')
  const [paper, setPaper] = useState(() => defaultPaper(album))
  const [order, setOrder] = useState('taken')
  const [phase, setPhase] = useState('pick') // pick | working
  const [progress, setProgress] = useState({ done: 0, total: 0, label: '' })
  const [error, setError] = useState(null)
  const [tooMany, setTooMany] = useState(false)

  // Free the preview URLs when the sheet closes.
  const urlsRef = useRef([])
  useEffect(() => () => urlsRef.current.forEach(u => URL.revokeObjectURL(u)), [])

  async function onFiles(e) {
    const seen = new Set(photos.map(p => fileKey(p.file)))
    const files = Array.from(e.target.files || []).filter(f => {
      if (!f.type.startsWith('image/') || seen.has(fileKey(f))) return false
      seen.add(fileKey(f)); return true
    })
    e.target.value = ''
    if (!files.length) return
    setTooMany(photos.length + files.length > MAX_PHOTOS)
    const room = Math.max(0, MAX_PHOTOS - photos.length)
    const picked = await Promise.all(files.slice(0, room).map(async (file, i) => {
      const url = URL.createObjectURL(file)
      urlsRef.current.push(url)
      const [aspect, meta] = await Promise.all([readAspect(url), readExif(file)])
      const shot = meta?.taken ? Date.parse(meta.taken) : NaN
      return { file, url, aspect, meta, taken: Number.isFinite(shot) ? shot : file.lastModified || 0, picked: photos.length + i }
    }))
    setPhotos(prev => [...prev, ...picked])
  }

  const ordered = useMemo(() => {
    const list = [...photos]
    if (order === 'taken') list.sort((a, b) => a.taken - b.taken || a.picked - b.picked)
    else list.sort((a, b) => a.picked - b.picked)
    return list
  }, [photos, order])

  const plan = useMemo(() => planPages(ordered, { perPage, style }), [ordered, perPage, style])

  function removePhoto(url) {
    setPhotos(prev => prev.filter(p => p.url !== url))
  }

  async function build() {
    setPhase('working'); setError(null)
    const total = ordered.length
    const uploaded = new Array(total).fill(null)
    let done = 0, failed = 0, next = 0
    setProgress({ done: 0, total, label: 'Uploading photos' })
    async function worker() {
      while (next < total) {
        const i = next++
        try {
          uploaded[i] = await uploadPhotoOnce(ordered[i].file, album.id, { prepare: shrink })
        } catch {
          failed++
        }
        done++
        setProgress({ done, total, label: 'Uploading photos' })
      }
    }
    await Promise.all([worker(), worker(), worker()])

    const ok = ordered.map((p, i) => ({ ...p, up: uploaded[i] })).filter(p => p.up)
    if (!ok.length) {
      setPhase('pick')
      setError("None of the photos uploaded. Check your connection and try again.")
      return
    }
    // Re-plan with the photos that made it, so no page has a gap.
    const finalPlan = planPages(ok, { perPage, style })
    setProgress({ done: 0, total: finalPlan.length, label: 'Making pages' })
    try {
      for (let i = 0; i < finalPlan.length; i++) {
        const elements = planToElements(finalPlan[i], idx => ({ ...ok[idx].up, extra: exifFields(ok[idx].meta) }), uuid)
        await addPageWithContent(album.id, startOrder + i, { elements, background: paper })
        setProgress({ done: i + 1, total: finalPlan.length, label: 'Making pages' })
      }
    } catch {
      setPhase('pick')
      setError("Some pages couldn't be saved. The ones that were made are in your album.")
      return
    }
    onDone?.({ firstIndex: startOrder + 1, pages: finalPlan.length, failed })
  }

  const working = phase === 'working'
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0

  return (
    <Sheet
      title="Auto-arrange photos"
      subtitle={photos.length ? `${photos.length} ${photos.length === 1 ? 'photo makes' : 'photos make'} ${plan.length} ${plan.length === 1 ? 'page' : 'pages'}` : 'Pick lots of photos and they’re laid out across new pages.'}
      onClose={working ? undefined : onClose}
      className="max-h-[92dvh] overflow-y-auto"
    >
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={onFiles} aria-label="Choose photos to arrange" />

      {working ? (
        <div className="px-5 pb-6 pt-2" role="status" aria-live="polite">
          <p className="text-sm text-paper-100">{progress.label}… {progress.done} of {progress.total}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-brass-300 transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-3 text-xs text-paper-300/60">Keep this screen open until it finishes.</p>
        </div>
      ) : photos.length === 0 ? (
        <div className="px-5 pb-6 pt-2">
          {error && <p className="mb-3 text-sm text-danger-400">{error}</p>}
          <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-lg btn-brass w-full">
            <Icon name="images" size={20} />
            Choose photos
          </button>
          <p className="mt-3 text-center text-xs text-paper-300/60">Up to {MAX_PHOTOS} at a time. New pages go after your last page.</p>
        </div>
      ) : (
        <div className="pb-4">
          {/* Preview of the pages it will make */}
          <div className="hide-scrollbar flex gap-3 overflow-x-auto px-5 pb-3 pt-1" aria-label="Preview of the new pages">
            {plan.map((pg, i) => {
              const elements = planToElements(pg, idx => ({ url: ordered[idx].url }), () => `${i}-${Math.random()}`)
              return (
                <div key={i} className="shrink-0">
                  <div className="overflow-hidden rounded-md shadow-float" style={{ width: PAGE_W * THUMB, height: PAGE_H * THUMB, background: paperCss(paper) }}>
                    <div style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${THUMB})`, transformOrigin: 'top left' }}>
                      <BookPage page={{ elements, background: paper }} pageNumber={startOrder + i + 1} canvasW={PAGE_W} canvasH={PAGE_H} />
                    </div>
                  </div>
                  <p className="mt-1 text-center text-2xs text-paper-300/55">Page {startOrder + i + 1}</p>
                </div>
              )
            })}
          </div>

          <Row title="Photos per page">
            {PER_PAGE.map(o => (
              <button key={o.id} type="button" className="chip" aria-pressed={perPage === o.id} onClick={() => setPerPage(o.id)}>{o.label}</button>
            ))}
          </Row>
          <Row title="Style">
            {STYLES.map(o => (
              <button key={o.id} type="button" className="chip" aria-pressed={style === o.id} onClick={() => setStyle(o.id)}>{o.label}</button>
            ))}
          </Row>
          <Row title="Paper">
            {(PAPERS.some(o => o.id === paper) ? PAPERS : [{ id: paper, label: 'Album paper' }, ...PAPERS]).map(o => (
              <button key={o.id} type="button" onClick={() => setPaper(o.id)} aria-pressed={paper === o.id} aria-label={o.label} title={o.label}
                className={`h-9 w-9 shrink-0 rounded-full border-2 ${paper === o.id ? 'border-brass-300' : 'border-white/15'}`}
                style={{ background: paperCss(o.id) }} />
            ))}
          </Row>
          <Row title="Order">
            <button type="button" className="chip" aria-pressed={order === 'taken'} onClick={() => setOrder('taken')}>Oldest first</button>
            <button type="button" className="chip" aria-pressed={order === 'picked'} onClick={() => setOrder('picked')}>As picked</button>
          </Row>

          {/* Picked photos, tap × to drop one */}
          <div className="hide-scrollbar flex gap-1.5 overflow-x-auto px-5 py-2">
            {ordered.map(p => (
              <div key={p.url} className="relative shrink-0">
                <img src={p.url} alt="" className="h-14 w-14 rounded-lg object-cover" />
                <button type="button" onClick={() => removePhoto(p.url)} aria-label="Remove this photo"
                  className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-night-900/90 text-paper-100">
                  <Icon name="close" size={14} />
                </button>
              </div>
            ))}
          </div>

          {(error || tooMany) && (
            <p className="px-5 pt-1 text-xs text-danger-400">{error || `Only the first ${MAX_PHOTOS} photos were added.`}</p>
          )}

          <div className="flex gap-2 px-5 pt-3">
            <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-lg btn-outline-dark" disabled={photos.length >= MAX_PHOTOS}>
              <Icon name="plus" size={18} />
              More
            </button>
            <button type="button" onClick={build} className="btn btn-lg btn-brass flex-1">
              <Icon name="wand" size={18} />
              Add {plan.length} {plan.length === 1 ? 'page' : 'pages'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

function Row({ title, children }) {
  return (
    <div className="px-5 py-1.5">
      <p className="mb-1.5 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">{title}</p>
      <div className="hide-scrollbar flex items-center gap-2 overflow-x-auto">{children}</div>
    </div>
  )
}
