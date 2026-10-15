/**
 * Guest mode lives entirely in sessionStorage: it survives reloads within the same tab
 * but is wiped by the browser as soon as the tab is closed.
 */
const GUEST_FLAG_KEY = "rb:guest"
export const GUEST_RESUMES_KEY = "rb:guest-resumes"

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage
  } catch {
    return null
  }
}

export function isGuestSession(): boolean {
  return storage()?.getItem(GUEST_FLAG_KEY) === "1"
}

export function startGuestSession() {
  storage()?.setItem(GUEST_FLAG_KEY, "1")
}

/** Ends guest mode and erases every resume created during it. */
export function endGuestSession() {
  storage()?.removeItem(GUEST_FLAG_KEY)
  storage()?.removeItem(GUEST_RESUMES_KEY)
}

/** Clears only the guest flag, keeping guest resumes so they can be imported into an account. */
export function clearGuestFlag() {
  storage()?.removeItem(GUEST_FLAG_KEY)
}
