import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { missing } from '../scripts/collector.ts'
import { analyze } from '../src/analysis/stats.ts'
import { issue, type Draw, type Index } from '../src/model.ts'

const index: Index = JSON.parse(readFileSync('public/data/index.json', 'utf8'))
for (const type of [1, 2] as const) {
  it(`彩种 ${type}：年度索引、期号、属性与全部归档一致`, () => {
    const years = index[type].map(y => y.year)
    expect(years).toEqual([...new Set(years)].sort((a,b) => b - a))
    const history = index[type].toReversed().flatMap(year => {
      const rows: Draw[] = JSON.parse(readFileSync(`public/data/${type}/${year.year}.json`, 'utf8'))
      expect(rows.length).toBe(year.count)
      expect(rows[0].period).toBe(year.first)
      expect(rows.at(-1)!.period).toBe(year.last)
      expect(missing(rows)).toEqual(year.gaps)
      expect(rows.every((d, i) => d.type === type && d.year === year.year &&
        (!i || rows[i - 1].period < d.period) &&
        d.balls.length === 7 && new Set(d.balls.map(b => b.n)).size === 7 &&
        d.balls.every(b => b.n >= 1 && b.n <= 49 && Number.isInteger(b.n) &&
          [1,2,3].includes(b.color) && b.zodiac && b.element)), `${type}/${year.year}`).toBe(true)
      return rows
    })
    expect(new Set(history.map(issue)).size).toBe(history.length)
    const sample = history.slice(-100)
    expect(sample).toHaveLength(100)
    const totals = (['平码', '特码', '全部'] as const).map(mode =>
      analyze(sample, mode).stats.reduce((sum, x) => sum + x.count, 0))
    expect(totals).toEqual([600, 100, 700])
    console.log(`彩种 ${type}: ${years.length} 年，${history.length} 期，最近 100 期校验 ${totals}`)
  })
}
