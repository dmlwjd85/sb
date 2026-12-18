import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

// Include Vite's hashed entry points, artwork, audio and both 3D scenes.
const worker = readFileSync('scripts/worker.js', 'utf8')
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && !/\.(zip|txt)$/.test(entry.name) && entry.name !== 'sw.js')
  .map(entry => (entry.parentPath + '/' + entry.name).replaceAll('\\', '/').slice('dist/'.length))
  .sort()
// Keep fullscreen launch as the default for future promotional exhibits.
for (const file of files.filter(file => file.endsWith('.webmanifest'))) {
  const manifest = JSON.parse(readFileSync('dist/' + file, 'utf8'))
  if (manifest.display !== 'fullscreen' || (manifest.display_override?.length && manifest.display_override[0] !== 'fullscreen')) {
    throw new Error(file + '의 설치 앱 실행 모드를 fullscreen으로 설정해 주세요.')
  }
}
const hash = createHash('sha256').update(worker)
for (const file of files) hash.update(file).update(readFileSync('dist/' + file))
const revision = hash.digest('hex').slice(0, 16)
writeFileSync('dist/sw.js', `const CACHE = 'sb-exhibit-${revision}'\nconst FILES = ${JSON.stringify(files)}\n` + worker)
