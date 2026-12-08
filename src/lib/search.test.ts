import { describe, expect, it } from 'vitest'
import { normalize, tokenize } from './normalize'
import { buildIndex, search } from './search'
import { matchRanges } from './highlight'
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

const songs: Song[] = [
  song({
    id: 'corazon',
    title: 'Corazón de Luna',
    artist: 'Los Marcianos',
    lyrics: 'Camino por la ciudad\nbuscando una canción\nque hable de vos',
    tags: ['pop', 'clásico'],
    updatedAt: 3,
  }),
  song({
    id: 'otra',
    title: 'Otra Canción',
    artist: 'Distinto',
    lyrics: 'la luna llena sobre el mar\nnada más',
    tags: ['rock'],
    updatedAt: 5,
  }),
  song({
    id: 'tercera',
    title: 'Mar Adentro',
    artist: 'Alguien',
    lyrics: 'el mar y la luna\nluna llena y mar\ntodo el mar',
    tags: ['folk'],
    updatedAt: 1,
  }),
]

const index = buildIndex(songs)

describe('normalize', () => {
  it('strips accents, case and punctuation', () => {
    expect(normalize('Canción de Cuna, ¡nº 1!')).toBe('cancion de cuna n 1')
  })

  it('folds ñ and collapses whitespace', () => {
    expect(normalize('  AÑO   nuevo \n\n')).toBe('ano nuevo')
  })

  it('drops symbols but keeps words and numbers', () => {
    expect(normalize('amor — odio... 1970')).toBe('amor odio 1970')
  })

  it('tokenizes into words', () => {
    expect(tokenize('Luna llena, luna')).toEqual(['luna', 'llena', 'luna'])
    expect(tokenize('   ')).toEqual([])
  })
})

