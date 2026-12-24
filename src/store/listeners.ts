import { isAnyOf } from "@reduxjs/toolkit"
import { startAppListening } from "@/store/listenerMiddleware"
import { autosaveCancelled, isResumeEdit, saveActiveResume } from "@/store/resumeSlice"
import { setAutosaveEnabled, setAutosaveIntervalMs, savePreferences } from "@/store/preferencesSlice"

/**
 * Debounced autosave: every edit to the active resume restarts the timer, and the save runs once
 * the user pauses for the configured interval. A no-op when autosave is disabled.
 * `autosaveCancelled` (dispatched by saveNow) drops any pending autosave.
 */
startAppListening({
  predicate: (action) => isResumeEdit(action) || autosaveCancelled.match(action),
  effect: async (action, listenerApi) => {
    listenerApi.cancelActiveListeners()
    if (autosaveCancelled.match(action)) return

    const { autosaveEnabled, autosaveIntervalMs } = listenerApi.getState().preferences
    if (!autosaveEnabled) return

    await listenerApi.delay(autosaveIntervalMs)
    await listenerApi.dispatch(saveActiveResume())
  },
})

/** Persists autosave preferences to localStorage whenever the user changes them. */
startAppListening({
  matcher: isAnyOf(setAutosaveEnabled, setAutosaveIntervalMs),
  effect: (_action, listenerApi) => {
    savePreferences(listenerApi.getState().preferences)
  },
})
