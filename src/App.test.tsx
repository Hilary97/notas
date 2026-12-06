import 'fake-indexeddb/auto'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { openSongStore } from './lib/db'
import type { Song } from './types'

declare global {
  // React's act() environment flag, read from globalThis by @testing-library-style helpers.
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function song(over: Partial<Song> & { id: string }): Song {
  return {
    title: 'Sin título',
    artist: '',
    lyrics: '',
    tags: [],
    createdAt: 1,
    updatedAt: 1,
    ...over,
  }
}

let container: HTMLDivElement
let root: Root

async function flush(rounds = 6) {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }
}

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function click(element: Element) {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

beforeEach(async () => {
  localStorage.clear()
  const store = await openSongStore('letras')
  await store.clear()
  await store.put(
    song({
      id: 'a',
      title: 'Corazón de Luna',
      artist: 'Los Marcianos',
      lyrics: 'Camino por la ciudad\nbuscando una canción',
      tags: ['pop'],
      updatedAt: 2,
    }),
  )
  await store.put(song({ id: 'b', title: 'Otra Canción', lyrics: 'la luna llena sobre el mar', updatedAt: 3 }))
  store.close()

  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root.render(<App />)
  })
  await flush()
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
  })
  container.remove()
})

describe('App', () => {
  it('lists the saved songs once the library loads', () => {
    const rows = container.querySelectorAll('.row')
    expect(rows).toHaveLength(2)
    expect(container.textContent).toContain('Corazón de Luna')
    expect(container.textContent).toContain('2 letras')
  })

  it('filters as you type and highlights the match', async () => {
    const input = container.querySelector<HTMLInputElement>('.search input')!
    await act(async () => {
      type(input, 'ciudad')
    })
    await flush()

    const rows = container.querySelectorAll('.row')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.textContent).toContain('Corazón de Luna')
    expect(rows[0]!.querySelector('mark')?.textContent).toBe('ciudad')
  })

  it('opens a lyric in the reader without leaving the page', async () => {
    // Newest song first: "Otra Canción" has the most recent updatedAt.
    const row = container.querySelectorAll('.row')[0]!
    await act(async () => {
      click(row)
    })
    await flush()

    expect(container.querySelector('.reader h1')?.textContent).toBe('Otra Canción')
    expect(container.querySelector('.reader pre')?.textContent).toContain('la luna llena sobre el mar')
  })

  it('shows an empty state that explains the search', async () => {
    const input = container.querySelector<HTMLInputElement>('.search input')!
    await act(async () => {
      type(input, 'zzzz')
    })
    await flush()
    expect(container.querySelectorAll('.row')).toHaveLength(0)
    expect(container.textContent).toContain('Nada coincide')
  })

  it('changes the lyric font size and keeps it for the next open', async () => {
    const row = container.querySelectorAll('.row')[0]!
    await act(async () => {
      click(row)
    })
    await flush()

    const bigger = container.querySelector<HTMLButtonElement>('[aria-label="Texto más grande"]')!
    await act(async () => {
      click(bigger)
    })
    await flush()

    expect(document.documentElement.style.getPropertyValue('--lyrics-size')).toBe('20px')
    expect(JSON.parse(localStorage.getItem('letras.prefs')!).fontSize).toBe(20)
  })
})
