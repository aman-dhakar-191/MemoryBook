import { createContext, useContext, useEffect, useState } from 'react'
import {
  GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect,
  getRedirectResult, signOut as fbSignOut,
} from 'firebase/auth'
import { auth } from './config'

const AuthContext = createContext({ user: null, ready: false, redirectError: null })

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: auth.currentUser, ready: false, redirectError: null })
  useEffect(() => {
    // After a full-page sign-in, a failure only shows up here, so keep it to show.
    getRedirectResult(auth).catch(err => setState(s => ({ ...s, redirectError: err })))
    return onAuthStateChanged(auth, user => setState(s => ({ ...s, user, ready: true })))
  }, [])
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

export function currentUid() {
  return auth.currentUser?.uid || null
}

// Google sign-in. A popup works on most phones; if the browser blocks it, fall
// back to a full-page redirect.
export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    return await signInWithPopup(auth, provider)
  } catch (err) {
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
      return signInWithRedirect(auth, provider)
    }
    throw err
  }
}

export function signOut() {
  return fbSignOut(auth)
}

// Words for the errors people can actually hit.
export function signInErrorText(err) {
  const code = err?.code || ''
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null
  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
    return "Google sign-in isn't switched on for this site yet."
  }
  if (code === 'auth/unauthorized-domain') return "Sign-in doesn't work on this web address yet."
  if (code === 'auth/network-request-failed') return 'No connection. Check your internet and try again.'
  if (code === 'auth/web-storage-unsupported') {
    return 'This browser is blocking sign-in. Allow cookies and site data for this site, then try again.'
  }
  return `Couldn't sign in. Try again.${code ? ` (${code.replace('auth/', '')})` : ''}`
}
