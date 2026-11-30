import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../ui/Icon'
import BookPage from './BookPage'
import { PAGE_W, PAGE_H } from '../lib/layouts'
import { coverStyle } from '../lib/look'

// The whole album laid out one page per sheet. "Save PDF" draws each sheet to
// an image and builds the PDF in the browser, with every PDF page exactly the
// book's page size, so there's no paper size to pick and no white margin.
// "Print" still opens the browser's print dialog as a fallback.
// Pages print on A4, the paper size closest to the book's shape. Each page is
// scaled up to the largest size that fits whatever page the browser actually
// prints on (some phones use the paper picked in the print screen instead),
// so it fills the sheet rather than sitting small in the middle of it.
function buildPrintCss() {
  const fits = []
  for (let i = 0; i <= 200; i++) {
    const s = +(1 + i * 0.01).toFixed(2)
    // A pixel spare, so rounding never spills a page onto a blank next one.
    fits.push(`@media print and (min-width: ${Math.ceil(PAGE_W * s) + 1}px) and (min-height: ${Math.ceil(PAGE_H * s) + 1}px) { .print-root { --fit: ${s}; } }`)
  }
  return `
    @page { size: A4 portrait; margin: 0; }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; background: none !important; height: auto !important; min-height: 0 !important; }
      body.printing > *:not(.print-root) { display: none !important; }
      .print-root { --fit: 1; position: static !important; overflow: visible !important; background: none !important; }
      .print-chrome { display: none !important; }
      .print-list { display: block !important; padding: 0 !important; gap: 0 !important; }
      .print-sheet-wrap {
        width: calc(${PAGE_W}px * var(--fit)) !important;
        height: calc(${PAGE_H}px * var(--fit)) !important;
        margin: 0 auto !important;
        box-shadow: none !important;
        break-inside: avoid; page-break-inside: avoid;
        break-after: page; page-break-after: always;
      }
      .print-sheet-wrap:last-child { break-after: auto; page-break-after: auto; }
      .print-sheet { transform: scale(var(--fit)) !important; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    }
    ${fits.join('\n    ')}
  `
}
const printCss = buildPrintCss()

export default function PrintBook({ album, pages, onClose }) {
  const rootRef = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const [preview, setPreview] = useState(0.5)

  // Fit the on-screen preview to the width of the screen.
  useEffect(() => {
    const fit = () => setPreview(Math.min(1, (window.innerWidth - 32) / PAGE_W))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  // Wait for every photo, so none prints blank.
  useEffect(() => {
    let alive = true
    const t = setTimeout(async () => {
      const imgs = Array.from(rootRef.current?.querySelectorAll('img') || [])
      await Promise.all(imgs.map(img => (img.complete ? null : new Promise(r => { img.onload = img.onerror = r }))))
      if (alive) setLoaded(true)
    }, 50)
    document.body.classList.add('printing')
    return () => { alive = false; clearTimeout(t); document.body.classList.remove('printing') }
  }, [])

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const [making, setMaking] = useState(null) // { done, total } while the PDF is being made
  const [failed, setFailed] = useState(false)

  async function savePdf() {
    const nodes = Array.from(rootRef.current?.querySelectorAll('.print-sheet') || [])
    if (!nodes.length) return
    setFailed(false)
    setMaking({ done: 0, total: nodes.length })
    try {
      const [{ toJpeg, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')])
      const fontEmbedCSS = await getFontEmbedCSS(rootRef.current).catch(() => undefined)
      const ptW = PAGE_W * 0.75
      const ptH = PAGE_H * 0.75
      const pdf = new jsPDF({ unit: 'pt', format: [ptW, ptH], orientation: 'portrait', compress: true })
      for (let i = 0; i < nodes.length; i++) {
        const url = await toJpeg(nodes[i], {
          width: PAGE_W, height: PAGE_H, pixelRatio: 2.5, quality: 0.9, cacheBust: false, fontEmbedCSS,
          backgroundColor: '#ffffff', style: { transform: 'none', margin: '0' },
        })
        if (i > 0) pdf.addPage([ptW, ptH], 'portrait')
        pdf.addImage(url, 'JPEG', 0, 0, ptW, ptH, undefined, 'FAST')
        setMaking({ done: i + 1, total: nodes.length })
      }
      const name = (album.title || 'MemoryBook').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'MemoryBook'
      pdf.save(`${name}.pdf`)
    } catch (err) {
      console.error('PDF export failed', err)
      setFailed(true)
    } finally {
      setMaking(null)
    }
  }

  const sheets = [
    <div key="cover" className="leather relative" style={{ width: PAGE_W, height: PAGE_H, ...coverStyle(album) }}>
      {album.coverUrl ? (
        <>
          <img src={album.coverUrl} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-10 pb-12 pt-24">
            <h1 className="font-display text-[34px] font-semibold leading-tight text-white">{album.title}</h1>
          </div>
        </>
      ) : (
        <div className="absolute inset-8 flex flex-col items-center justify-center rounded-sm border border-brass-400/35 text-center">
          <span className="mb-5 h-px w-12 bg-brass-400/60" />
          <h1 className="foil px-6 font-display text-[36px] font-semibold leading-snug">{album.title}</h1>
          <span className="mt-5 h-px w-12 bg-brass-400/60" />
        </div>
      )}
    </div>,
    ...pages.map((p, i) => <BookPage key={p.id} page={p} pageNumber={i + 1} canvasW={PAGE_W} canvasH={PAGE_H} />),
  ]

  return createPortal(
    <div className="print-root fixed inset-0 z-[500] overflow-y-auto bg-night-950 text-paper-100">
      <style>{printCss}</style>

      <header className="print-chrome sticky top-0 z-10 flex items-center gap-2 border-b border-white/[.06] bg-night-900/95 px-2 pt-safe backdrop-blur-md">
        <div className="flex h-14 w-full items-center gap-2">
          <button type="button" onClick={onClose} className="icon-btn btn-ghost-dark" aria-label="Close">
            <Icon name="close" size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-semibold text-paper-50">Save as PDF</p>
            <p className="truncate text-xs text-paper-300/60" aria-live="polite">
              {making ? `Making page ${Math.min(making.done + 1, making.total)} of ${making.total}…`
                : loaded ? `Cover and ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}` : 'Loading photos…'}
            </p>
          </div>
          <button type="button" onClick={() => window.print()} disabled={!loaded || !!making} className="btn btn-sm btn-ghost-dark">
            Print
          </button>
          <button type="button" onClick={savePdf} disabled={!loaded || !!making} className="btn btn-sm btn-brass">
            <Icon name="download" size={17} />
            {making ? 'Saving…' : 'Save PDF'}
          </button>
        </div>
      </header>
      <p className="print-chrome px-4 pt-3 text-center text-xs text-paper-300/60">
        {failed
          ? 'The PDF couldn’t be made on this device. Use Print and choose “Save as PDF” instead.'
          : 'Save PDF makes a file with one book page per PDF page.'}
      </p>

      <div ref={rootRef} className="print-list flex flex-col items-center gap-4 px-4 py-4">
        {sheets.map((sheet, i) => (
          <div key={i} className="print-sheet-wrap overflow-hidden shadow-float" style={{ width: PAGE_W * preview, height: PAGE_H * preview }}>
            <div className="print-sheet" style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${preview})`, transformOrigin: 'top left' }}>
              {sheet}
            </div>
          </div>
        ))}
      </div>
    </div>,
    document.body,
  )
}
