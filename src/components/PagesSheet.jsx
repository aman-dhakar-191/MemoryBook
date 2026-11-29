import { useState } from 'react'
import { v4 as uuid } from 'uuid'
import Sheet from '../ui/Sheet'
import Icon from '../ui/Icon'
import Dialog from '../ui/Dialog'
import BookPage from './BookPage'
import { PAGE_W, PAGE_H } from '../lib/layouts'
import { reorderPages, duplicatePage, deletePage } from '../firebase/firestore'

const K = 0.16

// See every page at once: move, copy or delete.
export default function PagesSheet({ album, pages, onClose, onOpenPage }) {
  const [list, setList] = useState(pages)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [confirm, setConfirm] = useState(null) // index to delete

  async function run(fn) {
    setBusy(true); setError(null)
    try { await fn() } catch { setError("That didn't save. Check your connection and try again.") }
    finally { setBusy(false) }
  }

  function move(i, dir) {
    const j = i + dir
    if (j < 0 || j >= list.length) return
    const next = [...list]
    ;[next[i], next[j]] = [next[j], next[i]]
    const prev = list
    setList(next)
    run(async () => {
      try { await reorderPages(album.id, next) } catch (e) { setList(prev); throw e }
      setList(next.map((p, k) => ({ ...p, order: k })))
    })
  }

  function copy(i) {
    run(async () => {
      const next = await duplicatePage(album.id, list, i, uuid)
      setList(next.map((p, k) => ({ ...p, order: k })))
    })
  }

  function remove(i) {
    const page = list[i]
    run(async () => {
      await deletePage(album.id, page.id)
      const next = list.filter((_, k) => k !== i)
      await reorderPages(album.id, next)
      setList(next.map((p, k) => ({ ...p, order: k })))
    })
    setConfirm(null)
  }

  return (
    <Sheet title="Pages" subtitle={`${list.length} ${list.length === 1 ? 'page' : 'pages'}. Move, copy or delete.`} onClose={busy ? undefined : onClose} className="max-h-[90dvh] overflow-y-auto">
      <ul className="grid grid-cols-2 gap-3 px-5 pb-6 min-[420px]:grid-cols-3">
        {list.map((p, i) => (
          <li key={p.id} className="rounded-2xl bg-white/[.05] p-2">
            <button type="button" onClick={() => onOpenPage(i)} aria-label={`Go to page ${i + 1}`}
              className="mx-auto block overflow-hidden rounded-md shadow-float" style={{ width: PAGE_W * K, height: PAGE_H * K }}>
              <div style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${K})`, transformOrigin: 'top left', pointerEvents: 'none' }}>
                <BookPage page={p} pageNumber={i + 1} canvasW={PAGE_W} canvasH={PAGE_H} />
              </div>
            </button>
            <p className="mt-1.5 text-center text-xs text-paper-300/70">Page {i + 1}</p>
            <div className="mt-1 flex justify-center">
              <ToolButton icon="up" label={`Move page ${i + 1} earlier`} disabled={busy || i === 0} onClick={() => move(i, -1)} className="-rotate-90" />
              <ToolButton icon="up" label={`Move page ${i + 1} later`} disabled={busy || i === list.length - 1} onClick={() => move(i, 1)} className="rotate-90" />
              <ToolButton icon="copy" label={`Copy page ${i + 1}`} disabled={busy} onClick={() => copy(i)} />
              <ToolButton icon="trash" label={`Delete page ${i + 1}`} disabled={busy} onClick={() => setConfirm(i)} danger />
            </div>
          </li>
        ))}
      </ul>
      {(error || busy) && (
        <p role="status" className={`px-5 pb-5 text-sm ${error ? 'text-danger-400' : 'text-paper-300/70'}`}>{error || 'Saving…'}</p>
      )}
      {confirm !== null && (
        <Dialog
          title={`Delete page ${confirm + 1}?`}
          body="The page and everything on it goes. This can't be undone."
          icon={<Icon name="trash" size={22} />}
          onClose={() => setConfirm(null)}
          actions={
            <>
              <button type="button" onClick={() => setConfirm(null)} className="btn btn-lg btn-outline-dark flex-1">Keep it</button>
              <button type="button" onClick={() => remove(confirm)} className="btn btn-lg btn-danger flex-1">Delete</button>
            </>
          }
        />
      )}
    </Sheet>
  )
}

function ToolButton({ icon, label, onClick, disabled, danger, className = '' }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label}
      className={`icon-btn h-9 w-9 disabled:opacity-30 ${danger ? 'text-danger-400 hover:bg-white/5' : 'btn-ghost-dark'}`}>
      <Icon name={icon} size={17} className={className} />
    </button>
  )
}
