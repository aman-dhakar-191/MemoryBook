# MemoryBook: product overview

![MemoryBook on a phone: the album shelf, a scrapbook page and the page editor](docs/images/hero.jpg)

MemoryBook is a web app for making photo albums that look and feel like a real scrapbook. You
lay photos, words, stickers, washi tape, hidden notes, maps and music cards onto paper pages,
and the album opens as a book whose pages turn like paper. It runs in the browser and installs
on a phone's home screen like an app.

It is a personal project, live at <https://memory-book-198de.web.app>. Albums are private:
only the owner and the people they share an album with can open it.

> The pictures in this document are real screenshots of the app, taken from a local build that
> runs a sample album (drawn test pictures, no real photos or people).

## Who it's for

- **The person making the album**: someone who wants to keep a trip, a year or a relationship
  as a keepsake, and enjoys arranging pages by hand rather than getting an automatic grid.
- **The people it's shared with**: family and friends who look through it, add pages of their
  own, or help edit, on a phone more often than a computer.

## What you can do

### Albums and the book

- **Shelf of albums**: your albums and the ones shared with you, each with its own cover
  (a photo, or a cover colour and material such as linen, leather, velvet or marble).
- **Book view**: one page at a time on a phone, a two-page spread on a wide screen. Pages turn
  with a paper-like curl, by swipe, by the arrows or by keyboard. Tap the page number to jump
  to any page. The page you're on is kept in the address, so a reload or a shared link opens
  the same page.
