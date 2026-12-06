import type { Song } from '../types'
import { Highlighted } from './Highlighted'
import { BackIcon, EditIcon, TextSizeIcon } from './Icons'

type Props = {
  song: Song
  terms: string[]
  fontSize: number
  onFontSize: (size: number) => void
  onEdit?: () => void
  onBack: () => void
}

export function Reader({ song, terms, fontSize, onFontSize, onEdit, onBack }: Props) {
  return (
    <>
      <div className="reader-bar">
        <button type="button" className="icon-btn mobile-back" onClick={onBack} aria-label="Volver a la lista">
          <BackIcon />
        </button>
        <span className="offline-dot" title="Las letras viven en este dispositivo">
          <i />
          sin conexión
        </span>
        <div className="spacer" />
        <button
          type="button"
          className="icon-btn"
          onClick={() => onFontSize(Math.max(15, fontSize - 1))}
          title="Texto más chico"
          aria-label="Texto más chico"
        >
          <TextSizeIcon />
          <span style={{ fontSize: 11 }}>−</span>
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => onFontSize(Math.min(30, fontSize + 1))}
          title="Texto más grande"
          aria-label="Texto más grande"
        >
          <TextSizeIcon />
          <span style={{ fontSize: 11 }}>+</span>
        </button>
        {onEdit && (
          <button type="button" className="icon-btn" onClick={onEdit} title="Editar">
            <EditIcon />
          </button>
        )}
      </div>

      <div className="reader-scroll">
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
