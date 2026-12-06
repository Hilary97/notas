export type Theme = 'dark' | 'light'

export type Prefs = {
  fontSize: number
  theme: Theme
  lastSongId: string | null
}

export const MIN_FONT_SIZE = 15
export const MAX_FONT_SIZE = 30

const KEY = 'letras.prefs'

export const defaultPrefs: Prefs = { fontSize: 19, theme: 'dark', lastSongId: null }

function clampSize(size: number): number {
  if (!Number.isFinite(size)) return defaultPrefs.fontSize
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(size)))
}

export function loadPrefs(): Prefs {
  if (typeof localStorage === 'undefined') return defaultPrefs
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Prefs> | null
    if (!raw || typeof raw !== 'object') return defaultPrefs
    return {
      fontSize: clampSize(typeof raw.fontSize === 'number' ? raw.fontSize : defaultPrefs.fontSize),
      theme: raw.theme === 'light' ? 'light' : 'dark',
      lastSongId: typeof raw.lastSongId === 'string' ? raw.lastSongId : null,
    }
  } catch {
    return defaultPrefs
  }
}

export function savePrefs(prefs: Prefs): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...prefs, fontSize: clampSize(prefs.fontSize) }))
  } catch {
    // A full or disabled storage must never break reading lyrics.
  }
}