describe('search', () => {
  it('finds a song by an accented title typed without accents', () => {
    const hits = search(index, 'cancion')
    expect(hits.map((h) => h.song.id)).toContain('corazon')
  })

  it('finds a song by a word that only appears in the lyrics', () => {
    const hits = search(index, 'ciudad')
    expect(hits.map((h) => h.song.id)).toEqual(['corazon'])
  })

  it('finds a song by artist and by tag', () => {
    expect(search(index, 'marcianos').map((h) => h.song.id)).toEqual(['corazon'])
    expect(search(index, 'clasico').map((h) => h.song.id)).toEqual(['corazon'])
  })

  it('requires every word of the query when that is possible', () => {
    const hits = search(index, 'luna mar')
    expect(hits.map((h) => h.song.id).sort()).toEqual(['otra', 'tercera'])
    expect(hits.map((h) => h.song.id)).not.toContain('corazon')
  })

  it('prefers the whole word over a longer word that starts the same', () => {
    expect(search(index, 'mar').map((h) => h.song.id).sort()).toEqual(['otra', 'tercera'])
  })

  it('matches the last word as a prefix while typing', () => {
    const hits = search(index, 'marc')
    expect(hits.map((h) => h.song.id)).toEqual(['corazon'])
  })

  it('does not prefix-match a finished word after a trailing space', () => {
    expect(search(index, 'marc ')).toEqual([])
  })

  it('honours a quoted phrase as contiguous words', () => {
    const phrase = search(index, '"luna llena"')
    expect(phrase.map((h) => h.song.id).sort()).toEqual(['otra', 'tercera'])
    const reversed = search(index, '"llena luna"')
    expect(reversed).toEqual([])
  })

  it('ranks a title match above a lyric match', () => {
    const hits = search(index, 'luna')
    expect(hits[0]!.song.title).toBe('Corazón de Luna')
  })

  it('finds a song by the initials of its title words', () => {
    expect(search(index, 'cdl').map((h) => h.song.id)).toContain('corazon')
  })

  it('matches the initials as a prefix while typing', () => {
    expect(search(index, 'cd').map((h) => h.song.id)).toContain('corazon')
  })

  it('does not match initials for a finished word after a trailing space', () => {
    expect(search(index, 'cdl ')).toEqual([])
  })

  it('does not match initials with a multi-word query', () => {
    expect(search(index, 'cdl xyz')).toEqual([])
  })

  it('matches initials when the title carries numbering or extra words in front', () => {
    const messy = buildIndex([
      song({ id: 'num', title: '01 - Corazón de Luna', updatedAt: 2 }),
      song({ id: 'dash', title: 'Los Marcianos - Corazón de Luna', updatedAt: 1 }),
    ])
    expect(search(messy, 'cdl').map((h) => h.song.id).sort()).toEqual(['dash', 'num'])
  })

  it('matches initials that skip the connector words of the title', () => {
    expect(search(index, 'cl').map((h) => h.song.id)).toContain('corazon')
  })

  it('keeps the shorthand when the title has a tail in brackets', () => {
    const tail = buildIndex([song({ id: 'vivo', title: 'Corazón de Luna (en vivo)', updatedAt: 1 })])
    expect(search(tail, 'cdl').map((h) => h.song.id)).toEqual(['vivo'])
    expect(search(tail, 'clv').map((h) => h.song.id)).toEqual(['vivo'])
  })

  it('does not match initials inside a quoted phrase', () => {
    expect(search(index, '"cdl"')).toEqual([])
    expect(search(index, '"llena" cdl').map((h) => h.song.id)).not.toContain('corazon')
  })

  it('does not use initials for a single typed character', () => {
    expect(search(index, 'c').map((h) => h.song.id)).toEqual(['otra', 'corazon'])
  })

  it('folds accents on the first letter of a title word', () => {
    const accented = buildIndex([
      ...songs,
      song({ id: 'arbol', title: 'Árbol de Luna', lyrics: 'sombra', tags: ['folk'], updatedAt: 0 }),
    ])
    expect(search(accented, 'adl').map((h) => h.song.id)).toEqual(['arbol'])
    expect(search(accented, 'ad').map((h) => h.song.id)).toContain('arbol')
    expect(search(accented, 'ÁD').map((h) => h.song.id)).toContain('arbol')
  })

  it('never lists a song twice when the word and the initials both match', () => {
    const both = buildIndex([song({ id: 'both', title: 'Cd de Luna', lyrics: 'x', tags: [], updatedAt: 2 })])
    expect(search(both, 'cd').map((h) => h.song.id)).toEqual(['both'])
  })

  it('ranks an exact title word over initials over an exact artist word', () => {
    const rank = buildIndex([
      song({ id: 'tit', title: 'Cdl de Noche', updatedAt: 3 }),
      song({ id: 'ini', title: 'Corazón de Luna', updatedAt: 2 }),
      song({ id: 'art', title: 'Otra Cosa', artist: 'Cdl', updatedAt: 1 }),
    ])
    const hits = search(rank, 'cdl')
    expect(hits.map((h) => h.song.id)).toEqual(['tit', 'ini', 'art'])
    expect(hits[1]!.score).toBeCloseTo(11.5, 5)
    expect(hits[2]!.score).toBeCloseTo(11.2, 5)
  })

  it('falls back to partial matches when no song has every word', () => {
    const hits = search(index, 'ciudad inexistente')
    expect(hits.map((h) => h.song.id)).toEqual(['corazon'])
  })

  it('returns everything, newest first, for an empty query', () => {
    expect(search(index, '   ').map((h) => h.song.id)).toEqual(['otra', 'corazon', 'tercera'])
  })

  it('returns nothing for a word that does not exist', () => {
    expect(search(index, 'zzzz')).toEqual([])
  })

  it('reports the matched terms and a lyric snippet', () => {
    const [hit] = search(index, 'ciudad')
    expect(hit!.matched).toEqual(['ciudad'])
    expect(hit!.snippet).toContain('Camino por la ciudad')
  })

  it('respects the result limit', () => {
    expect(search(index, 'luna', { limit: 1 })).toHaveLength(1)
  })

  it('refreshes results after the index is rebuilt', () => {
    const grown = buildIndex([...songs, song({ id: 'nueva', title: 'Zzz única', lyrics: 'zzz' })])
    expect(search(grown, 'zzz')).toHaveLength(1)
  })
})

describe('matchRanges', () => {
  it('points at the original text, accents included', () => {
    const text = 'CancióN de ciudad'
    expect(matchRanges(text, ['cancion'])).toEqual([[0, 7]])
    expect(matchRanges(text, ['ciudad'])).toEqual([[11, 17]])
  })

  it('returns every occurrence and merges nothing', () => {
    expect(matchRanges('luna llena, luna', ['luna'])).toEqual([
      [0, 4],
      [12, 16],
    ])
  })

  it('ignores punctuation between letters of the query word boundaries', () => {
    expect(matchRanges('amor, amor', ['amor'])).toEqual([
      [0, 4],
      [6, 10],
    ])
  })

  it('returns no ranges for empty or unmatched input', () => {
    expect(matchRanges('texto', [])).toEqual([])
    expect(matchRanges('texto', ['nada'])).toEqual([])
  })
})
