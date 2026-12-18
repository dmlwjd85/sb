interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface InstallNavigator extends Navigator {
  standalone?: boolean
  getInstalledRelatedApps?(): Promise<{platform: string, url?: string}[]>
}

export function setupInstall() {
  const button = document.querySelector<HTMLButtonElement>('#install')!
  const help = document.querySelector<HTMLDialogElement>('#install-help')!
  const steps = document.querySelector('#install-steps')!
  const retry = document.querySelector<HTMLButtonElement>('#install-now')!
  const device: InstallNavigator = navigator
  const standalone = matchMedia('(display-mode: standalone)')
  const fullscreen = matchMedia('(display-mode: fullscreen)')
  const key = 'sb.exhibit.installed'
  let deferred: InstallPrompt | undefined
  let installed = false
  let prompting = false

  // A local copy can only direct visitors to the installable HTTPS version.
  if (location.protocol === 'file:') {
    button.hidden = false
    button.onclick = () => { location.href = 'https://dmlwjd85.github.io/sb/?install=1' }
    return
  }

  function remember(value: boolean) {
    installed = value
    try {
      if (value) localStorage.setItem(key, 'yes')
      else localStorage.removeItem(key)
    } catch { /* Private browsing may disable storage. */ }
    refresh()
  }
  function refresh() {
    button.hidden = installed || standalone.matches || fullscreen.matches || !!device.standalone
    if (button.hidden && help.open) help.close()
    retry.hidden = !deferred
    if (deferred) steps.textContent = '설치하기를 눌러 삼봉초 전시관을 추가해 주세요.'
  }

  function showHelp() {
    if (/iPhone|iPad|iPod/.test(device.userAgent) ||
        (device.platform === 'MacIntel' && device.maxTouchPoints > 1)) {
      steps.textContent = 'Safari에서 공유 버튼을 누르고 ‘홈 화면에 추가’를 선택한 뒤 ‘추가’를 눌러 주세요.'
    } else if (/Android/.test(device.userAgent)) {
      steps.textContent = '브라우저 메뉴에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택하세요. 메뉴가 보이지 않으면 Chrome에서 이 페이지를 열어 주세요.'
    } else {
      steps.textContent = 'Chrome 또는 Edge에서 주소창의 설치 아이콘을 누르거나 브라우저 메뉴에서 이 사이트를 앱으로 설치해 주세요.'
    }
    refresh()
    if (!button.hidden && !help.open) help.showModal()
  }

  async function install() {
    if (prompting || button.hidden) return
    if (!deferred) return showHelp()
    const request = deferred
    deferred = undefined
    prompting = true
    if (help.open) help.close()
    try {
      await request.prompt()
      const choice = await request.userChoice
      if (choice.outcome === 'accepted') remember(true)
    } catch {
      showHelp()
    } finally {
      prompting = false
    }
  }

  button.onclick = retry.onclick = install
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    deferred = event as InstallPrompt
    // A fresh install offer also restores the button after an uninstall.
    remember(false)
  })
  window.addEventListener('appinstalled', () => {
    deferred = undefined
    remember(true)
  })
  standalone.addEventListener('change', refresh)
  fullscreen.addEventListener('change', refresh)
  window.addEventListener('storage', event => {
    if (event.key === key) {
      installed = event.newValue === 'yes'
      refresh()
    }
  })
  try { installed = localStorage.getItem(key) === 'yes' } catch {}
  if (standalone.matches || device.standalone) {
    remember(true)
    // Older installs and browsers that fall back to standalone need a user gesture.
    if (document.fullscreenEnabled) {
      document.addEventListener('click', event => {
        if (event.target instanceof Element && event.target.closest('.full')) return
        if (!fullscreen.matches && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {})
        }
      }, { capture: true, once: true })
    }
  }
  refresh()
  device.getInstalledRelatedApps?.().then(apps => {
    const manifest = document.querySelector<HTMLLinkElement>('link[rel=manifest]')
    if (!deferred && apps.some(app => app.platform === 'webapp' && app.url === manifest?.href)) remember(true)
  }).catch(() => {})

  if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
      .catch(error => console.warn('전시관 오프라인 저장 실패', error))
  }
  if (new URLSearchParams(location.search).get('install') === '1') {
    history.replaceState(null, '', location.pathname + location.hash)
    showHelp()
  }
}
