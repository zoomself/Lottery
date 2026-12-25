import { lazy, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ChartNoAxesCombined, Grid2x2, MousePointerClick } from 'lucide-react'
import { issue, pad } from './model'
import { numbers, rolling, width, type Analysis } from './analysis/stats'
import { Options, Records } from './Controls'
import { Picker } from './Picker'

const Chart = lazy(() => import('./Chart'))
const palette = ['#edf6f7', '#d9f1ed', '#bde8df', '#91d9ca', '#58c3b0', '#118376', '#087265', '#065650']
export function Numbers({ data, n, select }: { data: Analysis; n: number; select: (n: number) => void }) {
  const detail = useRef<HTMLElement>(null)
  const [metric, setMetric] = useState<'出现次数' | '当前遗漏'>('出现次数')
  const [window, setWindow] = useState(10)
  const pick = (num: number) => {
    select(num)
    if (matchMedia('(max-width: 850px)').matches) requestAnimationFrame(() => detail.current?.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    }))
  }
  const { stats, rows, hits, mode } = data
  const s = stats[n - 1]
  const frequency = metric === '出现次数'
  const values = stats.map(x => frequency ? x.count : x.missed)
  const min = Math.min(...values), max = Math.max(...values)
  const unit = frequency ? '次' : '期'
  const expected = width(mode) / 49
  const size = window
  const series = rolling(data, n, size)
  const points = Math.min(40, rows.length)
  return <>
    <div className="workspace">
      <section className="panel heat">
        <div className="heading">
          <h2><Grid2x2 />号码热力图</h2>
          <Options label="热力图指标" items={['出现次数', '当前遗漏'] as const} value={metric} change={setMetric} />
        </div>
        <div className="matrix">
          {stats.map(({ n: num }, i) => {
            const level = Math.round(7 * (values[i] - min) / (max - min || 1))
            return <button key={num} aria-pressed={n === num} onClick={() => pick(num)}
              aria-label={`${pad(num)} 号，${metric} ${values[i]} ${unit}`}
              style={{ background: palette[level], color: level >= 5 ? 'white' : '#103e42' }}>
              <b>{pad(num)}</b><span>{values[i]}{unit}</span>
            </button>
          })}
        </div>
        <div className="heatFoot">
          <span><MousePointerClick size={15} />点击号码查看走势</span>
          <div>{min}{unit}<div className="scale">{palette.map(color =>
            <i key={color} style={{ background: color }} />)}</div>{max}{unit}</div>
        </div>
      </section>
      <section className="panel detail" aria-label="号码详情" ref={detail}>
        <div className="heading">
          <h2 aria-live="polite"><b className="selected">{pad(n)}</b>号码详情</h2>
          <div className="pager">
            <button aria-label="上一个号码" onClick={() => pick(n === 1 ? 49 : n - 1)}><ChevronLeft /></button>
            <button aria-label="下一个号码" onClick={() => pick(n % 49 + 1)}><ChevronRight /></button>
          </div>
        </div>
        <div className="metrics">
          {([['出现次数', s.count, '次'], ['出现率', +(100 * s.count / rows.length).toFixed(1), '%'],
            ['当前遗漏', s.missed, '期'], ['最长遗漏', s.longest, '期']] as const).map(([label, value, suffix]) =>
            <div key={label}>{label}<strong>{value}<small>{suffix}</small></strong></div>)}
        </div>
        <div className="heading trend">
          <h3>滚动出现率</h3>
          <Picker label="滚动窗口" value={String(window)} change={v => setWindow(+v)}
            options={[5, 10, 20, 30].map(x => ({ value: String(x), label: `${x} 期窗口` }))} />
        </div>
        <div className="legend"><span>每 {size} 期出现率</span><span>理论值 {(expected * 100).toFixed(1)}%</span></div>
        {series.some(x => x != null) ?
          <Chart title="滚动出现率" labels={rows.map(issue)} values={series} trend unit="%" expected={100 * expected} height={196} />
          : <p className="empty">连续样本不足，请缩小窗口。</p>}
        <div className="timeline">
          <div className="heading"><h3>最近 {points} 期轨迹</h3><small>出现 {hits.slice(-points).filter(ns => ns.includes(n)).length} 次</small></div>
          <div className="ticks">{rows.slice(-points).map((d, i) => {
            const k = rows.length - points + i
            const hit = hits[k].includes(n)
            return <i key={issue(d)} className={`${hit ? 'hit' : ''} ${k && data.breaks[k] ? 'break' : ''}`}
              title={`${issue(d)} 期 · ${hit ? '出现' : '未出现'}`} />
          })}</div>
          <div className="axis"><span>{issue(rows.at(-points)!)} 期</span><span>{issue(rows.at(-1)!)} 期</span></div>
        </div>
      </section>
    </div>
    <section className="panel">
      <div className="heading"><h2><ChartNoAxesCombined />号码频次分布</h2><small>虚线为理论均值 {(expected * rows.length).toFixed(1)} 次</small></div>
      <Chart title="出现次数" labels={numbers.map(pad)} values={stats.map(x => x.count)}
        selected={n} select={pick} expected={expected * rows.length} />
    </section>
    <Records key={n} rows={rows} mode={mode} selected={n} />
  </>
}
