import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_SCROLL_SPEED, MIN_SCROLL_SPEED, loadPrefs, savePrefs } from './prefs'

describe('prefs scroll speed', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('clamps a stored scroll speed and defaults when it is missing', () => {
    localStorage.setItem('letras.prefs', JSON.stringify({ scrollSpeed: 9999 }))
    expect(loadPrefs().scrollSpeed).toBe(MAX_SCROLL_SPEED)

    localStorage.setItem('letras.prefs', JSON.stringify({ scrollSpeed: 1 }))
    expect(loadPrefs().scrollSpeed).toBe(MIN_SCROLL_SPEED)

    localStorage.setItem('letras.prefs', JSON.stringify({ fontSize: 19 }))
    expect(loadPrefs().scrollSpeed).toBe(30)
    expect(loadPrefs().fontSize).toBe(19)

    savePrefs({ ...loadPrefs(), scrollSpeed: 9999 })
    expect(JSON.parse(localStorage.getItem('letras.prefs')!).scrollSpeed).toBe(MAX_SCROLL_SPEED)
  })
})
