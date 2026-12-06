import { useEffect, useRef, useState } from 'react'
import type { MergeResult } from '../lib/db'
import { parseBackup } from '../lib/backup'
import { parseSongHtml, type ImportedSong } from '../lib/importHtml'
import { readImportFiles, type TaggedLyrics } from '../lib/importFiles'
import { addToDuplicateIndex, buildDuplicateIndex, findDuplicate, type DuplicateMatch } from '../lib/duplicates'
import { emptySong, type Song } from '../types'
import { UploadIcon, XIcon } from './Icons'

type Props = {
  existing: Song[]
  onImport: (songs: Song[]) => Promise<MergeResult>
  onFinish: (result: MergeResult) => void
  onClose: () => void
}

type Candidate = ImportedSong & {
  include: boolean
  duplicate: boolean
  duplicateNote?: string
  tag?: string
  existing?: Song
}

function duplicateLabel(match: DuplicateMatch): string {
  if (match.reason === 'title') return `ya está: “${match.song.title}”`
  if (match.reason === 'lyrics') return `misma letra que “${match.song.title}”`
  return `muy parecida a “${match.song.title}” (${Math.round(match.score * 100)}% igual)`
}

export function ImportDialog({ existing, onImport, onFinish, onClose }: Props) {
  const [candidates, setCandidates] = useState<Candidate[] | null>(null)
  const [strategy, setStrategy] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [pasted, setPasted] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [manualTag, setManualTag] = useState('')
  const folderRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Non-standard but widely supported attribute for picking a whole folder.
    folderRef.current?.setAttribute('webkitdirectory', '')
  }, [])

  const selectedCount = candidates?.filter((candidate) => candidate.include).length ?? 0
  const duplicateCount = candidates?.filter((candidate) => candidate.duplicate).length ?? 0

  const buildCandidates = (lyrics: TaggedLyrics[], backups: Song[]): Candidate[] => {
    // One index for this review: it grows as candidates are accepted, so a
    // note that appears twice in the same selection is caught too.
    const index = buildDuplicateIndex(existing)
    const out: Candidate[] = []
    for (const song of lyrics) {
      const match = findDuplicate(index, song)
      const accepted = !match
      if (accepted) addToDuplicateIndex(index, emptySong({ title: song.title, artist: song.artist, lyrics: song.lyrics, tags: [] }))
      out.push({ ...song, include: accepted, duplicate: !accepted, duplicateNote: match ? duplicateLabel(match) : undefined })
    }
    for (const song of backups) {
      out.push({ title: song.title, artist: song.artist, lyrics: song.lyrics, include: true, duplicate: false, existing: song })
    }
    return out
  }

  const analyzeText = (text: string) => {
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
        setStrategy(parsed.skipped > 0 ? `backup JSON · ${parsed.skipped} entradas ilegibles` : 'backup JSON')
        setCandidates(buildCandidates([], parsed.songs))
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause))
      }
      return
    }

    const parsed = parseSongHtml(text)
    if (parsed.songs.length === 0) {
      setError('No encontré letras en ese HTML. Probá pegando el texto o revisá cómo está armado el archivo.')
      return
    }
    setStrategy(parsed.strategy)
    setCandidates(buildCandidates(parsed.songs, []))
  }

  const analyzeFiles = async (files: File[]) => {
    if (files.length === 0) return
    setBusy(true)
    setError(null)

    const result = await readImportFiles(files)
    setBusy(false)

    if (result.lyrics.length === 0 && result.backups.length === 0) {
      setError(result.problems[0] ?? 'No encontré letras en esos archivos.')
      return
    }

    const parts = [result.notes.join(' + '), `${files.length} ${files.length === 1 ? 'archivo' : 'archivos'}`]
    if (result.notebooks.length > 0) parts.push(`cuadernos: ${result.notebooks.join(', ')}`)
    setStrategy(parts.join(' · '))
    setCandidates(buildCandidates(result.lyrics, result.backups))
    if (result.notebooks.length === 1) setManualTag(result.notebooks[0]!)
    if (result.problems.length > 0) {
      setError(`${result.problems.length} archivo(s) sin letras: ${result.problems.slice(0, 3).join(' · ')}`)
    }
  }

  const runImport = async () => {
    if (busy || !candidates) return
    setBusy(true)
    setError(null)
    try {
      const fallbackTags = manualTag
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
      const songs = candidates
        .filter((candidate) => candidate.include)
        .map((candidate) => {
          if (candidate.existing) return candidate.existing
          const tags = candidate.tag ? [candidate.tag] : fallbackTags
          return emptySong({ title: candidate.title, artist: candidate.artist, lyrics: candidate.lyrics, tags })
        })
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
          {!candidates && (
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
                  void analyzeFiles([...event.dataTransfer.files])
                }}
              >
                <p style={{ margin: '0 0 10px' }}>
                  <UploadIcon /> Arrastrá tus archivos: cuadernos <strong>Znote</strong> (.znote), HTML o un backup JSON
                </p>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <label className="btn" style={{ display: 'inline-flex', alignItems: 'center' }}>
                    Elegir archivos
                    <input
                      type="file"
                      multiple
                      accept=".znote,.znel,.html,.htm,.json,text/html,application/json"
                      style={{ display: 'none' }}
                      aria-label="Archivos a importar"
                      onChange={(event) => {
                        void analyzeFiles([...(event.target.files ?? [])])
                      }}
                    />
                  </label>
                  <label className="btn" style={{ display: 'inline-flex', alignItems: 'center' }}>
                    Elegir carpeta
                    <input
                      ref={folderRef}
                      type="file"
                      multiple
                      style={{ display: 'none' }}
                      aria-label="Carpeta a importar"
                      onChange={(event) => {
                        void analyzeFiles([...(event.target.files ?? [])])
                      }}
                    />
                  </label>
                </div>
                <p className="hint" style={{ margin: '10px 0 0' }}>
                  Podés elegir varios cuadernos de una vez, o la carpeta entera del cuaderno para etiquetarlos solos.
                </p>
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
                <button type="button" className="btn primary" onClick={() => analyzeText(pasted)} disabled={pasted.trim() === ''}>
                  Analizar
                </button>
              </div>
            </>
          )}

          {candidates && (
            <>
              <p className="hint" style={{ margin: 0 }}>
                Detectado: {strategy} · {selectedCount} para importar
                {duplicateCount > 0 ? ` · ${duplicateCount} ya ${duplicateCount === 1 ? 'está' : 'están'} en la biblioteca` : ''}
              </p>
              <div className="field">
                <label htmlFor="import-tag">Etiqueta de cuaderno</label>
                <input
                  id="import-tag"
                  value={manualTag}
                  onChange={(event) => setManualTag(event.target.value)}
                  placeholder="Misa, Mis Melodias…  (se aplica a las letras sin cuaderno detectado)"
                />
              </div>
              <div className="preview-list">
                {candidates.map((candidate, index) => (
                  <label className="preview-row" key={`${candidate.title}-${index}`}>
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
                      {candidate.tag && <span className="chip" style={{ marginLeft: 6 }}>{candidate.tag}</span>}
                      {candidate.duplicate && candidate.duplicateNote && (
                        <div className="hint" style={{ color: 'var(--danger)' }}>{candidate.duplicateNote}</div>
                      )}
                      <div className="hint" style={{ marginTop: 2 }}>
                        {candidate.lyrics.slice(0, 90).replace(/\n/g, ' ⏎ ')}
                        {candidate.lyrics.length > 90 ? '…' : ''}
                      </div>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}

          {error && <p style={{ color: 'var(--danger)', margin: 0 }}>{error}</p>}
        </div>

        <footer>
          {candidates && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setCandidates(null)
                setStrategy('')
                setError(null)
              }}
              disabled={busy}
            >
              Elegir otros archivos
            </button>
          )}
          <div className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="btn primary" onClick={runImport} disabled={busy || selectedCount === 0}>
            {busy ? 'Importando…' : `Importar ${selectedCount}`}
          </button>
        </footer>
      </div>
    </div>
  )
}
