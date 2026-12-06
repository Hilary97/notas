// Generates the app icons as real PNGs without any image dependency.
// The mark is a beamed eighth-note pair (♫) on a saturated gradient, drawn
// full-bleed so iOS (apple-touch-icon) and Android (maskable) both look right.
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

function png(size, rgb) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB, no alpha: iOS fills transparent pixels with black
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0 // filter: none
    rgb.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const lerp = (a, b, t) => a + (b - a) * t
const clampByte = (value) => Math.max(0, Math.min(255, Math.round(value)))

/** Background: indigo to violet corner gradient plus a soft top-left light. */
function background(x, y, size) {
  const t = (x / size) * 0.45 + (y / size) * 0.55
  const light = Math.max(0, 1 - Math.hypot(x / size - 0.3, y / size - 0.22) * 1.7) ** 2
  return [
    lerp(118, 76, t) + light * 30,
    lerp(132, 50, t) + light * 26,
    lerp(250, 200, t) + light * 5,
  ]
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lengthSquared = dx * dx + dy * dy
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSquared))
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t))
}

/**
 * Draws the ♫ mark into a coverage buffer (0..1) at supersampled resolution.
 * All geometry is expressed in a 0..1 square so the same code fits every size.
 */
function drawNote(u, v, coverage, stride) {
  const stemWidth = 0.062
  const heads = [
    { cx: 0.315, cy: 0.745, rx: 0.125, ry: 0.098, angle: -0.32, stemX: 0.437 },
    { cx: 0.655, cy: 0.678, rx: 0.125, ry: 0.098, angle: -0.32, stemX: 0.777 },
  ]
  const stemTop = [0.255, 0.19]
  const beamWidth = 0.115

  const cover = (index) => {
    coverage[index] = 1
  }

  heads.forEach((head, i) => {
    const cos = Math.cos(head.angle)
    const sin = Math.sin(head.angle)
    const x0 = Math.floor((head.cx - head.rx * 1.6) * stride)
    const x1 = Math.ceil((head.cx + head.rx * 1.6) * stride)
    const y0 = Math.floor((head.cy - head.ry * 1.9) * stride)
    const y1 = Math.ceil((head.cy + head.ry * 1.9) * stride)
    for (let y = Math.max(0, y0); y < Math.min(stride, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(stride, x1); x++) {
        const px = (x + 0.5) / stride - head.cx
        const py = (y + 0.5) / stride - head.cy
        const rx = px * cos - py * sin
        const ry = px * sin + py * cos
        if ((rx * rx) / (head.rx * head.rx) + (ry * ry) / (head.ry * head.ry) <= 1) cover(y * stride + x)
      }
    }

    // Stem: from the right edge of the head up to its top.
    const segX1 = head.stemX
    const segY1 = head.cy
    const segX2 = head.stemX
    const segY2 = stemTop[i]
    const sx0 = Math.floor((segX1 - stemWidth) * stride)
    const sx1 = Math.ceil((segX1 + stemWidth) * stride)
    const sy0 = Math.floor((segY2 - stemWidth) * stride)
    const sy1 = Math.ceil((segY1 + stemWidth) * stride)
    for (let y = Math.max(0, sy0); y < Math.min(stride, sy1); y++) {
      for (let x = Math.max(0, sx0); x < Math.min(stride, sx1); x++) {
        const px = (x + 0.5) / stride
        const py = (y + 0.5) / stride
        if (distanceToSegment(px, py, segX1, segY1, segX2, segY2) <= stemWidth / 2) cover(y * stride + x)
      }
    }
  })

  // Beam joining both stems.
  const bx0 = Math.floor((heads[0].stemX - beamWidth) * stride)
  const bx1 = Math.ceil((heads[1].stemX + beamWidth) * stride)
  const by0 = Math.floor((stemTop[1] - beamWidth) * stride)
  const by1 = Math.ceil((stemTop[0] + beamWidth) * stride)
  for (let y = Math.max(0, by0); y < Math.min(stride, by1); y++) {
    for (let x = Math.max(0, bx0); x < Math.min(stride, bx1); x++) {
      const px = (x + 0.5) / stride
      const py = (y + 0.5) / stride
      if (distanceToSegment(px, py, heads[0].stemX, stemTop[0], heads[1].stemX, stemTop[1]) <= beamWidth / 2) {
        cover(y * stride + x)
      }
    }
  }
}

function drawIcon(size) {
  const supersample = size >= 512 ? 3 : 4
  const stride = size * supersample
  const coverage = new Uint8Array(stride * stride)
  drawNote(0, 0, coverage, stride)

  const rgb = Buffer.alloc(size * size * 3)
  const samples = supersample * supersample
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let covered = 0
      for (let sy = 0; sy < supersample; sy++) {
        for (let sx = 0; sx < supersample; sx++) {
          covered += coverage[(y * supersample + sy) * stride + (x * supersample + sx)]
        }
      }
      const alpha = covered / samples
      const [r, g, b] = background(x, y, size)
      const at = (y * size + x) * 3
      // Clamp before writing: Buffer truncates modulo 256 and would flip the
      // bright corner into a dark, wrong hue.
      rgb[at] = clampByte(lerp(r, 255, alpha))
      rgb[at + 1] = clampByte(lerp(g, 255, alpha))
      rgb[at + 2] = clampByte(lerp(b, 255, alpha))
    }
  }
  return rgb
}

mkdirSync(resolve(root, 'public/icons'), { recursive: true })
const targets = [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]
for (const [name, size] of targets) {
  const out = resolve(root, `public/icons/${name}`)
  writeFileSync(out, png(size, drawIcon(size)))
  console.log(`wrote ${out} (${size}x${size})`)
}
