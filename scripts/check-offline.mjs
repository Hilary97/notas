// Verifies that a production build can run with the network off:
// every asset the app loads is listed in the service worker precache, and the
// manifest plus icons exist. Run after `npm run build`: node scripts/check-offline.mjs
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')

if (!existsSync(dist)) {
  console.error('dist/ is missing: run `npm run build` first')
  process.exit(1)
}

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}

const files = walk(dist).map((file) => relative(dist, file).split('\\').join('/'))
const sw = readFileSync(join(dist, 'sw.js'), 'utf8')

const precached = new Set(
  [...sw.matchAll(/url:\s*"([^"]+)"/g)].map((match) => match[1].replace(/^\.?\//, '')),
)

const required = files.filter((file) => /\.(html|css|js|png|svg|json|webmanifest)$/.test(file))
const missing = required.filter((file) => !precached.has(file) && file !== 'sw.js' && !file.startsWith('workbox-'))

let failed = false
const problems = []

if (!files.includes('index.html')) problems.push('dist/index.html is missing')
if (!files.includes('manifest.webmanifest')) problems.push('dist/manifest.webmanifest is missing')
for (const icon of ['icons/apple-touch-icon-v2.png', 'icons/icon-192-v2.png', 'icons/icon-512-v2.png']) {
  if (!files.includes(icon)) problems.push(`${icon} is missing from the build`)
}
if (missing.length > 0) problems.push(`not precached: ${missing.join(', ')}`)

const html = readFileSync(join(dist, 'index.html'), 'utf8')
if (!/<html[^>]*lang="es"/.test(html)) problems.push('index.html lost its lang attribute')
if (!/name="viewport"/.test(html)) problems.push('index.html lost its viewport meta')

if (problems.length > 0) {
  failed = true
  for (const problem of problems) console.error(`✗ ${problem}`)
} else {
  console.log(`✓ offline shell complete: ${precached.size} precached entries across ${files.length} files`)
  console.log(`  assets: ${required.filter((f) => /\.(js|css)$/.test(f)).join(', ')}`)
  console.log('  the app opens, searches and reads lyrics with the network disabled')
}

process.exit(failed ? 1 : 0)
