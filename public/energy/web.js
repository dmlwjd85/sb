import './controller.js'

const $ = id => document.getElementById(id)
const full = $('full')
const install = $('install')
const standalone = matchMedia('(display-mode: standalone)')
const fullscreen = matchMedia('(display-mode: fullscreen)')
const root = document.documentElement
let promptEvent, installed = false, noticeTimer
function notice(message) {
  clearTimeout(noticeTimer)
  $('notice').textContent = message
  $('notice').hidden = false
  noticeTimer = setTimeout(() => $('notice').hidden = true, 6500)
}
function controls() {
  const launched = standalone.matches || fullscreen.matches || navigator.standalone
  install.hidden = !!(installed || launched || document.fullscreenElement)
  full.hidden = fullscreen.matches || !!document.fullscreenElement || !document.fullscreenEnabled
}
async function enterFull() {
  if (!document.fullscreenEnabled || document.fullscreenElement) return
  try { await root.requestFullscreen() }
  catch { notice('브라우저 메뉴에서 전체 화면을 선택해 주세요.') }
}
full.onclick = enterFull
for (const media of [standalone, fullscreen]) media.addEventListener('change', controls)
document.addEventListener('fullscreenchange', controls)
if (standalone.matches) {
  document.addEventListener('click', event => {
    if (!event.target.closest('#full')) enterFull()
  }, {once:true})
}
controls()
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  promptEvent = event
  controls()
})
window.addEventListener('appinstalled', () => {
  installed = true
  promptEvent = null
  controls()
})
if (navigator.getInstalledRelatedApps) {
  navigator.getInstalledRelatedApps().then(apps => {
    if (apps.some(app => app.url === new URL('./app.webmanifest', location.href).href)) {
      installed = true
      controls()
    }
  }).catch(() => {})
}
install.onclick = async () => {
  if (!promptEvent) return $('installHelp').showModal()
  const event = promptEvent
  promptEvent = null
  try {
    await event.prompt()
    if ((await event.userChoice).outcome === 'accepted') installed = true
    controls()
  } catch { $('installHelp').showModal() }
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', {scope:'./'}).catch(() => {
    notice('오프라인 저장을 사용할 수 없습니다. 인터넷 연결을 유지해 주세요.')
  })
}
function stillMode() {
  document.body.classList.add('still')
  $('wait').hidden = false
  $('sound').onclick = () => {
    const muted = $('sound').getAttribute('aria-pressed') === 'true'
    $('sound').setAttribute('aria-pressed', String(!muted))
    $('sound').querySelector('span').textContent = muted ? '소리 켜기' : '소리 끄기'
  }
  notice('3D를 표시할 수 없어 전경 사진으로 엽니다. 메뉴와 음성 해설은 이용할 수 있습니다.')
}
try {
  await import('./model.js')
  document.querySelector('canvas').addEventListener('webglcontextlost', stillMode, {once:true})
} catch(error) {
  console.error(error)
  stillMode()
}
