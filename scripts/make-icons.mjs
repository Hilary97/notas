// Generates the PWA icons as real PNGs without any image dependency.
// Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function png(size, pixels) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0 // filter: none
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function drawIcon(size) {
  const px = Buffer.alloc(size * size * 4)
  const set = (x, y, [r, g, b, a]) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    px[i] = r
    px[i + 1] = g
    px[i + 2] = b
    px[i + 3] = a
  }
  // Rounded-square background with a vertical indigo -> violet gradient.
  const radius = size * 0.22
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.min(Math.max(x, radius), size - radius)
      const cy = Math.min(Math.max(y, radius), size - radius)
      const d = Math.hypot(x - cx, y - cy)
      const edge = Math.min(1, Math.max(0, radius - d + 0.5))
      if (edge <= 0) continue
      const t = y / size
      set(x, y, [Math.round(90 - 40 * t), Math.round(80 - 20 * t), Math.round(235 - 20 * t), Math.round(255 * edge)])
    }
  }
  // Three "lyric lines" glyph.
  const lineH = size * 0.075
  const gap = size * 0.055
  const widths = [0.52, 0.4, 0.28]
  const totalH = lineH * 3 + gap * 2
  let y0 = Math.round((size - totalH) / 2)
  for (const w of widths) {
    const x0 = Math.round(size * 0.22)
    const x1 = Math.round(size * 0.22 + size * w)
    for (let y = y0; y < y0 + lineH; y++) {
      for (let x = x0; x < x1; x++) set(x, y, [244, 244, 255, 255])
    }
    y0 = Math.round(y0 + lineH + gap)
  }
  return px
}

mkdirSync(resolve(root, 'public/icons'), { recursive: true })
for (const size of [192, 512]) {
  const out = resolve(root, `public/icons/icon-${size}.png`)
  writeFileSync(out, png(size, drawIcon(size)))
  console.log(`wrote ${out}`)
}
