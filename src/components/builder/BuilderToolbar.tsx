"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Circle, Download, LayoutTemplate, Loader2, Palette, Settings2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getTemplate } from "@/lib/templates/registry"
import { downloadResumePdf } from "@/lib/pdf/export"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { rename, saveNow, selectHasUnsavedChanges, setStatus } from "@/store/resumeSlice"
import { AUTOSAVE_INTERVAL_OPTIONS, setAutosaveEnabled, setAutosaveIntervalMs } from "@/store/preferencesSlice"
import type { Resume } from "@/types/resume"

export function BuilderToolbar({ resume, onOpenCustomize }: { resume: Resume; onOpenCustomize: () => void }) {
  const dispatch = useAppDispatch()
  const isSaving = useAppSelector((s) => s.resume.isSaving)
  const saveFailed = useAppSelector((s) => s.resume.saveFailed)
  const hasUnsavedChanges = useAppSelector(selectHasUnsavedChanges)
  const isGuest = useAppSelector((s) => s.auth.status === "guest")
  const autosaveEnabled = useAppSelector((s) => s.preferences.autosaveEnabled)
  const autosaveIntervalMs = useAppSelector((s) => s.preferences.autosaveIntervalMs)
  const [title, setTitle] = React.useState(resume.title)
  const [isDownloading, setIsDownloading] = React.useState(false)
  const [isSavingNow, setIsSavingNow] = React.useState(false)
  const [isRenaming, setIsRenaming] = React.useState(false)
  const [isTogglingStatus, setIsTogglingStatus] = React.useState(false)

  React.useEffect(() => setTitle(resume.title), [resume.title])

  async function handleRenameBlur() {
    const trimmed = title.trim()
    if (!trimmed || trimmed === resume.title) {
      setTitle(resume.title)
      return
    }
    setIsRenaming(true)
    try {
      await dispatch(rename({ id: resume.id, title: trimmed }))
    } finally {
      setIsRenaming(false)
    }
  }

  async function handleToggleStatus() {
    setIsTogglingStatus(true)
    try {
      await dispatch(setStatus({ id: resume.id, status: resume.status === "complete" ? "draft" : "complete" }))
    } finally {
      setIsTogglingStatus(false)
    }
  }

  async function handleDownload() {
    setIsDownloading(true)
    try {
      await downloadResumePdf(resume)
    } catch (err) {
      console.error("[pdf-export]", err)
      toast.error("Couldn't generate the PDF. Please try again.")
    } finally {
      setIsDownloading(false)
    }
  }

  const handleSaveNow = React.useCallback(async () => {
    setIsSavingNow(true)
    try {
      await dispatch(saveNow())
    } finally {
      setIsSavingNow(false)
    }
  }, [dispatch])

  // Ctrl/Cmd+S saves right away instead of opening the browser's "Save page" dialog.
  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault()
        handleSaveNow()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleSaveNow])

  const saveButtonLabel = saveFailed ? "Retry save" : "Save now"
  const showSaveButton = !isSaving && (saveFailed || (hasUnsavedChanges && !autosaveEnabled))

  const template = getTemplate(resume.templateId)

  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-background/80 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-4">
      <Button variant="ghost" size="icon-sm" render={<Link href="/dashboard" aria-label="Back to dashboard" />}>
        <ArrowLeft className="size-4" aria-hidden="true" />
      </Button>

      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={handleRenameBlur}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
          if (e.key === "Escape") {
            setTitle(resume.title)
            requestAnimationFrame(() => (e.target as HTMLInputElement).blur())
          }
        }}
        maxLength={120}
        disabled={isRenaming}
        className="h-8 w-28 min-w-0 border-none bg-transparent px-1 font-medium shadow-none focus-visible:bg-muted sm:w-48"
        aria-label="Resume title"
      />

      <Badge variant="outline" className="hidden sm:inline-flex">
        {template.name}
      </Badge>

      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-xs"
        onClick={handleToggleStatus}
        disabled={isTogglingStatus}
      >
        {isTogglingStatus ? (
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="size-3" aria-hidden="true" />
        )}
        {resume.status === "complete" ? "Complete" : "Draft"}
      </Button>

      {showSaveButton ? (
        <Button
          variant="outline"
          size="sm"
          className={saveFailed ? "h-7 px-2 text-xs text-destructive" : "h-7 px-2 text-xs"}
          onClick={handleSaveNow}
          disabled={isSavingNow}
          title="Save (Ctrl/⌘ + S)"
        >
          {isSavingNow ? (
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          ) : saveFailed ? (
            <AlertCircle className="size-3" aria-hidden="true" />
          ) : (
            <Check className="size-3" aria-hidden="true" />
          )}
          {saveButtonLabel}
        </Button>
      ) : (
        <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex" role="status" aria-live="polite">
          {isSaving ? (
            <>
              <Loader2 className="size-3 animate-spin" aria-hidden="true" /> Saving…
            </>
          ) : hasUnsavedChanges ? (
            <>
              <Circle className="size-2 fill-current" aria-hidden="true" /> Unsaved changes
            </>
          ) : (
            <>
              <Check className="size-3" aria-hidden="true" /> {isGuest ? "Saved in this tab" : "Saved"}
            </>
          )}
        </span>
      )}

      <Popover>
        <PopoverTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label="Autosave settings" />}
        >
          <Settings2 className="size-4" aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="autosave-toggle" className="text-sm font-medium">
              Autosave
            </Label>
            <Switch id="autosave-toggle" checked={autosaveEnabled} onCheckedChange={(enabled) => dispatch(setAutosaveEnabled(enabled))} />
          </div>
          <p className="text-xs text-muted-foreground">
            {autosaveEnabled
              ? "Changes save automatically while you edit."
              : "Autosave is off — use Save now to keep your changes."}
          </p>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="autosave-interval" className="text-sm">
              Save frequency
            </Label>
            <Select
              value={String(autosaveIntervalMs)}
              onValueChange={(value) => dispatch(setAutosaveIntervalMs(Number(value)))}
            >
              <SelectTrigger id="autosave-interval" size="sm" disabled={!autosaveEnabled}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AUTOSAVE_INTERVAL_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={String(option.value)}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </PopoverContent>
      </Popover>

      <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
        <Button
          variant="outline"
          size="sm"
          render={<Link href={`/templates?resumeId=${resume.id}`} aria-label="Change template" />}
        >
          <LayoutTemplate className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Change template</span>
        </Button>
        <Button variant="outline" size="sm" onClick={onOpenCustomize} aria-label="Customize">
          <Palette className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Customize</span>
        </Button>
        <Button size="sm" onClick={handleDownload} disabled={isDownloading} aria-label="Download PDF">
          {isDownloading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="size-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Download PDF</span>
        </Button>
      </div>
    </div>
  )
}
