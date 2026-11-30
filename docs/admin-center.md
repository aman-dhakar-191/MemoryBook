# Admin center

The Admin center is a page only admins can open, from the account menu on the
albums shelf. It has three parts:

- **Back up albums.** Saves the albums you pick as one zip.
- **Restore from a backup.** Adds the albums in such a zip to your shelf as new albums.
- **Clean up unused photos.** Lists the photos in Cloudinary that no album uses, old uploads included, and deletes the ones you pick.

## What a backup holds

`memorybook-export.json` holds every album and every page as they are saved:
positions, rotation, crops, text and fonts, stickers (repo stickers by their
id), layouts, frames, paper and cover look. For albums you own it also lists
who they were shared with; that list is for reference and is not restored.

`photos/` holds each photo an album shows, on a page, as photo paper or as the
cover, once, named by its SHA-256. The JSON maps each original address to its
file. Photos that were uploaded but are on no page are left out.

The photos are the files as Cloudinary stores them, byte for byte: what was
uploaded, after the app's own resize (since late November 2026 the app
shrinks photos over 2560 px or 4 MB before upload; older ones are as they
were uploaded, unless the upload preset changes them).

Right after it's made, the zip is read back and checked: every photo opened in
the browser, every file is there with the same SHA-256, and the album, page and
photo counts match. Problems are shown before you save it.

A restore uploads each photo again with the normal upload, so it is recorded
on the new album like any other upload, swaps every address, and creates the
pages. It never changes an album you already have. It doesn't need the old
photos to be in the cloud any more.

## Setup

### 1. Publish the database rules

`firestore.rules` has a new `admins` section. Paste the file into Firebase
console > Firestore Database > Rules and press Publish.

### 2. Make yourself an admin

1. Firebase console > Authentication > Users: copy the **User UID** of your Google account.
2. Firebase console > Firestore Database > Data > Start collection. Collection ID `admins`, document ID your UID, and any one field (for example `name`, string, `me`). Save.
3. Reload MemoryBook. **Admin center** is now in the account menu.

Back up and restore work from here on. Nobody can add or change admins from the
app; only the console can.

### 3. Cleanup only: deploy the server functions

Cloudinary lists and deletes photos only with the account's API secret, which
must never be in the app. So the cleanup runs in two Cloud Functions,
`cleanupScan` and `cleanupDelete`, in `functions/`. Both check the caller's
`admins` entry on the server.

Cloud Functions need the Blaze (pay as you go) plan. This use is a few calls a
month, well inside the free monthly allowance, but set a budget alert anyway.

1. Firebase console > Usage and billing: switch to Blaze and add a budget alert.
2. Cloudinary console > Settings > API Keys: note the API key and API secret.
3. On a computer (Google Cloud Shell in a browser works too), in this repo:

   ```
   npm install -g firebase-tools
   firebase login
   cd functions && npm install && cd ..
   firebase functions:secrets:set CLOUDINARY_API_KEY
   firebase functions:secrets:set CLOUDINARY_API_SECRET
   firebase deploy --only functions
   ```

   The deploy asks once for `CLOUDINARY_CLOUD_NAME`: the same value as
   `VITE_CLOUDINARY_CLOUD_NAME`.

## How the cleanup decides

- It lists every image in Cloudinary, page by page.
- It reads every album and every page in the database, with no rules in the way, and collects every photo address and stored photo id they use (page photos, photo paper, covers, album paper).
- A photo is offered only if no album uses it, it was uploaded more than a day ago, and it is in the `memorybook/` folder or at the top level with no folder (where uploads went before per-album folders). Photos in any other folder are never listed or deleted.
- Top-level photos aren't picked by default: if the Cloudinary account holds anything that isn't MemoryBook's, it is there.
- Before deleting, the server checks each picked photo again against the database at that moment, and keeps any that an album uses by then.
- Deleted photos are also taken off their album's "uploaded" list, so the editor's "not on any page" list stays right.
