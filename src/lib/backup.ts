import type { Song } from '../types'

export const BACKUP_APP = 'letras'
export const BACKUP_VERSION = 1

export type BackupParseResult = { songs: Song[]; skipped: number }

export function serializeBackup(songs: Song[]): string {
  return JSON.stringify(
    {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: Date.now(),
      songs,
    },
    null,
    2,
  )
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : ''
}

function asTime(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function asTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((tag): tag is string => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean)
}

function asSong(value: unknown): Song | null {
  if (typeof value !== 'object' || value === null) return null
  const raw = value as Record<string, unknown>
  const id = asText(raw.id)
  const title = asText(raw.title)
  if (!id || !title) return null
  const createdAt = asTime(raw.createdAt)
  return {
    id,
    title,
    artist: asText(raw.artist),
    lyrics: asText(raw.lyrics),
    tags: asTags(raw.tags),
    createdAt,
    updatedAt: asTime(raw.updatedAt) || createdAt,
  }
}

/**
 * Reads a backup document written by `serializeBackup`. Malformed songs are
 * dropped and counted instead of failing the whole restore.
 */
export function parseBackup(text: string): BackupParseResult {
  let doc: unknown
  try {
    doc = JSON.parse(text)
  } catch {
    throw new Error('invalid backup: the file is not valid JSON')
  }
  if (typeof doc !== 'object' || doc === null || !Array.isArray((doc as { songs?: unknown }).songs)) {
    throw new Error('invalid backup: expected an object with a "songs" array')
  }

  const songs: Song[] = []
  let skipped = 0
  for (const entry of (doc as { songs: unknown[] }).songs) {
    const song = asSong(entry)
    if (song) songs.push(song)
    else skipped += 1
  }
  return { songs, skipped }
}
