// Temporary harness for checking music cards on a preview. Not shipped.
import React, { useRef } from 'react'
import ReactDOM from 'react-dom/client'
import '../index.css'
import BookPage from '../components/BookPage'
import PageEditor from '../pages/PageEditor'
import { PAGE_W, PAGE_H } from '../lib/layouts'
import HTMLFlipBook from 'react-pageflip'
import { SoundtrackPlayer } from '../components/Soundtrack'
import { openPage, useMusic } from '../lib/musicPlayer'

const SONG = 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Example.ogg'
const photo = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#f6a"/><stop offset="1" stop-color="#6af"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><circle cx="300" cy="80" r="40" fill="#ffd"/></svg>')
const m = (id, look, x, y, width, height, extra = {}) => ({ id, type: 'music', look, title: '', artist: 'Mohit Chauhan', words: '', coverUrl: '', art: 'sunset', song: null, x, y, width, height, rotation: 0, ...extra })
const pages = [
  { id: 'p1', background: '#fffdf8', elements: [
    m('v', 'vinyl', 20, 20, 280, 200, { title: 'Tum Se Hi' }),
    m('c', 'cassette', 170, 240, 262, 168, { words: 'our song ♥', art: 'ocean' }),
    m('n', 'note', 20, 420, 270, 152, { words: 'the song from our first drive', rotation: -2 }),
    m('s', 'sticker', 240, 585, 210, 56, { title: 'Tum Se Hi' }),
  ] },
  { id: 'p2', background: '#fffdf8', elements: [
    m('pl', 'player', 14, 20, 200, 260, { title: 'Tum Se Hi', art: 'rose' }),
    m('po', 'polaroid', 240, 30, 190, 220, { title: 'Tum Se Hi', rotation: 3, coverUrl: photo }),
    m('st', 'stream', 20, 310, 286, 142, { title: 'Tum Se Hi', art: 'night' }),
    m('r', 'radio', 170, 460, 270, 176, { title: 'Radio song', art: 'forest' }),
  ] },
  { id: 'p3', background: '#fffdf8', elements: [
    m('own', 'vinyl', 80, 200, 300, 214, { title: 'Its own song', art: 'night', song: { kind: 'link', url: SONG + '?card', title: 'Own song' } }),
  ] },
]
const album = { id: 'demo', title: 'Demo album', theme: { cover: 'leather', soundtrack: { kind: 'link', url: SONG, title: 'Album song' } } }

function State() {
  const s = useMusic()
  return <p id="musicstate" style={{ color: '#eee', fontSize: 12 }}>{JSON.stringify(s)}</p>
}

function Demo() {
  const mode = new URLSearchParams(location.search).get('m') || 'book'
  const k = 0.8
  const book = useRef(null)
  if (mode === 'editor') return <PageEditor album={album} page={{ ...pages[1], elements: [...pages[1].elements, { id: 'ph', type: 'photo', imageUrl: photo, frame: 'none', x: 30, y: 470, width: 120, height: 90, rotation: 0 }] }} pageNumber={2} onSave={() => {}} onCancel={() => {}} />
  const Pg = React.forwardRef(({ children }, ref) => <div ref={ref} style={{ background: '#fffdf8' }}>{children}</div>)
  const show = i => openPage(i >= 0 && i < pages.length ? pages[i].elements.map(e => ({ id: e.id, song: e.song })) : [])
  return (
    <div style={{ background: '#2a211b', minHeight: '100vh', padding: 12 }}>
      <SoundtrackPlayer album={album} />
      <State />
      <p id="flipinfo" style={{ color: '#eee' }}>page 0</p>
      <button type="button" style={{ color: '#fff', border: '1px solid #fff', padding: '4px 10px' }} onClick={() => book.current?.pageFlip()?.flipNext()}>Next page</button>
      <button type="button" style={{ color: '#fff', border: '1px solid #fff', padding: '4px 10px', marginLeft: 8 }} onClick={() => book.current?.pageFlip()?.flipPrev()}>Previous page</button>
      <HTMLFlipBook ref={book} width={PAGE_W * k} height={PAGE_H * k} size="fixed" usePortrait showCover={false}
        onInit={() => show(0)}
        onFlip={e => { document.getElementById('flipinfo').textContent = 'page ' + e.data; show(e.data) }}>
        {pages.map((pg, i) => <Pg key={i}><div style={{ transform: `scale(${k})`, transformOrigin: 'top left', width: PAGE_W, height: PAGE_H }}><BookPage page={pg} pageNumber={i + 1} canvasW={PAGE_W} canvasH={PAGE_H} interactive /></div></Pg>)}
      </HTMLFlipBook>
    </div>
  )
}
ReactDOM.createRoot(document.getElementById('root')).render(<Demo />)
