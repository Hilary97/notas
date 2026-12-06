import { describe, expect, it } from 'vitest'
import { readImportFile } from './importFiles'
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
