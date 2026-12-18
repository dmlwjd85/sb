// A full day lasts 36 seconds. Freeze the clock when a different tab is active.
const segment = 12000
const day = 3 * segment
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)
const phases = ['day', 'evening', 'night']
const labels = ['노을 보기', '밤 보기', '낮 보기']

export function installPlayback({lighting, landscape, activity}) {
  const auto = document.querySelector('#auto')
  const season = document.querySelector('#season')
  const sun = document.querySelector('#sun')
  const audio = document.querySelector('#music')
  const effects = document.querySelector('#effects')
  const unloading = document.querySelector('#unload')
  const sound = document.querySelector('#sound')
  const count = season ? 4 : 1
  const sky = document.createElement('div')
  sky.id = 'sky'
  document.body.prepend(sky)
  let time = 0, last = null, running = false
  let current = 0, phase = -1, previousDusk = -1, previousDark = -1
  // The parent document lives across both tours, including offline srcdoc frames.
  let preferences = document.documentElement.dataset
  try { preferences = parent.document.documentElement.dataset } catch {}
  let enabled = preferences.sound !== 'off', waiting = false

  // Keep the visitor's sound choice even when the campus or harbor falls asleep.
  function syncAudio() {
    const label = !enabled ? '소리 켜기' : waiting ? '터치로 소리 켜기' : '소리 끄기'
    sound.setAttribute('aria-pressed', String(enabled && !waiting))
    sound.ariaLabel = label
    sound.querySelector('span').textContent = label
  }
  function playAudio(){
    syncAudio()
    if (!enabled || document.hidden || phase !== 0) unloading?.pause()
    if (!enabled || document.hidden || phase === 2) effects.pause()
    else if (effects.paused) effects.play().catch(()=>{})
    if (!enabled || document.hidden) {
      audio.pause()
      return
    }
    if (!audio.paused) return
    audio.play().then(()=>{
      waiting = false
      syncAudio()
    }).catch(error => {
      if (enabled && error.name !== 'AbortError') {
        waiting = true
        syncAudio()
      }
    })
  }
  function retrySound(event) {
    if (waiting && !sound.contains(event.target)) playAudio()
  }
  document.addEventListener('click', retrySound, true)
  document.addEventListener('keydown', retrySound, true)
  function paint() {
    const index = Math.floor(time / day)
    const next = (index + 1) % count
    const local = time % day
    const dusk = smooth((local-9000)/3000) - smooth((local-21000)/3000)
    const dark = smooth((local-21000)/3000) - smooth((local-33000)/3000)
    const mix = smooth((local-31000)/2000)
    const newSeason = mix >= .5 ? next : index
    const newPhase = Math.floor((local+1500)/segment)%3
    if (newSeason !== current) {
      current = newSeason
      document.body.dataset.season = current
      season.querySelector('b').textContent = ['봄','여름','가을','겨울'][current]
    }
    if (newPhase !== phase) {
      phase = newPhase
      document.body.dataset.phase = phases[phase]
      document.body.classList.toggle('evening', phase !== 0)
      sun.ariaLabel = sun.querySelector('span').textContent = labels[phase]
      sun.querySelector('b').textContent = labels[phase].split(' ')[0]
      activity(phase)
      playAudio()
    }
    if (season) landscape(index, next, mix)
    if (previousDusk === dusk && previousDark === dark) return
    previousDusk = dusk
    previousDark = dark
    document.body.style.setProperty('--dusk', dusk + dark)
    sky.style.opacity = dark
    lighting(dusk, dark)
    effects.volume = 1-dark
  }
  function play(active) {
    running = active
    last = null
    auto.setAttribute('aria-pressed', String(active))
    auto.querySelector('span').textContent = active ? '일시 정지' : season ? '사계절 자동 재생' : '하루 자동 재생'
    auto.ariaLabel = auto.querySelector('span').textContent
  }
  function select(index, period) {
    play(false)
    time = day * index + period * segment
    paint()
  }
  if (season) season.onclick = () => select((current+1)%count, phase)
  sun.onclick = () => select(current, (phase+1)%3)
  auto.onclick = () => play(!running)
  play(new URLSearchParams(location.search).get('auto') === '1')
  paint()
  sound.onclick = () => {
    enabled = waiting || !enabled
    waiting = false
    preferences.sound = enabled ? 'on' : 'off'
    playAudio()
  }
  document.addEventListener('visibilitychange', () => {
    last = null
    playAudio()
  })
  document.querySelector('#credits').onclick = () => document.querySelector('dialog').showModal()
  return now => {
    if (running) {
      if (last !== null) time = (time + now - last) % (count * day)
      last = now
      paint()
    }
    return phase
  }
}

export function skyLights(T, {scene,renderer, sun, hemi, glow, water, lamps}) {
  const morning = new T.Color(0xfff1d7), sunset = new T.Color(0xffa45e)
  const sky = new T.Color(0xfffaff), pink = new T.Color(0xf5d9fc)
  const sea = new T.Color(0xffffff), reflection = new T.Color(0xffafa8)
  const moon = new T.Color(0x91b8ff), night = new T.Color(0x657fc4)
  const signs = scene.children.filter(m=>m.material?.isMeshBasicMaterial && m.material.map && !m.userData.keepColor && m!==water)
  glow.material.transparent = true
  glow.material.depthWrite = false
  return (dusk, dark) => {
    const blend = dusk+dark
    sun.color.lerpColors(morning, sunset, blend).lerp(moon,dark)
    hemi.color.lerpColors(sky, pink, blend).lerp(night,dark)
    hemi.intensity = 1.85 - .8*dusk - .99*dark
    sun.intensity = 2.28 - 1.58*dark
    sun.position.y = 23 - 17*dusk - 6*dark
    renderer.shadowMap.needsUpdate = true
    glow.material.opacity = smooth((dusk - .5) * 2)
    glow.visible = glow.material.opacity > 0
    for (const m of signs) m.material.color.copy(sea).lerp(night,dark).multiplyScalar(1-.54*dark)
    if (water) water.material.color.lerpColors(sea, reflection, blend).lerp(night,dark).multiplyScalar(1-.8*dark)
    if (lamps) {
      lamps.visible = dark < .5
      lamps.material.color.set(dusk > .5 ? 0xffeda6 : 0xff7530)
    }
  }
}
