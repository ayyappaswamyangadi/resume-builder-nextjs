import type { Metadata, Viewport } from "next"
import { preload } from "react-dom"
import { PRELOADED_FONT_FILES } from "@/constants/fonts"
import { AppProviders } from "@/components/providers/AppProviders"
import "./fonts.css"
import "./globals.css"

export const metadata: Metadata = {
  title: "Resume Builder — Craft a resume that gets you hired",
  description:
    "Build a professional, ATS-friendly resume in minutes with live preview, 50 designer templates, and high-quality PDF export. 100% free — just sign up.",
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  for (const href of PRELOADED_FONT_FILES) {
    preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" })
  }

  return (
    <html
      lang="en"
      className="font-app h-full antialiased"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
