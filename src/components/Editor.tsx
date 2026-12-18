import { useEffect, useMemo, useRef, useState } from 'react'
import type { Song, SongDraft } from '../types'
import { clearEditorDraft, editorDraftKey, loadEditorDraft, saveEditorDraft } from '../lib/editorDraft'
import { ChevronDownIcon, TrashIcon } from './Icons'

type Props = {
  song?: Song | null
  knownTags: string[]
  onSave: (draft: SongDraft) => Promise<void>
  onDelete?: (id: string) => Promise<void>
  onClose: () => void
}

function sameTags(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((tag, index) => tag === b[index])
}

function wordLabel(lyrics: string): string {
  const text = lyrics.trim()
  if (text === '') return 'Sin letra todavía'
  const count = text.split(/\s+/).length
  return `${count} ${count === 1 ? 'palabra' : 'palabras'}`
}

export function Editor({ song, knownTags, onSave, onDelete, onClose }: Props) {
  const draftKey = editorDraftKey(song?.id)
  const savedTitle = song?.title ?? ''
  const savedArtist = song?.artist ?? ''
  const savedTags = song?.tags ?? []
  const savedLyrics = song?.lyrics ?? ''

  // A saved draft wins over the stored lyric when the editor opens, so closing
  // without saving never loses what was typed.
  const [draft] = useState(() => loadEditorDraft(draftKey))
  const [title, setTitle] = useState(draft?.title ?? savedTitle)
  const [artist, setArtist] = useState(draft?.artist ?? savedArtist)
  const [tags, setTags] = useState<string[]>(draft?.tags ?? savedTags)
  const [lyrics, setLyrics] = useState(draft?.lyrics ?? savedLyrics)
  // The data panel starts folded when editing an existing lyric; a new lyric
  // needs its title first, so the fields show up right away.
  const [metaOpen, setMetaOpen] = useState(!song)
  const [newTag, setNewTag] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [failedSave, setFailedSave] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const focusTitleOnOpen = useRef(false)

  const dirty = title !== savedTitle || artist !== savedArtist || lyrics !== savedLyrics || !sameTags(tags, savedTags)

  useEffect(() => {
    if (dirty) saveEditorDraft(draftKey, { title, artist, tags, lyrics })
    else clearEditorDraft(draftKey)
  }, [dirty, draftKey, title, artist, tags, lyrics])

  useEffect(() => {
    if (!song) {
      titleRef.current?.focus()
      titleRef.current?.select()
    }
  }, [song])

  useEffect(() => {
    if (!metaOpen || !focusTitleOnOpen.current) return
    focusTitleOnOpen.current = false
    titleRef.current?.focus()
  }, [metaOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const suggestions = useMemo(() => [...tags, ...knownTags.filter((tag) => !tags.includes(tag))], [tags, knownTags])

  const toggleTag = (tag: string) => {
    setError(null)
    setTags((current) => (current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]))
  }

  const addTag = () => {
    const value = (newTag ?? '').trim()
    if (value === '') return
    if (!tags.includes(value)) setTags([...tags, value])
    setNewTag('')
  }

  const submit = async () => {
    if (saving) return
    if (title.trim() === '') {
      setError('La letra necesita un título.')
      setFailedSave(false)
      if (metaOpen) titleRef.current?.focus()
      else {
        focusTitleOnOpen.current = true
        setMetaOpen(true)
      }
      return
    }
    const next: SongDraft = {
      id: song?.id,
      title,
      artist,
      lyrics,
      tags,
    }
    setSaving(true)
    setError(null)
    setFailedSave(false)
    try {
      await onSave(next)
      clearEditorDraft(draftKey)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      setFailedSave(true)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!song || !onDelete) return
    if (!window.confirm(`¿Borrar “${song.title}”? No se puede deshacer.`)) return
    setSaving(true)
    try {
      await onDelete(song.id)
      clearEditorDraft(draftKey)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      setSaving(false)
    }
  }

  const summarySubtitle = `${artist.trim() === '' ? 'Sin artista' : artist.trim()} · ${
    tags.length > 0 ? tags.join(', ') : 'Sin etiquetas'
  }`

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="dialog editor" role="dialog" aria-modal="true" aria-label={song ? 'Editar letra' : 'Nueva letra'}>
        <header className="ed-head">
          <button type="button" className="btn ghost ed-action" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <h2 className="ed-title">{song ? 'Editar letra' : 'Nueva letra'}</h2>
          <button type="button" className="btn primary ed-action" onClick={submit} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </header>

        <div className="meta-fold">
          <button
            type="button"
            className="meta-summary"
            aria-expanded={metaOpen}
            aria-controls="song-meta"
            onClick={() => setMetaOpen((open) => !open)}
          >
            <span className="sum">
              <b>{title.trim() === '' ? 'Sin título' : title}</b>
              <span>{summarySubtitle}</span>
            </span>
            <span className="edit">
              {metaOpen ? 'Listo' : 'Editar datos'}
              <span className="chev">
                <ChevronDownIcon size={14} />
              </span>
            </span>
          </button>

          {metaOpen && (
            <div className="meta-fields" id="song-meta">
              <div className="field">
                <label htmlFor="song-title">Título</label>
                <input
                  id="song-title"
                  ref={titleRef}
                  value={title}
                  onChange={(event) => {
                    setError(null)
                    setTitle(event.target.value)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void submit()
                  }}
                  placeholder="Nombre de la canción"
                />
              </div>
              <div className="field">
                <label htmlFor="song-artist">Artista</label>
                <input
                  id="song-artist"
                  value={artist}
                  onChange={(event) => setArtist(event.target.value)}
                  placeholder="Quién la canta"
                />
              </div>
              <div className="field">
                <span className="field-label" id="song-tags-label">
                  Etiquetas
                </span>
                <div className="tag-row" role="group" aria-labelledby="song-tags-label">
                  {suggestions.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="chip"
                      aria-pressed={tags.includes(tag)}
                      onClick={() => toggleTag(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                  {newTag === null ? (
                    <button type="button" className="chip add" onClick={() => setNewTag('')}>
                      + Nueva
                    </button>
                  ) : (
                    <div className="tag-new">
                      <input
                        aria-label="Nueva etiqueta"
                        value={newTag}
                        onChange={(event) => setNewTag(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            addTag()
                          } else if (event.key === 'Escape') {
                            event.stopPropagation()
                            setNewTag(null)
                          }
                        }}
                        placeholder="Nombre de la etiqueta"
                        autoFocus
                      />
                      <button type="button" className="btn small" onClick={addTag}>
                        Agregar
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {song && onDelete && (
                <button type="button" className="btn danger editor-delete" onClick={remove} disabled={saving}>
                  <TrashIcon size={14} /> Borrar letra
                </button>
              )}
            </div>
          )}
        </div>

        <div className="lyric-wrap">
          <textarea
            id="song-lyrics"
            className="lyric-input"
            aria-label="Letra"
            value={lyrics}
            onChange={(event) => {
              setError(null)
              setLyrics(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void submit()
            }}
            placeholder="Pegá o escribí la letra. Los saltos de línea se respetan."
            spellCheck={false}
          />
        </div>

        <div className="ed-foot">
          {error ? (
            <div className="ed-error" role="alert">
              <span>{error}</span>
              {failedSave && (
                <button type="button" className="ed-retry" onClick={() => void submit()} disabled={saving}>
                  Reintentar
                </button>
              )}
            </div>
          ) : (
            <>
              <span className="count">{wordLabel(lyrics)}</span>
              <span className="state" data-dirty={dirty ? 'true' : 'false'}>
                <i />
                {dirty ? 'Borrador guardado' : 'Sin cambios'}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
