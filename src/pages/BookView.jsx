import React, { useRef, useState, useEffect, useCallback } from 'react'
import HTMLFlipBook from 'react-pageflip'
import { useDropzone } from 'react-dropzone'
import { subscribePages, addPage, updateAlbum, deleteAlbumWithPages, leaveAlbum, canEditAll, canAddPages, canEditPage } from '../firebase/firestore'
import { uploadPhotoOnce } from '../firebase/storage'
import BookPage from '../components/BookPage'
import PageEditor from './PageEditor'
import Icon from '../ui/Icon'
import Dialog from '../ui/Dialog'
import { paperCss, coverStyle, defaultPaper } from '../lib/look'
import AutoArrange from '../components/AutoArrange'
import ShareSheet from '../components/ShareSheet'
import AlbumLookSheet from '../components/AlbumLookSheet'
import { SoundtrackPlayer, SoundtrackSheet } from '../components/Soundtrack'
import { openPage } from '../lib/musicPlayer'
import { daysSealed } from '../lib/days'
import PagesSheet from '../components/PagesSheet'
import PrintBook from '../components/PrintBook'
import Slideshow from '../components/Slideshow'

// Page content is authored on a fixed 460×640 canvas (saved element coordinates
// depend on it). The book itself is sized to the screen and the content is scaled.
export const PAGE_W = 460
export const PAGE_H = 640
const RATIO = PAGE_W / PAGE_H

// `hard` pages (the covers) turn like stiff board instead of bending like paper.
const FlipPage = React.forwardRef(({ children, className = '', style, w, h, hard = false }, ref) => (
  <div ref={ref} className={className} data-density={hard ? 'hard' : 'soft'} style={{ width: w, height: h, overflow: 'hidden', ...style }}>
    {children}
  </div>
))
FlipPage.displayName = 'FlipPage'

// The stack of page edges beside the open book: thicker on the side with more
// pages, so you can see how far through the album you are.
function PageEdges({ spread, turned, total }) {
  const left = Math.max(0, turned - (spread ? 1 : 0))
  const right = Math.max(0, total - 1 - turned - (spread ? 1 : 0))
  const px = n => Math.min(9, Math.round(n / 2.5))
  const edge = (side, n) => {
    const w = px(n)
    if (!w) return null
    // In a spread the cover sits alone on one half, so its edges hug that half.
    const atCover = spread && turned === 0
    const atBack = spread && turned >= total - 1
    if ((side === 'left' && atCover) || (side === 'right' && atBack)) return null
    return (
      <div aria-hidden="true" className="pointer-events-none absolute"
        style={{
          top: 3, bottom: 3, width: w, [side]: -w,
          background: `repeating-linear-gradient(90deg, #F4ECDD 0 1px, #D9CCB5 1px 2px)`,
          borderRadius: side === 'left' ? '3px 0 0 3px' : '0 3px 3px 0',
          boxShadow: '0 2px 6px rgba(0,0,0,.35)',
        }} />
    )
  }
  return <>{edge('left', left)}{edge('right', right)}</>
}

// Work out the page size: two-page spread on wide screens, single page on phones.
function fitBook(w, h) {
  const padX = w < 640 ? 24 : 64
  const padY = w < 640 ? 28 : 48
  const aw = Math.max(0, w - padX), ah = Math.max(0, h - padY)
  const single = Math.floor(Math.min(aw, ah * RATIO, 560))
  const spread = Math.floor(Math.min(aw / 2, ah * RATIO, 560))
  const useSpread = w >= 760 && spread >= 260
  const pageW = useSpread ? spread : single
  return { spread: useSpread, pageW, pageH: Math.round(pageW / RATIO) }
}

