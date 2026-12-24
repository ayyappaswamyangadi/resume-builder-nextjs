"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { ArrowLeft, Search, X } from "lucide-react"
import { AppTopbar } from "@/components/layout/AppTopbar"
import { TemplateCard } from "@/components/gallery/TemplateCard"
import { GuestModeDialog } from "@/components/auth/GuestModeDialog"
import { GuestNotice } from "@/components/auth/GuestNotice"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TEMPLATE_LIST } from "@/lib/templates/registry"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { changeTemplate, createNew } from "@/store/resumeSlice"
import type { TemplateCategory } from "@/types/template"
import type { TemplateId } from "@/types/resume"

type PhotoFilter = "all" | "photo" | "no-photo"

const CATEGORIES: TemplateCategory[] = Array.from(new Set(TEMPLATE_LIST.flatMap((t) => t.categories))).sort()

function TemplatesContent() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const status = useAppSelector((s) => s.auth.status)
  const isLoggedInLayout = status === "authenticated" || status === "guest"

  // Opened from the builder's "Change template" button: switch that resume instead of creating one.
  const resumeId = useSearchParams().get("resumeId")
  const isChangeMode = Boolean(resumeId) && isLoggedInLayout
  const currentTemplateId = useAppSelector((s) =>
    s.resume.activeResume?.id === resumeId ? s.resume.activeResume?.templateId : undefined
  )

  const [creatingId, setCreatingId] = React.useState<TemplateId | null>(null)
  const [pendingTemplateId, setPendingTemplateId] = React.useState<TemplateId | null>(null)
  const [query, setQuery] = React.useState("")
  const [category, setCategory] = React.useState<TemplateCategory | null>(null)
  const [photoFilter, setPhotoFilter] = React.useState<PhotoFilter>("all")

  const visibleTemplates = React.useMemo(() => {
    const needle = query.trim().toLowerCase()
    return TEMPLATE_LIST.filter((t) => {
      if (category && !t.categories.includes(category)) return false
      if (photoFilter === "photo" && !t.hasPhoto) return false
      if (photoFilter === "no-photo" && t.hasPhoto) return false
      if (!needle) return true
      return [t.name, t.description, ...t.categories].some((text) => text.toLowerCase().includes(needle))
    })
  }, [query, category, photoFilter])

  const hasFilters = query !== "" || category !== null || photoFilter !== "all"

  function clearFilters() {
    setQuery("")
    setCategory(null)
    setPhotoFilter("all")
  }

  function handleSelect(templateId: TemplateId) {
    if (status === "loading" || creatingId) return
    if (status === "signed-out") {
      setPendingTemplateId(templateId)
      return
    }
    if (isChangeMode && resumeId) {
      switchTemplate(resumeId, templateId)
      return
    }
    createAndOpen(templateId)
  }

  async function createAndOpen(templateId: TemplateId) {
    setCreatingId(templateId)
    try {
      const resume = await dispatch(createNew({ templateId })).unwrap()
      router.push(`/builder?resumeId=${resume.id}`)
    } catch {
      toast.error("Couldn't create the resume. Please try again.")
      setCreatingId(null)
    }
  }

  async function switchTemplate(id: string, templateId: TemplateId) {
    if (templateId === currentTemplateId) {
      router.push(`/builder?resumeId=${id}`)
      return
    }
    setCreatingId(templateId)
    try {
      await dispatch(changeTemplate({ resumeId: id, templateId })).unwrap()
      router.push(`/builder?resumeId=${id}`)
    } catch {
      toast.error("Couldn't switch the template. Please try again.")
      setCreatingId(null)
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      {isLoggedInLayout && <AppTopbar />}
      <GuestNotice />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-1">
          {isChangeMode && (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 mb-1 w-fit"
              render={<Link href={`/builder?resumeId=${resumeId}`} />}
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to editor
            </Button>
          )}
          <h1 className="text-2xl font-semibold tracking-tight">{isChangeMode ? "Change template" : "Templates"}</h1>
          <p className="text-sm text-muted-foreground">
            {isChangeMode
              ? "Pick a new look for your resume. Your content stays exactly as it is; colors and fonts switch to the new template."
              : "50 professionally designed templates — pick one to start building. All free, forever — sign up to save your work, or try it as a guest."}
          </p>
        </div>

        <div className="mb-6 flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative sm:max-w-xs sm:flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search templates"
                aria-label="Search templates"
                className="pl-8"
              />
            </div>
            <div className="flex gap-1" role="group" aria-label="Photo">
              {(
                [
                  ["all", "All"],
                  ["photo", "With photo"],
                  ["no-photo", "No photo"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  size="sm"
                  variant={photoFilter === value ? "secondary" : "ghost"}
                  aria-pressed={photoFilter === value}
                  onClick={() => setPhotoFilter(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
            <Button
              size="sm"
              variant={category === null ? "secondary" : "outline"}
              aria-pressed={category === null}
              onClick={() => setCategory(null)}
            >
              All categories
            </Button>
            {CATEGORIES.map((c) => (
              <Button
                key={c}
                size="sm"
                variant={category === c ? "secondary" : "outline"}
                aria-pressed={category === c}
                onClick={() => setCategory(category === c ? null : c)}
              >
                {c}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            Showing {visibleTemplates.length} of {TEMPLATE_LIST.length} templates
          </p>
        </div>

        {visibleTemplates.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-16 text-center">
            <p className="text-sm text-muted-foreground">No templates match these filters.</p>
            <Button variant="outline" size="sm" onClick={clearFilters}>
              <X className="size-4" aria-hidden="true" />
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleTemplates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                onSelect={() => handleSelect(template.id)}
                isCreating={creatingId === template.id}
                isCurrent={isChangeMode && template.id === currentTemplateId}
                actionLabel={isChangeMode ? "Switch to this template" : undefined}
              />
            ))}
          </div>
        )}
        {hasFilters && visibleTemplates.length > 0 && (
          <div className="mt-6 flex justify-center">
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="size-4" aria-hidden="true" />
              Clear filters
            </Button>
          </div>
        )}
      </main>

      <GuestModeDialog
        open={pendingTemplateId !== null}
        onOpenChange={(open) => !open && setPendingTemplateId(null)}
        onContinue={() => pendingTemplateId && createAndOpen(pendingTemplateId)}
      />
    </div>
  )
}

export default function TemplatesPage() {
  return (
    <React.Suspense fallback={null}>
      <TemplatesContent />
    </React.Suspense>
  )
}
