import type { FontFamilyId } from "@/types/resume"

// The @font-face rules and --font-* variables live in src/app/fonts.css (self-hosted, no
// build-time download from Google Fonts).

/** Latin faces to preload so the UI and resume preview don't flash fallback fonts. */
export const PRELOADED_FONT_FILES = [
  "inter-latin",
  "poppins-400-latin",
  "poppins-500-latin",
  "poppins-600-latin",
  "poppins-700-latin",
  "roboto-latin",
  "merriweather-latin",
  "lato-400-latin",
  "lato-700-latin",
  "open-sans-latin",
  "montserrat-latin",
].map((name) => `/fonts/web/${name}.woff2`)

export interface FontOption {
  id: FontFamilyId
  label: string
  cssVar: string
  /** Folder name under /public/fonts holding self-hosted TTFs for @react-pdf/renderer. */
  pdfFolder: string
  category: "sans" | "serif"
}

export const FONT_OPTIONS: FontOption[] = [
  { id: "inter", label: "Inter", cssVar: "var(--font-inter)", pdfFolder: "inter", category: "sans" },
  { id: "poppins", label: "Poppins", cssVar: "var(--font-poppins)", pdfFolder: "poppins", category: "sans" },
  { id: "roboto", label: "Roboto", cssVar: "var(--font-roboto)", pdfFolder: "roboto", category: "sans" },
  { id: "merriweather", label: "Merriweather", cssVar: "var(--font-merriweather)", pdfFolder: "merriweather", category: "serif" },
  { id: "lato", label: "Lato", cssVar: "var(--font-lato)", pdfFolder: "lato", category: "sans" },
  { id: "open-sans", label: "Open Sans", cssVar: "var(--font-open-sans)", pdfFolder: "open-sans", category: "sans" },
  { id: "montserrat", label: "Montserrat", cssVar: "var(--font-montserrat)", pdfFolder: "montserrat", category: "sans" },
]

export function getFontOption(id: FontFamilyId): FontOption {
  return FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS[0]
}
