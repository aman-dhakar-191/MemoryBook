import { useEffect, useState } from 'react'
import './MusicCard.css'
import { useMusic, toggle, albumTrack, songTime } from '../lib/musicPlayer'

// A music card on a page: a record, cassette, player and so on that plays a
// song in the book and moves while it plays.
//
// el = {
//   type: 'music', look: <MUSIC_LOOKS id>, title, artist, words,
//   coverUrl,             a photo for the cover (else a drawn cover in `art`)
//   art: <ARTS id>,
//   song,                 its own song ({ kind, url, id, title }); none plays the album's music
// }
//
// In the book the card is a real <button> whose children ignore the pointer,
// so the page-flip library lets the tap through instead of turning the page.

export const MUSIC_LOOKS = [
  { id: 'vinyl', label: 'Vinyl record', w: 280, h: 200 },
  { id: 'cassette', label: 'Cassette tape', w: 262, h: 168 },
  { id: 'player', label: 'Modern player', w: 232, h: 302 },
  { id: 'stream', label: 'Dark music app', w: 286, h: 142 },
  { id: 'polaroid', label: 'Polaroid', w: 212, h: 246 },
  { id: 'note', label: 'Song note', w: 270, h: 152 },
  { id: 'sticker', label: 'Small sticker', w: 210, h: 56 },
  { id: 'radio', label: 'Retro radio', w: 270, h: 176 },
]
export const lookOf = id => MUSIC_LOOKS.find(l => l.id === id) || MUSIC_LOOKS[0]

export const ARTS = [
  { id: 'sunset', label: 'Sunset', sky: ['#F7A76C', '#E8687A', '#6B3E7A'], sun: '#FFE3A3', hill: ['#3E2350', '#24132F'] },
  { id: 'ocean', label: 'Ocean', sky: ['#BDE6EE', '#6FB0D3', '#2B5C8A'], sun: '#FFF6D8', hill: ['#1F4466', '#122B44'] },
  { id: 'rose', label: 'Rose', sky: ['#FBE0E3', '#EFA2B4', '#A9476B'], sun: '#FFF1F1', hill: ['#7A2E4E', '#541C35'] },
  { id: 'forest', label: 'Forest', sky: ['#EAF1C9', '#A8C98B', '#4E7E5E'], sun: '#FFF7CF', hill: ['#2F5D50', '#1D3D34'] },
  { id: 'night', label: 'Night', sky: ['#8C7BC4', '#463D86', '#16163A'], sun: '#F4EFD8', hill: ['#151231', '#0A0920'] },
]

export function newMusicCard(look = 'vinyl', x = 70, y = 200) {
  const l = lookOf(look)
  const width = Math.min(300, l.w)
  return { type: 'music', look, title: '', artist: '', words: '', coverUrl: '', art: 'sunset', song: null, x, y, width, height: Math.round(width * l.h / l.w), rotation: look === 'polaroid' ? 3 : look === 'note' ? -2 : 0 }
}

/** The song a card plays: its own, else the album's music. */
export function cardSong(el) {
  return el.song ? { key: `card:${el.id}`, track: el.song } : { key: 'album', track: albumTrack() }
}

const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/**
 * interactive: in the book, tap to play or pause.
 * demo: the editor's preview, always playing.
 * Otherwise (editor page, thumbnails, print) it shows the playing pose, standing still.
 */
export default function MusicCard({ el, interactive = false, demo = false }) {
  const music = useMusic()
  const [local, setLocal] = useState(false) // no song anywhere: the tap only moves the card
  const { key, track } = interactive ? cardSong(el) : { key: null, track: null }
  const playing = interactive ? (track ? music.key === key && music.playing : local) : true
  const run = playing && (interactive || demo)
  const l = lookOf(el.look)
  const k = Math.min(el.width / l.w, el.height / l.h)

  const face = (
    <div style={{ position: 'relative', width: '100%', height: '100%', pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: '50%', top: '50%', width: l.w, height: l.h, transform: `translate(-50%, -50%) scale(${k})`, pointerEvents: 'none' }}>
        <Look el={el} look={l.id} playing={playing} run={run} still={!interactive && !demo} />
      </div>
    </div>
  )
  if (!interactive) return face
  const name = el.title || track?.title || 'the song'
  return (
    <button type="button" data-music-card=""
      onClick={e => { e.stopPropagation(); if (track) toggle(key, track); else setLocal(v => !v) }}
      aria-label={playing ? `Pause ${name}` : `Play ${name}`} aria-pressed={playing}
      style={{ width: '100%', height: '100%', padding: 0, border: 0, background: 'none', cursor: 'pointer', pointerEvents: 'auto', display: 'block' }}>
      {face}
    </button>
  )
}

