// Dates people set by hand on pages and albums. Phones strip the date from
// photos, so nothing here reads photo metadata: a page's own date, else the
// album's date, else the day the page was made.

/** 'YYYY-MM-DD' → { year, month, day }, or null. */
export function parseDay(s) {
  const m = typeof s === 'string' && s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? { year: +m[1], month: +m[2], day: +m[3] } : null
}

/** Today as { year, month, day }. "?onthisday=YYYY-MM-DD" in the address pretends it's another day. */
export function today() {
  const forced = typeof window !== 'undefined' && parseDay(new URLSearchParams(window.location.search).get('onthisday'))
  if (forced) return forced
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
}

export const dayKey = d => `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`

const utc = d => Date.UTC(d.year, d.month - 1, d.day)

/** Whole days from `from` to `to` (both { year, month, day }). */
export function daysBetween(from, to) {
  return Math.round((utc(to) - utc(from)) / 86400000)
}

/** Days until a sealed page opens, or 0 when it is open. */
export function daysSealed(page, now = today()) {
  const until = parseDay(page?.sealedUntil)
  if (!until) return 0
  return Math.max(0, daysBetween(now, until))
}

/** "14 February 2027" in the reader's own language. */
export function formatDay(s) {
  const d = parseDay(s)
  if (!d) return ''
  return new Date(d.year, d.month - 1, d.day).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
}

/** "14 February", for a date that comes back every year. */
export function formatDayMonth(s) {
  const d = parseDay(s)
  if (!d) return ''
  return new Date(d.year, d.month - 1, d.day).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
}

/** The day a page belongs to, for On this day. `first` says whether it is the album's first page. */
export function pageDay(page, album, first = false) {
  const own = parseDay(page?.date)
  if (own) return own
  // Older pages: a date a photo caption recorded when it was added.
  for (const el of page?.elements || []) {
    const t = parseDay(el.taken)
    if (t) return t
  }
  const albumDay = parseDay(album?.theme?.date)
  if (albumDay && first) return albumDay
  if (page?.createdAt?.toDate) {
    const d = page.createdAt.toDate()
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }
  }
  return null
}
