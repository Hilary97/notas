import { useEffect, useRef, useState } from 'react'
import type { Song, SongDraft } from '../types'
import { TrashIcon, XIcon } from './Icons'

type Props = {
  song?: Song | null
  knownTags: string[]
  onSave: (draft: SongDraft) => Promise<void>
  onDelete?: (id: string) => Promise<void>
  onClose: () => void
}

export function Editor({ song, knownTags, onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(song?.title ?? '')
  const [artist, setArtist] = useState(song?.artist ?? '')
  const [tags, setTags] = useState((song?.tags ?? []).join(', '))
  const [lyrics, setLyrics] = useState(song?.lyrics ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
    titleRef.current?.select()
  }, [])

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

  const submit = async () => {
    if (saving) return
    if (title.trim() === '') {
      setError('La letra necesita un título.')
      titleRef.current?.focus()
      return
    }
    const draft: SongDraft = {
      id: song?.id,
      title,
      artist,
      lyrics,
      tags: tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    }
    setSaving(true)
    try {
      await onSave(draft)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      setSaving(false)
    }
  }

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" aria-label={song ? 'Editar letra' : 'Nueva letra'}>
        <header>
          <h2>{song ? 'Editar letra' : 'Nueva letra'}</h2>
          <div className="spacer" style={{ marginLeft: 'auto' }} />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <XIcon />
          </button>
        </header>

        <div className="body">
          <div className="field-row">
            <div className="field">
              <label htmlFor="song-title">Título</label>
              <input
                id="song-title"
                ref={titleRef}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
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
          </div>

          <div className="field">
            <label htmlFor="song-tags">Etiquetas</label>
            <input
              id="song-tags"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="rock, balada, propia…"
              list="known-tags"
            />
            <datalist id="known-tags">
              {knownTags.map((tag) => (
                <option key={tag} value={tag} />
              ))}
            </datalist>
          </div>

          <div className="field">
            <label htmlFor="song-lyrics">Letra</label>
            <textarea
              id="song-lyrics"
              value={lyrics}
              onChange={(event) => setLyrics(event.target.value)}
              placeholder="Pegá o escribí la letra. Los saltos de línea se respetan."
              spellCheck={false}
            />
          </div>

          {error && <p style={{ color: 'var(--danger)', margin: 0 }}>{error}</p>}
          <p className="hint">
            {lyrics.trim() === '' ? 'Sin letra todavía' : `${lyrics.trim().split(/\s+/).length} palabras`}
            <span className="desktop-only"> · ⌘/Ctrl + Enter para guardar · Esc para cerrar</span>
          </p>
        </div>

        <footer>
          {song && onDelete && (
            <button type="button" className="btn danger" onClick={remove} disabled={saving}>
              <TrashIcon size={14} /> Borrar
            </button>
          )}
          <div className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button type="button" className="btn primary" onClick={submit} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </footer>
      </div>
    </div>
  )
}
