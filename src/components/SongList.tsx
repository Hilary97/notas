import { useRef } from 'react'
import type { SearchHit } from '../lib/search'
import { Highlighted } from './Highlighted'

// A finger that travels further than this was scrolling, not tapping.
const TAP_SLOP = 12
// A handled tap can still be followed by a synthesized click on the same row.
const CLICK_GRACE = 500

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
  const press = useRef<{ id: string; x: number; y: number } | null>(null)
  const handledAt = useRef(Number.NEGATIVE_INFINITY)

  const act = (id: string) => (selecting ? onTogglePick(id) : onSelect(id))

  // Closing the keyboard re-lays out the whole sidebar — the header comes back,
  // the search dock drops to the thumbs and the app height grows — so by the
  // time the browser dispatches a tap's click, the row has moved away from the
  // finger and the click is lost: the tap only dismissed the keyboard. A touch
  // tap is therefore billed on pointerup, where the row still owns the pointer
  // it captured at pointerdown, and the click that may follow is ignored.
  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>, id: string) => {
    if (event.pointerType === 'mouse') return
    press.current = { id, x: event.clientX, y: event.clientY }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Engines without pointer capture still get the click path.
    }
  }

  const onPointerUp = (event: React.PointerEvent<HTMLButtonElement>, id: string) => {
    const started = press.current
    press.current = null
    if (!started || started.id !== id) return
    if (Math.hypot(event.clientX - started.x, event.clientY - started.y) > TAP_SLOP) return
    handledAt.current = performance.now()
    act(id)
  }

  const onClick = (id: string) => {
    if (performance.now() - handledAt.current < CLICK_GRACE) return
    act(id)
  }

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
            onPointerDown={(event) => onPointerDown(event, song.id)}
            onPointerUp={(event) => onPointerUp(event, song.id)}
            onClick={() => onClick(song.id)}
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
