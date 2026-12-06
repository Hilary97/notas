import { useCallback, useEffect, useRef, useState } from 'react'
import type { MergeResult, SongStore } from '../lib/db'
import { songStore } from '../lib/db'
import { emptySong, type Song, type SongDraft } from '../types'

function sortByUpdated(songs: Song[]): Song[] {
  return [...songs].sort((a, b) => b.updatedAt - a.updatedAt || a.title.localeCompare(b.title))
}

export type Library = {
  songs: Song[] | null
  error: string | null
  reload: () => Promise<void>
  saveSong: (draft: SongDraft) => Promise<Song>
  deleteSong: (id: string) => Promise<void>
  deleteSongs: (ids: string[]) => Promise<Song[]>
  mergeSongs: (incoming: Song[]) => Promise<MergeResult>
}

export function useSongs(): Library {
  const [songs, setSongs] = useState<Song[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const storeRef = useRef<SongStore | null>(null)

  const getStore = useCallback(async (): Promise<SongStore> => {
    if (!storeRef.current) storeRef.current = await songStore()
    return storeRef.current
  }, [])

  const reload = useCallback(async () => {
    try {
      const store = await getStore()
      setSongs(sortByUpdated(await store.list()))
      setError(null)
    } catch (cause) {
      setError(`No pude abrir la biblioteca: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  }, [getStore])

  useEffect(() => {
    void reload()
  }, [reload])

  const saveSong = useCallback(
    async (draft: SongDraft) => {
      const store = await getStore()
      const previous = draft.id ? await store.get(draft.id) : undefined
      const song: Song = {
        ...emptySong(draft),
        createdAt: previous?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
      }
      await store.put(song)
      setSongs((current) => sortByUpdated([...(current ?? []).filter((item) => item.id !== song.id), song]))
      return song
    },
    [getStore],
  )

  const deleteSong = useCallback(
    async (id: string) => {
      const store = await getStore()
      await store.del(id)
      setSongs((current) => (current ?? []).filter((item) => item.id !== id))
    },
    [getStore],
  )

  const deleteSongs = useCallback(
    async (ids: string[]) => {
      const store = await getStore()
      const doomed = await Promise.all(ids.map((id) => store.get(id)))
      const removed = doomed.filter((song): song is Song => !!song)
      await store.bulkDelete(removed.map((song) => song.id))
      setSongs((current) => (current ?? []).filter((item) => !removed.some((gone) => gone.id === item.id)))
      return removed
    },
    [getStore],
  )

  const mergeSongs = useCallback(
    async (incoming: Song[]) => {
      const store = await getStore()
      const result = await store.bulkMerge(incoming)
      if (result.added > 0 || result.updated > 0) {
        setSongs(sortByUpdated(await store.list()))
      }
      return result
    },
    [getStore],
  )

  return { songs, error, reload, saveSong, deleteSong, deleteSongs, mergeSongs }
}
