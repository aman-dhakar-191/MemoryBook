import { useEffect, useRef, useState } from 'react'
import { getPages } from '../firebase/firestore'
import BookPage from './BookPage'
import { PAGE_W, PAGE_H } from '../lib/layouts'
import { paperCss } from '../lib/look'

const SCALE = 0.24
let cache = null // { key, items, at }

// Today's date. "?onthisday=YYYY-MM-DD" in the address pretends it's another day.
function today() {
  const now = new Date()
  const forced = new URLSearchParams(window.location.search).get('onthisday')
  const m = forced && forced.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m
    ? { year: +m[1], month: +m[2], day: +m[3] }
    : { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
}

// Year, month and day a page belongs to: the date a photo on it was taken,
// or else the day the page was made.
function pageDates(page) {
  const out = []
  for (const el of page.elements || []) {
    const m = typeof el.taken === 'string' && el.taken.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (m) out.push({ year: +m[1], month: +m[2], day: +m[3] })
  }
  if (!out.length && page.createdAt?.toDate) {
    const d = page.createdAt.toDate()
    out.push({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() })
  }
  return out
}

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
          const hit = pageDates(page).find(d => d.month === t.month && d.day === t.day && d.year < t.year)
          if (hit) found.push({ album, page, index, years: t.year - hit.year })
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
  )
}
