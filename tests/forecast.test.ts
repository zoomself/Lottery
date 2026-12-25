import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { backtest, forecast, nearBand, nearScan, nearTest, rankOf, settle, uniform } from '../src/analysis/forecast.ts'
import { overdue } from '../src/analysis/overdue.ts'
import { consecutive, type Draw, type Index } from '../src/model.ts'

function draw(period: number, special: number): Draw {
  const regular = Array.from({ length: 49 }, (_, i) => i + 1).filter(n => n !== special).slice(0, 6)
  const balls = [...regular, special].map(n => ({
    n, color: n % 3 + 1, zodiac: '鼠牛虎兔龙蛇马羊猴鸡狗猪'[n % 12], element: '金木水火土'[n % 5],
  }))
  return { year: 2026, period, date: null, type: 2, balls }
}

const rising = Array.from({ length: 80 }, (_, i) => draw(i + 1, (i % 49) + 1))

it('概率覆盖 1 到 49 且总和为 1，排序与概率一致', () => {
  const result = forecast(rising, 40)
  expect(result.probs).toHaveLength(49)
  expect(result.probs.every(p => p > 0)).toBe(true)
  expect(result.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
  expect(result.dimensions).toHaveLength(11)
  for (const dim of result.dimensions) {
    expect(dim.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
  }
  expect(result.ranked[0]).toBe(result.probs.indexOf(Math.max(...result.probs)) + 1)
  expect(rankOf(result.probs, result.ranked[0])).toBe(1)
  expect(result.next).toBe('2026-081')
})

it('同一段历史重复推演结果不变，回测第 i 期只用前 i 期', () => {
  const past = rising.slice(0, 50)
  const before = forecast(past, 30)
  expect(forecast(past, 30)).toEqual(before)
  const at50 = forecast(rising.slice(0, 50), 30)
  const leaked = forecast(rising.slice(0, 51), 30)
  expect(at50.next).toBe('2026-051')
  expect(leaked.next).toBe('2026-052')
  expect(at50.probs).not.toEqual(leaked.probs)
})

it('回测按时间向前滚动，命中统计与逐期排名一致', () => {
  const result = backtest(rising, 30, 30)
  expect(result.trials).toBe(50)
  let top1 = 0, rankSum = 0
  for (let i = 30; i < rising.length; i++) {
    const live = forecast(rising.slice(0, i), 30)
    const rank = rankOf(live.probs, rising[i].balls[6].n)
    rankSum += rank
    if (rank === 1) top1++
  }
  expect(result.hits[1]).toBe(top1)
  expect(result.meanRank).toBeCloseTo(rankSum / 50, 10)
  expect(result.baseline[1]).toBeCloseTo(50 / 49, 10)
  expect(result.uniformLoss).toBeCloseTo(Math.log(49), 10)
})

it('缺口两侧不计入重号和属性转移', () => {
  const rows = [draw(1, 7), draw(2, 8), draw(4, 8)]
  expect(consecutive(rows[1], rows[2])).toBe(false)
  const result = forecast(rows, 0)
  expect(result.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
})

it('上期特码加减 5 不含上期本身，两端收到 01 和 49', () => {
  expect(nearBand(10)).toEqual([5, 6, 7, 8, 9, 11, 12, 13, 14, 15])
  expect(nearBand(3)).toEqual([1, 2, 4, 5, 6, 7, 8])
  expect(nearBand(1)).toEqual([2, 3, 4, 5, 6])
  expect(nearBand(47)).toEqual([42, 43, 44, 45, 46, 48, 49])
  expect(nearBand(49)).toEqual([44, 45, 46, 47, 48])
  expect(nearBand(10, 6)).toEqual([4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16])
  expect(nearBand(3, 6)).toEqual([1, 2, 4, 5, 6, 7, 8, 9])
})
it('加减 5 回测按实际买号数计投入，缺口两侧不计入', () => {
  const rows = [draw(1, 10), draw(2, 12), draw(3, 30), draw(5, 11)]
  const result = nearTest(rows, 1)
  expect(result.trials).toBe(2)
  expect(result.hits).toBe(1)
  expect(result.cost).toBe(20)
  expect(result.returned).toBe(41)
  expect(result.profit).toBe(21)
  expect(nearTest(rows, 1, 6).cost).toBe(24)
  expect(nearScan(rows, 1)).toHaveLength(24)
})
it('前十每号 1 元、中奖返还 41 元的盈亏可按命中次数核算', () => {
  expect(settle(0, 10)).toEqual({ cost: 100, returned: 0, profit: -100, expectedProfit: 10 * (10 / 49 * 41 - 10) })
  expect(settle(3, 10)).toEqual({ cost: 100, returned: 123, profit: 23, expectedProfit: 10 * (10 / 49 * 41 - 10) })
  const result = backtest(rising, 30, 30)
  expect(result.cost).toBe(result.trials * 10)
  expect(result.returned).toBe(result.hits[10] * 41)
  expect(result.profit).toBe(result.returned - result.cost)
})

it('遗漏分组覆盖全部号码机会，命中合计等于回测期数', () => {
  const result = overdue(rising, 30)
  expect(result.draws).toBe(50)
  expect(result.buckets.reduce((sum, b) => sum + b.trials, 0)).toBe(50 * 49)
  expect(result.buckets.reduce((sum, b) => sum + b.hits, 0)).toBe(50)
  expect(result.current).toHaveLength(49)
  expect(result.longest.trials).toBe(50)
  expect(overdue(rising, 30)).toEqual(result)
})

it('澳门近 100 期与全部可比期次回测可复现，并对照均匀分布', () => {
  const index: Index = JSON.parse(readFileSync('public/data/index.json', 'utf8'))
  const history = index[2].toReversed().flatMap(y =>
    JSON.parse(readFileSync(`public/data/2/${y.year}.json`, 'utf8')) as Draw[])
  const recent = backtest(history, 100, history.length - 100)
  const again = backtest(history, 100, history.length - 100)
  expect(again).toEqual(recent)
  expect(recent.trials).toBe(100)
  expect(recent.hits[10]).toBeGreaterThanOrEqual(0)
  expect(recent.hits[10]).toBeLessThanOrEqual(100)
  expect(recent.meanProb).toBeGreaterThan(0)
  const live = forecast(history, 100)
  expect(live.probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
  expect(Math.max(...live.probs)).toBeGreaterThan(uniform)
  console.log('澳门近100期回测', {
    top1: `${recent.hits[1]}/${recent.baseline[1].toFixed(1)}`,
    top5: `${recent.hits[5]}/${recent.baseline[5].toFixed(1)}`,
    top10: `${recent.hits[10]}/${recent.baseline[10].toFixed(1)}`,
    meanRank: recent.meanRank.toFixed(2),
    logLoss: recent.logLoss.toFixed(4),
    uniformLoss: recent.uniformLoss.toFixed(4),
    nextTop: live.ranked.slice(0, 5).map(n => `${n}:${(live.probs[n - 1] * 100).toFixed(2)}%`),
  })
})
