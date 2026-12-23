import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Older installations match cached requests by pathname, ignoring query strings.
// Give the whole module graph one immutable directory so relative imports cannot
// mix releases even if the previous service worker is still in control.
export function versionClassAssets(dir) {
  const assets = readdirSync(dir).filter(name =>
    /\.(css|js)$/.test(name) && !['sw.js', 'launch-note.js', 'reader.js'].includes(name)
  ).sort()
  const hash = createHash('sha256')
  const sources = new Map()
  for (const file of assets) {
    const source = readFileSync(join(dir, file), 'utf8')
    // CSS URLs are relative to the stylesheet. Fonts and images stay at the
    // original location, as does the separate spreadsheet worker.
    const contents = file.endsWith('.css')
      ? source.replace(/url\((['"]?)(?![/'"]|[\w-]+:|#)/g, 'url($1../')
      : source
    sources.set(file, contents)
    hash.update(file).update(contents)
  }
  const folder = 'ui-' + hash.digest('hex').slice(0, 16)
  mkdirSync(join(dir, folder), { recursive: true })
  for (const [file, contents] of sources) writeFileSync(join(dir, folder, file), contents)
  for (const page of ['index.html', 'practice.html', 'master.html']) {
    const html = readFileSync(join(dir, page), 'utf8')
    const versioned = html.replace(/((?:href|src|data-note)=")(?:\.\/)?(?:ui-[a-f0-9]{16}\/)?([\w.-]+\.(?:js|css))"/g,
      (link, prefix, file) => sources.has(file) ? prefix + './' + folder + '/' + file + '"' : link)
    const entry = page === 'master.html' ? 'src="./' + folder + '/master.js"' : 'data-note="./' + folder + '/app.js"'
    if (!versioned.includes(entry)) throw Error('Missing class entry in ' + page)
    writeFileSync(join(dir, page), versioned)
  }
  // Keep the original URLs for older pages, without caching a second copy.
  return new Set(assets)
}
