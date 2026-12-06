export type TarEntry = { name: string; data: Uint8Array }

function field(header: Uint8Array, start: number, length: number, decoder: TextDecoder): string {
  return decoder.decode(header.subarray(start, start + length)).replace(/\0[\s\S]*$/, '').trim()
}

/**
 * Minimal tar reader: enough for the Znote export, where every `.znote` file
 * is an uncompressed tar holding a single `Note.znel` document.
 */
export function readTar(buffer: ArrayBuffer): TarEntry[] {
  const bytes = new Uint8Array(buffer)
  const decoder = new TextDecoder()
  const entries: TarEntry[] = []
  let offset = 0

  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512)
    if (header.every((byte) => byte === 0)) break

    const name = field(header, 0, 100, decoder)
    const prefix = field(header, 257, 6, decoder) === 'ustar' ? field(header, 345, 155, decoder) : ''
    const size = Number.parseInt(field(header, 124, 12, decoder), 8) || 0
    const typeFlag = String.fromCharCode(header[156] ?? 0)
    const dataStart = offset + 512

    if (name && (typeFlag === '0' || typeFlag === '\0')) {
      entries.push({
        name: prefix ? `${prefix}/${name}` : name,
        data: bytes.subarray(dataStart, dataStart + size),
      })
    }

    offset = dataStart + Math.ceil(size / 512) * 512
    if (size === 0 && name === '') break
  }

  return entries
}
