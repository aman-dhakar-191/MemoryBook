// Drawn stickers. Stored on a page as { type: 'sticker', sticker: <id>, text? }.
// Every sticker is plain SVG so it scales cleanly at any size.

import { isPackSticker, usePackSvg } from './stickerPacks'

const ink = '#3B2F2A'

function Tape({ base, pattern, id }) {
  return (
    <svg viewBox="0 0 200 48" width="100%" height="100%" preserveAspectRatio="none">
      <defs>
        {pattern === 'stripes' && (
          <pattern id={`p-${id}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="14" fill="rgba(255,255,255,.45)" />
          </pattern>
        )}
        {pattern === 'dots' && (
          <pattern id={`p-${id}`} width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="7" cy="7" r="2.6" fill="rgba(255,255,255,.6)" />
          </pattern>
        )}
        {pattern === 'grid' && (
          <pattern id={`p-${id}`} width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M12 0H0V12" fill="none" stroke="rgba(0,0,0,.12)" strokeWidth="1.4" />
          </pattern>
        )}
      </defs>
      <path d="M4 3 L10 0 L16 4 L22 1 L196 2 L200 8 L195 14 L200 21 L196 28 L200 35 L196 42 L200 48 L6 47 L0 41 L5 34 L0 27 L5 20 L0 13 Z"
        fill={base} opacity=".88" />
      {pattern && (
        <path d="M4 3 L10 0 L16 4 L22 1 L196 2 L200 8 L195 14 L200 21 L196 28 L200 35 L196 42 L200 48 L6 47 L0 41 L5 34 L0 27 L5 20 L0 13 Z"
          fill={`url(#p-${id})`} />
      )}
    </svg>
  )
}

function Label({ text, bg, color, font = 'Caveat', size = 40 }) {
  return (
    <svg viewBox="0 0 240 80" width="100%" height="100%">
      <path d="M14 8 H226 L238 40 L226 72 H14 L2 40 Z" fill={bg} />
      <path d="M20 15 H220 L229 40 L220 65 H20 L11 40 Z" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="2" strokeDasharray="5 5" />
      <text x="120" y="52" textAnchor="middle" fontFamily={font} fontSize={size} fontWeight="700" fill={color}>{text}</text>
    </svg>
  )
}

export const STICKER_DEFS = [
  { id: 'tape-pink', label: 'Pink tape', w: 170, h: 40, render: () => <Tape id="pink" base="#F4A6C0" pattern="stripes" /> },
  { id: 'tape-mint', label: 'Mint tape', w: 170, h: 40, render: () => <Tape id="mint" base="#9ED9C3" pattern="dots" /> },
  { id: 'tape-kraft', label: 'Kraft tape', w: 170, h: 40, render: () => <Tape id="kraft" base="#D2B48C" /> },
  { id: 'tape-grid', label: 'Grid tape', w: 170, h: 40, render: () => <Tape id="grid" base="#F6E7A8" pattern="grid" /> },
  { id: 'label-best', label: 'Best day ever', w: 210, h: 70, render: () => <Label text="Best day ever" bg="#E4826B" color="#fff" /> },
  { id: 'label-together', label: 'Together', w: 190, h: 64, render: () => <Label text="together" bg="#6F8FAF" color="#fff" font="Pacifico" size={30} /> },
  {
    id: 'stamp-date', label: 'Date stamp', w: 120, h: 120, editable: true,
    defaultText: () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase(),
    render: el => (
      <svg viewBox="0 0 120 120" width="100%" height="100%">
        <g transform="rotate(-12 60 60)" fill="none" stroke="#B23B3B" opacity=".85">
          <circle cx="60" cy="60" r="54" strokeWidth="4" />
          <circle cx="60" cy="60" r="46" strokeWidth="1.5" />
          <path d="M14 60 H106" strokeWidth="0" />
          <text x="60" y="44" textAnchor="middle" fontFamily="Special Elite, monospace" fontSize="13" fill="#B23B3B" stroke="none" letterSpacing="2">MEMORIES</text>
          <rect x="10" y="50" width="100" height="22" fill="#B23B3B" stroke="none" />
          <text x="60" y="66" textAnchor="middle" fontFamily="Special Elite, monospace" fontSize="12" fill="#fff" stroke="none">{el?.text || ''}</text>
          <text x="60" y="90" textAnchor="middle" fontFamily="Special Elite, monospace" fontSize="14" fill="#B23B3B" stroke="none">★ ★ ★</text>
        </g>
      </svg>
    ),
  },
  {
    id: 'banner', label: 'Banner', w: 240, h: 76,
    render: () => (
      <svg viewBox="0 0 260 80" width="100%" height="100%">
        <path d="M0 22 H36 V66 H0 L12 44 Z" fill="#A6402B" />
        <path d="M260 22 H224 V66 H260 L248 44 Z" fill="#A6402B" />
        <path d="M30 12 H230 V58 H30 Z" fill="#C8553D" />
        <path d="M30 58 L36 66 V58 Z M230 58 L224 66 V58 Z" fill="#6E2A1C" />
        <text x="130" y="45" textAnchor="middle" fontFamily="Playfair Display, serif" fontStyle="italic" fontSize="26" fill="#FFF4E0">Memories</text>
      </svg>
    ),
  },
  {
    id: 'bubble', label: 'Yay!', w: 130, h: 104,
    render: () => (
      <svg viewBox="0 0 130 104" width="100%" height="100%">
        <path d="M65 6 C100 6 124 24 124 46 C124 68 100 84 66 84 L40 100 L46 80 C22 75 6 62 6 46 C6 24 30 6 65 6 Z" fill="#fff" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <text x="65" y="58" textAnchor="middle" fontFamily="Caveat, cursive" fontWeight="700" fontSize="36" fill={ink}>Yay!</text>
      </svg>
    ),
  },
  {
    id: 'ticket', label: 'Ticket', w: 180, h: 84,
    render: () => (
      <svg viewBox="0 0 180 84" width="100%" height="100%">
        <path d="M6 4 H174 V30 A12 12 0 0 0 174 54 V80 H6 V54 A12 12 0 0 0 6 30 Z" fill="#F3C969" />
        <path d="M132 8 V76" stroke="#B88A2E" strokeWidth="2" strokeDasharray="4 4" />
        <text x="68" y="40" textAnchor="middle" fontFamily="Special Elite, monospace" fontSize="17" fill="#5A3F10">ADMIT</text>
        <text x="68" y="62" textAnchor="middle" fontFamily="Special Elite, monospace" fontSize="17" fill="#5A3F10">ONE</text>
        <text x="153" y="48" textAnchor="middle" fontFamily="Special Elite, monospace" fontSize="14" fill="#5A3F10" transform="rotate(-90 153 44)">No. 01</text>
      </svg>
    ),
  },
  {
    id: 'heart', label: 'Heart', w: 90, h: 84,
    render: () => (
      <svg viewBox="0 0 100 92" width="100%" height="100%">
        <path d="M50 86 C24 66 6 50 7 30 C8 15 19 7 31 8 C40 9 46 15 50 23 C54 14 61 8 71 8 C84 8 94 18 93 32 C92 52 74 67 50 86 Z" fill="none" stroke="#D2533A" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M46 80 C26 64 12 50 13 33" fill="none" stroke="#D2533A" strokeWidth="2" strokeLinecap="round" opacity=".5" />
      </svg>
    ),
  },
  {
    id: 'star', label: 'Star', w: 84, h: 84,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <path d="M50 6 L61 37 L94 38 L68 58 L78 91 L50 72 L22 91 L32 58 L6 38 L39 37 Z" fill="#F7D774" stroke="#C99A2E" strokeWidth="4" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sparkles', label: 'Sparkles', w: 90, h: 90,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%" fill="#D9B26A">
        <path d="M40 8 C43 30 48 35 70 38 C48 41 43 46 40 68 C37 46 32 41 10 38 C32 35 37 30 40 8 Z" />
        <path d="M76 52 C78 64 80 66 92 68 C80 70 78 72 76 84 C74 72 72 70 60 68 C72 66 74 64 76 52 Z" />
        <path d="M22 70 C23 78 25 79 32 80 C25 81 23 82 22 90 C21 82 19 81 12 80 C19 79 21 78 22 70 Z" />
      </svg>
    ),
  },
  {
    id: 'arrow', label: 'Arrow', w: 130, h: 70,
    render: () => (
      <svg viewBox="0 0 140 70" width="100%" height="100%" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 52 C30 20 62 14 82 32 C92 41 86 54 76 50 C66 46 72 26 96 22 C108 20 118 22 128 28" />
        <path d="M114 16 L129 28 L112 36" />
      </svg>
    ),
  },
  {
    id: 'scribble', label: 'Circle', w: 160, h: 110,
    render: () => (
      <svg viewBox="0 0 160 110" width="100%" height="100%" preserveAspectRatio="none" fill="none" stroke="#D2533A" strokeWidth="3.5" strokeLinecap="round">
        <path d="M96 10 C40 4 6 26 8 56 C10 88 56 104 98 100 C138 96 156 72 150 46 C144 20 110 6 70 10 C46 13 30 20 22 30" />
      </svg>
    ),
  },
  {
    id: 'flower', label: 'Flower', w: 90, h: 90,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        {[0, 72, 144, 216, 288].map(a => (
          <ellipse key={a} cx="50" cy="26" rx="15" ry="22" fill="#F4A6C0" stroke="#C8668A" strokeWidth="2.5" transform={`rotate(${a} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="12" fill="#F7D774" stroke="#C99A2E" strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    id: 'sun', label: 'Sun', w: 90, h: 90,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <g stroke="#E39B2D" strokeWidth="5" strokeLinecap="round">
          {[0, 45, 90, 135, 180, 225, 270, 315].map(a => (
            <path key={a} d="M50 6 V18" transform={`rotate(${a} 50 50)`} />
          ))}
        </g>
        <circle cx="50" cy="50" r="22" fill="#F7C548" stroke="#E39B2D" strokeWidth="4" />
        <path d="M42 54 C46 59 54 59 58 54" fill="none" stroke="#8A5A12" strokeWidth="3" strokeLinecap="round" />
        <circle cx="43" cy="46" r="2.5" fill="#8A5A12" /><circle cx="57" cy="46" r="2.5" fill="#8A5A12" />
      </svg>
    ),
  },
  {
    id: 'cloud', label: 'Cloud', w: 120, h: 76,
    render: () => (
      <svg viewBox="0 0 120 76" width="100%" height="100%">
        <path d="M28 66 C12 66 4 56 6 46 C8 36 18 31 27 33 C28 18 42 8 57 11 C68 13 75 21 77 29 C88 24 104 30 106 43 C116 45 118 58 110 64 C107 66 104 66 100 66 Z" fill="#fff" stroke="#8FB3D6" strokeWidth="3.5" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'clip', label: 'Paper clip', w: 40, h: 100,
    render: () => (
      <svg viewBox="0 0 40 100" width="100%" height="100%" fill="none" stroke="#8C949C" strokeWidth="4" strokeLinecap="round">
        <path d="M28 30 V78 C28 88 12 88 12 78 V18 C12 6 34 6 34 18 V70 C34 94 6 94 6 70 V32" />
      </svg>
    ),
  },
  // ── More drawn stickers ──
  { id: 'tape-lavender', label: 'Lavender tape', w: 170, h: 40, render: () => <Tape id="lav" base="#C9B6F2" pattern="stripes" /> },
  { id: 'tape-coral', label: 'Coral tape', w: 170, h: 40, render: () => <Tape id="coral" base="#F6A38E" pattern="dots" /> },
  { id: 'label-love', label: 'Love you', w: 190, h: 64, render: () => <Label text="love you" bg="#D9577A" color="#fff" font="Dancing Script" size={36} /> },
  { id: 'label-trip', label: 'Road trip', w: 200, h: 66, render: () => <Label text="ROAD TRIP" bg="#2F6F6A" color="#FFF4E0" font="Amatic SC" size={40} /> },
  { id: 'label-bday', label: 'Happy birthday', w: 230, h: 72, render: () => <Label text="Happy birthday" bg="#F2B84B" color="#5A3410" font="Pacifico" size={26} /> },
  {
    id: 'note', label: 'Sticky note', w: 150, h: 150, editable: true, defaultText: () => 'Note',
    render: el => (
      <svg viewBox="0 0 150 150" width="100%" height="100%">
        <path d="M8 10 H142 V122 L120 144 H8 Z" fill="#FCE883" />
        <path d="M142 122 L120 144 V122 Z" fill="#E2C95A" />
        <rect x="52" y="2" width="46" height="16" fill="rgba(255,255,255,.6)" transform="rotate(-4 75 10)" />
        <text x="75" y="84" textAnchor="middle" fontFamily="Caveat, cursive" fontWeight="700" fontSize="30" fill="#4A3B10">{el?.text || ''}</text>
      </svg>
    ),
  },
  {
    id: 'pin', label: 'Location pin', w: 70, h: 96,     render: () => (
      <svg viewBox="0 0 70 96" width="100%" height="100%">
        <path d="M35 92 C35 92 6 56 6 34 C6 17 19 5 35 5 C51 5 64 17 64 34 C64 56 35 92 35 92 Z" fill="#E4574A" stroke="#A8362C" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="35" cy="34" r="12" fill="#fff" />
      </svg>
    ),
  },
  {
    id: 'plane', label: 'Plane', w: 130, h: 80,
    render: () => (
      <svg viewBox="0 0 140 86" width="100%" height="100%" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 70 C24 74 40 66 52 56" stroke={ink} strokeWidth="2.5" strokeDasharray="5 6" />
        <path d="M58 52 L132 14 L104 70 L88 52 Z" fill="#fff" stroke={ink} strokeWidth="3" />
        <path d="M88 52 L132 14 L86 66 Z" fill="#DCE6F2" stroke={ink} strokeWidth="3" />
      </svg>
    ),
  },
  {
    id: 'camera', label: 'Camera', w: 110, h: 84,
    render: () => (
      <svg viewBox="0 0 110 84" width="100%" height="100%">
        <rect x="6" y="18" width="98" height="60" rx="10" fill="#E7DCCB" stroke={ink} strokeWidth="3" />
        <path d="M34 18 L42 6 H68 L76 18" fill="#E7DCCB" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <circle cx="55" cy="48" r="20" fill="#6F8FAF" stroke={ink} strokeWidth="3" />
        <circle cx="55" cy="48" r="9" fill="#2B3A4A" />
        <circle cx="50" cy="43" r="3" fill="#fff" opacity=".8" />
        <rect x="14" y="26" width="12" height="7" rx="2" fill="#E4574A" />
      </svg>
    ),
  },
  {
    id: 'balloons', label: 'Balloons', w: 100, h: 130,
    render: () => (
      <svg viewBox="0 0 100 130" width="100%" height="100%">
        <path d="M30 60 C34 84 46 100 50 126 M70 56 C66 82 54 100 50 126 M50 50 C50 80 50 100 50 126" fill="none" stroke={ink} strokeWidth="1.8" />
        <ellipse cx="30" cy="36" rx="20" ry="24" fill="#F28B82" />
        <ellipse cx="70" cy="34" rx="20" ry="24" fill="#8AB4F8" />
        <ellipse cx="50" cy="26" rx="20" ry="24" fill="#FDD663" />
        <path d="M44 14 C46 10 50 9 52 10" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7" />
      </svg>
    ),
  },
  {
    id: 'cake', label: 'Cake', w: 100, h: 104,
    render: () => (
      <svg viewBox="0 0 100 104" width="100%" height="100%" strokeLinejoin="round">
        <path d="M50 8 C46 14 46 18 50 20 C54 18 54 14 50 8 Z" fill="#F2A33A" />
        <rect x="47" y="20" width="6" height="18" rx="2" fill="#8AB4F8" />
        <path d="M12 52 C12 42 88 42 88 52 V94 H12 Z" fill="#F7D3DC" stroke={ink} strokeWidth="3" />
        <path d="M12 54 C20 62 28 54 36 62 C44 54 52 62 60 54 C68 62 76 54 88 60" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        <path d="M6 94 H94" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        <circle cx="30" cy="78" r="3" fill="#D9577A" /><circle cx="50" cy="82" r="3" fill="#D9577A" /><circle cx="70" cy="78" r="3" fill="#D9577A" />
      </svg>
    ),
  },
  {
    id: 'gift', label: 'Gift', w: 90, h: 96,
    render: () => (
      <svg viewBox="0 0 90 96" width="100%" height="100%" strokeLinejoin="round">
        <rect x="10" y="40" width="70" height="50" fill="#8FC9A8" stroke={ink} strokeWidth="3" />
        <rect x="5" y="28" width="80" height="16" fill="#A9D8BD" stroke={ink} strokeWidth="3" />
        <path d="M45 28 V90" stroke="#D9577A" strokeWidth="9" />
        <path d="M45 28 C30 8 14 16 24 26 C30 30 40 29 45 28 C50 29 60 30 66 26 C76 16 60 8 45 28 Z" fill="#F28BA8" stroke={ink} strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    id: 'moon', label: 'Moon', w: 84, h: 84,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <path d="M62 8 C38 12 22 34 26 58 C30 80 52 94 74 90 C80 89 86 86 90 82 C66 84 46 66 46 42 C46 28 52 16 62 8 Z" fill="#F7E3A1" stroke="#C9A24A" strokeWidth="4" strokeLinejoin="round" />
        <path d="M80 22 L82 28 L88 30 L82 32 L80 38 L78 32 L72 30 L78 28 Z" fill="#C9A24A" />
      </svg>
    ),
  },
  {
    id: 'rainbow', label: 'Rainbow', w: 130, h: 76,
    render: () => (
      <svg viewBox="0 0 130 76" width="100%" height="100%" fill="none" strokeLinecap="round">
        <path d="M14 70 A51 51 0 0 1 116 70" stroke="#F28B82" strokeWidth="10" />
        <path d="M26 70 A39 39 0 0 1 104 70" stroke="#FDD663" strokeWidth="10" />
        <path d="M38 70 A27 27 0 0 1 92 70" stroke="#81C995" strokeWidth="10" />
        <path d="M50 70 A15 15 0 0 1 80 70" stroke="#8AB4F8" strokeWidth="10" />
      </svg>
    ),
  },
  {
    id: 'butterfly', label: 'Butterfly', w: 100, h: 84,
    render: () => (
      <svg viewBox="0 0 100 84" width="100%" height="100%" strokeLinejoin="round">
        <path d="M50 40 C40 8 8 2 6 22 C4 38 26 44 48 44 Z" fill="#C9B6F2" stroke={ink} strokeWidth="2.5" />
        <path d="M50 40 C60 8 92 2 94 22 C96 38 74 44 52 44 Z" fill="#C9B6F2" stroke={ink} strokeWidth="2.5" />
        <path d="M48 46 C30 46 14 56 20 70 C26 80 42 70 48 52 Z" fill="#F4A6C0" stroke={ink} strokeWidth="2.5" />
        <path d="M52 46 C70 46 86 56 80 70 C74 80 58 70 52 52 Z" fill="#F4A6C0" stroke={ink} strokeWidth="2.5" />
        <path d="M50 30 V70" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        <path d="M50 30 C46 20 42 16 38 14 M50 30 C54 20 58 16 62 14" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'leaves', label: 'Leaves', w: 120, h: 70,
    render: () => (
      <svg viewBox="0 0 120 70" width="100%" height="100%" strokeLinejoin="round">
        <path d="M6 58 C40 54 80 40 114 12" fill="none" stroke="#5E8C5A" strokeWidth="3" strokeLinecap="round" />
        {[[28, 54, -30], [48, 48, 20], [64, 40, -40], [80, 32, 15], [96, 22, -45]].map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y - 10} rx="7" ry="13" fill={i % 2 ? '#9CCB8E' : '#7DB36E'} stroke="#4E7A4A" strokeWidth="1.5" transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </svg>
    ),
  },
  {
    id: 'coffee', label: 'Coffee', w: 90, h: 96,
    render: () => (
      <svg viewBox="0 0 90 96" width="100%" height="100%" strokeLinejoin="round" strokeLinecap="round">
        <path d="M30 6 C24 14 36 18 30 26 M46 6 C40 14 52 18 46 26" fill="none" stroke="#B7A38A" strokeWidth="3" />
        <path d="M12 36 H66 L60 84 C60 88 56 90 52 90 H26 C22 90 18 88 18 84 Z" fill="#F3EDE3" stroke={ink} strokeWidth="3" />
        <path d="M66 46 C82 44 84 66 64 68" fill="none" stroke={ink} strokeWidth="3" />
        <path d="M30 60 C30 54 39 52 39 58 C39 52 48 54 48 60 C48 66 39 72 39 72 C39 72 30 66 30 60 Z" fill="#D9577A" />
      </svg>
    ),
  },
  {
    id: 'crown', label: 'Crown', w: 100, h: 70,
    render: () => (
      <svg viewBox="0 0 100 70" width="100%" height="100%" strokeLinejoin="round">
        <path d="M8 60 L14 18 L32 38 L50 8 L68 38 L86 18 L92 60 Z" fill="#F7D774" stroke="#C99A2E" strokeWidth="3.5" />
        <circle cx="14" cy="16" r="5" fill="#F28B82" /><circle cx="50" cy="7" r="5" fill="#8AB4F8" /><circle cx="86" cy="16" r="5" fill="#F28B82" />
      </svg>
    ),
  },
  {
    id: 'music', label: 'Music', w: 90, h: 84,
    render: () => (
      <svg viewBox="0 0 90 84" width="100%" height="100%" fill={ink}>
        <path d="M30 14 L78 4 V58" fill="none" stroke={ink} strokeWidth="4" strokeLinejoin="round" />
        <path d="M30 14 V68" fill="none" stroke={ink} strokeWidth="4" />
        <ellipse cx="20" cy="68" rx="11" ry="8" transform="rotate(-20 20 68)" />
        <ellipse cx="68" cy="58" rx="11" ry="8" transform="rotate(-20 68 58)" />
      </svg>
    ),
  },
  {
    id: 'xoxo', label: 'xoxo', w: 130, h: 60,
    render: () => (
      <svg viewBox="0 0 130 60" width="100%" height="100%">
        <text x="65" y="44" textAnchor="middle" fontFamily="Pacifico, cursive" fontSize="36" fill="#D9577A">xoxo</text>
      </svg>
    ),
  },
  {
    id: 'hello', label: 'Hello', w: 140, h: 64,
    render: () => (
      <svg viewBox="0 0 140 64" width="100%" height="100%">
        <path d="M10 50 C40 58 100 58 130 46" fill="none" stroke="#F2B84B" strokeWidth="6" strokeLinecap="round" opacity=".7" />
        <text x="70" y="42" textAnchor="middle" fontFamily="Dancing Script, cursive" fontWeight="700" fontSize="38" fill={ink}>hello</text>
      </svg>
    ),
  },
  {
    id: 'corner-hearts', label: 'Tiny hearts', w: 110, h: 70,
    render: () => (
      <svg viewBox="0 0 110 70" width="100%" height="100%" fill="#E86A86">
        {[[18, 40, 1], [50, 22, 0.7], [76, 46, 1.2], [96, 16, 0.6]].map(([x, y, k], i) => (
          <path key={i} transform={`translate(${x} ${y}) scale(${k})`} d="M0 10 C-10 2 -14 -4 -10 -9 C-7 -13 -2 -12 0 -7 C2 -12 7 -13 10 -9 C14 -4 10 2 0 10 Z" />
        ))}
      </svg>
    ),
  },
  // ── Even more ──
  { id: 'tape-sky', label: 'Sky tape', w: 170, h: 40, render: () => <Tape id="sky" base="#A8D4F0" pattern="grid" /> },
  { id: 'tape-gold', label: 'Gold tape', w: 170, h: 40, render: () => <Tape id="gold" base="#E8C66A" pattern="stripes" /> },
  { id: 'tape-sage', label: 'Sage tape', w: 170, h: 40, render: () => <Tape id="sage" base="#B9CDA4" pattern="dots" /> },
  { id: 'label-us', label: 'Just us', w: 180, h: 62, render: () => <Label text="just us" bg="#B07AA1" color="#fff" font="Dancing Script" size={38} /> },
  { id: 'label-story', label: 'Our story', w: 200, h: 66, render: () => <Label text="Our story" bg="#3E5C76" color="#FFF4E0" font="Playfair Display" size={30} /> },
  { id: 'label-adventure', label: 'Adventure', w: 210, h: 68, render: () => <Label text="ADVENTURE" bg="#C8553D" color="#FFF4E0" font="Amatic SC" size={40} /> },
  { id: 'label-weekend', label: 'Weekend', w: 180, h: 62, render: () => <Label text="weekend" bg="#6F8FAF" color="#fff" size={42} /> },
  { id: 'label-thanks', label: 'Thank you', w: 200, h: 66, render: () => <Label text="thank you" bg="#7FAF8A" color="#fff" font="Pacifico" size={28} /> },
  { id: 'label-forever', label: 'Forever', w: 190, h: 64, render: () => <Label text="forever" bg="#E9C98B" color={ink} font="Dancing Script" size={38} /> },
  {
    id: 'photo-corner', label: 'Photo corner', w: 60, h: 60,
    render: () => (
      <svg viewBox="0 0 60 60" width="100%" height="100%">
        <path d="M2 2 H58 L2 58 Z" fill="#3B2F2A" opacity=".9" />
        <path d="M8 8 H44 L8 44 Z" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'envelope', label: 'Envelope', w: 120, h: 84,
    render: () => (
      <svg viewBox="0 0 120 84" width="100%" height="100%" strokeLinejoin="round">
        <rect x="6" y="8" width="108" height="70" rx="4" fill="#F3EDE3" stroke={ink} strokeWidth="3" />
        <path d="M6 12 L60 50 L114 12" fill="none" stroke={ink} strokeWidth="3" />
        <path d="M6 76 L46 40 M114 76 L74 40" fill="none" stroke={ink} strokeWidth="2" opacity=".5" />
        <path d="M60 58 C54 52 50 48 53 44 C55 41 59 42 60 45 C61 42 65 41 67 44 C70 48 66 52 60 58 Z" fill="#D9577A" />
      </svg>
    ),
  },
  {
    id: 'cat', label: 'Cat', w: 100, h: 92,
    render: () => (
      <svg viewBox="0 0 100 92" width="100%" height="100%" strokeLinejoin="round" strokeLinecap="round">
        <path d="M14 40 L16 6 L38 24 C46 21 54 21 62 24 L84 6 L86 40 C90 66 72 86 50 86 C28 86 10 66 14 40 Z" fill="#F2C48D" stroke={ink} strokeWidth="3" />
        <path d="M22 16 L24 30 L32 24 Z M78 16 L76 30 L68 24 Z" fill="#F4A6C0" />
        <circle cx="36" cy="50" r="5" fill={ink} /><circle cx="64" cy="50" r="5" fill={ink} />
        <circle cx="38" cy="48" r="1.6" fill="#fff" /><circle cx="66" cy="48" r="1.6" fill="#fff" />
        <path d="M46 60 L54 60 L50 65 Z" fill="#D9577A" />
        <path d="M50 65 C48 70 42 71 40 68 M50 65 C52 70 58 71 60 68" fill="none" stroke={ink} strokeWidth="2" />
        <path d="M8 56 L28 60 M8 66 L28 64 M92 56 L72 60 M92 66 L72 64" stroke={ink} strokeWidth="1.6" opacity=".7" />
        <circle cx="26" cy="64" r="5" fill="#F4A6C0" opacity=".6" /><circle cx="74" cy="64" r="5" fill="#F4A6C0" opacity=".6" />
      </svg>
    ),
  },
  {
    id: 'paws', label: 'Paw prints', w: 110, h: 80,
    render: () => (
      <svg viewBox="0 0 110 80" width="100%" height="100%" fill="#8B6B52">
        {[[28, 58, -20, 1], [76, 26, 15, 0.85]].map(([x, y, r, k], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${k})`}>
            <ellipse cx="0" cy="6" rx="12" ry="10" />
            <ellipse cx="-13" cy="-8" rx="5" ry="6.5" /><ellipse cx="-4" cy="-15" rx="5" ry="6.5" />
            <ellipse cx="6" cy="-15" rx="5" ry="6.5" /><ellipse cx="14" cy="-7" rx="5" ry="6.5" />
          </g>
        ))}
      </svg>
    ),
  },
  {
    id: 'bow', label: 'Bow', w: 110, h: 76,
    render: () => (
      <svg viewBox="0 0 110 76" width="100%" height="100%" strokeLinejoin="round">
        <path d="M50 30 C34 10 8 6 8 22 C8 38 32 42 50 38 Z" fill="#F28BA8" stroke={ink} strokeWidth="2.5" />
        <path d="M60 30 C76 10 102 6 102 22 C102 38 78 42 60 38 Z" fill="#F28BA8" stroke={ink} strokeWidth="2.5" />
        <path d="M50 38 L36 70 L46 66 L50 74 L55 40 Z M60 38 L74 70 L64 66 L60 74 L55 40 Z" fill="#E86A86" stroke={ink} strokeWidth="2.5" />
        <rect x="47" y="26" width="16" height="16" rx="5" fill="#E86A86" stroke={ink} strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    id: 'ice-cream', label: 'Ice cream', w: 76, h: 110,
    render: () => (
      <svg viewBox="0 0 76 110" width="100%" height="100%" strokeLinejoin="round">
        <path d="M14 46 L38 104 L62 46 Z" fill="#E3B576" stroke={ink} strokeWidth="3" />
        <path d="M22 54 L50 88 M34 50 L56 70 M54 54 L26 88 M42 50 L20 70" stroke="#B8854A" strokeWidth="2" />
        <path d="M10 46 C4 30 18 20 26 24 C26 10 50 8 52 24 C62 20 72 32 66 46 Z" fill="#F7C4D4" stroke={ink} strokeWidth="3" />
        <circle cx="38" cy="12" r="7" fill="#E4574A" stroke={ink} strokeWidth="2.5" />
        <path d="M24 34 L27 32 M40 30 L43 33 M52 36 L50 39 M32 40 L35 41" stroke="#8AB4F8" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cherries', label: 'Cherries', w: 84, h: 90,
    render: () => (
      <svg viewBox="0 0 84 90" width="100%" height="100%" strokeLinecap="round" strokeLinejoin="round">
        <path d="M26 62 C30 36 40 18 56 8 M58 58 C56 36 56 20 56 8" fill="none" stroke="#5E8C5A" strokeWidth="3" />
        <path d="M56 8 C64 4 76 8 78 16 C68 20 60 16 56 8 Z" fill="#7DB36E" stroke="#4E7A4A" strokeWidth="2" />
        <circle cx="24" cy="70" r="15" fill="#D2333F" stroke="#8E1E28" strokeWidth="2.5" />
        <circle cx="60" cy="66" r="15" fill="#D2333F" stroke="#8E1E28" strokeWidth="2.5" />
        <path d="M17 64 C19 61 22 60 24 60 M53 60 C55 57 58 56 60 56" fill="none" stroke="#fff" strokeWidth="3" opacity=".7" />
      </svg>
    ),
  },
  {
    id: 'mountains', label: 'Mountains', w: 140, h: 80,
    render: () => (
      <svg viewBox="0 0 140 80" width="100%" height="100%" strokeLinejoin="round">
        <circle cx="108" cy="20" r="10" fill="#F7C548" />
        <path d="M4 76 L46 18 L88 76 Z" fill="#7A9CB8" stroke={ink} strokeWidth="3" />
        <path d="M52 76 L90 30 L136 76 Z" fill="#5E7F99" stroke={ink} strokeWidth="3" />
        <path d="M36 32 L46 18 L56 32 L50 28 L46 34 L42 28 Z" fill="#fff" />
        <path d="M82 40 L90 30 L98 40 L94 37 L90 42 L86 37 Z" fill="#fff" />
      </svg>
    ),
  },
  {
    id: 'house', label: 'Home', w: 96, h: 92,
    render: () => (
      <svg viewBox="0 0 96 92" width="100%" height="100%" strokeLinejoin="round">
        <rect x="64" y="14" width="10" height="20" fill="#B8854A" stroke={ink} strokeWidth="2.5" />
        <path d="M6 44 L48 8 L90 44" fill="#C8553D" stroke={ink} strokeWidth="3" />
        <rect x="16" y="42" width="64" height="44" fill="#F3EDE3" stroke={ink} strokeWidth="3" />
        <rect x="40" y="58" width="16" height="28" fill="#8FC9A8" stroke={ink} strokeWidth="2.5" />
        <rect x="22" y="52" width="12" height="12" fill="#FDD663" stroke={ink} strokeWidth="2" />
        <rect x="62" y="52" width="12" height="12" fill="#FDD663" stroke={ink} strokeWidth="2" />
        <path d="M44 36 C40 32 38 29 40 27 C42 25 44 26 44 28 C44 26 46 25 48 27 C50 29 48 32 44 36 Z" fill="#D9577A" />
      </svg>
    ),
  },
  {
    id: 'palm', label: 'Palm tree', w: 100, h: 110,
    render: () => (
      <svg viewBox="0 0 100 110" width="100%" height="100%" strokeLinejoin="round" strokeLinecap="round">
        <path d="M6 104 C30 96 70 96 94 104" fill="none" stroke="#E3B576" strokeWidth="6" />
        <path d="M50 100 C52 76 50 54 46 34" fill="none" stroke="#8B6B52" strokeWidth="7" />
        <path d="M46 34 C30 20 12 22 6 34 C20 30 32 32 46 34 Z" fill="#7DB36E" stroke="#4E7A4A" strokeWidth="2" />
        <path d="M46 34 C60 18 82 18 92 30 C76 28 62 30 46 34 Z" fill="#9CCB8E" stroke="#4E7A4A" strokeWidth="2" />
        <path d="M46 34 C40 16 46 4 56 2 C52 14 50 24 46 34 Z" fill="#7DB36E" stroke="#4E7A4A" strokeWidth="2" />
        <path d="M46 34 C30 36 20 50 22 60 C30 48 38 40 46 34 Z" fill="#9CCB8E" stroke="#4E7A4A" strokeWidth="2" />
        <path d="M46 34 C62 38 72 50 70 60 C62 48 54 40 46 34 Z" fill="#7DB36E" stroke="#4E7A4A" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'film', label: 'Film strip', w: 160, h: 60,
    render: () => (
      <svg viewBox="0 0 160 60" width="100%" height="100%" preserveAspectRatio="none">
        <rect x="0" y="0" width="160" height="60" fill="#2B2522" />
        {Array.from({ length: 10 }, (_, i) => (
          <g key={i} fill="#F3EDE3">
            <rect x={6 + i * 16} y="4" width="8" height="6" rx="1" />
            <rect x={6 + i * 16} y="50" width="8" height="6" rx="1" />
          </g>
        ))}
        {[6, 58, 110].map(x => <rect key={x} x={x} y="15" width="44" height="30" fill="#6F8FAF" opacity=".75" />)}
      </svg>
    ),
  },
  {
    id: 'cheers', label: 'Cheers', w: 100, h: 100,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%" strokeLinejoin="round" strokeLinecap="round">
        <g transform="rotate(-14 34 56)">
          <path d="M20 20 H48 L44 48 C42 56 26 56 24 48 Z" fill="#F7E3A1" stroke={ink} strokeWidth="3" />
          <path d="M34 54 V86 M24 88 H44" stroke={ink} strokeWidth="3" />
        </g>
        <g transform="rotate(14 66 56)">
          <path d="M52 20 H80 L76 48 C74 56 58 56 56 48 Z" fill="#F7E3A1" stroke={ink} strokeWidth="3" />
          <path d="M66 54 V86 M56 88 H76" stroke={ink} strokeWidth="3" />
        </g>
        <path d="M50 4 V12 M40 8 L44 14 M60 8 L56 14" stroke="#D9B26A" strokeWidth="3" />
      </svg>
    ),
  },
  {
    id: 'rings', label: 'Rings', w: 110, h: 84,
    render: () => (
      <svg viewBox="0 0 110 84" width="100%" height="100%" fill="none">
        <circle cx="40" cy="50" r="26" stroke="#D9B26A" strokeWidth="7" />
        <circle cx="70" cy="50" r="26" stroke="#C99A2E" strokeWidth="7" />
        <path d="M40 18 L34 10 L40 4 L46 10 Z" fill="#DCE6F2" stroke="#8FB3D6" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'bunting', label: 'Bunting', w: 200, h: 70,
    render: () => (
      <svg viewBox="0 0 200 70" width="100%" height="100%" strokeLinejoin="round">
        <path d="M4 10 C60 30 140 30 196 10" fill="none" stroke={ink} strokeWidth="2.5" />
        {[['#F28B82', 22, 15], ['#FDD663', 58, 22], ['#81C995', 100, 24], ['#8AB4F8', 142, 22], ['#F4A6C0', 178, 15]].map(([c, x, y]) => (
          <path key={x} d={`M${x - 14} ${y} L${x + 14} ${y} L${x} ${y + 36} Z`} fill={c} stroke={ink} strokeWidth="2" />
        ))}
      </svg>
    ),
  },
  {
    id: 'sunflower', label: 'Sunflower', w: 96, h: 96,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse key={i} cx="50" cy="22" rx="9" ry="18" fill="#F7C548" stroke="#C99A2E" strokeWidth="2" transform={`rotate(${i * 30} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="17" fill="#7A4E2D" stroke="#4A2F1A" strokeWidth="2.5" />
        <circle cx="44" cy="46" r="2" fill="#4A2F1A" /><circle cx="54" cy="44" r="2" fill="#4A2F1A" />
        <circle cx="50" cy="54" r="2" fill="#4A2F1A" /><circle cx="58" cy="54" r="2" fill="#4A2F1A" /><circle cx="42" cy="55" r="2" fill="#4A2F1A" />
      </svg>
    ),
  },
  {
    id: 'snowflake', label: 'Snowflake', w: 84, h: 84,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" stroke="#8FB3D6" strokeWidth="4" strokeLinecap="round">
        {[0, 60, 120].map(a => (
          <g key={a} transform={`rotate(${a} 50 50)`}>
            <path d="M50 8 V92" />
            <path d="M40 16 L50 26 L60 16 M40 84 L50 74 L60 84" />
          </g>
        ))}
      </svg>
    ),
  },
  {
    id: 'firework', label: 'Firework', w: 96, h: 96,
    render: () => (
      <svg viewBox="0 0 100 100" width="100%" height="100%" strokeLinecap="round" strokeWidth="4" fill="none">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M50 30 V12" stroke={['#F28B82', '#FDD663', '#8AB4F8', '#F4A6C0'][i % 4]} transform={`rotate(${i * 30} 50 50)`} />
        ))}
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx="50" cy="6" r="2.5" fill="#D9B26A" stroke="none" transform={`rotate(${i * 30 + 15} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="4" fill="#D9B26A" stroke="none" />
      </svg>
    ),
  },
]

const STICKER_BY_ID = Object.fromEntries(STICKER_DEFS.map(s => [s.id, s]))

function PackSticker({ id }) {
  const svg = usePackSvg(id)
  if (!svg) return null
  return <span style={{ display: 'block', width: '100%', height: '100%' }} dangerouslySetInnerHTML={{ __html: svg }} />
}

export function Sticker({ el }) {
  if (isPackSticker(el.sticker)) return <PackSticker id={el.sticker} />
  const def = STICKER_BY_ID[el.sticker]
  if (!def) return null
  return def.render(el)
}

export function stickerDef(id) { return STICKER_BY_ID[id] }
