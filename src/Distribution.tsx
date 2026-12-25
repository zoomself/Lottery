import { lazy, useState } from 'react'
import { histogram, type Analysis, numbers, width } from './analysis/stats'
import { issue, pad, type Draw } from './model'
import { NumberPicker } from './Picker'

const Chart = lazy(() => import('./Chart'))

function specialOf(d: Draw) { return d.balls[6].n }

function SpecialGaps({ data }: { data: Analysis }) {
  const { rows, breaks, specialGaps } = data
  const pairs: { from: Draw; to: Draw; gap: number }[] = []
  for (let i = 1, g = 0; i < rows.length; i++) {
    if (breaks[i]) continue
    pairs.push({ from: rows[i - 1], to: rows[i], gap: specialGaps[g++] })
  }
  const latest = pairs.at(-1)
  const avg = specialGaps.length ? specialGaps.reduce((a, b) => a + b, 0) / specialGaps.length : 0
  const freq = Array.from({ length: 49 }, () => 0)
  for (const gap of specialGaps) freq[gap]++
  const common = specialGaps.length ? freq.indexOf(Math.max(...freq)) : 0
  return <section className="panel gapPanel">
    <div className="heading">
      <h2>相邻特码差值</h2>
      <small>两期特码号码差的绝对值 · 共 {specialGaps.length} 对连续期次</small>
    </div>
    {specialGaps.length ? <>
      <div className="metrics">
        <div>最近相差<strong>{latest!.gap}<small>号</small></strong></div>
        <div>平均相差<strong>{avg.toFixed(1)}<small>号</small></strong></div>
        <div>最常见<strong>{common}<small>号</small></strong></div>
        <div>最大相差<strong>{Math.max(...specialGaps)}<small>号</small></strong></div>
      </div>
      {latest && <p className="note gapLead">
        {issue(latest.from)} 期特码 {pad(specialOf(latest.from))}，{issue(latest.to)} 期特码 {pad(specialOf(latest.to))}，相差 {latest.gap}。
      </p>}
      <Chart title="出现次数" labels={freq.map((_, i) => String(i))} values={freq} unit="次" />
      <div className="gapList">
        {pairs.toReversed().slice(0, 8).map(({ from, to, gap }) =>
          <div key={issue(to)}>
            <span>{issue(from)} → {issue(to)}</span>
            <span>{pad(specialOf(from))} → {pad(specialOf(to))}</span>
            <b>相差 {gap}</b>
          </div>)}
      </div>
    </> : <p className="empty">当前范围没有连续期次，无法计算相邻特码差值。</p>}
  </section>
}

export function Distribution({ data }: { data: Analysis }) {
  const { groups, counts, mode, rows, pairs, sums, spans, runs, repeats } = data
  const [a, setA] = useState(1), [b, setB] = useState(2)
  const total = rows.length * width(mode)
  return <>
    <div className="distribution">
      {Object.entries(groups).map(([name, keys]) => <section className="panel" key={name}>
        <div className="heading"><h2>{name}分布</h2><small>{name === '大小' ? '小 01–24 · 大 25–49' : `共 ${total} 个号码`}</small></div>
        <div className="bars">
          {keys.map(key => {
            const count = counts[key] || 0
            const share = 100 * count / total
            const top = Math.max(...keys.map(k => counts[k] || 0))
            return <div key={key}><span>{key}</span><div><i style={{ width: `${100 * count / (top || 1)}%` }} /></div>
              <b>{count}</b><small>{share.toFixed(1)}%</small></div>
          })}
        </div>
      </section>)}
    </div>
    <SpecialGaps data={data} />
    {mode === '特码' ? <p>每期只有一个特码，切换至「全部」或「平码」可查看多号码组合。</p> : <>
      <div className="combos">
        {([['和值', sums, 10, '横轴为区间下限，每 10 一组'], ['跨度', spans, 1, '最大号码减最小号码'],
          ['连号对数', runs, 1, '例如 01、02、03 计为两对'], ['与上期重号数', repeats, 1, `共 ${repeats.length} 对连续期次`]] as const)
          .map(([title, values, step, note]) => {
            const hist = histogram(values, step)
            return <section className="panel" key={title}>
              <div className="heading"><h2>{title}</h2><small>{note}</small></div>
              {values.length ? <Chart title="期数" labels={hist.labels} values={hist.counts} unit="期" /> : <p>没有连续期次</p>}
            </section>
          })}
      </div>
      <section className="panel">
        <div className="heading"><h2>号码对共现热力图</h2><small>颜色越深，同期出现次数越多</small></div>
        <div className="pair">
          {[a, b].map((v, i) => <NumberPicker key={i} label={`共现号码 ${i + 1}`} value={v}
            disabled={i ? a : b} change={i ? setB : setA} />)}
          同期出现 <strong>{pairs[a - 1][b - 1]}</strong> 次
        </div>
        <Chart title="号码对共现次数" labels={numbers.map(pad)} values={[]} pairs={pairs} height={470} />
      </section>
    </>}
  </>
}
