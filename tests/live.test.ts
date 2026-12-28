import { expect, it } from 'vitest'
import { mergeDraws, refreshYears, shanghaiYear } from '../src/live.ts'
import type { Draw, YearInfo } from '../src/model.ts'

const ball = (n: number) => ({ n, color: 1, zodiac: '马', element: '水' })
const draw = (period: number, date: string, year = 2026): Draw => ({
  type: 2, year, period, date, balls: [1, 2, 3, 4, 5, 6, 7].map(ball),
})

it('把源站多出来的最近几期并进档案', () => {
  const base = [draw(358, '2026-12-24'), draw(359, '2026-12-25')]
  const extra = [draw(359, '2026-12-25'), draw(360, '2026-12-26'), draw(361, '2026-12-27')]
  expect(mergeDraws(base, extra).map(d => d.period)).toEqual([358, 359, 360, 361])
  expect(mergeDraws(base, extra).at(-1)?.date).toBe('2026-12-27')
})

it('没有新开奖时保持原数组，并按合并后的年度重写索引', () => {
  const base = [draw(361, '2026-12-27')]
  expect(mergeDraws(base, [draw(361, '2026-12-27')])).toBe(base)
  const years: YearInfo[] = [{
    year: 2026, count: 1, first: 361, last: 361, gaps: [], updated: '2026-12-27T18:33:40.650Z',
  }]
  const next = refreshYears(years, [draw(361, '2026-12-27'), draw(362, '2026-12-28')], '2026-12-28T13:40:00.000Z')
  expect(next[0]).toMatchObject({ count: 2, last: 362, updated: '2026-12-28T13:40:00.000Z' })
  const kept = refreshYears([
    ...years,
    { year: 2025, count: 365, first: 1, last: 365, gaps: [], updated: '2026-12-24T09:43:18.208Z' },
  ], [draw(361, '2026-12-27'), draw(362, '2026-12-28')])
  expect(kept.find(y => y.year === 2025)).toMatchObject({ count: 365, last: 365 })
})

it('按北京时间取当前年份', () => {
  expect(shanghaiYear(new Date('2026-12-31T16:30:00Z'))).toBe(2027)
  expect(shanghaiYear(new Date('2026-12-31T15:30:00Z'))).toBe(2026)
})
