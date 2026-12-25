import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { collect, missing, type Page } from './collector.ts'
import type { Draw, Index, Region } from '../src/model.ts'

export type SyncOptions = { full?: boolean; year?: string; type?: string }

const root = 'public/data'
const source = 'https://49208.com/unite49/h5/lottery/'
async function request<T>(path: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    await wait(attempt ? 1500 * 2 ** attempt : 240)
    try {
      const response = await fetch(source + path, { signal: AbortSignal.timeout(20000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const json = await response.json()
      if (json.code !== 10000 || !json.success || !json.data) throw new Error('无效响应')
      return json.data
    } catch (error) {
      if (attempt >= 3) throw error
    }
  }
}
async function save(file: string, text: string) {
  const tmp = `${file}.${process.pid}.tmp`
  await writeFile(tmp, text)
  await rename(tmp, file)
}

export async function runSync(options: SyncOptions = {}) {
  const indexPath = `${root}/index.json`
  const index: Index = await readFile(indexPath, 'utf8').then(JSON.parse).catch(error => {
    if (error.code === 'ENOENT') return { 1: [], 2: [] }
    throw error
  })
  let matched = 0
  let changed = 0
  let saving = Promise.resolve()
  function persist() {
    saving = saving.then(() => save(indexPath, JSON.stringify(index, null, 2) + '\n'))
    return saving
  }
  async function update(type: Region) {
    if (options.type && +options.type !== type) return
    const { list } = await request<{list: number[]}>(`listYear?lotteryType=${type}`)
    if (!list.length || !list.every(y => Number.isInteger(y) && y >= 1900)) throw new Error('年份列表无效')
    await mkdir(`${root}/${type}`, { recursive: true })
    for (const year of list.sort((a, b) => b - a)) {
      if (options.year && +options.year !== year) continue
      const info = index[type].find(i => i.year === year)
      const incremental = !options.full && !options.year && !!info
      if (incremental && year < list[0] - 1) continue
      matched++
      const path = `${root}/${type}/${year}.json`
      try {
        const old = info ? await readFile(path, 'utf8') : ''
        const previous: Draw[] = old ? JSON.parse(old) : []
        const rows = await collect(type, year, page => request<Page>(
          `search?pageNum=${page}&pageSize=10&lotteryType=${type}&year=${year}&sort=1`
        ), previous, incremental)
        const gaps = missing(rows)
        console.log(`${type}/${year}: ${rows.length} 期，缺 ${gaps.length} 期`)
        const text = JSON.stringify(rows) + '\n'
        if (text === old) continue
        await save(path, text)
        changed++
        index[type] = [...index[type].filter(i => i.year !== year), {
          year, count: rows.length, first: rows[0].period, last: rows.at(-1)!.period,
          gaps, updated: new Date().toISOString(),
        }].sort((a, b) => b.year - a.year)
        await persist()
      } catch (error) {
        console.error(`${type}/${year} 更新失败`, error)
        process.exitCode = 1
      }
    }
  }
  await Promise.all([update(1), update(2)])
  if (!matched) throw new Error('未匹配到彩种或年份')
  return changed
}

if (import.meta.main) {
  const { values } = parseArgs({ options: {
    full: { type: 'boolean' }, year: { type: 'string' }, type: { type: 'string' },
  } })
  await runSync(values)
}
