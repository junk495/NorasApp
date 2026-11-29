import { addCardsToProfile, cardsToVocabulary, type SimpleCard } from './export'

export interface RepoVocabularyFile {
  user: string
  cards: SimpleCard[]
}

export type RepoSyncResult =
  | { status: 'ok'; added: number; skipped: number }
  | { status: 'no-match'; expectedUser: string; profileName: string }
  | { status: 'error'; message: string }

/** Shared vocabulary file, served from the built app (public/vocabulary/vocabulary.json). */
export const REPO_VOCAB_URL = `${import.meta.env.BASE_URL}vocabulary/vocabulary.json`

/**
 * Fetches the shared vocabulary file and, only if its `user` matches the given
 * profile name, adds its cards to that profile (skipping duplicates).
 */
export async function syncRepoVocabulary(profileName: string, profileId: number): Promise<RepoSyncResult> {
  let parsed: unknown
  try {
    const res = await fetch(REPO_VOCAB_URL, { cache: 'no-store' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    parsed = await res.json()
  } catch (e) {
    return { status: 'error', message: e instanceof Error ? e.message : 'Could not reach the repository.' }
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return { status: 'error', message: 'Invalid vocabulary file.' }
  }

  const file = parsed as Partial<RepoVocabularyFile>
  if (typeof file.user !== 'string' || !Array.isArray(file.cards)) {
    return { status: 'error', message: 'Invalid vocabulary file.' }
  }

  if (file.user.trim().toLowerCase() !== profileName.trim().toLowerCase()) {
    return { status: 'no-match', expectedUser: file.user, profileName }
  }

  const { valid } = cardsToVocabulary(file.cards, profileId)
  const { added, skipped } = await addCardsToProfile(valid)
  return { status: 'ok', added, skipped }
}
