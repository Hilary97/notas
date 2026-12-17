export type Theme = 'dark' | 'light'

export type Prefs = {
  fontSize: number
  listFontSize: number
  theme: Theme
  lastSongId: string | null
  scrollSpeed: number
}

export const MIN_FONT_SIZE = 16
export const MAX_FONT_SIZE = 40
// The list titles stay glanceable: they are read while scrolling, not studied.
export const MIN_LIST_FONT_SIZE = 14
export const MAX_LIST_FONT_SIZE = 26
// Auto-scroll speed in pixels per second, moved in 5 px/s taps from the panel.
export const MIN_SCROLL_SPEED = 10
export const MAX_SCROLL_SPEED = 120
export const SCROLL_SPEED_STEP = 5

const KEY = 'letras.prefs'

export const defaultPrefs: Prefs = { fontSize: 19, listFontSize: 18, theme: 'dark', lastSongId: null, scrollSpeed: 30 }

function clampSize(size: number): number {
  if (!Number.isFinite(size)) return defaultPrefs.fontSize
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(size)))
}

function clampListSize(size: number): number {
  if (!Number.isFinite(size)) return defaultPrefs.listFontSize
  return Math.min(MAX_LIST_FONT_SIZE, Math.max(MIN_LIST_FONT_SIZE, Math.round(size)))
}

function clampScrollSpeed(speed: number): number {
  if (!Number.isFinite(speed)) return defaultPrefs.scrollSpeed
  return Math.min(MAX_SCROLL_SPEED, Math.max(MIN_SCROLL_SPEED, Math.round(speed)))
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
      scrollSpeed: clampScrollSpeed(typeof raw.scrollSpeed === 'number' ? raw.scrollSpeed : defaultPrefs.scrollSpeed),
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
      JSON.stringify({
        ...prefs,
        fontSize: clampSize(prefs.fontSize),
        listFontSize: clampListSize(prefs.listFontSize),
        scrollSpeed: clampScrollSpeed(prefs.scrollSpeed),
      }),
    )
  } catch {
    // A full or disabled storage must never break reading lyrics.
  }
}