function Art({ el, className = '', style }) {
  const a = ARTS.find(x => x.id === el.art) || ARTS[0]
  return (
    <div className={`art ${className}`} style={{ background: `linear-gradient(180deg, ${a.sky[0]} 0%, ${a.sky[1]} 48%, ${a.sky[2]} 100%)`, ...style }}>
      {el.coverUrl ? <img src={el.coverUrl} alt="" draggable={false} /> : (
        <>
          <span className="sun" style={{ background: a.sun, boxShadow: `0 0 30px ${a.sun}` }} />
          <span className="hill" style={{ background: `linear-gradient(180deg, ${a.hill[0]}, ${a.hill[1]})` }} />
          <span className="fig" style={{ left: '40%', background: a.hill[1] }} />
          <span className="fig" style={{ left: '51%', height: '17%', background: a.hill[1] }} />
        </>
      )}
    </div>
  )
}

const PLAY = <path d="M8 5v14l11-7z" />
const PAUSE = <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
const Eq = ({ n = 4 }) => <span className="eq">{Array.from({ length: n }, (_, i) => <b key={i} />)}</span>
const Reel = () => (
  <svg className="spin" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="5" fill="#fff" stroke="#3A2C27" strokeWidth="2" /><path d="M14 2v6M14 20v6M2 14h6M20 14h6" stroke="#3A2C27" strokeWidth="3" /></svg>
)
const WAVE = Array.from({ length: 26 }, (_, i) => {
  const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
  const r2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1
  return { h: 30 + r * 70, d: 0.6 + r2 * 0.8, delay: -r2 }
})

