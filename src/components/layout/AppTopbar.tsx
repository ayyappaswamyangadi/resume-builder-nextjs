"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { FileText, KeyRound, LayoutGrid, LogIn, Loader2, LogOut, Mail, UserPlus, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ThemeToggle } from "@/components/shared/ThemeToggle"
import { SetPasswordDialog } from "@/components/auth/SetPasswordDialog"
import { ConfirmDialog } from "@/components/shared/ConfirmDialog"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { endGuestMode, signOutUser } from "@/store/authSlice"

export function AppTopbar() {
  const pathname = usePathname()
  const router = useRouter()
  const dispatch = useAppDispatch()
  const user = useAppSelector((s) => s.auth.user)
  const status = useAppSelector((s) => s.auth.status)
  const isGuest = status === "guest"
  const [isSigningOut, setIsSigningOut] = React.useState(false)
  const [setPasswordOpen, setSetPasswordOpen] = React.useState(false)
  const [endGuestOpen, setEndGuestOpen] = React.useState(false)
  const hasPassword = user?.providerIds.includes("password") ?? true

  async function handleSignOut() {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      await dispatch(signOutUser()).unwrap()
      router.replace("/login")
    } catch {
      setIsSigningOut(false)
    }
  }

  function handleEndGuest() {
    dispatch(endGuestMode())
    router.replace("/")
  }

  const initials = (user?.displayName ?? user?.email ?? "U").slice(0, 1).toUpperCase()

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
            <FileText className="size-5" aria-hidden="true" />
            <span className="hidden sm:inline">Resume Builder</span>
          </Link>
          <nav className="flex items-center gap-1">
            <Button
              variant={pathname === "/dashboard" ? "secondary" : "ghost"}
              size="sm"
              render={<Link href="/dashboard" />}
            >
              <LayoutGrid className="size-4" aria-hidden="true" />
              Dashboard
            </Button>
            <Button
              variant={pathname === "/templates" ? "secondary" : "ghost"}
              size="sm"
              render={<Link href="/templates" />}
            >
              <FileText className="size-4" aria-hidden="true" />
              Templates
            </Button>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {isGuest && (
            <Button size="sm" className="hidden sm:inline-flex" render={<Link href="/login" />}>
              <LogIn className="size-4" aria-hidden="true" />
              Sign in to save
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Account menu" />}>
              <Avatar className="size-7">
                <AvatarImage src={user?.photoURL ?? undefined} alt="" />
                <AvatarFallback>
                  {isGuest ? <UserRound className="size-4" aria-hidden="true" /> : initials}
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            {isGuest ? (
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Guest session</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/login" />}>
                  <LogIn className="size-4" aria-hidden="true" />
                  Sign in to save your work
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/signup" />}>
                  <UserPlus className="size-4" aria-hidden="true" />
                  Create a free account
                </DropdownMenuItem>
                <DropdownMenuItem render={<a href="mailto:ayyappaswamy50@gmail.com" />}>
                  <Mail className="size-4" aria-hidden="true" />
                  Support
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setEndGuestOpen(true)} variant="destructive">
                  <LogOut className="size-4" aria-hidden="true" />
                  End guest session
                </DropdownMenuItem>
              </DropdownMenuContent>
            ) : (
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="truncate">{user?.displayName ?? user?.email}</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {!hasPassword && (
                  <DropdownMenuItem onSelect={() => setSetPasswordOpen(true)}>
                    <KeyRound className="size-4" aria-hidden="true" />
                    Set password
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem render={<a href="mailto:ayyappaswamy50@gmail.com" />}>
                  <Mail className="size-4" aria-hidden="true" />
                  Support
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={handleSignOut} disabled={isSigningOut} variant="destructive">
                  {isSigningOut ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="size-4" aria-hidden="true" />
                  )}
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            )}
          </DropdownMenu>
        </div>
      </div>
      <SetPasswordDialog open={setPasswordOpen} onOpenChange={setSetPasswordOpen} />
      <ConfirmDialog
        open={endGuestOpen}
        onOpenChange={setEndGuestOpen}
        title="End guest session?"
        description="All resumes you made as a guest will be permanently erased. Download any PDFs you need first."
        confirmLabel="Erase and exit"
        destructive
        onConfirm={handleEndGuest}
      />
    </header>
  )
}
