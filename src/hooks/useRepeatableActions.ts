"use client"

import { useAppDispatch } from "@/store/hooks"
import { addItem, removeItem, reorderItems, updateItem, type RepeatableKey } from "@/store/resumeSlice"
import type { ResumeData } from "@/types/resume"

/** Binds the resume store's generic array CRUD actions to one ResumeData key, for use with <RepeatableSection>. */
export function useRepeatableActions<K extends RepeatableKey>(key: K) {
  const dispatch = useAppDispatch()

  type Item = ResumeData[K][number]

  return {
    onAdd: (item: Item) => dispatch(addItem(key, item)),
    onUpdate: (item: Item & { id: string }) => dispatch(updateItem(key, item.id, item)),
    onRemove: (id: string) => dispatch(removeItem(key, id)),
    onReorder: (items: ResumeData[K]) => dispatch(reorderItems(key, items)),
  }
}
