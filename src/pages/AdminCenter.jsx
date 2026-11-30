import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import Dialog from '../ui/Dialog'
import { exportAlbums, saveBlob, openExport, importAlbums } from '../lib/albumTransfer'
import { getAlbum, getPages, listUploadedPhotos, listLoosePhotos, getCleanup, savePickedForDeletion } from '../firebase/firestore'
import { addRefs, newRefs, publicIdFromUrl } from '../../scripts/cleanup/photoRefs.js'

// Only shown to accounts with an admins/{uid} document; the database rules
// check that again for everything admin-only.

const mb = n => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export default function AdminCenter({ uid, albums, onBack, onOpen, onImported }) {
  useEffect(() => {
    const before = document.title
    document.title = 'Admin center · MemoryBook'
    return () => { document.title = before }
  }, [])

  return (
    <div className="min-h-[100dvh] bg-paper-100">
      <header className="sticky top-0 z-20 border-b border-paper-300/60 bg-paper-100/85 pt-safe backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:h-20 sm:px-8">
          <button type="button" onClick={onBack} className="icon-btn" aria-label="Back to albums">
            <Icon name="back" size={22} />
          </button>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink-900">Admin center</h1>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16 pt-6 sm:px-8" style={{ paddingBottom: 'max(4rem, env(safe-area-inset-bottom))' }}>
        <ExportCard uid={uid} albums={albums} />
        <ImportCard onOpen={onOpen} onImported={onImported} />
        <CleanupCard uid={uid} albums={albums} />
      </main>
    </div>
  )
}

