import { useMemo, useState } from 'react'
import type { MergeResult } from '../lib/db'
import { parseBackup } from '../lib/backup'
import { parseSongHtml, type ImportedSong } from '../lib/importHtml'
import { normalize } from '../lib/normalize'
import { emptySong, type Song } from '../types'
import { UploadIcon, XIcon } from './Icons'

type Props = {
  existing: Song[]
  onImport: (songs: Song[]) => Promise<MergeResult>
  onFinish: (result: MergeResult) => void
  onClose: () => void
}

type Candidate = ImportedSong & { include: boolean; duplicate: boolean }

const songKey = (title: string, artist: string) => `${normalize(title)}|${normalize(artist)}`

export function ImportDialog({ existing, onImport, onFinish, onClose }: Props) {
  const [candidates, setCandidates] = useState<Candidate[] | null>(null)
  const [restored, setRestored] = useState<Song[] | null>(null)
  const [strategy, setStrategy] = useState<string>('')
  const [dragOver, setDragOver] = useState(false)
  const [pasted, setPasted] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const known = useMemo(() => new Set(existing.map((song) => songKey(song.title, song.artist))), [existing])
  const selectedCount = candidates ? candidates.filter((candidate) => candidate.include).length : (restored?.length ?? 0)
  const duplicateCount = candidates ? candidates.filter((candidate) => candidate.duplicate).length : 0

  const analyze = (text: string) => {
    setError(null)
    const trimmed = text.trim()
    if (trimmed === '') {
      setError('No hay contenido para importar.')
      return
    }
    if (trimmed.startsWith('{')) {
      try {
        const parsed = parseBackup(trimmed)
        if (parsed.songs.length === 0) {
          setError('El backup no tiene letras que se puedan leer.')
          return
        }
        setRestored(parsed.songs)
        setCandidates(null)
        setStrategy(
          parsed.skipped > 0
            ? `backup JSON · ${parsed.skipped} ${parsed.skipped === 1 ? 'entrada ilegible' : 'entradas ilegibles'}`
            : 'backup JSON',
        )
        return
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause))
        return
      }
    }

    const parsed = parseSongHtml(text)
    if (parsed.songs.length === 0) {
      setError('No encontré letras en ese HTML. Probá pegando el texto o revisá cómo está armado el archivo.')
      return
    }
    setRestored(null)
    setStrategy(parsed.strategy)
    setCandidates(
      parsed.songs.map((song) => {
        const duplicate = known.has(songKey(song.title, song.artist))
        return { ...song, include: !duplicate, duplicate }
      }),
    )
  }

  const readFile = async (file: File) => {
    try {
      analyze(await file.text())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  const runImport = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      if (restored) {
        const result = await onImport(restored)
        onFinish(result)
        return
      }
      const chosen = (candidates ?? []).filter((candidate) => candidate.include)
      const songs = chosen.map((candidate) =>
        emptySong({ title: candidate.title, artist: candidate.artist, lyrics: candidate.lyrics, tags: [] }),
      )
      const result = songs.length > 0 ? await onImport(songs) : { added: 0, updated: 0, skipped: 0 }
      onFinish(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      setBusy(false)
    }
  }

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Importar letras">
        <header>
          <h2>Importar letras</h2>
          <div style={{ marginLeft: 'auto' }} />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <XIcon />
          </button>
        </header>

        <div className="body">
          {!candidates && !restored && (
            <>
              <div
                className={dragOver ? 'drop over' : 'drop'}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault()
                  setDragOver(false)
                  const file = event.dataTransfer.files[0]
                  if (file) void readFile(file)
                }}
              >
                <p style={{ margin: '0 0 10px' }}>
                  <UploadIcon /> Arrastrá acá tu archivo HTML (o un backup JSON)
                </p>
                <label className="btn" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  Elegir archivo
                  <input
                    type="file"
                    accept=".html,.htm,.json,text/html,application/json"
                    style={{ display: 'none' }}
                    aria-label="Archivo a importar"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) void readFile(file)
                    }}
                  />
                </label>
              </div>

              <div className="field">
                <label htmlFor="paste-source">O pegá el contenido acá</label>
                <textarea
                  id="paste-source"
                  value={pasted}
                  onChange={(event) => setPasted(event.target.value)}
                  placeholder="<html>…</html> o el JSON del backup"
                  spellCheck={false}
                  style={{ minHeight: 140, fontFamily: 'var(--ui-font)', fontSize: 13 }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="btn primary" onClick={() => analyze(pasted)} disabled={pasted.trim() === ''}>
                  Analizar
                </button>
              </div>
            </>
          )}

          {(candidates || restored) && (
            <>
              <p className="hint" style={{ margin: 0 }}>
                Detectado: {strategy} · {selectedCount} para importar
                {duplicateCount > 0 ? ` · ${duplicateCount} ya ${duplicateCount === 1 ? 'está' : 'están'} en la biblioteca` : ''}
              </p>
              <div className="preview-list">
                {(candidates ?? restored ?? []).map((entry, index) => {
                  const candidate = candidates?.[index]
                  const title = entry.title
                  if (!candidate) {
                    return (
                      <div className="preview-row" key={`${title}-${index}`}>
                        <span className="t">{title}</span>
                      </div>
                    )
                  }
                  return (
                    <label className="preview-row" key={`${title}-${index}`}>
                      <input
                        type="checkbox"
                        checked={candidate.include}
                        onChange={(event) =>
                          setCandidates((current) =>
                            (current ?? []).map((item, i) => (i === index ? { ...item, include: event.target.checked } : item)),
                          )
                        }
                      />
                      <span style={{ minWidth: 0 }}>
                        <span className={candidate.duplicate ? 't detected' : 't'}>{candidate.title}</span>
                        {candidate.artist && <span className="a"> · {candidate.artist}</span>}
                        <div className="hint" style={{ marginTop: 2 }}>
                          {candidate.lyrics.slice(0, 90).replace(/\n/g, ' ⏎ ')}
                          {candidate.lyrics.length > 90 ? '…' : ''}
                        </div>
                      </span>
                    </label>
                  )
                })}
              </div>
            </>
          )}

          {error && <p style={{ color: 'var(--danger)', margin: 0 }}>{error}</p>}
        </div>

        <footer>
          {(candidates || restored) && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setCandidates(null)
                setRestored(null)
                setStrategy('')
              }}
              disabled={busy}
            >
              Elegir otro archivo
            </button>
          )}
          <div className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={runImport}
            disabled={busy || selectedCount === 0 || (!candidates && !restored)}
          >
            {busy ? 'Importando…' : `Importar ${selectedCount}`}
          </button>
        </footer>
      </div>
    </div>
  )
}
