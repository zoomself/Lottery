import { ballsOf, consecutive, type Draw, type Mode } from '../model.ts'

export const numbers = Array.from({ length: 49 }, (_, i) => i + 1)
export const width = (mode: Mode) => mode === '全部' ? 7 : mode === '平码' ? 6 : 1
export const colors = ['', '红波', '蓝波', '绿波']

export function analyze(rows: Draw[], mode: Mode) {
  const stats = numbers.map(n => ({ n, count: 0, missed: 0, longest: 0 }))
  const pairs = numbers.map(() => numbers.map(() => 0))
  const groups = {
    奇偶: ['奇', '偶'], 大小: ['小', '大'], 波色: colors.slice(1),
    生肖: [...'鼠牛虎兔龙蛇马羊猴鸡狗猪'], 五行: [...'金木水火土'],
    尾数: Array.from({ length: 10 }, (_, i) => `${i}`),
  }
  const counts: Record<string, number> = {}
  const sums: number[] = [], spans: number[] = [], runs: number[] = [], repeats: number[] = []
  const specialGaps: number[] = []
  const values = rows.map(row => ballsOf(row, mode))
  const hits = values.map(balls => balls.map(b => b.n).sort((a, b) => a - b))
  const breaks = rows.map((d, i) => !i || !consecutive(rows[i - 1], d))
  values.forEach((balls, i) => {
    for (const { n, color, zodiac, element } of balls) {
      for (const key of [n % 2 ? '奇' : '偶', n <= 24 ? '小' : '大', colors[color], zodiac, element, n % 10]) {
        counts[key] = (counts[key] ?? 0) + 1
      }
    }
    const ns = hits[i]
    for (const s of stats) {
      if (breaks[i]) s.missed = 0
      if (ns.includes(s.n)) { s.count++; s.missed = 0 }
      else s.missed++
      s.longest = Math.max(s.longest, s.missed)
    }
    if (!breaks[i]) {
      repeats.push(ns.filter(n => hits[i - 1].includes(n)).length)
      specialGaps.push(Math.abs(rows[i].balls[6].n - rows[i - 1].balls[6].n))
    }
    sums.push(ns.reduce((a, b) => a + b, 0))
    spans.push(ns.at(-1)! - ns[0])
    runs.push(ns.filter((n, j) => n === ns[j - 1] + 1).length)
    for (const n of ns) for (const m of ns) if (n !== m) pairs[n - 1][m - 1]++
  })
  return { rows, mode, stats, groups, counts, hits, breaks, pairs, sums, spans, runs, repeats, specialGaps }
}
export type Analysis = ReturnType<typeof analyze>

export function rolling(data: Analysis, n: number, window = 10) {
  let start = 0, total = 0
  return data.hits.map((ns, i) => {
    if (data.breaks[i]) { start = i; total = 0 }
    if (ns.includes(n)) total++
    if (i - start >= window && data.hits[i - window].includes(n)) total--
    return i - start + 1 < window ? null : +(100 * total / window).toFixed(1)
  })
}

export function histogram(values: number[], step = 1) {
  if (!values.length) return { labels: [], counts: [] }
  const start = Math.floor(Math.min(...values) / step) * step
  const counts = Array<number>(Math.floor((Math.max(...values) - start) / step) + 1).fill(0)
  for (const v of values) counts[Math.floor((v - start) / step)]++
  const labels = counts.map((_, i) => String(start + i * step))
  return { labels, counts }
}
