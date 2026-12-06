import { useEffect, useRef } from 'react'
import type { Song } from '../types'
import { Highlighted } from './Highlighted'
import { MAX_FONT_SIZE, MIN_FONT_SIZE } from '../lib/prefs'
import { BackIcon, EditIcon } from './Icons'

type Props = {
  song: Song
  terms: string[]
  fontSize: number
  onFontSize: (size: number) => void
  onEdit?: () => void
  onBack: () => void
}

export function Reader({ song, terms, fontSize, onFontSize, onEdit, onBack }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // The pane is reused across songs, so a lyric opened after a long one would
    // otherwise start wherever the previous reading stopped.
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [song.id])

  return (
    <>
      <div className="reader-bar">
        <button type="button" className="icon-btn mobile-back" onClick={onBack} aria-label="Volver a la lista">
          <BackIcon size={22} />
        </button>
        <span className="offline-dot" title="Las letras viven en este dispositivo">
          <i />
          sin conexión
        </span>
        <div className="spacer" />
        <div className="font-control" role="group" aria-label="Tamaño de letra">
          <button
            type="button"
            onClick={() => onFontSize(Math.max(MIN_FONT_SIZE, fontSize - 1))}
            disabled={fontSize <= MIN_FONT_SIZE}
            aria-label="Texto más chico"
            title="Texto más chico"
          >
            A−
          </button>
          <span className="font-value" aria-hidden="true">
            {fontSize}
          </span>
          <button
            type="button"
            onClick={() => onFontSize(Math.min(MAX_FONT_SIZE, fontSize + 1))}
            disabled={fontSize >= MAX_FONT_SIZE}
            aria-label="Texto más grande"
            title="Texto más grande"
          >
            A+
          </button>
        </div>
        {onEdit && (
          <button type="button" className="icon-btn" onClick={onEdit} title="Editar">
            <EditIcon size={22} />
          </button>
        )}
      </div>

      <div className="reader-scroll" ref={scrollRef}>
        <article className="reader">
          <h1>
            <Highlighted text={song.title} terms={terms} />
          </h1>
          {song.artist && (
            <p className="artist">
              <Highlighted text={song.artist} terms={terms} />
            </p>
          )}
          {song.tags.length > 0 && (
            <div className="tags">
              {song.tags.map((tag) => (
                <span className="chip" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          )}
          <pre>
            <Highlighted text={song.lyrics} terms={terms} />
          </pre>
        </article>
      </div>
    </>
  )
}
