// Reads the date a photo was taken and where, from the EXIF block of a JPEG.
// Phones write both; apps that re-save a photo often drop them, so every
// field may be missing.

const HEAD = 256 * 1024 // EXIF sits at the start of the file

// source: a File/Blob, or a URL of the stored photo.
// Returns { taken: 'YYYY-MM-DDTHH:MM:SS' | null, lat, lng } or null.
export async function readExif(source) {
  try {
    let buf
    if (typeof source === 'string') {
      const res = await fetch(source)
      if (!res.ok) return null
      buf = await (await res.blob()).slice(0, HEAD).arrayBuffer()
    } else {
      buf = await source.slice(0, HEAD).arrayBuffer()
    }
    return parseJpeg(new DataView(buf))
  } catch {
    return null
  }
}

function parseJpeg(v) {
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null
  let off = 2
  while (off + 4 <= v.byteLength) {
    const marker = v.getUint16(off)
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null
    const len = v.getUint16(off + 2)
    if (marker === 0xffe1 && off + 10 <= v.byteLength && v.getUint32(off + 4) === 0x45786966) {
      return parseTiff(v, off + 10)
    }
    off += 2 + len
  }
  return null
}

function parseTiff(v, t) {
  const le = v.getUint16(t) === 0x4949
  const u16 = o => v.getUint16(o, le)
  const u32 = o => v.getUint32(o, le)
  const SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }

  function ifd(start) {
    const tags = {}
    if (start <= 0 || t + start + 2 > v.byteLength) return tags
    const n = u16(t + start)
    for (let i = 0; i < n; i++) {
      const e = t + start + 2 + i * 12
      if (e + 12 > v.byteLength) break
      const type = u16(e + 2), count = u32(e + 4)
      const size = (SIZES[type] || 1) * count
      tags[u16(e)] = { type, count, at: size <= 4 ? e + 8 : t + u32(e + 8) }
    }
    return tags
  }
  const ascii = tag => {
    if (!tag || tag.at + tag.count > v.byteLength) return null
    let s = ''
    for (let i = 0; i < tag.count; i++) {
      const c = v.getUint8(tag.at + i)
      if (!c) break
      s += String.fromCharCode(c)
    }
    return s
  }
  const rationals = tag => {
    if (!tag || tag.type !== 5 || tag.at + tag.count * 8 > v.byteLength) return null
    const out = []
    for (let i = 0; i < tag.count; i++) {
      const den = u32(tag.at + i * 8 + 4)
      out.push(den ? u32(tag.at + i * 8) / den : 0)
    }
    return out
  }

  const ifd0 = ifd(u32(t + 4))
  const exifIfd = ifd0[0x8769] ? ifd(u32(ifd0[0x8769].at)) : {}
  const gps = ifd0[0x8825] ? ifd(u32(ifd0[0x8825].at)) : {}

  const raw = ascii(exifIfd[0x9003]) || ascii(exifIfd[0x9004]) || ascii(ifd0[0x0132])
  const m = raw && raw.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/)
  const taken = m && m[1] !== '0000' ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}` : null

  let lat = null, lng = null
  const la = rationals(gps[2]), lo = rationals(gps[4])
  if (la?.length === 3 && lo?.length === 3) {
    lat = (la[0] + la[1] / 60 + la[2] / 3600) * (ascii(gps[1]) === 'S' ? -1 : 1)
    lng = (lo[0] + lo[1] / 60 + lo[2] / 3600) * (ascii(gps[3]) === 'W' ? -1 : 1)
    if (!lat && !lng) lat = lng = null
  }
  if (!taken && lat == null) return null
  return { taken, lat, lng }
}

// "12 May 2024"
export function formatTaken(taken) {
  const d = new Date(taken)
  if (isNaN(d)) return null
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
}

// Town and region for a spot, e.g. "Kota, Rajasthan". Uses BigDataCloud's free
// lookup, which is made for calling straight from a web page.
export async function placeName(lat, lng) {
  try {
    const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&localityLanguage=en`)
    if (!res.ok) return null
    const d = await res.json()
    const town = d.city || d.locality
    const parts = [town, d.principalSubdivision !== town ? d.principalSubdivision : null].filter(Boolean)
    return parts.length ? parts.join(', ') : d.countryName || null
  } catch {
    return null
  }
}
