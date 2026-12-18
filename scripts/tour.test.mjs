import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTour, orbitMs, sceneMs, idleMs } from '../public/energy/tour.js'
import { sections } from '../public/energy/story.js'

const start = () => createTour(sections.slice(1).map(([, slides]) => slides.length))

test('전경을 정확히 한 바퀴 돌고 12개 장면을 순서대로 반복한다', () => {
  const tour = start()
  assert.equal(tour.orbit, 0)
  assert.equal(tour.step(orbitMs - 1), undefined)
  assert.equal(tour.orbit, 1)
  assert.deepEqual(tour.step(1), [1, 0])
  for (const next of [[1,1],[1,2],[2,0],[2,1],[2,2],[2,3],[2,4],[3,0],[3,1],[3,2],[3,3],[0,0]]) {
    assert.deepEqual(tour.step(sceneMs, false), next)
  }
  assert.equal(tour.orbit, 0)
  assert.deepEqual(tour.step(orbitMs), [1, 0])
})
test('일시정지 중에는 자동 복귀하지 않고 남은 시간부터 이어서 진행한다', () => {
  const tour = start()
  tour.step(orbitMs / 2)
  tour.toggle()
  assert.equal(tour.step(2 * idleMs), undefined)
  assert.equal(tour.progress, 0.5)
  tour.toggle()
  assert.deepEqual(tour.step(orbitMs / 2), [1, 0])
})
test('직접 탐색 후 90초 동안 추가 조작이 없으면 전경으로 돌아간다', () => {
  const tour = start()
  tour.step(orbitMs)
  tour.interact()
  tour.step(idleMs - 1)
  tour.touch()
  assert.equal(tour.step(idleMs - 1), undefined)
  assert.deepEqual(tour.step(1), [0, 0])
  assert.equal(tour.mode, 'playing')
  tour.toggle()
  tour.interact()
  assert.equal(tour.step(2 * idleMs), undefined)
  assert.deepEqual(tour.toggle(), [0, 0])
})
test('늦은 해설은 기다리고 음원 오류로 관람이 무한정 멈추지 않는다', () => {
  const tour = start()
  tour.step(orbitMs)
  assert.equal(tour.step(sceneMs, true), undefined)
  assert.deepEqual(tour.step(2000, false), [1, 1])
  assert.deepEqual(tour.step(sceneMs + 20000, true), [1, 2])
})
