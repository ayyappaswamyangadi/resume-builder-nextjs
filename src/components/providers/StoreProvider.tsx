"use client"

import * as React from "react"
import { Provider } from "react-redux"
import { makeStore, type AppStore } from "@/store"
import { loadPreferences, preferencesHydrated } from "@/store/preferencesSlice"

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const storeRef = React.useRef<AppStore | null>(null)
  if (!storeRef.current) storeRef.current = makeStore()

  // Restore saved preferences after mount so the first client render matches the static HTML.
  React.useEffect(() => {
    storeRef.current?.dispatch(preferencesHydrated(loadPreferences()))
  }, [])

  return <Provider store={storeRef.current}>{children}</Provider>
}
