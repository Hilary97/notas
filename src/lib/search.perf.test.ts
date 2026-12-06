import { describe, expect, it } from 'vitest'
import { buildIndex, search } from './search'
import type { Song } from '../types'

/**
 * Guards the promise that the search box answers instantly on a real library.
 * Thresholds are deliberately generous: they catch an accidental O(songs ×
 * query) scan, not micro-benchmark noise.
 */
function makeLibrary(count: number): Song[] {
  const words = [
    'luna',
    'mar',
    'camino',
    'ciudad',
    'corazón',
    'noche',
    'fuego',
    'viento',
    'sueño',
    'verano',
    'invierno',
    'distancia',
    'abrazo',
    'silencio',
    'canción',
    'río',
    'puerta',
    'memoria',
    'tiempo',
    'voz',
  ]
  return Array.from({ length: count }, (_, i) => {
    const lines = Array.from({ length: 40 }, (_, line) => {
      const lineWords = Array.from({ length: 6 }, (_, word) => words[(i * 7 + line * 3 + word) % words.length]!)
      return lineWords.join(' ')
    })
    return {
      id: `song-${i}`,
      title: `Tema ${i} ${words[i % words.length]}`,
      artist: `Artista ${i % 120}`,
      lyrics: lines.join('\n'),
      tags: [words[i % words.length]!, 'folk'],
      createdAt: i,
      updatedAt: i,
    }
  })
}

describe('search performance', () => {
  it('indexes and queries a large library inside the interaction budget', () => {
    const library = makeLibrary(4000)

    const buildStart = performance.now()
    const index = buildIndex(library)
    const buildMs = performance.now() - buildStart

    const queries = ['luna mar', 'cant', 'ciudad de noche', 'artista 9', '"luna mar"', 'coraz', 'zzz', 'viento']
    const queryStart = performance.now()
    const rounds = 25
    for (let round = 0; round < rounds; round++) {
      for (const query of queries) search(index, query)
    }
    const queryMs = (performance.now() - queryStart) / (rounds * queries.length)

    console.log(`build: ${buildMs.toFixed(0)}ms for ${library.length} songs · query: ${queryMs.toFixed(2)}ms average`)
    expect(buildMs).toBeLessThan(5000)
    expect(queryMs).toBeLessThan(20)

    // The index must still return the right songs at that size.
    const exotic = makeLibrary(1).map((song) => ({ ...song, id: 'needle', title: 'Aguja', lyrics: 'palabraunicaquenoexiste' }))
    const mixed = [...library, ...exotic]
    const grown = buildIndex(mixed)
    expect(search(grown, 'palabraunicaquenoexiste').map((hit) => hit.song.id)).toEqual(['needle'])
    expect(search(grown, 'canc').length).toBeGreaterThan(0)
  })
})
