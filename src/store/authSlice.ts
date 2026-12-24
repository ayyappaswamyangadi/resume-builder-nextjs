import { createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit"
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth"
import { getFirebaseAuth, googleAuthProvider } from "@/lib/firebase/client"
import { clearGuestFlag, endGuestSession, isGuestSession, startGuestSession } from "@/lib/guest-session"
import { createAppAsyncThunk } from "@/store/createAppAsyncThunk"
import type { AppThunk } from "@/store"
import type { AppUser } from "@/types/user"

export type AuthStatus = "loading" | "authenticated" | "guest" | "signed-out"

/** Status to fall back to when no Firebase user is signed in. */
function signedOutStatus(): AuthStatus {
  return isGuestSession() ? "guest" : "signed-out"
}

function getErrorCode(err: unknown): string | undefined {
  return (err as { code?: string }).code
}

function googleSignInErrorMessage(err: unknown): string {
  switch (getErrorCode(err)) {
    case "auth/unauthorized-domain":
      return `Google sign-in isn't enabled for ${window.location.hostname}. Add it under Firebase Authentication → Settings → Authorized domains.`
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in popup. Allow popups for this site and try again."
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "The sign-in popup was closed before finishing. Please try again."
    case "auth/network-request-failed":
      return "Network error while contacting Google. Check your connection and try again."
    case "auth/web-storage-unsupported":
      return "Your browser is blocking the storage sign-in needs. Disable private browsing or allow site data and try again."
    case "auth/operation-not-allowed":
      return "Google sign-in is not enabled for this app."
    case "auth/user-disabled":
      return "This account has been disabled."
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email. Sign in with your email and password instead."
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again."
    default:
      return "Google sign-in failed. Please try again."
  }
}

function emailSignInErrorMessage(err: unknown): string {
  switch (getErrorCode(err)) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password."
    case "auth/invalid-email":
      return "That email address is not valid."
    case "auth/user-disabled":
      return "This account has been disabled."
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again."
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again."
    default:
      return "Could not sign in. Please try again."
  }
}

function signUpErrorMessage(err: unknown): string {
  switch (getErrorCode(err)) {
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead."
    case "auth/invalid-email":
      return "That email address is not valid."
    case "auth/weak-password":
      return "Choose a stronger password (at least 6 characters)."
    case "auth/operation-not-allowed":
      return "Email sign-up is not enabled for this app."
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again."
    default:
      return "Could not create an account with those details."
  }
}

function toAppUser(firebaseUser: FirebaseUser): AppUser {
  return {
    uid: firebaseUser.uid,
    displayName: firebaseUser.displayName,
    email: firebaseUser.email,
    photoURL: firebaseUser.photoURL,
    providerIds: firebaseUser.providerData.map((provider) => provider.providerId),
  }
}

const FIREBASE_NOT_CONFIGURED = "Firebase is not configured. Add your Firebase project keys to .env.local."

export interface AuthState {
  user: AppUser | null
  status: AuthStatus
  error: string | null
}

const initialState: AuthState = {
  user: null,
  status: "loading",
  error: null,
}

export const signInWithGoogle = createAppAsyncThunk("auth/signInWithGoogle", async (_: void, { rejectWithValue }) => {
  const auth = getFirebaseAuth()
  if (!auth) return rejectWithValue(FIREBASE_NOT_CONFIGURED)
  try {
    await signInWithPopup(auth, googleAuthProvider)
  } catch (err) {
    console.error("Google sign-in failed", err)
    return rejectWithValue(googleSignInErrorMessage(err))
  }
})

export const signInWithEmail = createAppAsyncThunk(
  "auth/signInWithEmail",
  async ({ email, password }: { email: string; password: string }, { rejectWithValue }) => {
    const auth = getFirebaseAuth()
    if (!auth) return rejectWithValue(FIREBASE_NOT_CONFIGURED)
    try {
      await signInWithEmailAndPassword(auth, email, password)
    } catch (err) {
      return rejectWithValue(emailSignInErrorMessage(err))
    }
  }
)

