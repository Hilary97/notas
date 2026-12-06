import type { Song } from '../types'
import { normalize, tokenize } from './normalize'

export type DuplicateReason = 'title' | 'lyrics' | 'similar'

export type DuplicateMatch = { song: Song; reason: DuplicateReason; score: number }

type Entry = {
  song: Song
  title: string
  artist: string
  lyricsKey: string
  tokens: Set<string>
  titleTokens: Set<string>
}

export type DuplicateIndex = {
  entries: Entry[]
  byTitle: Map<string, number[]>
  byLyrics: Map<string, number[]>
  byToken: Map<string, number[]>
}

/** A song shorter than this is never considered a lyric duplicate on its own. */
const MIN_LYRICS_KEY = 40
/** Below this many lyric tokens the fuzzy comparison is too noisy to trust. */
const MIN_TOKENS = 20
const SIMILAR_LYRICS = 0.75
const SIMILAR_TITLE = 0.75
const SIMILAR_TITLE_LYRICS = 0.4
/** Tokens present in this share of the library are useless for shortlisting. */
const COMMON_TOKEN_SHARE = 0.05
const MAX_SHORTLIST = 20

function push(map: Map<string, number[]>, key: string, value: number): void {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

function entryKey(title: string, artist: string): { title: string; artist: string } {
  return { title: normalize(title), artist: normalize(artist) }
}

function tokenSet(text: string): Set<string> {
  return new Set(tokenize(text))
}

function addEntry(index: DuplicateIndex, song: Song): void {
  const { title, artist } = entryKey(song.title, song.artist)
  const entry: Entry = {
    song,
    title,
    artist,
    lyricsKey: normalize(song.lyrics),
    tokens: tokenSet(song.lyrics),
    titleTokens: tokenSet(song.title),
  }
  const at = index.entries.push(entry) - 1
  if (title) push(index.byTitle, title, at)
  if (entry.lyricsKey.length >= MIN_LYRICS_KEY) push(index.byLyrics, entry.lyricsKey, at)
  for (const token of entry.tokens) push(index.byToken, token, at)
}

export function buildDuplicateIndex(songs: Song[]): DuplicateIndex {
  const index: DuplicateIndex = { entries: [], byTitle: new Map(), byLyrics: new Map(), byToken: new Map() }
  for (const song of songs) addEntry(index, song)
  return index
}

/** Keeps the index current so duplicates inside one batch are caught too. */
export function addToDuplicateIndex(index: DuplicateIndex, song: Song): void {
  addEntry(index, song)
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0
  const [small, large] = a.size <= b.size ? [a, b] : [b, a]
  let shared = 0
  for (const token of small) if (large.has(token)) shared += 1
  if (shared === 0) return 0
  return shared / (a.size + b.size - shared)
}

/**
 * Shortlists library songs that share unusual lyric words with the candidate.
 * Common words ("de", "la", "amor" in a love-song library) are ignored, which
 * keeps the comparison cheap on a large library.
 */
function shortlist(index: DuplicateIndex, tokens: Set<string>): number[] {
  const common = Math.max(20, Math.floor(index.entries.length * COMMON_TOKEN_SHARE))
  const hits = new Map<number, number>()
  for (const token of tokens) {
    const postings = index.byToken.get(token)
    if (!postings || postings.length > common) continue
    for (const at of postings) hits.set(at, (hits.get(at) ?? 0) + 1)
  }
  return [...hits.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_SHORTLIST)
    .map(([at]) => at)
}

/**
 * Finds the library song a candidate would duplicate: same title and artist,
 * the same lyrics under another title, or nearly the same lyrics. Returns null
 * when nothing is close enough.
 */
export function findDuplicate(
  index: DuplicateIndex,
  candidate: { title: string; artist: string; lyrics: string },
): DuplicateMatch | null {
  const { title, artist } = entryKey(candidate.title, candidate.artist)

  for (const at of index.byTitle.get(title) ?? []) {
    const entry = index.entries[at]!
    if (entry.artist === artist || entry.artist === '' || artist === '') {
      return { song: entry.song, reason: 'title', score: 1 }
    }
  }

  const lyricsKey = normalize(candidate.lyrics)
  if (lyricsKey.length >= MIN_LYRICS_KEY) {
    const sameLyrics = index.byLyrics.get(lyricsKey)
    if (sameLyrics && sameLyrics.length > 0) {
      return { song: index.entries[sameLyrics[0]!]!.song, reason: 'lyrics', score: 1 }
    }
  }

  const tokens = tokenSet(candidate.lyrics)
  if (tokens.size < MIN_TOKENS) return null
  const titleTokens = tokenSet(candidate.title)

  let best: DuplicateMatch | null = null
  for (const at of shortlist(index, tokens)) {
    const entry = index.entries[at]!
    const lyricsScore = jaccard(tokens, entry.tokens)
    const titleScore = jaccard(titleTokens, entry.titleTokens)
    const close = lyricsScore >= SIMILAR_LYRICS || (titleScore >= SIMILAR_TITLE && lyricsScore >= SIMILAR_TITLE_LYRICS)
    if (!close) continue
    if (!best || lyricsScore > best.score) {
      best = { song: entry.song, reason: 'similar', score: lyricsScore }
    }
  }
  return best
}
