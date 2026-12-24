import { configureStore, type ThunkAction, type UnknownAction } from "@reduxjs/toolkit"
import { authReducer } from "@/store/authSlice"
import { preferencesReducer } from "@/store/preferencesSlice"
import { resumeReducer } from "@/store/resumeSlice"
import { listenerMiddleware } from "@/store/listenerMiddleware"
import "@/store/listeners"

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      preferences: preferencesReducer,
      resume: resumeReducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(listenerMiddleware.middleware),
  })
}

export type AppStore = ReturnType<typeof makeStore>
export type RootState = ReturnType<AppStore["getState"]>
export type AppDispatch = AppStore["dispatch"]
export type AppThunk<ReturnType = void> = ThunkAction<ReturnType, RootState, unknown, UnknownAction>
