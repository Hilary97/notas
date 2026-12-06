import type { SearchHit } from '../lib/search'
import { Highlighted } from './Highlighted'

type Props = {
  hits: SearchHit[]
  selectedId: string | null
  loading: boolean
  error: string | null
  query: string
  activeTags: string[]
  selecting: boolean
  picked: Set<string>
  onSelect: (id: string) => void
  onTogglePick: (id: string) => void
}

export function SongList({
  hits,
  selectedId,
  loading,
  error,
  query,
  activeTags,
  selecting,
  picked,
  onSelect,
  onTogglePick,
}: Props) {
  if (error) {
    return <div className="empty">{error}</div>
  }
  if (loading) {
    return <div className="empty">Abriendo la biblioteca…</div>
  }
  if (hits.length === 0) {
    return (
      <div className="empty">
        {query.trim() ? (
          <>
            Nada coincide con <strong>{query.trim()}</strong>.
            <br />
            Probá con una palabra de la letra, el título, el artista o una etiqueta.
          </>
        ) : (
          <>
            Todavía no hay letras.
            <br />
            Creá una con “Nueva” o importá tu archivo HTML.
          </>
        )}
      </div>
    )
  }

  return (
    <div className="list" role="listbox" aria-label="Canciones">
      {hits.map((hit) => {
        const { song } = hit
        const tags = activeTags.length > 0 ? [] : song.tags.slice(0, 4)
        const isPicked = picked.has(song.id)
        return (
          <button
            key={song.id}
            type="button"
            role="option"
            aria-selected={selecting ? isPicked : song.id === selectedId}
            className="row"
            onClick={() => (selecting ? onTogglePick(song.id) : onSelect(song.id))}
          >
            {selecting && <span className={isPicked ? 'tick on' : 'tick'} aria-hidden="true" />}
            <span className="row-body">
            <div className="row-title">
              <span>
                <Highlighted text={song.title} terms={hit.matched} />
              </span>
              {song.artist && (
                <span className="artist">
                  <Highlighted text={song.artist} terms={hit.matched} />
                </span>
              )}
            </div>
            {hit.snippet ? (
              <div className="row-snippet">
                <Highlighted text={hit.snippet} terms={hit.matched} />
              </div>
            ) : tags.length > 0 ? (
              <div className="row-snippet tags">{tags.join(' · ')}</div>
            ) : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}
