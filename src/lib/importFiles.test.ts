import { describe, expect, it } from 'vitest'
import { readImportFile, readImportFiles } from './importFiles'
import { makeTar } from '../testUtils/makeTar'

const NOTE = `<ZNote><ZMeta><ZTitle>Gabino</ZTitle></ZMeta>
<ZContent><![CDATA[<content><div><div>Gabino Barrera no entendía razones<br/>andando en la borrachera</div></div></content>]]></ZContent></ZNote>`

describe('readImportFile', () => {
  it('reads a Znote export file', async () => {
    const file = new File([makeTar([{ name: 'abc/Note.znel', text: NOTE }])], 'abc.znote')
    const result = await readImportFile(file)
    expect(result.kind).toBe('lyrics')
    expect(result.note).toBe('cuaderno Znote')
    if (result.kind !== 'lyrics') throw new Error('unreachable')
    expect(result.songs[0]).toMatchObject({ title: 'Gabino' })
    expect(result.songs[0]!.lyrics).toContain('andando en la borrachera')
  })

  it('reads an HTML page', async () => {
    const html = '<html><body><div class="song"><h2>Otra</h2><pre>letra</pre></div></body></html>'
    const result = await readImportFile(new File([html], 'letras.html'))
    expect(result.kind).toBe('lyrics')
    if (result.kind !== 'lyrics') throw new Error('unreachable')
    expect(result.songs).toHaveLength(1)
  })

  it('reads a JSON backup by extension', async () => {
    const backup = JSON.stringify({ app: 'letras', version: 1, songs: [{ id: 'x', title: 'T', lyrics: 'l' }] })
    const result = await readImportFile(new File([backup], 'letras.json'))
    expect(result.kind).toBe('backup')
    if (result.kind !== 'backup') throw new Error('unreachable')
    expect(result.songs[0]).toMatchObject({ id: 'x', title: 'T' })
  })

  it('detects a JSON backup without the right extension', async () => {
    const backup = JSON.stringify({ app: 'letras', version: 1, songs: [{ id: 'x', title: 'T', lyrics: 'l' }] })
    const result = await readImportFile(new File([backup], 'respaldo.txt'))
    expect(result.kind).toBe('backup')
  })

  it('fails with the file name when there is nothing to read', async () => {
    await expect(readImportFile(new File(['<html><body></body></html>'], 'vacio.html'))).rejects.toThrow(/vacio\.html/)
    await expect(readImportFile(new File([makeTar([{ name: 'x.txt', text: 'nada' }])], 'roto.znote'))).rejects.toThrow(
      /roto\.znote/,
    )
  })
})

describe('readImportFiles', () => {
  const note = (title: string, lyrics = 'línea uno\nlínea dos') =>
    makeTar([
      {
        name: 'abc/Note.znel',
        text: `<ZNote><ZMeta><ZTitle>${title}</ZTitle></ZMeta><ZContent><![CDATA[<content><div>${lyrics.replace(/\n/g, '<br/>')}</div></content>]]></ZContent></ZNote>`,
      },
    ])

  const withPath = (file: File, path: string) => {
    Object.defineProperty(file, 'webkitRelativePath', { value: path, configurable: true })
    return file
  }

  it('tags every lyric with its notebook name taken from meta.json', async () => {
    const meta = new File(
      [JSON.stringify({ data_type: 'NOTEBOOK', name: 'Mis Melodias', notebook_id: 'nb191' })],
      'meta.json',
    )
    const files = [
      withPath(meta, 'export/nb191/meta.json'),
      withPath(new File([note('Tema Uno')], 'a.znote'), 'export/nb191/a.znote'),
      withPath(new File([note('Tema Dos')], 'b.znote'), 'export/nb191/b.znote'),
    ]

    const result = await readImportFiles(files)
    expect(result.notebooks).toEqual(['Mis Melodias'])
    expect(result.problems).toEqual([])
    expect(result.lyrics.map((song) => [song.title, song.tag])).toEqual([
      ['Tema Uno', 'Mis Melodias'],
      ['Tema Dos', 'Mis Melodias'],
    ])
  })

  it('assigns each note the notebook folder it lives in', async () => {
    const meta = (name: string) => new File([JSON.stringify({ data_type: 'NOTEBOOK', name })], 'meta.json')
    const files = [
      withPath(meta('Misa'), 'export/nb20/meta.json'),
      withPath(meta('Mis Melodias'), 'export/nb191/meta.json'),
      withPath(new File([note('Cordero')], 'c.znote'), 'export/nb20/c.znote'),
      withPath(new File([note('Señor')], 's.znote'), 'export/nb191/s.znote'),
    ]

    const result = await readImportFiles(files)
    expect(result.lyrics.map((song) => song.tag)).toEqual(['Misa', 'Mis Melodias'])
  })

  it('does not treat a notebook meta.json as a broken backup', async () => {
    const meta = withPath(new File([JSON.stringify({ data_type: 'NOTEBOOK', name: 'Misa' })], 'meta.json'), 'x/meta.json')
    const result = await readImportFiles([meta])
    expect(result.problems).toEqual([])
    expect(result.lyrics).toEqual([])
    expect(result.backups).toEqual([])
  })

  it('leaves lyrics untagged when the files come without their folder', async () => {
    const result = await readImportFiles([new File([note('Suelta')], 'suelta.znote')])
    expect(result.lyrics[0]!.tag).toBeUndefined()
  })

  it('collects the files that could not be read without failing the batch', async () => {
    const result = await readImportFiles([
      new File([note('Buena')], 'buena.znote'),
      new File(['<html><body></body></html>'], 'rota.html'),
    ])
    expect(result.lyrics).toHaveLength(1)
    expect(result.problems).toHaveLength(1)
    expect(result.problems[0]).toMatch(/rota\.html/)
  })
})
