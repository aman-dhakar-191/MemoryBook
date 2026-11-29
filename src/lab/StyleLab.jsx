// TEMPORARY test page for the customisation pack. Removed before merge.
// Open with ?lab (gallery) or ?lab=editor&sel=<frame|filter|text> (editor, no saving).
import BookPage from '../components/BookPage'
import PageElement from '../components/PageElement'
import PageEditor, { LAYOUTS } from '../pages/PageEditor'
import { FRAMES, FILTERS, PLAIN_PAPERS, TEXTURE_PAPERS, GRADIENT_PAPERS, FONTS, HIGHLIGHTS } from '../lib/look'
import { STICKER_DEFS } from '../lib/stickers'

const svg = (a, b) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="#ffe2b8"/></linearGradient></defs><rect width="600" height="450" fill="url(#s)"/><circle cx="440" cy="130" r="60" fill="#ffd166"/><path d="M0 330 Q150 230 300 320 T600 300 V450 H0Z" fill="${b}"/><path d="M0 380 Q200 320 380 390 T600 370 V450 H0Z" fill="#2d6a4f"/><rect x="120" y="250" width="18" height="90" fill="#5b3a29"/><circle cx="129" cy="235" r="40" fill="#40916c"/></svg>`)
const PHOTOS = [svg('#7fb7e8', '#52b788'), svg('#f4a6c0', '#95d5b2'), svg('#9d8ce0', '#74c69d'), svg('#ffb347', '#40916c'), svg('#5fa8d3', '#b7e4c7')]

function placeLayout(layout) {
  let pi = 0
  return layout.slots.map((s, i) => s.kind === 'text'
    ? { id: `t${i}`, type: 'text', content: 'Our lovely day out', fontFamily: s.font, fontSize: s.size, align: s.align, x: s.x, y: s.y, width: s.w, height: s.h, rotation: s.r || 0 }
    : { id: `p${i}`, type: 'photo', imageUrl: PHOTOS[pi++ % PHOTOS.length], fit: 'cover', frame: s.frame || 'none', x: s.x, y: s.y, width: s.w, height: s.h, rotation: s.r || 0 })
}

function Mini({ page, k = 0.32 }) {
  return (
    <div style={{ width: 460 * k, height: 640 * k, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,.25)' }}>
      <div style={{ transform: `scale(${k})`, transformOrigin: 'top left' }}><BookPage page={page} pageNumber={1} canvasW={460} canvasH={640} /></div>
    </div>
  )
}

const H = ({ children }) => <h2 style={{ font: '600 18px Inter', margin: '28px 0 10px' }}>{children}</h2>

export default function StyleLab() {
  const q = new URLSearchParams(window.location.search)
  if (q.get('lab') === 'editor') {
    const sel = q.get('sel')
    const els = [
      { id: 'ph', type: 'photo', imageUrl: PHOTOS[0], frame: 'tape', filter: 'golden', x: 60, y: 60, width: 320, height: 240, rotation: -3 },
      { id: 'tx', type: 'text', content: 'Summer 2026', fontFamily: 'Caveat', fontSize: 40, align: 'center', highlight: '#FDE68A', x: 60, y: 340, width: 340, height: 80, rotation: 0 },
      { id: 'st', type: 'sticker', sticker: 'stamp-date', text: '29 NOV 2026', x: 300, y: 430, width: 120, height: 120, rotation: 0 },
    ]
    const PE = PageEditor
    return <PE album={{ id: 'lab', title: 'Lab' }} page={{ id: 'lab', elements: els, background: q.get('bg') || 'paper:dots' }} pageNumber={1}
      onSave={() => {}} onCancel={() => {}} labSelectId={sel === 'text' ? 'tx' : sel ? 'ph' : null} />
  }
  return (
    <div style={{ background: '#efe7da', minHeight: '100vh', padding: 16, color: '#222' }}>
      <H>Frames</H>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22 }}>
        {FRAMES.map(f => (
          <div key={f.id} style={{ textAlign: 'center', fontSize: 11 }}>
            <div style={{ position: 'relative', width: 120, height: 92 }}>
              <PageElement el={{ type: 'photo', imageUrl: PHOTOS[1], frame: f.id, fit: 'cover', width: 120, height: 92 }} />
            </div>{f.label}
          </div>
        ))}
      </div>
      <H>Filters</H>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {FILTERS.map(f => (
          <div key={f.id} style={{ textAlign: 'center', fontSize: 11 }}>
            <div style={{ position: 'relative', width: 96, height: 72 }}><PageElement el={{ type: 'photo', imageUrl: PHOTOS[0], filter: f.id, fit: 'cover', width: 96, height: 72 }} /></div>{f.label}
          </div>
        ))}
        <div style={{ textAlign: 'center', fontSize: 11 }}>
          <div style={{ position: 'relative', width: 96, height: 72 }}><PageElement el={{ type: 'photo', imageUrl: PHOTOS[0], filter: 'noir', filterAmount: 40, adjust: { warmth: 40 }, fit: 'cover', width: 96, height: 72 }} /></div>Noir 40% warm
        </div>
      </div>
      <H>Papers</H>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {[...PLAIN_PAPERS, ...TEXTURE_PAPERS, ...GRADIENT_PAPERS, { id: 'img:' + PHOTOS[2], label: 'Photo' }].map(p => (
          <div key={p.id} style={{ textAlign: 'center', fontSize: 11 }}><Mini page={{ background: p.id, elements: [] }} k={0.18} />{p.label}</div>
        ))}
      </div>
      <H>Stickers</H>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', background: '#fffdf8', padding: 10 }}>
        {STICKER_DEFS.map(d => (
          <div key={d.id} style={{ position: 'relative', width: d.w * 0.7, height: d.h * 0.7 }}>
            <PageElement el={{ type: 'sticker', sticker: d.id, text: d.defaultText?.(), width: d.w, height: d.h }} />
          </div>
        ))}
      </div>
      <H>Fonts and highlight</H>
      <div style={{ background: '#fffdf8', padding: 10 }}>
        {FONTS.map((f, i) => (
          <div key={f.id} style={{ position: 'relative', height: 44 }}>
            <PageElement el={{ type: 'text', content: `${f.label}: Our lovely day out`, fontFamily: f.id, fontSize: 24, highlight: HIGHLIGHTS[i % HIGHLIGHTS.length] || undefined, width: 600, height: 44 }} />
          </div>
        ))}
      </div>
      <H>Layouts</H>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {LAYOUTS.slice(-6).map(l => (
          <div key={l.id} style={{ textAlign: 'center', fontSize: 11 }}><Mini page={{ background: 'paper:linen', elements: placeLayout(l) }} />{l.label}</div>
        ))}
      </div>
    </div>
  )
}
