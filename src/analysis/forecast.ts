import { consecutive, type Draw } from '../model.ts'
import { numbers } from './stats.ts'

export const uniform = 1 / 49
export const topCuts = [1, 5, 10] as const
export const stake = 1
export const picks = 10
export const payout = 41

export type Dimension = { name: string; note: string; probs: number[] }
export type Forecast = {
  next: string
  lookback: number
  sample: number
  probs: number[]
  ranked: number[]
  dimensions: Dimension[]
}
export type Backtest = {
  trials: number
  lookback: number
  hits: Record<(typeof topCuts)[number], number>
  baseline: Record<(typeof topCuts)[number], number>
  meanRank: number
  baselineRank: number
  logLoss: number
  uniformLoss: number
  meanProb: number
  cost: number
  returned: number
  profit: number
  expectedProfit: number
}

export function settle(hits: number, trials: number) {
  const cost = trials * picks * stake
  const returned = hits * payout
  return {
    cost, returned, profit: returned - cost,
    expectedProfit: trials * (picks / 49 * payout - picks * stake),
  }
}

export const nearSpans = Array.from({ length: 24 }, (_, i) => i + 1)

export function nearBand(prev: number, span = 5) {
  const start = Math.max(1, prev - span)
  const end = Math.min(49, prev + span)
  return numbers.filter(n => n >= start && n <= end && n !== prev)
}

export type NearTest = {
  trials: number
  hits: number
  cost: number
  returned: number
  profit: number
  expectedProfit: number
  meanPicks: number
}

export function nearTest(history: Draw[], from = 30, span = 5): NearTest {
  const start = Math.max(from, 1)
  let trials = 0, hits = 0, cost = 0, returned = 0, expectedProfit = 0, pickSum = 0
  for (let i = start; i < history.length; i++) {
    if (!consecutive(history[i - 1], history[i])) continue
    const band = nearBand(history[i - 1].balls[6].n, span)
    trials++
    pickSum += band.length
    cost += band.length * stake
    expectedProfit += band.length / 49 * payout - band.length * stake
    if (band.includes(history[i].balls[6].n)) {
      hits++
      returned += payout
    }
  }
  return {
    trials, hits, cost, returned, profit: returned - cost, expectedProfit,
    meanPicks: trials ? pickSum / trials : 0,
  }
}

export function nearScan(history: Draw[], from = 30) {
  return nearSpans.map(span => ({ span, ...nearTest(history, from, span) }))
}

const special = (d: Draw) => d.balls[6]
const padIssue = (year: number, period: number) => `${year}-${String(period).padStart(3, '0')}`

function nextIssue(last: Draw) {
  return padIssue(last.year, last.period + 1)
}

function normalize(weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0)
  return weights.map(w => (sum ? w / sum : uniform))
}

function smooth(counts: number[], alpha = 1) {
  return normalize(counts.map(c => c + alpha))
}

function windowOf(history: Draw[], lookback: number) {
  return lookback > 0 && history.length > lookback ? history.slice(-lookback) : history
}

function latestAttrs(history: Draw[]) {
  const color = Array<number>(50).fill(0)
  const zodiac = Array<string>(50).fill('')
  const element = Array<string>(50).fill('')
  const seen = new Set<number>()
  for (let i = history.length - 1; i >= 0 && seen.size < 49; i--) {
    for (const ball of history[i].balls) {
      if (seen.has(ball.n)) continue
      seen.add(ball.n)
      color[ball.n] = ball.color
      zodiac[ball.n] = ball.zodiac
      element[ball.n] = ball.element
    }
  }
  return { color, zodiac, element }
}

function specialCounts(rows: Draw[]) {
  const counts = Array<number>(50).fill(0)
  for (const row of rows) counts[special(row).n]++
  return counts
}

