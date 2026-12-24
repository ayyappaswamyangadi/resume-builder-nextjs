"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { initAuth } from "@/store/authSlice"
import { setRepositoryForUser } from "@/store/resumeSlice"
import { FirestoreResumeRepository, importGuestResumes } from "@/services/repository"

/** Wires auth state (account, guest, or signed out) to the active resume repository. */
export function useAppBootstrap() {
  const dispatch = useAppDispatch()
  const status = useAppSelector((s) => s.auth.status)
  const uid = useAppSelector((s) => s.auth.user?.uid)
  const hasResumes = useAppSelector((s) => s.resume.resumes.length > 0)

  useEffect(() => {
    const unsubscribe = dispatch(initAuth())
    return unsubscribe
  }, [dispatch])

  useEffect(() => {
    if (status === "loading") return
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
        .finally(() => dispatch(setRepositoryForUser({ kind: "account", uid })))
      return
    }

    dispatch(setRepositoryForUser(status === "guest" ? { kind: "guest" } : null))
  }, [dispatch, status, uid])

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
