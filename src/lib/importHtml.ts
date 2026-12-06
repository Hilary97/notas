import { normalize } from './normalize'

export type ImportedSong = { title: string; artist: string; lyrics: string }
export type ParsedHtml = { songs: ImportedSong[]; strategy: string }

const CONTAINER_SELECTORS = [
  '[data-song]',
  '.song',
  '.songs .song-card',
  '.cancion',
  '.song-card',
  '.lyric-card',
  '.lyrics',
  '.letra',
]

const TITLE_SELECTORS = 'h1,h2,h3,h4,h5,h6,.title,.song-title,[class*="title"],[class*="titulo"]'
const ARTIST_SELECTORS = '.artist,.author,.song-artist,[class*="artist"],[class*="autor"],[class*="interprete"]'
const LYRICS_SELECTORS = 'pre,.lyrics-text,.song-lyrics,.letra-texto,[class*="lyric"],[class*="letra"]'

function collapse(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Text of a subtree with <br> and block elements turned into real newlines. */
export function extractLines(root: Element): string {
  const clone = root.cloneNode(true) as Element
  clone.querySelectorAll('script,style,noscript,template').forEach((node) => node.remove())
  clone.querySelectorAll('br').forEach((node) => node.replaceWith('\n'))
  // Block elements become paragraph breaks on both sides, so text followed by
  // a nested block never glues onto it. Runs of breaks collapse to one blank line.
  clone.querySelectorAll('p,div,li,blockquote,section,article,tr,dd').forEach((node) => {
    node.prepend('\n\n')
    node.append('\n\n')
  })
  return collapse(clone.textContent ?? '')
}

/** Reads a fragment of HTML (a note body, for example) as plain lyric lines. */
export function htmlToLyrics(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script,style,noscript,template').forEach((node) => node.remove())
  const root = doc.body ?? doc.documentElement
  return root ? extractLines(root) : ''
}

function textOf(root: Element | null): string {
  return root ? collapse(root.textContent ?? '') : ''
}

export function splitTitleArtist(raw: string): { title: string; artist: string } {
  const title = collapse(raw)
  const separators = [' – ', ' — ', ' - ', ' | ', ' por ']
  for (const separator of separators) {
    const at = title.indexOf(separator)
    if (at > 0) {
      const left = title.slice(0, at).trim()
      const right = title.slice(at + separator.length).trim()
      if (left && right) return { title: left, artist: right }
    }
  }
  return { title, artist: '' }
}

function fromContainers(doc: Document): ImportedSong[] {
  for (const selector of CONTAINER_SELECTORS) {
    const containers = [...doc.querySelectorAll(selector)].filter((node) => node.closest(selector) === node)
    if (containers.length === 0) continue

    const songs: ImportedSong[] = []
    for (const container of containers) {
      const titleNode = container.querySelector(TITLE_SELECTORS)
      const artistNode = container.querySelector(ARTIST_SELECTORS)
      const rawTitle = textOf(titleNode) || container.getAttribute('data-title') || ''
      const { title, artist: titleArtist } = splitTitleArtist(rawTitle)
      const artist = textOf(artistNode) || container.getAttribute('data-artist') || titleArtist

      const lyricsNode = container.querySelector(LYRICS_SELECTORS)
      let lyrics: string
      if (lyricsNode && lyricsNode !== titleNode && lyricsNode !== artistNode) {
        lyrics = extractLines(lyricsNode)
      } else {
        const clone = container.cloneNode(true) as Element
        clone.querySelectorAll(TITLE_SELECTORS).forEach((node) => node.remove())
        clone.querySelectorAll(ARTIST_SELECTORS).forEach((node) => node.remove())
        lyrics = extractLines(clone)
      }

      if (title) songs.push({ title, artist, lyrics })
    }
    if (songs.length > 0) return songs
  }
  return []
}

function headingLevel(node: Element): number {
  const match = /^H([1-6])$/.exec(node.tagName)
  return match ? Number(match[1]) : 0
}

function fromHeadings(doc: Document): ImportedSong[] {
  const headings = [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')]
  const songs: ImportedSong[] = []

  for (const heading of headings) {
    const level = headingLevel(heading)
    const blocks: string[] = []
    for (let node = heading.nextElementSibling; node; node = node.nextElementSibling) {
      const nextLevel = headingLevel(node)
      if (nextLevel > 0 && nextLevel <= level) break
      const text = extractLines(node)
      if (text) blocks.push(text)
    }
    const { title, artist } = splitTitleArtist(textOf(heading))
    if (title) songs.push({ title, artist, lyrics: blocks.join('\n\n').trim() })
  }
  return songs
}

function fromPreBlocks(doc: Document): ImportedSong[] {
  const songs: ImportedSong[] = []
  const pageTitle = collapse(doc.title ?? '')
  for (const pre of doc.querySelectorAll('pre')) {
    let heading: Element | null = pre.previousElementSibling
    while (heading && headingLevel(heading) === 0) heading = heading.previousElementSibling
    const { title, artist } = splitTitleArtist(textOf(heading) || pageTitle)
    const lyrics = extractLines(pre)
    if (title && lyrics) songs.push({ title, artist, lyrics })
  }
  return songs
}

function fromSinglePage(doc: Document): ImportedSong[] {
  const heading = doc.querySelector('h1') ?? doc.querySelector('h2')
  const { title, artist } = splitTitleArtist(textOf(heading) || collapse(doc.title ?? ''))
  if (!title) return []
  const root = doc.querySelector('main,article,[role="main"]') ?? doc.body
  const lyrics = root ? extractLines(root) : ''
  return lyrics ? [{ title, artist, lyrics }] : []
}

function dedupe(songs: ImportedSong[]): ImportedSong[] {
  const seen = new Set<string>()
  const out: ImportedSong[] = []
  for (const song of songs) {
    const key = `${normalize(song.title)}|${normalize(song.artist)}`
    const lyricsKey = normalize(song.lyrics).slice(0, 200)
    const full = `${key}|${lyricsKey}`
    if (seen.has(full)) continue
    seen.add(full)
    out.push(song)
  }
  return out
}

/**
 * Best-effort reader for a hand-made lyrics page: tries song containers, then
 * headings, then <pre> blocks, then a single titled page. The import UI shows
 * the result before anything is stored.
 */
export function parseSongHtml(html: string): ParsedHtml {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script,style,noscript,template,svg').forEach((node) => node.remove())

  const attempts: Array<[string, () => ImportedSong[]]> = [
    ['contenedores de canción', () => fromContainers(doc)],
    ['títulos con su letra debajo', () => fromHeadings(doc)],
    ['bloques de texto', () => fromPreBlocks(doc)],
    ['página de una sola letra', () => fromSinglePage(doc)],
  ]

  for (const [strategy, run] of attempts) {
    const songs = dedupe(run().filter((song) => song.title && song.lyrics.trim()))
    if (songs.length > 0) return { songs, strategy }
  }
  return { songs: [], strategy: 'sin coincidencias' }
}
