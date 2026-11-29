import { useState, useCallback, useRef, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { v4 as uuid } from 'uuid'
import { updatePage } from '../firebase/firestore'
import { uploadPhoto } from '../firebase/storage'
import Icon from '../ui/Icon'
import Sheet from '../ui/Sheet'
import Dialog from '../ui/Dialog'

const PAGE_W = 460
const PAGE_H = 640
const G = 10
const CH = PAGE_H - 50

const hw = Math.floor((PAGE_W - G * 3) / 2)
const hh = Math.floor((CH - G * 3) / 2)
const tw = Math.floor((PAGE_W - G * 4) / 3)
const th = Math.floor((CH - G * 4) / 3)

const LAYOUTS = [
  { id: 'full', label: 'Full', slots: [{ x: G, y: G, w: PAGE_W - G * 2, h: CH - G * 2 }] },
  { id: 'side-by-side', label: 'Side by Side', slots: [{ x: G, y: G, w: hw, h: CH - G * 2 }, { x: G * 2 + hw, y: G, w: hw, h: CH - G * 2 }] },
  { id: 'top-bottom', label: 'Top & Bottom', slots: [{ x: G, y: G, w: PAGE_W - G * 2, h: hh }, { x: G, y: G * 2 + hh, w: PAGE_W - G * 2, h: hh }] },
  {
    id: 'featured-top', label: 'Featured Top',
    slots: [
      { x: G, y: G, w: PAGE_W - G * 2, h: Math.floor((CH - G * 3) * 0.58) },
      { x: G, y: G * 2 + Math.floor((CH - G * 3) * 0.58), w: hw, h: Math.floor((CH - G * 3) * 0.42) },
      { x: G * 2 + hw, y: G * 2 + Math.floor((CH - G * 3) * 0.58), w: hw, h: Math.floor((CH - G * 3) * 0.42) },
    ],
  },
  {
    id: 'featured-left', label: 'Featured Left',
    slots: [
      { x: G, y: G, w: Math.floor((PAGE_W - G * 3) * 0.6), h: CH - G * 2 },
      { x: G * 2 + Math.floor((PAGE_W - G * 3) * 0.6), y: G, w: Math.floor((PAGE_W - G * 3) * 0.4), h: hh },
      { x: G * 2 + Math.floor((PAGE_W - G * 3) * 0.6), y: G * 2 + hh, w: Math.floor((PAGE_W - G * 3) * 0.4), h: hh },
    ],
  },
  { id: 'grid', label: 'Grid 2×2', slots: [{ x: G, y: G, w: hw, h: hh }, { x: G * 2 + hw, y: G, w: hw, h: hh }, { x: G, y: G * 2 + hh, w: hw, h: hh }, { x: G * 2 + hw, y: G * 2 + hh, w: hw, h: hh }] },
  { id: 'three-col', label: '3 Cols', slots: [{ x: G, y: G, w: tw, h: CH - G * 2 }, { x: G * 2 + tw, y: G, w: tw, h: CH - G * 2 }, { x: G * 3 + tw * 2, y: G, w: tw, h: CH - G * 2 }] },
  { id: 'three-row', label: '3 Rows', slots: [{ x: G, y: G, w: PAGE_W - G * 2, h: th }, { x: G, y: G * 2 + th, w: PAGE_W - G * 2, h: th }, { x: G, y: G * 3 + th * 2, w: PAGE_W - G * 2, h: th }] },
  {
    id: 'featured-right', label: 'Featured Right',
    slots: [
      { x: G, y: G, w: Math.floor((PAGE_W - G * 3) * 0.4), h: hh },
      { x: G, y: G * 2 + hh, w: Math.floor((PAGE_W - G * 3) * 0.4), h: hh },
      { x: G * 2 + Math.floor((PAGE_W - G * 3) * 0.4), y: G, w: Math.floor((PAGE_W - G * 3) * 0.6), h: CH - G * 2 },
    ],
  },
  {
    id: 'two-three', label: '2 + 3',
    slots: [
      { x: G, y: G, w: hw, h: hh },
      { x: G * 2 + hw, y: G, w: hw, h: hh },
      { x: G, y: G * 2 + hh, w: tw, h: hh },
      { x: G * 2 + tw, y: G * 2 + hh, w: tw, h: hh },
      { x: G * 3 + tw * 2, y: G * 2 + hh, w: tw, h: hh },
    ],
  },
  {
    id: 'top-strip', label: 'Top + Strip',
    slots: [
      { x: G, y: G, w: PAGE_W - G * 2, h: Math.floor((CH - G * 3) * 0.62) },
      { x: G, y: G * 2 + Math.floor((CH - G * 3) * 0.62), w: tw, h: Math.floor((CH - G * 3) * 0.38) },
      { x: G * 2 + tw, y: G * 2 + Math.floor((CH - G * 3) * 0.62), w: tw, h: Math.floor((CH - G * 3) * 0.38) },
      { x: G * 3 + tw * 2, y: G * 2 + Math.floor((CH - G * 3) * 0.62), w: tw, h: Math.floor((CH - G * 3) * 0.38) },
    ],
  },
  {
    id: 'grid-3x3', label: 'Grid 3×3',
    slots: [
      { x: G,        y: G,        w: tw, h: th }, { x: G*2+tw,   y: G,        w: tw, h: th }, { x: G*3+tw*2, y: G,        w: tw, h: th },
      { x: G,        y: G*2+th,   w: tw, h: th }, { x: G*2+tw,   y: G*2+th,   w: tw, h: th }, { x: G*3+tw*2, y: G*2+th,   w: tw, h: th },
      { x: G,        y: G*3+th*2, w: tw, h: th }, { x: G*2+tw,   y: G*3+th*2, w: tw, h: th }, { x: G*3+tw*2, y: G*3+th*2, w: tw, h: th },
    ],
  },
]

const BACKGROUNDS = [
  { color: '#fffdf8', label: 'Cream' }, { color: '#f8f8ff', label: 'White' },
  { color: '#fef3e8', label: 'Warm' }, { color: '#eef2ff', label: 'Sky' },
  { color: '#fdf2f8', label: 'Rose' }, { color: '#f0fdf4', label: 'Mint' },
  { color: '#1e1e2e', label: 'Night' },
]

const FRAMES = ['none','classic','polaroid','vintage','rounded','gold','shadow','thin','film','double','circle','oval','arch','diamond','hex','star']

const FILTERS = [
  { id: 'none', label: 'Normal' }, { id: 'bw', label: 'B&W' }, { id: 'sepia', label: 'Sepia' },
  { id: 'warm', label: 'Warm' }, { id: 'cool', label: 'Cool' }, { id: 'faded', label: 'Faded' },
  { id: 'vivid', label: 'Vivid' }, { id: 'dramatic', label: 'Dramatic' },
  { id: 'blur-sm', label: 'Blur S' }, { id: 'blur-md', label: 'Blur M' },
]

const FONTS = ['Inter', 'Playfair Display', 'Georgia', 'Courier New']

const STICKERS = [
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

function LayoutPreview({ slots }) {
  const W = 54, H = 75
  const sx = W / PAGE_W, sy = H / PAGE_H
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }} aria-hidden="true">
      <rect width={W} height={H} fill="#FDFAF4" rx={3} />
      {slots.map((s, i) => (
        <rect key={i} x={s.x * sx} y={s.y * sy} width={s.w * sx} height={s.h * sy} fill="#CDB38A" rx={1.5} />
      ))}
    </svg>
  )
}

