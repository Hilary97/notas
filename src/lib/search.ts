import type { Song } from '../types'
import { normalize, tokenize } from './normalize'

export const FIELD_WEIGHTS = { title: 12, artist: 8, tags: 6, body: 1 } as const
const PREFIX_FACTOR = 0.6
const AND_BONUS = 1.4
const MAX_PREFIX_TOKENS = 500
const SNIPPET_LENGTH = 160

type Field = keyof typeof FIELD_WEIGHTS
type Postings = Record<Field, string[]>
type Doc = { title: string; artist: string; tags: string; body: string }

/**
 * In-memory inverted index. Built once per song set, so a keystroke costs a
 * handful of map lookups instead of scanning every lyric.
 */
export type SearchIndex = {
  songs: Map<string, Song>
  docs: Map<string, Doc>
  postings: Map<string, Postings>
  /** Every indexed token, sorted, so prefix scans are a binary search. */
  tokens: string[]
  /** Song ids newest first, the natural order for an empty query. */
  order: string[]
}

export type SearchHit = {
  song: Song
  score: number
  snippet: string
  /** Normalized terms that produced the hit, for highlighting. */
  matched: string[]
}

export type SearchOptions = { limit?: number }

function emptyPostings(): Postings {
  return { title: [], artist: [], tags: [], body: [] }
}

export function buildIndex(songs: Song[]): SearchIndex {
  const byId = new Map<string, Song>()
  const docs = new Map<string, Doc>()
  const postings = new Map<string, Postings>()

  const addField = (id: string, field: Field, text: string) => {
    for (const token of new Set(tokenize(text))) {
      let entry = postings.get(token)
      if (!entry) {
        entry = emptyPostings()
        postings.set(token, entry)
      }
      entry[field].push(id)
    }
  }

  for (const song of songs) {
    const doc: Doc = {
      title: normalize(song.title),
      artist: normalize(song.artist),
      tags: normalize(song.tags.join(' ')),
      body: normalize(song.lyrics),
    }
    byId.set(song.id, song)
    docs.set(song.id, doc)
    addField(song.id, 'title', song.title)
    addField(song.id, 'artist', song.artist)
    addField(song.id, 'tags', song.tags.join(' '))
    addField(song.id, 'body', song.lyrics)
  }

  const order = [...songs]
    .sort((a, b) => b.updatedAt - a.updatedAt || a.title.localeCompare(b.title))
    .map((song) => song.id)

  return { songs: byId, docs, postings, tokens: [...postings.keys()].sort(), order }
}

type Term = { text: string; prefix: boolean }
type Item = { term: Term } | { phrase: string }

type ParsedQuery = { items: Item[]; terms: Term[]; phrases: string[] }

function parseQuery(query: string): ParsedQuery {
  const phrases: string[] = []
  const withoutPhrases = query.replace(/"([^"]*)"/g, (_, inner: string) => {
    const phrase = normalize(inner)
    if (phrase) phrases.push(phrase)
    return ' '
  })

  const words = tokenize(withoutPhrases)
  const typingLastWord = !/\s$/.test(withoutPhrases)
  const terms: Term[] = words.map((text, i) => ({
    text,
    // While typing, the last word is incomplete unless the user typed a space.
    prefix: typingLastWord && i === words.length - 1,
  }))

  const items: Item[] = [
    ...terms.map((term) => ({ term })),
    ...phrases.map((phrase) => ({ phrase })),
  ]
  return { items, terms, phrases }
}

function lowerBound(sorted: string[], target: string): number {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (sorted[mid]! < target) lo = mid + 1
    else hi = mid
  }
  return lo
}

function prefixTokens(index: SearchIndex, prefix: string): string[] {
  const found: string[] = []
  for (let i = lowerBound(index.tokens, prefix); i < index.tokens.length; i++) {
    const token = index.tokens[i]!
    if (!token.startsWith(prefix)) break
    found.push(token)
    if (found.length >= MAX_PREFIX_TOKENS) break
  }
  return found
}

type Scored = Map<string, number>

function termMatches(index: SearchIndex, term: Term): Scored {
  const out: Scored = new Map()
  const consider = (token: string, factor: number) => {
    const entry = index.postings.get(token)
    if (!entry) return
    for (const field of Object.keys(entry) as Field[]) {
      const weight = FIELD_WEIGHTS[field] * factor
      for (const id of entry[field]) {
        const current = out.get(id) ?? 0
        if (weight > current) out.set(id, weight)
      }
    }
  }

  consider(term.text, 1)
  if (term.prefix) {
    for (const token of prefixTokens(index, term.text)) {
      if (token !== term.text) consider(token, PREFIX_FACTOR)
    }
  }
  return out
}

