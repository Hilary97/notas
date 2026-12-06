import { describe, expect, it } from 'vitest'
import { parseZnel, parseZnote } from './znote'
import { readTar } from './tar'
import { makeTar } from '../testUtils/makeTar'

const NOTE = `<?xml version="1.0" encoding="UTF-8"?>
<ZNote znelVersion="1" znmlVersion="1">
    <ZMeta>
        <ZTitle>Gabino</ZTitle>
        <ZNoteType typeVersion="1">note/mixed</ZNoteType>
    </ZMeta>
    <ZContent><![CDATA[<content><div><div>Gabino Barrera no entendía razones<br/>andando en la borrachera</div><div>Usaba pistolas con séis cargadoras<br/>le daba gusto a cualquiera.</div></div></content>]]></ZContent>
</ZNote>`

describe('readTar', () => {
  it('reads file names and contents', () => {
    const tar = makeTar([{ name: 'abc/Note.znel', text: 'hola' }])
    const entries = readTar(tar)
    expect(entries).toHaveLength(1)
    expect(entries[0]!.name).toBe('abc/Note.znel')
    expect(new TextDecoder().decode(entries[0]!.data)).toBe('hola')
  })

  it('returns nothing for an empty archive', () => {
    expect(readTar(new Uint8Array(1024).buffer)).toEqual([])
  })
})

describe('parseZnel', () => {
  it('reads the title and turns the note body into lyric lines', () => {
    expect(parseZnel(NOTE)).toEqual({
      title: 'Gabino',
      artist: '',
      lyrics: 'Gabino Barrera no entendía razones\nandando en la borrachera\n\nUsaba pistolas con séis cargadoras\nle daba gusto a cualquiera.',
    })
  })

  it('decodes entities in the title and splits "Título - Artista"', () => {
    const xml = NOTE.replace('<ZTitle>Gabino</ZTitle>', '<ZTitle>Luna &amp; Sol - Los Marcianos</ZTitle>')
    expect(parseZnel(xml)).toMatchObject({ title: 'Luna & Sol', artist: 'Los Marcianos' })
  })

  it('names an untitled note after its first line', () => {
    const xml = NOTE.replace('<ZTitle>Gabino</ZTitle>', '<ZTitle>Untitled</ZTitle>')
    expect(parseZnel(xml)?.title).toBe('Gabino Barrera no entendía razones')
  })

  it('ignores script content and returns null without a body', () => {
    const withScript = NOTE.replace('<content>', '<content><script>var x = 1</script>')
    expect(parseZnel(withScript)?.lyrics).not.toContain('var x')
    expect(parseZnel('<ZNote><ZTitle>x</ZTitle></ZNote>')).toBeNull()
  })
})

describe('parseZnote', () => {
  it('reads a .znote archive end to end', () => {
    const buffer = makeTar([{ name: '3jvid/Note.znel', text: NOTE }])
    expect(parseZnote(buffer)).toMatchObject({ title: 'Gabino' })
  })

  it('returns null when the archive has no note inside', () => {
    expect(parseZnote(makeTar([{ name: 'readme.txt', text: 'nada' }]))).toBeNull()
  })
})
