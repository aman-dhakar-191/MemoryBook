import { Fragment, useState, useCallback, useRef, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { v4 as uuid } from 'uuid'
import { updatePage, listUploadedPhotos, isAdmin, listLoosePhotos, removeLoosePhoto, rememberUploadedPhoto } from '../firebase/firestore'
import { currentUid } from '../firebase/auth'
import { uploadPhotoOnce } from '../firebase/storage'
import Icon from '../ui/Icon'
import Sheet from '../ui/Sheet'
import Dialog from '../ui/Dialog'
import PageElement, { FrameDecor, RepoFrame, fontCss } from '../components/PageElement'
import { isRepoFrame, useRepoFrames, useRepoLayouts } from '../lib/repoLooks'
import { FILTERS, ADJUSTMENTS, FRAMES, FONTS, HIGHLIGHTS, PLAIN_PAPERS, TEXTURE_PAPERS, GRADIENT_PAPERS, paperCss, isDarkPaper, photoFilter } from '../lib/look'
import { readExif, formatTaken, placeName } from '../lib/exif'
import { STICKER_DEFS, Sticker, stickerDef } from '../lib/stickers'
import { useStickerPacks } from '../lib/stickerPacks'
import { PAGE_W, PAGE_H, LAYOUTS, LayoutPreview } from '../lib/layouts'
import NoteElement, { NOTE_STYLES, NOTE_COLORS, newNote } from '../components/NoteElement'
import { newMap } from '../components/MapElement'
import MapSheet from '../components/MapSheet'
import MusicSheet from '../components/MusicSheet'
import { newMusicCard } from '../components/MusicCard'
import { TAPES, TAPE_PLACES } from '../components/PageElement'
import { parseDay, dayKey, daysSealed, formatDay } from '../lib/days'

const EMOJI = [
  '😀','😂','🥹','😍','🥰','😎','🤩','🥳','😭','😱','😜','😘',
  '❤️','🧡','💛','💚','💙','💜','🖤','🤍','💕','💗','🫶','💝',
  '🌸','🌺','🌻','🌹','🌼','🍀','🌿','🌙','⭐','🌈','☀️','❄️',
  '🎉','🎊','🎁','🎈','🎀','🏆','✨','🔥','💫','🎵','🎶','🎂',
  '🐱','🐶','🦊','🐻','🐼','🦁','🦋','🦄','🐸','🐧','🐨','🐯',
  '✈️','🚀','🏖️','🏔️','🌊','🌴','🍕','🍦','🥂','🎆','🎭','🌍',
]

function getImageDimensions(url) {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
    img.onerror = () => resolve({ w: 200, h: 200 })
    img.src = url
  })
}

const TEXT_COLORS = ['#222222', '#4A3B30', '#8A3F22', '#C1964A', '#2F5D50', '#2B4C7E', '#B23B6E', '#FFFFFF']


