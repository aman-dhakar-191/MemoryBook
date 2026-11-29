import React, { useEffect, useRef, useState } from 'react'
import HTMLFlipBook from 'react-pageflip'
import Icon from '../ui/Icon'
import BookPage from './BookPage'
import { PAGE_W, PAGE_H } from '../lib/layouts'
import { paperCss } from '../lib/look'

const SPEEDS = [3, 5, 8]
const RATIO = PAGE_W / PAGE_H

const Leaf = React.forwardRef(({ children, style, w, h }, ref) => (
  <div ref={ref} style={{ width: w, height: h, overflow: 'hidden', ...style }}>{children}</div>
))
Leaf.displayName = 'Leaf'

function fit() {
  const w = window.innerWidth, h = window.innerHeight
  const pageH = Math.floor(Math.min(h - 32, (w - 32) / RATIO))
  return { w: Math.floor(pageH * RATIO), h: pageH }
}

// Full-screen slideshow: the pages turn by themselves, with optional music
// picked from the device (it is played here and never uploaded).
export default function Slideshow({ album, pages, startIndex = 0, onClose }) {
  const rootRef = useRef(null)
  const bookRef = useRef(null)
  const audioRef = useRef(null)
  const musicInput = useRef(null)
  const hideTimer = useRef(null)
  const [size, setSize] = useState(fit)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(5)
  const [index, setIndex] = useState(Math.min(startIndex, Math.max(pages.length - 1, 0)))
  const [chrome, setChrome] = useState(true)
  const [song, setSong] = useState(null) // { name, url }

  // Full screen where the browser allows it; the overlay already covers the page anyway.
  useEffect(() => {
    rootRef.current?.requestFullscreen?.().catch(() => {})
    const onResize = () => setSize(fit())
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    }
  }, [])

  // Leaving full screen with the browser's own control ends the show.
  const entered = useRef(false)
  useEffect(() => {
    const onFs = () => {
      if (document.fullscreenElement) entered.current = true
      else if (entered.current) onClose()
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [onClose])

  // Turn the page every few seconds, and go back to the start after the last one.
  useEffect(() => {
    if (!playing || pages.length < 2) return
    const id = setInterval(() => {
      const flip = bookRef.current?.pageFlip()
      if (!flip) return
      if (flip.getCurrentPageIndex() >= pages.length - 1) flip.turnToPage(0)
      else flip.flipNext()
    }, speed * 1000)
    return () => clearInterval(id)
  }, [playing, speed, pages.length])

  useEffect(() => {
    const a = audioRef.current
    if (!a || !song) return
    if (playing) a.play().catch(() => {})
    else a.pause()
  }, [playing, song])

  useEffect(() => () => { if (song) URL.revokeObjectURL(song.url) }, [song])

  // Controls fade out while the show runs and come back on any touch or key.
  function wake() {
    setChrome(true)
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setChrome(false), 3000)
  }
  useEffect(() => {
    wake()
    const onKey = e => {
      wake()
      if (e.key === 'Escape') onClose()
      else if (e.key === ' ') { e.preventDefault(); setPlaying(p => !p) }
      else if (e.key === 'ArrowRight') bookRef.current?.pageFlip().flipNext()
      else if (e.key === 'ArrowLeft') bookRef.current?.pageFlip().flipPrev()
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(hideTimer.current) }
  }, [onClose])

  function pickSong(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setSong({ name: file.name.replace(/\.\w+$/, ''), url: URL.createObjectURL(file) })
    setPlaying(true)
  }

  const k = size.w / PAGE_W
  const show = chrome || !playing

  return (
    <div ref={rootRef} role="dialog" aria-label={`Slideshow of ${album.title}`}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black"
      onPointerMove={wake} onPointerDown={wake} style={{ cursor: show ? 'auto' : 'none' }}>
      {pages.length === 0 ? (
        <p className="text-paper-200">This album has no pages yet.</p>
      ) : (
        <div style={{ width: size.w, height: size.h }}>
          <HTMLFlipBook
            key={`${size.w}x${size.h}`}
            ref={bookRef}
            width={size.w}
            height={size.h}
            size="fixed"
            startPage={index}
            usePortrait
            showCover={false}
            flippingTime={900}
            drawShadow
            maxShadowOpacity={0.4}
            mobileScrollSupport={false}
            onFlip={e => setIndex(e.data)}
          >
            {pages.map((page, i) => (
              <Leaf key={page.id} w={size.w} h={size.h} style={{ background: paperCss(page.background) }}>
                <div style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${k})`, transformOrigin: 'top left' }}>
                  <BookPage page={page} pageNumber={i + 1} canvasW={PAGE_W} canvasH={PAGE_H} />
                </div>
              </Leaf>
            ))}
          </HTMLFlipBook>
        </div>
      )}

      {song && <audio ref={audioRef} src={song.url} loop />}
      <input ref={musicInput} type="file" accept="audio/*" className="hidden" onChange={pickSong} aria-label="Choose music" />

      <div className={`pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent px-4 pb-10 pt-4 transition-opacity duration-300 ${show ? 'opacity-100' : 'opacity-0'}`}>
        <p className="min-w-0 truncate font-display text-lg text-paper-50">{album.title}</p>
        <button type="button" onClick={onClose} aria-label="Close slideshow"
          className="icon-btn pointer-events-auto bg-white/10 text-paper-50 hover:bg-white/20">
          <Icon name="close" size={20} />
        </button>
      </div>

      <div className={`absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-2 bg-gradient-to-t from-black/75 to-transparent px-4 pb-6 pt-12 transition-opacity duration-300 ${show ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
        <button type="button" onClick={() => setPlaying(p => !p)} className="btn btn-md btn-brass" aria-label={playing ? 'Pause' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play'} size={18} />
          {playing ? 'Pause' : 'Play'}
        </button>
        <div className="flex items-center gap-1 rounded-full bg-white/10 p-1" role="group" aria-label="Seconds per page">
          {SPEEDS.map(s => (
            <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}
              className={`h-9 rounded-full px-3 text-sm ${speed === s ? 'bg-paper-50 text-night-900' : 'text-paper-100 hover:bg-white/10'}`}>
              {s}s
            </button>
          ))}
        </div>
        <button type="button" onClick={() => (song ? setSong(null) : musicInput.current?.click())}
          className="btn btn-md btn-outline-dark max-w-[14rem]">
          <Icon name="music" size={18} />
          <span className="truncate">{song ? `${song.name} · Stop` : 'Add music'}</span>
        </button>
        <p className="w-full text-center text-xs text-paper-300/70">Page {index + 1} of {pages.length}</p>
      </div>
    </div>
  )
}
