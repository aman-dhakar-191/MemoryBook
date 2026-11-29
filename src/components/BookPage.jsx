import PageElement from './PageElement'
import { paperCss, isDarkPaper } from '../lib/look'

export default function BookPage({ page, pageNumber, canvasW, canvasH }) {
  return (
    <div style={{ position: 'relative', width: canvasW, height: canvasH, overflow: 'hidden', background: paperCss(page.background), fontFamily: 'Inter, sans-serif' }}>
      {(page.elements || []).map(el => {
        if (el.type === 'placeholder') {
          return (
            <div key={el.id} style={{ position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height, transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined, border: '1.5px dashed #ddd', background: 'rgba(0,0,0,0.015)' }} />
          )
        }
        return (
          <div key={el.id} style={{ position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height, transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined, pointerEvents: 'none' }}>
            <PageElement el={el} />
          </div>
        )
      })}
      <div style={{ position: 'absolute', bottom: 10, width: '100%', textAlign: 'center', fontSize: 10, color: isDarkPaper(page.background) ? 'rgba(255,255,255,.35)' : '#ccc', letterSpacing: '0.08em', pointerEvents: 'none' }}>
        {pageNumber}
      </div>
    </div>
  )
}
