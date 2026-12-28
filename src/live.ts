import { cleanDates, missing, readDraw, type Page } from '../scripts/collector.ts'
import type { Draw, Region, YearInfo } from './model'

const source = 'https://49208.com/unite49/h5/lottery/'
const memo = new Map<Region, { at: number; draws: Promise<Draw[]> }>()

type Payload = { code?: number; success?: boolean; data?: Page }

export function shanghaiYear(now = new Date()) {
  return +new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(now)
}

function shanghaiMonth(now = new Date()) {
  return +new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', month: 'numeric' }).format(now)
}

async function request(path: string): Promise<Page> {
  const response = await fetch(source + path, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const json = await response.json() as Payload
  if (json.code !== 10000 || !json.success || !json.data) throw new Error('无效响应')
  return json.data
}

export async function pullLatest(type: Region, year = shanghaiYear()): Promise<Draw[]> {
  const found = new Map<string, Draw>()
  const years = shanghaiMonth() === 1 ? [year, year - 1] : [year]
  for (const current of years) {
    for (let page = 1; page <= 3; page++) {
      const { recordList } = await request(
        `search?pageNum=${page}&pageSize=10&lotteryType=${type}&year=${current}&sort=1`,
      )
      if (!recordList?.length) break
      for (const row of recordList) {
        try {
          const draw = readDraw(row, type, current)
          found.set(`${draw.year}-${draw.period}`, draw)
        } catch { /* keep the published archive if one live row is unusable */ }
      }
      if (recordList.length < 10) break
    }
  }
  return [...found.values()].sort((a, b) => a.year - b.year || a.period - b.period)
}

export function liveLatest(type: Region) {
  const hit = memo.get(type)
  if (hit && Date.now() - hit.at < 30000) return hit.draws
  const draws = pullLatest(type).then(rows => {
    if (!rows.length) memo.delete(type)
    return rows
  }).catch(() => {
    memo.delete(type)
    return [] as Draw[]
  })
  memo.set(type, { at: Date.now(), draws })
  return draws
}

export function mergeDraws(base: Draw[], extra: Draw[]) {
  if (!extra.length) return base
  const found = new Map(base.map(d => [`${d.year}-${d.period}`, d]))
  let changed = false
  for (const draw of extra) {
    const key = `${draw.year}-${draw.period}`
    if (found.has(key)) continue
    found.set(key, draw)
    changed = true
  }
  if (!changed) return base
  const years = new Map<number, Draw[]>()
  for (const draw of [...found.values()].sort((a, b) => a.year - b.year || a.period - b.period)) {
    const rows = years.get(draw.year) ?? []
    rows.push(draw)
    years.set(draw.year, rows)
  }
  return [...years.values()].flatMap(rows => cleanDates(rows))
}

export function refreshYears(years: YearInfo[], draws: Draw[], updated = new Date().toISOString()) {
  const grouped = new Map<number, Draw[]>()
  for (const draw of draws) {
    const rows = grouped.get(draw.year) ?? []
    rows.push(draw)
    grouped.set(draw.year, rows)
  }
  const next = years.map(info => {
    const rows = grouped.get(info.year)
    if (!rows?.length || (rows.length === info.count && rows.at(-1)!.period === info.last)) return info
    return {
      year: info.year, count: rows.length, first: rows[0].period, last: rows.at(-1)!.period,
      gaps: missing(rows), updated,
    }
  })
  for (const [year, rows] of grouped) {
    if (next.some(info => info.year === year) || !rows.length) continue
    next.push({
      year, count: rows.length, first: rows[0].period, last: rows.at(-1)!.period,
      gaps: missing(rows), updated,
    })
  }
  return next.sort((a, b) => b.year - a.year)
}

export async function withLatest(type: Region, years: YearInfo[], pages: Draw[][]) {
  const extra = await liveLatest(type)
  if (!extra.length) return { years, pages, draws: pages.flat() }
  const merged = years.map((info, i) =>
    mergeDraws(pages[i] ?? [], extra.filter(d => d.year === info.year)))
  const draws = merged.flat()
  return { years: refreshYears(years, draws), pages: merged, draws }
}