function phraseMatches(index: SearchIndex, phrase: string): Scored {
  const out: Scored = new Map()
  for (const [id, doc] of index.docs) {
    let weight = 0
    if (doc.title.includes(phrase)) weight = FIELD_WEIGHTS.title + 3
    if (doc.artist.includes(phrase)) weight = Math.max(weight, FIELD_WEIGHTS.artist + 2)
    if (doc.tags.includes(phrase)) weight = Math.max(weight, FIELD_WEIGHTS.tags + 2)
    if (doc.body.includes(phrase)) weight = Math.max(weight, FIELD_WEIGHTS.body + 1)
    if (weight > 0) out.set(id, weight)
  }
  return out
}

function intersect(maps: Scored[]): Scored {
  const [first, ...rest] = maps
  if (!first) return new Map()
  const out: Scored = new Map()
  for (const [id, weight] of first) {
    let total = weight
    let inAll = true
    for (const map of rest) {
      const other = map.get(id)
      if (other === undefined) {
        inAll = false
        break
      }
      total += other
    }
    if (inAll) out.set(id, total)
  }
  return out
}

function union(maps: Scored[]): Scored {
  const out: Scored = new Map()
  for (const map of maps) {
    for (const [id, weight] of map) out.set(id, (out.get(id) ?? 0) + weight)
  }
  return out
}

function snippetFor(song: Song, terms: string[]): string {
  const lines = song.lyrics.split('\n')
  const asked = terms.filter(Boolean)
  if (asked.length > 0) {
    for (const line of lines) {
      const flat = normalize(line)
      if (flat && asked.some((term) => flat.includes(term))) {
        return truncate(line.trim())
      }
    }
  }
  const firstLine = lines.find((line) => line.trim().length > 0)
  return truncate(firstLine?.trim() ?? '')
}

function truncate(text: string): string {
  return text.length <= SNIPPET_LENGTH ? text : `${text.slice(0, SNIPPET_LENGTH - 1).trimEnd()}…`
}

/**
 * Ranks songs for a query. Every word must match when possible (AND); if that
 * yields nothing the partial matches are returned instead, so a wrong extra
 * word never hides the song the user meant. The last word matches as a prefix
 * while typing. Quoted text matches as a contiguous phrase.
 */
export function search(index: SearchIndex, query: string, options: SearchOptions = {}): SearchHit[] {
  const limit = options.limit ?? 200
  const parsed = parseQuery(query)
  const matched = [...parsed.terms.map((term) => term.text), ...parsed.phrases]

  if (parsed.items.length === 0) {
    return index.order.slice(0, limit).map((id) => ({
      song: index.songs.get(id)!,
      score: 0,
      snippet: snippetFor(index.songs.get(id)!, []),
      matched: [],
    }))
  }

  const exactMaps = parsed.items.map((item) =>
    'phrase' in item ? phraseMatches(index, item.phrase) : termMatches(index, { ...item.term, prefix: false }),
  )
  const relaxedMaps = parsed.items.map((item) =>
    'phrase' in item ? phraseMatches(index, item.phrase) : termMatches(index, item.term),
  )
  if (relaxedMaps.every((map) => map.size === 0)) return []

  // Three tiers, most precise first: every word exact, then the word being
  // typed may still be a prefix, and finally partial matches so a wrong extra
  // word never hides the song the user meant.
  const exact = intersect(exactMaps)
  const relaxed = exact.size > 0 ? exact : intersect(relaxedMaps)
  const scored = relaxed.size > 0 ? relaxed : union(relaxedMaps)
  const bonus = relaxed.size > 0 ? AND_BONUS : 1

  return [...scored.entries()]
    .map(([id, score]) => ({ id, score: score * bonus }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      const songA = index.songs.get(a.id)!
      const songB = index.songs.get(b.id)!
      return songB.updatedAt - songA.updatedAt || songA.title.localeCompare(songB.title)
    })
    .slice(0, limit)
    .map(({ id, score }) => {
      const song = index.songs.get(id)!
      return { song, score, snippet: snippetFor(song, matched), matched }
    })
}