export default function PageEditor({ album, page, pageNumber, otherPages = [], onSave, onCancel }) {
  const [elements, setElements] = useState(page.elements || [])
  const [background, setBackground] = useState(page.background || '#fffdf8')
  // Set by hand: the day the page is about, and a day it stays sealed until.
  const [meta, setMeta] = useState(() => pageMeta(page))
  const pageDayValue = meta.date
  const [selectedId, setSelectedId] = useState(null)
  const [textOverlayId, setTextOverlayId] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadCount, setUploadCount] = useState({ done: 0, total: 0 })
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  // Which bottom sheet is open: 'layouts' | 'stickers' | 'bg' | 'frame' | 'filter' | 'arrange' | null
  const [sheet, setSheet] = useState(null)
  const [stickerTab, setStickerTab] = useState('drawn')
  const stickerPacks = useStickerPacks()
  const repoFrames = useRepoFrames()
  const repoLayouts = useRepoLayouts()
  const [showSavePrompt, setShowSavePrompt] = useState(false)
  // The photo whose picture is being slid and zoomed inside its frame.
  const [cropId, setCropId] = useState(null)
  const natSizes = useRef({}) // imageUrl -> { w, h } of the photo file
  const [scale, setScale] = useState(1)

  const canvasRef = useRef(null)
  const stageRef = useRef(null)
  const placeholderInputRef = useRef(null)
  const paperInputRef = useRef(null)
  const placeholderTarget = useRef(null)

  // All currently active pointers: { pointerId, elId, startCX, startCY, curCX, curCY, startElX, startElY, startTime }
  const ptrs = useRef([])
  // Current gesture: { type:'drag'|'pinch'|'rot-handle'|'resize-handle', elId, ... }
  const gesture = useRef(null)

  // Fit the 460×640 canvas into whatever space the stage has (width and height).
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const update = () => {
      const r = el.getBoundingClientRect()
      const pad = r.width < 640 ? 20 : 48
      const next = Math.max(0.35, Math.min(1.25, (r.width - pad) / PAGE_W, (r.height - pad) / PAGE_H))
      setScale(prev => (Math.abs(prev - next) < 0.005 ? prev : next))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const selected = elements.find(e => e.id === selectedId)
  const textOverlayEl = elements.find(e => e.id === textOverlayId)
  const cropping = !!cropId && selected?.id === cropId && selected.type === 'photo'

  // Leave crop mode when another element (or nothing) gets selected.
  useEffect(() => { if (cropId && selectedId !== cropId) setCropId(null) }, [selectedId, cropId])

  function startCrop() {
    if (!selected || selected.type !== 'photo') return
    const url = selected.imageUrl
    if (url && !natSizes.current[url]) {
      const img = new Image()
      img.onload = () => { natSizes.current[url] = { w: img.naturalWidth, h: img.naturalHeight } }
      img.src = url
    }
    // Cropping only means something when the photo fills its box.
    if (selected.fit !== 'cover') updateEl(selected.id, { fit: 'cover' })
    setSheet(null)
    setCropId(selected.id)
  }

  // How far the picture reaches past its box at a zoom, in page pixels, so a
  // drag moves it exactly under the finger.
  function cropOverflow(el, zoom) {
    const n = natSizes.current[el.imageUrl]
    const w = el.width, h = el.height
    if (!n || !n.w || !n.h) return { ox: w * (zoom - 1) || w * 0.5, oy: h * (zoom - 1) || h * 0.5 }
    const s = Math.max(w / n.w, h / n.h)
    return { ox: n.w * s * zoom - w, oy: n.h * s * zoom - h }
  }
  const clampPct = v => Math.max(0, Math.min(100, Math.round(v * 10) / 10))
  const clampZoom = z => Math.max(1, Math.min(4, Math.round(z * 100) / 100))
  function setCropZoom(el, z) {
    const zoom = clampZoom(z)
    updateEl(el.id, { cropZoom: zoom > 1 ? zoom : undefined })
  }

  // ── Undo / redo ──
  // Changes are recorded once they settle (so a drag is one step, not a hundred).
  const histRef = useRef({ stack: [{ elements: page.elements || [], background: page.background || '#fffdf8' }], idx: 0 })
  const [, setHistTick] = useState(0)
  function recordNow(els, bg) {
    const h = histRef.current
    const cur = h.stack[h.idx]
    if (cur.elements === els && cur.background === bg) return
    h.stack = h.stack.slice(0, h.idx + 1).concat({ elements: els, background: bg }).slice(-60)
    h.idx = h.stack.length - 1
    setHistTick(x => x + 1)
  }
  useEffect(() => {
    const t = setTimeout(() => recordNow(elements, background), 350)
    return () => clearTimeout(t)
  }, [elements, background])
  function restore(snap) {
    setElements(snap.elements)
    setBackground(snap.background)
    if (selectedId && !snap.elements.some(e => e.id === selectedId)) setSelectedId(null)
    setHistTick(x => x + 1)
  }
  function undo() {
    recordNow(elements, background)
    const h = histRef.current
    if (h.idx === 0) return
    h.idx -= 1
    restore(h.stack[h.idx])
  }
  function redo() {
    const h = histRef.current
    if (h.idx >= h.stack.length - 1) return
    h.idx += 1
    restore(h.stack[h.idx])
  }
  const hNow = histRef.current
  const canUndo = hNow.idx > 0 || hNow.stack[hNow.idx].elements !== elements || hNow.stack[hNow.idx].background !== background
  const canRedo = hNow.idx < hNow.stack.length - 1
  useEffect(() => {
    const onKey = e => {
      if (!(e.ctrlKey || e.metaKey) || e.target.closest?.('input, textarea, [contenteditable="true"]')) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function closeSheets() { setSheet(null) }
  function toggleSheet(name) { setSheet(v => (v === name ? null : name)) }
  function deselect() { setSelectedId(null); setTextOverlayId(null); closeSheets() }

  function updateEl(id, patch) {
    // Firestore rejects undefined values, so drop any key set to undefined.
    setElements(prev => prev.map(e => {
      if (e.id !== id) return e
      const next = { ...e, ...patch }
      for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]
      return next
    }))
  }
  function deleteSelected() {
    setElements(prev => prev.filter(e => e.id !== selectedId))
    setSelectedId(null); setTextOverlayId(null); setSheet(null)
  }
  function bringToFront() {
    setElements(prev => {
      const i = prev.findIndex(e => e.id === selectedId)
      if (i < 0 || i === prev.length - 1) return prev
      const next = [...prev]
      const [el] = next.splice(i, 1)
      return [...next, el]
    })
  }
  function sendToBack() {
    setElements(prev => {
      const i = prev.findIndex(e => e.id === selectedId)
      if (i <= 0) return prev
      const next = [...prev]
      const [el] = next.splice(i, 1)
      return [el, ...next]
    })
  }
  function moveStep(dir) {
    setElements(prev => {
      const i = prev.findIndex(e => e.id === selectedId)
      if (i < 0) return prev
      const next = [...prev]
      const t = i + dir
      if (t < 0 || t >= next.length) return prev
      ;[next[i], next[t]] = [next[t], next[i]]
      return next
    })
  }

  function applyLayout(layout) {
    const photos = elements.filter(e => e.type === 'photo')
    const texts = elements.filter(e => e.type === 'text')
    let ti = 0
    const usedText = new Set()
    const placed = []
    let pi = 0
    for (const s of layout.slots) {
      if (s.kind === 'text') {
        const existing = texts[ti++]
        if (existing) {
          usedText.add(existing.id)
          placed.push({ ...existing, x: s.x, y: s.y, width: s.w, height: s.h, rotation: s.r || 0 })
        } else {
          placed.push({ id: uuid(), type: 'text', content: '', fontSize: s.size || 20, color: '#333333', fontFamily: s.font || 'Inter', align: s.align || 'left', x: s.x, y: s.y, width: s.w, height: s.h, rotation: s.r || 0 })
        }
        continue
      }
      const photo = photos[pi++]
      placed.push(photo
        ? { ...photo, x: s.x, y: s.y, width: s.w, height: s.h, rotation: s.r || 0, fit: 'cover', ...(s.frame ? { frame: s.frame } : {}) }
        : { id: uuid(), type: 'placeholder', x: s.x, y: s.y, width: s.w, height: s.h, rotation: s.r || 0, ...(s.frame ? { frame: s.frame } : {}) })
    }
    // Keep stickers, emoji and any text the layout didn't use, on top.
    const rest = elements.filter(e => e.type !== 'photo' && e.type !== 'placeholder' && !usedText.has(e.id))
    setElements([...placed, ...rest])
    setSelectedId(null); setTextOverlayId(null); setSheet(null)
  }

  async function handlePaperFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setUploading(true); setSaveError(null)
    try {
      const { url } = await uploadPhotoOnce(file, album.id)
      setBackground(`img:${url}`)
      closeSheets()
    } catch (err) {
      setSaveError(`Paper photo failed to upload: ${err.message}`)
    } finally { setUploading(false) }
  }

  function addSticker(def) {
    const el = {
      id: uuid(), type: 'sticker', sticker: def.id,
      ...(def.defaultText ? { text: def.defaultText() } : {}),
      x: Math.round((PAGE_W - def.w) / 2), y: 200, width: def.w, height: def.h, rotation: 0,
    }
    setElements(prev => [...prev, el])
    setSelectedId(el.id); setSheet(null)
  }

  function setAdjust(key, value) {
    if (!selected) return
    const adjust = { ...(selected.adjust || {}), [key]: value }
    if (!value) delete adjust[key]
    updateEl(selected.id, { adjust: Object.keys(adjust).length ? adjust : undefined })
  }

  async function handlePlaceholderFile(e) {
    const file = e.target.files[0]
    if (!file || !placeholderTarget.current) return
    const id = placeholderTarget.current
    e.target.value = ''
    setUploading(true)
    try {
      const { url, path } = await uploadPhotoOnce(file, album.id)
      setElements(prev => prev.map(el =>
        el.id === id ? { ...el, type: 'photo', imageUrl: url, storagePath: path, frame: el.frame || 'none', filter: 'none', fit: 'cover' } : el
      ))
    } catch (err) {
      setSaveError(`Photo failed to upload: ${err.message}`)
    } finally { setUploading(false); placeholderTarget.current = null }
  }

  // Date and place read from a photo, kept on its element so a caption can be
  // added later without reading the file again.
  function exifFields(meta) {
    if (!meta) return {}
    return {
      ...(meta.taken ? { taken: meta.taken } : {}),
      ...(meta.lat != null ? { lat: Math.round(meta.lat * 1e4) / 1e4, lng: Math.round(meta.lng * 1e4) / 1e4 } : {}),
    }
  }

  const [captioning, setCaptioning] = useState(false)
  const [notice, setNotice] = useState(null)
  async function addPhotoCaption() {
    const photo = selected
    if (!photo || photo.type !== 'photo') return
    setCaptioning(true); setNotice(null)
    try {
      let meta = photo.taken || photo.lat != null ? { taken: photo.taken, lat: photo.lat, lng: photo.lng } : null
      if (!meta) meta = await readExif(photo.imageUrl)
      // Phones usually strip the date from photos, so the page's own date stands in.
      if (!meta && pageDayValue) meta = { taken: `${pageDayValue}T12:00:00` }
      if (!meta) { setNotice("This photo has no date saved in it (phones often remove it). Set the page's date under More, then tap Date again."); return }
      const date = meta.taken ? formatTaken(meta.taken) : null
      const place = meta.lat != null ? await placeName(meta.lat, meta.lng) : null
      const text = [date, place].filter(Boolean).join(' · ')
      if (!text) { setNotice("This photo has no date or place saved in it."); return }
      const h = 34
      const below = photo.y + photo.height + 8
      const y = below + h <= PAGE_H - 24 ? below : Math.max(8, photo.y - h - 8)
      const el = {
        id: uuid(), type: 'text', content: text, fontSize: 18, color: isDarkPaper(background) ? '#FFFFFF' : '#4A3B30',
        fontFamily: 'Caveat', align: 'center', x: Math.max(0, photo.x), y, width: Math.max(160, Math.min(PAGE_W - photo.x, photo.width)), height: h, rotation: 0,
      }
      setElements(prev => [...prev.map(e => (e.id === photo.id ? { ...e, ...exifFields(meta) } : e)), el])
      setSelectedId(el.id)
    } finally {
      setCaptioning(false)
    }
  }

  async function photoElement(url, path, i = 0) {
    const { w, h } = await getImageDimensions(url)
    const ratio = w / h || 1
    const maxW = 240, maxH = 220
    let elW = maxW, elH = maxW / ratio
    if (elH > maxH) { elH = maxH; elW = maxH * ratio }
    return { id: uuid(), type: 'photo', imageUrl: url, storagePath: path || '', frame: 'none', filter: 'none', x: 30 + i * 22, y: 30 + i * 22, width: Math.round(elW), height: Math.round(elH), rotation: 0 }
  }

  // Photos uploaded to this album that no page uses (so a lost edit doesn't
  // mean uploading them again).
  const [uploaded, setUploaded] = useState([])
  useEffect(() => { listUploadedPhotos(album.id).then(setUploaded) }, [album.id])
  const usedUrls = new Set([album.coverUrl])
  const addUsed = (els, bg) => {
    for (const e of els || []) if (e.imageUrl) usedUrls.add(e.imageUrl)
    if (typeof bg === 'string' && bg.startsWith('img:')) usedUrls.add(bg.slice(4))
  }
  otherPages.forEach(p => addUsed(p.elements, p.background))
  addUsed(elements, background)
  const unused = uploaded.filter(p => p.url && !usedUrls.has(p.url))

  // Admins also see photos that belong to no album (older uploads, deleted
  // albums), so they can use them again instead of deleting them.
  const [loosePhotos, setLoosePhotos] = useState([])
  useEffect(() => {
    let live = true
    isAdmin(currentUid()).then(ok => ok && listLoosePhotos()).then(list => live && list && setLoosePhotos(list.filter(p => p.url)))
    return () => { live = false }
  }, [])
  const looseShown = loosePhotos.filter(p => !usedUrls.has(p.url))

  async function addLoose(photo) {
    const el = await photoElement(photo.url, photo.path)
    setElements(prev => [...prev, el])
    setSelectedId(el.id)
    setLoosePhotos(prev => prev.filter(p => p.url !== photo.url))
    if (unused.length + looseShown.length <= 1) setSheet(null)
    // It now belongs to this album: record it like an upload, and take it off
    // the no-album list. If that fails, it's still on the page.
    try {
      const blob = await (await fetch(photo.url, { mode: 'cors' })).blob()
      const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
      const hash = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
      await rememberUploadedPhoto(album.id, hash, { url: photo.url, path: photo.path })
      setUploaded(prev => [{ id: hash, url: photo.url, path: photo.path }, ...prev])
      await removeLoosePhoto(photo.path)
    } catch { /* stays on the list; nothing deletes a photo a page uses */ }
  }

  async function addUnused(photo) {
    const el = await photoElement(photo.url, photo.path)
    setElements(prev => [...prev, el])
    setSelectedId(el.id)
    if (unused.length <= 1) setSheet(null)
  }

  const onDrop = useCallback(async accepted => {
    if (!accepted.length) return
    setUploading(true)
    setSaveError(null)
    setUploadCount({ done: 0, total: accepted.length })
    const newEls = []
    try {
      for (let i = 0; i < accepted.length; i++) {
        try {
          const [res, meta] = await Promise.all([uploadPhotoOnce(accepted[i], album.id), readExif(accepted[i])])
          newEls.push({ ...(await photoElement(res.url, res.path, i)), ...exifFields(meta) })
          if (!res.reused) setUploaded(prev => [{ url: res.url, path: res.path }, ...prev])
          setUploadCount({ done: i + 1, total: accepted.length })
        } catch (err) {
          setSaveError(`Photo ${i + 1} failed to upload: ${err.message}`)
        }
      }
    } finally {
      if (newEls.length) {
        setElements(prev => [...prev, ...newEls])
        setSelectedId(newEls[newEls.length - 1].id)
      }
      setUploading(false)
    }
  }, [album.id])

  const { getInputProps, open } = useDropzone({ onDrop, accept: { 'image/*': [] }, noClick: true, maxSize: 20 * 1024 * 1024 })

  function openTextOverlay(id) {
    overlayOpenTimeRef.current = Date.now()
    setTextOverlayId(id)
  }

  function addNote() {
    const el = { id: uuid(), ...newNote() }
    setElements(prev => [...prev, el])
    setSelectedId(el.id)
    setSheet('note')
  }
  function addMusic() {
    const albumSong = album.theme?.soundtrack
    const el = { id: uuid(), ...newMusicCard(), title: (albumSong?.kind !== 'spotify' && albumSong?.title?.slice(0, 40)) || '' }
    setElements(prev => [...prev, el])
    setSelectedId(el.id)
    setSheet('music')
  }
  function addMap() {
    const el = { id: uuid(), ...newMap() }
    setElements(prev => [...prev, el])
    setSelectedId(el.id)
    setSheet('map')
  }
  // A small, different tilt and nudge for every photo and sticker, as if each
  // was stuck down by hand.
  function handPlace() {
    setElements(prev => prev.map(e => {
      if (e.type === 'placeholder' || e.type === 'text') return e
      const tilt = Math.round((Math.random() * 8 - 4) * 10) / 10
      const nx = Math.round(Math.random() * 10 - 5), ny = Math.round(Math.random() * 10 - 5)
      return { ...e, rotation: tilt, x: Math.max(-e.width / 3, Math.min(PAGE_W - e.width * 2 / 3, e.x + nx)), y: Math.max(-e.height / 3, Math.min(PAGE_H - e.height * 2 / 3, e.y + ny)) }
    }))
  }
  function straighten() {
    setElements(prev => prev.map(e => (e.rotation ? { ...e, rotation: 0 } : e)))
  }

  function addText() {
    const id = uuid()
    const el = { id, type: 'text', content: '', fontSize: 18, color: '#333333', fontFamily: 'Inter', x: 60, y: 60, width: 240, height: 80, rotation: 0 }
    setElements(prev => [...prev, el])
    setSelectedId(id)
    openTextOverlay(id)
  }

  function addEmoji(emoji) {
    const el = { id: uuid(), type: 'emoji', content: emoji, x: 160, y: 220, width: 80, height: 80, rotation: 0 }
    setElements(prev => [...prev, el])
    setSelectedId(el.id); setSheet(null)
  }

  // Strip placeholder slots — they're edit-time UI only, not persistent data
  const saveableElements = () => elements.filter(e => e.type !== 'placeholder')

  function isDirty() {
    return (
      JSON.stringify(saveableElements()) !== savedStateRef.current.elements ||
      background !== savedStateRef.current.background ||
      JSON.stringify(meta) !== savedStateRef.current.meta
    )
  }

  // The phone's back gesture and the browser's back button don't go through
  // handleBack, so catch them here: undo the navigation and ask first.
  const dirtyRef = useRef(isDirty)
  dirtyRef.current = isDirty
  useEffect(() => {
    const editUrl = window.location.href
    const onPop = e => {
      if (!dirtyRef.current()) return
      // Runs before the book's own back handlers (capture), and stops them.
      e.stopImmediatePropagation()
      history.pushState(history.state, '', editUrl)
      document.activeElement?.blur()
      setShowSavePrompt(true)
    }
    const onUnload = e => {
      if (!dirtyRef.current()) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('popstate', onPop, true)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      window.removeEventListener('popstate', onPop, true)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [])

  async function handleSave() {
    document.activeElement?.blur()
    setSaving(true); setSaveError(null); setTextOverlayId(null)
    try {
      const els = saveableElements()
      await updatePage(album.id, page.id, { elements: els, background, ...meta })
      savedStateRef.current = { elements: JSON.stringify(els), background, meta: JSON.stringify(meta) }
      onSave()
    } catch (err) {
      setSaveError(`Save failed: ${err.message}`)
    } finally { setSaving(false) }
  }

  // "← Back" — prompt if dirty, otherwise just close
  function handleBack() {
    document.activeElement?.blur()
    if (isDirty()) {
      setShowSavePrompt(true)
    } else {
      onCancel()
    }
  }

  async function confirmSaveAndBack() {
    setShowSavePrompt(false)
    setSaving(true); setTextOverlayId(null)
    try {
      const els = saveableElements()
      await updatePage(album.id, page.id, { elements: els, background, ...meta })
      savedStateRef.current = { elements: JSON.stringify(els), background, meta: JSON.stringify(meta) }
      onSave()
    } catch (err) {
      setSaveError(`Save failed: ${err.message}`)
    } finally { setSaving(false) }
  }

  function confirmDiscard() {
    setShowSavePrompt(false)
    onCancel()
  }

  // ── Gesture system (replaces react-rnd) ───────────────────────────────────
  // Uses Pointer Events API which handles both mouse and touch uniformly.
  // Two pointers on same element → pinch to resize + twist to rotate.
  // Single pointer → tap to select / drag to move.

  function elPointerDown(el, e) {
    // Prevent the browser's synthetic click that fires after pointerup on touch/pen.
    // Without this, the click lands on the overlay backdrop (which is now rendered on top)
    // and immediately closes the text overlay that was just opened in elPointerUp.
    if (e.pointerType !== 'mouse') e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)

    ptrs.current.push({
      pointerId: e.pointerId, elId: el.id,
      startCX: e.clientX, startCY: e.clientY,
      curCX: e.clientX, curCY: e.clientY,
      startElX: el.x, startElY: el.y,
      startTime: Date.now(),
    })

    const ep = ptrs.current.filter(p => p.elId === el.id)

    if (cropId === el.id) {
      // Crop mode: one finger slides the picture, two fingers zoom it.
      gesture.current = ep.length >= 2
        ? {
          type: 'crop-zoom', elId: el.id,
          startDist: Math.hypot(ep[ep.length - 1].startCX - ep[ep.length - 2].startCX, ep[ep.length - 1].startCY - ep[ep.length - 2].startCY),
          startZoom: el.cropZoom || 1,
        }
        : { type: 'crop-pan', elId: el.id, pointerId: e.pointerId, startX: el.cropX ?? 50, startY: el.cropY ?? 50 }
      return
    }

    if (ep.length >= 2) {
      // Two fingers → switch to pinch/rotate
      const p1 = ep[ep.length - 2], p2 = ep[ep.length - 1]
      gesture.current = {
        type: 'pinch', elId: el.id,
        startDist: Math.hypot(p2.startCX - p1.startCX, p2.startCY - p1.startCY),
        startAngle: Math.atan2(p2.startCY - p1.startCY, p2.startCX - p1.startCX) * 180 / Math.PI,
        startW: el.width, startH: el.height, startRot: el.rotation || 0,
        keepAspect: el.type === 'photo',
      }
      // Select on two-finger gesture
      setSelectedId(el.id)
    } else {
      gesture.current = {
        type: 'drag', elId: el.id, pointerId: e.pointerId,
        moved: false,
      }
    }
  }

  function elPointerMove(el, e) {
    const ptr = ptrs.current.find(p => p.pointerId === e.pointerId)
    if (ptr) { ptr.curCX = e.clientX; ptr.curCY = e.clientY }

    const g = gesture.current
    if (!g || g.elId !== el.id) return

    if (g.type === 'crop-pan' && g.pointerId === e.pointerId) {
      const p = ptrs.current.find(p => p.pointerId === e.pointerId)
      if (!p) return
      // The drag in the photo's own (unrotated) directions.
      const sx = (e.clientX - p.startCX) / scale, sy = (e.clientY - p.startCY) / scale
      const r = -(el.rotation || 0) * Math.PI / 180
      const dx = sx * Math.cos(r) - sy * Math.sin(r)
      const dy = sx * Math.sin(r) + sy * Math.cos(r)
      const { ox, oy } = cropOverflow(el, el.cropZoom || 1)
      queueUpdate({
        id: el.id,
        cropX: ox > 0.5 ? clampPct(g.startX - dx / ox * 100) : g.startX,
        cropY: oy > 0.5 ? clampPct(g.startY - dy / oy * 100) : g.startY,
      })
      return
    }
    if (g.type === 'crop-zoom') {
      const ep = ptrs.current.filter(p => p.elId === el.id)
      if (ep.length < 2) return
      const p1 = ep[ep.length - 2], p2 = ep[ep.length - 1]
      const dist = Math.hypot(p2.curCX - p1.curCX, p2.curCY - p1.curCY)
      const z = clampZoom(g.startZoom * (g.startDist > 0 ? dist / g.startDist : 1))
      queueUpdate({ id: el.id, cropZoom: z > 1 ? z : undefined })
      return
    }

    if (g.type === 'drag' && g.pointerId === e.pointerId) {
      const p = ptrs.current.find(p => p.pointerId === e.pointerId)
      if (!p) return
      const dx = (e.clientX - p.startCX) / scale
      const dy = (e.clientY - p.startCY) / scale
      if (!g.moved && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) g.moved = true
      if (g.moved) {
        pendingUpdateRef.current = {
          id: el.id,
          x: Math.max(-el.width + 20, Math.min(PAGE_W - 20, p.startElX + dx)),
          y: Math.max(-el.height + 20, Math.min(PAGE_H - 20, p.startElY + dy)),
        }
        if (!rafRef.current) {
          rafRef.current = requestAnimationFrame(() => {
            if (pendingUpdateRef.current) {
              const { id, ...patch } = pendingUpdateRef.current
              updateEl(id, patch)
              pendingUpdateRef.current = null
            }
            rafRef.current = null
          })
        }
      }
    } else if (g.type === 'pinch') {
      const ep = ptrs.current.filter(p => p.elId === el.id)
      if (ep.length < 2) return
      const p1 = ep[ep.length - 2], p2 = ep[ep.length - 1]
      const dist = Math.hypot(p2.curCX - p1.curCX, p2.curCY - p1.curCY)
      const angle = Math.atan2(p2.curCY - p1.curCY, p2.curCX - p1.curCX) * 180 / Math.PI
      const sf = g.startDist > 0 ? dist / g.startDist : 1
      const dAngle = angle - g.startAngle
      const newW = Math.max(40, Math.round(g.startW * sf))
      const newH = g.keepAspect
        ? Math.round(newW * g.startH / g.startW)
        : Math.max(40, Math.round(g.startH * sf))
      pendingUpdateRef.current = { id: el.id, width: newW, height: newH, rotation: Math.round(g.startRot + dAngle) }
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          if (pendingUpdateRef.current) {
            const { id, ...patch } = pendingUpdateRef.current
            updateEl(id, patch)
            pendingUpdateRef.current = null
          }
          rafRef.current = null
        })
      }
    }
  }

  function elPointerUp(el, e) {
    const ptr = ptrs.current.find(p => p.pointerId === e.pointerId)
    const g = gesture.current

    // Tap: check final distance from start — more reliable than incremental moved flag
    // (avoids false positives from Android touch jitter during finger placement)
    if (ptr && g?.type === 'drag' && g.pointerId === e.pointerId) {
      const dist = Math.hypot(e.clientX - ptr.startCX, e.clientY - ptr.startCY)
      const elapsed = Date.now() - ptr.startTime
      if (dist < 12 && elapsed < 500) {
        if (el.type === 'placeholder') {
          placeholderTarget.current = el.id
          placeholderInputRef.current?.click()
        } else if (el.type === 'text') {
          setSelectedId(el.id)
          openTextOverlay(el.id)
        } else if ((el.type === 'note' || el.type === 'map' || el.type === 'music') && selectedId === el.id) {
          setSheet(el.type)
        } else {
          setSelectedId(el.id)
        }
      }
    }

    ptrs.current = ptrs.current.filter(p => p.pointerId !== e.pointerId)
    const remaining = ptrs.current.filter(p => p.elId === el.id)

    if (remaining.length === 0) {
      gesture.current = null
    } else if (remaining.length === 1 && g?.type === 'crop-zoom') {
      const p = remaining[0]
      const cur = elements.find(x => x.id === el.id) || el
      // Start the slide from where the finger is now, so the picture doesn't jump.
      p.startCX = p.curCX; p.startCY = p.curCY
      gesture.current = { type: 'crop-pan', elId: el.id, pointerId: p.pointerId, startX: cur.cropX ?? 50, startY: cur.cropY ?? 50 }
    } else if (remaining.length === 1 && g?.type === 'pinch') {
      // Back to single-finger after pinch
      const p = remaining[0]
      gesture.current = {
        type: 'drag', elId: el.id, pointerId: p.pointerId,
        moved: false,
      }
    }
  }

  function elPointerCancel(el, e) {
    ptrs.current = ptrs.current.filter(p => p.pointerId !== e.pointerId)
    if (!ptrs.current.some(p => p.elId === el.id)) gesture.current = null
  }

  // ── Rotation handle ────────────────────────────────────────────────────────
  const rotG = useRef(null)

  function rotDown(el, e) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const rect = canvasRef.current.getBoundingClientRect()
    rotG.current = {
      pointerId: e.pointerId, elId: el.id,
      cx: rect.left + (el.x + el.width / 2) * scale,
      cy: rect.top + (el.y + el.height / 2) * scale,
    }
  }
  function rotMove(e) {
    const r = rotG.current
    if (!r || r.pointerId !== e.pointerId) return
    const angle = Math.atan2(e.clientY - r.cy, e.clientX - r.cx) * 180 / Math.PI + 90
    updateEl(r.elId, { rotation: Math.round(angle) })
  }
  function rotUp(e) {
    rotG.current = null
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch {}
  }

  // ── Desktop corner resize handles ─────────────────────────────────────────
  const resG = useRef(null)
  const rafRef = useRef(null)
  const pendingUpdateRef = useRef(null)
  // Apply one change per frame while a finger moves.
  function queueUpdate(update) {
    pendingUpdateRef.current = update
    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      if (pendingUpdateRef.current) {
        const { id, ...patch } = pendingUpdateRef.current
        updateEl(id, patch)
        pendingUpdateRef.current = null
      }
      rafRef.current = null
    })
  }
  const overlayOpenTimeRef = useRef(0)
  // Track saved state for dirty check
  const savedStateRef = useRef({
    elements: JSON.stringify((page.elements || []).filter(e => e.type !== 'placeholder')),
    background: page.background || '#fffdf8',
    meta: JSON.stringify(pageMeta(page)),
  })

  function resDown(el, corner, e) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    resG.current = {
      pointerId: e.pointerId, elId: el.id, corner,
      startCX: e.clientX, startCY: e.clientY,
      startX: el.x, startY: el.y, startW: el.width, startH: el.height,
      keepAspect: el.type === 'photo' ? el.width / el.height : null,
    }
  }
  function resMove(e) {
    const r = resG.current
    if (!r || r.pointerId !== e.pointerId) return
    const dx = (e.clientX - r.startCX) / scale
    const dy = (e.clientY - r.startCY) / scale
    let x = r.startX, y = r.startY, w = r.startW, h = r.startH
    if (r.corner.includes('e')) w = Math.max(40, r.startW + dx)
    if (r.corner.includes('w')) { w = Math.max(40, r.startW - dx); x = r.startX + r.startW - w }
    if (r.corner.includes('s')) h = Math.max(40, r.startH + dy)
    if (r.corner.includes('n')) { h = Math.max(40, r.startH - dy); y = r.startY + r.startH - h }
    if (r.keepAspect) h = w / r.keepAspect
    updateEl(r.elId, { x, y, width: Math.round(w), height: Math.round(h) })
  }
  function resUp(e) {
    resG.current = null
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch {}
  }

  // ── Rotation handle position (in canvas coords) ────────────────────────────
  function rotPos(el, size) {
    const rot = (el.rotation || 0) * Math.PI / 180
    const dist = Math.max(el.width, el.height) / 2 + size * 1.1
    return {
      x: el.x + el.width / 2 + dist * Math.sin(rot) - size / 2,
      y: el.y + el.height / 2 - dist * Math.cos(rot) - size / 2,
    }
  }

  // ── Delete button position — rotated top-right corner ─────────────────────
  function deleteButtonPos(el, size) {
    const rot = (el.rotation || 0) * Math.PI / 180
    const cx = el.x + el.width / 2
    const cy = el.y + el.height / 2
    const dx = el.width / 2
    const dy = -el.height / 2
    return {
      x: cx + dx * Math.cos(rot) - dy * Math.sin(rot) - size / 2,
      y: cy + dx * Math.sin(rot) + dy * Math.cos(rot) - size / 2,
    }
  }

  const handleSize = 30 / scale
  const deleteSize = 28 / scale
  const cornerSize = 14 / scale
  const pageLabel = pageNumber ? `Page ${pageNumber}` : 'Edit page'
  const isPhoto = selected?.type === 'photo'
  const hasTool = selected && selected.type !== 'placeholder'

  return (
    <div className="flex h-[100dvh] flex-col bg-night-950 text-paper-100">
      <input {...getInputProps()} aria-label="Add photos" />
      <input ref={placeholderInputRef} type="file" accept="image/*" className="hidden" onChange={handlePlaceholderFile} aria-hidden="true" tabIndex={-1} />
      <input ref={paperInputRef} type="file" accept="image/*" className="hidden" onChange={handlePaperFile} aria-hidden="true" tabIndex={-1} />

      {/* ── Top bar ── */}
      <header className="relative z-30 shrink-0 border-b border-white/[.06] bg-night-900 pt-safe">
        <div className="flex h-14 items-center gap-1 px-1.5 sm:px-4">
          <button type="button" onClick={handleBack} className="icon-btn btn-ghost-dark" aria-label="Back to album">
            <Icon name="back" size={22} />
          </button>
          <div className="min-w-0 flex-1 px-1">
            <p className="truncate font-display text-base font-semibold leading-tight text-paper-50">{pageLabel}</p>
            <p className="truncate text-2xs uppercase tracking-[.14em] text-paper-300/50">{album.title}</p>
          </div>
          {uploading && (
            <span className="mr-1 flex items-center gap-2 rounded-full bg-white/5 px-3 py-1.5 text-xs text-brass-200" role="status">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brass-300/30 border-t-brass-300 motion-reduce:animate-none" />
              {uploadCount.total > 1 ? `${uploadCount.done}/${uploadCount.total}` : 'Uploading'}
            </span>
          )}
          <button type="button" onClick={undo} disabled={!canUndo} className="icon-btn btn-ghost-dark disabled:opacity-30" aria-label="Undo">
            <Icon name="undo" size={20} />
          </button>
          <button type="button" onClick={redo} disabled={!canRedo} className="icon-btn btn-ghost-dark mr-1 disabled:opacity-30" aria-label="Redo">
            <Icon name="redo" size={20} />
          </button>
          <button type="button" onClick={handleSave} disabled={saving || uploading} className="btn btn-sm btn-brass px-4">
            <Icon name="check" size={17} strokeWidth={2.25} />
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </header>

      {/* ── Error banner ── */}
      {notice && (
        <div role="status" className="flex shrink-0 items-center gap-3 border-b border-white/[.06] bg-white/[.04] px-4 py-2.5 text-sm text-paper-200">
          <span className="min-w-0 flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="icon-btn h-8 w-8 text-paper-300 hover:bg-white/5" aria-label="Dismiss">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      {meta.sealedUntil && daysSealed(meta) > 0 && (
        <div role="status" className="flex shrink-0 items-center gap-2.5 border-b border-white/[.06] bg-brass-400/10 px-4 py-2 text-xs text-brass-200">
          <Icon name="mail" size={16} className="shrink-0" />
          <span className="min-w-0 flex-1">Sealed until {formatDay(meta.sealedUntil)}. Everyone sees an envelope on this page until then.</span>
          <button type="button" className="btn btn-sm btn-ghost-dark h-7 px-2" onClick={() => setSheet('more')}>Change</button>
        </div>
      )}
      {saveError && (
        <div role="alert" className="flex shrink-0 items-center gap-3 border-b border-danger-500/30 bg-danger-600/20 px-4 py-2.5 text-sm text-danger-400">
          <Icon name="alert" size={18} className="shrink-0" />
          <span className="min-w-0 flex-1">{saveError}</span>
          <button type="button" onClick={handleSave} className="btn btn-sm btn-danger h-8 px-3">Retry</button>
          <button type="button" onClick={() => setSaveError(null)} className="icon-btn h-8 w-8 text-danger-400 hover:bg-white/5" aria-label="Dismiss">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      {/* ── Canvas stage ── */}
      <main
        ref={stageRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto"
        style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,.045) 1px, transparent 1px)', backgroundSize: '18px 18px' }}
        onClick={deselect}
      >
        {/* Wrapper sized to the scaled canvas so layout flow is correct */}
        <div
          style={{ width: PAGE_W * scale, height: PAGE_H * scale, position: 'relative', flexShrink: 0 }}
          className="my-auto"
          onClick={e => e.stopPropagation()}
        >
          {/* The actual canvas — rendered at PAGE_W×PAGE_H then CSS-scaled */}
          <div
            ref={canvasRef}
            className="shadow-spread"
            style={{
              position: 'absolute',
              width: PAGE_W, height: PAGE_H,
              background: paperCss(background),
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              borderRadius: 2,
            }}
          >
            {elements.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" style={{ color: isDarkPaper(background) ? '#8b8ba6' : '#b4a48e' }}>
                <Icon name="images" size={44} strokeWidth={1.25} />
                <p className="mt-4 font-display text-2xl font-semibold">Empty page</p>
                <p className="mt-2 text-base">Add photos, text or a layout below</p>
              </div>
            )}

            {elements.map((el, index) => {
              const isSelected = selectedId === el.id
              const rot = el.rotation || 0
              return (
                <div
                  key={el.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${ELEMENT_NAMES[el.type] || 'Item'} ${index + 1}${isSelected ? ', selected' : ''}`}
                  onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); if (el.type === 'text') { setSelectedId(el.id); openTextOverlay(el.id) } else if (el.type !== 'placeholder') setSelectedId(el.id) } }}
                  style={{
                    position: 'absolute',
                    left: el.x, top: el.y,
                    width: el.width, height: el.height,
                    transform: rot ? `rotate(${rot}deg)` : undefined,
                    transformOrigin: 'center center',
                    outline: isSelected ? `${2 / scale}px solid #D9B26A` : 'none',
                    outlineOffset: 3 / scale,
                    zIndex: cropping && el.id === cropId ? elements.length + 30 : index + 1,
                    cursor: cropping && el.id === cropId ? 'move' : el.type === 'placeholder' ? 'pointer' : 'grab',
                    pointerEvents: cropping && el.id !== cropId ? 'none' : undefined,
                    opacity: cropping && el.id !== cropId ? 0.55 : undefined,
                    touchAction: 'none',
                    userSelect: 'none',
                  }}
                  onPointerDown={e => elPointerDown(el, e)}
                  onPointerMove={e => elPointerMove(el, e)}
                  onPointerUp={e => elPointerUp(el, e)}
                  onPointerCancel={e => elPointerCancel(el, e)}
                  onWheel={cropping && el.id === cropId ? (e => setCropZoom(el, (el.cropZoom || 1) * (e.deltaY < 0 ? 1.08 : 1 / 1.08))) : undefined}
                  onClick={e => e.stopPropagation()}
                >
                  {/* Content */}
                  {el.type === 'placeholder' ? (
                    isRepoFrame(el.frame) ? (
                      <RepoFrame frame={el.frame}><PlaceholderBox /></RepoFrame>
                    ) : <PlaceholderBox round={el.frame === 'circle' || el.frame === 'heart'} />
                  ) : (
                    <PageElement el={el} editing />
                  )}

                  {/* Desktop corner resize handles (mouse only — touch uses pinch) */}
                  {isSelected && !cropping && el.type !== 'placeholder' && ['nw','ne','se','sw'].map(corner => (
                    <div key={corner}
                      style={{
                        position: 'absolute',
                        left: corner.includes('e') ? el.width - cornerSize / 2 : -cornerSize / 2,
                        top: corner.includes('s') ? el.height - cornerSize / 2 : -cornerSize / 2,
                        width: cornerSize, height: cornerSize,
                        background: 'white', border: `${2 / scale}px solid #D9B26A`, borderRadius: '50%',
                        zIndex: 10, touchAction: 'none',
                        cursor: `${corner}-resize`,
                      }}
                      onPointerDown={e => {
                        if (e.pointerType === 'touch') return
                        e.stopPropagation()
                        resDown(el, corner, e)
                      }}
                      onPointerMove={e => resMove(e)}
                      onPointerUp={e => resUp(e)}
                    />
                  ))}
                </div>
              )
            })}

            {/* Rotation handle */}
            {hasTool && !cropping && (() => {
              const { x, y } = rotPos(selected, handleSize)
              return (
                <div
                  role="slider"
                  aria-label="Rotate"
                  aria-valuenow={selected.rotation || 0}
                  style={{
                    position: 'absolute', left: x, top: y,
                    width: handleSize, height: handleSize, borderRadius: '50%',
                    background: '#D9B26A', border: `${2 / scale}px solid white`,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
                    cursor: 'grab', zIndex: elements.length + 20,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#18120E', userSelect: 'none', touchAction: 'none',
                  }}
                  onPointerDown={e => rotDown(selected, e)}
                  onPointerMove={e => rotMove(e)}
                  onPointerUp={e => rotUp(e)}
                  onClick={e => e.stopPropagation()}
                >
                  <Icon name="rotate" size={handleSize * 0.55} strokeWidth={2.25} />
                </div>
              )
            })()}

            {/* Delete button at rotated top-right corner */}
            {hasTool && !cropping && (() => {
              const { x, y } = deleteButtonPos(selected, deleteSize)
              return (
                <button
                  type="button"
                  aria-label="Delete element"
                  style={{
                    position: 'absolute', left: x, top: y,
                    width: deleteSize, height: deleteSize, borderRadius: '50%',
                    background: '#D2533A', border: `${2 / scale}px solid white`,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
                    cursor: 'pointer', zIndex: elements.length + 21,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'white', userSelect: 'none', touchAction: 'none', padding: 0,
                  }}
                  onPointerDown={e => e.stopPropagation()}
                  onClick={e => { e.stopPropagation(); deleteSelected() }}
                >
                  <Icon name="close" size={deleteSize * 0.5} strokeWidth={2.75} />
                </button>
              )
            })()}
          </div>
        </div>
      </main>

      {/* ── Bottom dock ── */}
      <nav aria-label="Editing tools" className="relative z-30 shrink-0 border-t border-white/[.06] bg-night-900 pb-safe">
        {cropping ? (
          <div className="mx-auto max-w-2xl px-4 pb-2 pt-2.5">
            <p className="mb-1.5 text-xs text-paper-300/75">Drag the photo to move it in its frame. Pinch or use the slider to zoom.</p>
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <Slider label="Zoom" min={100} max={400} value={Math.round((selected.cropZoom || 1) * 100)}
                  display={`${Math.round((selected.cropZoom || 1) * 100)}%`}
                  onChange={v => setCropZoom(selected, v / 100)} />
              </div>
              <button type="button" className="btn btn-sm btn-ghost-dark shrink-0"
                onClick={() => updateEl(selected.id, { cropX: undefined, cropY: undefined, cropZoom: undefined })}>Reset</button>
              <button type="button" onClick={() => setCropId(null)} className="btn btn-sm btn-brass shrink-0">Done</button>
            </div>
          </div>
        ) : hasTool ? (
          <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 py-1.5">
            <div className="hide-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {isPhoto && (
                <>
                  <DockButton icon="crop" label="Crop" onClick={startCrop} />
                  <DockButton icon="frame" label="Frame" active={sheet === 'frame'} onClick={() => toggleSheet('frame')} />
                  <DockButton icon="tape" label="Tape" active={sheet === 'tape'} onClick={() => toggleSheet('tape')} />
                  <DockButton icon="calendar" label={captioning ? 'Reading…' : 'Date'} disabled={captioning} onClick={addPhotoCaption} />
                  <DockButton icon="filter" label="Filter" active={sheet === 'filter'} onClick={() => toggleSheet('filter')} />
                </>
              )}
              {selected.type === 'text' && (
                <DockButton icon="type" label="Edit text" onClick={() => openTextOverlay(selected.id)} />
              )}
              {selected.type === 'note' && (
                <DockButton icon="mail" label="Edit note" active={sheet === 'note'} onClick={() => toggleSheet('note')} />
              )}
              {selected.type === 'music' && (
                <DockButton icon="music" label="Edit card" active={sheet === 'music'} onClick={() => toggleSheet('music')} />
              )}
              {selected.type === 'map' && (
                <>
                  <DockButton icon="pin" label="Edit map" active={sheet === 'map'} onClick={() => toggleSheet('map')} />
                  <DockButton icon="tape" label="Tape" active={sheet === 'tape'} onClick={() => toggleSheet('tape')} />
                </>
              )}
              {selected.type === 'sticker' && stickerDef(selected.sticker)?.editable && (
                <DockButton icon="type" label="Edit words" active={sheet === 'stickertext'} onClick={() => toggleSheet('stickertext')} />
              )}
              <DockButton icon="layers" label="Arrange" active={sheet === 'arrange'} onClick={() => toggleSheet('arrange')} />
              <DockButton icon="trash" label="Delete" tone="danger" onClick={deleteSelected} />
            </div>
            <button type="button" onClick={deselect} className="btn btn-sm btn-outline-dark ml-1 shrink-0">Done</button>
          </div>
        ) : (
          <div className="hide-scrollbar mx-auto flex max-w-2xl items-center justify-between gap-0.5 overflow-x-auto px-2 py-1.5">
            <DockButton icon="images" label="Photos" primary disabled={uploading}
              active={sheet === 'photos'} onClick={() => (unused.length || looseShown.length ? toggleSheet('photos') : open())} />
            <DockButton icon="type" label="Text" onClick={addText} />
            <DockButton icon="smile" label="Stickers" active={sheet === 'stickers'} onClick={() => toggleSheet('stickers')} />
            <DockButton icon="layout" label="Layout" active={sheet === 'layouts'} onClick={() => toggleSheet('layouts')} />
            <DockButton icon="palette" label="Paper" active={sheet === 'bg'} onClick={() => toggleSheet('bg')} />
            <DockButton icon="sparkle" label="More" active={sheet === 'more'} onClick={() => toggleSheet('more')} />
          </div>
        )}
      </nav>

      {/* ── Sheets ── */}
      {sheet === 'photos' && (
        <Sheet title="Photos" subtitle={`${unused.length} uploaded to this album and not on any page${looseShown.length ? `, ${looseShown.length} in no album` : ''}`} onClose={closeSheets}>
          <div className="px-4 pb-2">
            <button type="button" onClick={() => { closeSheets(); open() }} className="btn btn-lg btn-brass w-full">
              <Icon name="plus" size={18} />
              Upload new photos
            </button>
            <p className="mb-2 mt-4 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">Not used yet · tap to add</p>
            <div className="grid max-h-[45vh] grid-cols-4 gap-2 overflow-y-auto pb-1 sm:grid-cols-6">
              {unused.map(p => (
                <button key={p.url} type="button" onClick={() => addUnused(p)} aria-label="Add this photo to the page"
                  className="aspect-square overflow-hidden rounded-xl ring-1 ring-white/10 hover:ring-brass-300 focus-visible:ring-2 focus-visible:ring-brass-300">
                  <img src={p.url.replace('/upload/', '/upload/c_fill,w_240,h_240,q_auto,f_auto/')} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
            {looseShown.length > 0 && <>
              <p className="mb-2 mt-4 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">In no album · older uploads and deleted albums</p>
              <div className="grid max-h-[30vh] grid-cols-4 gap-2 overflow-y-auto pb-1 sm:grid-cols-6">
                {looseShown.map(p => (
                  <button key={p.url} type="button" onClick={() => addLoose(p)} aria-label="Add this photo to the page"
                    className="aspect-square overflow-hidden rounded-xl ring-1 ring-white/10 hover:ring-brass-300 focus-visible:ring-2 focus-visible:ring-brass-300">
                    <img src={p.url.replace('/upload/', '/upload/c_fill,w_240,h_240,q_auto,f_auto/')} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </>}
          </div>
        </Sheet>
      )}

      {sheet === 'layouts' && (
        <LayoutsSheet
          layouts={[...LAYOUTS, ...repoLayouts]}
          photoCount={elements.filter(e => e.type === 'photo' || e.type === 'placeholder').length}
          onPick={applyLayout}
          onClose={closeSheets}
        />
      )}

      {sheet === 'bg' && (
        <Sheet title="Paper" onClose={closeSheets} clearScrim>
          <div className="max-h-[60vh] overflow-y-auto px-4 pb-3 pt-1">
            <PaperRow title="Plain" papers={PLAIN_PAPERS} value={background} onPick={setBackground} />
            <PaperRow title="Textures" papers={TEXTURE_PAPERS} value={background} onPick={setBackground} />
            <PaperRow title="Gradients" papers={GRADIENT_PAPERS} value={background} onPick={setBackground} />
            <p className="mb-2 mt-4 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">Your photo</p>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => paperInputRef.current?.click()} disabled={uploading} className="btn btn-sm btn-outline-dark">
                <Icon name="image" size={17} />
                {background.startsWith('img:') ? 'Change photo' : 'Use a photo'}
              </button>
              {background.startsWith('img:') && (
                <span className="h-10 w-8 shrink-0 rounded-md ring-2 ring-brass-400" style={{ background: paperCss(background) }} aria-label="Current photo paper" />
              )}
            </div>
          </div>
        </Sheet>
      )}

      {sheet === 'stickers' && (
        <Sheet title="Stickers" onClose={closeSheets}>
          <div className="flex gap-2 px-4 pb-3">
            <button type="button" className="chip" aria-pressed={stickerTab === 'drawn'} onClick={() => setStickerTab('drawn')}>Drawn</button>
            <button type="button" className="chip" aria-pressed={stickerTab === 'emoji'} onClick={() => setStickerTab('emoji')}>Emoji</button>
          </div>
          {stickerTab === 'drawn' ? (
            <div className="max-h-[50vh] overflow-y-auto px-3 pb-2">
              <div className="grid grid-cols-4 gap-2 min-[420px]:grid-cols-5">
                {STICKER_DEFS.map(def => <StickerButton key={def.id} def={def} onAdd={addSticker} />)}
              </div>
              {stickerPacks.map(pack => (
                <section key={pack.id} aria-label={pack.name} className="mt-4">
                  <h3 className="mb-2 px-1 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/60">{pack.name}</h3>
                  <div className="grid grid-cols-4 gap-2 min-[420px]:grid-cols-5">
                    {pack.stickers.map(def => <StickerButton key={def.id} def={def} onAdd={addSticker} />)}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="grid max-h-[50vh] grid-cols-6 gap-1 overflow-y-auto px-3 pb-2 min-[420px]:grid-cols-8">
              {EMOJI.map((emoji, i) => (
                <button key={i} type="button" onClick={() => addEmoji(emoji)} aria-label={`Add ${emoji}`}
                  className="flex h-12 items-center justify-center rounded-xl text-[28px] leading-none hover:bg-white/5 active:scale-90 motion-reduce:active:scale-100">
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </Sheet>
      )}

      {sheet === 'stickertext' && selected?.type === 'sticker' && (
        <Sheet title="Sticker words" onClose={closeSheets} clearScrim>
          <form className="flex gap-2 px-4 pb-4" onSubmit={e => { e.preventDefault(); closeSheets() }}>
            <input
              autoFocus
              value={selected.text || ''}
              maxLength={28}
              onChange={e => updateEl(selected.id, { text: e.target.value })}
              aria-label="Sticker words"
              className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-night-950/60 px-3 text-paper-50 focus:outline-none focus:ring-2 focus:ring-brass-400/40"
            />
            <button type="submit" className="btn btn-md btn-brass">Done</button>
          </form>
        </Sheet>
      )}

      {sheet === 'frame' && isPhoto && (
        <Sheet title="Frame" onClose={closeSheets} clearScrim>
          <div className="flex items-center gap-2 px-4 pb-3">
            <span className="mr-1 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">Photo</span>
            <button type="button" className="chip" aria-pressed={selected.fit !== 'cover'} onClick={() => updateEl(selected.id, { fit: 'contain' })}>Fit whole photo</button>
            <button type="button" className="chip" aria-pressed={selected.fit === 'cover'} onClick={() => updateEl(selected.id, { fit: 'cover' })}>Fill the box</button>
          </div>
          <div className="grid max-h-[38vh] grid-cols-4 gap-x-2 gap-y-3 overflow-y-auto px-4 pb-2 pt-1 sm:grid-cols-6">
            {FRAMES.map(f => {
              const on = (selected.frame || 'none') === f.id
              return (
                <button key={f.id} type="button" onClick={() => updateEl(selected.id, { frame: f.id })} aria-pressed={on}
                  className={`flex flex-col items-center gap-2 rounded-2xl p-2 transition ${on ? 'bg-brass-400/15' : 'hover:bg-white/5'}`}>
                  <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-paper-100 p-2">
                    <span className="relative block h-11 w-11">
                      <img src={selected.imageUrl} alt="" className={`frame-${f.id}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', borderWidth: f.id === 'polaroid' ? '3px 3px 10px' : ['tape', 'corners'].includes(f.id) ? 3 : undefined, padding: ['torn', 'stamp', 'sketch'].includes(f.id) ? 4 : undefined }} />
                      <FrameDecor frame={f.id} w={44} h={44} />
                    </span>
                  </span>
                  <span className={`text-center text-2xs leading-tight ${on ? 'text-brass-200' : 'text-paper-300/75'}`}>{f.label}</span>
                </button>
              )
            })}
            {repoFrames.length > 0 && (
              <h3 className="col-span-full mt-2 px-1 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/60">More frames</h3>
            )}
            {repoFrames.map(f => {
              const on = selected.frame === f.id
              return (
                <button key={f.id} type="button" onClick={() => updateEl(selected.id, { frame: f.id, fit: 'cover' })} aria-pressed={on}
                  className={`flex flex-col items-center gap-2 rounded-2xl p-2 transition ${on ? 'bg-brass-400/15' : 'hover:bg-white/5'}`}>
                  <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-paper-100 p-1.5">
                    <span className="relative block h-[52px] w-[52px]">
                      <RepoFrame frame={f.id}>
                        <img src={selected.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      </RepoFrame>
                    </span>
                  </span>
                  <span className={`text-center text-2xs leading-tight ${on ? 'text-brass-200' : 'text-paper-300/75'}`}>{f.label}</span>
                </button>
              )
            })}
          </div>
        </Sheet>
      )}

      {sheet === 'more' && (
        <MoreSheet meta={meta} setMeta={setMeta} onClose={closeSheets}
          onNote={() => addNote()} onMap={() => addMap()} onMusic={() => addMusic()}
          onHand={handPlace} onStraighten={straighten} />
      )}

      {sheet === 'note' && selected?.type === 'note' && (
        <NoteSheet el={selected} onChange={patch => updateEl(selected.id, patch)} onClose={closeSheets} />
      )}

      {sheet === 'music' && selected?.type === 'music' && (
        <MusicSheet el={selected} album={album} onChange={patch => updateEl(selected.id, patch)} onClose={closeSheets}
          photos={[...new Set(elements.filter(e => e.type === 'photo' && e.imageUrl).map(e => e.imageUrl))]} />
      )}

      {sheet === 'map' && selected?.type === 'map' && (
        <MapSheet el={selected} onChange={patch => updateEl(selected.id, patch)} onClose={closeSheets} />
      )}

      {sheet === 'tape' && (isPhoto || selected?.type === 'map') && (
        <Sheet title="Washi tape" onClose={closeSheets} clearScrim>
          <div className="px-4 pb-4">
            <div className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              <button type="button" onClick={() => updateEl(selected.id, { tape: undefined })} aria-pressed={!selected.tape}
                className={`flex h-14 w-16 shrink-0 items-center justify-center rounded-xl text-2xs ${!selected.tape ? 'bg-brass-400/15 text-brass-200 ring-1 ring-brass-400/50' : 'bg-white/[.04] text-paper-300/80'}`}>No tape</button>
              {TAPES.map(t => {
                const on = selected.tape?.look === t.id
                return (
                  <button key={t.id} type="button" aria-label={`${t.label} tape`} aria-pressed={on}
                    onClick={() => updateEl(selected.id, { tape: { place: selected.tape?.place || 'corners', look: t.id } })}
                    className={`flex h-14 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl ${on ? 'bg-brass-400/15 ring-1 ring-brass-400/50' : 'bg-paper-100/95'}`}>
                    <span className="block h-4 w-11" style={{ background: t.bg, clipPath: 'polygon(3% 0, 97% 0, 100% 30%, 96% 60%, 100% 100%, 3% 100%, 0 70%, 4% 40%)' }} />
                    <span className={`text-2xs leading-none ${on ? 'text-brass-200' : 'text-ink-700'}`}>{t.label}</span>
                  </button>
                )
              })}
            </div>
            {selected.tape && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {TAPE_PLACES.map(pl => (
                  <button key={pl.id} type="button" className="chip" aria-pressed={(selected.tape.place || 'corners') === pl.id}
                    onClick={() => updateEl(selected.id, { tape: { ...selected.tape, place: pl.id } })}>{pl.label}</button>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-paper-300/60">For torn edges, pick Torn paper under Frame.</p>
          </div>
        </Sheet>
      )}

      {sheet === 'filter' && isPhoto && (
        <Sheet title="Filter" onClose={closeSheets} clearScrim>
          <div className="hide-scrollbar flex gap-2 overflow-x-auto px-4 pb-3 pt-1">
            {FILTERS.map(f => {
              const on = (selected.filter || 'none') === f.id
              return (
                <button key={f.id} type="button" onClick={() => updateEl(selected.id, { filter: f.id, filterAmount: undefined })} aria-pressed={on}
                  className="flex shrink-0 flex-col items-center gap-2">
                  <span className={`block h-20 w-16 overflow-hidden rounded-xl ${on ? 'ring-2 ring-brass-400 ring-offset-2 ring-offset-night-800' : 'ring-1 ring-white/10'}`}>
                    <img src={selected.imageUrl} alt="" className={`h-full w-full object-cover filter-${f.id}`} style={{ filter: photoFilter({ filter: f.id, filterAmount: 99.999 }) }} />
                  </span>
                  <span className={`text-2xs ${on ? 'text-brass-200' : 'text-paper-300/75'}`}>{f.label}</span>
                </button>
              )
            })}
          </div>
          <div className="space-y-1 px-5 pb-2">
            {(selected.filter || 'none') !== 'none' && (
              <Slider label="Strength" min={0} max={100} value={selected.filterAmount ?? 100}
                display={`${selected.filterAmount ?? 100}%`}
                onChange={v => updateEl(selected.id, { filterAmount: v === 100 ? undefined : v })} />
            )}
            {ADJUSTMENTS.map(a => (
              <Slider key={a.key} label={a.label} min={-50} max={50} value={selected.adjust?.[a.key] || 0}
                display={`${(selected.adjust?.[a.key] || 0) > 0 ? '+' : ''}${selected.adjust?.[a.key] || 0}`}
                onChange={v => setAdjust(a.key, v)} />
            ))}
            {(selected.adjust || selected.filterAmount != null) && (
              <div className="pt-1 text-right">
                <button type="button" className="btn btn-sm btn-ghost-dark" onClick={() => updateEl(selected.id, { adjust: undefined, filterAmount: undefined })}>Reset adjustments</button>
              </div>
            )}
          </div>
        </Sheet>
      )}

      {sheet === 'arrange' && hasTool && (
        <Sheet title="Arrange" subtitle="Move this item above or below the others" onClose={closeSheets}>
          <div className="grid grid-cols-4 gap-2 px-4 pb-2 pt-1">
            {[
              { icon: 'sendBack', label: 'To back', fn: sendToBack },
              { icon: 'down', label: 'Backward', fn: () => moveStep(-1) },
              { icon: 'up', label: 'Forward', fn: () => moveStep(1) },
              { icon: 'bringFront', label: 'To front', fn: bringToFront },
            ].map(a => (
              <button key={a.label} type="button" onClick={a.fn}
                className="flex flex-col items-center gap-2 rounded-2xl bg-white/[.04] py-4 text-paper-100 hover:bg-white/[.08] active:scale-95 motion-reduce:active:scale-100">
                <Icon name={a.icon} size={22} />
                <span className="text-2xs text-paper-300/80">{a.label}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {/* ── Text editing sheet ── */}
      {textOverlayEl && (
        <div className="fixed inset-0 z-[200] flex flex-col justify-end bg-black/60 animate-fade-in motion-reduce:animate-none"
          onClick={() => { if (Date.now() - overlayOpenTimeRef.current > 350) setTextOverlayId(null) }}>
          <div role="dialog" aria-modal="true" aria-label="Edit text"
            className="mx-auto w-full max-w-xl rounded-t-sheet bg-night-800 px-4 pt-2 shadow-float animate-sheet-in motion-reduce:animate-none sm:mb-4 sm:rounded-sheet"
            style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
            onClick={e => e.stopPropagation()}>
            <div className="sheet-handle sm:hidden" />
            <div className="flex items-center justify-between pb-3 pt-2">
              <h2 className="font-display text-lg font-semibold text-paper-50">Text</h2>
              <button type="button" onClick={() => setTextOverlayId(null)} className="btn btn-sm btn-brass">
                <Icon name="check" size={17} strokeWidth={2.25} />
                Done
              </button>
            </div>
            <label htmlFor="text-content" className="sr-only">Text</label>
            <textarea
              id="text-content"
              autoFocus
              value={textOverlayEl.content}
              onChange={e => updateEl(textOverlayEl.id, { content: e.target.value })}
              placeholder="Write something…"
              rows={4}
              className="w-full resize-none rounded-2xl border border-white/10 px-4 py-3 leading-relaxed placeholder:text-ink-400 focus:border-brass-400/60 focus:outline-none"
              style={{
                background: isLightColor(textOverlayEl.color) ? '#26223a' : background.startsWith('#') && !isDarkPaper(background) ? background : '#fffdf8',
                color: textOverlayEl.color, fontFamily: fontCss(textOverlayEl.fontFamily),
                textAlign: textOverlayEl.align || 'left', fontWeight: textOverlayEl.bold ? 700 : undefined,
                fontSize: Math.min(Math.max(textOverlayEl.fontSize, 16), 30),
              }}
            />

            <div className="hide-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
              {FONTS.map(f => (
                <button key={f.id} type="button" aria-pressed={textOverlayEl.fontFamily === f.id}
                  onClick={() => updateEl(textOverlayEl.id, { fontFamily: f.id })}
                  className="chip text-[15px]" style={{ fontFamily: fontCss(f.id) }}>
                  {f.label}
                </button>
              ))}
            </div>

            <div className="hide-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4">
              {[['left', 'Left'], ['center', 'Centre'], ['right', 'Right']].map(([v, label]) => (
                <button key={v} type="button" className="chip" aria-pressed={(textOverlayEl.align || 'left') === v}
                  onClick={() => updateEl(textOverlayEl.id, { align: v === 'left' ? undefined : v })}>
                  <AlignGlyph align={v} />
                  <span className="sr-only">{label}</span>
                </button>
              ))}
              <button type="button" className="chip font-bold" aria-pressed={!!textOverlayEl.bold} aria-label="Bold"
                onClick={() => updateEl(textOverlayEl.id, { bold: textOverlayEl.bold ? undefined : true })}>B</button>
              <span className="mx-1 h-6 w-px shrink-0 bg-white/10" aria-hidden="true" />
              <span className="shrink-0 text-2xs text-paper-300/60">Highlight</span>
              {HIGHLIGHTS.map(h => {
                const on = (textOverlayEl.highlight || null) === h
                return (
                  <button key={h || 'none'} type="button" aria-pressed={on} aria-label={h ? `Highlight ${h}` : 'No highlight'}
                    onClick={() => {
                      const dark = h === '#1F1A17'
                      const darkText = ['#222222', '#333333', '#4A3B30', '#1F1A17'].includes((textOverlayEl.color || '').toUpperCase().replace(/^#([0-9A-F]+)$/, '#$1'))
                      updateEl(textOverlayEl.id, { highlight: h || undefined, ...(dark && darkText ? { color: '#FFFFFF' } : {}) })
                    }}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${on ? 'ring-2 ring-brass-400 ring-offset-2 ring-offset-night-800' : 'ring-1 ring-white/20'}`}
                    style={{ background: h || 'transparent' }}>
                    {!h && <Icon name="close" size={14} className="text-paper-300/70" />}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="flex items-center rounded-full border border-white/10 bg-white/5">
                <button type="button" aria-label="Smaller text" className="icon-btn h-10 w-10 text-paper-100 hover:bg-white/5"
                  onClick={() => updateEl(textOverlayEl.id, { fontSize: Math.max(10, (textOverlayEl.fontSize || 16) - 2) })}>
                  <Icon name="minus" size={18} />
                </button>
                <label htmlFor="text-size" className="sr-only">Text size</label>
                <input id="text-size" type="number" inputMode="numeric" min={10} max={96} value={textOverlayEl.fontSize}
                  onChange={e => updateEl(textOverlayEl.id, { fontSize: Math.min(96, Math.max(10, +e.target.value || 10)) })}
                  className="w-10 bg-transparent text-center text-sm font-semibold tabular-nums text-paper-50 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                <button type="button" aria-label="Larger text" className="icon-btn h-10 w-10 text-paper-100 hover:bg-white/5"
                  onClick={() => updateEl(textOverlayEl.id, { fontSize: Math.min(96, (textOverlayEl.fontSize || 16) + 2) })}>
                  <Icon name="plus" size={18} />
                </button>
              </div>
              <div className="hide-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1 pl-1">
                {TEXT_COLORS.map(c => {
                  const on = (textOverlayEl.color || '').toLowerCase() === c.toLowerCase()
                  return (
                    <button key={c} type="button" aria-label={`Text colour ${c}`} aria-pressed={on}
                      onClick={() => updateEl(textOverlayEl.id, { color: c })}
                      className={`h-8 w-8 shrink-0 rounded-full ${on ? 'ring-2 ring-brass-400 ring-offset-2 ring-offset-night-800' : 'ring-1 ring-white/20'}`}
                      style={{ background: c }} />
                  )
                })}
                <label className="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-full ring-1 ring-white/20"
                  style={{ background: 'conic-gradient(#f43f5e,#f59e0b,#84cc16,#06b6d4,#8b5cf6,#f43f5e)' }}
                  title="Custom colour">
                  <span className="sr-only">Custom text colour</span>
                  <input type="color" value={textOverlayEl.color}
                    onChange={e => updateEl(textOverlayEl.id, { color: e.target.value })}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Save / Discard prompt ── */}
      {showSavePrompt && (
        <Dialog
          title="Save your changes?"
          body="You have unsaved edits on this page."
          icon={<Icon name="pencil" size={20} />}
          onClose={() => setShowSavePrompt(false)}
          actions={
            <>
              <button type="button" onClick={confirmDiscard} className="btn btn-lg btn-outline-dark flex-1">Discard</button>
              <button type="button" onClick={confirmSaveAndBack} disabled={saving} className="btn btn-lg btn-brass flex-1">
                {saving ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        />
      )}
    </div>
  )
}

const ELEMENT_NAMES = { photo: 'Photo', text: 'Text', sticker: 'Sticker', emoji: 'Emoji', note: 'Hidden note', map: 'Map', music: 'Music card', placeholder: 'Empty photo spot' }

// The page fields set by hand, as saved (null when not set, so a cleared one is removed).
function pageMeta(page) {
  return {
    date: parseDay(page.date) ? page.date : null,
    sealedUntil: parseDay(page.sealedUntil) ? page.sealedUntil : null,
    sealNote: page.sealNote || null,
  }
}

const photoSlotCount = l => l.slots.filter(s => s.kind !== 'text').length

// Layouts grouped by how many photos they hold. It opens on the count that
// matches the photos already on the page, so the likely ones come first.
function LayoutsSheet({ layouts, photoCount, onPick, onClose }) {
  const groups = new Map()
  for (const l of layouts) {
    const n = photoSlotCount(l)
    if (!groups.has(n)) groups.set(n, [])
    groups.get(n).push(l)
  }
  const counts = [...groups.keys()].sort((a, b) => a - b)
  const [count, setCount] = useState(() => (groups.has(photoCount) ? photoCount : 'all'))
  const shown = count === 'all' ? counts : [count]
  return (
    <Sheet title="Layouts" subtitle="Your photos move into the new slots. Empty slots become tap-to-add placeholders." onClose={onClose}>
      <div role="group" aria-label="Number of photos" className="hide-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-3">
        <button type="button" className="chip shrink-0" aria-pressed={count === 'all'} onClick={() => setCount('all')}>All</button>
        {counts.map(n => (
          <button key={n} type="button" className="chip shrink-0" aria-pressed={count === n} onClick={() => setCount(n)}
            aria-label={`${n} photo${n === 1 ? '' : 's'}`}>{n}</button>
        ))}
      </div>
      <div className="grid max-h-[50vh] grid-cols-4 gap-2 overflow-y-auto px-4 pb-2 sm:grid-cols-5">
        {shown.map(n => (
          <Fragment key={n}>
            <h3 className="col-span-full mt-1 px-1 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/60">
              {n} photo{n === 1 ? '' : 's'}
            </h3>
            {groups.get(n).map(l => <LayoutButton key={l.id} layout={l} onPick={onPick} />)}
          </Fragment>
        ))}
      </div>
    </Sheet>
  )
}

function LayoutButton({ layout, onPick }) {
  return (
    <button type="button" onClick={() => onPick(layout)}
      className="flex flex-col items-center gap-2 rounded-2xl p-2 hover:bg-white/5 focus-visible:bg-white/5">
      <span className="rounded-[4px] shadow-md ring-1 ring-black/20"><LayoutPreview slots={layout.slots} /></span>
      <span className="text-center text-2xs leading-tight text-paper-300/80">{layout.label}</span>
    </button>
  )
}

function PlaceholderBox({ round = false }) {
  return (
    <div style={{ width: '100%', height: '100%', border: '2px dashed #CDB38A', borderRadius: round ? '50%' : 4, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(205,179,138,0.08)', color: '#A08A68', overflow: 'hidden' }}>
      <Icon name="plus" size={30} strokeWidth={1.5} />
      <div style={{ fontSize: 12, marginTop: 6, fontWeight: 500, textAlign: 'center' }}>Tap to add photo</div>
    </div>
  )
}

function StickerButton({ def, onAdd }) {
  return (
    <button type="button" onClick={() => onAdd(def)} aria-label={`Add ${def.label}`}
      className="flex h-20 items-center justify-center rounded-2xl bg-paper-100/95 p-2 hover:bg-paper-50 active:scale-95 motion-reduce:active:scale-100">
      <span className="block" style={{ width: def.w >= def.h ? 60 : 60 * def.w / def.h, height: def.w >= def.h ? 60 * def.h / def.w : 60 }}>
        <Sticker el={{ sticker: def.id, text: def.defaultText?.() }} />
      </span>
    </button>
  )
}

function DockButton({ icon, label, onClick, active, primary, tone, disabled }) {
  const color = tone === 'danger'
    ? 'text-danger-400'
    : active ? 'text-brass-200' : primary ? 'text-paper-50' : 'text-paper-200/85'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active || undefined}
      className={`flex h-[60px] min-w-[64px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 transition hover:bg-white/5 active:scale-95 disabled:opacity-40 motion-reduce:active:scale-100 ${color} ${active ? 'bg-white/[.06]' : ''}`}
    >
      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${primary ? 'bg-brass-300 text-night-900' : ''}`}>
        <Icon name={icon} size={primary ? 18 : 22} strokeWidth={primary ? 2.25 : 1.75} />
      </span>
      <span className="text-2xs font-medium leading-none">{label}</span>
    </button>
  )
}

function PaperRow({ title, papers, value, onPick }) {
  return (
    <>
      <p className="mb-2 mt-3 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55 first:mt-0">{title}</p>
      <div className="hide-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
        {papers.map(p => {
          const on = value === p.id
          return (
            <button key={p.id} type="button" onClick={() => onPick(p.id)} aria-pressed={on} className="flex w-14 shrink-0 flex-col items-center gap-1.5">
              <span
                className={`flex h-16 w-12 items-center justify-center rounded-md shadow-md transition ${on ? 'ring-2 ring-brass-400 ring-offset-2 ring-offset-night-800' : 'ring-1 ring-white/15'}`}
                style={{ background: paperCss(p.id) }}
              >
                {on && <Icon name="check" size={18} strokeWidth={2.5} className={isDarkPaper(p.id) ? 'text-white' : 'text-ink-900'} />}
              </span>
              <span className={`text-center text-2xs leading-tight ${on ? 'text-brass-200' : 'text-paper-300/70'}`}>{p.label}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function Slider({ label, min, max, value, display, onChange }) {
  const id = `sl-${label.toLowerCase()}`
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="w-24 shrink-0 text-xs text-paper-200/85">{label}</label>
      <input id={id} type="range" className="range" min={min} max={max} step={1} value={value}
        onChange={e => onChange(+e.target.value)} />
      <span className="w-10 shrink-0 text-right text-xs tabular-nums text-paper-300/70">{display}</span>
    </div>
  )
}

function AlignGlyph({ align }) {
  const rows = align === 'left' ? [[2, 14], [2, 10], [2, 14], [2, 8]]
    : align === 'right' ? [[2, 14], [6, 10], [2, 14], [8, 8]]
    : [[2, 14], [4, 10], [2, 14], [5, 8]]
  return (
    <svg width="16" height="14" viewBox="0 0 18 14" aria-hidden="true" fill="currentColor">
      {rows.map(([x, w], i) => <rect key={i} x={x} y={i * 3.5 + 0.5} width={w} height={1.8} rx={0.9} />)}
    </svg>
  )
}

// True for light text colours (white, pale), so the text box behind them can go dark.
function isLightColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return false
  const n = parseInt(m[1], 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return (0.299 * r + 0.587 * g + 0.114 * b) > 190
}

// Things that don't fit the main dock: hidden notes, maps, music cards, the page's date,
// sealing a page until a day, and the hand-placed look.
function MoreSheet({ meta, setMeta, onClose, onNote, onMap, onMusic, onHand, onStraighten }) {
  const tomorrow = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return dayKey({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }) })()
  const set = patch => setMeta(m => ({ ...m, ...patch }))
  const field = 'h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-night-950/60 px-3 text-paper-50 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-brass-400/40'
  const label = 'mb-1.5 mt-5 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55'
  return (
    <Sheet title="More" onClose={onClose}>
      <div className="max-h-[64vh] overflow-y-auto px-4 pb-4">
        <div className="grid grid-cols-5 gap-1.5">
          {[
            { icon: 'mail', label: 'Hidden note', fn: onNote },
            { icon: 'pin', label: 'Map', fn: onMap },
            { icon: 'music', label: 'Music card', fn: onMusic },
            { icon: 'sparkle', label: 'Hand-placed', fn: onHand },
            { icon: 'rotate', label: 'Straighten', fn: onStraighten },
          ].map(a => (
            <button key={a.label} type="button" onClick={a.fn}
              className="flex flex-col items-center gap-2 rounded-2xl bg-white/[.04] py-4 text-paper-100 hover:bg-white/[.08] active:scale-95 motion-reduce:active:scale-100">
              <Icon name={a.icon} size={22} />
              <span className="text-center text-2xs leading-tight text-paper-300/80">{a.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-2xs text-paper-300/55">Hand-placed gives every photo and sticker a slight, random tilt. Tap it again for a new one.</p>

        <p className={label}>The day this page is about</p>
        <div className="flex gap-2">
          <input type="date" value={meta.date || ''} onChange={e => set({ date: e.target.value || null })} aria-label="Page date" className={field} />
          {meta.date && <button type="button" className="btn btn-md btn-ghost-dark" onClick={() => set({ date: null })}>Clear</button>}
        </div>
        <p className="mt-1.5 text-2xs text-paper-300/55">On this day brings the page back on this date in later years. A photo's Date button writes this date under the photo.</p>

        <p className={label}>Seal this page until</p>
        <div className="flex gap-2">
          <input type="date" min={tomorrow} value={meta.sealedUntil || ''} onChange={e => set({ sealedUntil: e.target.value || null })} aria-label="Sealed until" className={field} />
          {meta.sealedUntil && <button type="button" className="btn btn-md btn-ghost-dark" onClick={() => set({ sealedUntil: null, sealNote: null })}>Unseal</button>}
        </div>
        {meta.sealedUntil && (
          <input value={meta.sealNote || ''} maxLength={60} onChange={e => set({ sealNote: e.target.value || null })}
            placeholder="Words on the envelope, like “For our anniversary”" aria-label="Words on the envelope" className={`${field} mt-2 w-full`} />
        )}
        <p className="mt-1.5 text-2xs text-paper-300/55">Until that day the page shows a sealed envelope and a countdown. It's a surprise, not a lock: anyone who can edit the album can still open it here.</p>
        <p className="mt-4 text-2xs text-paper-300/55">Dates save when you save the page.</p>
      </div>
    </Sheet>
  )
}

function NoteSheet({ el, onChange, onClose }) {
  const [peek, setPeek] = useState(false)
  const field = 'w-full rounded-xl border border-white/15 bg-night-950/60 px-3 text-paper-50 focus:outline-none focus:ring-2 focus:ring-brass-400/40'
  return (
    <Sheet title="Hidden note" subtitle="Readers tap it in the book to open it." onClose={onClose} clearScrim>
      <div className="max-h-[62vh] overflow-y-auto px-4 pb-4">
        <label className="mb-1 block text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55" htmlFor="note-front">On the outside</label>
        <input id="note-front" value={el.front || ''} maxLength={30} onChange={e => onChange({ front: e.target.value })} placeholder="Open me" className={`${field} h-11`} />
        <label className="mb-1 mt-3 block text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55" htmlFor="note-msg">Inside</label>
        <textarea id="note-msg" value={el.message || ''} maxLength={400} rows={3} onChange={e => onChange({ message: e.target.value })} placeholder="The secret message…" className={`${field} py-2`} />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {NOTE_STYLES.map(st => (
            <button key={st.id} type="button" className="chip" aria-pressed={(el.style || 'envelope') === st.id} onClick={() => onChange({ style: st.id })}>{st.label}</button>
          ))}
        </div>
        <div className="mt-3 flex gap-2.5">
          {NOTE_COLORS.map(c => (
            <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={el.color === c} onClick={() => onChange({ color: c })}
              className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-night-800 ${el.color === c ? 'ring-2 ring-brass-400' : 'ring-1 ring-white/20'}`} style={{ background: c }} />
          ))}
        </div>
        <div className="mt-4 flex items-center gap-4">
          <div className="shrink-0" style={{ width: 150, height: 150 * el.height / el.width }}>
            <NoteElement el={{ ...el, width: 150, height: 150 * el.height / el.width }} forceOpen={peek} />
          </div>
          <button type="button" className="btn btn-sm btn-outline-dark" onClick={() => setPeek(v => !v)}>{peek ? 'Show outside' : 'Show inside'}</button>
        </div>
      </div>
    </Sheet>
  )
}
