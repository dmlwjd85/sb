// A scene lasts 24 seconds. Use elapsed time rather than counting frames so
// the pace stays the same on slower tablets. Pause the clock in hidden tabs.
const sceneTime = 24000
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)

export function installPlayback({lighting, landscape}) {
  const auto = document.querySelector('#auto')
  const season = document.querySelector('#season')
  const sun = document.querySelector('#sun')
  const audio = document.querySelector('#music')
  const sound = document.querySelector('#sound')
  const count = season ? 4 : 1
  const cycle = count * sceneTime
  let time = 0, last = null, running = false
  let current = 0, evening = false, previousDusk = -1

  function paint() {
    const index = Math.floor(time / sceneTime)
    const next = (index + 1) % count
    const local = time % sceneTime
    const dusk = smooth((local - 9000) / 3000) - smooth((local - 21000) / 3000)
    const mix = smooth((local - 20000) / 2000)
    const newSeason = mix >= .5 ? next : index
    const newEvening = dusk >= .5
    if (newSeason !== current) {
      current = newSeason
      document.body.dataset.season = current
      season.querySelector('b').textContent = ['봄','여름','가을','겨울'][current]
    }
    if (newEvening !== evening) {
      evening = newEvening
      document.body.classList.toggle('evening', evening)
      sun.ariaLabel = sun.querySelector('span').textContent = evening ? '낮 보기' : '노을 보기'
    }
    if (season) landscape(index, next, mix)
    if (previousDusk === dusk) return
    previousDusk = dusk
    document.body.style.setProperty('--dusk', dusk)
    lighting(dusk)
  }
  function play(active) {
    running = active
    last = null
    auto.setAttribute('aria-pressed', String(active))
    auto.querySelector('span').textContent = active ? '일시 정지' : season ? '사계절 자동 재생' : '낮·노을 자동 재생'
    auto.ariaLabel = auto.querySelector('span').textContent
  }
  function select(index, night) {
    play(false)
    time = sceneTime * index + (night ? 12000 : 0)
    paint()
  }
  if (season) season.onclick = () => select((current + 1) % count, evening)
  sun.onclick = () => select(current, !evening)
  auto.onclick = () => play(!running)
  play(new URLSearchParams(location.search).get('auto') === '1')
  paint()

  let enabled = false
  function setSound(on) {
    enabled = on
    sound.setAttribute('aria-pressed', String(on))
    sound.ariaLabel = sound.querySelector('span').textContent = on ? '소리 끄기' : '소리 켜기'
    if (!on || document.hidden) {
      audio.pause()
      return
    }
    audio.play().catch(error => {
      if (error.name !== 'AbortError') {
        setSound(false)
        sound.querySelector('span').textContent = '소리 다시 켜기'
      }
    })
  }
  sound.onclick = () => setSound(!enabled)
  document.addEventListener('visibilitychange', () => {
    last = null
    setSound(enabled)
  })
  document.querySelector('#credits').onclick = () => document.querySelector('dialog').showModal()
  return now => {
    if (!running) return
    if (last !== null) time = (time + now - last) % cycle
    last = now
    paint()
  }
}

export function skyLights(T, {renderer, sun, hemi, glow, water, lamps}) {
  const morning = new T.Color(0xfff1d7), sunset = new T.Color(0xffa45e)
  const sky = new T.Color(0xfffaff), pink = new T.Color(0xf5d9fc)
  const sea = new T.Color(0xffffff), reflection = new T.Color(0xffafa8)
  let previous = -1
  glow.material.transparent = true
  glow.material.depthWrite = false
  return dusk => {
    if (previous === dusk) return
    previous = dusk
    sun.color.lerpColors(morning, sunset, dusk)
    hemi.color.lerpColors(sky, pink, dusk)
    hemi.intensity = 1.85 - dusk * .8
    sun.position.y = 23 - 17 * dusk
    renderer.shadowMap.needsUpdate = true
    glow.material.opacity = smooth((dusk - .33) / .67)
    glow.visible = glow.material.opacity > 0
    if (water) water.material.color.lerpColors(sea, reflection, dusk)
    if (lamps) lamps.material.color.set(dusk > .5 ? 0xffeda6 : 0xff7530)
  }
}
