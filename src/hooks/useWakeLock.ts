import { useEffect } from 'react'

type WakeLockSentinel = { release: () => Promise<void> }

type WakeLockNavigator = Navigator & {
  wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> }
}

// Keeps the screen awake while the reader is in event mode. The API belongs to
// the device (no network) and is missing in older browsers: there it simply does
// nothing, so reading still works.
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const wakeLock = (navigator as WakeLockNavigator).wakeLock
    if (!wakeLock) return

    let sentinel: WakeLockSentinel | null = null
    let cancelled = false

    const request = () => {
      wakeLock
        .request('screen')
        .then((lock) => {
          if (cancelled) {
            void lock.release().catch(() => {})
            return
          }
          // The browser drops the lock when the tab hides, so a fresh one replaces it.
          if (sentinel) void sentinel.release().catch(() => {})
          sentinel = lock
        })
        .catch(() => {
          // Denied or dismissed without a gesture: the lyrics keep working.
        })
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') request()
    }

    request()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      if (sentinel) void sentinel.release().catch(() => {})
      sentinel = null
    }
  }, [active])
}
