# MemoryBook

Photo albums that feel like a real scrapbook. Lay out photos, words, stickers, washi tape,
hidden notes, maps and music cards on paper pages, then flip through the album like a book.
Runs in the browser and installs on a phone like an app.

Live at <https://memory-book-198de.web.app> (albums are private to their owner and the people
they share with).

![The album shelf, a scrapbook page and the page editor](docs/images/hero.jpg)

<p align="center">
  <img src="docs/images/page-flip.gif" alt="Turning the pages of a sample album" width="280">
</p>

## Features

- **Book view** with paper-like page turns, a two-page spread on wide screens, jump to any page
- **Page editor**: drag, pinch, rotate, crop inside frames, undo and redo
- **Frames, filters, fonts and papers**: polaroid, film, doily, shaped frames, ten fonts, kraft and more
- **Stickers and layouts**, with extra packs, layouts and frames loaded from
  [memorybook-stickers](https://github.com/aman-dhakar-191/memorybook-stickers)
- **Auto-arrange** a batch of photos across new pages
- **Scrapbook extras**: hidden notes, pinned maps, music cards, washi tape, sealed pages with a countdown
- **On this day**, a **soundtrack**, a **slideshow** and **Save as PDF**
- **Google sign-in and sharing by email**: view, add pages or edit everything; optional view-by-link
- **Admin center**: back up and restore albums as a zip, clean up unused photos

![A two-page spread on a wide screen](docs/images/book-spread.jpg)

![Editor tools: stickers, layouts and more](docs/images/editor-tools.jpg)

The screenshots come from a local build running a sample album of drawn test pictures.

For the full picture (who it's for, every feature, architecture, data model, privacy and
roadmap) see **[PRODUCT.md](PRODUCT.md)**.

## Develop

```sh
npm install
npm run dev
```

Firebase and Cloudinary settings come from `VITE_*` environment variables, kept as repository
secrets (see [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

- Push to `main` deploys to Firebase Hosting; each pull request gets a preview address.
- [Turning on sign-in and private albums](docs/login-setup.md)
- [Admin center](docs/admin-center.md)
- [Sticker style guide](docs/sticker-style.md)
