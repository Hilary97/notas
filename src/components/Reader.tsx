import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Song } from '../types'
import { Highlighted } from './Highlighted'
import { MAX_FONT_SIZE, MIN_FONT_SIZE } from '../lib/prefs'
import { useWakeLock } from '../hooks/useWakeLock'
import { BackIcon, EditIcon, ExpandIcon } from './Icons'

type Props = {
  song: Song
  terms: string[]
  fontSize: number
  onFontSize: (size: number) => void
  eventMode: boolean
  onEventMode: (active: boolean) => void
  onEdit?: () => void
  onBack: () => void
}

// A finger that travels further than this is scrolling, not tapping for the controls.
const TAP_SLOP = 8

function FontControl({ fontSize, onFontSize }: { fontSize: number; onFontSize: (size: number) => void }) {
  return (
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
  )
}

export function Reader({ song, terms, fontSize, onFontSize, eventMode, onEventMode, onEdit, onBack }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [chromeVisible, setChromeVisible] = useState(false)
  const gesture = useRef<{ x: number; y: number } | null>(null)

  useWakeLock(eventMode)

  useEffect(() => {
    // The pane is reused across songs, so a lyric opened after a long one would
    // otherwise start wherever the previous reading stopped.
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [song.id])

  useEffect(() => {
    // Entering or leaving event mode starts with the controls out of the way;
    // a tap on the lyrics brings them back.
    setChromeVisible(false)
  }, [eventMode])

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!eventMode) return
    gesture.current = { x: event.clientX, y: event.clientY }
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const started = gesture.current
    gesture.current = null
    if (!eventMode || !started) return
    // Only a tap toggles the controls; a drag that scrolled the lyrics does not.
    if (Math.hypot(event.clientX - started.x, event.clientY - started.y) < TAP_SLOP) {
      setChromeVisible((visible) => !visible)
    }
  }

  const onPointerCancel = () => {
    gesture.current = null
  }

  return (
    <>
      {!eventMode && (
        <div className="reader-bar">
          <button type="button" className="icon-btn mobile-back" onClick={onBack} aria-label="Volver a la lista">
            <BackIcon size={22} />
          </button>
          <span className="offline-dot" title="Las letras viven en este dispositivo">
            <i />
            sin conexión
          </span>
          <div className="spacer" />
          <FontControl fontSize={fontSize} onFontSize={onFontSize} />
          {onEdit && (
            <button type="button" className="icon-btn" onClick={onEdit} title="Editar">
              <EditIcon size={22} />
            </button>
          )}
        </div>
      )}

      {eventMode && chromeVisible && (
        <div className="event-panel" role="group" aria-label="Controles del modo evento">
          <FontControl fontSize={fontSize} onFontSize={onFontSize} />
          <button
            type="button"
            className="event-exit"
            onClick={() => onEventMode(false)}
            aria-label="Salir del modo evento"
          >
            Salir
          </button>
        </div>
      )}

      <div
        className="reader-scroll"
        ref={scrollRef}
        data-event={eventMode || undefined}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <article className="reader">
          {!eventMode && (
            <>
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
              <button type="button" className="event-enter" onClick={() => onEventMode(true)}>
                <ExpandIcon size={18} />
                Modo evento
              </button>
            </>
          )}
          <pre>
            <Highlighted text={song.lyrics} terms={eventMode ? [] : terms} />
          </pre>
        </article>
      </div>
    </>
  )
}
