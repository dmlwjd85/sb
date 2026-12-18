// Use visible elapsed time, independent of the audio player and frame rate.
export const orbitMs = 36000
export const sceneMs = 15000
export const idleMs = 90000

export function createTour(counts) {
  const route = [[0, 0]]
  counts.forEach((count, i) => {
    for (let j = 0; j < count; j++) route.push([i + 1, j])
  })
  let position = 0, elapsed = 0, idle = 0
  let mode = 'playing'
  const duration = () => position ? sceneMs : orbitMs

  function restart() {
    mode = 'playing'
    position = elapsed = idle = 0
    return route[0]
  }

  return {
    get mode() { return mode },
    get progress() { return Math.min(1, elapsed / duration()) },
    // Allow the camera to settle at home before and after the orbit.
    get orbit() { return Math.max(0, Math.min(1, (elapsed - 1200) / (orbitMs - 2200))) },
    interact() {
      idle = 0
      mode = mode === 'paused' || mode === 'off' ? 'off' : 'manual'
    },
    touch() { idle = 0 },
    toggle() {
      if (mode === 'playing') mode = 'paused'
      else if (mode === 'paused') mode = 'playing'
      else return restart()
    },
    step(delta, speaking) {
      if (mode === 'manual') {
        idle += delta
        if (idle >= idleMs) return restart()
      }
      if (mode !== 'playing') return
      elapsed += delta
      if (elapsed < duration()) return
      // A late narration may finish, but a stalled media request cannot lock the kiosk.
      if (speaking && elapsed < duration() + 20000) return
      elapsed = 0
      position = (position + 1) % route.length
      return route[position]
    }
  }
}
