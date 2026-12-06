export type Song = {
  id: string
  title: string
  artist: string
  lyrics: string
  tags: string[]
  createdAt: number
  updatedAt: number
}

export type SongDraft = {
  id?: string
  title: string
  artist: string
  lyrics: string
  tags: string[]
}

export function emptySong(draft: SongDraft): Song {
  const now = Date.now()
  return {
    id: draft.id ?? newId(),
    title: draft.title.trim(),
    artist: draft.artist.trim(),
    lyrics: draft.lyrics.replace(/\r\n/g, '\n').trim(),
    tags: draft.tags.map((t) => t.trim()).filter(Boolean),
    createdAt: now,
    updatedAt: now,
  }
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}
