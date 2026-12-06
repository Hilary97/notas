import type { Song } from '../types'

const DB_NAME = 'letras'
const DB_VERSION = 1
const STORE = 'songs'
const UPDATED_INDEX = 'byUpdatedAt'

export type MergeResult = { added: number; updated: number; skipped: number }

export type SongStore = {
  list(): Promise<Song[]>
  get(id: string): Promise<Song | undefined>
  put(song: Song): Promise<void>
  del(id: string): Promise<void>
  bulkMerge(songs: Song[]): Promise<MergeResult>
  bulkDelete(ids: string[]): Promise<number>
  count(): Promise<number>
  clear(): Promise<void>
  close(): void
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('indexeddb request failed'))
  })
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('indexeddb transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('indexeddb transaction aborted'))
  })
}

function openDatabase(name: string): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available in this environment'))
  }
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      const store = db.objectStoreNames.contains(STORE)
        ? req.transaction!.objectStore(STORE)
        : db.createObjectStore(STORE, { keyPath: 'id' })
      if (!store.indexNames.contains(UPDATED_INDEX)) {
        store.createIndex(UPDATED_INDEX, 'updatedAt')
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error(`could not open database ${name}`))
    req.onblocked = () => reject(new Error(`database ${name} is blocked by another tab`))
  })
}

export async function openSongStore(name: string = DB_NAME): Promise<SongStore> {
  const db = await openDatabase(name)

  return {
    async list() {
      const tx = db.transaction(STORE, 'readonly')
      const rows = await request(tx.objectStore(STORE).index(UPDATED_INDEX).getAll() as IDBRequest<Song[]>)
      await done(tx)
      // The index yields ascending updatedAt, so the newest song is last.
      return rows.reverse()
    },

    async get(id) {
      const tx = db.transaction(STORE, 'readonly')
      const row = await request(tx.objectStore(STORE).get(id) as IDBRequest<Song | undefined>)
      await done(tx)
      return row
    },

    async put(song) {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(song)
      await done(tx)
    },

    async del(id) {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(id)
      await done(tx)
    },

    async bulkMerge(incoming) {
      const result: MergeResult = { added: 0, updated: 0, skipped: 0 }
      if (incoming.length === 0) return result

      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      for (const song of incoming) {
        const current = await request(store.get(song.id) as IDBRequest<Song | undefined>)
        if (!current) {
          store.add(song)
          result.added += 1
          continue
        }
        if (song.updatedAt > current.updatedAt) {
          // Keep the original creation time: the id identifies the same song.
          store.put({ ...song, createdAt: current.createdAt })
          result.updated += 1
        } else {
          result.skipped += 1
        }
      }
      await done(tx)
      return result
    },

    async bulkDelete(ids) {
      if (ids.length === 0) return 0
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      for (const id of ids) store.delete(id)
      await done(tx)
      return ids.length
    },

    async count() {
      const tx = db.transaction(STORE, 'readonly')
      const total = await request(tx.objectStore(STORE).count())
      await done(tx)
      return total
    },

    async clear() {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).clear()
      await done(tx)
    },

    close() {
      db.close()
    },
  }
}

let defaultStore: Promise<SongStore> | null = null

/** The app-wide store; opened once and shared by every view. */
export function songStore(): Promise<SongStore> {
  defaultStore ??= openSongStore()
  return defaultStore
}
