import { expect, it } from 'vitest'
import { works } from './works'

it('수상자 명단 순서대로 대상 1점, 최우수상 2점, 우수상 3점, 장려상 5점을 전시한다', () => {
  expect(works.map(work => work.award)).toEqual([
    '대상', '최우수상', '최우수상', '우수상', '우수상', '우수상',
    '장려상', '장려상', '장려상', '장려상', '장려상',
  ])
  expect(new Set(works.map(work => work.title)).size).toBe(11)
  for (const work of works) {
    expect(work.name.trim()).toBeTruthy()
    expect(work.grade).toBeGreaterThanOrEqual(1)
    expect(work.grade).toBeLessThanOrEqual(6)
  }
})