// The progress bar and clock of the player looks. A song file reports its real
// time; otherwise the clock counts from when it started.
function useClock(run) {
  const [t, setT] = useState({ cur: 0, dur: null })
  useEffect(() => {
    if (!run) return
    let fake = 0
    const tick = () => {
      const real = songTime()
      if (real) setT(real)
      else { fake += 1; setT({ cur: fake, dur: null }) }
    }
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [run])
  return t
}

function useProgress(run, still) {
  const t = useClock(run)
  const share = still ? 0.38 : t.dur ? t.cur / t.dur : (t.cur % 210) / 210
  return { bar: <div className="bar"><i style={{ width: `${Math.round(share * 1000) / 10}%` }} /></div>, cur: still ? '' : fmt(t.cur), dur: !still && t.dur ? fmt(t.dur) : '' }
}

function Look({ el, look, playing, run, still }) {
  const cls = `mc mc-${look} ${playing ? 'mc-on' : 'mc-off'} ${run ? 'mc-run' : ''}`
  const box = { width: '100%', height: '100%' }
  const title = el.title || el.song?.title || 'Our song'
  const words = el.words || title
  const icon = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">{playing && !still ? PAUSE : PLAY}</svg>

  if (look === 'cassette') {
    return (
      <div className={cls} style={box}>
        <div className="lab">
          <span className="t hand one">{words}</span><span className="side">A</span>
          <div className="win"><span className="reel big"><Reel /></span><span className="reel"><Reel /></span></div>
        </div>
        <div className="foot"><i /><i /><i /><i /></div>
      </div>
    )
  }
  if (look === 'player') return <Player el={el} cls={cls} box={box} title={title} icon={icon} run={run} still={still} />
  if (look === 'stream') return <Stream el={el} cls={cls} box={box} title={title} icon={icon} run={run} still={still} playing={playing} />
  if (look === 'polaroid') {
    return (
      <div className={cls} style={box}>
        <Art el={el} />
        <div className="ring"><span style={{ marginTop: -24 }}><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff">{playing && !still ? PAUSE : PLAY}</svg></span></div>
        <div className="cap"><Eq /><span className="hand one">{title}</span></div>
      </div>
    )
  }
  if (look === 'note') {
    return (
      <div className={cls} style={box}>
        <div className="hand t">{el.words || 'The song from our day'}</div>
        <div className="hand s one">{[title, el.artist].filter(Boolean).join(' · ')}</div>
        <div className="row">
          <span className="btn">{icon}</span>
          <span className="wave">{WAVE.map((w, i) => <b key={i} style={{ height: `${w.h}%`, animationDuration: `${w.d}s`, animationDelay: `${w.delay}s` }} />)}</span>
        </div>
      </div>
    )
  }
  if (look === 'sticker') {
    return (
      <div className={cls} style={box}>
        <span className="mini spin"><Art el={el} /></span>
        <span className="ti one">{title}</span>
        <Eq />
      </div>
    )
  }
  if (look === 'radio') {
    const a = ARTS.find(x => x.id === el.art) || ARTS[0]
    const body = { sunset: ['#86B7A6', '#6A9C8B', '#3F5E54', '#5A8576'], ocean: ['#9CC4E4', '#6E9FC8', '#36597A', '#557FA6'], rose: ['#F0B3BF', '#D98A9C', '#8E3B5A', '#C0697F'], forest: ['#B9CF8F', '#93B06A', '#4E6B3A', '#7A9858'], night: ['#8C86B8', '#686296', '#34305C', '#55508A'] }[a.id]
    return (
      <div className={cls} style={box}>
        <span className="handle" style={{ borderColor: body[2] }} />
        <div className="body" style={{ background: `linear-gradient(180deg, ${body[0]}, ${body[1]})` }}>
          <span className="knobs"><i style={{ background: body[2] }} /><i style={{ background: body[2] }} /></span>
          <span className="grill l" style={{ boxShadow: `inset 0 0 0 5px ${body[3]}` }}><i className={playing ? 'thump' : ''} /></span>
          <span className="dial"><span className={`needle ${playing ? 'tune' : ''}`} /></span>
          <span className="t hand one">{title}</span>
          <span className="grill r" style={{ boxShadow: `inset 0 0 0 5px ${body[3]}` }}><i className={playing ? 'thump' : ''} /></span>
        </div>
      </div>
    )
  }
  // vinyl
  return (
    <div className={cls} style={box}>
      <Art el={el} className="sleeve" />
      <div className="record"><div className="disc spin"><div className="label"><Art el={el} /></div></div><div className="shine" /></div>
      <svg className="arm" viewBox="0 0 70 150" aria-hidden="true"><circle cx="52" cy="18" r="13" fill="#CFC5B4" /><circle cx="52" cy="18" r="6" fill="#8D8270" /><path d="M52 18 L56 108 L38 132" fill="none" stroke="#B9AE9C" strokeWidth="5" strokeLinecap="round" /><rect x="28" y="126" width="18" height="12" rx="2" transform="rotate(35 37 132)" fill="#3B2F28" /></svg>
      <span className="hand one" style={{ position: 'absolute', left: 10, width: 150, top: 150, zIndex: 3, color: '#FFF3DF', fontSize: 22, lineHeight: 1, textShadow: '0 1px 3px rgba(0,0,0,.5)', transform: 'rotate(-3deg)' }}>{title}</span>
    </div>
  )
}

function Player({ el, cls, box, title, icon, run, still }) {
  const p = useProgress(run, still)
  return (
    <div className={cls} style={box}>
      <Art el={el} />
      <div className="ti one">{title}</div>
      <div className="ar one">{el.artist}</div>
      {p.bar}
      <div className="times"><span>{p.cur}</span><span>{p.dur}</span></div>
      <div className="ctrl">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14L9 12z" /></svg>
        <span className="pp">{icon}</span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l11-7z" /></svg>
      </div>
    </div>
  )
}

function Stream({ el, cls, box, title, icon, run, still, playing }) {
  const p = useProgress(run, still)
  const a = ARTS.find(x => x.id === el.art) || ARTS[0]
  return (
    <div className={cls} style={box}>
      <span className="glow pulse" style={{ background: a.sky[1] }} />
      <Art el={el} />
      <div style={{ zIndex: 1, minWidth: 0 }}>
        <div className="np"><Eq n={3} /><span>{playing ? 'Now playing' : 'Paused'}</span></div>
        <div className="ti one">{title}</div>
        <div className="ar one">{el.artist}</div>
        {p.bar}
      </div>
      <div className="bot">
        <span className="pp">{icon}</span>
        <div className="times">{p.cur}{p.dur ? ` / ${p.dur}` : ''}</div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="#FF4E5B"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.8-8 11-8 11z" /></svg>
      </div>
    </div>
  )
}
