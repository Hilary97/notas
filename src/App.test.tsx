import 'fake-indexeddb/auto'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { openSongStore } from './lib/db'
import { makeTar } from './testUtils/makeTar'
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
let viewport: EventTarget & { height: number }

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

function typeInto(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

function click(element: Element) {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

// jsdom has no PointerEvent, so a pointer is a plain Event carrying the fields
// the handlers read. dy/dx move the finger before it lifts, like a scroll.
function tap(element: Element, { dx = 0, dy = 0 } = {}) {
  const pointer = (kind: string, x: number, y: number) =>
    Object.assign(new Event(kind, { bubbles: true, cancelable: true }), {
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
      clientX: x,
      clientY: y,
    })
  element.dispatchEvent(pointer('pointerdown', 10, 10))
  element.dispatchEvent(pointer('pointerup', 10 + dx, 10 + dy))
}

function byText(text: string): Element {
  const found = [...document.querySelectorAll('button')].find((button) => button.textContent?.includes(text))
  if (!found) throw new Error(`no button containing ${text}`)
  return found
}

// Creating and importing live behind the floating button in the thumb corner.
async function openFab() {
  await act(async () => {
    click(container.querySelector('[aria-label="Crear o importar"]')!)
  })
  await flush()
}

// Everything else (selecting, exporting, the theme) lives behind the corner menu.
async function openMenu() {
  await act(async () => {
    click(container.querySelector('[aria-label="Más acciones"]')!)
  })
  await flush()
}

// The field lives behind the bar in the thumb corner; pressing it lifts it to
// the top edge, where the keyboard cannot cover what is being typed.
async function openSearch() {
  await act(async () => {
    click(container.querySelector('[aria-label="Buscar en las letras"]')!)
  })
  await flush()
  return container.querySelector<HTMLInputElement>('.search input')!
}

async function startSelection() {
  await openMenu()
  await act(async () => {
    click(byText('Seleccionar'))
  })
  await flush()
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

  // jsdom ships no visualViewport; the app measures the keyboard with it.
  viewport = Object.assign(new EventTarget(), { height: window.innerHeight })
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport })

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
    // The counter rides with the brand; the results line only shows up once a
    // query or a tag narrows the list.
    expect(container.querySelector('.brand small')?.textContent).toBe('2')
    expect(container.querySelector('.results-meta')).toBeNull()
  })

  it('counts the results on a line above the list while searching', async () => {
    const input = await openSearch()
    await act(async () => {
      type(input, 'luna')
    })
    await flush()

    expect(container.querySelector('.results-meta')?.textContent).toContain('2 letras')
  })

  it('filters as you type and highlights the match', async () => {
    const input = await openSearch()
    await act(async () => {
      type(input, 'ciudad')
    })
    await flush()

    const rows = container.querySelectorAll('.row')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.textContent).toContain('Corazón de Luna')
    expect(rows[0]!.querySelector('mark')?.textContent).toBe('ciudad')
  })

  it('opens the tapped lyric while the search field holds the keyboard', async () => {
    // Closing the keyboard re-lays out the whole sidebar, so by the time the
    // browser dispatches the tap's click the row has moved away. The tap must
    // still open the lyric the finger actually touched.
    const input = await openSearch()
    await act(async () => {
      input.focus()
    })
    await act(async () => {
      type(input, 'ciudad')
    })
    await flush()

    const row = container.querySelector('.row')!
    expect(row.textContent).toContain('Corazón de Luna')

    await act(async () => {
      tap(row)
    })
    await flush()

    expect(container.querySelector('.reader h1')?.textContent).toBe('Corazón de Luna')
  })

  it('does not open a lyric when the finger scrolls the list', async () => {
    await act(async () => {
      tap(container.querySelector('.row')!, { dy: -180 })
    })
    await flush()

    expect(container.querySelector('.reader h1')).toBeNull()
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

  it('opens another lyric at the top of the scroll', async () => {
    const rows = () => container.querySelectorAll('.row')
    const scroller = () => container.querySelector<HTMLElement>('.reader-scroll')!

    await act(async () => {
      click(rows()[0]!)
    })
    scroller().scrollTop = 420

    await act(async () => {
      click(container.querySelector('[aria-label="Volver a la lista"]')!)
    })
    await act(async () => {
      click(rows()[1]!)
    })

    expect(container.querySelector('.reader h1')?.textContent).toBe('Corazón de Luna')
    expect(scroller().scrollTop).toBe(0)
  })

  it('shows an empty state that explains the search', async () => {
    const input = await openSearch()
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

  it('changes the list title size from the top-left stepper and keeps it', async () => {
    const head = container.querySelector('.sidebar-head')!
    const bigger = head.querySelector<HTMLButtonElement>('[aria-label="Títulos más grandes"]')!
    const smaller = head.querySelector<HTMLButtonElement>('[aria-label="Títulos más chicos"]')!
    expect(bigger).not.toBeNull()
    expect(smaller).not.toBeNull()

    await act(async () => {
      click(bigger)
    })
    await flush()

    expect(document.documentElement.style.getPropertyValue('--list-size')).toBe('19px')
    expect(JSON.parse(localStorage.getItem('letras.prefs')!).listFontSize).toBe(19)

    await act(async () => {
      click(smaller)
    })
    await flush()

    expect(document.documentElement.style.getPropertyValue('--list-size')).toBe('18px')
    expect(JSON.parse(localStorage.getItem('letras.prefs')!).listFontSize).toBe(18)
  })

  it('creates a new lyric from the editor and keeps it after reload', async () => {
    await openFab()
    await act(async () => {
      click(byText('Nueva'))
    })
    await flush()
    expect(container.querySelector('[role="dialog"]')).not.toBeNull()

    const title = container.querySelector<HTMLInputElement>('#song-title')!
    const lyrics = container.querySelector<HTMLTextAreaElement>('#song-lyrics')!
    await act(async () => {
      typeInto(title, 'Noche Clara')
      typeInto(lyrics, 'una luz sobre el río')
    })
    // Las etiquetas se suman desde el chip «+ Nueva».
    await act(async () => {
      click(byText('+ Nueva'))
    })
    await flush()
    const firstTag = container.querySelector<HTMLInputElement>('[aria-label="Nueva etiqueta"]')!
    await act(async () => {
      typeInto(firstTag, 'propia')
    })
    await act(async () => {
      click(byText('Agregar'))
    })
    await flush()
    const secondTag = container.querySelector<HTMLInputElement>('[aria-label="Nueva etiqueta"]')!
    await act(async () => {
      typeInto(secondTag, 'balada')
    })
    await act(async () => {
      secondTag.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    await flush()
    await act(async () => {
      click(byText('Guardar'))
    })
    await flush()

    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(container.querySelector('.reader h1')?.textContent).toBe('Noche Clara')
    expect(container.querySelector('.reader pre')?.textContent).toContain('una luz sobre el río')

    // The new lyric is searchable right away and lives in IndexedDB.
    const input = await openSearch()
    await act(async () => {
      type(input, 'rio')
    })
    await flush()
    expect(container.querySelectorAll('.row')).toHaveLength(1)

    const store = await openSongStore('letras')
    const stored = (await store.list()).find((item) => item.title === 'Noche Clara')
    store.close()
    expect(stored).toMatchObject({ tags: ['propia', 'balada'], lyrics: 'una luz sobre el río' })
  })

  it('shows an error instead of saving a lyric without a title', async () => {
    await openFab()
    await act(async () => {
      click(byText('Nueva'))
    })
    await flush()
    await act(async () => {
      click(byText('Guardar'))
    })
    await flush()

    expect(container.querySelector('[role="dialog"]')).not.toBeNull()
    expect(container.textContent).toContain('necesita un título')
    expect(container.querySelectorAll('.row')).toHaveLength(2)
  })

  it('edits an existing lyric in place', async () => {
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()
    await act(async () => {
      click(container.querySelector('[title="Editar"]')!)
    })
    await flush()

    // Los datos arrancan plegados: el resumen nombra la canción y abrirlos pide un toque.
    expect(container.querySelector('#song-title')).toBeNull()
    expect(container.querySelector('.meta-summary')?.textContent).toContain('Otra Canción')
    await act(async () => {
      click(container.querySelector('.meta-summary')!)
    })
    await flush()

    const title = container.querySelector<HTMLInputElement>('#song-title')!
    expect(title.value).toBe('Otra Canción')
    await act(async () => {
      typeInto(title, 'Otra Canción (en vivo)')
    })
    await act(async () => {
      click(byText('Guardar'))
    })
    await flush()

    expect(container.querySelector('.reader h1')?.textContent).toBe('Otra Canción (en vivo)')
    expect(container.querySelectorAll('.row')).toHaveLength(2)
  })

  it('deletes a lyric only after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()
    await act(async () => {
      click(container.querySelector('[title="Editar"]')!)
    })
    await flush()
    await act(async () => {
      click(container.querySelector('.meta-summary')!)
    })
    await flush()
    await act(async () => {
      click(byText('Borrar'))
    })
    await flush()

    expect(confirm).toHaveBeenCalled()
    expect(container.querySelectorAll('.row')).toHaveLength(1)
    confirm.mockRestore()
  })

  it('toggles known tags and adds a new one from the data panel', async () => {
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()
    await act(async () => {
      click(container.querySelector('[title="Editar"]')!)
    })
    await flush()
    await act(async () => {
      click(container.querySelector('.meta-summary')!)
    })
    await flush()

    const chip = (label: string) =>
      [...container.querySelectorAll('.tag-row .chip')].find((item) => item.textContent?.includes(label))!
    // «pop» ya existe en la biblioteca, así que llega como sugerencia sin marcar.
    expect(chip('pop').getAttribute('aria-pressed')).toBe('false')
    await act(async () => {
      click(chip('pop'))
    })
    expect(chip('pop').getAttribute('aria-pressed')).toBe('true')

    await act(async () => {
      click(byText('+ Nueva'))
    })
    await flush()
    const input = container.querySelector<HTMLInputElement>('[aria-label="Nueva etiqueta"]')!
    await act(async () => {
      typeInto(input, 'en vivo')
    })
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    await flush()
    expect(chip('en vivo').getAttribute('aria-pressed')).toBe('true')

    await act(async () => {
      click(byText('Guardar'))
    })
    await flush()
    const store = await openSongStore('letras')
    const stored = (await store.list()).find((item) => item.title === 'Otra Canción')
    store.close()
    expect(stored?.tags).toEqual(['pop', 'en vivo'])
  })

  it('keeps the lyric draft when the editor closes and reopens', async () => {
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()
    await act(async () => {
      click(container.querySelector('[title="Editar"]')!)
    })
    await flush()

    const lyrics = container.querySelector<HTMLTextAreaElement>('#song-lyrics')!
    expect(lyrics.value).toBe('la luna llena sobre el mar')
    await act(async () => {
      typeInto(lyrics, 'la luna llena sobre el mar\ncon un verso nuevo')
    })
    await flush()
    expect(container.querySelector('.ed-foot .count')?.textContent).toBe('10 palabras')
    expect(container.querySelector('.ed-foot')?.textContent).toContain('Borrador guardado')

    // Cancelar no descarta: el borrador queda guardado en el dispositivo.
    await act(async () => {
      click(byText('Cancelar'))
    })
    await flush()
    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(container.querySelector('.reader pre')?.textContent).toBe('la luna llena sobre el mar')

    await act(async () => {
      click(container.querySelector('[title="Editar"]')!)
    })
    await flush()
    expect(container.querySelector<HTMLTextAreaElement>('#song-lyrics')!.value).toContain('con un verso nuevo')
    expect(container.querySelector('.ed-foot')?.textContent).toContain('Borrador guardado')

    // Guardar consume el borrador y deja la letra nueva en la biblioteca.
    await act(async () => {
      click(byText('Guardar'))
    })
    await flush()
    expect(container.querySelector('.reader pre')?.textContent).toContain('con un verso nuevo')
    await act(async () => {
      click(container.querySelector('[title="Editar"]')!)
    })
    await flush()
    expect(container.querySelector<HTMLTextAreaElement>('#song-lyrics')!.value).toContain('con un verso nuevo')
    expect(container.querySelector('.ed-foot')?.textContent).toContain('Sin cambios')
  })

  it('keeps the search behind a bar at the bottom and lifts the field to the top edge', async () => {
    const app = () => container.querySelector('.app')!

    // Idle: no field on screen, only a bar within thumb reach.
    expect(container.querySelector('.search')).toBeNull()
    expect(container.querySelector('.search-trigger')).not.toBeNull()
    expect(container.querySelector('.bottom-dock')!.contains(container.querySelector('.fab'))).toBe(true)
    expect(app().getAttribute('data-searching')).toBeNull()

    const input = await openSearch()
    expect(document.activeElement).toBe(input)
    expect(app().getAttribute('data-searching')).toBe('true')
    // The field takes the top edge, above the list, so the keyboard never
    // covers what is being typed and nothing jumps under the thumb.
    const topBlock = container.querySelector('.sidebar')!.children[0]!
    expect(topBlock.contains(container.querySelector('.search'))).toBe(true)
    expect(topBlock.contains(container.querySelector('.list-wrap'))).toBe(false)
    expect(container.querySelector('.bottom-dock')).toBeNull()
    // Leaving the search is not up there with the field: it waits in the dock at
    // the bottom edge, where the thumb already is.
    const cancel = container.querySelector('.search-cancel')!
    expect(topBlock.contains(cancel)).toBe(false)
    expect(container.querySelector('.cancel-dock')!.contains(cancel)).toBe(true)
    expect(container.querySelector('.sidebar')!.lastElementChild).toBe(container.querySelector('.cancel-dock'))

    await act(async () => {
      click(container.querySelector('.search-cancel')!)
    })
    await flush()
    expect(container.querySelector('.search')).toBeNull()
    expect(container.querySelector('.search-trigger')).not.toBeNull()
    expect(app().getAttribute('data-searching')).toBeNull()
  })

  it('drops the bottom bar back to the edge when the field leaves with the keyboard up', async () => {
    // The keyboard shortens the app, so the bar rides just above it. Closing the
    // field removes the focused node, which never dispatches a blur: the bar has
    // to come back down instead of floating over the gap the keyboard left.
    const kb = () => document.documentElement.style.getPropertyValue('--kb')
    expect(kb()).toBe('0px')

    viewport.height = window.innerHeight - 300
    await openSearch()
    expect(kb()).toBe('300px')

    await act(async () => {
      click(container.querySelector('.search-cancel')!)
    })
    await flush()

    expect(kb()).toBe('0px')
    expect(container.querySelector('.bottom-dock')).not.toBeNull()
  })

  it('drops the offset when the keyboard leaves without announcing itself', async () => {
    // iOS closes the keyboard from the checkmark on its own accessory bar and
    // keeps the field focused: no blur follows it and no resize either. While the
    // field holds the focus it is watched, or the screen stays shortened with the
    // bar lifted over a keyboard that is no longer there.
    const kb = () => document.documentElement.style.getPropertyValue('--kb')
    viewport.height = window.innerHeight - 300
    const input = await openSearch()
    expect(kb()).toBe('300px')

    viewport.height = window.innerHeight
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 260))
    })

    expect(document.activeElement).toBe(input)
    expect(kb()).toBe('0px')
  })

  it('shows the live query in the bar once the search closes', async () => {
    const input = await openSearch()
    await act(async () => {
      type(input, 'luna')
    })
    await flush()
    await act(async () => {
      click(container.querySelector('.search-cancel')!)
    })
    await flush()

    const bar = container.querySelector('.search-trigger')!
    expect(bar.getAttribute('data-active')).toBe('true')
    expect(bar.textContent).toContain('luna')
    // The list is still narrowed, so the count stays on screen.
    expect(container.querySelector('.results-meta')?.textContent).toContain('2 letras')
  })

  it('opens the search and focuses it when "/" is pressed', async () => {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    })
    await flush()
    const input = container.querySelector<HTMLInputElement>('.search input')
    expect(input).not.toBeNull()
    expect(document.activeElement).toBe(input)
  })

  it('imports lyrics from pasted HTML after showing a preview', async () => {
    await openFab()
    await act(async () => {
      click(container.querySelector('[aria-label="Importar"]')!)
    })
    await flush()

    const html = '<html><body><div class="song"><h2>Nueva Del Archivo</h2><p class="artist">Autor</p><pre>canta el río</pre></div></body></html>'
    await act(async () => {
      typeInto(container.querySelector<HTMLTextAreaElement>('#paste-source')!, html)
    })
    await act(async () => {
      click(byText('Analizar'))
    })
    await flush()

    expect(container.querySelectorAll('.preview-row')).toHaveLength(1)
    expect(container.textContent).toContain('Nueva Del Archivo')
    expect(container.textContent).toContain('1 para importar')

    await act(async () => {
      click(byText('Importar 1'))
    })
    await flush()

    expect(container.querySelector('[role="dialog"]')).toBeNull()
    expect(container.querySelectorAll('.row')).toHaveLength(3)

    const store = await openSongStore('letras')
    expect((await store.list()).some((item) => item.title === 'Nueva Del Archivo')).toBe(true)
    store.close()
  })

  it('restores a JSON backup pasted into the importer', async () => {
    await openFab()
    await act(async () => {
      click(container.querySelector('[aria-label="Importar"]')!)
    })
    await flush()

    const backup = JSON.stringify({
      app: 'letras',
      version: 1,
      songs: [song({ id: 'restaurada', title: 'Restaurada', lyrics: 'vuelve del backup', updatedAt: 9 })],
    })
    await act(async () => {
      typeInto(container.querySelector<HTMLTextAreaElement>('#paste-source')!, backup)
    })
    await act(async () => {
      click(byText('Analizar'))
    })
    await flush()
    expect(container.textContent).toContain('backup JSON')

    await act(async () => {
      click(byText('Importar 1'))
    })
    await flush()
    expect(container.querySelectorAll('.row')).toHaveLength(3)
    expect(container.textContent).toContain('Restaurada')
  })

  it('imports a Znote notebook picked with the file selector', async () => {
    await openFab()
    await act(async () => {
      click(container.querySelector('[aria-label="Importar"]')!)
    })
    await flush()

    const note = `<ZNote><ZMeta><ZTitle>Desde Znote</ZTitle></ZMeta>
<ZContent><![CDATA[<content><div><div>primera estrofa<br/>segunda línea</div><div>otra estrofa</div></div></content>]]></ZContent></ZNote>`
    const file = new File([makeTar([{ name: 'abc/Note.znel', text: note }])], 'nota.znote')
    const input = container.querySelector<HTMLInputElement>('[aria-label="Archivos a importar"]')!
    Object.defineProperty(input, 'files', { value: [file], configurable: true })

    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await flush(12)

    expect(container.textContent).toContain('cuaderno Znote')
    expect(container.querySelectorAll('.preview-row')).toHaveLength(1)

    await act(async () => {
      click(byText('Importar 1'))
    })
    await flush()

    expect(container.querySelectorAll('.row')).toHaveLength(3)

    const store = await openSongStore('letras')
    const stored = (await store.list()).find((item) => item.title === 'Desde Znote')
    store.close()
    expect(stored?.lyrics).toBe('primera estrofa\nsegunda línea\n\notra estrofa')
  })

  it('tags imported lyrics with the notebook they came from', async () => {
    await openFab()
    await act(async () => {
      click(container.querySelector('[aria-label="Importar"]')!)
    })
    await flush()

    const note = `<ZNote><ZMeta><ZTitle>Desde El Cuaderno</ZTitle></ZMeta>
<ZContent><![CDATA[<content><div>letra del cuaderno</div></content>]]></ZContent></ZNote>`
    const meta = new File([JSON.stringify({ data_type: 'NOTEBOOK', name: 'Misa' })], 'meta.json')
    const znote = new File([makeTar([{ name: 'abc/Note.znel', text: note }])], 'nota.znote')
    Object.defineProperty(meta, 'webkitRelativePath', { value: 'export/nb20/meta.json', configurable: true })
    Object.defineProperty(znote, 'webkitRelativePath', { value: 'export/nb20/nota.znote', configurable: true })

    const input = container.querySelector<HTMLInputElement>('[aria-label="Archivos a importar"]')!
    Object.defineProperty(input, 'files', { value: [meta, znote], configurable: true })
    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await flush(12)

    expect(container.textContent).toContain('cuadernos: Misa')
    expect(container.querySelector('.preview-row .chip')?.textContent).toBe('Misa')

    await act(async () => {
      click(byText('Importar 1'))
    })
    await flush()

    const store = await openSongStore('letras')
    const stored = (await store.list()).find((item) => item.title === 'Desde El Cuaderno')
    store.close()
    expect(stored?.tags).toEqual(['Misa'])
  })

  it('flags a song that is already in the library by title', async () => {
    await openFab()
    await act(async () => {
      click(container.querySelector('[aria-label="Importar"]')!)
    })
    await flush()

    const html =
      '<html><body><div class="song"><h2>Corazón de Luna</h2><pre>una letra distinta</pre></div></body></html>'
    await act(async () => {
      typeInto(container.querySelector<HTMLTextAreaElement>('#paste-source')!, html)
    })
    await act(async () => {
      click(byText('Analizar'))
    })
    await flush()

    expect(container.textContent).toContain('ya está: “Corazón de Luna”')
    expect(container.textContent).toContain('0 para importar')
    expect(container.querySelector<HTMLButtonElement>('.dialog footer .primary')?.disabled).toBe(true)
  })

  it('flags the second copy of the same lyrics inside one import', async () => {
    await openFab()
    await act(async () => {
      click(container.querySelector('[aria-label="Importar"]')!)
    })
    await flush()

    const lyrics =
      'primera línea de la canción nueva\nsegunda línea que la acompaña\ntercera línea del estribillo\ncuarta línea final distinta'
    const html = `<html><body>
      <div class="song"><h2>Primera Versión</h2><pre>${lyrics}</pre></div>
      <div class="song"><h2>Segunda Versión</h2><pre>${lyrics}</pre></div>
    </body></html>`
    await act(async () => {
      typeInto(container.querySelector<HTMLTextAreaElement>('#paste-source')!, html)
    })
    await act(async () => {
      click(byText('Analizar'))
    })
    await flush()

    expect(container.querySelectorAll('.preview-row')).toHaveLength(2)
    expect(container.textContent).toContain('misma letra que “Primera Versión”')
    expect(container.textContent).toContain('1 para importar')

    await act(async () => {
      click(byText('Importar 1'))
    })
    await flush()

    const store = await openSongStore('letras')
    const titles = (await store.list()).map((item) => item.title)
    store.close()
    expect(titles).toContain('Primera Versión')
    expect(titles).not.toContain('Segunda Versión')
  })

  it('grows the lyric size up to the maximum and then stops', async () => {
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()

    const bigger = () => container.querySelector<HTMLButtonElement>('[aria-label="Texto más grande"]')!
    for (let i = 0; i < 30; i++) {
      await act(async () => {
        click(bigger())
      })
    }

    expect(document.documentElement.style.getPropertyValue('--lyrics-size')).toBe('40px')
    expect(bigger().disabled).toBe(true)
    expect(JSON.parse(localStorage.getItem('letras.prefs')!).fontSize).toBe(40)

    const smaller = container.querySelector<HTMLButtonElement>('[aria-label="Texto más chico"]')!
    expect(smaller.disabled).toBe(false)
  })

  it('clears the search from the bar without opening the field', async () => {
    const input = await openSearch()
    await act(async () => {
      type(input, 'ciudad')
    })
    await flush()
    await act(async () => {
      click(container.querySelector('.search-cancel')!)
    })
    await flush()
    expect(container.querySelectorAll('.row')).toHaveLength(1)

    await act(async () => {
      click(container.querySelector('.search-clear')!)
    })
    await flush()

    // The filter drops where the thumb already is: the field stays closed and
    // the keyboard never comes back.
    expect(container.querySelectorAll('.row')).toHaveLength(2)
    expect(container.querySelector('.search')).toBeNull()
    expect(container.querySelector('.search-clear')).toBeNull()
    expect(container.querySelector('.results-meta')).toBeNull()
  })

  it('keeps creating and importing in a floating action and the rest in a menu', async () => {
    // No permanent bar: the list keeps the whole height between the search and
    // the bottom edge, and the floating button lives in the thumb corner.
    expect(container.querySelector('.action-bar')).toBeNull()
    expect(container.querySelector('[aria-label="Crear o importar"]')).not.toBeNull()

    await openFab()
    const pills = [...container.querySelectorAll('.fab-pill')].map((pill) => pill.getAttribute('aria-label'))
    expect(pills).toEqual(['Nueva letra', 'Importar'])
    expect(container.querySelector('[aria-label="Cerrar acciones"]')).not.toBeNull()

    expect(container.querySelector('.search-trigger svg')).not.toBeNull()
    expect(container.querySelector('.search-trigger [aria-label="Cambiar tema"]')).toBeNull()
    expect([...container.querySelectorAll('.sidebar-head button')].map((button) => button.getAttribute('aria-label'))).toEqual([
      'Títulos más chicos',
      'Títulos más grandes',
      'Más acciones',
    ])

    // Exporting, the theme and selecting moved to the corner menu.
    expect(container.querySelector('.menu')).toBeNull()
    await openMenu()
    expect([...container.querySelectorAll('.menu-item')].map((item) => item.textContent)).toEqual([
      'Seleccionar',
      'Exportar',
      'Cambiar tema',
    ])
  })

  it('deletes several selected lyrics at once and restores them with undo', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)

    await startSelection()
    expect(container.querySelectorAll('.row .tick')).toHaveLength(2)
    // Selecting replaces the header, so the floating action steps aside for the
    // delete dock at the bottom edge.
    expect(container.querySelector('.fab')).toBeNull()
    expect(container.querySelector('.danger-dock')).not.toBeNull()
    expect(container.querySelector('.sidebar-head')).toBeNull()

    const rows = container.querySelectorAll('.row')
    await act(async () => {
      click(rows[0]!)
      click(rows[1]!)
    })
    await flush()
    expect(container.textContent).toContain('2 seleccionadas')

    await act(async () => {
      click(byText('Borrar 2'))
    })
    await flush()

    expect(container.querySelectorAll('.row')).toHaveLength(0)
    const store = await openSongStore('letras')
    expect(await store.count()).toBe(0)
    store.close()

    await act(async () => {
      click(byText('Deshacer'))
    })
    await flush()

    expect(container.querySelectorAll('.row')).toHaveLength(2)
    const restored = await openSongStore('letras')
    expect(await restored.count()).toBe(2)
    restored.close()
    confirm.mockRestore()
  })

  it('cancels the selection without deleting anything', async () => {
    await startSelection()
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()
    await act(async () => {
      click(byText('Cancelar'))
    })
    await flush()

    expect(container.querySelectorAll('.row .tick')).toHaveLength(0)
    expect(container.querySelectorAll('.row')).toHaveLength(2)
    const store = await openSongStore('letras')
    expect(await store.count()).toBe(2)
    store.close()
  })

  it('deletes every lyric of one notebook at once', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)

    await act(async () => {
      click(byText('pop'))
    })
    await flush()
    expect(container.querySelectorAll('.row')).toHaveLength(1)

    await startSelection()
    await act(async () => {
      click(byText('Todas (1)'))
    })
    await flush()
    await act(async () => {
      click(byText('Borrar 1'))
    })
    await flush()

    expect(confirm).toHaveBeenCalled()
    expect(container.textContent).toContain('1 letra borrada')
    const store = await openSongStore('letras')
    const left = await store.list()
    store.close()
    expect(left.map((song) => song.title)).toEqual(['Otra Canción'])
    confirm.mockRestore()
  })

  it('keeps the Modo evento button in the bottom bar within thumb reach', async () => {
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()

    const enter = container.querySelector('.reader-bar .event-enter')
    expect(enter?.textContent).toContain('Modo evento')
    expect(container.querySelector('.reader .event-enter')).toBeNull()
  })

  it('enters event mode with only the lyrics and toggles the controls with a tap', async () => {
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()

    await act(async () => {
      click(byText('Modo evento'))
    })
    await flush()

    // Solo la letra: sin barra, sin encabezado, sin lista a los costados.
    expect(container.querySelector('.reader-bar')).toBeNull()
    expect(container.querySelector('.reader h1')).toBeNull()
    expect(container.querySelector('.reader pre')?.textContent).toContain('la luna llena sobre el mar')
    expect(container.querySelector('.reader-scroll')?.getAttribute('data-event')).toBe('true')
    expect(container.querySelector('.app')?.getAttribute('data-event')).toBe('true')
    expect(container.querySelector('.event-panel')).toBeNull()

    // Un toque en la letra trae los controles; otro los retira.
    await act(async () => {
      tap(container.querySelector('.reader-scroll')!)
    })
    await flush()
    expect(container.querySelector('.event-panel')).not.toBeNull()
    expect(byText('Salir')).not.toBeNull()

    await act(async () => {
      tap(container.querySelector('.reader-scroll')!)
    })
    await flush()
    expect(container.querySelector('.event-panel')).toBeNull()

    // Salir devuelve el lector de siempre.
    await act(async () => {
      tap(container.querySelector('.reader-scroll')!)
    })
    await flush()
    await act(async () => {
      click(byText('Salir'))
    })
    await flush()
    expect(container.querySelector('.event-panel')).toBeNull()
    expect(container.querySelector('.reader-bar')).not.toBeNull()
    expect(container.querySelector('.reader h1')?.textContent).toBe('Otra Canción')
    expect(container.querySelector('.app')?.getAttribute('data-event')).toBeNull()
  })

  it('drops the search highlight once event mode shows only the lyrics', async () => {
    const input = await openSearch()
    await act(async () => {
      type(input, 'luna')
    })
    await flush()
    await act(async () => {
      click(container.querySelector('.row')!)
    })
    await flush()
    expect(container.querySelector('.reader mark')).not.toBeNull()

    await act(async () => {
      click(byText('Modo evento'))
    })
    await flush()
    expect(container.querySelector('.reader mark')).toBeNull()
  })

  it('keeps the screen awake while event mode is open and releases it on exit', async () => {
    const release = vi.fn().mockResolvedValue(undefined)
    const request = vi.fn().mockResolvedValue({ release })
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })

    try {
      await act(async () => {
        click(container.querySelectorAll('.row')[0]!)
      })
      await flush()
      await act(async () => {
        click(byText('Modo evento'))
      })
      await flush()

      expect(request).toHaveBeenCalledWith('screen')
      expect(request).toHaveBeenCalledTimes(1)

      // El navegador suelta el lock al ocultar la pestaña; al volver se pide de nuevo.
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await flush()
      expect(request).toHaveBeenCalledTimes(2)

      await act(async () => {
        tap(container.querySelector('.reader-scroll')!)
      })
      await flush()
      await act(async () => {
        click(byText('Salir'))
      })
      await flush()

      expect(release).toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock')
    }
  })

  // Enters event mode on the newest lyric, calls the floating panel with a tap
  // and stubs the animation frames so the auto-scroll advances on cue.
  async function openEventPanel(configurableScroller?: { scrollHeight: number; clientHeight: number }) {
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()
    await act(async () => {
      click(byText('Modo evento'))
    })
    await flush()
    await act(async () => {
      tap(container.querySelector('.reader-scroll')!)
    })
    await flush()
    const scroller = container.querySelector<HTMLElement>('.reader-scroll')!
    if (configurableScroller) {
      Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: configurableScroller.scrollHeight })
      Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: configurableScroller.clientHeight })
    }
    return scroller
  }

  function stubFrames() {
    let nextId = 0
    const frames = new Map<number, FrameRequestCallback>()
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.set(++nextId, callback)
      return nextId
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id)
    })
    return async (time: number) => {
      const pending = [...frames.values()]
      frames.clear()
      await act(async () => {
        for (const callback of pending) callback(time)
      })
      await flush()
    }
  }

  function firePointer(kind: string, x: number, y: number) {
    return Object.assign(new Event(kind, { bubbles: true, cancelable: true }), {
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
      clientX: x,
      clientY: y,
    })
  }

  it('starts the auto-scroll as soon as event mode opens, without pressing play', async () => {
    const runFrame = stubFrames()
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()
    await act(async () => {
      click(byText('Modo evento'))
    })
    await flush()
    const scroller = container.querySelector<HTMLElement>('.reader-scroll')!
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 1000 })
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 400 })

    // 30 px/s default: no play press needed, the reading advances on its own.
    await runFrame(0)
    for (let time = 100; time <= 1000; time += 100) await runFrame(time)
    expect(scroller.scrollTop).toBeCloseTo(30, 1)

    await act(async () => {
      tap(scroller)
    })
    await flush()
    expect(container.querySelector('[aria-label="Pausar desplazamiento"]')).not.toBeNull()
  })

  it('auto-scrolls the lyrics and holds them while a finger is on the glass', async () => {
    const runFrame = stubFrames()
    const scroller = await openEventPanel({ scrollHeight: 1000, clientHeight: 400 })

    // Opening the stage already rolled the reading; the button offers the pause.
    expect(container.querySelector('[aria-label="Pausar desplazamiento"]')).not.toBeNull()

    // 30 px/s default: the first frame sets the clock, then each 100 ms frame
    // advances 3 px (real frames are ~16 ms; every step stays inside the cap).
    await runFrame(0)
    for (let time = 100; time <= 1000; time += 100) await runFrame(time)
    expect(scroller.scrollTop).toBeCloseTo(30, 1)

    await act(async () => {
      scroller.dispatchEvent(firePointer('pointerdown', 10, 10))
    })
    await flush()
    await runFrame(2000)
    expect(scroller.scrollTop).toBeCloseTo(30, 1)

    // Lifting the finger resumes where the reading stopped.
    await act(async () => {
      scroller.dispatchEvent(firePointer('pointerup', 10, 60))
    })
    await flush()
    await runFrame(2100)
    for (let time = 2200; time <= 2600; time += 100) await runFrame(time)
    expect(scroller.scrollTop).toBeCloseTo(45, 1)

    await act(async () => {
      click(container.querySelector('[aria-label="Pausar desplazamiento"]')!)
    })
    await flush()
    await runFrame(3000)
    expect(scroller.scrollTop).toBeCloseTo(45, 1)
  })

  it('stays paused after a cancelled pointer until the finger lifts', async () => {
    const runFrame = stubFrames()
    const scroller = await openEventPanel({ scrollHeight: 1000, clientHeight: 400 })

    await runFrame(0)
    for (let time = 100; time <= 500; time += 100) await runFrame(time)
    expect(scroller.scrollTop).toBeCloseTo(15, 1)

    // The browser takes the touch for native panning: it sends pointercancel
    // instead of pointerup while the finger is still on the glass.
    await act(async () => {
      scroller.dispatchEvent(firePointer('pointerdown', 10, 10))
    })
    await flush()
    await act(async () => {
      scroller.dispatchEvent(new Event('pointercancel', { bubbles: true }))
    })
    await flush()
    await runFrame(600)
    await runFrame(700)
    expect(scroller.scrollTop).toBeCloseTo(15, 1)

    // The finger finally lifts: the touch ending resumes the reading.
    await act(async () => {
      window.dispatchEvent(Object.assign(new Event('touchend', { bubbles: true }), { touches: [] }))
    })
    await flush()
    await runFrame(800)
    await runFrame(900)
    expect(scroller.scrollTop).toBeCloseTo(18, 1)
    expect(container.querySelector('[aria-label="Pausar desplazamiento"]')).not.toBeNull()
  })

  it('stops the auto-scroll at the last line and starts over when played again', async () => {
    const runFrame = stubFrames()
    const scroller = await openEventPanel({ scrollHeight: 1000, clientHeight: 400 })
    // Pause first: the loop reads its starting position when the play press
    // arms it, so the last line has to be in place before pressing play.
    await act(async () => {
      click(container.querySelector('[aria-label="Pausar desplazamiento"]')!)
    })
    await flush()
    scroller.scrollTop = 595

    await act(async () => {
      click(container.querySelector('[aria-label="Iniciar desplazamiento"]')!)
    })
    await flush()
    await runFrame(0)
    await runFrame(100)
    await runFrame(200)

    expect(scroller.scrollTop).toBe(600)
    expect(container.querySelector('[aria-label="Iniciar desplazamiento"]')).not.toBeNull()

    await act(async () => {
      click(container.querySelector('[aria-label="Iniciar desplazamiento"]')!)
    })
    await flush()
    expect(scroller.scrollTop).toBe(0)
  })

  it('remembers the auto-scroll speed with the rest of the preferences', async () => {
    await openEventPanel()

    await act(async () => {
      click(container.querySelector('[aria-label="Desplazamiento más rápido"]')!)
    })
    await act(async () => {
      click(container.querySelector('[aria-label="Desplazamiento más rápido"]')!)
    })
    await flush()

    expect(container.querySelector('.speed-value')?.textContent).toBe('40')
    expect(JSON.parse(localStorage.getItem('letras.prefs')!).scrollSpeed).toBe(40)
  })

  it('holds its place when frames resume after a long gap', async () => {
    const runFrame = stubFrames()
    const scroller = await openEventPanel({ scrollHeight: 1000, clientHeight: 400 })

    await runFrame(0)
    for (let time = 100; time <= 1000; time += 100) await runFrame(time)
    expect(scroller.scrollTop).toBeCloseTo(30, 1)

    // The tab slept for half a minute: the frame that resumes must not spend it.
    await runFrame(31000)
    expect(scroller.scrollTop).toBeCloseTo(33, 1)
    expect(container.querySelector('[aria-label="Pausar desplazamiento"]')).not.toBeNull()
  })

  it('keeps moving at slow speeds when the browser truncates scrollTop to whole pixels', async () => {
    const runFrame = stubFrames()
    const scroller = await openEventPanel({ scrollHeight: 1000, clientHeight: 400 })
    // Browsers report scrollTop in whole pixels: Safari truncates each write,
    // so a per-frame fraction below 1 px used to vanish on every frame.
    let pixels = 0
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get: () => pixels,
      set: (next: number) => {
        pixels = Math.floor(next)
      },
    })

    // 30 px/s over one second in 25 ms frames: 0.75 px per frame, under a pixel.
    await runFrame(0)
    for (let time = 25; time <= 1000; time += 25) await runFrame(time)

    expect(scroller.scrollTop).toBe(30)
    expect(container.querySelector('[aria-label="Pausar desplazamiento"]')).not.toBeNull()
  })

  it('does not reveal the event controls on a drag and clamps the scroll speed', async () => {
    await act(async () => {
      click(container.querySelectorAll('.row')[0]!)
    })
    await flush()
    await act(async () => {
      click(byText('Modo evento'))
    })
    await flush()
    const scroller = container.querySelector('.reader-scroll')!

    await act(async () => {
      tap(scroller, { dy: 20 })
    })
    await flush()
    expect(container.querySelector('.event-panel')).toBeNull()

    await act(async () => {
      tap(scroller)
    })
    await flush()
    const slower = () => container.querySelector<HTMLButtonElement>('[aria-label="Desplazamiento más lento"]')!
    const faster = () => container.querySelector<HTMLButtonElement>('[aria-label="Desplazamiento más rápido"]')!
    for (let i = 0; i < 10; i++) {
      await act(async () => {
        click(slower())
      })
    }
    expect(container.querySelector('.speed-value')?.textContent).toBe('10')
    expect(slower().disabled).toBe(true)
    expect(JSON.parse(localStorage.getItem('letras.prefs')!).scrollSpeed).toBe(10)

    for (let i = 0; i < 30; i++) {
      await act(async () => {
        click(faster())
      })
    }
    expect(container.querySelector('.speed-value')?.textContent).toBe('120')
    expect(faster().disabled).toBe(true)
    expect(JSON.parse(localStorage.getItem('letras.prefs')!).scrollSpeed).toBe(120)
  })

  it('releases the wake lock when the open song changes', async () => {
    const release = vi.fn().mockResolvedValue(undefined)
    const request = vi.fn().mockResolvedValue({ release })
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })

    try {
      await act(async () => {
        click(container.querySelectorAll('.row')[0]!)
      })
      await flush()
      await act(async () => {
        click(byText('Modo evento'))
      })
      await flush()
      expect(request).toHaveBeenCalledWith('screen')

      // Recorrer canciones con el teclado cambia la abierta: el modo evento se va con ella.
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      })
      await flush()
      expect(container.querySelector('.app')?.getAttribute('data-event')).toBeNull()
      expect(release).toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock')
    }
  })
})
