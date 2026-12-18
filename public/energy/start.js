// An older offline worker can supply pre-tour scripts with the new navigation.
// Once the replacement worker takes control, refresh only that mixed version.
import './web.js'
const workers = navigator.serviceWorker
if (workers?.controller && !document.getElementById('tour').dataset.mode) {
  const expected = new URL('./sw.js', location.href).href
  const refresh = () => {
    if (workers.controller?.scriptURL === expected) location.reload()
  }
  workers.addEventListener('controllerchange', refresh, {once:true})
  // The new worker may have activated while the 3D scene loaded.
  if ('caches' in window) {
    caches.match(new URL('./tour.js', location.href)).then(file => {
      if (file) refresh()
    }).catch(() => {})
  }
}