const TEXT_COLORS = ['#222222', '#4A3B30', '#8A3F22', '#C1964A', '#2F5D50', '#2B4C7E', '#B23B6E', '#FFFFFF']

const FRAME_LABELS = {
  none: 'None', classic: 'Classic', polaroid: 'Polaroid', vintage: 'Vintage', rounded: 'Rounded',
  gold: 'Gold', shadow: 'Shadow', thin: 'Thin', film: 'Film', double: 'Double', circle: 'Circle',
  oval: 'Oval', arch: 'Arch', diamond: 'Diamond', hex: 'Hexagon', star: 'Star',
}

export default function PageEditor({ album, page, pageNumber, onSave, onCancel }) {
  const [elements, setElements] = useState(page.elements || [])
  const [background, setBackground] = useState(page.background || '#fffdf8')
  const [selectedId, setSelectedId] = useState(null)
  const [textOverlayId, setTextOverlayId] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadCount, setUploadCount] = useState({ done: 0, total: 0 })
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  // Which bottom sheet is open: 'layouts' | 'stickers' | 'bg' | 'frame' | 'filter' | 'arrange' | null
  const [sheet, setSheet] = useState(null)
  const [showSavePrompt, setShowSavePrompt] = useState(false)
  const [scale, setScale] = useState(1)

  const canvasRef = useRef(null)
  const stageRef = useRef(null)
  const placeholderInputRef = useRef(null)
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

  function closeSheets() { setSheet(null) }
  function toggleSheet(name) { setSheet(v => (v === name ? null : name)) }
  function deselect() { setSelectedId(null); setTextOverlayId(null); closeSheets() }

  function updateEl(id, patch) {
    setElements(prev => prev.map(e => e.id === id ? { ...e, ...patch } : e))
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
    const rest = elements.filter(e => e.type === 'text' || e.type === 'emoji')
    const newEls = layout.slots.map((s, i) =>
      i < photos.length
        ? { ...photos[i], x: s.x, y: s.y, width: s.w, height: s.h }
        : { id: uuid(), type: 'placeholder', x: s.x, y: s.y, width: s.w, height: s.h, rotation: 0 }
    )
    setElements([...rest, ...newEls])
    setSelectedId(null); setTextOverlayId(null); setSheet(null)
  }

  async function handlePlaceholderFile(e) {
    const file = e.target.files[0]
    if (!file || !placeholderTarget.current) return
    const id = placeholderTarget.current
    e.target.value = ''
    setUploading(true)
    try {
      const { url, path } = await uploadPhoto(file, null, `memorybook/${album.id}`)
      setElements(prev => prev.map(el =>
        el.id === id ? { ...el, type: 'photo', imageUrl: url, storagePath: path, frame: 'none', filter: 'none' } : el
      ))
    } catch (err) {
      setSaveError(`Photo failed to upload: ${err.message}`)
    } finally { setUploading(false); placeholderTarget.current = null }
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
          const { url, path } = await uploadPhoto(accepted[i], null, `memorybook/${album.id}`)
          const { w, h } = await getImageDimensions(url)
          const ratio = w / h
          const maxW = 240, maxH = 220
          let elW = maxW, elH = maxW / ratio
          if (elH > maxH) { elH = maxH; elW = maxH * ratio }
          newEls.push({ id: uuid(), type: 'photo', imageUrl: url, storagePath: path, frame: 'none', filter: 'none', x: 30 + i * 22, y: 30 + i * 22, width: Math.round(elW), height: Math.round(elH), rotation: 0 })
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
      background !== savedStateRef.current.background
    )
  }

  async function handleSave() {
    document.activeElement?.blur()
    setSaving(true); setSaveError(null); setTextOverlayId(null)
    try {
      const els = saveableElements()
      await updatePage(album.id, page.id, { elements: els, background })
      savedStateRef.current = { elements: JSON.stringify(els), background }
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
      await updatePage(album.id, page.id, { elements: els, background })
      savedStateRef.current = { elements: JSON.stringify(els), background }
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
        } else {
          setSelectedId(el.id)
        }
      }
    }

    ptrs.current = ptrs.current.filter(p => p.pointerId !== e.pointerId)
    const remaining = ptrs.current.filter(p => p.elId === el.id)

    if (remaining.length === 0) {
      gesture.current = null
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
  const overlayOpenTimeRef = useRef(0)
  // Track saved state for dirty check
  const savedStateRef = useRef({
    elements: JSON.stringify((page.elements || []).filter(e => e.type !== 'placeholder')),
    background: page.background || '#fffdf8',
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
          <button type="button" onClick={handleSave} disabled={saving || uploading} className="btn btn-sm btn-brass px-4">
            <Icon name="check" size={17} strokeWidth={2.25} />
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </header>

      {/* ── Error banner ── */}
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
              background,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              borderRadius: 2,
            }}
          >
            {elements.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" style={{ color: background === '#1e1e2e' ? '#8b8ba6' : '#b4a48e' }}>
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
                  style={{
                    position: 'absolute',
                    left: el.x, top: el.y,
                    width: el.width, height: el.height,
                    transform: rot ? `rotate(${rot}deg)` : undefined,
                    transformOrigin: 'center center',
                    outline: isSelected ? `${2 / scale}px solid #D9B26A` : 'none',
                    outlineOffset: 3 / scale,
                    zIndex: index + 1,
                    cursor: el.type === 'placeholder' ? 'pointer' : 'grab',
                    touchAction: 'none',
                    userSelect: 'none',
                  }}
                  onPointerDown={e => elPointerDown(el, e)}
                  onPointerMove={e => elPointerMove(el, e)}
                  onPointerUp={e => elPointerUp(el, e)}
                  onPointerCancel={e => elPointerCancel(el, e)}
                  onClick={e => e.stopPropagation()}
                >
                  {/* Content */}
                  {el.type === 'photo' && (
                    <img src={el.imageUrl} alt=""
                      className={`frame-${el.frame || 'none'} filter-${el.filter || 'none'}`}
                      draggable={false}
                      style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', pointerEvents: 'none' }} />
                  )}
                  {el.type === 'placeholder' && (
                    <div style={{ width: '100%', height: '100%', border: '2px dashed #CDB38A', borderRadius: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(205,179,138,0.08)', color: '#A08A68' }}>
                      <Icon name="plus" size={30} strokeWidth={1.5} />
                      <div style={{ fontSize: 12, marginTop: 6, fontWeight: 500 }}>Tap to add photo</div>
                    </div>
                  )}
                  {el.type === 'emoji' && (
                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.min(el.width, el.height) * 0.8, lineHeight: 1, pointerEvents: 'none' }}>
                      {el.content}
                    </div>
                  )}
                  {el.type === 'text' && (
                    <div style={{ width: '100%', height: '100%', fontSize: el.fontSize, color: el.color, fontFamily: el.fontFamily, overflow: 'hidden', whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.6, pointerEvents: 'none' }}>
                      {el.content || <span style={{ color: '#aaa', fontStyle: 'italic', fontSize: Math.min(el.fontSize, 13) }}>Tap to edit…</span>}
                    </div>
                  )}

                  {/* Desktop corner resize handles (mouse only — touch uses pinch) */}
                  {isSelected && el.type !== 'placeholder' && ['nw','ne','se','sw'].map(corner => (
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
            {hasTool && (() => {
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
            {hasTool && (() => {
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
        {hasTool ? (
          <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 py-1.5">
            <div className="hide-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {isPhoto && (
                <>
                  <DockButton icon="frame" label="Frame" active={sheet === 'frame'} onClick={() => toggleSheet('frame')} />
                  <DockButton icon="filter" label="Filter" active={sheet === 'filter'} onClick={() => toggleSheet('filter')} />
                </>
              )}
              {selected.type === 'text' && (
                <DockButton icon="type" label="Edit text" onClick={() => openTextOverlay(selected.id)} />
              )}
              <DockButton icon="layers" label="Arrange" active={sheet === 'arrange'} onClick={() => toggleSheet('arrange')} />
              <DockButton icon="trash" label="Delete" tone="danger" onClick={deleteSelected} />
            </div>
            <button type="button" onClick={deselect} className="btn btn-sm btn-outline-dark ml-1 shrink-0">Done</button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-2xl items-center justify-around gap-1 px-2 py-1.5">
            <DockButton icon="images" label="Photos" primary onClick={open} disabled={uploading} />
            <DockButton icon="type" label="Text" onClick={addText} />
            <DockButton icon="smile" label="Stickers" active={sheet === 'stickers'} onClick={() => toggleSheet('stickers')} />
            <DockButton icon="layout" label="Layout" active={sheet === 'layouts'} onClick={() => toggleSheet('layouts')} />
            <DockButton icon="palette" label="Paper" active={sheet === 'bg'} onClick={() => toggleSheet('bg')} />
          </div>
        )}
      </nav>

      {/* ── Sheets ── */}
      {sheet === 'layouts' && (
        <Sheet title="Layouts" subtitle="Your photos move into the new slots. Empty slots become tap-to-add placeholders." onClose={closeSheets}>
          <div className="grid max-h-[55vh] grid-cols-4 gap-2 overflow-y-auto px-4 pb-2 sm:grid-cols-5">
            {LAYOUTS.map(l => (
              <button key={l.id} type="button" onClick={() => applyLayout(l)}
                className="flex flex-col items-center gap-2 rounded-2xl p-2 hover:bg-white/5 focus-visible:bg-white/5">
                <span className="rounded-[4px] shadow-md ring-1 ring-black/20"><LayoutPreview slots={l.slots} /></span>
                <span className="text-2xs leading-tight text-paper-300/80">{l.label}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {sheet === 'bg' && (
        <Sheet title="Paper" onClose={closeSheets}>
          <div className="flex flex-wrap justify-center gap-4 px-5 pb-3 pt-1">
            {BACKGROUNDS.map(bg => {
              const on = background === bg.color
              return (
                <button key={bg.color} type="button" onClick={() => { setBackground(bg.color); closeSheets() }}
                  aria-pressed={on} className="flex w-14 flex-col items-center gap-2">
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-full shadow-md transition ${on ? 'ring-2 ring-brass-400 ring-offset-2 ring-offset-night-800' : 'ring-1 ring-white/15'}`}
                    style={{ background: bg.color }}
                  >
                    {on && <Icon name="check" size={20} strokeWidth={2.5} className={bg.color === '#1e1e2e' ? 'text-white' : 'text-ink-900'} />}
                  </span>
                  <span className={`text-2xs ${on ? 'text-brass-200' : 'text-paper-300/70'}`}>{bg.label}</span>
                </button>
              )
            })}
          </div>
        </Sheet>
      )}

      {sheet === 'stickers' && (
        <Sheet title="Stickers" onClose={closeSheets}>
          <div className="grid max-h-[50vh] grid-cols-6 gap-1 overflow-y-auto px-3 pb-2 min-[420px]:grid-cols-8">
            {STICKERS.map((emoji, i) => (
              <button key={i} type="button" onClick={() => addEmoji(emoji)} aria-label={`Add ${emoji}`}
                className="flex h-12 items-center justify-center rounded-xl text-[28px] leading-none hover:bg-white/5 active:scale-90 motion-reduce:active:scale-100">
                {emoji}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {sheet === 'frame' && isPhoto && (
        <Sheet title="Frame" onClose={closeSheets}>
          <div className="grid max-h-[55vh] grid-cols-4 gap-x-2 gap-y-3 overflow-y-auto px-4 pb-2 pt-1 sm:grid-cols-6">
            {FRAMES.map(f => {
              const on = (selected.frame || 'none') === f
              return (
                <button key={f} type="button" onClick={() => updateEl(selected.id, { frame: f })} aria-pressed={on}
                  className={`flex flex-col items-center gap-2 rounded-2xl p-2 transition ${on ? 'bg-brass-400/15' : 'hover:bg-white/5'}`}>
                  <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-paper-100 p-2">
                    <img src={selected.imageUrl} alt="" className={`frame-${f}`} style={{ width: 40, height: 40, objectFit: 'cover', borderWidth: f === 'polaroid' ? '3px 3px 10px' : undefined }} />
                  </span>
                  <span className={`text-2xs ${on ? 'text-brass-200' : 'text-paper-300/75'}`}>{FRAME_LABELS[f] || f}</span>
                </button>
              )
            })}
          </div>
        </Sheet>
      )}

      {sheet === 'filter' && isPhoto && (
        <Sheet title="Filter" onClose={closeSheets}>
          <div className="hide-scrollbar flex gap-2 overflow-x-auto px-4 pb-3 pt-1">
            {FILTERS.map(f => {
              const on = (selected.filter || 'none') === f.id
              return (
                <button key={f.id} type="button" onClick={() => updateEl(selected.id, { filter: f.id })} aria-pressed={on}
                  className="flex shrink-0 flex-col items-center gap-2">
                  <span className={`block h-20 w-16 overflow-hidden rounded-xl ${on ? 'ring-2 ring-brass-400 ring-offset-2 ring-offset-night-800' : 'ring-1 ring-white/10'}`}>
                    <img src={selected.imageUrl} alt="" className={`h-full w-full object-cover filter-${f.id}`} />
                  </span>
                  <span className={`text-2xs ${on ? 'text-brass-200' : 'text-paper-300/75'}`}>{f.label}</span>
                </button>
              )
            })}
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
                background: background,
                color: textOverlayEl.color, fontFamily: textOverlayEl.fontFamily,
                fontSize: Math.min(Math.max(textOverlayEl.fontSize, 16), 30),
              }}
            />

            <div className="hide-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
              {FONTS.map(f => (
                <button key={f} type="button" aria-pressed={textOverlayEl.fontFamily === f}
                  onClick={() => updateEl(textOverlayEl.id, { fontFamily: f })}
                  className="chip text-sm" style={{ fontFamily: f }}>
                  {f}
                </button>
              ))}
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
