"use client"

import { useAppDispatch } from "@/store/hooks"
import { addCustomItem, removeCustomItem, reorderCustomItems, updateCustomItem } from "@/store/resumeSlice"
import type { CustomSectionItem } from "@/types/resume"

/** Binds the resume store's custom-section-item CRUD actions to one custom section id. */
export function useCustomSectionActions(sectionId: string) {
  const dispatch = useAppDispatch()

  return {
    onAdd: (item: CustomSectionItem) => dispatch(addCustomItem({ sectionId, item })),
    onUpdate: (item: CustomSectionItem) => dispatch(updateCustomItem({ sectionId, item })),
    onRemove: (itemId: string) => dispatch(removeCustomItem({ sectionId, itemId })),
    onReorder: (items: CustomSectionItem[]) => dispatch(reorderCustomItems({ sectionId, items })),
  }
}
