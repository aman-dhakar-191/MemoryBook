import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { getAuth } from 'firebase/auth'

// Sign-in runs through the site's own address when Firebase Hosting serves it.
// Phone browsers that block cross-site storage (Edge, Safari, newer Chrome)
// lose the sign-in when it goes through another domain, such as the project's
// firebaseapp.com address, and the visitor just lands back signed out.
function authDomain() {
  const host = typeof window !== 'undefined' ? window.location.host : ''
  return /\.(web\.app|firebaseapp\.com)$/.test(host) ? host : import.meta.env.VITE_FIREBASE_AUTH_DOMAIN
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: authDomain(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const app = initializeApp(firebaseConfig)
export const db = getFirestore(app)
export const storage = getStorage(app)
export const auth = getAuth(app)