function missCounts(rows: Draw[]) {
  const missed = Array<number>(50).fill(rows.length)
  for (let i = rows.length - 1; i >= 0; i--) {
    const n = special(rows[i]).n
    if (missed[n] === rows.length) missed[n] = rows.length - 1 - i
  }
  return missed
}

function spread(keys: string[], mass: Map<string, number>, label: (n: number) => string) {
  const size = new Map(keys.map(k => [k, 0]))
  for (const n of numbers) {
    const key = label(n)
    if (size.has(key)) size.set(key, size.get(key)! + 1)
  }
  return numbers.map(n => {
    const key = label(n)
    const group = size.get(key) || 0
    return group ? (mass.get(key) ?? 0) / group : uniform
  })
}

function attributeDist(
  rows: Draw[],
  lastKey: string,
  ofDraw: (d: Draw) => string,
  ofNumber: (n: number) => string,
  keys: string[],
) {
  const trans = new Map(keys.map(k => [k, new Map(keys.map(x => [x, 1]))]))
  const prior = new Map(keys.map(k => [k, 1]))
  for (let i = 1; i < rows.length; i++) {
    if (!consecutive(rows[i - 1], rows[i])) continue
    const from = ofDraw(rows[i - 1]), to = ofDraw(rows[i])
    if (!trans.has(from) || !prior.has(to)) continue
    trans.get(from)!.set(to, trans.get(from)!.get(to)! + 1)
    prior.set(to, prior.get(to)! + 1)
  }
  const mass = lastKey && trans.has(lastKey) ? trans.get(lastKey)! : prior
  const total = [...mass.values()].reduce((a, b) => a + b, 0)
  const probs = new Map([...mass].map(([k, v]) => [k, v / total]))
  return spread(keys, probs, ofNumber)
}

function binaryDist(rows: Draw[], last: boolean, ofDraw: (d: Draw) => boolean, ofNumber: (n: number) => boolean) {
  let stay = 1, change = 1, yes = 1, no = 1
  for (let i = 1; i < rows.length; i++) {
    if (!consecutive(rows[i - 1], rows[i])) continue
    const prev = ofDraw(rows[i - 1]), next = ofDraw(rows[i])
    if (prev === next) stay++
    else change++
    if (next) yes++
    else no++
  }
  const pYes = (last ? stay : change) / (stay + change)
  const yesCount = numbers.filter(ofNumber).length
  const noCount = 49 - yesCount
  return numbers.map(n => ofNumber(n) ? pYes / yesCount : (1 - pYes) / noCount)
}

function repeatDist(rows: Draw[]) {
  let hits = 1, trials = 49
  for (let i = 1; i < rows.length; i++) {
    if (!consecutive(rows[i - 1], rows[i])) continue
    trials++
    if (special(rows[i]).n === special(rows[i - 1]).n) hits++
  }
  const p = hits / trials
  const last = special(rows.at(-1)!).n
  return numbers.map(n => n === last ? p : (1 - p) / 48)
}

function carryDist(rows: Draw[]) {
  let inHit = 1, inTrial = 6, outHit = 1, outTrial = 43
  for (let i = 1; i < rows.length; i++) {
    if (!consecutive(rows[i - 1], rows[i])) continue
    const prev = new Set(rows[i - 1].balls.slice(0, 6).map(b => b.n))
    inTrial += 6
    outTrial += 43
    if (prev.has(special(rows[i]).n)) inHit++
    else outHit++
  }
  const last = new Set(rows.at(-1)!.balls.slice(0, 6).map(b => b.n))
  const pIn = inHit / inTrial, pOut = outHit / outTrial
  return normalize(numbers.map(n => last.has(n) ? pIn : pOut))
}

