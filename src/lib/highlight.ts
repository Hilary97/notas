import { normalizeChar } from './normalize'

const WORD = /[\p{L}\p{N}]/u

type Mapped = { norm: string; source: number[] }

/** Normalizes while remembering, for every normalized character, its source index. */
function normalizeWithMap(text: string): Mapped {
  const chars: string[] = []
  const source: number[] = []
  let pendingSpace = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!
    const folded = normalizeChar(char)
    if (folded === '') continue
    if (WORD.test(folded)) {
      if (pendingSpace && chars.length > 0) {
        chars.push(' ')
        source.push(i)
      }
      pendingSpace = false
      for (const piece of folded) {
        chars.push(piece)
        source.push(i)
      }
    } else {
      pendingSpace = true
    }
  }
  return { norm: chars.join(''), source }
}

/**
 * Character ranges in `text` that match any of `terms` (prefix match, accent
 * and case insensitive). Used to wrap matches in <mark> without touching the
 * original text.
 */
export function matchRanges(text: string, terms: string[]): Array<[number, number]> {
  const wanted = terms.map((term) => term.trim().toLowerCase()).filter(Boolean)
  if (wanted.length === 0 || text === '') return []

  const { norm, source } = normalizeWithMap(text)
  if (norm === '') return []

  const ranges: Array<[number, number]> = []
  for (const term of wanted) {
    let from = 0
    for (;;) {
      const at = norm.indexOf(term, from)
      if (at === -1) break
      from = at + term.length
      const before = at === 0 ? '' : norm[at - 1]!
      if (before !== '' && WORD.test(before)) continue
      const start = source[at]
      const lastNorm = at + term.length - 1
      const end = source[lastNorm]
      if (start === undefined || end === undefined) continue
      ranges.push([start, end + 1])
    }
  }

  ranges.sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = []
  for (const range of ranges) {
    const last = merged[merged.length - 1]
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else merged.push([range[0], range[1]])
  }
  return merged
}

/** Splits `text` into alternating plain/marked segments for rendering. */
export function splitByMatches(text: string, terms: string[]): Array<{ text: string; hit: boolean }> {
  const ranges = matchRanges(text, terms)
  if (ranges.length === 0) return [{ text, hit: false }]
  const parts: Array<{ text: string; hit: boolean }> = []
  let cursor = 0
  for (const [start, end] of ranges) {
    if (start > cursor) parts.push({ text: text.slice(cursor, start), hit: false })
    parts.push({ text: text.slice(start, end), hit: true })
    cursor = end
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), hit: false })
  return parts
}
