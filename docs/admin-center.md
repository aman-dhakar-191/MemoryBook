# Admin center

The Admin center is a page only admins can open, from the account menu on the
albums shelf. It has three parts:

- **Back up albums.** Saves the albums you pick as one zip.
- **Restore from a backup.** Adds the albums in such a zip to your shelf as new albums.
- **Clean up unused photos.** Shows the photos no album uses, old uploads included, and saves the ones you pick for deletion. The delete runs in a GitHub Actions job.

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

### 3. Cleanup only: add three GitHub secrets

Cloudinary deletes photos only with the account's API secret, which must never
be in the app. So the delete runs in the GitHub Actions workflow
**Clean up photos** (`.github/workflows/cleanup-photos.yml`). It's free and
needs no Firebase plan change. Only people who can write to the repo can run it.

In GitHub: the repo > Settings > Secrets and variables > Actions > New repository secret.

| Secret | Where to get it |
|---|---|
| `CLOUDINARY_API_KEY` | Cloudinary console > Settings > API Keys: the API key |
| `CLOUDINARY_API_SECRET` | Same page: the API secret (press the eye to show it) |
| `FIREBASE_ADMIN_SERVICE_ACCOUNT` | Firebase console > Project settings > Service accounts > Generate new private key. Paste the whole downloaded file. Then delete the file from your computer. |

The cloud name and project id come from the existing `VITE_CLOUDINARY_CLOUD_NAME`
and `VITE_FIREBASE_PROJECT_ID` secrets. If `FIREBASE_ADMIN_SERVICE_ACCOUNT`
isn't set, the job tries the hosting deploy key (`FIREBASE_SERVICE_ACCOUNT`),
which usually can't read the database; the job says so if it can't.

Never put any of these in a `VITE_` secret: those end up in the public site.

## Using the cleanup

1. **Once, and whenever you want to refresh:** GitHub > Actions > Clean up photos > Run workflow, with `refresh-list`. It lists everything in Cloudinary and puts the unused photos the app can't see by itself (older uploads, photos of albums deleted before this existed) on the app's list. It deletes nothing.
2. **In MemoryBook:** Admin center > Clean up unused photos. Pick photos and press **Save for deletion**.
3. **Delete:** run Clean up photos again with `delete-picked` and type `DELETE` in the confirm box.

Between refreshes the app keeps its list itself:

- photos uploaded to an album and on no page come from the album's own upload list;
- deleting an album puts its photos on the list first (when the owner deletes it);
- using a photo from the list in the editor takes it off.

The editor's Photos list also shows admins the photos in no album, so they can be used again rather than deleted.

## How the cleanup decides

- A photo counts as used if any album or page refers to it (page photos, photo paper, covers, album paper), by address or by stored photo id.
- Only photos in the `memorybook/` folder, or at the top level with no folder (where uploads went before per-album folders), are ever listed or deleted. Photos in any other folder are never touched.
- Photos uploaded in the last day are left out, in case they're on a page that isn't saved yet.
- A delete looks up only the picked photos, checks each one again against the database at that moment, and keeps any that an album uses by then.
- Deleted photos also leave their album's upload list and the app's list.
- The repo is public, so the job's logs and summary show counts only, never a photo's id or address.
