"use client"

import Link from "next/link"
import { AlertTriangle, Cloud, Download, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAppDispatch } from "@/store/hooks"
import { continueAsGuest } from "@/store/authSlice"

const NOTES = [
  {
    icon: AlertTriangle,
    text: "Your work is kept only in this browser tab. Refreshing is fine, but you'll lose it when you close the tab.",
  },
  {
    icon: XCircle,
    text: "Nothing is saved to an account, and you can't get it back later or on another device.",
  },
  {
    icon: Download,
    text: "Download your resume as a PDF before you close the tab.",
  },
  {
    icon: Cloud,
    text: "Sign in at any time during this session to save everything you've made so far to your account.",
  },
]

/** Explains what guest mode means, then starts a guest session on confirmation. */
export function GuestModeDialog({
  open,
  onOpenChange,
  onContinue,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onContinue: () => void
}) {
  const dispatch = useAppDispatch()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Continue as a guest?</DialogTitle>
          <DialogDescription>
            You can use every feature without an account, but your progress is only saved for this session.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-3 text-sm">
          {NOTES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-3">
              <Icon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="outline" render={<Link href="/signup" />}>
            Create a free account
          </Button>
          <Button
            onClick={() => {
              dispatch(continueAsGuest())
              onOpenChange(false)
              onContinue()
            }}
          >
            I understand, continue as guest
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
