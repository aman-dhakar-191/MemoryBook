import { useRef, useState } from 'react'
import Sheet from '../ui/Sheet'
import Icon from '../ui/Icon'
import MusicCard, { MUSIC_LOOKS, ARTS, lookOf } from './MusicCard'
import { parseTrackLink } from './Soundtrack'
import { uploadAudio } from '../firebase/storage'

const MAX_MB = 15

// Editing a music card: its look, its words, what it plays and its cover.
// Changes show at once and save with the page.
export default function MusicSheet({ el, album, photos = [], onChange, onClose }) {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)
  const fileRef = useRef(null)
  const albumSong = album?.theme?.soundtrack && album.theme.soundtrack.kind !== 'spotify' ? album.theme.soundtrack : null

  const field = 'h-11 w-full rounded-xl border border-white/15 bg-night-950/60 px-3 text-paper-50 focus:outline-none focus:ring-2 focus:ring-brass-400/40'
  const label = 'mb-1.5 mt-5 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55'

  function pickLook(id) {
    const l = lookOf(id)
    onChange({ look: id, height: Math.round(el.width * l.h / l.w) })
  }

  async function pickFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|aac|ogg|oga|wav|flac|opus)$/i.test(file.name)) {
      setError(`“${file.name}” isn't a song file. Pick an MP3, M4A, OGG or WAV.`); return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`That song is ${(file.size / 1048576).toFixed(1)} MB. Pick one under ${MAX_MB} MB, or paste a link instead.`); return
    }
    setBusy(true); setProgress(0)
    try {
      const { url } = await uploadAudio(file, album.id, setProgress)
      const name = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 80)
      onChange({ song: { kind: 'file', url, title: name }, ...(el.title ? {} : { title: name.slice(0, 40) }) })
    } catch (err) {
      setError(`The song didn't upload: ${err.message}. You can paste a YouTube or song link instead.`)
    } finally { setBusy(false) }
  }

  function useLink(e) {
    e.preventDefault()
    setError(null)
    const t = parseTrackLink(link)
    if (!t) { setError('Paste a full link that starts with https://'); return }
    if (t.kind === 'spotify') { setError("Spotify songs can't play inside other apps. Use a YouTube link or a song file."); return }
    onChange({ song: t, ...(el.title || !t.title ? {} : { title: t.title.slice(0, 40) }) })
    setLink('')
  }

  const song = el.song
  return (
    <Sheet title="Music card" subtitle="Changes save with the page" onClose={onClose} clearScrim>
      <div className="max-h-[64vh] overflow-y-auto px-4 pb-5">
        <div className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {MUSIC_LOOKS.map(l => {
            const on = (el.look || 'vinyl') === l.id
            return (
              <button key={l.id} type="button" onClick={() => pickLook(l.id)} aria-pressed={on}
                className={`flex w-[104px] shrink-0 flex-col items-center gap-1.5 rounded-xl p-2 ${on ? 'bg-brass-400/15 ring-1 ring-brass-400/60' : 'bg-white/[.04]'}`}>
                <span className="flex h-[64px] w-[88px] items-center justify-center rounded-lg bg-paper-50">
                  <span style={{ width: 80, height: 56 }}><MusicCard el={{ ...el, look: l.id, width: 80, height: 56 }} /></span>
                </span>
                <span className={`text-center text-2xs leading-tight ${on ? 'text-brass-200' : 'text-paper-300/80'}`}>{l.label}</span>
              </button>
            )
          })}
        </div>

        <div className="mt-4 flex justify-center rounded-xl bg-paper-50 py-4">
          <div style={{ width: 230, height: Math.round(230 * lookOf(el.look).h / lookOf(el.look).w) }}>
            <MusicCard el={{ ...el, width: 230, height: Math.round(230 * lookOf(el.look).h / lookOf(el.look).w) }} demo />
          </div>
        </div>

        <p className={label}>Song name and artist</p>
        <div className="flex gap-2">
          <input value={el.title || ''} maxLength={40} onChange={e => onChange({ title: e.target.value })} placeholder={song?.title || albumSong?.title || 'Our song'} aria-label="Song name" className={field} />
          <input value={el.artist || ''} maxLength={40} onChange={e => onChange({ artist: e.target.value })} placeholder="Artist" aria-label="Artist" className={field} />
        </div>
        {(el.look === 'note' || el.look === 'cassette') && (
          <input value={el.words || ''} maxLength={60} onChange={e => onChange({ words: e.target.value })}
            placeholder={el.look === 'note' ? 'The song from our day' : 'Words on the label'} aria-label="Handwritten words" className={`${field} mt-2`} />
        )}

        <p className={label}>What it plays</p>
        {song ? (
          <div className="flex items-center gap-3 rounded-xl bg-white/[.04] px-3 py-2.5">
            <Icon name="music" size={20} className="shrink-0 text-brass-300" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-paper-50">{song.title || (song.kind === 'youtube' ? 'YouTube video' : 'Song')}</p>
              <p className="text-2xs text-paper-300/60">Its own song, {song.kind === 'file' ? 'uploaded' : song.kind === 'youtube' ? 'from YouTube' : 'from a link'}</p>
            </div>
            <button type="button" className="btn btn-sm btn-ghost-dark" onClick={() => onChange({ song: null })}>Remove</button>
          </div>
        ) : (
          <p className="text-sm text-paper-300/75">
            {albumSong ? `The album's music${albumSong.title ? `, “${albumSong.title}”` : ''}. Give it its own song below to play something else.` : "The album has no music yet. Give this card its own song below, or add the album's music under Music and date."}
          </p>
        )}
        <input ref={fileRef} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac,.opus" className="hidden" onChange={pickFile} />
        <button type="button" className="btn btn-md btn-brass mt-3 w-full" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Icon name="upload" size={18} />
          {busy ? `Uploading… ${Math.round(progress)}%` : song ? 'Upload a different song' : 'Upload its own song'}
        </button>
        <form onSubmit={useLink} className="mt-2 flex gap-2">
          <input value={link} onChange={e => setLink(e.target.value)} placeholder="Or paste a YouTube or song link" aria-label="Song link" className={`${field} flex-1`} />
          <button type="submit" className="btn btn-md btn-outline-dark" disabled={busy || !link.trim()}>Use</button>
        </form>
        <p className="mt-1.5 text-2xs text-paper-300/55">In the book, a card's own song starts when its page opens and the album's music comes back when the page turns. Readers can tap the card to pause it.</p>
        {error && <p role="alert" className="mt-2 text-sm text-danger-400">{error}</p>}

        <p className={label}>Cover</p>
        <div className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {ARTS.map(a => {
            const on = !el.coverUrl && (el.art || 'sunset') === a.id
            return (
              <button key={a.id} type="button" aria-pressed={on} aria-label={`${a.label} colours`} onClick={() => onChange({ coverUrl: '', art: a.id })}
                className={`h-14 w-14 shrink-0 rounded-lg ring-offset-2 ring-offset-night-800 ${on ? 'ring-2 ring-brass-400' : 'ring-1 ring-white/15'}`}
                style={{ background: `linear-gradient(180deg, ${a.sky[0]}, ${a.sky[1]} 50%, ${a.hill[0]})` }} />
            )
          })}
          {photos.map(url => (
            <button key={url} type="button" aria-pressed={el.coverUrl === url} aria-label="Use this photo as the cover" onClick={() => onChange({ coverUrl: url })}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg ring-offset-2 ring-offset-night-800 ${el.coverUrl === url ? 'ring-2 ring-brass-400' : 'ring-1 ring-white/15'}`}>
              <img src={url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-2xs text-paper-300/55">{photos.length ? 'Pick colours, or one of this page’s photos.' : 'Pick colours. Photos on this page show up here too.'}</p>
      </div>
    </Sheet>
  )
}
