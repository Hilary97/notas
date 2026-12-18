import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Song } from '../types'
import { Highlighted } from './Highlighted'
import {
  MAX_FONT_SIZE,
  MAX_SCROLL_SPEED,
  MIN_FONT_SIZE,
  MIN_SCROLL_SPEED,
  SCROLL_SPEED_STEP,
} from '../lib/prefs'
import { useWakeLock } from '../hooks/useWakeLock'
import { BackIcon, EditIcon, ExpandIcon, PauseIcon, PlayIcon } from './Icons'

type Props = {
  song: Song
  terms: string[]
  fontSize: number
  onFontSize: (size: number) => void
  scrollSpeed: number
  onScrollSpeed: (speed: number) => void
  eventMode: boolean
  onEventMode: (active: boolean) => void
  onEdit?: () => void
  onBack: () => void
}

// A finger that travels further than this is scrolling, not tapping for the controls.
const TAP_SLOP = 8

// The browser pauses animation frames in a hidden tab; a capped gap keeps the
// return from spending the whole suspension on one jump ahead.
const MAX_FRAME_MS = 100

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

export function Reader({
  song,
  terms,
  fontSize,
  onFontSize,
  scrollSpeed,
  onScrollSpeed,
  eventMode,
  onEventMode,
  onEdit,
  onBack,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [chromeVisible, setChromeVisible] = useState(false)
  const [scrolling, setScrolling] = useState(false)
  const [touchPaused, setTouchPaused] = useState(false)
  const gesture = useRef<{ x: number; y: number; pause: boolean } | null>(null)

  useWakeLock(eventMode)

  useEffect(() => {
    // The pane is reused across songs, so a lyric opened after a long one would
    // otherwise start wherever the previous reading stopped.
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    setScrolling(false)
    setTouchPaused(false)
  }, [song.id])

  useEffect(() => {
    // Entering or leaving event mode starts with the controls out of the way;
    // a tap on the lyrics brings them back. The reading rolls on its own as
    // soon as the stage opens, so the play button is only ever a pause.
    setChromeVisible(false)
    setScrolling(eventMode)
    setTouchPaused(false)
  }, [eventMode])

  // Auto-scroll advances the pane by scrollSpeed pixels per second while no
  // finger rests on it; the last line ends it instead of running forever.
  useEffect(() => {
    if (!scrolling || touchPaused) return
    const el = scrollRef.current
    if (!el) return
    let raf = 0
    let last: number | null = null
    // Browsers report scrollTop truncated to whole pixels, so the fraction has
    // to live here: reading it back every frame and writing "0.6 + 0.6" would
    // be floored to 0 on each write and slow speeds would never move at all.
    let position = el.scrollTop
    const tick = (now: number) => {
      if (last !== null) {
        const max = Math.max(0, el.scrollHeight - el.clientHeight)
        const elapsed = Math.min(Math.max(now - last, 0), MAX_FRAME_MS)
        position = Math.min(max, position + (scrollSpeed * elapsed) / 1000)
        el.scrollTop = position
        if (position >= max) {
          setScrolling(false)
          return
        }
      }
      last = now
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [scrolling, touchPaused, scrollSpeed])

  // A cancelled pointer means the browser took the touch for native panning:
  // the pointer stream ends with no pointerup while the finger is still down.
  // Stay paused until the touch itself ends, so the loop never fights the drag.
  useEffect(() => {
    if (!touchPaused) return
    const release = (event: Event) => {
      const touches = (event as TouchEvent).touches
      if (touches && touches.length > 0) return
      setTouchPaused(false)
    }
    window.addEventListener('touchend', release)
    window.addEventListener('touchcancel', release)
    return () => {
      window.removeEventListener('touchend', release)
      window.removeEventListener('touchcancel', release)
    }
  }, [touchPaused])

  const toggleScroll = () => {
    if (!scrolling) {
      const el = scrollRef.current
      if (el) {
        const max = Math.max(0, el.scrollHeight - el.clientHeight)
        // Pressing play on the last line starts the reading over from the top.
        if (max > 0 && el.scrollTop >= max - 1) el.scrollTop = 0
      }
    }
    setTouchPaused(false)
    setScrolling((value) => !value)
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!eventMode) return
    gesture.current = { x: event.clientX, y: event.clientY, pause: scrolling }
    if (scrolling) setTouchPaused(true)
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const started = gesture.current
    gesture.current = null
    if (!started) return
    if (started.pause) setTouchPaused(false)
    if (!eventMode) return
    // Only a tap toggles the controls; a drag that scrolled the lyrics does not.
    if (Math.hypot(event.clientX - started.x, event.clientY - started.y) < TAP_SLOP) {
      setChromeVisible((visible) => !visible)
    }
  }

  const onPointerCancel = () => {
    // The gesture is gone (native panning took over): keep whatever pause the
    // touch started and let the touchend listener resume when the finger lifts.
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
          {/* The bar lives at the bottom edge, so entering event mode stays under
              the thumb instead of calling for a scroll back to the title. */}
          <button
            type="button"
            className="event-enter"
            onClick={() => onEventMode(true)}
            aria-label="Modo evento"
            title="Modo evento"
          >
            <ExpandIcon size={18} />
            <span className="event-enter-label">Modo evento</span>
          </button>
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
            className="scroll-toggle"
            onClick={toggleScroll}
            aria-label={scrolling ? 'Pausar desplazamiento' : 'Iniciar desplazamiento'}
            title={scrolling ? 'Pausar desplazamiento' : 'Iniciar desplazamiento'}
          >
            {scrolling ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
          </button>
          <div className="speed-control" role="group" aria-label="Velocidad de desplazamiento">
            <button
              type="button"
              onClick={() => onScrollSpeed(Math.max(MIN_SCROLL_SPEED, scrollSpeed - SCROLL_SPEED_STEP))}
              disabled={scrollSpeed <= MIN_SCROLL_SPEED}
              aria-label="Desplazamiento más lento"
              title="Desplazamiento más lento"
            >
              −
            </button>
            <span className="speed-value" aria-hidden="true">
              {scrollSpeed}
            </span>
            <button
              type="button"
              onClick={() => onScrollSpeed(Math.min(MAX_SCROLL_SPEED, scrollSpeed + SCROLL_SPEED_STEP))}
              disabled={scrollSpeed >= MAX_SCROLL_SPEED}
              aria-label="Desplazamiento más rápido"
              title="Desplazamiento más rápido"
            >
              +
            </button>
          </div>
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
