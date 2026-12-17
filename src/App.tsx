import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MoreIcon, PlusIcon, SearchIcon, UploadIcon, XIcon } from './components/Icons'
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
  const [searchOpen, setSearchOpen] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<Toast | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [fabOpen, setFabOpen] = useState(false)
  const [eventMode, setEventMode] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const fabRef = useRef<HTMLDivElement>(null)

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

  // Event mode belongs to the lyric that is open: switching songs leaves it.
  useEffect(() => {
    setEventMode(false)
  }, [selectedId])

  useEffect(() => {
    if (!toast) return
    // A toast with an action stays long enough to be used.
    const timer = setTimeout(() => setToast(null), toast.actionLabel ? 9000 : 2600)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    // While a text field has focus the keyboard covers the bottom of the screen.
    // Reserving its height keeps the last rows reachable above it. With no field
    // focused nothing is reserved, so rubber-band scrolling never moves the bars.
    const viewport = window.visualViewport
    const root = document.documentElement
    let watch = 0
    let shown = ''
    // Closing the search removes the field, and a removed node takes the focus
    // with it without dispatching any blur: a field that is no longer in the
    // document counts as none.
    const isTyping = () => {
      const active = document.activeElement
      return !!active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && document.contains(active)
    }
    const update = () => {
      const hidden = isTyping() && viewport ? Math.max(0, Math.min(600, window.innerHeight - viewport.height)) : 0
      const next = `${Math.round(hidden)}px`
      if (next === shown) return
      shown = next
      root.style.setProperty('--kb', next)
    }
    // iOS hides the keyboard from the checkmark on its own accessory bar and keeps
    // the field focused: no blur follows it, and WebKit sometimes reports the new
    // height late or not at all. Watching the field while it holds the focus is
    // what lets the reserved space go once the keyboard is really gone.
    const watchField = () => {
      update()
      if (watch) window.clearInterval(watch)
      watch = window.setInterval(update, 200)
    }
    const unwatchField = () => {
      if (watch) window.clearInterval(watch)
      watch = 0
      update()
    }

    document.addEventListener('focusin', watchField)
    document.addEventListener('focusout', unwatchField)
    viewport?.addEventListener('resize', update)
    // iOS pans the visual viewport while the keyboard is animating, and a size
    // change alone can land on the frame before the keyboard has left.
    viewport?.addEventListener('scroll', update)
    if (isTyping()) watchField()
    else update()
    return () => {
      if (watch) window.clearInterval(watch)
      document.removeEventListener('focusin', watchField)
      document.removeEventListener('focusout', unwatchField)
      viewport?.removeEventListener('resize', update)
      viewport?.removeEventListener('scroll', update)
    }
    // The field comes and goes with the search, and no event announces its
    // removal, so the measurement also runs on that change.
  }, [searchOpen])

  useEffect(() => {
    // Opening the search moves the field to the top edge and raises the
    // keyboard, so hand the caret over as soon as the field exists.
    if (searchOpen) searchRef.current?.focus()
  }, [searchOpen])

  useEffect(() => {
    // Changing the filter or the query changes what "todas" means, so start over.
    setPicked(new Set())
  }, [query, tagFilter])

  useEffect(() => {
    if (!menuOpen && !fabOpen) return
    const onPointerDown = (event: Event) => {
      const target = event.target as Node | null
      if (menuOpen && !menuRef.current?.contains(target)) setMenuOpen(false)
      if (fabOpen && !fabRef.current?.contains(target)) setFabOpen(false)
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      setFabOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onEscape)
    }
  }, [menuOpen, fabOpen])

  const select = useCallback((id: string) => {
    // Picking a result ends the search: closing the keyboard gives the lyrics
    // back the whole screen and the bar returns to the thumb corner. The query
    // stays on, so coming back to the list keeps the same results.
    setSearchOpen(false)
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
        setSearchOpen(true)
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
      if (query !== '') setQuery('')
      else setSearchOpen(false)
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
    <div
      className="app"
      data-view={mobileView}
      data-searching={searchOpen ? 'true' : undefined}
      data-event={eventMode ? 'true' : undefined}
    >
      <aside className="sidebar" data-selecting={selecting ? 'true' : undefined}>
        <div className="top-block">
          {selecting ? (
            <div className="sel-head">
              <span className="sel-count">
                {picked.size} {picked.size === 1 ? 'seleccionada' : 'seleccionadas'}
              </span>
              <div className="head-tools">
                <button type="button" className="ghost" onClick={toggleAllVisible}>
                  Todas ({visible.length})
                </button>
                <button type="button" className="ghost plain" onClick={exitSelection}>
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <div className="sidebar-head">
              <div className="brand">
                Letras <small>{songs ? songs.length : '–'}</small>
              </div>
              <div className="head-tools">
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
                {/* Exporting, the theme and selecting do not earn a permanent
                    button: they live one tap away in the corner menu. */}
                <div className="menu-wrap" ref={menuRef}>
                  <button
                    type="button"
                    className="more"
                    aria-label="Más acciones"
                    aria-expanded={menuOpen || undefined}
                    onClick={() => {
                      setFabOpen(false)
                      setMenuOpen((open) => !open)
                    }}
                  >
                    <MoreIcon size={18} />
                  </button>
                  {menuOpen && (
                    <div className="menu" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="menu-item"
                        onClick={() => {
                          setMenuOpen(false)
                          setSelecting(true)
                          setPicked(new Set())
                        }}
                      >
                        Seleccionar
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="menu-item"
                        onClick={() => {
                          setMenuOpen(false)
                          void exportBackup()
                        }}
                      >
                        Exportar
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="menu-item"
                        onClick={() => {
                          setMenuOpen(false)
                          setPrefs((current) => ({
                            ...current,
                            theme: current.theme === 'dark' ? 'light' : 'dark',
                          }))
                        }}
                      >
                        Cambiar tema
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {searchOpen && (
            <div className="search">
              <div className="search-field">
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
                />
                {query !== '' && (
                  <button type="button" className="clear" onClick={() => setQuery('')} aria-label="Limpiar búsqueda">
                    <XIcon size={20} />
                  </button>
                )}
              </div>
            </div>
          )}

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

          {!selecting && (query.trim() !== '' || tagFilter !== null) && (
            <div className="results-meta">
              {`${visible.length} ${visible.length === 1 ? 'letra' : 'letras'}${
                tagFilter ? ` en «${tagFilter}»` : ''
              }`}
            </div>
          )}
        </div>

        <div className="list-wrap">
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
        </div>

        {selecting ? (
          <div className="danger-dock" role="group" aria-label="Borrar letras">
            <button
              type="button"
              className="ghost"
              onClick={() => setPicked(new Set())}
              disabled={picked.size === 0}
            >
              Ninguna
            </button>
            <button
              type="button"
              className="danger-btn"
              onClick={() => void removePicked()}
              disabled={picked.size === 0}
              aria-label={`Borrar ${picked.size}`}
            >
              {picked.size === 0 ? 'Borrar' : `Borrar ${picked.size}`}
            </button>
          </div>
        ) : searchOpen ? (
          // Leaving the search belongs to the thumb, not the top edge: the dock
          // sits behind the keyboard while it is up, and it is the only control
          // left on screen once the keyboard goes away.
          <div className="cancel-dock">
            <button type="button" className="search-cancel" onClick={() => setSearchOpen(false)}>
              Cancelar
            </button>
          </div>
        ) : (
          // The thumb corner holds the two things reached for constantly: the
          // search bar, which lifts the field to the top edge when pressed, and
          // the floating button that opens the two ways of adding a lyric.
          <div className="bottom-dock">
            <div className="search-trigger" data-active={query.trim() !== '' ? 'true' : undefined}>
              <button
                type="button"
                className="search-open"
                aria-label="Buscar en las letras"
                onClick={() => setSearchOpen(true)}
              >
                <SearchIcon size={18} />
                <span className="search-trigger-text">
                  {query.trim() !== '' ? query : 'Buscar en las letras…'}
                </span>
              </button>
              {/* Clearing does not need the keyboard: the bar drops the filter
                  where the thumb already is. */}
              {query !== '' && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Limpiar búsqueda"
                  onClick={() => setQuery('')}
                >
                  <XIcon size={18} />
                </button>
              )}
            </div>
            <div className="fab-dock" ref={fabRef}>
              {fabOpen && (
                <>
                  <button
                    type="button"
                    className="fab-pill"
                    aria-label="Nueva letra"
                    onClick={() => {
                      setFabOpen(false)
                      setEditor({ song: null })
                    }}
                  >
                    <PlusIcon size={18} />
                    <span>Nueva</span>
                  </button>
                  <button
                    type="button"
                    className="fab-pill"
                    aria-label="Importar"
                    onClick={() => {
                      setFabOpen(false)
                      setImportOpen(true)
                    }}
                  >
                    <UploadIcon size={18} />
                    <span>Importar</span>
                  </button>
                </>
              )}
              <button
                type="button"
                className="fab"
                aria-label={fabOpen ? 'Cerrar acciones' : 'Crear o importar'}
                aria-expanded={fabOpen || undefined}
                onClick={() => {
                  setMenuOpen(false)
                  setFabOpen((open) => !open)
                }}
              >
                {fabOpen ? <XIcon size={24} /> : <PlusIcon size={26} />}
              </button>
            </div>
          </div>
        )}
      </aside>

      <section className="main">
        {selected ? (
          <Reader
            song={selected}
            terms={activeTerms}
            fontSize={prefs.fontSize}
            onFontSize={(fontSize) => setPrefs((current) => ({ ...current, fontSize }))}
            scrollSpeed={prefs.scrollSpeed}
            onScrollSpeed={(scrollSpeed) => setPrefs((current) => ({ ...current, scrollSpeed }))}
            eventMode={eventMode}
            onEventMode={setEventMode}
            onEdit={() => setEditor({ song: selected })}
            onBack={() => {
              setEventMode(false)
              setMobileView('list')
            }}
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
              <PlusIcon size={14} /> El botón redondo del rincón abre “Nueva” para crear una letra o “Importar” para
              traer tu archivo HTML.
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
