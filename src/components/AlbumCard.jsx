import { coverStyle } from '../lib/look'

function formatDate(ts) {
  const d = ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : null
  if (!d) return null
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
}

// An album rendered as a leather-bound book standing on the shelf.
export default function AlbumCard({ album, onClick }) {
  const date = formatDate(album.createdAt)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Open album ${album.title}`}
      className="group block w-full rounded-xl text-left focus-visible:outline-offset-4"
    >
      <div className="relative aspect-[3/4]">
        {/* page block peeking out */}
        <div className="absolute inset-y-[3%] right-[-5px] left-3 rounded-r-lg bg-paper-50 shadow-sm" />
        <div className="absolute inset-y-[1.5%] right-[-2.5px] left-3 rounded-r-lg border-r border-paper-300 bg-paper-100" />

        {/* cover */}
        <div style={coverStyle(album)} className="leather absolute inset-0 overflow-hidden rounded-l-[4px] rounded-r-lg shadow-book transition duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-lift group-active:translate-y-0 motion-reduce:transition-none">
          {/* spine + hinge */}
          <div className="absolute inset-y-0 left-0 z-10 w-[9%] bg-gradient-to-r from-black/45 via-black/20 to-transparent" />
          <div className="absolute inset-y-0 left-[9%] z-10 w-px bg-white/10" />

          {album.coverUrl ? (
            <>
              <img
                src={album.coverUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 z-10 py-3 pl-[14%] pr-3">
                <p className="truncate font-display text-base font-semibold leading-tight text-white" title={album.title}>
                  {album.title}
                </p>
                {date && <p className="mt-0.5 text-2xs uppercase tracking-[.14em] text-white/70">{date}</p>}
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center pl-[9%] pr-3 text-center">
              <div className="absolute inset-[9%] left-[18%] rounded-sm border border-brass-400/35" />
              <span className="mb-3 h-px w-8 bg-brass-400/60" />
              <p className="foil line-clamp-3 px-2 font-display text-lg font-semibold leading-snug" title={album.title}>
                {album.title}
              </p>
              <span className="mt-3 h-px w-8 bg-brass-400/60" />
              {date && <p className="mt-3 text-2xs uppercase tracking-[.18em] text-brass-300/70">{date}</p>}
            </div>
          )}
        </div>
      </div>
    </button>
  )
}
