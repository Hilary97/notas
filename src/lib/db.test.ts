import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { openSongStore } from './db'
import type { Song } from '../types'

function song(over: Partial<Song> = {}): Song {
  return {
    id: 'a',
    title: 'Canción',
    artist: 'Artista',
    lyrics: 'línea uno\nlínea dos',
    tags: ['rock'],
    createdAt: 1,
    updatedAt: 1,
    ...over,
  }
}

let dbSeq = 0
const freshDb = () => openSongStore(`test-${Date.now()}-${dbSeq++}`)

describe('song store', () => {
  it('saves a song and reads it back', async () => {
    const store = await freshDb()
    await store.put(song())
    expect(await store.count()).toBe(1)
    expect(await store.get('a')).toMatchObject({ title: 'Canción', artist: 'Artista' })
    expect((await store.list()).map((s) => s.id)).toEqual(['a'])
  })

  it('updates in place on a repeated id, keeping createdAt', async () => {
    const store = await freshDb()
    await store.put(song())
    await store.put(song({ title: 'Canción 2', updatedAt: 5 }))
    const all = await store.list()
    expect(all).toHaveLength(1)
    expect(all[0]!.title).toBe('Canción 2')
    expect(all[0]!.createdAt).toBe(1)
  })

  it('deletes a song and reports a missing one', async () => {
    const store = await freshDb()
    await store.put(song())
    await store.del('a')
    expect(await store.count()).toBe(0)
    expect(await store.get('a')).toBeUndefined()
    await store.del('does-not-exist')
    expect(await store.count()).toBe(0)
  })

  it('bulk merge adds new ids, updates newer ones and never duplicates', async () => {
    const store = await freshDb()
    await store.put(song({ id: 'a', updatedAt: 1 }))
    await store.put(song({ id: 'b', title: 'Vieja', updatedAt: 9 }))

    const result = await store.bulkMerge([
      song({ id: 'b', title: 'Nueva', updatedAt: 10 }),
      song({ id: 'c', title: 'Tercera', updatedAt: 2 }),
      song({ id: 'b', title: 'Repetida dentro del mismo lote', updatedAt: 11 }),
    ])

    expect(result).toEqual({ added: 1, updated: 2, skipped: 0 })
    const all = await store.list()
    expect(all).toHaveLength(3)
    expect(all.find((s) => s.id === 'b')!.title).toBe('Repetida dentro del mismo lote')
    expect(await store.count()).toBe(3)
  })

  it('bulk merge skips incoming copies that are not newer', async () => {
    const store = await freshDb()
    await store.put(song({ id: 'a', title: 'Local', updatedAt: 10 }))
    const result = await store.bulkMerge([song({ id: 'a', title: 'Vieja', updatedAt: 3 })])
    expect(result).toEqual({ added: 0, updated: 0, skipped: 1 })
    expect((await store.get('a'))!.title).toBe('Local')
  })

  it('rejects a bulk merge that would replace a different id', async () => {
    const store = await freshDb()
    await store.put(song({ id: 'a', title: 'Local', updatedAt: 10 }))
    const result = await store.bulkMerge([song({ id: 'a', title: 'Otra', updatedAt: 10 })])
    expect(result).toEqual({ added: 0, updated: 0, skipped: 1 })
    expect((await store.get('a'))!.title).toBe('Local')
  })

  it('keeps data when the database is closed and reopened', async () => {
    const name = `test-reopen-${Date.now()}`
    const first = await openSongStore(name)
    await first.put(song())
    first.close()

    const second = await openSongStore(name)
    expect(await second.count()).toBe(1)
    second.close()
  })

  it('lists newest first and can be cleared', async () => {
    const store = await freshDb()
    await store.put(song({ id: 'old', updatedAt: 1 }))
    await store.put(song({ id: 'new', updatedAt: 2 }))
    expect((await store.list()).map((s) => s.id)).toEqual(['new', 'old'])
    await store.clear()
    expect(await store.count()).toBe(0)
  })
})
