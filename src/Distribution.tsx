import { lazy, useState } from 'react'
import { histogram, type Analysis, numbers, width } from './analysis/stats'
import { pad } from './model'
import { NumberPicker } from './Picker'

const Chart = lazy(() => import('./Chart'))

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
