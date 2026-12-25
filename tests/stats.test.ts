import { expect, it } from 'vitest'
import { analyze, histogram, rolling } from '../src/analysis/stats.ts'
import { simulate } from '../src/analysis/simulate.ts'
import type { Draw } from '../src/model.ts'

function draw(period: number, special = 7): Draw {
  return { year: 2026, period, date: null, type: 2, balls: [1, 3, 2, 4, 5, 6, special].map(n =>
    ({ n, zodiac: '马', color: 1, element: '水' })) }
}
const rows = Array.from({ length: 100 }, (_, i) => draw(i + 1))
it.each([['全部', 700], ['平码', 600], ['特码', 100]] as const)('%s 100 期频次和属性总数', (mode, expected) => {
  const data = analyze(rows, mode)
  expect(data.stats.reduce((total, s) => total + s.count, 0)).toBe(expected)
  for (const keys of Object.values(data.groups)) {
    expect(keys.reduce((a, k) => a + (data.counts[k] ?? 0), 0)).toBe(expected)
  }
})
it('缺口处重置遗漏和滚动窗口，不把不相邻的期号当作连续开奖', () => {
  const data = analyze([draw(1), draw(2, 8), draw(3, 8), draw(5, 8)], '特码')
  expect(data.stats[6]).toEqual({ n: 7, count: 1, missed: 1, longest: 2 })
  expect(data.repeats).toEqual([0, 1])
  expect(data.specialGaps).toEqual([1, 0])
  expect(rolling(data, 7, 2)).toEqual([null, 50, 0, null])
})
it('相邻特码差值取绝对值，10 到 20 计为 10', () => {
  const data = analyze([draw(1, 10), draw(2, 20), draw(3, 8)], '特码')
  expect(data.specialGaps).toEqual([10, 12])
})
it('连号按相邻对计数，共现对称且不计自身，和值分箱包含右端', () => {
  const data = analyze(rows, '平码')
  expect([data.runs[0], data.spans[0], data.sums[0]]).toEqual([5, 5, 21])
  expect([data.pairs[0][1], data.pairs[1][0], data.pairs[0][0]]).toEqual([100, 100, 0])
  expect(histogram([1, 9, 10, 20], 10).counts).toEqual([2, 1, 1])
})
it('模拟可复现，单号区间覆盖期望值，断段不计重号', () => {
  const input = { size: 7, breaks: rows.map((_, i) => !i) }
  const result = simulate(input)
  expect(simulate(input)).toEqual(result)
  expect(result[0].low).toBeLessThan(100 / 7)
  expect(result[0].high).toBeGreaterThan(100 / 7)
  expect(result[3].low).toBeLessThan(99)
  expect(result[3].high).toBeGreaterThan(99)
  const split = simulate({ size: 1, breaks: [true, true] })
  expect(split[2]).toEqual({ low: 1, high: 1 })
  expect(split[3]).toEqual({ low: 0, high: 0 })
})
