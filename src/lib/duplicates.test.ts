import { describe, expect, it } from 'vitest'
import { addToDuplicateIndex, buildDuplicateIndex, findDuplicate } from './duplicates'
import type { Song } from '../types'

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

const stanza = (seed: string) =>
  [
    `primera línea de ${seed} con palabras propias`,
    `segunda línea de ${seed} que tampoco se repite`,
    `tercera línea de ${seed} para llegar al mínimo`,
    `cuarta línea de ${seed} y un final distinto`,
  ].join('\n')

const library: Song[] = [
  song({ id: 'a', title: 'Corazón de Luna', artist: 'Los Marcianos', lyrics: stanza('la luna') }),
  song({ id: 'b', title: 'Sobre Mis Pies', artist: '', lyrics: stanza('el camino') }),
  song({ id: 'c', title: 'Amor Eterno', artist: 'Otro', lyrics: `otra letra completamente distinta\n${'x'.repeat(60)}` }),
]

const index = buildDuplicateIndex(library)

describe('findDuplicate', () => {
  it('detects the same lyrics published under another title', () => {
    const match = findDuplicate(index, { title: 'Corazón Lunar', artist: 'Nadie', lyrics: stanza('la luna') })
    expect(match).toMatchObject({ reason: 'lyrics', score: 1 })
    expect(match?.song.id).toBe('a')
  })

  it('detects the same title and artist even with other case and accents', () => {
    const match = findDuplicate(index, { title: 'CORAZON de luna', artist: 'los marcianos', lyrics: 'nada parecido' })
    expect(match).toMatchObject({ reason: 'title', score: 1 })
    expect(match?.song.id).toBe('a')
  })

  it('detects the same title when one of the artists is empty', () => {
    const match = findDuplicate(index, { title: 'Sobre Mis Pies', artist: 'Alguien', lyrics: 'letra nueva distinta' })
    expect(match).toMatchObject({ reason: 'title' })
    expect(match?.song.id).toBe('b')
  })

  it('detects nearly the same lyrics with a similar title', () => {
    const lyrics = `${stanza('el camino')}\nquinta línea agregada después`
    const match = findDuplicate(index, { title: 'Sobre Mis Pies (en vivo)', artist: '', lyrics })
    expect(match?.reason).toBe('similar')
    expect(match?.song.id).toBe('b')
    expect(match?.score).toBeGreaterThan(0.6)
  })

  it('does not confuse two different songs that share a common word', () => {
    const lyrics = `camino distinto con otras palabras\n${'y'.repeat(80)}`
    expect(findDuplicate(index, { title: 'Amor de Verano', artist: 'Otro', lyrics })).toBeNull()
  })

  it('never treats empty or very short lyrics as a duplicate', () => {
    expect(findDuplicate(index, { title: 'Nueva', artist: '', lyrics: '' })).toBeNull()
    expect(findDuplicate(index, { title: 'Nueva', artist: '', lyrics: 'corta' })).toBeNull()
  })

  it('returns nothing for a song that is not in the library', () => {
    const lyrics = 'totalmente distinta\napenas se parece\na cualquier otra letra\ndel cancionero entero'
    expect(findDuplicate(index, { title: 'Totalmente Nueva', artist: 'Nadie', lyrics })).toBeNull()
  })

  it('finds a duplicate added after the index was built', () => {
    const grown = buildDuplicateIndex([])
    expect(findDuplicate(grown, { title: 'Sobre Mis Pies', artist: '', lyrics: stanza('el camino') })).toBeNull()
    addToDuplicateIndex(grown, song({ id: 'late', title: 'Sobre Mis Pies', lyrics: stanza('el camino') }))
    const match = findDuplicate(grown, { title: 'Sobre Mis Pies', artist: '', lyrics: stanza('el camino') })
    expect(match?.song.id).toBe('late')
  })

  it('returns the library record itself', () => {
    const match = findDuplicate(index, { title: 'Corazón de Luna', artist: 'Los Marcianos', lyrics: stanza('la luna') })
    expect(match?.song).toBe(library[0])
  })
})

describe('duplicate detection at library scale', () => {
  it('stays inside the import budget for 4000 songs and 211 candidates', () => {
    const words = ['luna', 'mar', 'camino', 'ciudad', 'corazon', 'noche', 'fuego', 'viento', 'sueno', 'verano']
    const big: Song[] = Array.from({ length: 4000 }, (_, i) =>
      song({
        id: `s${i}`,
        title: `Tema ${i} ${words[i % words.length]}`,
        artist: `Artista ${i % 120}`,
        lyrics: Array.from({ length: 30 }, (_, line) =>
          Array.from({ length: 6 }, (_, word) => `${words[(i + line + word) % words.length]}${i % 97}`).join(' '),
        ).join('\n'),
      }),
    )

    const start = performance.now()
    const grown = buildDuplicateIndex(big)
    const buildMs = performance.now() - start

    const queryStart = performance.now()
    let found = 0
    for (let i = 0; i < 211; i++) {
      const source = big[(i * 17) % big.length]!
      const match = findDuplicate(grown, { title: source.title, artist: source.artist, lyrics: source.lyrics })
      if (match) found += 1
    }
    const queryMs = performance.now() - queryStart

    console.log(`index: ${buildMs.toFixed(0)}ms for ${big.length} songs · 211 lookups: ${queryMs.toFixed(0)}ms · hits: ${found}`)
    expect(found).toBe(211)
    expect(buildMs + queryMs).toBeLessThan(2000)
  })
})
