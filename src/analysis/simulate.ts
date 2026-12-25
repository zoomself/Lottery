export const trials = 1000
export type Input = { breaks: boolean[]; size: number }

// A fixed seed makes a given reference interval reproducible across page loads.
export function simulate({ breaks, size }: Input, rounds = trials) {
  let state = 104729
  function random() {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ state >>> 15, 1 | state)
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  const single: number[] = [], spread: number[] = [], longest: number[] = [], repeat: number[] = []
  const pool = Array.from({ length: 49 }, (_, i) => i)
  const count = new Int32Array(49), last = new Int32Array(49)
  for (let r = 0; r < rounds; r++) {
    count.fill(0)
    let gap = 0, overlap = 0
    for (let i = 0; i < breaks.length; i++) {
      if (breaks[i]) last.fill(i - 1)
      // A partial shuffle draws seven distinct balls. By symmetry the first
      // `size` positions have the required law for any of the three modes.
      for (let j = 0; j < 7; j++) {
        const k = j + Math.floor(random() * (49 - j))
        const n = pool[k]
        pool[k] = pool[j]
        pool[j] = n
        if (j >= size) continue
        if (!breaks[i] && last[n] === i - 1) overlap++
        gap = Math.max(gap, i - last[n] - 1)
        last[n] = i
        count[n]++
      }
      if (i + 1 === breaks.length || breaks[i + 1]) {
        for (const pos of last) gap = Math.max(gap, i - pos)
      }
    }
    single.push(count[0])
    spread.push(Math.max(...count) - Math.min(...count))
    longest.push(gap)
    repeat.push(overlap)
  }
  return [single, spread, longest, repeat].map(values => {
    values.sort((a, b) => a - b)
    return { low: values[Math.floor(rounds * .025)], high: values[Math.ceil(rounds * .975) - 1] }
  })
}
