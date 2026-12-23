// Open the module named by this document immediately. Offline cache installation
// is optional and must never block the UI or reload a teacher's unsaved work.
const opening = document.querySelector('#opening')
function retry(message) {
  if (!opening.isConnected) return
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'soft'
  button.textContent = '다시 열기'
  button.onclick = () => location.reload()
  opening.replaceChildren(message + ' ', button)
}

const slow = setTimeout(() => retry('화면을 여는 데 시간이 걸리고 있습니다.'), 6000)
try {
  await import(document.querySelector('script[data-note]').dataset.note)
} catch (error) {
  retry('쨈\'s 반배정 노트를 열지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.')
  console.error(error)
} finally {
  clearTimeout(slow)
}