function Card({ icon, title, body, children }) {
  return (
    <section className="rounded-2xl border border-paper-300 bg-paper-50 p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-paper-200 text-leather-600">
          <Icon name={icon} size={19} />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-ink-900">{title}</h2>
          <p className="mt-0.5 text-sm text-ink-500">{body}</p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Progress({ label, done, total }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="mt-3" role="status" aria-live="polite">
      <div className="flex justify-between text-xs text-ink-500"><span>{label}</span>{total > 0 && <span>{done} of {total}</span>}</div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper-200">
        <div className="h-full rounded-full bg-leather-600 transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function Problems({ items }) {
  if (!items?.length) return null
  return (
    <ul className="mt-2 space-y-1 text-sm text-danger-600" role="alert">
      {items.slice(0, 8).map((p, i) => <li key={i}>{p}</li>)}
      {items.length > 8 && <li>and {items.length - 8} more.</li>}
    </ul>
  )
}

// ── Back up ────────────────────────────────────────────────────────────────
function ExportCard({ uid, albums }) {
  const [picked, setPicked] = useState(() => new Set(albums.filter(a => a.ownerId === uid).map(a => a.id)))
  const [busy, setBusy] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    setPicked(prev => (prev.size ? prev : new Set(albums.filter(a => a.ownerId === uid).map(a => a.id))))
  }, [albums, uid])

  const toggle = id => setPicked(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  const chosen = albums.filter(a => picked.has(a.id))

  async function run() {
    setResult(null); setError(null)
    setBusy({ label: 'Reading pages…', done: 0, total: 0 })
    try {
      const r = await exportAlbums(chosen, {
        uid,
        onProgress: p => setBusy(p.step === 'photos'
          ? { label: 'Downloading photos…', done: p.done, total: p.total }
          : p.step === 'checking' ? { label: 'Checking the zip…', done: 0, total: 0 }
          : { label: 'Reading pages…', done: p.done, total: p.total }),
      })
      setResult(r)
    } catch (err) {
      setError(`The export stopped: ${err?.message || 'unknown error'}`)
    } finally {
      setBusy(null)
    }
  }

  const rep = result?.report
  return (
    <Card icon="download" title="Back up albums"
      body="Saves the albums you pick as one zip: every page, setting and photo they use, each photo once. Unused uploads are left out.">
      <ul className="max-h-64 divide-y divide-paper-200 overflow-y-auto rounded-xl border border-paper-200 bg-paper-100/50">
        {albums.map(a => (
          <li key={a.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm text-ink-900">
              <input type="checkbox" checked={picked.has(a.id)} onChange={() => toggle(a.id)} disabled={!!busy} className="h-4 w-4 accent-leather-600" />
              <span className="min-w-0 flex-1 truncate">{a.title || 'Untitled'}</span>
              {a.ownerId !== uid && <span className="text-xs text-ink-500">shared with you</span>}
            </label>
          </li>
        ))}
        {!albums.length && <li className="px-3 py-3 text-sm text-ink-500">No albums yet.</li>}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-md btn-primary" disabled={!!busy || !chosen.length} onClick={run}>
          <Icon name="download" size={18} />
          {busy ? 'Exporting…' : chosen.length === albums.length && albums.length > 1 ? `Export all ${albums.length}` : `Export ${plural(chosen.length, 'album')}`}
        </button>
        <button type="button" className="btn btn-md btn-quiet" disabled={!!busy}
          onClick={() => setPicked(prev => (prev.size === albums.length ? new Set() : new Set(albums.map(a => a.id))))}>
          {picked.size === albums.length ? 'Select none' : 'Select all'}
        </button>
      </div>
      {busy && <Progress {...busy} />}
      {error && <Problems items={[error]} />}
      {result && (
        <div className="mt-4 rounded-xl border border-paper-300 bg-paper-100 p-4 text-sm text-ink-700">
          <p className="font-semibold text-ink-900">
            {result.check.ok && !rep.missing && !rep.notOpened ? 'Checked: everything is in the zip.' : 'The zip is ready, with some problems.'}
          </p>
          <p className="mt-1">
            {plural(rep.albums, 'album')}, {plural(rep.pages, 'page')}, {plural(rep.photos, 'photo')} ({mb(result.blob.size)}).
            {rep.uses > rep.photos && ` ${rep.uses - rep.photos} repeated uses of the same photo are saved once.`}
            {rep.largestEdge > 0 && ` Photos are up to ${rep.largestEdge} px on the long side.`}
          </p>
          {rep.missing > 0 && <p className="mt-1 text-danger-600">{plural(rep.missing, 'photo')} couldn't be downloaded, so {rep.missing === 1 ? "it isn't" : "they aren't"} in the zip. Their pages are, so you can see where.</p>}
          {rep.notOpened > 0 && <p className="mt-1 text-danger-600">This browser couldn't open {plural(rep.notOpened, 'photo')}. {rep.notOpened === 1 ? "It's" : "They're"} saved as they are.</p>}
          <Problems items={result.check.problems} />
          <button type="button" className="btn btn-md btn-primary mt-3" onClick={() => saveBlob(result.blob, result.name)}>
            <Icon name="download" size={18} /> Save zip
          </button>
        </div>
      )}
    </Card>
  )
}

// ── Restore ────────────────────────────────────────────────────────────────
function ImportCard({ onOpen, onImported }) {
  const inputRef = useRef(null)
  const [opened, setOpened] = useState(null)
  const [busy, setBusy] = useState(null)
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setOpened(null); setResults(null); setError(null)
    setBusy({ label: 'Opening the zip…', done: 0, total: 0 })
    try {
      const r = await openExport(file)
      if (!r.manifest) setError(r.problems[0])
      else setOpened({ ...r, name: file.name })
    } catch (err) {
      setError(`Couldn't open it: ${err?.message || 'unknown error'}`)
    } finally {
      setBusy(null)
    }
  }

  async function run() {
    setError(null)
    setBusy({ label: 'Starting…', done: 0, total: 0 })
    try {
      const r = await importAlbums(opened, {
        onProgress: p => setBusy({
          label: `Uploading photos for “${p.title}”${p.albums > 1 ? ` (album ${p.album + 1} of ${p.albums})` : ''}…`,
          done: p.done, total: p.total,
        }),
      })
      setResults(r)
      setOpened(null)
      onImported?.()
    } catch (err) {
      setError(`The import stopped: ${err?.message || 'unknown error'}. Albums made so far are on your shelf.`)
    } finally {
      setBusy(null)
    }
  }

  const m = opened?.manifest
  return (
    <Card icon="upload" title="Restore from a backup"
      body="Opens a zip made above and adds each album to your shelf as a new album, with its photos uploaded again. Albums you already have are never changed.">
      <input ref={inputRef} type="file" accept=".zip,application/zip,application/x-zip-compressed,application/octet-stream" className="hidden" onChange={pick} />
      <button type="button" className="btn btn-md btn-quiet" disabled={!!busy} onClick={() => inputRef.current?.click()}>
        <Icon name="file" size={18} /> Choose a zip
      </button>
      {busy && <Progress {...busy} />}
      {error && <Problems items={[error]} />}
      {m && !busy && (
        <div className="mt-4 rounded-xl border border-paper-300 bg-paper-100 p-4 text-sm text-ink-700">
          <p className="font-semibold text-ink-900">{opened.name}</p>
          <p className="mt-1">
            {plural(m.albums.length, 'album')}: {m.albums.map(a => a.album?.title || 'Untitled').join(', ')}. {plural(m.photos.length, 'photo')}, saved {new Date(m.exportedAt).toLocaleDateString()}.
          </p>
          {m.missing?.length > 0 && <p className="mt-1">{plural(m.missing.length, 'photo')} weren't in the cloud when it was saved, so they'll stay missing.</p>}
          <Problems items={opened.problems} />
          <p className="mt-1 text-ink-500">Sharing isn't copied. Share the new albums again from Share and people.</p>
          <button type="button" className="btn btn-md btn-primary mt-3" onClick={run}>
            Import {plural(m.albums.length, 'new album')}
          </button>
        </div>
      )}
      {results && (
        <ul className="mt-4 space-y-2">
          {results.map(r => (
            <li key={r.id} className="flex items-center gap-3 rounded-xl border border-paper-300 bg-paper-100 p-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink-900">{r.title}</p>
                <p className="text-ink-500">{plural(r.pages, 'page')}, {plural(r.photos, 'photo')} uploaded{r.wasShared ? '. It was shared before.' : '.'}</p>
                <Problems items={r.failed} />
              </div>
              <button type="button" className="btn btn-sm btn-quiet" onClick={async () => { const a = await getAlbum(r.id).catch(() => null); if (a) onOpen(a) }}>Open</button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

// ── Clean up ───────────────────────────────────────────────────────────────
// The photo list is the app's own: photos uploaded to an album and on no page,
// plus `unusedPhotos` (deleted albums' photos, and older uploads found by the
// GitHub Actions job). Deleting needs Cloudinary's secret, so it runs in that
// job too: this page only saves which photos to delete.
const CLEANUP_RUNS = 'https://github.com/aman-dhakar-191/MemoryBook/actions/workflows/cleanup-photos.yml'
const thumb = url => url.replace('/upload/', '/upload/c_fill,w_240,h_240,q_auto,f_auto/')
const when = ts => {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null
  return d ? d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''
}

async function loadUnused(uid, albums) {
  const refs = newRefs()
  const perAlbum = []
  const seen = new Set()
  await Promise.all(albums.map(async a => {
    if (seen.has(a.id)) return
    seen.add(a.id)
    const [album, pages] = await Promise.all([getAlbum(a.id).catch(() => null), getPages(a.id).catch(() => [])])
    if (!album) return
    const mine = newRefs()
    addRefs(album, mine); addRefs(album, refs)
    pages.forEach(p => { addRefs(p, mine); addRefs(p, refs) })
    if (album.ownerId !== uid) return
    const records = await listUploadedPhotos(a.id)
    for (const r of records) {
      const id = r.path || publicIdFromUrl(r.url || '')
      if (!id || !r.url || mine.urls.has(r.url) || mine.ids.has(id)) continue
      perAlbum.push({ id, url: r.url, note: album.title || 'Untitled album' })
    }
  }))
  const live = new Map(albums.map(a => [a.id, a.title || 'Untitled album']))
  const loose = (await listLoosePhotos())
    .filter(p => p.path && p.url && !refs.urls.has(p.url) && !refs.ids.has(p.path))
    .map(p => ({
      id: p.path, url: p.url, bytes: p.bytes || 0, fromAlbum: p.fromAlbum,
      gone: !!p.fromAlbum && !live.has(p.fromAlbum),
      note: live.has(p.fromAlbum) ? live.get(p.fromAlbum) : p.albumTitle ? `From ${p.albumTitle}` : p.fromAlbum ? 'Deleted album' : 'Older upload',
    }))
  return {
    perAlbum,
    deleted: loose.filter(p => p.gone),
    older: loose.filter(p => !p.gone),
  }
}

function CleanupCard({ uid, albums }) {
  const [data, setData] = useState(null)
  const [meta, setMeta] = useState({ state: null, request: null })
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const [picked, setPicked] = useState(new Set())
  const [confirm, setConfirm] = useState(false)
  const [saved, setSaved] = useState(false)

  async function load() {
    setError(null); setSaved(false)
    setBusy('Checking every album…')
    try {
      const [d, m] = await Promise.all([loadUnused(uid, albums), getCleanup()])
      setData(d); setMeta(m)
      const waiting = new Set(m.request?.ids || [])
      const all = [...d.perAlbum, ...d.deleted, ...d.older]
      setPicked(waiting.size ? new Set(all.filter(p => waiting.has(p.id)).map(p => p.id)) : new Set(d.deleted.map(p => p.id)))
    } catch (err) {
      setError(err?.message || 'Loading stopped.')
    } finally {
      setBusy(null)
    }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    setConfirm(false); setError(null)
    setBusy('Saving…')
    try {
      const ids = [...picked]
      if (ids.length > 2000) throw new Error('pick at most 2000 photos at a time')
      await savePickedForDeletion(ids)
      setMeta(m => ({ ...m, request: { ids } }))
      setSaved(true)
    } catch (err) {
      setError(`Saving stopped: ${err?.message || 'unknown error'}`)
    } finally {
      setBusy(null)
    }
  }

  const groups = useMemo(() => !data ? [] : [
    { id: 'deleted', title: 'From deleted albums', note: 'Their albums are gone, so nothing can show them.', items: data.deleted },
    { id: 'album', title: 'Uploaded to an album, on no page', note: "You may still want these. The editor's Photos list offers them too.", items: data.perAlbum },
    { id: 'older', title: 'Older uploads', note: "From before photos were kept per album. If this Cloudinary account holds anything that isn't MemoryBook's, check these first.", items: data.older },
  ].filter(g => g.items.length), [data])
  const total = groups.reduce((n, g) => n + g.items.length, 0)
  const { state, request } = meta
  const waiting = request?.ids?.length || 0

  return (
    <Card icon="trash" title="Clean up unused photos"
      body="Photos in the cloud that no page or cover uses. Pick the ones to delete here; the delete itself runs on GitHub, which holds Cloudinary's secret key.">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-md btn-quiet" disabled={!!busy} onClick={load}>
          <Icon name="images" size={18} /> Look again
        </button>
        <a className="btn btn-md btn-quiet" href={CLEANUP_RUNS} target="_blank" rel="noreferrer">
          <Icon name="upload" size={18} /> Open on GitHub
        </a>
      </div>
      <p className="mt-3 text-xs text-ink-500">
        {state?.scannedAt
          ? `Older uploads last listed ${when(state.scannedAt)}. To list them again, run Clean up photos on GitHub with refresh-list.`
          : 'Older uploads and photos from albums deleted before today aren\'t listed yet. Run Clean up photos on GitHub with refresh-list once.'}
        {state?.lastDelete && ` Last delete ${when(state.lastDelete.at)}: ${plural(state.lastDelete.deleted, 'photo')} (${mb(state.lastDelete.freedBytes || 0)}).`}
      </p>
      {busy && <Progress label={busy} done={0} total={0} />}
      {error && <Problems items={[error]} />}
      {data && (
        <div className="mt-4">
          <p className="text-sm text-ink-700">{total ? `${plural(total, 'unused photo')}.` : 'No unused photos found.'}</p>
          {groups.map(g => <PhotoGroup key={g.id} group={g} picked={picked} setPicked={setPicked} disabled={!!busy} />)}
          {(saved || waiting > 0) && (
            <div className="mt-4 rounded-xl border border-brass-400/40 bg-brass-300/15 p-4 text-sm text-ink-700" role="status">
              <p className="font-semibold text-ink-900">{plural(waiting, 'photo')} saved for deletion</p>
              <p className="mt-1">Nothing is deleted yet. On GitHub, run <b>Clean up photos</b> with <b>delete-picked</b> and type DELETE. Each photo is checked again first, and any that an album uses by then is kept.</p>
            </div>
          )}
          {total > 0 && (
            <div className="sticky bottom-3 mt-4 flex items-center justify-between gap-3 rounded-2xl border border-paper-300 bg-paper-50/95 p-3 shadow-lift backdrop-blur">
              <span className="text-sm text-ink-700">{plural(picked.size, 'photo')} picked</span>
              <button type="button" className="btn btn-md btn-danger" disabled={!!busy || (!picked.size && !waiting)} onClick={() => setConfirm(true)}>
                <Icon name="trash" size={18} /> {picked.size ? `Save ${picked.size} for deletion` : 'Clear the list'}
              </button>
            </div>
          )}
        </div>
      )}
      {confirm && (
        <Dialog tone="light" icon={<Icon name="trash" />} title={picked.size ? `Save ${plural(picked.size, 'photo')} for deletion?` : 'Clear the deletion list?'}
          body={picked.size ? 'They are deleted for good when you next run Clean up photos on GitHub with delete-picked. This replaces any earlier list.' : 'Nothing will be deleted on the next run.'}
          onClose={() => setConfirm(false)}
          actions={<>
            <button type="button" className="btn btn-md btn-quiet flex-1" onClick={() => setConfirm(false)}>Cancel</button>
            <button type="button" className="btn btn-md btn-danger flex-1" onClick={save}>{picked.size ? 'Save' : 'Clear'}</button>
          </>} />
      )}
    </Card>
  )
}

function PhotoGroup({ group, picked, setPicked, disabled }) {
  const [shown, setShown] = useState(120)
  const all = group.items.every(i => picked.has(i.id))
  const toggleAll = () => setPicked(prev => {
    const n = new Set(prev)
    group.items.forEach(i => (all ? n.delete(i.id) : n.add(i.id)))
    return n
  })
  const toggle = id => setPicked(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold text-ink-900">{group.title} <span className="font-normal text-ink-500">({group.items.length})</span></h3>
        <button type="button" className="text-sm font-semibold text-leather-600" disabled={disabled} onClick={toggleAll}>{all ? 'Select none' : 'Select all'}</button>
      </div>
      <p className="mt-0.5 text-xs text-ink-500">{group.note}</p>
      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {group.items.slice(0, shown).map(p => (
          <li key={p.id}>
            <button type="button" disabled={disabled} onClick={() => toggle(p.id)} aria-pressed={picked.has(p.id)}
              aria-label={`${p.note}${p.bytes ? `, ${mb(p.bytes)}` : ''}`}
              className={`relative block aspect-square w-full overflow-hidden rounded-lg border-2 ${picked.has(p.id) ? 'border-danger-500' : 'border-transparent'}`}>
              <img src={thumb(p.url)} alt="" loading="lazy" decoding="async" className="h-full w-full bg-paper-200 object-cover" />
              <span className={`absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full ${picked.has(p.id) ? 'bg-danger-500 text-white' : 'bg-white/80 text-transparent'}`}>
                <Icon name="check" size={13} />
              </span>
              <span className="absolute inset-x-0 bottom-0 bg-black/45 px-1 py-0.5 text-[10px] text-white">
                {p.note}{p.bytes ? ` · ${mb(p.bytes)}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {group.items.length > shown && (
        <button type="button" className="btn btn-sm btn-quiet mt-3" onClick={() => setShown(s => s + 240)}>Show {Math.min(240, group.items.length - shown)} more</button>
      )}
    </div>
  )
}
