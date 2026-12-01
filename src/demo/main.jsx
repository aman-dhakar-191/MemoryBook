// Temporary harness for checking the new page pieces on a preview. Not shipped.
import React, { useState } from 'react'
import ReactDOM from 'react-dom/client'
import '../index.css'
import BookPage from '../components/BookPage'
import PageEditor from '../pages/PageEditor'
import { SoundtrackSheet, parseTrackLink } from '../components/Soundtrack'
import { PAGE_W, PAGE_H } from '../lib/layouts'
import HTMLFlipBook from 'react-pageflip'
import { SoundtrackPlayer } from '../components/Soundtrack'

const photo = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#f6a"/><stop offset="1" stop-color="#6af"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><circle cx="300" cy="80" r="40" fill="#ffd"/></svg>')
const page = {
  id: 'p1', background: '#fffdf8', date: '2025-12-01',
  elements: [
    { id: 'a', type: 'photo', imageUrl: photo, frame: 'polaroid', x: 40, y: 40, width: 220, height: 170, rotation: -3, tape: { look: 'rose', place: 'corners' } },
    { id: 'b', type: 'map', look: 'vintage', zoom: 5, center: { lat: 26.9, lng: 75.8 }, pins: [{ id: 'p', lat: 26.91, lng: 75.79, label: 'Jaipur' }, { id: 'q', lat: 25.18, lng: 75.83, label: 'Kota' }], x: 110, y: 250, width: 300, height: 220, rotation: 2, frame: 'polaroid', caption: 'Road trip', tape: { look: 'kraft', place: 'top' } },
    { id: 'c', type: 'note', style: 'envelope', color: '#F7C8C8', front: 'Open me', message: 'You were the best part of this trip ♥', x: 260, y: 60, width: 170, height: 120, rotation: 4 },
    { id: 'd', type: 'note', style: 'tag', color: '#CFE3D0', front: 'Psst', message: 'Remember the chai?', x: 30, y: 500, width: 150, height: 80, rotation: -6 },
    { id: 'e', type: 'note', style: 'folded', color: '#F6E08A', front: 'Secret', message: 'Hi', x: 290, y: 500, width: 140, height: 100, rotation: 3 },
  ],
}
const sealed = { ...page, id: 'p2', sealedUntil: '2027-02-14', sealNote: 'For our anniversary' }
const album = { id: 'demo', title: 'Demo album', theme: { cover: 'leather' } }

function Demo() {
  const mode = new URLSearchParams(location.search).get('m') || 'book'
  const [a, setA] = useState(album)
  if (mode === 'flip') {
    const Pg = React.forwardRef(({ children }, ref) => <div ref={ref} style={{ background: '#fffdf8' }}>{children}</div>)
    return (
      <div style={{ background: '#2a211b', minHeight: '100vh', padding: 16 }}>
        <SoundtrackPlayer album={{ id: 'demo', theme: { soundtrack: { kind: 'link', url: 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Example.ogg', title: 'Example' } } }} />
        <p id="flipinfo" style={{ color: '#eee' }}>page 0</p>
        <HTMLFlipBook width={PAGE_W * 0.8} height={PAGE_H * 0.8} size="fixed" usePortrait showCover={false} onFlip={e => { document.getElementById('flipinfo').textContent = 'page ' + e.data }}>
          {[page, sealed, page].map((pg, i) => <Pg key={i}><div style={{ transform: 'scale(.8)', transformOrigin: 'top left', width: PAGE_W, height: PAGE_H }}><BookPage page={pg} pageNumber={i + 1} canvasW={PAGE_W} canvasH={PAGE_H} interactive /></div></Pg>)}
        </HTMLFlipBook>
      </div>
    )
  }
  if (mode === 'editor') return <PageEditor album={a} page={page} pageNumber={1} onSave={() => {}} onCancel={() => {}} />
  return (
    <div style={{ background: '#2a211b', minHeight: '100vh', padding: 16, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      <div style={{ width: PAGE_W * 0.8, height: PAGE_H * 0.8 }}><div style={{ transform: 'scale(.8)', transformOrigin: 'top left' }}><BookPage page={page} pageNumber={1} canvasW={PAGE_W} canvasH={PAGE_H} interactive /></div></div>
      <div style={{ width: PAGE_W * 0.8, height: PAGE_H * 0.8 }}><div style={{ transform: 'scale(.8)', transformOrigin: 'top left' }}><BookPage page={sealed} pageNumber={2} canvasW={PAGE_W} canvasH={PAGE_H} /></div></div>
      <pre style={{ color: '#eee', fontSize: 11 }}>{JSON.stringify(['https://youtu.be/dQw4w9WgXcQ?si=x', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3', 'https://music.youtube.com/watch?v=abcDEF12345', 'https://open.spotify.com/track/1', 'https://example.com/a/My%20Song.mp3', 'http://x.com/a.mp3'].map(parseTrackLink), null, 1)}</pre>
      {mode === 'music' && <SoundtrackSheet album={a} onClose={() => {}} onAlbumUpdate={setA} />}
    </div>
  )
}
ReactDOM.createRoot(document.getElementById('root')).render(<Demo />)
