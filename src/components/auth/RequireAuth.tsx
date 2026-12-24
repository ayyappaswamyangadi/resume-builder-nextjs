"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { useAppSelector } from "@/store/hooks"

/** Lets signed-in users and guests through; everyone else is sent to /login. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const status = useAppSelector((s) => s.auth.status)
  const router = useRouter()
  const allowed = status === "authenticated" || status === "guest"

  React.useEffect(() => {
    if (status === "signed-out") router.replace("/login")
  }, [status, router])

  if (!allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status" aria-live="polite">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Loading your account…</span>
      </div>
    )
  }

  return <>{children}</>
}