export default function BookView({ album, role = 'legacy', uid = null, onBack, onAlbumUpdate, initialEditPageId, initialPageIndex = 0, onEditorPageCleared, sharedFiles = null, onSharedFilesDone }) {
  const editAll = canEditAll(role)
  const addOk = canAddPages(role)
  const isOwner = role === 'owner' || role === 'legacy'
  const isMember = role === 'viewer' || role === 'contributor' || role === 'editor'
  const viewOnly = !addOk
  const [shareOpen, setShareOpen] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [lookOpen, setLookOpen] = useState(false)
  const [musicOpen, setMusicOpen] = useState(false)
  const [pagesOpen, setPagesOpen] = useState(false)
  const [printOpen, setPrintOpen] = useState(false)
  const [showOpen, setShowOpen] = useState(false)
  const bookRef = useRef()
  const [pages, setPages] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingPage, setEditingPage] = useState(null)
  const pendingEditPageIdRef = useRef(initialEditPageId)
  const pendingPageIndexRef = useRef(initialPageIndex)
  const [coverUrl, setCoverUrl] = useState(album.coverUrl || null)
  const [uploadingCover, setUploadingCover] = useState(false)
  const stageRef = useRef(null)
  const [stage, setStage] = useState({ w: 0, h: 0 })
  const [menuOpen, setMenuOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [arrangeOpen, setArrangeOpen] = useState(false)
  const [notice, setNotice] = useState(null)
  const [pendingFlip, setPendingFlip] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [currentFlipPage, setCurrentFlipPage] = useState(initialPageIndex)
  const [reduceMotion] = useState(() => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
  })
  const returnPageRef = useRef(initialPageIndex)
  const [jumpMode, setJumpMode] = useState(false)
  const [jumpInput, setJumpInput] = useState('')
  const jumpInputRef = useRef(null)

  // Name the browser tab after the open album.
  useEffect(() => {
    const before = document.title
    document.title = album.title ? `${album.title} · MemoryBook` : 'MemoryBook'
    return () => { document.title = before }
  }, [album.title])

  // Measure the stage so the book always fits the screen (phones included).
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    let t
    const measure = () => {
      const r = el.getBoundingClientRect()
      setStage(prev => (Math.abs(prev.w - r.width) < 2 && Math.abs(prev.h - r.height) < 2 ? prev : { w: r.width, h: r.height }))
    }
    measure()
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(measure, 120) })
    ro.observe(el)
    return () => { ro.disconnect(); clearTimeout(t) }
  }, [editingPage])

  useEffect(() => {
    setLoading(true)
    const unsub = subscribePages(album.id, pages => {
      setPages(pages)
      setLoading(false)
      // Restore editor state from URL
      if (pendingEditPageIdRef.current) {
        const page = pages.find(p => p.id === pendingEditPageIdRef.current)
        if (page && canEditPage(role, page, uid)) {
          openPageEditor(page, pages)
          pendingEditPageIdRef.current = null
          onEditorPageCleared?.()
        }
      }
      // Jump to saved page index on first load
      if (pendingPageIndexRef.current > 0) {
        const target = pendingPageIndexRef.current
        pendingPageIndexRef.current = 0
        setTimeout(() => {
          bookRef.current?.pageFlip().turnToPage(target)
        }, 80)
      }
    }, () => {
      // Don't leave "Loading…" up forever if the pages can't be read.
      setLoading(false)
      setDeleteError("Couldn't load this album's pages. Check your connection, then reload.")
    })
    return unsub
  }, [album.id])

  // Update URL (replaceState — no history entry per flip) and currentFlipPage state
  function handleFlip(e) {
    const page = e.data
    setCurrentFlipPage(page)
    history.replaceState(
      { albumId: album.id, pageIndex: page },
      '',
      `#/${album.id}${page > 0 ? `/${page}` : ''}`
    )
  }

  function openPageEditor(page, pagesArr) {
    const list = pagesArr || pages
    const pageIdx = list.findIndex(p => p.id === page.id)
    returnPageRef.current = pageIdx >= 0 ? pageIdx + 1 : currentFlipPage
    history.pushState({ albumId: album.id, pageId: page.id }, '', `#/${album.id}/edit/${page.id}`)
    setEditingPage(page)
  }

  function closeEditor() {
    const target = returnPageRef.current
    history.pushState(
      { albumId: album.id, pageIndex: target },
      '',
      `#/${album.id}${target > 0 ? `/${target}` : ''}`
    )
    setEditingPage(null)
    setTimeout(() => {
      if (bookRef.current && target > 0) {
        bookRef.current.pageFlip().turnToPage(target)
      }
    }, 80)
  }

  async function handleAddPage() {
    const page = await addPage(album.id, pages.length, defaultPaper(album))
    setPages(prev => [...prev, page])
  }

  // Handle Android back button from editor → album view
  useEffect(() => {
    if (!editingPage) return
    const onPop = () => {
      const hash = window.location.hash
      if (!hash.includes('/edit/')) {
        setEditingPage(null)
        const target = returnPageRef.current
        setTimeout(() => {
          if (bookRef.current && target > 0) {
            bookRef.current.pageFlip().turnToPage(target)
          }
        }, 80)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [editingPage])

  // Keyboard navigation
  useEffect(() => {
    if (editingPage) return
    const onKey = e => {
      if (e.key === 'ArrowLeft') bookRef.current?.pageFlip().flipPrev()
      else if (e.key === 'ArrowRight') bookRef.current?.pageFlip().flipNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editingPage])

  // Photos shared from another app open straight in Auto-arrange, once the
  // album's pages are in (new pages go after the last one).
  const sharedOpenedRef = useRef(false)
  useEffect(() => {
    if (loading || sharedOpenedRef.current || !sharedFiles?.length) return
    sharedOpenedRef.current = true
    if (addOk) setArrangeOpen(true)
    else onSharedFilesDone?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, sharedFiles])

  // After auto-arrange, open the book on the first new page once those pages are in.
  useEffect(() => {
    if (!pendingFlip || pages.length < pendingFlip.needPages) return
    const t = setTimeout(() => {
      bookRef.current?.pageFlip().turnToPage(pendingFlip.index)
      setPendingFlip(null)
    }, 300)
    return () => clearTimeout(t)
  }, [pages.length, pendingFlip])

  async function handleDeleteAlbum() {
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteAlbumWithPages(album.id)
      onBack()
    } catch (err) {
      setDeleteError("Couldn't delete the album. Check your connection.")
      setConfirmDelete(false)
    } finally {
      setDeleting(false)
    }
  }

  function openJump() {
    if (pages.length === 0) return
    const start = currentFlipPage >= 1 && currentFlipPage <= pages.length ? currentFlipPage : 1
    setJumpInput(String(start))
    setJumpMode(true)
    setTimeout(() => jumpInputRef.current?.select(), 0)
  }

  // Jumps go straight to the page. An animated flip is undone by the re-render
  // that closing this box (or any other state change) causes mid-turn: the flip
  // library then lands one page past where you started instead of on the page asked for.
  function commitJump() {
    const n = parseInt(jumpInput, 10)
    if (!isNaN(n) && n >= 1 && n <= pages.length) {
      bookRef.current?.pageFlip().turnToPage(n)
    }
    setJumpMode(false)
  }

  const onCoverDrop = useCallback(async accepted => {
    const file = accepted[0]
    if (!file) return
    setUploadingCover(true)
    let url
    try {
      ({ url } = await uploadPhotoOnce(file, album.id))
    } catch (err) {
      setDeleteError(`Couldn't upload the cover photo${err?.message ? `: ${err.message}` : '.'}`)
      setUploadingCover(false)
      return
    }
    try {
      await updateAlbum(album.id, { coverUrl: url })
      setCoverUrl(url)
      onAlbumUpdate?.({ ...album, coverUrl: url })
    } catch (err) {
      setDeleteError(err?.code === 'permission-denied'
        ? "The photo uploaded, but you can't change this album's cover."
        : "The photo uploaded, but the new cover didn't save. Try again.")
    } finally {
      setUploadingCover(false)
    }
  }, [album, onAlbumUpdate])

  const { getInputProps: getCoverInputProps, open: openCoverPicker } = useDropzone({
    onDrop: onCoverDrop,
    accept: { 'image/*': [] },
    noClick: true,
    maxFiles: 1,
  })

  const currentPageObj = currentFlipPage > 0 && currentFlipPage <= pages.length
    ? pages[currentFlipPage - 1]
    : null

  // Tell the music player which pages are open, so a music card's song plays
  // while its page is open.
  const bookSpread = fitBook(stage.w, stage.h).spread
  const openIds = (() => {
    if (editingPage || currentFlipPage < 1 || currentFlipPage > pages.length) return []
    const idx = [currentFlipPage]
    if (bookSpread) idx.push(currentFlipPage % 2 === 1 ? currentFlipPage + 1 : currentFlipPage - 1)
    return idx.filter(i => i >= 1 && i <= pages.length).sort((a, b) => a - b).map(i => pages[i - 1])
  })()
  const openKey = openIds.map(p => `${p.id}:${(p.elements || []).filter(e => e.type === 'music').map(e => `${e.id}=${e.song?.id || e.song?.url || ''}`).join(',')}`).join('|')
  useEffect(() => {
    openPage(openIds.filter(p => !daysSealed(p)).flatMap(p => (p.elements || []).filter(e => e.type === 'music').map(e => ({ id: e.id, song: e.song || null }))))
  }, [openKey]) // eslint-disable-line react-hooks/exhaustive-deps

  if (editingPage) {
    const idx = pages.findIndex(p => p.id === editingPage.id)
    return (
      <PageEditor
        album={album}
        page={editingPage}
        pageNumber={idx >= 0 ? idx + 1 : null}
        otherPages={pages.filter(p => p.id !== editingPage.id)}
        onSave={closeEditor}
        onCancel={closeEditor}
      />
    )
  }

  const { spread, pageW, pageH } = fitBook(stage.w, stage.h)
  const k = pageW / PAGE_W
  const ready = !loading && pageW > 80
  const startPage = Math.min(currentFlipPage, pages.length + 1)
  const onCover = currentFlipPage === 0
  const atEnd = currentFlipPage >= Math.max(pages.length, 1) + 1
  const position = pages.length === 0
    ? 'Cover'
    : currentFlipPage === 0
      ? 'Cover'
      : currentFlipPage > pages.length
        ? 'Back cover'
        : spread && currentFlipPage + 1 <= pages.length && currentFlipPage % 2 === 1
          ? `Pages ${currentFlipPage}–${currentFlipPage + 1}`
          : `Page ${currentFlipPage}`
  // The pages showing now that this reader may edit: both halves of a spread.
  const editable = (spread ? openIds : currentPageObj ? [currentPageObj] : [])
    .filter(p => canEditPage(role, p, uid))
    .map(p => ({ page: p, n: pages.indexOf(p) + 1 }))
  const progress = pages.length ? Math.min(1, Math.max(0, currentFlipPage) / (pages.length + 1)) : 0

  return (
    <div className="reading-room flex h-[100dvh] flex-col text-paper-100">
      <input {...getCoverInputProps()} aria-label="Choose a cover photo" />

      {/* Top bar */}
      <header className="relative z-30 shrink-0 border-b border-white/[.06] bg-night-900/70 pt-safe backdrop-blur-md">
        <div className="flex min-h-14 items-center gap-1 px-1.5 py-1 sm:min-h-16 sm:px-4">
          <button type="button" onClick={onBack} className="icon-btn btn-ghost-dark" aria-label="Back to albums">
            <Icon name="back" size={22} />
          </button>
          <div className="min-w-0 flex-1 px-1">
            <h1 className="line-clamp-2 break-words font-display text-base font-semibold leading-tight text-paper-50 sm:text-xl" title={album.title}>
              {album.title}
            </h1>
            <p className="text-2xs uppercase tracking-[.14em] text-paper-300/55">
              {loading ? 'Loading…' : `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`}
              {viewOnly && ' · View only'}
              {role === 'contributor' && ' · You can add pages'}
            </p>
          </div>
          <SoundtrackPlayer album={album} />
          {addOk && (
          <div className="relative">
            <button type="button" onClick={() => setAddOpen(v => !v)} className="btn btn-sm btn-brass px-3.5" aria-label="Add pages" aria-haspopup="menu" aria-expanded={addOpen}>
              <Icon name="plus" size={18} />
              <span className="hidden min-[380px]:inline">Page</span>
            </button>
            {addOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setAddOpen(false)} />
                <div role="menu" className="absolute right-0 top-12 z-20 w-64 overflow-hidden rounded-2xl border border-white/10 bg-night-700 py-1.5 shadow-float animate-pop-in motion-reduce:animate-none">
                  <button role="menuitem" type="button" onClick={() => { setAddOpen(false); handleAddPage() }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-paper-100 hover:bg-white/5">
                    <Icon name="plus" size={18} className="text-brass-300" />
                    Blank page
                  </button>
                  <button role="menuitem" type="button" onClick={() => { setAddOpen(false); setArrangeOpen(true) }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left text-sm text-paper-100 hover:bg-white/5">
                    <Icon name="wand" size={18} className="mt-0.5 text-brass-300" />
                    <span>
                      Auto-arrange photos
                      <span className="block text-xs text-paper-300/60">Pick many, get pages laid out</span>
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
          )}
          {pages.length > 0 && (
            <button type="button" onClick={() => setShowOpen(true)} className="icon-btn btn-ghost-dark" aria-label="Play slideshow">
              <Icon name="play" size={21} />
            </button>
          )}
          {role === 'owner' && (
            <button type="button" onClick={() => setShareOpen(true)} className="icon-btn btn-ghost-dark" aria-label="Share album">
              <Icon name="share" size={21} />
            </button>
          )}
          {(
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen(v => !v)}
              className="icon-btn btn-ghost-dark"
              aria-label="Album options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <Icon name="more" size={24} strokeWidth={2.5} />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div role="menu" className="absolute right-0 top-12 z-20 w-56 overflow-hidden rounded-2xl border border-white/10 bg-night-700 py-1.5 shadow-float animate-pop-in motion-reduce:animate-none">
                  {editAll && (
                  <button
                    role="menuitem"
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => { setMenuOpen(false); openCoverPicker() }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-paper-100 hover:bg-white/5"
                  >
                    <Icon name="image" size={18} className="text-brass-300" />
                    {uploadingCover ? 'Uploading cover…' : coverUrl ? 'Change cover photo' : 'Set cover photo'}
                  </button>
                  )}
                  {editAll && (
                    <MenuItem icon="palette" onClick={() => { setMenuOpen(false); setLookOpen(true) }}>Album look</MenuItem>
                  )}
                  {editAll && (
                    <MenuItem icon="music" onClick={() => { setMenuOpen(false); setMusicOpen(true) }}>Music and date</MenuItem>
                  )}
                  {editAll && pages.length > 0 && (
                    <MenuItem icon="layers" onClick={() => { setMenuOpen(false); setPagesOpen(true) }}>Move, copy or delete pages</MenuItem>
                  )}
                  {pages.length > 0 && (
                    <MenuItem icon="play" onClick={() => { setMenuOpen(false); setShowOpen(true) }}>Play slideshow</MenuItem>
                  )}
                  {pages.length > 0 && (
                    <MenuItem icon="download" onClick={() => { setMenuOpen(false); setPrintOpen(true) }}>Save as PDF</MenuItem>
                  )}
                  {role === 'owner' && (
                    <button role="menuitem" type="button" onClick={() => { setMenuOpen(false); setShareOpen(true) }}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-paper-100 hover:bg-white/5">
                      <Icon name="users" size={18} className="text-brass-300" />
                      Share and people
                    </button>
                  )}
                  {(isOwner || isMember) && <div className="mx-4 my-1 h-px bg-white/10" />}
                  {isOwner && (
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => { setMenuOpen(false); setConfirmDelete(true) }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-danger-400 hover:bg-white/5"
                  >
                    <Icon name="trash" size={18} />
                    Delete album
                  </button>
                  )}
                  {isMember && (
                    <button role="menuitem" type="button" onClick={() => { setMenuOpen(false); setConfirmLeave(true) }}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-danger-400 hover:bg-white/5">
                      <Icon name="logout" size={18} />
                      Leave album
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          )}
        </div>
        {(deleteError || uploadingCover || notice) && (
          <div role="status" className={`px-4 pb-2 text-xs ${deleteError ? 'text-danger-400' : 'text-brass-300/80'}`}>
            {deleteError || (uploadingCover ? 'Uploading cover photo…' : notice)}
          </div>
        )}
      </header>

      {/* Book stage */}
      <main ref={stageRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        {!ready ? (
          <div className="flex flex-col items-center gap-3" role="status" aria-label="Loading pages">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-brass-400/25 border-t-brass-300 motion-reduce:animate-none" />
          </div>
        ) : (
          <div style={{ width: spread ? pageW * 2 : pageW, height: pageH }} className="relative">
            <PageEdges spread={spread} turned={currentFlipPage} total={(pages.length || 1) + 2} />
            <HTMLFlipBook
              key={`${pages.map(p => p.id).join('.')}-${pageW}-${spread}-${album.theme?.cover || ''}-${album.theme?.texture || ''}-${coverUrl || ''}`}
              ref={bookRef}
              width={pageW}
              height={pageH}
              size="fixed"
              startPage={startPage}
              showCover
              flippingTime={reduceMotion ? 250 : 850}
              usePortrait
              drawShadow={!reduceMotion}
              maxShadowOpacity={0.65}
              swipeDistance={24}
              mobileScrollSupport={false}
              className="shadow-spread"
              onInit={e => { if (typeof e.data === 'number') setCurrentFlipPage(e.data) }}
              onFlip={handleFlip}
            >
              {/* Front cover */}
              <FlipPage w={pageW} h={pageH} hard className="relative isolate">
                {/* The flip library rewrites the page's own style, so the colour sits on a layer inside it. */}
                <div className="leather absolute inset-0 -z-10" style={coverStyle(album)} />
                <div className="absolute inset-y-0 left-0 z-10 w-[5%] bg-gradient-to-r from-black/50 to-transparent" />
                {coverUrl ? (
                  <>
                    <img src={coverUrl} alt="" className="h-full w-full object-cover" draggable={false} />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-[9%] pb-[8%] pt-[20%]">
                      <h2 className="font-display font-semibold leading-tight text-white" style={{ fontSize: Math.max(18, 30 * k) }}>
                        {album.title}
                      </h2>
                    </div>
                  </>
                ) : (
                  <div className="absolute inset-[7%] flex flex-col items-center justify-center rounded-sm border border-brass-400/35 text-center">
                    <div className="absolute inset-[6px] rounded-sm border border-brass-400/15" />
                    <span className="mb-5 h-px w-12 bg-brass-400/60" />
                    <h2 className="foil px-6 font-display font-semibold leading-snug" style={{ fontSize: Math.max(20, 34 * k) }}>
                      {album.title}
                    </h2>
                    <span className="mt-5 h-px w-12 bg-brass-400/60" />
                    {editAll && <button
                      type="button"
                      onClick={openCoverPicker}
                      disabled={uploadingCover}
                      className="btn btn-sm btn-outline-dark mt-10 border-brass-400/40 text-brass-200"
                    >
                      <Icon name="camera" size={16} />
                      {uploadingCover ? 'Uploading…' : 'Add cover photo'}
                    </button>}
                  </div>
                )}
              </FlipPage>

              {pages.length === 0 ? (
                <FlipPage w={pageW} h={pageH} style={{ background: '#fffdf8' }}>
                  <div className="flex h-full flex-col items-center justify-center px-8 text-center">
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-paper-200 text-leather-500">
                      <Icon name="images" size={26} />
                    </div>
                    <p className="font-display text-xl font-semibold text-ink-900">A blank book</p>
                    <p className="mt-1.5 text-sm text-ink-500">{addOk ? 'Add your first page to start filling it with photos.' : 'No pages yet.'}</p>
                    {addOk && <>
                    <button type="button" onClick={() => setArrangeOpen(true)} className="btn btn-md btn-primary mt-6">
                      <Icon name="wand" size={18} />
                      Auto-arrange photos
                    </button>
                    <button type="button" onClick={handleAddPage} className="btn btn-sm mt-2 text-ink-500 hover:text-ink-900">
                      <Icon name="plus" size={16} />
                      Blank page
                    </button>
                    </>}
                  </div>
                </FlipPage>
              ) : (
                pages.map((page, i) => (
                  <FlipPage key={page.id} w={pageW} h={pageH} style={{ background: paperCss(page.background), position: 'relative' }}>
                    <div style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${k})`, transformOrigin: 'top left' }}>
                      <BookPage page={page} pageNumber={i + 1} canvasW={PAGE_W} canvasH={PAGE_H} interactive />
                    </div>
                    {spread ? (
                      // soft gutter shading where the spread folds into the spine
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-y-0 w-[7%] ${i % 2 === 0 ? 'right-0 bg-gradient-to-l' : 'left-0 bg-gradient-to-r'} from-black/[.12] to-transparent`}
                      />
                    ) : (
                      // one page at a time: a faint binding along the left edge
                      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[4%] bg-gradient-to-r from-black/[.10] to-transparent" />
                    )}
                  </FlipPage>
                ))
              )}

              {/* Back cover */}
              <FlipPage w={pageW} h={pageH} hard className="relative isolate">
                {/* The flip library rewrites the page's own style, so the colour sits on a layer inside it. */}
                <div className="leather absolute inset-0 -z-10" style={coverStyle(album)} />
                <div className="absolute inset-y-0 right-0 w-[5%] bg-gradient-to-l from-black/50 to-transparent" />
                <div className="absolute inset-x-0 bottom-[8%] flex flex-col items-center gap-2 text-brass-300/50">
                  <Icon name="book" size={22} />
                  <span className="text-2xs uppercase tracking-[.3em]">MemoryBook</span>
                </div>
              </FlipPage>
            </HTMLFlipBook>
          </div>
        )}
      </main>

      {/* Bottom controls */}
      <nav aria-label="Page navigation" className="relative z-20 shrink-0 border-t border-white/[.06] bg-night-900/80 backdrop-blur-md pb-safe">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-white/5">
          <div className="h-full bg-brass-400/70 transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="mx-auto flex h-[72px] max-w-xl items-center justify-between gap-2 px-3">
          <button
            type="button"
            onClick={() => bookRef.current?.pageFlip().flipPrev()}
            disabled={onCover}
            className="icon-btn h-12 w-12 bg-white/[.06] text-paper-100 hover:bg-white/10"
            aria-label="Previous page"
          >
            <Icon name="chevronLeft" size={24} />
          </button>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
            {jumpMode ? (
              <form
                onSubmit={e => { e.preventDefault(); commitJump() }}
                className="flex items-center gap-2 rounded-full bg-white/[.06] py-1 pl-4 pr-1"
              >
                <label htmlFor="jump" className="text-xs text-paper-300/70">Go to</label>
                <input
                  id="jump"
                  ref={jumpInputRef}
                  value={jumpInput}
                  onChange={e => setJumpInput(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={e => { if (e.key === 'Escape') setJumpMode(false) }}
                  onBlur={() => setTimeout(() => setJumpMode(false), 150)}
                  inputMode="numeric"
                  className="h-9 w-12 rounded-lg border border-brass-400/50 bg-night-950/60 text-center text-sm font-semibold text-brass-200 focus:outline-none focus:ring-2 focus:ring-brass-400/40"
                />
                <span className="text-xs text-paper-300/60">/ {pages.length}</span>
                <button type="submit" onMouseDown={e => e.preventDefault()} className="icon-btn h-9 w-9 bg-brass-300 text-night-900" aria-label="Go">
                  <Icon name="check" size={18} strokeWidth={2.25} />
                </button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  onClick={openJump}
                  disabled={pages.length === 0}
                  className="h-11 rounded-full px-3 text-sm tabular-nums text-paper-200 hover:bg-white/5 disabled:cursor-default"
                  aria-label={pages.length ? `${position} of ${pages.length}. Tap to jump to a page` : position}
                >
                  {position}
                  {pages.length > 0 && currentFlipPage >= 1 && currentFlipPage <= pages.length && (
                    <span className="text-paper-300/45"> / {pages.length}</span>
                  )}
                </button>
                {editable.length === 1 && (
                  <button type="button" onClick={() => openPageEditor(editable[0].page)} className="btn btn-sm btn-brass"
                    aria-label={openIds.length > 1 ? `Edit page ${editable[0].n}` : undefined}>
                    <Icon name="pencil" size={16} />
                    {openIds.length > 1 ? `Edit ${editable[0].n}` : 'Edit'}
                  </button>
                )}
                {editable.length > 1 && (
                  // A two-page spread: one Edit button for each page.
                  <div className="flex items-center gap-1.5">
                    {editable.map(({ page, n }) => (
                      <button key={page.id} type="button" onClick={() => openPageEditor(page)} className="btn btn-sm btn-brass" aria-label={`Edit page ${n}`}>
                        <Icon name="pencil" size={16} />
                        Edit {n}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => bookRef.current?.pageFlip().flipNext()}
            disabled={atEnd}
            className="icon-btn h-12 w-12 bg-white/[.06] text-paper-100 hover:bg-white/10"
            aria-label="Next page"
          >
            <Icon name="chevronRight" size={24} />
          </button>
        </div>
      </nav>

      {arrangeOpen && (
        <AutoArrange
          album={album}
          startOrder={pages.length}
          initialFiles={sharedFiles}
          onClose={() => { setArrangeOpen(false); if (sharedFiles) onSharedFilesDone?.() }}
          onDone={({ firstIndex, pages: made, failed }) => {
            setArrangeOpen(false)
            if (sharedFiles) onSharedFilesDone?.()
            setNotice(`Added ${made} ${made === 1 ? 'page' : 'pages'}${failed ? `. ${failed} ${failed === 1 ? 'photo' : 'photos'} didn't upload` : ''}.`)
            setTimeout(() => setNotice(null), 6000)
            setPendingFlip({ index: firstIndex, needPages: firstIndex - 1 + made })
          }}
        />
      )}

      {lookOpen && (
        <AlbumLookSheet album={album} onClose={() => setLookOpen(false)} onAlbumUpdate={onAlbumUpdate} />
      )}

      {musicOpen && (
        <SoundtrackSheet album={album} onClose={() => setMusicOpen(false)} onAlbumUpdate={onAlbumUpdate} />
      )}

      {pagesOpen && (
        <PagesSheet
          album={album}
          pages={pages}
          onClose={() => setPagesOpen(false)}
          onOpenPage={i => { setPagesOpen(false); setTimeout(() => bookRef.current?.pageFlip().turnToPage(i + 1), 120) }}
        />
      )}

      {printOpen && <PrintBook album={album} pages={pages} onClose={() => setPrintOpen(false)} />}
      {showOpen && (
        <Slideshow album={album} pages={pages} startIndex={Math.max(0, currentFlipPage - 1)} onClose={() => setShowOpen(false)} />
      )}

      {shareOpen && (
        <ShareSheet album={album} onClose={() => setShareOpen(false)} onAlbumUpdate={onAlbumUpdate} />
      )}

      {confirmLeave && (
        <Dialog
          title={`Leave “${album.title}”?`}
          body="It'll disappear from your albums. You'd need a new invite to come back."
          icon={<Icon name="logout" size={22} />}
          onClose={() => setConfirmLeave(false)}
          actions={
            <>
              <button type="button" onClick={() => setConfirmLeave(false)} className="btn btn-lg btn-outline-dark flex-1">Stay</button>
              <button type="button" className="btn btn-lg btn-danger flex-1" onClick={async () => {
                try { await leaveAlbum(album, uid); onBack() } catch { setDeleteError("Couldn't leave the album. Try again."); setConfirmLeave(false) }
              }}>Leave</button>
            </>
          }
        />
      )}

      {confirmDelete && (
        <Dialog
          title={`Delete “${album.title}”?`}
          body="This removes the album and all of its pages. It can't be undone."
          icon={<Icon name="trash" size={22} />}
          onClose={() => !deleting && setConfirmDelete(false)}
          actions={
            <>
              <button type="button" onClick={() => setConfirmDelete(false)} disabled={deleting} className="btn btn-lg btn-outline-dark flex-1">
                Keep it
              </button>
              <button type="button" onClick={handleDeleteAlbum} disabled={deleting} className="btn btn-lg btn-danger flex-1">
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </>
          }
        />
      )}
    </div>
  )
}

function MenuItem({ icon, onClick, children }) {
  return (
    <button role="menuitem" type="button" onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-paper-100 hover:bg-white/5">
      <Icon name={icon} size={18} className="text-brass-300" />
      {children}
    </button>
  )
}
