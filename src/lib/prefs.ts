export type Theme = 'dark' | 'light'

export type Prefs = {
  fontSize: number
  listFontSize: number
  theme: Theme
  lastSongId: string | null
}

export const MIN_FONT_SIZE = 16
export const MAX_FONT_SIZE = 40
// The list titles stay glanceable: they are read while scrolling, not studied.
export const MIN_LIST_FONT_SIZE = 14
export const MAX_LIST_FONT_SIZE = 26

const KEY = 'letras.prefs'

export const defaultPrefs: Prefs = { fontSize: 19, listFontSize: 18, theme: 'dark', lastSongId: null }

function clampSize(size: number): number {
  if (!Number.isFinite(size)) return defaultPrefs.fontSize
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(size)))
}

function clampListSize(size: number): number {
  if (!Number.isFinite(size)) return defaultPrefs.listFontSize
  return Math.min(MAX_LIST_FONT_SIZE, Math.max(MIN_LIST_FONT_SIZE, Math.round(size)))
}

export function loadPrefs(): Prefs {
  if (typeof localStorage === 'undefined') return defaultPrefs
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Prefs> | null
    if (!raw || typeof raw !== 'object') return defaultPrefs
    return {
      fontSize: clampSize(typeof raw.fontSize === 'number' ? raw.fontSize : defaultPrefs.fontSize),
      listFontSize: clampListSize(typeof raw.listFontSize === 'number' ? raw.listFontSize : defaultPrefs.listFontSize),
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
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...prefs, fontSize: clampSize(prefs.fontSize), listFontSize: clampListSize(prefs.listFontSize) }),
    )
  } catch {
    // A full or disabled storage must never break reading lyrics.
  }
}
