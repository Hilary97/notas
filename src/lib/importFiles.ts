import { parseBackup } from './backup'
import { parseSongHtml, type ImportedSong } from './importHtml'
import { parseZnote } from './znote'
import type { Song } from '../types'

export type FileImport =
  | { kind: 'lyrics'; songs: ImportedSong[]; note: string }
  | { kind: 'backup'; songs: Song[]; note: string }

const ZNOTE = /\.(znote|znel)$/i
const JSON_BACKUP = /\.json$/i

// Older engines (and jsdom) have File but no Blob#text/arrayBuffer.
function readBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error ?? new Error(`${file.name}: no se pudo leer el archivo`))
    reader.readAsArrayBuffer(file)
  })
}

async function readText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text()
  return new TextDecoder().decode(await readBuffer(file))
}

/**
 * Reads one file the user picked: a Znote export, an HTML lyrics page or a
 * JSON backup. Anything else is treated as HTML so pasted/text exports work.
 */
export async function readImportFile(file: File): Promise<FileImport> {
  if (ZNOTE.test(file.name)) {
    const song = parseZnote(await readBuffer(file))
    if (!song) throw new Error(`${file.name}: el cuaderno no tiene una letra legible`)
    return { kind: 'lyrics', songs: [song], note: 'cuaderno Znote' }
  }

  if (JSON_BACKUP.test(file.name)) {
    const parsed = parseBackup(await readText(file))
    if (parsed.songs.length === 0) throw new Error(`${file.name}: el backup no tiene letras legibles`)
    return { kind: 'backup', songs: parsed.songs, note: 'backup JSON' }
  }

  const text = await readText(file)
  if (text.trimStart().startsWith('{')) {
    const parsed = parseBackup(text)
    if (parsed.songs.length === 0) throw new Error(`${file.name}: el backup no tiene letras legibles`)
    return { kind: 'backup', songs: parsed.songs, note: 'backup JSON' }
  }

  const parsed = parseSongHtml(text)
  if (parsed.songs.length === 0) throw new Error(`${file.name}: no encontré letras en ese HTML`)
  return { kind: 'lyrics', songs: parsed.songs, note: parsed.strategy }
}
