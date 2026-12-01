import { useSyncExternalStore } from 'react'

// One player for the whole book, so only one song plays at a time: the
// album's soundtrack (key 'album') or a music card's own song (key 'card:<id>').
// The header's music button and every music card read the same state, so a
// card spins exactly when its song is playing.
//
// A track is { kind: 'file' | 'link', url, title } or { kind: 'youtube', id, url, title }.

const YT_ORIGIN = 'https://www.youtube-nocookie.com'
const VOLUME = 0.35

let state = { key: null, playing: false, failed: null }
const listeners = new Set()
function set(patch) {
  state = { ...state, ...patch }
  listeners.forEach(l => l())
}

let album = { id: null, track: null }
let audio = null
let yt = null // { frame, id, ready }
let current = null // the track that's loaded

const trackKey = t => (t ? `${t.kind}:${t.id || t.url}` : '')

/** The album whose soundtrack plays as 'album'. Called by the header player. */
export function setAlbumTrack(albumId, track) {
  const changed = trackKey(track) !== trackKey(album.track)
  album = { id: albumId, track: track && track.kind !== 'spotify' ? track : null }
  if (changed && state.key === 'album') { pauseAll(); current = null; set({ key: null, playing: false }) }
}
export const albumTrack = () => album.track

const muteKey = id => `mb-music-muted-${id}`
export function albumMuted() {
  try { return localStorage.getItem(muteKey(album.id)) === '1' } catch { return false }
}
function saveMuted(v) {
  if (!album.id) return
  try { localStorage.setItem(muteKey(album.id), v ? '1' : '0') } catch { /* private mode */ }
}

function ytSend(func, args = []) {
  yt?.frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT_ORIGIN)
}

function showYt(on) {
  if (!yt) return
  yt.frame.style.opacity = on ? '0.9' : '0'
  yt.frame.style.pointerEvents = on ? 'auto' : 'none'
}

function startYoutube(t) {
  if (!yt || yt.id !== t.id) {
    yt?.frame.remove()
    const frame = document.createElement('iframe')
    frame.title = 'Music'
    frame.allow = 'autoplay; encrypted-media'
    frame.src = `${YT_ORIGIN}/embed/${encodeURIComponent(t.id)}?enablejsapi=1&autoplay=1&loop=1&playlist=${encodeURIComponent(t.id)}&controls=0&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`
    Object.assign(frame.style, {
      position: 'fixed', left: '12px', bottom: '88px', zIndex: 40, width: '112px', aspectRatio: '16 / 9',
      border: '0', borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,.35)', transition: 'opacity .2s', opacity: '0',
    })
    yt = { frame, id: t.id, ready: false }
    frame.onload = () => {
      yt.ready = true
      frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), YT_ORIGIN)
      setTimeout(() => { if (state.playing && current?.id === t.id) { ytSend('setVolume', [VOLUME * 100]); ytSend('playVideo') } }, 400)
    }
    document.body.appendChild(frame)
  } else if (yt.ready) {
    ytSend('setVolume', [VOLUME * 100]); ytSend('playVideo')
  }
  showYt(true)
}

function pauseAll() {
  audio?.pause()
  if (yt) { if (yt.ready) ytSend('pauseVideo'); showYt(false) }
}

/** Play `track` under `key`, pausing whatever else plays. */
export function play(key, track) {
  if (!track || track.kind === 'spotify') return
  if (trackKey(track) !== trackKey(current) || state.key !== key) pauseAll()
  current = track
  set({ key, playing: true, failed: state.failed === key ? null : state.failed })
  if (key === 'album') saveMuted(false)
  if (track.kind === 'youtube') { audio?.pause(); startYoutube(track); return }
  if (yt) { if (yt.ready) ytSend('pauseVideo'); showYt(false) }
  if (!audio) {
    audio = new Audio()
    audio.loop = true
    audio.preload = 'auto'
    audio.addEventListener('error', () => { if (state.playing) set({ playing: false, failed: state.key }) })
  }
  audio.volume = VOLUME
  if (audio.src !== track.url) audio.src = track.url
  audio.play().catch(err => {
    // A browser that blocks sound until a tap says NotAllowedError: that isn't a broken song.
    if (err?.name === 'NotAllowedError') set({ playing: false })
    else if (err?.name !== 'AbortError') set({ playing: false, failed: key })
  })
}

export function pause() {
  pauseAll()
  if (state.key === 'album') saveMuted(true)
  set({ playing: false })
}

export function toggle(key, track) {
  if (state.key === key && state.playing) pause()
  else play(key, track)
}

// Pages open in the book. A music card with its own song starts when its page
// opens and the album's music comes back when the page turns away. Browsers
// allow sound only after the reader's first tap or key press, so until then
// the open page just waits.
let unlocked = false
let pageCards = []
let listening = false

function listenForFirstTap() {
  if (listening || unlocked || typeof window === 'undefined') return
  listening = true
  const go = e => {
    window.removeEventListener('pointerdown', go, true)
    window.removeEventListener('keydown', go, true)
    listening = false
    unlocked = true
    // A first tap on a music card is that card's own play or pause.
    if (e.target?.closest?.('[data-music-card]')) return
    applyPage()
  }
  window.addEventListener('pointerdown', go, true)
  window.addEventListener('keydown', go, true)
}

function applyPage() {
  const own = pageCards.find(c => c.song && c.song.kind !== 'spotify')
  if (own) { play(`card:${own.id}`, own.song); return }
  const albumOn = album.track && !albumMuted()
  if (state.key?.startsWith('card:')) {
    if (albumOn) play('album', album.track)
    else { pauseAll(); set({ playing: false }) }
  } else if (!state.key && albumOn) {
    play('album', album.track)
  }
}

/** The music cards on the pages now open: [{ id, song }]. */
export function openPage(cards) {
  pageCards = cards
  if (unlocked) applyPage()
  else listenForFirstTap()
}

/** Stops everything and forgets the YouTube player. Called when the book closes. */
export function stop() {
  pageCards = []
  pauseAll()
  yt?.frame.remove()
  yt = null
  current = null
  set({ key: null, playing: false, failed: null })
}

/** Seconds into the song and its length, when the browser knows them (song files only). */
export function songTime() {
  if (!audio || current?.kind === 'youtube' || !state.playing) return null
  const dur = Number.isFinite(audio.duration) ? audio.duration : null
  return { cur: audio.currentTime || 0, dur }
}

const subscribe = l => { listeners.add(l); return () => listeners.delete(l) }
export const useMusic = () => useSyncExternalStore(subscribe, () => state)
export const musicState = () => state
