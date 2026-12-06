/** Builds a minimal ustar archive so the parser is tested against real tar bytes. */
export function makeTar(files: Array<{ name: string; text: string }>): ArrayBuffer {
  const encoder = new TextEncoder()
  const blocks: Uint8Array[] = []

  for (const file of files) {
    const data = encoder.encode(file.text)
    const header = new Uint8Array(512)
    header.set(encoder.encode(file.name).subarray(0, 100), 0)
    encoder.encode('0000644\0').forEach((byte, i) => (header[100 + i] = byte))
    encoder.encode('0000000\0').forEach((byte, i) => (header[108 + i] = byte))
    encoder.encode('0000000\0').forEach((byte, i) => (header[116 + i] = byte))
    const size = `${data.length.toString(8).padStart(11, '0')}\0`
    encoder.encode(size).forEach((byte, i) => (header[124 + i] = byte))
    const mtime = `00000000000\0`
    encoder.encode(mtime).forEach((byte, i) => (header[136 + i] = byte))
    header[156] = '0'.charCodeAt(0)
    header.set(encoder.encode('ustar\0'), 257)
    header.set(encoder.encode('00'), 263)
    // Checksum: spaces while summing, then the octal value.
    for (let i = 148; i < 156; i++) header[i] = 32
    const sum = header.reduce((total, byte) => total + byte, 0)
    encoder.encode(`${sum.toString(8).padStart(6, '0')}\0 `).forEach((byte, i) => (header[148 + i] = byte))

    blocks.push(header, data)
    const padding = (512 - (data.length % 512)) % 512
    if (padding > 0) blocks.push(new Uint8Array(padding))
  }
  blocks.push(new Uint8Array(1024))

  const total = blocks.reduce((size, block) => size + block.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const block of blocks) {
    out.set(block, offset)
    offset += block.length
  }
  return out.buffer
}
