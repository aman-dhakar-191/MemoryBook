import { useEffect, useRef, useState } from 'react'
import Sheet from '../ui/Sheet'
import Icon from '../ui/Icon'
import { updateAlbum } from '../firebase/firestore'
import { uploadAudio } from '../firebase/storage'
import { parseDay, formatDayMonth } from '../lib/days'

// An album's soundtrack, kept in album.theme.soundtrack:
//   { kind: 'file' | 'link', url, title }    a song file (uploaded, or a direct link)
//   { kind: 'youtube', id, url, title }       a YouTube video, played in a small player
// It plays quietly while the book is open, starting at the first tap (browsers
// don't let sound start before one), and remembers if this reader muted it.

const MAX_MB = 15

/** What a pasted link is, or null. */
export function parseTrackLink(text) {
  let u
  try { u = new URL(text.trim()) } catch { return null }
  if (u.protocol !== 'https:') return null
  const host = u.hostname.replace(/^www\.|^m\.|^music\./, '')
  let id = null
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com') {
    id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/) || [])[1] || null
  }
  if (id && /^[\w-]{6,20}$/.test(id)) return { kind: 'youtube', id, url: `https://www.youtube.com/watch?v=${id}`, title: '' }
  if (host === 'open.spotify.com' || host.endsWith('spotify.com')) return { kind: 'spotify' }
  return { kind: 'link', url: u.toString(), title: decodeURIComponent(u.pathname.split('/').pop() || '').replace(/\.[a-z0-9]+$/i, '') }
}

const muteKey = id => `mb-music-muted-${id}`
function readMuted(id) { try { return localStorage.getItem(muteKey(id)) === '1' } catch { return false } }
function saveMuted(id, v) { try { localStorage.setItem(muteKey(id), v ? '1' : '0') } catch { /* private mode */ } }

/**
 * The player: a small header button to mute or play, plus the hidden audio
 * (or a small YouTube player in the corner while it plays).
 */
export function SoundtrackPlayer({ album }) {
  const track = album.theme?.soundtrack
  const [muted, setMuted] = useState(() => readMuted(album.id))
  const [started, setStarted] = useState(false) // the reader has tapped once
  const [failed, setFailed] = useState(false)
  const audioRef = useRef(null)
  const ytRef = useRef(null)
  const ytReady = useRef(false)
  const key = track ? `${track.kind}:${track.id || track.url}` : ''

  useEffect(() => { setFailed(false); ytReady.current = false }, [key])

  // Sound may only start after a tap or key press on the page.
  useEffect(() => {
    if (!track || started) return
    const go = () => setStarted(true)
    window.addEventListener('pointerdown', go, { once: true, capture: true })
    window.addEventListener('keydown', go, { once: true, capture: true })
    return () => {
      window.removeEventListener('pointerdown', go, { capture: true })
      window.removeEventListener('keydown', go, { capture: true })
    }
  }, [track, started])

  const playing = !!track && started && !muted && !failed
  const playingRef = useRef(playing)
  playingRef.current = playing

  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    a.volume = 0.35
    if (playing) a.play().catch(() => {})
    else a.pause()
  }, [playing, key])

  function yt(func, args = []) {
    ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com')
  }
  useEffect(() => {
    if (track?.kind !== 'youtube' || !ytReady.current) return
    if (playing) { yt('setVolume', [35]); yt('playVideo') } else yt('pauseVideo')
  }, [playing, key]) // eslint-disable-line react-hooks/exhaustive-deps

  // Stop when the book closes.
  useEffect(() => () => { audioRef.current?.pause() }, [])

  if (!track || track.kind === 'spotify') return null

  function toggle() {
    const next = !muted
    setMuted(next)
    saveMuted(album.id, next)
    setStarted(true)
  }

  const label = failed ? "The album's music couldn't play" : playing ? 'Mute the music' : 'Play the music'
  return (
    <>
      <button type="button" onClick={toggle} className="icon-btn btn-ghost-dark" aria-label={label} title={track.title || label} aria-pressed={playing}>
        <Icon name={playing ? 'volume' : 'mute'} size={20} className={playing ? 'text-brass-200' : failed ? 'text-danger-400' : ''} />
      </button>
      {track.kind !== 'youtube' && (
        <audio ref={audioRef} src={track.url} loop preload="none" onError={() => setFailed(true)} />
      )}
      {track.kind === 'youtube' && started && (
        <iframe
          ref={ytRef}
          title="Album music"
          src={`https://www.youtube-nocookie.com/embed/${track.id}?enablejsapi=1&loop=1&playlist=${track.id}&controls=0&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`}
          allow="autoplay; encrypted-media"
          onLoad={() => {
            ytReady.current = true
            // Ask the player to report back, then start it.
            ytRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), 'https://www.youtube-nocookie.com')
            setTimeout(() => { if (playingRef.current) { yt('setVolume', [35]); yt('playVideo') } }, 400)
          }}
          className={`fixed bottom-[88px] left-3 z-40 aspect-video w-28 rounded-lg border-0 shadow-float transition-opacity ${playing ? 'opacity-90' : 'pointer-events-none opacity-0'}`}
        />
      )}
    </>
  )
}

