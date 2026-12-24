import { createSlice, type PayloadAction } from "@reduxjs/toolkit"

export const AUTOSAVE_INTERVAL_OPTIONS = [
  { label: "Fast (0.5s)", value: 500 },
  { label: "Normal (1.5s)", value: 1500 },
  { label: "Slow (3s)", value: 3000 },
] as const

export interface PreferencesState {
  autosaveEnabled: boolean
  autosaveIntervalMs: number
}

const STORAGE_KEY = "resume-builder:preferences"

const initialState: PreferencesState = {
  autosaveEnabled: true,
  autosaveIntervalMs: 1500,
}

/** Reads saved preferences. Accepts the `{ state, version }` shape written by earlier versions of the app. */
export function loadPreferences(): Partial<PreferencesState> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as { state?: Partial<PreferencesState> }
    const saved = parsed.state ?? {}
    const result: Partial<PreferencesState> = {}
    if (typeof saved.autosaveEnabled === "boolean") result.autosaveEnabled = saved.autosaveEnabled
    if (typeof saved.autosaveIntervalMs === "number") result.autosaveIntervalMs = saved.autosaveIntervalMs
    return result
  } catch {
    return {}
  }
}

export function savePreferences(preferences: PreferencesState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: preferences, version: 0 }))
  } catch {
    // Storage can be unavailable (private browsing, quota); preferences then last for this visit only.
  }
}

const preferencesSlice = createSlice({
  name: "preferences",
  initialState,
  reducers: {
    preferencesHydrated: (state, action: PayloadAction<Partial<PreferencesState>>) => {
      Object.assign(state, action.payload)
    },
    setAutosaveEnabled: (state, action: PayloadAction<boolean>) => {
      state.autosaveEnabled = action.payload
    },
    setAutosaveIntervalMs: (state, action: PayloadAction<number>) => {
      state.autosaveIntervalMs = action.payload
    },
  },
})

export const { preferencesHydrated, setAutosaveEnabled, setAutosaveIntervalMs } = preferencesSlice.actions
export const preferencesReducer = preferencesSlice.reducer
