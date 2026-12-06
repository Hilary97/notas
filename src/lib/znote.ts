import { htmlToLyrics, splitTitleArtist, type ImportedSong } from './importHtml'
import { readTar } from './tar'

const UNTITLED = /^(untitled|sin titulo|sin nombre)$/

function decodeTitle(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function firstLine(lyrics: string): string {
  const line = lyrics.split('\n').find((candidate) => candidate.trim().length > 0)
  return (line ?? '').trim().slice(0, 60)
}

/**
 * Reads a Znote `Note.znel` document: the title lives in `<ZTitle>` and the
 * note body is HTML inside a CDATA block.
 */
export function parseZnel(xml: string): ImportedSong | null {
  const cdata = /<!\[CDATA\[([\s\S]*?)\]\]>/.exec(xml)
  if (!cdata?.[1]) return null
  const lyrics = htmlToLyrics(cdata[1])
  if (!lyrics) return null

  const rawTitle = decodeTitle(/<ZTitle>([\s\S]*?)<\/ZTitle>/.exec(xml)?.[1] ?? '')
  let { title, artist } = splitTitleArtist(rawTitle)
  if (!title || UNTITLED.test(title.toLowerCase())) {
    const fallback = firstLine(lyrics)
    if (!fallback) return null
    title = fallback
  }
  return { title, artist, lyrics }
}

/** Reads a `.znote` export file (tar with a `Note.znel` inside). */
export function parseZnote(buffer: ArrayBuffer): ImportedSong | null {
  const entries = readTar(buffer)
  const note = entries.find((entry) => /Note\.znel$/i.test(entry.name)) ?? entries.find((entry) => /\.znel$/i.test(entry.name))
  if (!note) return null
  return parseZnel(new TextDecoder().decode(note.data))
}
