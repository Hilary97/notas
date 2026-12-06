import { parseBackup } from './backup'
import { parseSongHtml, type ImportedSong } from './importHtml'
import { parseZnote } from './znote'
import type { Song } from '../types'

export type FileImport =
  | { kind: 'lyrics'; songs: ImportedSong[]; note: string }
  | { kind: 'backup'; songs: Song[]; note: string }

export type TaggedLyrics = ImportedSong & { tag?: string }

export type BatchImport = {
  lyrics: TaggedLyrics[]
  backups: Song[]
  /** Notebook names found through their `meta.json` file. */
  notebooks: string[]
  /** Detected strategies, for the review line. */
  notes: string[]
  problems: string[]
}

type Notebook = { folder: string; name: string }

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

/** Folder segments of a picked file, from the directory input's relative path. */
function folderSegments(file: File): string[] {
  const path = file.webkitRelativePath || file.name
  return path.split('/').filter(Boolean).slice(0, -1)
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

/** A notebook folder is identified by its `meta.json`, which carries the name. */
async function notebookFrom(file: File): Promise<Notebook | null> {
  if (!JSON_BACKUP.test(file.name)) return null
  try {
    const doc = JSON.parse(await readText(file)) as Record<string, unknown> | null
    if (!doc || doc.data_type !== 'NOTEBOOK') return null
    const name = typeof doc.name === 'string' ? doc.name.trim() : ''
    const segments = folderSegments(file)
    const folder = segments[segments.length - 1]
    return name && folder ? { folder, name } : null
  } catch {
    return null
  }
}

function notebookTag(notebooks: Notebook[], segments: string[]): string | undefined {
  let best: Notebook | undefined
  for (const notebook of notebooks) {
    if (!segments.includes(notebook.folder)) continue
    if (!best || notebook.folder.length > best.folder.length) best = notebook
  }
  return best?.name
}

/**
 * Reads a whole selection at once. Notebook `meta.json` files are used to tag
 * each lyric with the notebook it came from ("Misa", "Mis Melodias"), even
 * when the user picks the parent folder of every notebook.
 */
export async function readImportFiles(files: File[]): Promise<BatchImport> {
  const result: BatchImport = { lyrics: [], backups: [], notebooks: [], notes: [], problems: [] }
  const notebooks: Notebook[] = []
  const rest: File[] = []

  for (const file of files) {
    const notebook = await notebookFrom(file)
    if (notebook) {
      notebooks.push(notebook)
      if (!result.notebooks.includes(notebook.name)) result.notebooks.push(notebook.name)
      continue
    }
    rest.push(file)
  }

  for (const file of rest) {
    try {
      const single = await readImportFile(file)
      if (!result.notes.includes(single.note)) result.notes.push(single.note)
      if (single.kind === 'backup') {
        result.backups.push(...single.songs)
        continue
      }
      const tag = notebookTag(notebooks, folderSegments(file))
      result.lyrics.push(...single.songs.map((song) => ({ ...song, tag })))
    } catch (cause) {
      result.problems.push(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return result
}
