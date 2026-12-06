import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DownloadIcon, PlusIcon, SearchIcon, ThemeIcon, XIcon } from './components/Icons'
import { Reader } from './components/Reader'
import { SongList } from './components/SongList'
import { useSongs } from './hooks/useSongs'
import { serializeBackup } from './lib/backup'
import { downloadFile, todayStamp } from './lib/download'
import { loadPrefs, savePrefs, type Prefs } from './lib/prefs'
import { buildIndex, search } from './lib/search'

type MobileView = 'list' | 'reader'

export default function App() {
  const { songs, error } = useSongs()
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(prefs.lastSongId)
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [mobileView, setMobileView] = useState<MobileView>('list')
  const [toast, setToast] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const index = useMemo(() => buildIndex(songs ?? []), [songs])
  const hits = useMemo(() => search(index, query), [index, query])
  const visible = useMemo(
    () => (tagFilter ? hits.filter((hit) => hit.song.tags.includes(tagFilter)) : hits),
    [hits, tagFilter],
  )
  const tags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const song of songs ?? []) for (const tag of song.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([tag]) => tag)
  }, [songs])

  const selected = useMemo(
    () => (selectedId ? (songs ?? []).find((song) => song.id === selectedId) ?? null : null),
    [songs, selectedId],
  )
  const activeTerms = useMemo(
    () => visible.find((hit) => hit.song.id === selectedId)?.matched ?? [],
    [visible, selectedId],
  )

  useEffect(() => {
    savePrefs(prefs)
    const root = document.documentElement
    root.dataset.theme = prefs.theme
    root.style.setProperty('--lyrics-size', `${prefs.fontSize}px`)
  }, [prefs])

  useEffect(() => {
    if (selectedId) setPrefs((current) => (current.lastSongId === selectedId ? current : { ...current, lastSongId: selectedId }))
  }, [selectedId])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  const select = useCallback((id: string) => {
    setSelectedId(id)
    setMobileView('reader')
  }, [])

  const moveSelection = useCallback(
    (delta: number) => {
      if (visible.length === 0) return
      const current = visible.findIndex((hit) => hit.song.id === selectedId)
      const next = visible[Math.min(visible.length - 1, Math.max(0, current + delta))] ?? visible[0]!
      select(next.song.id)
    },
    [visible, selectedId, select],
  )

  const exportBackup = useCallback(async () => {
    const all = songs ?? []
    downloadFile(`letras-${todayStamp()}.json`, serializeBackup(all))
    setToast(`${all.length} ${all.length === 1 ? 'letra exportada' : 'letras exportadas'}`)
  }, [songs])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      const meta = event.metaKey || event.ctrlKey

      if (event.key === '/' && !typing && !meta) {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (typing) return
      if (event.key === 'j' || event.key === 'ArrowDown') {
        event.preventDefault()
        moveSelection(1)
      } else if (event.key === 'k' || event.key === 'ArrowUp') {
        event.preventDefault()
        moveSelection(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moveSelection])

  const onSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setQuery('')
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveSelection(selected ? 1 : 0)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveSelection(-1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const first = visible[0]
      if (first) select(first.song.id)
    }
  }

  return (
    <div className="app" data-view={mobileView}>
      <aside className="sidebar">
        <div className="sidebar-head">
          <div className="brand">
            Letras <small>{songs ? songs.length : '–'}</small>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setPrefs((current) => ({ ...current, theme: current.theme === 'dark' ? 'light' : 'dark' }))}
            title="Cambiar tema"
            aria-label="Cambiar tema"
          >
            <ThemeIcon />
          </button>
          <button type="button" className="icon-btn" onClick={exportBackup} title="Exportar copia de seguridad" aria-label="Exportar">
            <DownloadIcon />
          </button>
        </div>

        <div className="search">
          <SearchIcon />
          <input
            ref={searchRef}
            type="search"
            value={query}
            placeholder="Buscar letra, título, artista…"
            aria-label="Buscar"
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
          />
          {query !== '' && (
            <button type="button" className="clear" onClick={() => setQuery('')} aria-label="Limpiar búsqueda">
              <XIcon size={14} />
            </button>
          )}
        </div>

        <div className="search-meta">
          <span>
            {visible.length} {visible.length === 1 ? 'letra' : 'letras'}
            {tagFilter ? ` en ${tagFilter}` : ''}
          </span>
          <span>{query.trim() ? 'Mejor coincidencia primero' : 'Más recientes primero'}</span>
        </div>

        {tags.length > 0 && (
          <div className="tag-filter">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="chip"
                aria-pressed={tagFilter === tag}
                onClick={() => setTagFilter((current) => (current === tag ? null : tag))}
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        <SongList
          hits={visible}
          selectedId={selectedId}
          loading={songs === null && !error}
          error={error}
          query={query}
          activeTags={tagFilter ? [tagFilter] : []}
          onSelect={select}
        />
      </aside>

      <section className="main">
        {selected ? (
          <Reader
            song={selected}
            terms={activeTerms}
            fontSize={prefs.fontSize}
            onFontSize={(fontSize) => setPrefs((current) => ({ ...current, fontSize }))}
            onBack={() => setMobileView('list')}
          />
        ) : (
          <div className="welcome">
            <h1>Tu cancionero, sin conexión</h1>
            <p>
              Todo se guarda en este dispositivo. Buscá por cualquier palabra de la letra, del título, del artista o de
              las etiquetas: los acentos y las mayúsculas no importan.
            </p>
            <p>
              Atajos: <kbd>/</kbd> para buscar, <kbd>↑</kbd> <kbd>↓</kbd> para recorrer, <kbd>Esc</kbd> para limpiar.
            </p>
            <p>
              <PlusIcon size={14} /> “Nueva” para crear una letra, “Importar” para traer tu archivo HTML.
            </p>
            {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
          </div>
        )}
        {toast && <div className="toast">{toast}</div>}
      </section>
    </div>
  )
}
