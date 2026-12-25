import { consecutive, type Draw } from '../model.ts'
import { numbers } from './stats.ts'

export const missBuckets = [
  { name: '0 刚出', lo: 0, hi: 0 },
  { name: '1–9 期', lo: 1, hi: 9 },
  { name: '10–19 期', lo: 10, hi: 19 },
  { name: '20–29 期', lo: 20, hi: 29 },
  { name: '30–49 期', lo: 30, hi: 49 },
  { name: '50–79 期', lo: 50, hi: 79 },
  { name: '80–119 期', lo: 80, hi: 119 },
  { name: '120 期以上', lo: 120, hi: 9999 },
] as const

export type MissBucket = { name: string; trials: number; hits: number; rate: number }
export type Overdue = {
  draws: number
  buckets: MissBucket[]
  longest: { trials: number; hits: number; rate: number }
  coldTen: { trials: number; hits: number; rate: number }
  current: { n: number; missed: number }[]
}

const special = (d: Draw) => d.balls[6].n

export function currentMiss(history: Draw[]) {
  const missed = Array<number>(50).fill(0)
  for (let i = 0; i < history.length; i++) {
    if (i && !consecutive(history[i - 1], history[i])) missed.fill(0)
    const hit = special(history[i])
    for (const n of numbers) missed[n] = n === hit ? 0 : missed[n] + 1
  }
  return missed
}

export function overdue(history: Draw[], minTrain = 30): Overdue {
  const missed = Array<number>(50).fill(0)
  const buckets = missBuckets.map(b => ({ name: b.name, trials: 0, hits: 0, rate: 0 }))
  let draws = 0, longestHits = 0, coldHits = 0
  for (let i = 0; i < history.length; i++) {
    if (i && !consecutive(history[i - 1], history[i])) missed.fill(0)
    if (i >= minTrain) {
      const actual = special(history[i])
      const ranked = [...numbers].sort((a, b) => missed[b] - missed[a] || a - b)
      draws++
      if (actual === ranked[0]) longestHits++
      if (ranked.slice(0, 10).includes(actual)) coldHits++
      for (const n of numbers) {
        const bucket = buckets[missBuckets.findIndex(b => missed[n] >= b.lo && missed[n] <= b.hi)]
        bucket.trials++
        if (actual === n) bucket.hits++
      }
    }
    const hit = special(history[i])
    for (const n of numbers) missed[n] = n === hit ? 0 : missed[n] + 1
  }
  for (const bucket of buckets) bucket.rate = bucket.trials ? bucket.hits / bucket.trials : 0
  const now = currentMiss(history)
  return {
    draws,
    buckets: buckets.filter(b => b.trials),
    longest: { trials: draws, hits: longestHits, rate: draws ? longestHits / draws : 0 },
    coldTen: { trials: draws, hits: coldHits, rate: draws ? coldHits / draws : 0 },
    current: [...numbers].map(n => ({ n, missed: now[n] })).sort((a, b) => b.missed - a.missed || a.n - b.n),
  }
}