- **Slideshow**: the pages turn by themselves, full screen, with music from your device if you
  like (it's played locally and never uploaded).
- **Save as PDF**: the whole album, one book page per PDF page at the book's exact size, built
  in the browser. Print is there as a fallback.
- **On this day**: once a day the shelf brings back a page from this date in an earlier year.
- **Soundtrack**: an album can have a song (an uploaded file, a direct link or a YouTube video)
  that plays quietly while the book is open, starting at the first tap.
- **Sealed pages**: a page can stay sealed until a chosen day. Until then it shows an envelope
  with a countdown. It's a surprise, not a lock: editors can still open it in the editor.

![A two-page spread in the book view on a wide screen](docs/images/book-spread.jpg)

### The page editor

- **Photos**: add from the device, drag, pinch to resize, twist to rotate, and slide or zoom a
  photo inside its frame. Photos over 2560 px or 4 MB are shrunk before upload, and the same
  photo is never uploaded twice to one album.
- **Frames and filters**: polaroid, film, stitched, doily, torn paper, stamp, gold, neon and
  shaped frames (circle, heart, arch, star and more), plus filters such as sepia, golden, noir
  and faded.
- **Text** in ten fonts (handwritten, script, typewriter, elegant serif and others), with
  colour, size, bold and a highlighter.
- **Stickers**: a built-in drawn set, emoji, sticker words, and extra packs loaded from the
  [memorybook-stickers](https://github.com/aman-dhakar-191/memorybook-stickers) repo.
- **Layouts**: ready layouts grouped by how many photos they hold. Photos move into the new
  slots and empty slots become tap-to-add placeholders. **Auto-arrange** lays a batch of photos
  across new pages.
- **Paper**: plain colours, gradients, kraft and other papers, or a photo as the page.
- **Scrapbook extras** (under *More*): hidden notes (an envelope, folded note or gift tag that
  opens to a message in the book), hand-drawn style maps with pins on OpenStreetMap tiles,
  music cards in eight looks (vinyl, cassette, player, radio and more) that play a song,
  washi tape on photos, *Hand-placed* (a slight random tilt for everything) and *Straighten*.
- **Page date and seal**: set the day a page is about (for *On this day*) and an optional
  sealed-until day.
- **Undo and redo**, and the editor asks before you leave with unsaved changes.
- **Pages sheet**: see every page at once to move, copy or delete pages.

![Editor sheets: stickers, layouts grouped by photo count, and the More tools](docs/images/editor-tools.jpg)

![Scrapbook extras on a page: a hidden note, a vinyl music card, washi tape; and a page with shaped frames](docs/images/scrapbook-extras.jpg)

### Sharing

- **Sign in with Google.** Albums belong to the account that made them.
- **Share by email**: add a person's Google email with a role. Only a Google account with that
  email can open the album, after signing in.
  - *Can view*: looks through the album.
  - *Can add pages*: adds pages and edits only their own.
  - *Can edit everything*: adds and edits every page.
- **Anyone with the link** (off by default): lets anyone view without signing in.
- People can leave an album that was shared with them.

![Share sheet and the album menu](docs/images/sharing.jpg)

### Admin center (admins only)

Opened from the account menu, for accounts listed in the `admins` collection. See
[docs/admin-center.md](docs/admin-center.md).

- **Back up albums** to one zip: every album and page with all its settings, plus each photo
  file once, named by its SHA-256. The zip is read back and checked before you save it.
- **Restore from a backup** as new albums, re-uploading the photos.
- **Clean up unused photos**, old uploads included. You pick photos in the app; the delete
  itself runs in a GitHub Actions job.

## How it works

```
Browser (React app, installable PWA)
 ├─ Firebase Authentication   Google sign-in
 ├─ Cloud Firestore           albums, pages (each page = a list of elements), sharing, admins
 ├─ Cloudinary                photo and audio files (unsigned upload preset)
 ├─ raw.githubusercontent.com sticker packs, layouts and frames from memorybook-stickers
 ├─ OpenStreetMap tiles       map elements
 └─ Firebase Hosting          serves the built site; GitHub Actions deploys on push to main
```

- **Data model.** `albums/{id}` holds the title, owner, cover, theme (cover colour, material,
  default paper, soundtrack), link-view switch and shared emails. `albums/{id}/pages/{id}` holds
  the page's order, paper, date, seal and its `elements`: each one a photo, text, sticker, emoji,
  note, map or music card with its position, size, rotation and settings. Sharing lives in
  `access` (by email) and `members` subcollections.
- **Security.** [`firestore.rules`](firestore.rules) decides who can read and write: the owner,
  people shared by email with a role, anyone when link view is on (read only), and admins.
  [`tests/firestore-rules.test.mjs`](tests/firestore-rules.test.mjs) tests the rules against the
  emulator.
- **Pages** are drawn on a fixed 460 × 640 canvas and scaled to the screen, so the book view,
  the editor, the slideshow and the PDF all look the same.
- **Content from a repo.** Sticker packs, layouts and frames are JSON manifests and SVG files in
  the public `memorybook-stickers` repo, so adding one needs no site build. Every SVG is cleaned
  against an allowlist before it's drawn, manifests are cached for 10 minutes, and the last good
  copy is used offline.
- **Install and updates.** A web manifest and service worker let it install on a phone's home
  screen, and the app shows a small notice to reload when a newer release is out.

## Tech stack

| Part | Choice |
| --- | --- |
| UI | React 18, Vite 5, Tailwind CSS 3 |
| Page turning | react-pageflip |
| Drag, resize | react-rnd plus the app's own pinch and rotate gestures |
| Uploads | react-dropzone, Cloudinary |
| Backend | Firebase Authentication, Cloud Firestore, Firebase Hosting |
| PDF and images | jsPDF, html-to-image |
| Backup zip | fflate |
| CI | GitHub Actions: deploy on `main`, preview channel per pull request, photo cleanup job |

## Setup, build and deploy

```sh
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

The app reads its Firebase and Cloudinary settings from `VITE_*` environment variables (see
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) for the list). They are kept as
repository secrets and never committed.

- **Deploy**: every push to `main` builds and deploys to Firebase Hosting.
- **Preview**: every pull request from this repo gets its own preview address.
- **Turning on sign-in and private albums**: [docs/login-setup.md](docs/login-setup.md).
- **Admin center setup**: [docs/admin-center.md](docs/admin-center.md).
- **Sticker style guide** for new stickers: [docs/sticker-style.md](docs/sticker-style.md).

## Privacy and permissions

- Albums are private unless the owner turns on link viewing or shares by email.
- Photos are stored in the owner's Cloudinary account. The upload preset is unsigned, so the
  login setup guide explains how to cap what it accepts (formats, size, no overwrite).
- Phones often strip a photo's date and place when it's uploaded from the gallery, so date and
  place captions only show when the file still has them. Place names come from a free reverse
  lookup (BigDataCloud) using the photo's own coordinates.
- Slideshow music picked from the device stays on the device.
- The cleanup job's logs show counts only, never a photo's address, because the repo is public.

## Known limits

- Photo dates and places depend on the photo file; many phone uploads have neither.
- The Cloudinary upload preset is unsigned (no server), so it can only be limited, not locked.
- Built-in stickers, layouts and frames still ship in the code; only the extras come from the
  stickers repo.
- Photos that were uploaded but used on no page are only removed through the Admin center
  cleanup.

## Roadmap

- Move photo storage from Cloudinary to Firebase Storage (a migration plan exists; not started).
- More sticker packs, layouts and frames through the stickers repo.
