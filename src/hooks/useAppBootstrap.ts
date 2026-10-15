"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import { useAuthStore } from "@/store/authStore"
import { useResumeStore } from "@/store/resumeStore"
import { FirestoreResumeRepository, importGuestResumes } from "@/services/repository"

/** Wires auth state (account, guest, or signed out) to the active resume repository. */
export function useAppBootstrap() {
  const status = useAuthStore((s) => s.status)
  const uid = useAuthStore((s) => s.user?.uid)
  const hasResumes = useResumeStore((s) => s.resumes.length > 0)

  useEffect(() => {
    const unsubscribe = useAuthStore.getState().init()
    return unsubscribe
  }, [])

  useEffect(() => {
    if (status === "loading") return
    const { setRepositoryForUser } = useResumeStore.getState()

    if (status === "authenticated" && uid) {
      // A guest who signs in mid-session keeps the work they did as a guest.
      importGuestResumes(new FirestoreResumeRepository(uid))
        .then((count) => {
          if (count > 0) {
            toast.success(`${count} guest resume${count === 1 ? "" : "s"} saved to your account`)
          }
        })
        .catch((err) => {
          console.error("[guest-import]", err)
          toast.error("Couldn't move your guest resumes into your account.")
        })
        .finally(() => setRepositoryForUser({ kind: "account", uid }))
      return
    }

    setRepositoryForUser(status === "guest" ? { kind: "guest" } : null)
  }, [status, uid])

  // Guest work disappears with the tab, so ask the browser to confirm before closing it.
  useEffect(() => {
    if (status !== "guest" || !hasResumes) return
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [status, hasResumes])
}
