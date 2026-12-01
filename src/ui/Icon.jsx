// Minimal line-icon set (24×24, 1.75 stroke) so the UI doesn't depend on emoji rendering.
const PATHS = {
  back: 'M15 18l-6-6 6-6',
  chevronLeft: 'M15 18l-6-6 6-6',
  chevronRight: 'M9 18l6-6-6-6',
  plus: 'M12 5v14M5 12h14',
  close: 'M18 6L6 18M6 6l12 12',
  check: 'M20 6L9 17l-5-5',
  image: 'M4 5h16v14H4zM4 15l4.5-4.5a1.5 1.5 0 012 0L16 16M14 13l1.5-1.5a1.5 1.5 0 012 0L20 14M15.5 8.5h.01',
  images: 'M7 3h13v13H7zM4 7v13h13M7 12l3-3 3 3 2-2 5 5M16 7.5h.01',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 002 2h8a2 2 0 002-2l1-12M9 7V4h6v3',
  pencil: 'M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z',
  type: 'M5 6V4h14v2M12 4v16M9 20h6',
  smile: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2M9 9.5h.01M15 9.5h.01',
  wand: 'M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5',
  layout: 'M4 4h16v16H4zM4 12h16M12 4v8',
  palette: 'M12 21a9 9 0 110-18c5 0 9 3.6 9 8 0 2.8-2.2 4-4 4h-2a2 2 0 00-1.4 3.4A1.5 1.5 0 0112 21zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01M17 11h.01',
  frame: 'M3 3h18v18H3zM7 7h10v10H7z',
  filter: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 3v18M12 8l6.5-3M12 13l8.5-2.5M12 18l6.5-1',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  bringFront: 'M8 8h12v12H8zM4 16V4h12',
  sendBack: 'M4 4h12v12H4zM8 20h12V8',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M19 12l-7 7-7-7',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  book: 'M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5zM12 6v13.5',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  minus: 'M5 12h14',
  rotate: 'M20 12a8 8 0 11-2.3-5.6M20 4v4h-4',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  share: 'M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M16 3.1a4 4 0 010 7.8M22 21v-1a6 6 0 00-4-5.6',
  link: 'M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9',
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 010 11H11',
  redo: 'M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 000 11H13',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  download: 'M12 3v12M7 10l5 5 5-5M4 19h16',
  file: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
  upload: 'M12 15V3M7 8l5-5 5 5M4 19h16',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 4h4v16H7zM13 4h4v16h-4z',
  crop: 'M6 2v14a2 2 0 002 2h14M2 6h14a2 2 0 012 2v14',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  hash: 'M5 9h14M5 15h14M10 3L8 21M16 3l-2 18',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z',
  tape: 'M4 9l12-5 4 7-12 5zM6.5 8l1.5 3M9.5 6.8l1.5 3M12.5 5.6l1.5 3',
  volume: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12',
  mute: 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6',
}

export default function Icon({ name, size = 20, strokeWidth = 1.75, className = '', ...rest }) {
  const d = PATHS[name]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      {d && <path d={d} />}
    </svg>
  )
}
