import { useMemo } from 'react'
import { issue, pad, type Draw } from './model'
import { nearBand, nearScan, nearSpans, nearTest, payout, stake } from './analysis/forecast'
import { Picker } from './Picker'

function colorsOf(history: Draw[]) {
  const color = Array<number>(50).fill(1)
  const seen = new Set<number>()
  for (let i = history.length - 1; i >= 0 && seen.size < 49; i--) {
    for (const ball of history[i].balls) {
      if (seen.has(ball.n)) continue
      seen.add(ball.n)
      color[ball.n] = ball.color
    }
  }
  return color
}

export function Near({ history, sample, from, target, span, change }: {
  history: Draw[]; sample: Draw[]; from: number; target?: Draw
  span: number; change: (v: number) => void
}) {
  const last = sample.at(-1)
  const scan = useMemo(() => nearScan(history, from), [history, from])
  if (!last) return null
  const prev = last.balls[6].n
  const band = nearBand(prev, span)
  const color = colorsOf(sample)
  const test = nearTest(history, from, span)
  const actual = target?.balls[6].n
  const hit = actual != null && band.includes(actual)
  const cost = band.length * stake
  const profit = target ? (hit ? payout - cost : -cost) : null
  const winners = scan.filter(row => row.profit > 0)
  const top = Math.max(...scan.map(row => Math.abs(row.profit)), 1)
  return <section className="panel nearStrategy">
    <div className="heading">
      <h2>上期特码加减 {span}</h2>
      <div className="nearPick">
        <Picker label="加减幅度" value={String(span)} change={v => change(+v)}
          options={nearSpans.map(n => ({ value: String(n), label: `加减 ${n}` }))} />
        <small>{target ? `${issue(target)} 开奖前` : `下一期按 ${issue(last)} 特码`}</small>
      </div>
    </div>
    <p className="note">以上期特码为中心，买前后各 {span} 个号，不含上期特码本身。上期小于 {span + 1} 时从 01 买起，大于 {49 - span} 时买到 49。每号 {stake} 元，特码落在所买号码里返还 {payout} 元。</p>
    <p className="nearLead">上期特码 <b>{pad(prev)}</b>，这期买 {band.length} 个号，共 {cost} 元。</p>
    <div className="picks nearPicks">{band.map(n =>
      <span key={n} className={actual === n ? 'hit' : ''}>
        <b className={`ball c${color[n]}`}>{pad(n)}</b>
      </span>)}</div>
    {target && <p className="note">当期特码 {pad(actual!)}，{hit ? '落在所买号码里' : '没有落在所买号码里'}。
      这期净收益 {profit! > 0 ? '+' : ''}{profit} 元。</p>}
    <div className="profitBlock">
      <h3>按这个买法回测</h3>
      <div className="metrics">
        <div>回测期数<strong>{test.trials}<small>期</small></strong></div>
        <div>命中<strong>{test.hits}<small> / {test.trials}</small></strong></div>
        <div>总投入<strong>{test.cost}<small>元</small></strong></div>
        <div>净收益<strong className={test.profit < 0 ? 'warn' : ''}>{test.profit > 0 ? '+' : ''}{test.profit} 元</strong></div>
      </div>
      <p>回测样本与上面的前十购买回测相同，只统计期号连续的两期。这段平均每期买 {test.meanPicks.toFixed(1)} 个号，共返还 {test.returned} 元。若每期按同样个数随机买号，期望净收益约为 {test.expectedProfit > 0 ? '+' : ''}{test.expectedProfit.toFixed(0)} 元。回测只说明过去样本，不代表下一期。</p>
    </div>
    <div className="nearScan">
      <div className="heading">
        <h3>加减 1 至 24 的回测净收益</h3>
        <small>{winners.length ? `${winners.length} 个幅度为正` : '这段没有正收益'}</small>
      </div>
      <div className="bars">
        {scan.map(row =>
          <button key={row.span} type="button" className={row.span === span ? 'on' : ''}
            aria-pressed={row.span === span} onClick={() => change(row.span)}>
            <span>加减 {row.span}</span>
            <div><i className={row.profit < 0 ? 'loss' : ''} style={{ width: `${100 * Math.abs(row.profit) / top}%` }} /></div>
            <b className={row.profit < 0 ? 'warn' : ''}>{row.profit > 0 ? '+' : ''}{row.profit}</b>
            <small>元</small>
          </button>)}
      </div>
      <p>同一段样本里同时比较 24 个幅度，总会有几个看起来更好。这里只列出当前范围的回测结果，不能说明下一期也会赚。</p>
    </div>
  </section>
}
