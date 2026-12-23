import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { versionClassAssets } from './class-assets.mjs'

// Keep the web SDK local, versioned with the app and out of practice mode.
await (await import('vite')).build({configFile:false,publicDir:false,logLevel:'error',build:{
  lib:{entry:'scripts/class-listener.js',fileName:()=>'listener.js',formats:['es']},
  outDir:'dist/class',emptyOutDir:false,minify:true
}})
// The template editor loads this codec on demand, without a CDN.
await (await import('vite')).build({configFile:false,publicDir:false,logLevel:'error',build:{
  lib:{entry:'scripts/form-codec.js',fileName:()=>'form-codec.js',formats:['es']},
  outDir:'dist/class',emptyOutDir:false,minify:true
}})
const unversionedClassFiles = versionClassAssets('dist/class')

// Include Vite's hashed entry points, artwork, audio and both 3D scenes.
const worker = readFileSync('scripts/worker.js', 'utf8')
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && !entry.name.endsWith('.zip') && entry.name !== 'sw.js')
  .map(entry => (entry.parentPath + '/' + entry.name).replaceAll('\\', '/').slice('dist/'.length))
  .sort()
// Keep fullscreen launch as the default for future promotional exhibits.
for (const file of files.filter(file => file.endsWith('.webmanifest'))) {
  const manifest = JSON.parse(readFileSync('dist/' + file, 'utf8'))
  if (manifest.display !== 'fullscreen' || (manifest.display_override?.length && manifest.display_override[0] !== 'fullscreen')) {
    throw new Error(file + '의 설치 앱 실행 모드를 fullscreen으로 설정해 주세요.')
  }
}
// Each installed exhibit keeps its own assets and refreshes independently.
function buildWorker(directory, prefix, entries) {
  const template = worker.replaceAll('sb-exhibit-', prefix)
  const hash = createHash('sha256').update(template)
  for (const file of entries) hash.update(file).update(readFileSync(directory + file))
  const revision = hash.digest('hex').slice(0, 16)
  writeFileSync(directory + 'sw.js', `const CACHE = '${prefix}${revision}'\nconst FILES = ${JSON.stringify(entries)}\n` + template)
}
buildWorker('dist/', 'sb-exhibit-', files.filter(file => !file.startsWith('class/') && !file.startsWith('energy/') && !file.endsWith('.txt')))
buildWorker('dist/energy/', 'sb-energy-', files.filter(file => file.startsWith('energy/')).map(file => file.slice('energy/'.length)))
const classFiles = files.filter(file => file.startsWith('class/'))
  .map(file => file.slice('class/'.length))
  .filter(file => !unversionedClassFiles.has(file))
buildWorker('dist/class/', 'sb-class-', classFiles)
