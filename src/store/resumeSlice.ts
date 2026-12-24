import { createAction, createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit"
import { toast } from "sonner"
import { createRepository, type RepositoryOwner, type ResumeRepository } from "@/services/repository"
import { createResume, duplicateResume } from "@/lib/resume/factory"
import { createId } from "@/lib/id"
import { getTemplate } from "@/lib/templates/registry"
import type { RootState } from "@/store"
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
  /** Bumped by every edit to the active resume. */
  editRevision: number
  /** The edit revision most recently written to the repository. */
  savedRevision: number
  /** True when the most recent save of the active resume failed. */
  saveFailed: boolean
}

const initialState: ResumeState = {
  resumes: [],
  activeResume: null,
  isLoading: false,
  isResumeLoading: false,
  isSaving: false,
  lastSavedAt: null,
  editRevision: 0,
  savedRevision: 0,
  saveFailed: false,
}

/** True when the active resume has edits that have not been written to the repository yet. */
export const selectHasUnsavedChanges = (state: RootState) =>
  state.resume.activeResume !== null && state.resume.editRevision !== state.resume.savedRevision

/** The template-specific look (colors, fonts, heading style); sizing and spacing stay the user's own. */
function templateLook(templateId: TemplateId): Partial<CustomizationConfig> {
  const { primaryColor, accentColor, fontFamily, headingStyle, iconStyle } = getTemplate(templateId).defaultCustomization
  return { primaryColor, accentColor, fontFamily, headingStyle, iconStyle }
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
    const base = createResume(templateId, title)
    // Start from the template's own colors and fonts so the resume matches its gallery preview.
    const resume: Resume = { ...base, customization: { ...base.customization, ...templateLook(templateId) } }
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

/**
 * Applies a metadata change (title or status) to a stored resume. When it is the resume open in
 * the builder, the change is applied on top of the in-memory copy so unsaved edits are kept and saved too.
 */
async function updateStoredResume(
  id: string,
  patch: Pick<Partial<Resume>, "title" | "status">,
  getState: () => RootState
): Promise<{ resume: Resume; revision: number | null } | null> {
  const { activeResume, editRevision } = getState().resume
  const isActive = activeResume?.id === id
  const existing = isActive ? activeResume : await repository.get(id)
  if (!existing) return null
  const resume: Resume = { ...existing, ...patch, updatedAt: new Date().toISOString() }
  await repository.save(resume)
  return { resume, revision: isActive ? editRevision : null }
}

export const rename = createAppAsyncThunk(
  "resume/rename",
  async ({ id, title }: { id: string; title: string }, { getState }) => updateStoredResume(id, { title }, getState)
)

export const setStatus = createAppAsyncThunk(
  "resume/setStatus",
  async ({ id, status }: { id: string; status: ResumeStatus }, { getState }) =>
    updateStoredResume(id, { status }, getState)
)

/** Saves the active resume. Failures are reported with a toast rather than thrown. */
export const saveActiveResume = createAppAsyncThunk(
  "resume/saveActiveResume",
  async (_: void, { getState, rejectWithValue }) => {
    const { activeResume, editRevision } = getState().resume
    if (!activeResume) return null
    try {
      await repository.save(activeResume)
      return { savedAt: new Date().toISOString(), revision: editRevision }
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

/**
 * Switches a resume to another template, adopting that template's colors and fonts, and saves it.
 * Loads the resume first when it isn't the one open in the builder.
 */
export const changeTemplate = createAppAsyncThunk(
  "resume/changeTemplate",
  async ({ resumeId, templateId }: { resumeId: string; templateId: TemplateId }, { dispatch, getState, rejectWithValue }) => {
    if (getState().resume.activeResume?.id !== resumeId) {
      const loaded = await dispatch(loadResume(resumeId)).unwrap()
      if (!loaded) return rejectWithValue("Resume not found.")
    }
    dispatch(applyTemplate({ templateId, customization: templateLook(templateId) }))
    await dispatch(saveNow())
    if (getState().resume.saveFailed) return rejectWithValue("Couldn't save the new template.")
  }
)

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
      state.editRevision += 1
    },
    prepare: (payload: P) => ({ payload, meta: { editedAt: new Date().toISOString() } }),
  }
}

function resetActive(state: ResumeState, resume: Resume | null) {
  state.activeResume = resume
  state.editRevision = 0
  state.savedRevision = 0
  state.saveFailed = false
}

function applyStoredUpdate(state: ResumeState, result: { resume: Resume; revision: number | null } | null) {
  if (!result) return
  const { resume, revision } = result
  state.resumes = state.resumes.map((r) => (r.id === resume.id ? toSummary(resume) : r))
  if (state.activeResume?.id === resume.id) {
    // Only copy the metadata: edits made while the request was in flight stay in place.
    state.activeResume.title = resume.title
    state.activeResume.status = resume.status
    if (revision !== null) state.savedRevision = Math.max(state.savedRevision, revision)
  }
}

type ItemOf<K extends RepeatableKey> = ResumeData[K][number]

const resumeSlice = createSlice({
  name: "resume",
  initialState,
  reducers: {
    clearActive: (state) => resetActive(state, null),

    applyTemplate: editActive<{ templateId: TemplateId; customization: Partial<CustomizationConfig> }>(
      (draft, { templateId, customization }) => {
        draft.templateId = templateId
        Object.assign(draft.customization, customization)
      }
    ),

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
        resetActive(state, action.payload)
        state.isResumeLoading = false
      })
      .addCase(loadResume.rejected, (state) => {
        resetActive(state, null)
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
        if (state.activeResume?.id === action.payload) resetActive(state, null)
      })
      .addCase(rename.fulfilled, (state, action) => applyStoredUpdate(state, action.payload))
      .addCase(setStatus.fulfilled, (state, action) => applyStoredUpdate(state, action.payload))
      .addCase(saveActiveResume.pending, (state) => {
        state.isSaving = true
      })
      .addCase(saveActiveResume.fulfilled, (state, action) => {
        state.isSaving = false
        if (!action.payload) return
        state.lastSavedAt = action.payload.savedAt
        state.savedRevision = Math.max(state.savedRevision, action.payload.revision)
        state.saveFailed = false
      })
      .addCase(saveActiveResume.rejected, (state, action) => {
        state.isSaving = false
        if (action.payload) state.saveFailed = true
      })
  },
})

export const resumeReducer = resumeSlice.reducer

const { actions } = resumeSlice

const { applyTemplate } = actions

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
  actions.applyTemplate,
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