export const signUpWithEmail = createAppAsyncThunk(
  "auth/signUpWithEmail",
  async (
    { email, password, displayName }: { email: string; password: string; displayName: string },
    { rejectWithValue }
  ) => {
    const auth = getFirebaseAuth()
    if (!auth) return rejectWithValue(FIREBASE_NOT_CONFIGURED)
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password)
      if (displayName) await updateProfile(credential.user, { displayName })
    } catch (err) {
      return rejectWithValue(signUpErrorMessage(err))
    }
  }
)

/** Links an email/password credential to the signed-in account. Resolves with the refreshed user. */
export const setPassword = createAppAsyncThunk("auth/setPassword", async (password: string, { rejectWithValue }) => {
  const auth = getFirebaseAuth()
  const currentUser = auth?.currentUser
  if (!auth || !currentUser || !currentUser.email) {
    return rejectWithValue("You need to be signed in with an email address to set a password.")
  }

  async function link() {
    const credential = EmailAuthProvider.credential(currentUser!.email!, password)
    await linkWithCredential(currentUser!, credential)
  }

  try {
    await link()
  } catch (err) {
    const code = getErrorCode(err)
    if (code === "auth/requires-recent-login") {
      try {
        await reauthenticateWithPopup(currentUser, googleAuthProvider)
        await link()
      } catch {
        return rejectWithValue("Please sign in again with Google, then retry setting a password.")
      }
    } else if (code === "auth/provider-already-linked" || code === "auth/credential-already-in-use") {
      return rejectWithValue("A password is already set for this account.")
    } else if (code === "auth/weak-password") {
      return rejectWithValue("Choose a stronger password (at least 6 characters).")
    } else {
      return rejectWithValue("Could not set a password. Please try again.")
    }
  }

  return toAppUser(currentUser)
})

export const signOutUser = createAppAsyncThunk("auth/signOutUser", async () => {
  const auth = getFirebaseAuth()
  if (auth) await firebaseSignOut(auth)
})

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    authStateChanged: (state, action: PayloadAction<{ status: AuthStatus; user: AppUser | null }>) => {
      state.status = action.payload.status
      state.user = action.payload.user
    },
    guestSessionStarted: (state) => {
      state.status = "guest"
      state.user = null
      state.error = null
    },
    guestSessionEnded: (state) => {
      state.status = "signed-out"
      state.user = null
    },
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(setPassword.fulfilled, (state, action) => {
        state.user = action.payload
      })
      .addCase(signOutUser.fulfilled, (state) => {
        state.status = "signed-out"
        state.user = null
      })
      .addMatcher(
        isAnyOf(signInWithGoogle.fulfilled, signInWithEmail.fulfilled, signUpWithEmail.fulfilled, setPassword.fulfilled),
        (state) => {
          state.error = null
        }
      )
      .addMatcher(
        isAnyOf(signInWithGoogle.rejected, signInWithEmail.rejected, signUpWithEmail.rejected, setPassword.rejected),
        (state, action) => {
          if (action.payload) state.error = action.payload
        }
      )
  },
})

const { authStateChanged, guestSessionStarted, guestSessionEnded } = authSlice.actions
export const { clearError } = authSlice.actions
export const authReducer = authSlice.reducer

/** Subscribes to Firebase auth state. Returns the unsubscribe function. */
export const initAuth = (): AppThunk<() => void> => (dispatch) => {
  const auth = getFirebaseAuth()
  if (!auth) {
    dispatch(authStateChanged({ status: signedOutStatus(), user: null }))
    return () => {}
  }

  return onAuthStateChanged(auth, (firebaseUser) => {
    if (firebaseUser) {
      // Guest resumes stay in the session until useAppBootstrap imports them into the account.
      clearGuestFlag()
      dispatch(authStateChanged({ status: "authenticated", user: toAppUser(firebaseUser) }))
      return
    }
    dispatch(authStateChanged({ status: signedOutStatus(), user: null }))
  })
}

export const continueAsGuest = (): AppThunk => (dispatch) => {
  startGuestSession()
  dispatch(guestSessionStarted())
}

export const endGuestMode = (): AppThunk => (dispatch) => {
  endGuestSession()
  dispatch(guestSessionEnded())
}
