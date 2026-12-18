export type EditorDraft = {
  title: string
  artist: string
  tags: string[]
  lyrics: string
}

// One local draft per lyric ("new" for a lyric that has not been saved yet):
// closing the editor never loses what was typed.
export function editorDraftKey(songId?: string): string {
  return `letras.editorDraft.${songId ?? 'new'}`
}

export function loadEditorDraft(key: string): EditorDraft | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<EditorDraft> | null
    if (!raw || typeof raw !== 'object') return null
    if (typeof raw.title !== 'string' || typeof raw.artist !== 'string' || typeof raw.lyrics !== 'string') return null
    if (!Array.isArray(raw.tags)) return null
    return {
      title: raw.title,
      artist: raw.artist,
      lyrics: raw.lyrics,
      tags: raw.tags.filter((tag): tag is string => typeof tag === 'string'),
    }
  } catch {
    return null
  }
}

export function saveEditorDraft(key: string, draft: EditorDraft): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(draft))
  } catch {
    // A full or disabled storage must never break editing.
  }
}

export function clearEditorDraft(key: string): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(key)
  } catch {
    // Without storage the draft simply is not kept.
  }
}
