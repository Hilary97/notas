import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, DownloadIcon, PlusIcon, SearchIcon, ThemeIcon, TrashIcon, UploadIcon, XIcon } from './components/Icons'
import { Editor } from './components/Editor'
import { ImportDialog } from './components/ImportDialog'
import { Reader } from './components/Reader'
import { SongList } from './components/SongList'
import { useSongs } from './hooks/useSongs'
import { serializeBackup } from './lib/backup'
import { downloadFile, todayStamp } from './lib/download'
import { MAX_LIST_FONT_SIZE, MIN_LIST_FONT_SIZE, loadPrefs, savePrefs, type Prefs } from './lib/prefs'
import { buildIndex, search } from './lib/search'
import type { Song, SongDraft } from './types'

type MobileView = 'list' | 'reader'
type EditorState = { song: Song | null } | null
type Toast = { message: string; actionLabel?: string; onAction?: () => void }

export default function App() {
  const { songs, error, saveSong, deleteSong, deleteSongs, mergeSongs } = useSongs()
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(prefs.lastSongId)
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [mobileView, setMobileView] = useState<MobileView>('list')
  const [editor, setEditor] = useState<EditorState>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [searchFocused, setSearchFocused] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<Toast | null>(null)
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
    root.style.setProperty('--list-size', `${prefs.listFontSize}px`)
  }, [prefs])

  useEffect(() => {
    if (selectedId) setPrefs((current) => (current.lastSongId === selectedId ? current : { ...current, lastSongId: selectedId }))
  }, [selectedId])

  useEffect(() => {
    if (!toast) return
    // A toast with an action stays long enough to be used.
    const timer = setTimeout(() => setToast(null), toast.actionLabel ? 9000 : 2600)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    // While a text field has focus the keyboard covers the bottom of the screen.
    // Shrinking the layout to the visible viewport makes the list end right above
    // the keyboard instead of hiding behind it. With no field focused the height
    // stays fixed, so rubber-band scrolling never moves the bars.
    const viewport = window.visualViewport
    const root = document.documentElement
    const update = () => {
      const active = document.activeElement
      const typing = !!active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
      const hidden = typing && viewport ? Math.max(0, Math.min(600, window.innerHeight - viewport.height)) : 0
      root.style.setProperty('--kb', `${Math.round(hidden)}px`)
    }

    update()
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
    viewport?.addEventListener('resize', update)
    return () => {
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', update)
      viewport?.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    // Changing the filter or the query changes what "todas" means, so start over.
    setPicked(new Set())
  }, [query, tagFilter])

  const select = useCallback((id: string) => {
    // Picking a result ends the search: closing the keyboard gives the lyrics
    // back the whole screen and drops the field into the thumb zone again.
    searchRef.current?.blur()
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
    setToast({ message: `${all.length} ${all.length === 1 ? 'letra exportada' : 'letras exportadas'}` })
  }, [songs])

  const exitSelection = useCallback(() => {
    setSelecting(false)
    setPicked(new Set())
  }, [])

  const togglePick = useCallback((id: string) => {
    setPicked((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const visibleIds = useMemo(() => visible.map((hit) => hit.song.id), [visible])
  const allPicked = visibleIds.length > 0 && visibleIds.every((id) => picked.has(id))

  const toggleAllVisible = useCallback(() => {
    setPicked((current) => {
      const everyOne = visibleIds.length > 0 && visibleIds.every((id) => current.has(id))
      return everyOne ? new Set() : new Set(visibleIds)
    })
  }, [visibleIds])

  const restoreSongs = useCallback(
    async (removed: Song[]) => {
      await mergeSongs(removed)
      setToast({ message: `${removed.length} ${removed.length === 1 ? 'letra restaurada' : 'letras restauradas'}` })
    },
    [mergeSongs],
  )

  const removePicked = useCallback(async () => {
    if (picked.size === 0) return
    const where = tagFilter ? ` de «${tagFilter}»` : ''
    const count = picked.size
    if (!window.confirm(`¿Borrar ${count} ${count === 1 ? 'letra' : 'letras'}${where}?`)) return

    const ids = [...picked]
    const removed = await deleteSongs(ids)
    exitSelection()
    setSelectedId((current) => (current && ids.includes(current) ? null : current))
    setToast({
      message: `${removed.length} ${removed.length === 1 ? 'letra borrada' : 'letras borradas'}${where}`,
      actionLabel: 'Deshacer',
      onAction: () => void restoreSongs(removed),
    })
  }, [picked, tagFilter, deleteSongs, exitSelection, restoreSongs])

  const handleSave = useCallback(
    async (draft: SongDraft) => {
      const saved = await saveSong(draft)
      setEditor(null)
      select(saved.id)
      setToast({ message: draft.id ? 'Letra actualizada' : 'Letra guardada' })
    },
    [saveSong, select],
  )

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteSong(id)
      setEditor(null)
      setSelectedId((current) => (current === id ? null : current))
      setMobileView('list')
      setToast({ message: 'Letra borrada' })
    },
    [deleteSong],
  )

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
      if (event.key === 'n' && !meta) {
        event.preventDefault()
        setEditor({ song: null })
      } else if (event.key === 'e' && !meta && selected) {
        event.preventDefault()
        setEditor({ song: selected })
      } else if (event.key === 'j' || event.key === 'ArrowDown') {
        event.preventDefault()
        moveSelection(1)
      } else if (event.key === 'k' || event.key === 'ArrowUp') {
        event.preventDefault()
        moveSelection(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moveSelection, selected])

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
    <div className="app" data-view={mobileView} data-searching={searchFocused ? 'true' : undefined}>
      <aside className="sidebar">
        <div className="sidebar-head">
          <div className="brand">
            Letras <small>{songs ? songs.length : '–'}</small>
          </div>
          <div className="list-font-control" role="group" aria-label="Tamaño de los títulos">
            <button
              type="button"
              onClick={() =>
                setPrefs((current) => ({
                  ...current,
                  listFontSize: Math.max(MIN_LIST_FONT_SIZE, current.listFontSize - 1),
                }))
              }
              disabled={prefs.listFontSize <= MIN_LIST_FONT_SIZE}
              aria-label="Títulos más chicos"
              title="Títulos más chicos"
            >
              A−
            </button>
            <button
              type="button"
              onClick={() =>
                setPrefs((current) => ({
                  ...current,
                  listFontSize: Math.min(MAX_LIST_FONT_SIZE, current.listFontSize + 1),
                }))
              }
              disabled={prefs.listFontSize >= MAX_LIST_FONT_SIZE}
              aria-label="Títulos más grandes"
              title="Títulos más grandes"
            >
              A+
            </button>
          </div>
        </div>

        <div className="search">
          <SearchIcon />
          <input
            ref={searchRef}
            type="search"
            value={query}
            placeholder="Buscar en las letras…"
            aria-label="Buscar"
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
          />
          {query !== '' && (
            <button type="button" className="clear" onClick={() => setQuery('')} aria-label="Limpiar búsqueda">
              <XIcon size={20} />
            </button>
          )}
        </div>

        <div className="search-meta">
          <span>
            {selecting
              ? `${picked.size} ${picked.size === 1 ? 'seleccionada' : 'seleccionadas'}${tagFilter ? ` en «${tagFilter}»` : ''}`
              : `${visible.length} ${visible.length === 1 ? 'letra' : 'letras'}${tagFilter ? ` en ${tagFilter}` : ''}`}
          </span>
          {!selecting && visible.length > 0 && (
            <button type="button" className="link-btn" onClick={() => { setSelecting(true); setPicked(new Set()) }}>
              Seleccionar
            </button>
          )}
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
          selecting={selecting}
          picked={picked}
          onSelect={select}
          onTogglePick={togglePick}
        />

        {selecting ? (
          <nav className="action-bar" aria-label="Borrar letras">
            <button type="button" className="action" onClick={exitSelection}>
              <XIcon size={22} />
              <span>Cancelar</span>
            </button>
            <button type="button" className="action" onClick={toggleAllVisible}>
              <CheckIcon size={22} />
              <span>{allPicked ? 'Ninguna' : `Todas (${visible.length})`}</span>
            </button>
            <button
              type="button"
              className="action danger"
              onClick={() => void removePicked()}
              disabled={picked.size === 0}
              aria-label={`Borrar ${picked.size}`}
            >
              <TrashIcon size={22} />
              <span>{picked.size === 0 ? 'Borrar' : `Borrar ${picked.size}`}</span>
            </button>
          </nav>
        ) : (
        <nav className={searchFocused ? 'action-bar is-search-open' : 'action-bar'} aria-label="Acciones">
          <button
            type="button"
            className="action primary"
            onClick={() => setEditor({ song: null })}
            aria-label="Nueva letra"
          >
            <PlusIcon size={24} />
            <span>Nueva</span>
          </button>
          <button type="button" className="action" onClick={() => setImportOpen(true)} aria-label="Importar">
            <UploadIcon size={24} />
            <span>Importar</span>
          </button>
          <button type="button" className="action" onClick={exportBackup} aria-label="Exportar">
            <DownloadIcon size={24} />
            <span>Exportar</span>
          </button>
          <button
            type="button"
            className="action"
            onClick={() => setPrefs((current) => ({ ...current, theme: current.theme === 'dark' ? 'light' : 'dark' }))}
            aria-label="Cambiar tema"
          >
            <ThemeIcon size={24} />
            <span>Tema</span>
          </button>
        </nav>
        )}
      </aside>

      <section className="main">
        {selected ? (
          <Reader
            song={selected}
            terms={activeTerms}
            fontSize={prefs.fontSize}
            onFontSize={(fontSize) => setPrefs((current) => ({ ...current, fontSize }))}
            onEdit={() => setEditor({ song: selected })}
            onBack={() => setMobileView('list')}
          />
        ) : (
          <div className="welcome">
            <h1>Tu cancionero, sin conexión</h1>
            <p>
              Todo se guarda en este dispositivo. Buscá por cualquier palabra de la letra, del título, del artista o de
              las etiquetas: los acentos y las mayúsculas no importan. También por las iniciales del título: <kbd>cdl</kbd>{' '}
              para «Corazón de Luna».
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
        {toast && (
          <div className="toast" role="status">
            <span>{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button type="button" className="toast-action" onClick={toast.onAction}>
                {toast.actionLabel}
              </button>
            )}
          </div>
        )}
      </section>

      {importOpen && (
        <ImportDialog
          existing={songs ?? []}
          onImport={mergeSongs}
          onFinish={(result) => {
            setImportOpen(false)
            const total = result.added + result.updated
            setToast({ message: total === 0
                ? 'No había nada nuevo para importar'
                : `${total} ${total === 1 ? 'letra importada' : 'letras importadas'}` })
          }}
          onClose={() => setImportOpen(false)}
        />
      )}

      {editor && (
        <Editor
          key={editor.song?.id ?? 'new'}
          song={editor.song}
          knownTags={tags}
          onSave={handleSave}
          onDelete={editor.song ? handleDelete : undefined}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  )
}
