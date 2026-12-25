import { expect, it } from 'vitest'
import { addMonths, beforeIssue, drawOnOrBefore, issue, lookbackReady, monthCells, type Draw } from '../src/model.ts'

function draw(period: number, date: string | null, special = 7): Draw {
  return { year: 2026, period, date, type: 2, balls: [1, 3, 2, 4, 5, 6, special].map(n =>
    ({ n, zodiac: '马', color: 1, element: '水' })) }
}

const rows = [draw(1, '2026-12-21'), draw(2, null), draw(3, '2026-12-23', 45)]

it('回看某期时只用该期之前的开奖', () => {
  expect(beforeIssue(rows, null)).toEqual(rows)
  expect(beforeIssue(rows, issue(rows[2])).map(issue)).toEqual(['2026-001', '2026-002'])
  expect(beforeIssue(rows, issue(rows[0]))).toEqual([])
  expect(beforeIssue(rows, '2026-099')).toEqual([])
})

it('按日期回看时取当天或之前最近一期有日期的开奖', () => {
  expect(issue(drawOnOrBefore(rows, '2026-12-23')!)).toBe('2026-003')
  expect(issue(drawOnOrBefore(rows, '2026-12-24')!)).toBe('2026-003')
  expect(issue(drawOnOrBefore(rows, '2026-12-22')!)).toBe('2026-001')
  expect(drawOnOrBefore(rows, '2026-12-20')).toBeUndefined()
})

it('回看日历按月份排出日期格子', () => {
  const cells = monthCells(2026, 12)
  expect(cells[0]).toBeNull()
  expect(cells.find(c => c?.day === 1)?.date).toBe('2026-12-01')
  expect(cells.filter(Boolean)).toHaveLength(31)
  expect(addMonths(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
  expect(lookbackReady(Array.from({ length: 31 }, (_, i) => draw(i + 1, '2026-12-01')), draw(31, '2026-12-01'))).toBe(true)
  expect(lookbackReady(rows, rows[2])).toBe(false)
})
