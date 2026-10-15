import { NullResumeRepository } from "@/services/repository/null-repository"
import { FirestoreResumeRepository } from "@/services/repository/firestore-repository"
import { SessionResumeRepository, importGuestResumes } from "@/services/repository/session-repository"
import type { ResumeRepository } from "@/services/repository/types"

export { NullResumeRepository, FirestoreResumeRepository, SessionResumeRepository, importGuestResumes }
export type { ResumeRepository }

export type RepositoryOwner = { kind: "account"; uid: string } | { kind: "guest" } | null

export function createRepository(owner: RepositoryOwner): ResumeRepository {
  if (owner?.kind === "account") return new FirestoreResumeRepository(owner.uid)
  if (owner?.kind === "guest") return new SessionResumeRepository()
  return new NullResumeRepository()
}
