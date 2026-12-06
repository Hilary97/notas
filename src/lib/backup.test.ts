import { describe, expect, it } from 'vitest'
import { parseBackup, serializeBackup } from './backup'
import type { Song } from '../types'

function song(over: Partial<Song> = {}): Song {
  return {
    id: 'a',
    title: 'Canción',
    artist: 'Artista',
    lyrics: 'línea uno\nlínea dos',
    tags: ['rock'],
    createdAt: 1,
    updatedAt: 2,
    ...over,
  }
}

describe('backup', () => {
  it('round-trips songs through serialize and parse', () => {
    const songs = [song(), song({ id: 'b', title: 'Otra', tags: [] })]
    const parsed = parseBackup(serializeBackup(songs))
    expect(parsed.songs).toEqual(songs)
    expect(parsed.skipped).toBe(0)
  })

  it('rejects text that is not a backup document', () => {
    expect(() => parseBackup('no soy json')).toThrow(/backup/i)
    expect(() => parseBackup('{"foo":1}')).toThrow(/backup/i)
    expect(() => parseBackup('{"version":1,"songs":"nope"}')).toThrow(/backup/i)
  })

  it('keeps the valid entries and counts the malformed ones', () => {
    const doc = JSON.stringify({
      version: 1,
      songs: [
        song(),
        { id: 'sin-titulo', lyrics: 'x' },
        { id: 'b', title: 'Ok sin artista', lyrics: 'y', createdAt: 3, updatedAt: 3 },
        null,
        42,
      ],
    })
    const parsed = parseBackup(doc)
    expect(parsed.songs.map((s) => s.id)).toEqual(['a', 'b'])
    expect(parsed.skipped).toBe(3)
  })

  it('normalizes line endings, whitespace and missing tags', () => {
    const doc = JSON.stringify({
      version: 1,
      songs: [{ id: 'x', title: '  T  ', artist: '  ', lyrics: 'a\r\nb  ', createdAt: 1, updatedAt: 2 }],
    })
    const parsed = parseBackup(doc)
    expect(parsed.songs[0]).toMatchObject({ id: 'x', title: 'T', artist: '', lyrics: 'a\nb', tags: [] })
  })

  it('exports a stable envelope with a version and timestamp', () => {
    const raw = JSON.parse(serializeBackup([song()]))
    expect(raw.app).toBe('letras')
    expect(raw.version).toBe(1)
    expect(typeof raw.exportedAt).toBe('number')
    expect(raw.songs).toHaveLength(1)
  })
})
