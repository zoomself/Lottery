import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, issue, monthCells, type Draw } from './model'
import { Sheet, useSheet } from './Sheet'

const weeks = ['日', '一', '二', '三', '四', '五', '六']

function monthOf(draw: Draw | null, fallback: Draw) {
  const date = draw?.date ?? fallback.date
  if (date) {
    const [year, month] = date.split('-').map(Number)
    return { year, month }
  }
  return { year: (draw ?? fallback).year, month: 12 }
}

export function AsOfBar({ draws, asOf, change }: {
  draws: Draw[]; asOf: string | null; change: (v: string | null) => void
}) {
  const sheet = useSheet()
  const current = asOf ? draws.find(d => issue(d) === asOf) ?? null : null
  const index = asOf ? draws.findIndex(d => issue(d) === asOf) : draws.length
  const latest = draws.at(-1)!
  const eligible = useMemo(() => draws.slice(30), [draws])
  const byDate = useMemo(() => {
    const map = new Map<string, Draw>()
    for (const draw of eligible) if (draw.date) map.set(draw.date, draw)
    return map
  }, [eligible])
  const years = useMemo(() => [...new Set(eligible.map(d => d.year))].toReversed(), [eligible])
  const [tab, setTab] = useState<'日历' | '期号'>('日历')
  const [pending, setPending] = useState<string | null>(asOf)
  const [cursor, setCursor] = useState(() => monthOf(current, latest))
  const [year, setYear] = useState(current?.year ?? latest.year)
  const pendingDraw = pending ? draws.find(d => issue(d) === pending) ?? null : null
  const minMonth = monthOf(eligible[0] ?? latest, latest)
  const maxMonth = monthOf(latest, latest)
  const canPrev = cursor.year > minMonth.year || cursor.year === minMonth.year && cursor.month > minMonth.month
  const canNext = cursor.year < maxMonth.year || cursor.year === maxMonth.year && cursor.month < maxMonth.month
  const go = (next: number) => {
    if (next >= draws.length) change(null)
    else if (next >= 30) change(issue(draws[next]))
  }
  const open = (nextTab: '日历' | '期号', from: HTMLButtonElement) => {
    setTab(nextTab)
    setPending(asOf)
    setCursor(monthOf(current, latest))
    setYear(current?.year ?? latest.year)
    sheet.open(from)
  }
  return <>
    <div className="asof">
      <div className="asofNav">
        <button type="button" aria-label="上一期" disabled={index <= 30} onClick={() => go(index - 1)}><ChevronLeft size={18} /></button>
        <button type="button" className="asofDate" onClick={e => open('日历', e.currentTarget)}>
          <CalendarDays size={16} />
          <span>{current ? `${current.date ?? ''} · ${issue(current)}` : '选择日期回看'}</span>
        </button>
        <button type="button" aria-label="下一期" disabled={!asOf} onClick={() => go(index + 1)}><ChevronRight size={18} /></button>
      </div>
      <div className="asofFoot">
        <button type="button" className="asofIssue" aria-label="回看期号" onClick={e => open('期号', e.currentTarget)}>
          {current ? issue(current) : '下期推荐'}
        </button>
        <button type="button" className="link" disabled={!asOf} onClick={() => change(null)}>回到下期</button>
      </div>
    </div>
    <Sheet dialog={sheet.dialog} label="选择回看日期" title="回看日期" ok="确定"
      onOk={() => change(pending)} onClose={sheet.close}>
      <div className="sheetTabs" role="tablist" aria-label="回看方式">
        {(['日历', '期号'] as const).map(item =>
          <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>{item}</button>)}
      </div>
      {tab === '日历' ? <>
        <div className="calNav">
          <button type="button" aria-label="上个月" disabled={!canPrev}
            onClick={() => setCursor(addMonths(cursor.year, cursor.month, -1))}><ChevronLeft size={18} /></button>
          <strong>{cursor.year} 年 {cursor.month} 月</strong>
          <button type="button" aria-label="下个月" disabled={!canNext}
            onClick={() => setCursor(addMonths(cursor.year, cursor.month, 1))}><ChevronRight size={18} /></button>
        </div>
        <div className="calWeek">{weeks.map(day => <span key={day}>{day}</span>)}</div>
        <div className="calGrid">
          {monthCells(cursor.year, cursor.month).map((cell, i) => {
            if (!cell) return <span key={`e${i}`} />
            const draw = byDate.get(cell.date)
            const selected = !!draw && issue(draw) === pending
            return <button key={cell.date} type="button" disabled={!draw}
              aria-pressed={selected} aria-label={draw ? `${cell.date} ${issue(draw)}` : cell.date}
              className={selected ? 'on' : draw ? 'has' : ''}
              onClick={() => draw && setPending(issue(draw))}>{cell.day}</button>
          })}
        </div>
      </> : <>
        <div className="issueYears" role="group" aria-label="回看年份">
          {years.map(item =>
            <button key={item} type="button" aria-pressed={year === item} onClick={() => setYear(item)}>{item}</button>)}
        </div>
        <div className="issueList">
          <button type="button" className={!pending ? 'on' : ''} onClick={() => setPending(null)}>下期推荐</button>
          {eligible.filter(d => d.year === year).toReversed().map(d =>
            <button key={issue(d)} type="button" className={pending === issue(d) ? 'on' : ''}
              onClick={() => { setPending(issue(d)); if (d.date) setCursor(monthOf(d, latest)) }}>
              <b>{issue(d)}</b>
              <small>{d.date ?? '日期未展示'}</small>
            </button>)}
        </div>
      </>}
      <p className="sheetPick">{pendingDraw
        ? `已选 ${pendingDraw.date ?? ''} · ${issue(pendingDraw)}`
        : '已选 下期推荐'}</p>
    </Sheet>
  </>
}
