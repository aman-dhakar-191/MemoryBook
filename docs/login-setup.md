# Turning on login and private albums

Do these in order. Until step 3, the site works as before and nothing is locked.

## 1. Switch on Google sign-in

1. Open the [Firebase console](https://console.firebase.google.com) and pick this project.
2. Go to **Build → Authentication**. If you see **Get started**, tap it.
3. Open the **Sign-in method** tab, tap **Google**, switch it on, pick your support email, and tap **Save**.
4. Under **Settings → Authorized domains**, check that the site's address (the `….web.app` one) is in the list. Add it if it isn't.

## 2. Make your albums yours

1. Open the site and tap **Sign in** at the top.
2. A box shows the albums made before sign-in. Tap **Make them mine**.
3. Check that all your albums show on the home screen.

## 3. Lock the database

1. In the Firebase console, go to **Build → Firestore Database → Rules**.
2. Replace everything there with the contents of [`firestore.rules`](../firestore.rules).
3. Tap **Publish**.

From now on only you, and people you invite, can open your albums. Albums still
without an owner can't be opened, so do step 2 first.

## 4. Limit photo uploads (Cloudinary)

Uploads use an unsigned preset, so anyone who finds its name in the site's code
can upload pictures to your Cloudinary account. A preset can't be made fully
private without a small server, but you can cap what it accepts:

1. In Cloudinary, go to **Settings → Upload → Upload presets** and open the preset the site uses.
2. Set **Allowed formats** to `jpg, jpeg, png, webp, heic, gif`.
3. Set a **Max file size** (10 MB is plenty; the site shrinks big photos first).
4. Under **Upload manipulations → Incoming transformation**, add a limit of 2560 × 2560.
5. Make sure **Overwrite** is off, so an upload can't replace an existing photo.
6. Save.
