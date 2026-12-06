const WORD = /[\p{L}\p{N}]/u

/** Lowercases one character and drops its diacritics ("Ñ" -> "n", "á" -> "a"). */
export function normalizeChar(char: string): string {
  return char
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u00ba\u00aa]/g, '') // ordinal indicators are typography, not words
}

/**
 * Search form of a text: lowercase, accent-free, punctuation collapsed to
 * single spaces. Applied per character so ranges can be mapped back to the
 * original string (see `matchRanges`).
 */
export function normalize(text: string): string {
  const out: string[] = []
  let pendingSpace = false
  for (const char of text) {
    const folded = normalizeChar(char)
    if (folded === '') continue
    if (WORD.test(folded)) {
      if (pendingSpace && out.length > 0) out.push(' ')
      pendingSpace = false
      out.push(folded)
    } else {
      pendingSpace = true
    }
  }
  return out.join('')
}

export function tokenize(text: string): string[] {
  const norm = normalize(text)
  return norm === '' ? [] : norm.split(' ')
}