export function forecast(history: Draw[], lookback = 100): Forecast {
  if (!history.length) throw new Error('没有可推演的开奖')
  const rows = windowOf(history, lookback)
  const recent = windowOf(history, Math.min(30, rows.length))
  const attrs = latestAttrs(history)
  const last = special(history.at(-1)!)
  const counts = specialCounts(rows)
  const missed = missCounts(rows)
  const colorName = ['', '红波', '蓝波', '绿波']
  const dimensions: Dimension[] = [
    { name: '窗口频率', note: `近 ${rows.length} 期特码出现次数，含平滑`, probs: smooth(numbers.map(n => counts[n])) },
    { name: '近期频率', note: `近 ${recent.length} 期特码出现次数，含平滑`, probs: smooth(numbers.map(n => specialCounts(recent)[n])) },
    { name: '遗漏回补', note: '当前遗漏越长，权重越高，但保持在均匀概率附近', probs: normalize(numbers.map(n => 1 + missed[n] / Math.max(rows.length, 1))) },
    { name: '上期重号', note: '上期特码再次开出的历史比例', probs: repeatDist(rows) },
    { name: '平码带出', note: '上期平码成为下期特码的历史比例', probs: carryDist(rows) },
    { name: '奇偶转移', note: '按上期特码奇偶估计下期奇偶', probs: binaryDist(rows, last.n % 2 === 1, d => special(d).n % 2 === 1, n => n % 2 === 1) },
    { name: '大小转移', note: '按上期特码大小估计下期大小', probs: binaryDist(rows, last.n >= 25, d => special(d).n >= 25, n => n >= 25) },
    { name: '波色转移', note: '按上期特码波色估计下期波色', probs: attributeDist(rows, colorName[last.color], d => colorName[special(d).color], n => colorName[attrs.color[n]], ['红波', '蓝波', '绿波']) },
    { name: '生肖转移', note: '按上期特码生肖估计下期生肖', probs: attributeDist(rows, last.zodiac, d => special(d).zodiac, n => attrs.zodiac[n], [...'鼠牛虎兔龙蛇马羊猴鸡狗猪']) },
    { name: '五行转移', note: '按上期特码五行估计下期五行', probs: attributeDist(rows, last.element, d => special(d).element, n => attrs.element[n], [...'金木水火土']) },
    { name: '尾数转移', note: '按上期特码尾数估计下期尾数', probs: attributeDist(rows, String(last.n % 10), d => String(special(d).n % 10), n => String(n % 10), Array.from({ length: 10 }, (_, i) => `${i}`)) },
  ]
  const probs = normalize(numbers.map((_, i) => dimensions.reduce((sum, d) => sum + d.probs[i], 0)))
  const ranked = [...numbers].sort((a, b) => probs[b - 1] - probs[a - 1] || a - b)
  return { next: nextIssue(history.at(-1)!), lookback: rows.length, sample: history.length, probs, ranked, dimensions }
}

export function rankOf(probs: number[], n: number) {
  return 1 + probs.filter((p, i) => p > probs[n - 1] || (p === probs[n - 1] && i + 1 < n)).length
}

export function backtest(history: Draw[], lookback = 100, from = 30): Backtest {
  const hits = { 1: 0, 5: 0, 10: 0 }
  let trials = 0, rankSum = 0, loss = 0, probSum = 0
  const start = Math.max(from, 1)
  for (let i = start; i < history.length; i++) {
    if (i < 30) continue
    const past = history.slice(0, i)
    const actual = special(history[i]).n
    const { probs } = forecast(past, lookback)
    const rank = rankOf(probs, actual)
    trials++
    rankSum += rank
    loss += -Math.log(Math.max(probs[actual - 1], 1e-12))
    probSum += probs[actual - 1]
    for (const k of topCuts) if (rank <= k) hits[k]++
  }
  const baseline = { 1: trials / 49, 5: trials * 5 / 49, 10: trials * 10 / 49 }
  return {
    trials, lookback, hits, baseline,
    meanRank: trials ? rankSum / trials : 0,
    baselineRank: 25,
    logLoss: trials ? loss / trials : 0,
    uniformLoss: Math.log(49),
    meanProb: trials ? probSum / trials : 0,
    ...settle(hits[10], trials),
  }
}