/** Setting the album's music and date. Changes save straight away. */
export function SoundtrackSheet({ album, onClose, onAlbumUpdate }) {
  const track = album.theme?.soundtrack || null
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(null) // 'upload' | 'save'
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)
  const fileRef = useRef(null)

  async function saveTheme(patch) {
    const theme = { ...(album.theme || {}), ...patch }
    for (const k of Object.keys(theme)) if (theme[k] === undefined) delete theme[k]
    await updateAlbum(album.id, { theme })
    onAlbumUpdate?.({ ...album, theme })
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
    setBusy('upload'); setProgress(0)
    try {
      const { url } = await uploadAudio(file, album.id, setProgress)
      await saveTheme({ soundtrack: { kind: 'file', url, title: file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 80) } })
    } catch (err) {
      setError(`The song didn't upload: ${err.message}. You can paste a YouTube or song link instead.`)
    } finally { setBusy(null) }
  }

  async function useLink(e) {
    e.preventDefault()
    setError(null)
    const t = parseTrackLink(link)
    if (!t) { setError('Paste a full link that starts with https://'); return }
    if (t.kind === 'spotify') { setError("Spotify songs can't play inside other apps. Use a YouTube link or a song file."); return }
    setBusy('save')
    try { await saveTheme({ soundtrack: t }); setLink('') }
    catch { setError("That didn't save. Try again.") }
    finally { setBusy(null) }
  }

  async function remove() {
    setBusy('save'); setError(null)
    try { await saveTheme({ soundtrack: undefined }) } catch { setError("That didn't save. Try again.") } finally { setBusy(null) }
  }

  async function setDate(v) {
    setError(null)
    try { await saveTheme({ date: parseDay(v) ? v : undefined }) } catch { setError("That didn't save. Try again.") }
  }

  const field = 'h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-night-950/60 px-3 text-paper-50 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-brass-400/40'
  const label = 'mb-1.5 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55'
  return (
    <Sheet title="Music and date" subtitle="Changes save straight away" onClose={onClose}>
      <div className="max-h-[64vh] overflow-y-auto px-5 pb-6">
        <p className={label}>Soundtrack</p>
        {track ? (
          <div className="flex items-center gap-3 rounded-xl bg-white/[.04] px-3 py-2.5">
            <Icon name="music" size={20} className="shrink-0 text-brass-300" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-paper-50">{track.title || (track.kind === 'youtube' ? 'YouTube video' : 'Song')}</p>
              <p className="text-2xs text-paper-300/60">{track.kind === 'file' ? 'Uploaded song' : track.kind === 'youtube' ? 'From YouTube' : 'From a link'}</p>
            </div>
            <button type="button" className="btn btn-sm btn-ghost-dark" disabled={!!busy} onClick={remove}>Remove</button>
          </div>
        ) : (
          <p className="text-sm text-paper-300/75">No music yet. It plays softly while the book is open, and readers can mute it.</p>
        )}

        <input ref={fileRef} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac,.opus" className="hidden" onChange={pickFile} />
        <button type="button" className="btn btn-md btn-brass mt-3 w-full" disabled={!!busy} onClick={() => fileRef.current?.click()}>
          <Icon name="upload" size={18} />
          {busy === 'upload' ? `Uploading… ${Math.round(progress)}%` : track ? 'Upload a different song' : 'Upload a song'}
        </button>
        <p className="mt-1.5 text-2xs text-paper-300/55">Up to {MAX_MB} MB. A 4-minute MP3 is about 4 MB of your cloud space.</p>

        <form onSubmit={useLink} className="mt-4 flex gap-2">
          <input value={link} onChange={e => setLink(e.target.value)} placeholder="Or paste a YouTube or song link" aria-label="Song link" className={field} />
          <button type="submit" className="btn btn-md btn-outline-dark" disabled={!!busy || !link.trim()}>Use</button>
        </form>
        <p className="mt-1.5 text-2xs text-paper-300/55">A link takes no space. YouTube plays in a small player in the corner.</p>

        <p className={`${label} mt-6`}>The album's date</p>
        <div className="flex gap-2">
          <input type="date" defaultValue={album.theme?.date || ''} onChange={e => setDate(e.target.value)} aria-label="Album date" className={field} />
        </div>
        <p className="mt-1.5 text-2xs text-paper-300/55">
          {album.theme?.date ? `On this day brings the album back every ${formatDayMonth(album.theme.date)}. ` : 'On this day brings the album back on this date in later years. '}
          A page's own date, set under More in the editor, wins.
        </p>

        {error && <p role="alert" className="mt-4 text-sm text-danger-400">{error}</p>}
      </div>
    </Sheet>
  )
}
