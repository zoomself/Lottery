import { Fragment, useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { ballsOf, issue, pad, type Draw, type Mode } from './model'
import { colors } from './analysis/stats'
import { Drop } from './Drop'
import { Sheet, useSheet } from './Sheet'

export function Options<T extends string>({ label, items, value, change }: {
  label: string; items: readonly T[]; value: T; change: (v: T) => void
}) {
  return <div className="options" role="group" aria-label={label}>
    {items.map(item => <button key={item} aria-pressed={item === value}
      onClick={() => change(item)}>{item}</button>)}
  </div>
}

export function Balls({ draw, highlight }: { draw: Draw; highlight?: number }) {
  return <div className="balls">{draw.balls.map(({ n, color, zodiac, element }, i) =>
    <Fragment key={n}>
      {i === 6 && <span className="plus">+</span>}
      <span className={highlight === n ? 'picked' : ''} title={`${pad(n)} · ${colors[color]} · ${zodiac} · ${element}`}>
        <b className={`ball c${color}`}>{pad(n)}</b>
        <small>{i === 6 ? `特 · ${zodiac}` : zodiac}</small>
      </span>
    </Fragment>)}</div>
}

function RecordFilter({ rows, number, issueId, change }: {
  rows: Draw[]; number?: number; issueId?: string
  change: (next: { number?: number; issueId?: string }) => void
}) {
  const sheet = useSheet()
  const years = useMemo(() => [...new Set(rows.map(d => d.year))].toReversed(), [rows])
  const latest = rows.at(-1)
  const [tab, setTab] = useState<'号码' | '期号'>('号码')
  const [year, setYear] = useState(latest?.year ?? 0)
  const current = number ? `号码 ${pad(number)}` : issueId ?? '筛选号码或期号'
  const open = (from: HTMLButtonElement) => {
    setTab(issueId ? '期号' : '号码')
    setYear(issueId ? +issueId.slice(0, 4) : latest?.year ?? years[0] ?? 0)
    sheet.open(from)
  }
  const pick = (next: { number?: number; issueId?: string }) => {
    change(next)
    sheet.close()
  }
  return <>
    <button type="button" className={`pick recordFilter${number || issueId ? ' on' : ''}`}
      aria-label="筛选开奖" aria-haspopup="dialog" onClick={e => open(e.currentTarget)}>
      <span>{current}</span>
      <ChevronDown size={16} />
    </button>
    <Sheet dialog={sheet.dialog} label="筛选开奖" title="筛选开奖" onClose={sheet.close} wide>
      <div className="sheetTabs" role="tablist" aria-label="筛选方式">
        {(['号码', '期号'] as const).map(item =>
          <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>{item}</button>)}
      </div>
      {tab === '号码' ? <>
        <button type="button" className={`sheetClear${!number && !issueId ? ' on' : ''}`}
          onClick={() => pick({})}>不限号码</button>
        <div className="sheetNums">
          {Array.from({ length: 49 }, (_, i) => i + 1).map(n =>
            <button key={n} type="button" aria-pressed={n === number} aria-label={`${pad(n)} 号`}
              className={n === number ? 'on' : ''}
              onClick={() => pick({ number: n })}>{pad(n)}</button>)}
        </div>
      </> : <>
        {years.length > 1 && <div className="issueYears" role="group" aria-label="筛选年份">
          {years.map(item =>
            <button key={item} type="button" aria-pressed={year === item} onClick={() => setYear(item)}>{item}</button>)}
        </div>}
        <div className="issueList">
          <button type="button" className={!number && !issueId ? 'on' : ''} onClick={() => pick({})}>不限期号</button>
          {rows.filter(d => d.year === year).toReversed().map(d =>
            <button key={issue(d)} type="button" className={issueId === issue(d) ? 'on' : ''}
              onClick={() => pick({ issueId: issue(d) })}>
              <b>{issue(d)}</b>
              <small>{d.date ?? '日期未展示'}</small>
            </button>)}
        </div>
      </>}
    </Sheet>
  </>
}

export function Records({ rows, mode, selected }: { rows: Draw[]; mode: Mode; selected?: number }) {
  const [page, jump] = useState(0)
  const [filter, setFilter] = useState<{ number?: number; issueId?: string }>({})
  const number = selected ?? filter.number
  const results = rows.filter(d => number !== undefined
    ? ballsOf(d, mode).some(b => b.n === number)
    : !filter.issueId || issue(d) === filter.issueId).reverse()
  const last = Math.max(0, Math.ceil(results.length / 10) - 1)
  const current = Math.min(page, last)
  return <>
    {!selected && <Drop rows={rows} />}
    <section className="panel records">
      <div className="heading">
        <h2>{selected ? `${pad(selected)} 号出现记录` : '历史开奖'} <small>共 {results.length} 期</small></h2>
        {!selected && <RecordFilter rows={rows} number={filter.number} issueId={filter.issueId}
          change={next => { setFilter(next); jump(0) }} />}
      </div>
      {results.slice(current * 10, current * 10 + 10).map(d =>
        <div key={issue(d)} className="record">
          <div><strong>{issue(d)} 期</strong>{d.date && <small>{d.date}</small>}</div>
          <Balls draw={d} highlight={number} />
        </div>)}
      {!results.length && <p className="empty">当前范围内没有匹配的开奖。</p>}
      {last > 0 && <div className="pager">
        <button aria-label="上一页" disabled={!current} onClick={() => jump(current - 1)}><ChevronLeft /></button>
        {current + 1} / {last + 1}
        <button aria-label="下一页" disabled={current === last} onClick={() => jump(current + 1)}><ChevronRight /></button>
      </div>}
    </section>
  </>
}
