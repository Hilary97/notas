import { describe, expect, it } from 'vitest'
import { parseSongHtml } from './importHtml'

describe('parseSongHtml', () => {
  it('reads song containers with title, artist and lyrics', () => {
    const html = `<!doctype html><html><body>
      <div class="song">
        <h2>Corazón de Luna</h2>
        <p class="artist">Los Marcianos</p>
        <pre>Camino por la ciudad
buscando una canción</pre>
      </div>
      <div class="song">
        <h2>Otra Canción</h2>
        <p class="artist">Distinto</p>
        <pre>la luna llena
sobre el mar</pre>
      </div>
    </body></html>`

    const { songs, strategy } = parseSongHtml(html)
    expect(strategy).toBe('contenedores de canción')
    expect(songs).toEqual([
      { title: 'Corazón de Luna', artist: 'Los Marcianos', lyrics: 'Camino por la ciudad\nbuscando una canción' },
      { title: 'Otra Canción', artist: 'Distinto', lyrics: 'la luna llena\nsobre el mar' },
    ])
  })

  it('reads headings followed by their lyric paragraphs', () => {
    const html = `<html><body><article>
      <h1>Canción A</h1>
      <p>línea uno</p>
      <p>línea dos</p>
      <h1>Canción B</h1>
      <p>otra letra</p>
    </article></body></html>`

    const { songs, strategy } = parseSongHtml(html)
    expect(strategy).toBe('títulos con su letra debajo')
    expect(songs).toHaveLength(2)
    expect(songs[0]).toMatchObject({ title: 'Canción A', lyrics: 'línea uno\n\nlínea dos' })
    expect(songs[1]).toMatchObject({ title: 'Canción B', lyrics: 'otra letra' })
  })

  it('splits "Título - Artista" into both fields', () => {
    const html = `<html><body>
      <h2 class="title">Luna - Los Marcianos</h2>
      <div class="song"><h2>Luna - Los Marcianos</h2><pre>letra</pre></div>
    </body></html>`

    const { songs } = parseSongHtml(html)
    expect(songs[0]).toMatchObject({ title: 'Luna', artist: 'Los Marcianos', lyrics: 'letra' })
  })

  it('reads a single-song page using its document title', () => {
    const html = `<html><head><title>Mi Tema</title></head><body>
      <p>primera línea</p><p>segunda línea</p>
    </body></html>`

    const { songs, strategy } = parseSongHtml(html)
    expect(strategy).toBe('página de una sola letra')
    expect(songs).toHaveLength(1)
    expect(songs[0]).toMatchObject({ title: 'Mi Tema' })
    expect(songs[0]!.lyrics).toContain('primera línea')
  })

  it('never imports script or style text as lyrics', () => {
    const html = `<html><body><div class="song"><h2>Tema</h2>
      <script>var secreto = 'no'</script>
      <style>.x{color:red}</style>
      <pre>letra real</pre>
    </div></body></html>`

    const { songs } = parseSongHtml(html)
    expect(songs[0]!.lyrics).toBe('letra real')
  })

  it('collapses runs of blank lines and trailing spaces', () => {
    const html = `<html><body><div class="song"><h2>Tema</h2><pre>uno   


dos    </pre></div></body></html>`
    const { songs } = parseSongHtml(html)
    expect(songs[0]!.lyrics).toBe('uno\n\ndos')
  })

  it('drops duplicated songs from the same file', () => {
    const html = `<html><body>
      <div class="song"><h2>Igual</h2><pre>misma letra</pre></div>
      <div class="song"><h2>Igual</h2><pre>misma letra</pre></div>
    </body></html>`

    expect(parseSongHtml(html).songs).toHaveLength(1)
  })

  it('returns an empty result instead of junk for a page without lyrics', () => {
    const html = `<html><head><title></title></head><body><nav>menu</nav></body></html>`
    expect(parseSongHtml(html)).toEqual({ songs: [], strategy: 'sin coincidencias' })
  })
})
