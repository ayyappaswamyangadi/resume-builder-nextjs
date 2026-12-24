"use client"

import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { useAppSelector } from "@/store/hooks"

/** Persistent reminder that guest work is lost when the tab closes. Renders nothing for signed-in users. */
export function GuestNotice() {
  const status = useAppSelector((s) => s.auth.status)
  if (status !== "guest") return null

  return (
    <div
      role="note"
      className="flex items-start gap-2 border-b border-amber-300/60 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:items-center sm:text-sm dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 sm:mt-0" aria-hidden="true" />
      <p>
        <span className="font-medium">Guest mode:</span> your work is kept only in this tab and will be lost
        when you close it. Download your PDF before leaving, or{" "}
        <Link href="/login" className="font-medium underline underline-offset-2">
          sign in
        </Link>{" "}
        to save it to your account.
      </p>
    </div>
  )
}
