import { Target } from 'lucide-react'
import { issue, pad, type Draw } from './model'
import { Balls } from './Controls'
import { AsOfBar } from './AsOf'
import { payout, picks, stake, type Forecast as Live } from './analysis/forecast'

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

export function Recommend({ draws, past, live, asOf, change }: {
  draws: Draw[]; past: Draw[]; live: Live; asOf: string | null; change: (v: string | null) => void
}) {
  const target = asOf ? draws.find(d => issue(d) === asOf) ?? null : null
  const color = colorsOf(past)
  const top = live.ranked.slice(0, picks)
  const actual = target?.balls[6].n
  const hit = actual != null && top.includes(actual)
  const profit = target ? (hit ? payout - picks * stake : -picks * stake) : null
  return <section className="panel recommend">
    <div className="heading">
      <h2><Target />{target ? '回看前十推荐' : '下期前十推荐'}</h2>
      <small>{target ? `${issue(target)} 开奖前` : `下一期 ${live.next} · 近 ${live.lookback} 期`}</small>
    </div>
    <div className="picks">{top.map((n, i) =>
      <span key={n} className={actual === n ? 'hit' : ''}>
        <i className="rank">{i + 1}</i>
        <b className={`ball c${color[n]}`}>{pad(n)}</b>
        <small>{(live.probs[n - 1] * 100).toFixed(2)}%</small>
      </span>)}</div>
    <div className={`nextDraw${target ? ' open' : ''}`}>
      {target ? <>
        <div className="heading">
          <h3>下期开奖结果</h3>
          <small>{target.date ?? ''} {issue(target)}</small>
        </div>
        <Balls draw={target} highlight={actual} />
        <p className="note">特码 {pad(actual!)}，{hit ? `落在前十第 ${top.indexOf(actual!) + 1} 名` : '没有进入前十'}。
          按每号 {stake} 元、中了返还 {payout} 元，这期净收益 {profit! > 0 ? '+' : ''}{profit} 元。</p>
      </> : <>
        <div className="heading">
          <h3>下期开奖结果</h3>
          <small>回看后显示</small>
        </div>
        <div className="balls ghost" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map(i => <span key={i}><b className="ball" /><small>&nbsp;</small></span>)}
          <span className="plus">+</span>
          <span><b className="ball" /><small>&nbsp;</small></span>
        </div>
        <p className="note">选择日期或期号后，这里显示该期开奖，并对照当时的前十推荐。</p>
      </>}
    </div>
    <AsOfBar draws={draws} asOf={asOf} change={change} />
  </section>
}
