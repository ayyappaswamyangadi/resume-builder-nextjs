"use client"

import { useEffect } from "react"
import { useAppDispatch, useAppSelector, useAppStore } from "@/store/hooks"
import { saveNow, selectHasUnsavedChanges } from "@/store/resumeSlice"

/**
 * Keeps builder edits from being lost:
 * - saves pending changes when the builder unmounts (back to dashboard, change template, …),
 * - with autosave on, saves when the tab is hidden (switching apps on mobile often kills the tab),
 * - asks the browser to confirm closing or reloading the tab while changes are unsaved.
 */
export function useUnsavedChangesGuard() {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const hasUnsavedChanges = useAppSelector(selectHasUnsavedChanges)

  useEffect(() => {
    return () => {
      if (selectHasUnsavedChanges(store.getState())) dispatch(saveNow())
    }
  }, [dispatch, store])

  useEffect(() => {
    function handleVisibilityChange() {
      const state = store.getState()
      if (document.visibilityState === "hidden" && state.preferences.autosaveEnabled && selectHasUnsavedChanges(state)) {
        dispatch(saveNow())
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange)
  }, [dispatch, store])

  useEffect(() => {
    if (!hasUnsavedChanges) return
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [hasUnsavedChanges])
}
