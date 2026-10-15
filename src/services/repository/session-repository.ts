import { GUEST_RESUMES_KEY } from "@/lib/guest-session"
import type { Resume } from "@/types/resume"
import type { ResumeRepository } from "@/services/repository/types"

function readAll(): Record<string, Resume> {
  try {
    const raw = window.sessionStorage.getItem(GUEST_RESUMES_KEY)
    return raw ? (JSON.parse(raw) as Record<string, Resume>) : {}
  } catch {
    return {}
  }
}

function writeAll(resumes: Record<string, Resume>) {
  window.sessionStorage.setItem(GUEST_RESUMES_KEY, JSON.stringify(resumes))
}

/** Guest persistence: sessionStorage, so work survives reloads but is erased when the tab closes. */
export class SessionResumeRepository implements ResumeRepository {
  async list(): Promise<Resume[]> {
    return Object.values(readAll()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async get(id: string): Promise<Resume | null> {
    return readAll()[id] ?? null
  }

  async save(resume: Resume): Promise<void> {
    const all = readAll()
    all[resume.id] = resume
    writeAll(all)
  }

  async remove(id: string): Promise<void> {
    const all = readAll()
    delete all[id]
    writeAll(all)
  }
}

/** Copies any resumes made in guest mode into `target`, then clears them from the session. */
export async function importGuestResumes(target: ResumeRepository): Promise<number> {
  const resumes = Object.values(readAll())
  if (resumes.length === 0) return 0
  await Promise.all(resumes.map((resume) => target.save(resume)))
  window.sessionStorage.removeItem(GUEST_RESUMES_KEY)
  return resumes.length
}
