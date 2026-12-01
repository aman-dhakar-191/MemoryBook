import { useEffect, useRef, useState } from 'react'
import { getPages } from '../firebase/firestore'
import BookPage from './BookPage'
import { PAGE_W, PAGE_H } from '../lib/layouts'
import { paperCss } from '../lib/look'
import { today, dayKey, pageDay, daysSealed } from '../lib/days'
import Icon from '../ui/Icon'

const SCALE = 0.24
let cache = null // { key, items, at }

export default function OnThisDay({ albums, onOpen }) {
  const [items, setItems] = useState(null)
  const albumsRef = useRef(albums)
  albumsRef.current = albums
  const ids = albums.map(a => a.id).join(',')

  useEffect(() => {
    const albums = albumsRef.current
    const t = today()
    const key = `${t.year}-${t.month}-${t.day}|${ids}`
    if (cache?.key === key && Date.now() - cache.at < 5 * 60e3) { setItems(cache.items); return }
    let live = true
    ;(async () => {
      const found = []
      await Promise.all(albums.map(async album => {
        let pages = []
        try { pages = await getPages(album.id) } catch { return }
        pages.forEach((page, index) => {
          if (daysSealed(page, t) > 0) return
          const hit = pageDay(page, album, index === 0)
          if (hit && hit.month === t.month && hit.day === t.day && hit.year < t.year) found.push({ album, page, index, years: t.year - hit.year })
        })
      }))
      found.sort((a, b) => b.years - a.years || a.index - b.index)
      const list = found.slice(0, 8)
      cache = { key, items: list, at: Date.now() }
      if (live) setItems(list)
    })()
    return () => { live = false }
  }, [ids])

  if (!items?.length) return null

  return (
    <>
    <Surprise item={items[0]} onOpen={onOpen} />
    <section className="mb-10" aria-labelledby="on-this-day">
      <h2 id="on-this-day" className="mb-1 font-display text-xl font-semibold text-ink-900 sm:text-2xl">On this day</h2>
      <p className="mb-4 text-sm text-ink-500">Pages from this date in past years.</p>
      <ul className="hide-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
        {items.map(({ album, page, index, years }) => (
          <li key={`${album.id}-${page.id}`} className="shrink-0">
            <button type="button" onClick={() => onOpen(album, undefined, index + 1)} className="group text-left"
              aria-label={`${album.title}, page ${index + 1}, ${years === 1 ? '1 year ago' : `${years} years ago`}`}>
              <div className="overflow-hidden rounded-md shadow-book ring-1 ring-black/5 transition duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none"
                style={{ width: PAGE_W * SCALE, height: PAGE_H * SCALE, background: paperCss(page.background) }}>
                <div style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${SCALE})`, transformOrigin: 'top left' }}>
                  <BookPage page={page} pageNumber={index + 1} canvasW={PAGE_W} canvasH={PAGE_H} />
                </div>
              </div>
              <p className="mt-2 text-sm font-semibold text-ink-900">{years === 1 ? '1 year ago' : `${years} years ago`}</p>
              <p className="max-w-[110px] truncate text-xs text-ink-500">{album.title}</p>
            </button>
          </li>
        ))}
      </ul>
    </section>
    </>
  )
}

// Once a day, the first time the home screen shows a memory from this date,
// it comes up as a card in the middle of the screen.
const seenKey = () => `mb-onthisday-seen-${dayKey(today())}`
function Surprise({ item, onOpen }) {
  const [show, setShow] = useState(() => {
    try { return localStorage.getItem(seenKey()) !== '1' } catch { return false }
  })
  const close = () => {
    try { localStorage.setItem(seenKey(), '1') } catch { /* private mode */ }
    setShow(false)
  }
  useEffect(() => {
    if (!show) return
    const onKey = e => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [show])
  if (!show || !item) return null
  const { album, page, index, years } = item
  const k = 0.5
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/55 p-5 animate-fade-in motion-reduce:animate-none" onClick={close}>
      <div role="dialog" aria-modal="true" aria-labelledby="surprise-title"
        className="w-full max-w-sm rounded-sheet bg-paper-50 p-5 text-center shadow-float animate-pop-in motion-reduce:animate-none" onClick={e => e.stopPropagation()}>
        <p className="text-2xs font-semibold uppercase tracking-[.2em] text-leather-500">On this day</p>
        <h2 id="surprise-title" className="mt-1 font-display text-2xl font-semibold text-ink-900">
          {years === 1 ? 'A year ago today' : `${years} years ago today`}
        </h2>
        <div className="mx-auto mt-4 overflow-hidden rounded-md shadow-book ring-1 ring-black/5"
          style={{ width: PAGE_W * k, height: PAGE_H * k, background: paperCss(page.background), transform: 'rotate(-1.5deg)' }}>
          <div style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${k})`, transformOrigin: 'top left' }}>
            <BookPage page={page} pageNumber={index + 1} canvasW={PAGE_W} canvasH={PAGE_H} />
          </div>
        </div>
        <p className="mt-3 truncate text-sm text-ink-500">{album.title}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={close} className="btn btn-lg btn-quiet flex-1">Later</button>
          <button type="button" onClick={() => { close(); onOpen(album, undefined, index + 1) }} className="btn btn-lg btn-primary flex-1">
            <Icon name="book" size={18} />
            Open it
          </button>
        </div>
      </div>
    </div>
  )
}
