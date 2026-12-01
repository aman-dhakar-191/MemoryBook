import PageElement from './PageElement'
import { paperCss, isDarkPaper } from '../lib/look'
import { daysSealed, formatDay } from '../lib/days'

// One page of the book at full size. `interactive` lets hidden notes open
// (the book view); thumbnails, print and the slideshow leave it off.
// A page sealed until a later day shows only its seal until then.
export default function BookPage({ page, pageNumber, canvasW, canvasH, interactive = false }) {
  const wait = daysSealed(page)
  if (wait > 0) return <SealedPage page={page} pageNumber={pageNumber} canvasW={canvasW} canvasH={canvasH} days={wait} />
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
            <PageElement el={el} interactive={interactive} />
          </div>
        )
      })}
      <PageNumber page={page} n={pageNumber} />
    </div>
  )
}

function PageNumber({ page, n }) {
  return (
    <div style={{ position: 'absolute', bottom: 10, width: '100%', textAlign: 'center', fontSize: 10, color: isDarkPaper(page.background) ? 'rgba(255,255,255,.35)' : '#ccc', letterSpacing: '0.08em', pointerEvents: 'none' }}>
      {n}
    </div>
  )
}

// The page's contents stay out of the page entirely until the day comes.
// It's a surprise, not a lock: anyone who can edit the album can still open it.
export function SealedPage({ page, pageNumber, canvasW, canvasH, days }) {
  const dark = isDarkPaper(page.background)
  const ink = dark ? '#F3E9D8' : '#4A3B30'
  const ew = canvasW * 0.66, eh = ew * 0.68
  return (
    <div style={{ position: 'relative', width: canvasW, height: canvasH, overflow: 'hidden', background: paperCss(page.background), fontFamily: 'Inter, sans-serif', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: ink }}>
      <div style={{ position: 'relative', width: ew, height: eh, background: '#EFE3CC', borderRadius: 4, boxShadow: '0 8px 24px rgba(0,0,0,.22), 0 0 0 1px rgba(0,0,0,.06)', transform: 'rotate(-2deg)' }}>
        <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top right, transparent 49.5%, rgba(0,0,0,.08) 50%, transparent 50.5%), linear-gradient(to top left, transparent 49.5%, rgba(0,0,0,.08) 50%, transparent 50.5%)' }} />
        <span style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '58%', background: '#E6D6B8', clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }} />
        <span style={{ position: 'absolute', left: '50%', top: '58%', width: 58, height: 58, margin: '-29px 0 0 -29px', borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #D45A52, #8E2B27 70%)', boxShadow: '0 2px 4px rgba(0,0,0,.35), inset 0 0 0 5px rgba(0,0,0,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,230,220,.85)', fontFamily: '"Fraunces", serif', fontSize: 24, fontWeight: 700 }}>
          ♥
        </span>
      </div>
      <p style={{ marginTop: 34, fontFamily: '"Caveat", cursive', fontSize: 30, lineHeight: 1.1, textAlign: 'center', padding: '0 30px' }}>
        {page.sealNote || 'Not yet…'}
      </p>
      <p style={{ marginTop: 10, fontSize: 13, letterSpacing: '.06em', opacity: 0.75, textAlign: 'center' }}>
        Opens on {formatDay(page.sealedUntil)}
      </p>
      <p style={{ marginTop: 4, fontSize: 12, opacity: 0.55 }}>
        {days === 1 ? 'Tomorrow' : `In ${days} days`}
      </p>
      <PageNumber page={page} n={pageNumber} />
    </div>
  )
}
