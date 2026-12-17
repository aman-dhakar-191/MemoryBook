# Adding photos to MemoryBook from another app (Lumora)

Two ways in. Both end with new pages at the end of an album.

1. **Android share menu.** MemoryBook is a web app with a share target. Share
   photos to it (from Lumora or any app) and it asks which album, then opens
   Auto-arrange with them. Nothing to build on the app side except a normal
   `ACTION_SEND` / `ACTION_SEND_MULTIPLE` intent with `image/*` content URIs and
   `FLAG_GRANT_READ_URI_PERMISSION`.
2. **Direct upload.** The app signs in with the same Google account and writes
   to MemoryBook's Firebase project and Cloudinary account itself, exactly as
   the site does. No change to `firestore.rules` is needed. The rest of this
   file is the contract for this way.

## Settings

`https://memory-book-198de.web.app/app-config.json` (made at build time from the
site's own settings, all of which already ship in the site's code):

```json
{
  "version": 1,
  "firebase": { "projectId": "…", "apiKey": "…", "appId": "…" },
  "cloudinary": { "cloudName": "…", "uploadPreset": "…", "folderPrefix": "memorybook/" },
  "page": { "width": 460, "height": 640 }
}
```

## Sign-in

Firebase Auth, Google provider, same Firebase project as the site
(`firebase.projectId`). One-time console step by the project owner: Firebase
console > Project settings > Add app > Android, with the app's package name
and the SHA-1 (and SHA-256) of the key the release APK is signed with. That
creates the Android OAuth client; download `google-services.json` into the app.
The app then gets a Google ID token with Credential Manager (server client id =
the project's web client id, `default_web_client_id` from google-services.json)
and calls `signInWithCredential(GoogleAuthProvider.getCredential(idToken, null))`.

The rules check `request.auth.uid` and, for albums shared by email, the token's
verified `email` (lowercased). A Google sign-in gives both.

## Data

All paths are Firestore documents in the default database.

### `albums/{albumId}`
| field | meaning |
|---|---|
| `title` | string |
| `coverUrl` | string or null |
| `ownerId` | uid of the owner |
| `memberIds` | uids from old invite links |
| `sharedEmails` | lowercased emails it's shared with |
| `linkView` | bool, anyone with the link can view |
| `theme.paper` | page background for new pages (default `#fffdf8`) |
| `createdAt` | timestamp |

### Listing albums I can add to
Run these three queries (the rules only allow lists filtered like this):
1. `albums where ownerId == uid` → role `owner`
2. `albums where sharedEmails array-contains <my email lowercased>` → role is
   `albums/{id}/access/{email}.role`
3. `albums where memberIds array-contains uid` → role is
   `albums/{id}/members/{uid}.role`

Roles: `owner`, `editor`, `contributor` can add pages; `viewer` cannot. Leave
out albums where the role is `viewer` or missing.

### New album (optional)
`addDoc(albums, { title, coverUrl: null, ownerId: uid, memberIds: [], linkView: false, createdAt: serverTimestamp() })`.
No other fields; `memberIds` and `sharedEmails` must be empty and `linkView` false.

### Uploading one photo
1. `hash` = SHA-256 of the **original file bytes**, lowercase hex (64 chars).
   The site uses the same fingerprint, so the same photo is never stored twice.
2. Read `albums/{albumId}/photos/{hash}`. If it exists, reuse its `url` and `path`, skip to step 5.
3. Make it smaller like the site does: longest side at most 2560 px, JPEG
   quality 90 (keep PNG/WebP with transparency as WebP). Skip if it's already
   a JPEG/PNG/WebP under 4 MB and 2560 px.
4. `POST https://api.cloudinary.com/v1_1/{cloudName}/image/upload`, multipart:
   `file`, `upload_preset` = `uploadPreset`, `folder` = `memorybook/{albumId}`.
   From the JSON reply keep `secure_url` (→ `url`) and `public_id` (→ `path`).
   On failure the reply has `error.message`.
5. If the record didn't exist, create `albums/{albumId}/photos/{hash}` =
   `{ url, path, createdBy: uid, createdAt: serverTimestamp() }`. Exactly these
   four keys; `url` must start with `https://res.cloudinary.com/`.

### Making pages
Put the photos on new pages at the end of the album. Next `order` = (highest
`order` in `albums/{albumId}/pages`) + 1, or 0 for an empty album; one more per page.

Page document, `addDoc(albums/{albumId}/pages, …)`:
```json
{
  "order": 7,
  "elements": [ …photo elements… ],
  "background": "<album.theme.paper or #fffdf8>",
  "createdBy": "<uid>",
  "createdAt": "<serverTimestamp()>",
  "date": "2026-12-14"
}
```
`date` is optional: the day of the oldest photo on the page, `YYYY-MM-DD`
(used by "On this day"). `createdBy` must be the signed-in uid (contributors
are refused otherwise).

Photo element:
```json
{
  "id": "<uuid v4>",
  "type": "photo",
  "imageUrl": "<url>",
  "storagePath": "<path>",
  "frame": "none", "filter": "none", "fit": "cover",
  "x": 10, "y": 10, "width": 440, "height": 570, "rotation": 0,
  "taken": "2026-12-14T18:32:05",
  "lat": 17.4435, "lng": 78.3772
}
```
- `taken`: when the photo was taken, local time, no zone, `YYYY-MM-DDTHH:MM:SS`.
- `lat`/`lng`: rounded to 4 decimals. Leave out when unknown.
- These drive the editor's Date caption (date and place name) and "On this day".
  Phones strip them when the site uploads, so the app should always send them.

Layouts (page is 460 × 640; `[x, y, width, height]`), up to 4 photos a page,
oldest first. These are the site's "Full", "Top & Bottom", "Featured Top" and
"Grid 2×2" layouts, so the pages can be changed in the editor like any other:
```json
{
  "1": [[10, 10, 440, 570]],
  "2": [[10, 10, 440, 280], [10, 300, 440, 280]],
  "3": [[10, 10, 440, 324], [10, 344, 215, 235], [235, 344, 215, 235]],
  "4": [[10, 10, 215, 280], [235, 10, 215, 280], [10, 300, 215, 280], [235, 300, 215, 280]]
}
```
For 3 photos, put the widest photo in the first (big) slot.

### Cover (optional)
If the album has no `coverUrl` and the role is `owner` or `editor`, the app may
`update(albums/{albumId}, { coverUrl: url })`.

### Opening the album afterwards
`https://memory-book-198de.web.app/#/{albumId}/{pageIndex}` opens the book on a
page (`pageIndex` = the new page's `order` + 1; 0 is the cover).

## What the rules refuse
- Writing anything in an album the account can't add to.
- Extra keys on `photos/{hash}`, or a hash that isn't 64 hex characters.
- A page with `createdBy` not equal to the uid, for contributors.
- Editing or deleting pages someone else made, for contributors.
