import { expect, it } from 'vitest'
import { collect, missing, type Page } from '../scripts/collector.ts'
import { comparable, consecutive, issue } from '../src/model.ts'

function page(pageNum: number, ...periods: number[]): Page {
  const pager = { pageNum, start: periods.length ? 1 : 0 }
  if (!periods.length) return { pager }
  return { pager, recordList: periods.map(period => ({
    period, year: 2026, lotteryType: 1, lotteryTime: '2026年01月01日',
    numberList: Array.from({ length: 7 }, (_, i) =>
      ({ number: String(i + 1), color: 1, shengXiao: '马', wuXing: '水' })),
  })) }
}
const load = async (n: number) => [page(1, 4, 1), page(2, 4, 2), page(3)][n - 1]

it('按期号去重，处理短页、乱序、占位日期与缺期', async () => {
  const rows = await collect(1, 2026, load)
  expect(rows.map(d => d.period)).toEqual([1, 2, 4])
  expect(rows.every(d => d.date === null)).toBe(true)
  expect(missing(rows)).toEqual([3])
  expect(consecutive(rows[1], rows[2])).toBe(false)
  expect(consecutive(rows[2], { ...rows[0], year: 2027 })).toBe(true)
  expect(issue(rows[0])).not.toBe(issue({ ...rows[0], year: 2027 }))
  expect(comparable(1, 2002)).toBe(false)
  expect(comparable(1, 2003)).toBe(true)
})
it('拒绝错误彩种、年份、重复页、空首页及非法号码', async () => {
  await expect(collect(2, 2026, load)).rejects.toThrow('无效开奖')
  await expect(collect(1, 2025, load)).rejects.toThrow('无效开奖')
  await expect(collect(1, 2026, async n => page(n, 2))).rejects.toThrow('分页重复')
  await expect(collect(1, 2026, async n => page(n))).rejects.toThrow('异常空页')
  const bad = page(1, 1)
  bad.recordList![0].numberList[6].number = '01'
  await expect(collect(1, 2026, async () => bad)).rejects.toThrow('无效开奖')
})
it('增量合并保留历史，重采缩减或新增断档时不覆盖', async () => {
  const old = await collect(1, 2026, load)
  const next = async (n: number) => n === 1 ? page(1, 5, 4) : page(n)
  expect((await collect(1, 2026, next, old, true)).map(d => d.period)).toEqual([1, 2, 4, 5])
  await expect(collect(1, 2026, next, old)).rejects.toThrow('重采缺失')
  await expect(collect(1, 2026, async n => page(n, 6, 4), old, true)).rejects.toThrow('不连续')
  expect(old).toHaveLength(3)
})
