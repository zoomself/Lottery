import type { Draw, Region } from '../src/model.ts'

type Source = {
  lotteryType: number; year: number; period: number; lotteryTime: string
  numberList: { number: string; color: number; shengXiao: string; wuXing: string }[]
}
export type Page = { recordList?: Source[]; pager: { pageNum: number; start: number } }

// Only skip verified source defects. If corrected upstream they are ingested normally.
const duplicates = new Set(['1/2019/18'])

export function readDraw(row: Source, type: Region, year: number): Draw {
  const { period, lotteryTime } = row
  const balls = row.numberList.map(b => ({
    n: Number(b.number), color: b.color, zodiac: b.shengXiao, element: b.wuXing,
  }))
  if (row.lotteryType !== type || row.year !== year || !Number.isInteger(period) || period < 1 ||
      balls.length !== 7 || new Set(balls.map(b => b.n)).size !== 7 ||
      balls.some(b => !Number.isInteger(b.n) || b.n < 1 || b.n > 49 ||
        ![1, 2, 3].includes(b.color) || !b.zodiac || !b.element)) {
    throw new Error(`无效开奖 ${type}/${year}/${period}: ${JSON.stringify(balls)}`)
  }
  const match = /^(\d{4})年(\d{2})月(\d{2})日$/.exec(lotteryTime)
  const date = match && +match[1] === year ? match.slice(1).join('-') : null
  return { type, year, period, date, balls }
}

export function cleanDates(draws: Draw[]) {
  const dates = draws.map(d => d.date)
  for (const [i, draw] of draws.entries()) {
    const date = draw.date
    if (date && (dates.indexOf(date) !== dates.lastIndexOf(date) ||
        (dates[i - 1] ?? '') >= date || (dates[i + 1] ?? '9999') <= date)) draw.date = null
  }
  return draws
}

export function missing(draws: Draw[]) {
  const periods = new Set(draws.map(d => d.period))
  return Array.from({ length: draws.at(-1)?.period ?? 0 }, (_, i) => i + 1)
    .filter(i => !periods.has(i))
}

export async function collect(type: Region, year: number, load: (page: number) => Promise<Page>,
                              previous: Draw[] = [], incremental = false) {
  const found = new Map<number, Draw>()
  const latest = previous.at(-1)?.period
  for (let page = 1; ; page++) {
    if (page > 100) throw new Error('分页超限')
    const { pager, recordList } = await load(page)
    if (pager?.pageNum !== page) throw new Error('分页不匹配')
    if (!recordList?.length) {
      if (pager.start !== 0 || found.size === 0) throw new Error('异常空页')
      break
    }
    const before = found.size
    for (const row of recordList) {
      const key = `${row.lotteryType}/${row.year}/${row.period}`
      if (row.lotteryType === type && row.year === year && duplicates.has(key) &&
          new Set(row.numberList.map(b => Number(b.number))).size < 7) {
        console.warn(`隔离重复号码记录 ${key}`)
        continue
      }
      const draw = readDraw(row, type, year)
      const old = found.get(draw.period)
      if (old && JSON.stringify(old) !== JSON.stringify(draw)) throw new Error(`期号冲突 ${draw.period}`)
      found.set(draw.period, draw)
    }
    if (before === found.size) throw new Error('分页重复')
    if (incremental && latest && found.has(latest)) {
      for (const d of previous) if (!found.has(d.period)) found.set(d.period, d)
      break
    }
  }
  if (previous.some(d => !found.has(d.period))) throw new Error('重采缺失旧记录')
  const draws = cleanDates([...found.values()].sort((a, b) => a.period - b.period))
  if (incremental && latest && missing(draws).some(n => n > latest)) throw new Error('新增期号不连续，请按年份重新采集')
  return draws
}
