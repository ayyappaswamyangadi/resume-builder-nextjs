import { createAction, createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit"
import { toast } from "sonner"
import { createRepository, type RepositoryOwner, type ResumeRepository } from "@/services/repository"
import { createResume, duplicateResume } from "@/lib/resume/factory"
import { createId } from "@/lib/id"
import { createAppAsyncThunk } from "@/store/createAppAsyncThunk"
import type {
  CustomizationConfig,
  CustomSection,
  CustomSectionItem,
  Resume,
  ResumeData,
  ResumeStatus,
  ResumeSummary,
  SectionMeta,
  TemplateId,
} from "@/types/resume"

function toSummary(resume: Resume): ResumeSummary {
  return {
    id: resume.id,
    title: resume.title,
    templateId: resume.templateId,
    status: resume.status,
    updatedAt: resume.updatedAt,
    createdAt: resume.createdAt,
    fullName: resume.data.personal.fullName,
    role: resume.data.personal.role,
  }
}

export type RepeatableKey = {
  [K in keyof ResumeData]: ResumeData[K] extends Array<infer Item>
    ? Item extends { id: string }
      ? K
      : never
    : never
}[keyof ResumeData]

// The repository holds methods and SDK handles, so it lives outside the (serializable) Redux state.
let repository: ResumeRepository = createRepository(null)

/** The repository for the current account, guest session, or signed-out visitor. */
export function getRepository(): ResumeRepository {
  return repository
}

export interface ResumeState {
  resumes: ResumeSummary[]
  activeResume: Resume | null
  isLoading: boolean
  isResumeLoading: boolean
  isSaving: boolean
  lastSavedAt: string | null
}

const initialState: ResumeState = {
  resumes: [],
  activeResume: null,
  isLoading: false,
  isResumeLoading: false,
  isSaving: false,
  lastSavedAt: null,
}

// ---------------------------------------------------------------------------
// Async thunks (repository I/O)
// ---------------------------------------------------------------------------

export const refreshList = createAppAsyncThunk("resume/refreshList", async () => {
  const list = await repository.list()
  return list.map(toSummary)
})

export const setRepositoryForUser = createAppAsyncThunk(
  "resume/setRepositoryForUser",
  async (owner: RepositoryOwner, { dispatch }) => {
    repository = createRepository(owner)
    dispatch(clearActive())
    await dispatch(refreshList())
  }
)

export const loadResume = createAppAsyncThunk("resume/loadResume", async (id: string) => repository.get(id))

export const createNew = createAppAsyncThunk(
  "resume/createNew",
  async ({ templateId, title = "Untitled Resume" }: { templateId: TemplateId; title?: string }) => {
    const resume = createResume(templateId, title)
    await repository.save(resume)
    return resume
  }
)

export const duplicate = createAppAsyncThunk("resume/duplicate", async (id: string) => {
  const existing = await repository.get(id)
  if (!existing) return null
  const copy = duplicateResume(existing)
  await repository.save(copy)
  return copy
})

export const remove = createAppAsyncThunk("resume/remove", async (id: string) => {
  await repository.remove(id)
  return id
})

export const rename = createAppAsyncThunk("resume/rename", async ({ id, title }: { id: string; title: string }) => {
  const existing = await repository.get(id)
  if (!existing) return null
  const updated: Resume = { ...existing, title, updatedAt: new Date().toISOString() }
  await repository.save(updated)
  return updated
})

export const setStatus = createAppAsyncThunk(
  "resume/setStatus",
  async ({ id, status }: { id: string; status: ResumeStatus }) => {
    const existing = await repository.get(id)
    if (!existing) return null
    const updated: Resume = { ...existing, status, updatedAt: new Date().toISOString() }
    await repository.save(updated)
    return updated
  }
)

/** Saves the active resume. Failures are reported with a toast rather than thrown. */
export const saveActiveResume = createAppAsyncThunk(
  "resume/saveActiveResume",
  async (_: void, { getState, rejectWithValue }) => {
    const { activeResume } = getState().resume
    if (!activeResume) return null
    try {
      await repository.save(activeResume)
      return new Date().toISOString()
    } catch (err) {
      console.error("[resume-save]", err)
      toast.error("Couldn't save your latest changes. Download a PDF to keep a copy.")
      return rejectWithValue("save-failed")
    }
  },
  { condition: (_, { getState }) => getState().resume.activeResume !== null }
)

/** Dispatched to drop a pending (debounced) autosave; see store/listeners.ts. */
export const autosaveCancelled = createAction("resume/autosaveCancelled")

/** Saves immediately, cancelling any pending autosave. */
export const saveNow = createAppAsyncThunk("resume/saveNow", async (_: void, { dispatch }) => {
  dispatch(autosaveCancelled())
  await dispatch(saveActiveResume())
})

// ---------------------------------------------------------------------------
// Edits to the active resume
// ---------------------------------------------------------------------------

/**
 * Builds a case reducer that edits the active resume (if any) and stamps `updatedAt`.
 * The timestamp is taken in `prepare` so the reducer itself stays pure.
 */
function editActive<P>(recipe: (draft: Resume, payload: P) => void) {
  return {
    reducer: (state: ResumeState, action: PayloadAction<P, string, { editedAt: string }>) => {
      if (!state.activeResume) return
      recipe(state.activeResume, action.payload)
      state.activeResume.updatedAt = action.meta.editedAt
    },
    prepare: (payload: P) => ({ payload, meta: { editedAt: new Date().toISOString() } }),
  }
}

function replaceResume(state: ResumeState, updated: Resume | null) {
  if (!updated) return
  state.resumes = state.resumes.map((r) => (r.id === updated.id ? toSummary(updated) : r))
  if (state.activeResume?.id === updated.id) state.activeResume = updated
}

type ItemOf<K extends RepeatableKey> = ResumeData[K][number]

const resumeSlice = createSlice({
  name: "resume",
  initialState,
  reducers: {
    clearActive: (state) => {
      state.activeResume = null
    },

    setTemplate: editActive<TemplateId>((draft, templateId) => {
      draft.templateId = templateId
    }),
    setCustomization: editActive<Partial<CustomizationConfig>>((draft, patch) => {
      Object.assign(draft.customization, patch)
    }),
    setPersonal: editActive<Partial<ResumeData["personal"]>>((draft, patch) => {
      Object.assign(draft.data.personal, patch)
    }),
    setSummary: editActive<string>((draft, value) => {
      draft.data.summary = value
    }),
    setObjective: editActive<string>((draft, value) => {
      draft.data.objective = value
    }),
    setHobbies: editActive<string[]>((draft, value) => {
      draft.data.hobbies = value
    }),

    reorderSections: editActive<SectionMeta[]>((draft, order) => {
      draft.sectionOrder = order
    }),
    toggleSectionVisibility: editActive<SectionMeta["ref"]>((draft, ref) => {
      const meta = draft.sectionOrder.find((s) => s.ref === ref)
      if (meta) meta.visible = !meta.visible
    }),
    toggleSectionCollapsed: editActive<SectionMeta["ref"]>((draft, ref) => {
      const meta = draft.sectionOrder.find((s) => s.ref === ref)
      if (meta) meta.collapsed = !meta.collapsed
    }),

    addCustomSection: editActive<{ id: string; title: string }>((draft, { id, title }) => {
      const section: CustomSection = { id, title, items: [] }
      draft.data.customSections.push(section)
      draft.sectionOrder.push({ ref: `custom:${id}`, label: title, visible: true, collapsed: false })
    }),
    removeCustomSection: editActive<string>((draft, id) => {
      draft.data.customSections = draft.data.customSections.filter((s) => s.id !== id)
      draft.sectionOrder = draft.sectionOrder.filter((s) => s.ref !== `custom:${id}`)
    }),
    renameCustomSection: editActive<{ id: string; title: string }>((draft, { id, title }) => {
      const section = draft.data.customSections.find((s) => s.id === id)
      if (section) section.title = title
      const meta = draft.sectionOrder.find((s) => s.ref === `custom:${id}`)
      if (meta) meta.label = title
    }),
    addCustomItem: editActive<{ sectionId: string; item: CustomSectionItem }>((draft, { sectionId, item }) => {
      draft.data.customSections.find((s) => s.id === sectionId)?.items.push(item)
    }),
    updateCustomItem: editActive<{ sectionId: string; item: CustomSectionItem }>((draft, { sectionId, item }) => {
      const section = draft.data.customSections.find((s) => s.id === sectionId)
      const found = section?.items.find((entry) => entry.id === item.id)
      if (found) Object.assign(found, item)
    }),
    removeCustomItem: editActive<{ sectionId: string; itemId: string }>((draft, { sectionId, itemId }) => {
      const section = draft.data.customSections.find((s) => s.id === sectionId)
      if (section) section.items = section.items.filter((entry) => entry.id !== itemId)
    }),
    reorderCustomItems: editActive<{ sectionId: string; items: CustomSectionItem[] }>(
      (draft, { sectionId, items }) => {
        const section = draft.data.customSections.find((s) => s.id === sectionId)
        if (section) section.items = items
      }
    ),

    // Generic CRUD over the repeatable ResumeData arrays. Use the typed creators exported below.
    itemAdded: editActive<{ key: RepeatableKey; item: { id: string } }>((draft, { key, item }) => {
      ;(draft.data[key] as Array<{ id: string }>).push(item)
    }),
    itemUpdated: editActive<{ key: RepeatableKey; id: string; patch: object }>((draft, { key, id, patch }) => {
      const found = (draft.data[key] as Array<{ id: string }>).find((entry) => entry.id === id)
      if (found) Object.assign(found, patch)
    }),
    itemRemoved: editActive<{ key: RepeatableKey; id: string }>((draft, { key, id }) => {
      const lists = draft.data as unknown as Record<RepeatableKey, Array<{ id: string }>>
      lists[key] = lists[key].filter((entry) => entry.id !== id)
    }),
    itemsReordered: editActive<{ key: RepeatableKey; items: Array<{ id: string }> }>((draft, { key, items }) => {
      ;(draft.data as unknown as Record<RepeatableKey, Array<{ id: string }>>)[key] = items
    }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(refreshList.pending, (state) => {
        state.isLoading = true
      })
      .addCase(refreshList.fulfilled, (state, action) => {
        state.resumes = action.payload
        state.isLoading = false
      })
      .addCase(refreshList.rejected, (state) => {
        state.isLoading = false
      })
      .addCase(loadResume.pending, (state) => {
        state.isResumeLoading = true
      })
      .addCase(loadResume.fulfilled, (state, action) => {
        state.activeResume = action.payload
        state.isResumeLoading = false
      })
      .addCase(loadResume.rejected, (state) => {
        state.activeResume = null
        state.isResumeLoading = false
      })
      .addCase(createNew.fulfilled, (state, action) => {
        state.resumes.unshift(toSummary(action.payload))
      })
      .addCase(duplicate.fulfilled, (state, action) => {
        if (action.payload) state.resumes.unshift(toSummary(action.payload))
      })
      .addCase(remove.fulfilled, (state, action) => {
        state.resumes = state.resumes.filter((r) => r.id !== action.payload)
        if (state.activeResume?.id === action.payload) state.activeResume = null
      })
      .addCase(rename.fulfilled, (state, action) => replaceResume(state, action.payload))
      .addCase(setStatus.fulfilled, (state, action) => replaceResume(state, action.payload))
      .addCase(saveActiveResume.pending, (state) => {
        state.isSaving = true
      })
      .addCase(saveActiveResume.fulfilled, (state, action) => {
        state.isSaving = false
        if (action.payload) state.lastSavedAt = action.payload
      })
      .addCase(saveActiveResume.rejected, (state) => {
        state.isSaving = false
      })
  },
})

export const resumeReducer = resumeSlice.reducer

const { actions } = resumeSlice

export const {
  clearActive,
  setTemplate,
  setCustomization,
  setPersonal,
  setSummary,
  setObjective,
  setHobbies,
  reorderSections,
  toggleSectionVisibility,
  toggleSectionCollapsed,
  removeCustomSection,
  renameCustomSection,
  addCustomItem,
  updateCustomItem,
  removeCustomItem,
  reorderCustomItems,
} = actions

/** Adds a custom section with a fresh id (generated here so the reducer stays pure). */
export const addCustomSection = (title: string) => actions.addCustomSection({ id: createId(), title })

export const addItem = <K extends RepeatableKey>(key: K, item: ItemOf<K>) =>
  actions.itemAdded({ key, item: item as { id: string } })

export const updateItem = <K extends RepeatableKey>(key: K, id: string, patch: Partial<ItemOf<K>>) =>
  actions.itemUpdated({ key, id, patch })

export const removeItem = <K extends RepeatableKey>(key: K, id: string) => actions.itemRemoved({ key, id })

export const reorderItems = <K extends RepeatableKey>(key: K, items: ResumeData[K]) =>
  actions.itemsReordered({ key, items: items as Array<{ id: string }> })

/** Matches every action that edits the active resume, i.e. everything that should trigger an autosave. */
export const isResumeEdit = isAnyOf(
  actions.setTemplate,
  actions.setCustomization,
  actions.setPersonal,
  actions.setSummary,
  actions.setObjective,
  actions.setHobbies,
  actions.reorderSections,
  actions.toggleSectionVisibility,
  actions.toggleSectionCollapsed,
  actions.addCustomSection,
  actions.removeCustomSection,
  actions.renameCustomSection,
  actions.addCustomItem,
  actions.updateCustomItem,
  actions.removeCustomItem,
  actions.reorderCustomItems,
  actions.itemAdded,
  actions.itemUpdated,
  actions.itemRemoved,
  actions.itemsReordered
)
