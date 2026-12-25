export const regions = { 1: '香港', 2: '澳门' } as const
export type Region = keyof typeof regions
export type Mode = '全部' | '平码' | '特码'
export type Ball = { n: number; color: number; zodiac: string; element: string }
export type Draw = { type: Region; year: number; period: number; date: string | null; balls: Ball[] }
export type YearInfo = {
  year: number; count: number; first: number; last: number; gaps: number[]; updated: string
}
export type Index = Record<Region, YearInfo[]>
export const comparable = (type: Region, year: number) => type === 2 || year >= 2003
export const pad = (n: number) => String(n).padStart(2, '0')
export const issue = (d: Draw) => `${d.year}-${String(d.period).padStart(3, '0')}`
export const ballsOf = (d: Draw, mode: Mode) =>
  mode === '全部' ? d.balls : mode === '平码' ? d.balls.slice(0, 6) : d.balls.slice(6)
export const consecutive = (a: Draw, b: Draw) => a.type === b.type && (
  a.year === b.year ? b.period === a.period + 1 : b.year === a.year + 1 && b.period === 1
)
export function beforeIssue(history: Draw[], asOf: string | null) {
  if (!asOf) return history
  const index = history.findIndex(d => issue(d) === asOf)
  return index > 0 ? history.slice(0, index) : []
}
export function drawOnOrBefore(history: Draw[], date: string) {
  return [...history].reverse().find(d => d.date && d.date <= date)
}
export function ymd(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
export function addMonths(year: number, month: number, delta: number) {
  const total = year * 12 + (month - 1) + delta
  return { year: Math.floor(total / 12), month: total % 12 + 1 }
}
export function monthCells(year: number, month: number) {
  const lead = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const cells: ({ date: string; day: number } | null)[] = Array.from({ length: lead }, () => null)
  for (let day = 1; day <= count; day++) cells.push({ date: ymd(year, month, day), day })
  while (cells.length % 7) cells.push(null)
  return cells
}
export function lookbackReady(history: Draw[], draw: Draw) {
  return history.findIndex(d => issue(d) === issue(draw)) >= 30
}
